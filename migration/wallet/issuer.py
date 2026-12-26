"""BSSC Wallet issuer. Server-only; no production credentials or member data in Git."""
import base64, datetime as dt, hashlib, hmac, io, json, os, re, subprocess, tempfile, urllib.request, zipfile
from pathlib import Path
from zoneinfo import ZoneInfo

ASSETS = Path(__file__).parent / 'assets'
EASTERN = ZoneInfo('America/New_York')
CLUB = 'https://boneshakersocialclub.org'
PASS_ID = 'pass.org.boneshakersocialclub.membership'

class Denied(Exception): pass
class Unavailable(Exception): pass

def clean(value, limit=100):
    return ' '.join(str(value or '').split())[:limit]

def dues_label(value):
    v=clean(value)
    if v.lower() in ('yes','paid','current'): return 'Paid'
    if v.lower() in ('no','unpaid','not marked paid','overdue','past due'): return 'Unpaid'
    return v or 'Not recorded'

def member_fields(session, now=None):
    now = now or dt.datetime.now(EASTERN)
    p = session.get('profile')
    if (session.get('sparkReadOnly') is not True or session.get('testAccount') is not False
        or session.get('prospectAccess') is True or session.get('activationRequired') is True
        or not isinstance(p, dict) or clean(p.get('status')).lower() != 'active'
        or 'prospect' in clean(p.get('membershipType')).lower()):
        raise Denied('Active authorized members only')
    year = clean(p.get('year'))
    allowed = {str(now.year)} | ({str(now.year+1)} if now.month == 12 else set())
    if year not in allowed:
        raise Denied('Roster year unavailable or expired')
    name = clean(' '.join(clean(p.get(k)) for k in ('firstName', 'lastName')))
    kind = clean(p.get('membershipType'))
    if not name or not kind:
        raise Denied('Incomplete roster record')
    expiry = dt.datetime(int(year)+1,1,1,tzinfo=EASTERN)
    return dict(name=name, road=clean(p.get('roadName')), membership='General member' if kind=='General' else kind,
                since=clean(p.get('memberSince')), year=year, office=clean(p.get('currentOffice')),
                expiry=expiry.isoformat(), status=clean(p.get('status')), dues=dues_label(p.get('dues')))

def pass_data(session, uid, team, secret, now=None):
    f = member_fields(session, now)
    if not re.fullmatch(r'[A-Z0-9]{10}',team) or len(secret)<32 or not uid:
        raise Unavailable('Issuer configuration incomplete')
    serial = hmac.new(secret, ('bssc-wallet-v1:'+uid).encode(), hashlib.sha256).hexdigest()
    field = lambda k,l,v: {'key':k,'label':l,'value':v}
    secondary = [field('membership','MEMBERSHIP',f['membership'])]
    if f['since']: secondary.append(field('since','MEMBER SINCE',f['since']))
    aux = [field('name','FULL NAME',f['name'])] if f['road'] else []
    if f['office']: aux.append(field('office','CLUB POSITION',f['office']))
    return {'formatVersion':1,'passTypeIdentifier':PASS_ID,'teamIdentifier':team,
            'serialNumber':serial,'organizationName':'BoneShakers Social Club',
            'description':'BSSC membership card','logoText':'BONESHAKERS',
            'backgroundColor':'rgb(17, 18, 21)','foregroundColor':'rgb(245, 245, 243)',
            'labelColor':'rgb(236, 100, 112)','expirationDate':f['expiry'],
            'sharingProhibited':True,
            'generic':{'headerFields':[field('year','ROSTER YEAR',f['year'])],
                       'primaryFields':[field('member','ROAD NAME' if f['road'] else 'MEMBER',f['road'] or f['name'])],
                       'secondaryFields':secondary,'auxiliaryFields':aux,
                       'backFields':[field('full-name','Full name',f['name']),field('road-name','Road name',f['road'] or 'Not recorded'),
                                     field('membership-details','Membership',f['membership']),field('since-details','Member since',f['since'] or 'Not recorded'),
                                     field('office-details','Officer position',f['office'] or 'Not recorded'),field('roster-year','Roster year',f['year']),
                                     field('status','Membership status',f['status']),field('dues-status','Dues status',f['dues']),
                                     field('site','Members Only',CLUB+'/member-login/'),
                                     field('validity','Membership verification','Verify current membership through the club.')]}}
def compact(obj): return json.dumps(obj,ensure_ascii=False,separators=(',',':')).encode('utf-8')

def package(data, cert, key, wwdr):
    files={'pass.json':compact(data)}
    for path in sorted(ASSETS.glob('*.png')): files[path.name]=path.read_bytes()
    if set(files) != {'pass.json','icon.png','icon@2x.png','icon@3x.png','thumbnail.png','thumbnail@2x.png','thumbnail@3x.png'}:
        raise Unavailable('Missing pass artwork')
    manifest=compact({name:hashlib.sha1(blob).hexdigest() for name,blob in files.items()})
    with tempfile.TemporaryDirectory() as tmp:
        m=Path(tmp)/'manifest.json'; m.write_bytes(manifest)
        signature=Path(tmp)/'signature'
        try:
            subprocess.run(['openssl','cms','-sign','-binary','-in',str(m),'-signer',cert,'-inkey',key,
                            '-certfile',wwdr,'-outform','DER','-out',str(signature),'-md','sha256'],
                           check=True,timeout=10,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        except (subprocess.SubprocessError,OSError) as e: raise Unavailable('Signing unavailable') from e
        files.update({'manifest.json':manifest,'signature':signature.read_bytes()})
    out=io.BytesIO()
    with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED) as z:
        for name,blob in files.items(): z.writestr(name,blob)
    return out.getvalue()

def verified_session(id_token, endpoint):
    # The existing private Spark API validates the Firebase token and authorizes the roster.
    if not re.fullmatch(r'https://script\.google\.com/macros/s/[A-Za-z0-9_-]+/exec',endpoint):
        raise Unavailable('Roster endpoint is not configured')
    if not re.fullmatch(r'[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+',id_token) or len(id_token)>10000:
        raise Denied('Invalid token')
    req=urllib.request.Request(endpoint,data=compact({'operation':'session','idToken':id_token}),
                               headers={'Content-Type':'text/plain;charset=UTF-8'},method='POST')
    try:
        with urllib.request.urlopen(req,timeout=15) as response:
            raw=response.read(2_000_001)
        if len(raw)>2_000_000: raise Unavailable('Roster response too large')
        reply=json.loads(raw)
    except Exception as e: raise Unavailable('Roster service unavailable') from e
    if reply.get('ok') is not True or not isinstance(reply.get('data'),dict):
        raise Denied('Roster authorization denied')
    # Claims are read only AFTER the configured roster backend accepted the same token.
    try:
        segment=id_token.split('.')[1]
        claims=json.loads(base64.urlsafe_b64decode(segment+'='*(-len(segment)%4)))
        uid=claims['sub']
        if (claims.get('aud')!='bssc-members-portal' or claims.get('iss')!='https://securetoken.google.com/bssc-members-portal'
            or not isinstance(uid,str) or not uid or len(uid)>128 or claims.get('exp',0)<=dt.datetime.now(dt.timezone.utc).timestamp()):
            raise ValueError()
    except (ValueError,KeyError,TypeError) as e: raise Denied('Invalid token claims') from e
    return reply['data'],uid

def issue(id_token, env=os.environ):
    if env.get('BSSC_WALLET_ENABLED')!='true': raise Unavailable('Wallet issuance is disabled')
    required=('BSSC_ROSTER_URL','APPLE_TEAM_ID','BSSC_SERIAL_SECRET','APPLE_PASS_CERT','APPLE_PASS_KEY','APPLE_WWDR_CERT')
    if any(not env.get(k) for k in required): raise Unavailable('Issuer configuration incomplete')
    session,uid=verified_session(id_token,env['BSSC_ROSTER_URL'])
    validate_certificate(env)
    from updates import store_issued_pass
    data=store_issued_pass(session,uid,env)
    return package(data,env['APPLE_PASS_CERT'],env['APPLE_PASS_KEY'],env['APPLE_WWDR_CERT'])

def validate_certificate(env):
    try:
        subject=subprocess.check_output(['openssl','x509','-in',env['APPLE_PASS_CERT'],'-noout','-subject','-nameopt','RFC2253','-checkend','0'],timeout=5,stderr=subprocess.DEVNULL).decode()
        if not re.search(r'(?:^subject=|,)UID='+re.escape(PASS_ID)+r'(?:,|$)',subject.strip()) or not re.search(r'(?:^subject=|,)OU='+re.escape(env['APPLE_TEAM_ID'])+r'(?:,|$)',subject.strip()):
            raise ValueError('Certificate does not match configured identity')
    except (OSError,ValueError,subprocess.SubprocessError) as e:
        raise Unavailable('Certificate identity or validity unavailable') from e

def application(environ,start_response):
    # WSGI, deploy only behind a TLS reverse proxy with request size/rate limits.
    if environ.get('PATH_INFO','').startswith('/v1/'):
        from updates import wallet_api
        return wallet_api(environ,start_response)
    origin=environ.get('HTTP_ORIGIN','')
    headers=[('Cache-Control','private, no-store'),('X-Content-Type-Options','nosniff'),('Vary','Origin')]
    if origin==CLUB: headers += [('Access-Control-Allow-Origin',CLUB)]
    def respond(status,body=b'',extra=()):
        start_response(status,headers+list(extra)); return [body]
    if origin!=CLUB or environ.get('PATH_INFO')!='/membership-pass':
        return respond('403 Forbidden')
    if environ.get('REQUEST_METHOD')=='OPTIONS':
        return respond('204 No Content',extra=[('Access-Control-Allow-Methods','POST, OPTIONS'),('Access-Control-Allow-Headers','Authorization')])
    if environ.get('REQUEST_METHOD')!='POST': return respond('405 Method Not Allowed')
    authorization=environ.get('HTTP_AUTHORIZATION','')
    if not authorization.startswith('Bearer '): return respond('401 Unauthorized')
    try: payload=issue(authorization[7:])
    except Denied: return respond('403 Forbidden',b'Membership not eligible.')
    except Unavailable: return respond('503 Service Unavailable',b'Wallet issuance unavailable.')
    except Exception: return respond('503 Service Unavailable',b'Wallet issuance unavailable.')
    return respond('200 OK',payload,[('Content-Type','application/vnd.apple.pkpass'),('Content-Disposition','attachment; filename="BSSC-Membership.pkpass"')])
