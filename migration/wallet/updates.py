"""Private Apple Wallet update service. Disabled until real certificates and source integration are configured."""
import sqlite3, json, os, re, hmac, hashlib, time, subprocess, datetime as dt, urllib.request, urllib.parse
from contextlib import contextmanager
from email.utils import formatdate
from issuer import PASS_ID, EASTERN, Unavailable, Denied, pass_data, compact, package, validate_certificate

SCHEMA = """
CREATE TABLE IF NOT EXISTS passes(uid TEXT UNIQUE NOT NULL, serial TEXT PRIMARY KEY, data TEXT NOT NULL, revision INTEGER NOT NULL, modified INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS registrations(device TEXT NOT NULL, serial TEXT NOT NULL REFERENCES passes(serial), token TEXT NOT NULL, pending INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(device,serial));
CREATE TABLE IF NOT EXISTS sequence(id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL);
INSERT OR IGNORE INTO sequence(id,revision) VALUES(1,0);
"""
def config(env):
    if env.get('BSSC_WALLET_ENABLED')!='true': raise Unavailable('Disabled')
    if any(not env.get(k) for k in ('BSSC_WALLET_DB','BSSC_WALLET_SERVICE_URL','BSSC_SERIAL_SECRET','APPLE_TEAM_ID','BSSC_SYNC_URL','BSSC_SYNC_SECRET')):
        raise Unavailable('Update configuration incomplete')
    if len(env['BSSC_SERIAL_SECRET'])<32 or len(env['BSSC_SYNC_SECRET'])<32: raise Unavailable('Weak configuration')
    u=urllib.parse.urlparse(env['BSSC_WALLET_SERVICE_URL'])
    if u.scheme!='https' or not u.hostname or u.username or u.password or u.query or u.fragment or u.path not in ('','/'): raise Unavailable('Invalid Wallet service URL')
    if not re.fullmatch(r'https://script\.google\.com/macros/s/[A-Za-z0-9_-]+/exec',env['BSSC_SYNC_URL']):
        raise Unavailable('Unapproved reconciliation source')
    return env['BSSC_WALLET_SERVICE_URL'].rstrip('/')

@contextmanager
def db(env):
    config(env)
    path=env['BSSC_WALLET_DB']
    if not os.path.isabs(path): raise Unavailable('Database path must be absolute')
    fd=os.open(path,os.O_CREAT|os.O_RDWR,0o600);os.close(fd)
    if os.stat(path).st_mode & 0o077: raise Unavailable('Private database permissions required')
    conn=sqlite3.connect(path,timeout=10)
    conn.row_factory=sqlite3.Row
    try:
        conn.execute('PRAGMA foreign_keys=ON');conn.executescript(SCHEMA)
        conn.execute('BEGIN IMMEDIATE')
        yield conn
        conn.commit()
    except Exception:
        conn.rollback();raise
    finally:conn.close()

def auth_token(serial,env):
    return hmac.new(env['BSSC_SERIAL_SECRET'].encode(),('bssc-wallet-auth-v1:'+serial).encode(),hashlib.sha256).hexdigest()

def first_tuesday(year,month):
    first=dt.date(year,month,1)
    return first+dt.timedelta(days=(1-first.weekday())%7)

def first_tuesday_october(year):
    return first_tuesday(year,10)

def renewal_field(session,now=None,previous=None):
    """One stable alert per renewal season, with affirmative next-year eligibility."""
    now=(now or dt.datetime.now(EASTERN)).astimezone(EASTERN)
    target=now.year+1
    first=first_tuesday_october(now.year)
    begins=dt.datetime.combine(first,dt.time(9),tzinfo=EASTERN)
    field={'key':'renewal-reminder','label':'Membership renewal','value':'No renewal reminder'}
    if now<begins:return field
    p=session.get('profile') or {}
    if str(p.get('year'))==str(target):return field
    renewal=session.get('renewal')
    if not isinstance(renewal,dict) or str(renewal.get('targetYear'))!=str(target):
        renewal={}
    state=renewal.get('state','unknown')
    if state in ('renewed','exempt','not_due'):return field
    if state=='due':
        field.update(value=f'BSSC membership renewal for {target} is due by December 31, {now.year}.',changeMessage='%@')
        return field
    # Unavailable or unconfirmed next-year status must not create a notice or
    # erase a notice already sent in the current renewal season.
    if previous and previous.get('key')=='renewal-reminder' and f'for {target} is due' in previous.get('value',''):
        return previous
    return field

def voting_deadline_field(session,now=None,previous=None):
    """Send the separate voting deadline alert on November's first Tuesday."""
    now=(now or dt.datetime.now(EASTERN)).astimezone(EASTERN)
    target=now.year+1
    deadline=first_tuesday(now.year,11)
    begins=dt.datetime.combine(deadline,dt.time(9),tzinfo=EASTERN)
    field={'key':'voting-deadline-reminder','label':'Voting eligibility renewal deadline','value':'No voting deadline reminder'}
    if now<begins or str((session.get('profile') or {}).get('year'))==str(target):return field
    renewal=session.get('renewal')
    if not isinstance(renewal,dict) or str(renewal.get('targetYear'))!=str(target):renewal={}
    state=renewal.get('state','unknown')
    applies=renewal.get('votingDeadlineApplies')
    if state in ('renewed','exempt','not_due') or applies is False:return field
    message=f'BSSC renewal deadline for {target} voting eligibility: November {deadline.day}, {now.year}. Renew by this date to meet the voting deadline.'
    if now.date()==deadline and state=='due' and applies is True:
        field.update(value=message,changeMessage='%@')
        return field
    # Keep a previously sent, date-specific notice during the same season.
    # Do not generate a last-day alert after the deadline or on unknown status.
    if previous and previous.get('key')==field['key'] and previous.get('value')==message:
        return previous
    return field

def build(session,uid,env,now=None,previous=None):
    url=config(env)
    data=pass_data(session,uid,env['APPLE_TEAM_ID'],env['BSSC_SERIAL_SECRET'].encode(),now)
    data.update(webServiceURL=url,authenticationToken=auth_token(data['serialNumber'],env))
    previous=previous or {}
    data['generic']['backFields'].append(renewal_field(session,now,previous.get('renewal-reminder')))
    data['generic']['backFields'].append(voting_deadline_field(session,now,previous.get('voting-deadline-reminder')))
    return data

def put(conn,uid,data):
    serial=data['serialNumber']; encoded=compact(data).decode()
    old=conn.execute('SELECT data FROM passes WHERE serial=? AND uid=?',(serial,uid)).fetchone()
    if old and old['data']==encoded:return False
    conn.execute('UPDATE sequence SET revision=revision+1 WHERE id=1')
    revision=conn.execute('SELECT revision FROM sequence WHERE id=1').fetchone()[0]
    conn.execute('INSERT INTO passes VALUES(?,?,?,?,?) ON CONFLICT(serial) DO UPDATE SET data=excluded.data,revision=excluded.revision,modified=excluded.modified',(uid,serial,encoded,revision,int(time.time())))
    conn.execute('UPDATE registrations SET pending=? WHERE serial=?',(revision,serial))
    return True

def store_issued_pass(session,uid,env,now=None):
    with db(env) as conn:
        row=conn.execute('SELECT data FROM passes WHERE uid=?',(uid,)).fetchone()
        previous={f['key']:f for f in json.loads(row['data'])['generic']['backFields']} if row else {}
        data=build(session,uid,env,now,previous)
        put(conn,uid,data)
    return data

def reconcile_member(uid,snapshot,env,now=None):
    """Only call with the result of an authenticated authoritative roster lookup."""
    if not isinstance(snapshot,dict) or snapshot.get('uid')!=uid: raise Unavailable('Invalid source response')
    state=snapshot.get('state')
    with db(env) as conn:
        row=conn.execute('SELECT data FROM passes WHERE uid=?',(uid,)).fetchone()
        if not row:return False
        old=json.loads(row['data'])
        if state=='active':
            if not isinstance(snapshot.get('session'),dict):raise Unavailable('Incomplete source response')
            # Explicit active but invalid data is an error, not an implicit revocation.
            previous={f['key']:f for f in old['generic']['backFields']}
            data=build(snapshot['session'],uid,env,now,previous)
        elif state=='revoked':
            if old.get('voided') is True:return False
            data=old
            data['voided']=True
            data['expirationDate']=(now or dt.datetime.now(dt.timezone.utc)).isoformat()
            for field in data['generic']['backFields']:
                if field['key']=='status':field['value']='Membership not current'
                if field['key']=='dues-status':field['value']='Not current'
                if field['key'] in ('renewal-reminder','voting-deadline-reminder'):field['value']='Membership not current';field.pop('changeMessage',None)
        else:raise Unavailable('Unknown roster state')
        return put(conn,uid,data)

def read_body(environ,limit=4096):
    try:n=int(environ.get('CONTENT_LENGTH') or '0')
    except ValueError:raise ValueError('Invalid body')
    if not 0<n<=limit:raise ValueError('Invalid body')
    return json.loads(environ['wsgi.input'].read(n))

def wallet_api(environ,start_response,env=os.environ):
    headers=[('Cache-Control','private, no-store'),('X-Content-Type-Options','nosniff')]
    def respond(status,body=b'',extra=()):
        start_response(status,headers+list(extra));return [body]
    try:config(env)
    except Unavailable:return respond('503 Service Unavailable')
    parts=environ.get('PATH_INFO','').strip('/').split('/');method=environ.get('REQUEST_METHOD','')
    # Do not store device log contents (may contain private values).
    if parts==['v1','log'] and method=='POST':return respond('200 OK')
    device_re=r'[A-Za-z0-9_-]{1,200}'
    serial_re=r'[0-9a-f]{64}'
    def authorized(serial):
        auth=environ.get('HTTP_AUTHORIZATION','')
        return len(auth)<=150 and hmac.compare_digest(auth,'ApplePass '+auth_token(serial,env))
    try:
        if len(parts)==6 and parts[0:2]==['v1','devices'] and parts[3]=='registrations' and parts[4]==PASS_ID and re.fullmatch(device_re,parts[2]) and re.fullmatch(serial_re,parts[5]):
            device,serial=parts[2],parts[5]
            if not authorized(serial):return respond('401 Unauthorized')
            with db(env) as conn:
                row=conn.execute('SELECT revision FROM passes WHERE serial=?',(serial,)).fetchone()
                if not row:return respond('401 Unauthorized')
                if method=='POST':
                    body=read_body(environ);token=body.get('pushToken') if isinstance(body,dict) else None
                    if not isinstance(token,str) or not re.fullmatch(r'[0-9a-fA-F]{16,512}',token):return respond('400 Bad Request')
                    exists=conn.execute('SELECT token FROM registrations WHERE device=? AND serial=?',(device,serial)).fetchone()
                    conn.execute('INSERT INTO registrations VALUES(?,?,?,?) ON CONFLICT(device,serial) DO UPDATE SET token=excluded.token,pending=CASE WHEN registrations.token!=excluded.token THEN excluded.pending ELSE registrations.pending END',(device,serial,token,row['revision']))
                    return respond('200 OK' if exists else '201 Created')
                if method=='DELETE':
                    conn.execute('DELETE FROM registrations WHERE device=? AND serial=?',(device,serial));return respond('200 OK')
                return respond('405 Method Not Allowed')
        if len(parts)==5 and parts[0:2]==['v1','devices'] and parts[3]=='registrations' and parts[4]==PASS_ID and re.fullmatch(device_re,parts[2]) and method=='GET':
            q=urllib.parse.parse_qs(environ.get('QUERY_STRING',''));tag=q.get('passesUpdatedSince',['0'])[0]
            if not re.fullmatch(r'[0-9]{1,18}',tag):return respond('400 Bad Request')
            with db(env) as conn:
                rows=conn.execute('SELECT p.serial,p.revision FROM passes p JOIN registrations r ON p.serial=r.serial WHERE r.device=? AND p.revision>? ORDER BY p.revision',(parts[2],int(tag))).fetchall()
            if not rows:return respond('204 No Content')
            return respond('200 OK',compact({'serialNumbers':[r['serial'] for r in rows],'lastUpdated':str(max(r['revision'] for r in rows))}),[('Content-Type','application/json')])
        if len(parts)==4 and parts[:2]==['v1','passes'] and parts[2]==PASS_ID and re.fullmatch(serial_re,parts[3]) and method=='GET':
            serial=parts[3]
            if not authorized(serial):return respond('401 Unauthorized')
            with db(env) as conn:row=conn.execute('SELECT data,modified FROM passes WHERE serial=?',(serial,)).fetchone()
            if not row:return respond('401 Unauthorized')
            validate_certificate(env)
            payload=package(json.loads(row['data']),env['APPLE_PASS_CERT'],env['APPLE_PASS_KEY'],env['APPLE_WWDR_CERT'])
            return respond('200 OK',payload,[('Content-Type','application/vnd.apple.pkpass'),('Last-Modified',formatdate(row['modified'],usegmt=True))])
        return respond('404 Not Found')
    except (ValueError,TypeError,KeyError):return respond('400 Bad Request')
    except Exception:return respond('503 Service Unavailable')

def fetch_snapshot(uid,env):
    # New source adapter must be wired to the same private roster/grant resolver.
    # Never store or reuse member Firebase ID tokens for machine reconciliation.
    req=urllib.request.Request(env['BSSC_SYNC_URL'],data=compact({'operation':'walletSync','uid':uid,'serviceSecret':env['BSSC_SYNC_SECRET']}),
      headers={'Content-Type':'application/json'},method='POST')
    with urllib.request.urlopen(req,timeout=15) as response:raw=response.read(100_001)
    if len(raw)>100_000:raise Unavailable('Oversized roster response')
    reply=json.loads(raw)
    if reply.get('ok') is not True:raise Unavailable('Source not authorized')
    return reply.get('data')

def push(token,env):
    # Apple Wallet uses production APNs and the pass signing certificate. Keep
    # tokens and response bodies out of logs. Retry transient/auth outages.
    r=subprocess.run(['curl','--http2','--silent','--show-error','--max-time','12','--cert',env['APPLE_PASS_CERT'],'--key',env['APPLE_PASS_KEY'],
      '-H','apns-topic: '+PASS_ID,'-H','apns-push-type: background','-H','apns-priority: 5','-d','{}',
      '-w','\n%{http_code}','https://api.push.apple.com/3/device/'+token],capture_output=True,timeout=15)
    if r.returncode:return 'retry'
    body,_,code=r.stdout.rpartition(b'\n')
    if code==b'200':return 'sent'
    try:reason=json.loads(body).get('reason')
    except ValueError:reason=None
    if code==b'410' or reason in ('BadDeviceToken','Unregistered','DeviceTokenNotForTopic'):return 'invalid'
    return 'retry'

def run_once(env=os.environ,fetch=fetch_snapshot,send=push):
    """Run at a fixed interval on a private host. Every issued UID is reconciled."""
    config(env); errors=0; changed=0; sent=0
    with db(env) as conn:uids=[r[0] for r in conn.execute('SELECT uid FROM passes')]
    for uid in uids:
        try:changed+=int(reconcile_member(uid,fetch(uid,env),env))
        except Exception:errors+=1 # Do not revoke or overwrite on unavailable source.
    with db(env) as conn:pending=conn.execute('SELECT device,serial,token,pending FROM registrations WHERE pending>0').fetchall()
    for row in pending:
        try:result=send(row['token'],env)
        except Exception:result='retry'
        if result=='retry':errors+=1;continue
        with db(env) as conn:
            if result=='invalid':conn.execute('DELETE FROM registrations WHERE device=? AND serial=? AND token=?',(row['device'],row['serial'],row['token']))
            elif result=='sent':
                conn.execute('UPDATE registrations SET pending=0 WHERE device=? AND serial=? AND token=? AND pending=?',(row['device'],row['serial'],row['token'],row['pending']));sent+=1
    return {'changed':changed,'sent':sent,'errors':errors}
if __name__=='__main__':
    result=run_once()
    print(json.dumps(result)) # Aggregate operational counts only.
    raise SystemExit(1 if result['errors'] else 0)
