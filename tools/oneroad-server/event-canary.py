#!/usr/bin/env python3
"""One-off live *synthetic* Events canary. Does not switch or deploy the portal.
Run only as the existing authorized Web Administrator after owner approval of
one bounded pilot despite missing provider byte readings. No tokens on disk,
no IAM, billing, Firebase rules changes, member records, or real event edits.
"""
import argparse, datetime as dt, fcntl, hashlib, json, os, pathlib, re, subprocess, sys, urllib.error, urllib.parse, urllib.request, uuid
from zoneinfo import ZoneInfo

PROJECT='bssc-members-portal'
ACCOUNT='bsscvb@boneshakerssocialclub.com'
QUOTA_PROJECT='bssc-management-portal'
RULE_HASH='85b3c64ea8aad4de30008941971c874422cb02c844f73617d16372fc9065e9c1'
ROOT=f'projects/{PROJECT}/databases/(default)'
FIRE='https://firestore.googleapis.com/v1/'+ROOT+'/documents'
SHEET='https://sheets.googleapis.com/v4/spreadsheets/'
PACIFIC=ZoneInfo('America/Los_Angeles')
UTC=dt.timezone.utc
HEAD=['Event ID','Timestamp UTC','Mode','Reads','Writes','Deletes','Storage bytes reserved','Transfer bytes reserved','Kind']
RELAY=['schema','source','project','quota_day','checked_at','through_at','reads','writes','deletes','storage_bytes','egress_bytes','reads_latest','writes_latest','deletes_latest','storage_latest']
MANUAL=['metric','bytes','observed_at_utc','recorded_at_utc','source','evidence_reference']
EVENT_HEADERS=[['Event ID','Event','Date','Location','Lead','Status','Notes','Updated At'],['Assignment ID','Event ID','Member','Role','Shift Start','Shift End','Status','Hours','Notes','Updated At'],['Checklist ID','Event ID','Task','Owner','Due Date','Status','Notes','Updated At']]
KEYS=['eventId','event','date','location','lead','status','notes','updatedAt']
CAP=[45000,18000,18000,int(1073741824*.9),9*1073741824]
FWD=[8,2,0,65536,1048576]
ROLL=[8,0,1,65536,1048576]
class Hold(Exception): pass
def require(ok,why):
    if not ok: raise Hold(why)
def now(): return dt.datetime.now(UTC)
def iso(t): return t.isoformat(timespec='milliseconds').replace('+00:00','Z')
def ts(v):
    require(isinstance(v,str) and bool(re.fullmatch(r'\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z',v)),'Invalid evidence timestamp')
    return dt.datetime.fromisoformat(v.replace('Z','+00:00'))
def day(t): return t.astimezone(PACIFIC).date().isoformat()
def num(v): return type(v) is int and v>=0
def token():
    require(subprocess.check_output(['gcloud','auth','list','--filter=status:ACTIVE','--format=value(account)'],text=True).strip()==ACCOUNT,'Wrong administrator account')
    return subprocess.check_output(['gcloud','auth','print-access-token'],text=True).strip()
def api(url,access,*,payload=None,quota=None,missing_ok=False):
    h={'Authorization':'Bearer '+access}
    if quota: h['x-goog-user-project']=quota
    if payload is not None: h['Content-Type']='application/json'
    req=urllib.request.Request(url,headers=h,data=None if payload is None else json.dumps(payload).encode())
    try:
        with urllib.request.urlopen(req,timeout=25) as r: return json.load(r)
    except urllib.error.HTTPError as e:
        if e.code==404 and missing_ok:return None
        raise Hold('Google API HTTP '+str(e.code)+'; no automatic retry') from None
def sheet_range(book,rng,access):
    q=urllib.parse.quote(rng,safe='')
    return api(SHEET+book+'/values/'+q+'?valueRenderOption=UNFORMATTED_VALUE&majorDimension=ROWS',access,quota=QUOTA_PROJECT).get('values',[])
def usage(book,access,t):
    r=sheet_range(book,"'Firebase Usage Relay'!A1:O2",access)
    require(len(r)==2 and r[0]==RELAY,'Relay schema changed')
    a=r[1]+['']*(15-len(r[1])); at=ts(a[4]);through=ts(a[5])
    require(a[:4]==['oneroad-relay-v1','cloud-monitoring',PROJECT,day(t)] and through<at<=t and at-through<=dt.timedelta(minutes=10) and t-through<=dt.timedelta(minutes=15),'Provider operations relay missing/stale')
    vals=a[6:11]
    require(all(num(v) for v in vals[:3]) and all(day(ts(a[i]))==day(t) and ts(a[i])<=through for i in (11,12,13)),'Provider operation totals unverified')
    require(vals[4] in ('',None),'Unrecognized provider transfer metric')
    if vals[3] not in ('',None):
        require(num(vals[3]) and ts(a[14])<=through and t-ts(a[14])<=dt.timedelta(hours=24),'Storage evidence stale')
    m=sheet_range(book,"'Verified Usage Snapshots'!A1:F3",access)
    require(len(m)==3 and m[0]==MANUAL and m[1][0]=='storage' and m[2][0]=='egress','Manual snapshot schema changed')
    for i,rr in [(3,m[1]),(4,m[2])]:
        row=rr+['']*(6-len(rr))
        if any(x not in ('',None) for x in row[1:]):
            seen,recorded=ts(row[2]),ts(row[3])
            require(num(row[1]) and seen<=recorded<=t and t-seen<=dt.timedelta(hours=24 if i==3 else 1)
                    and (i==3 or day(seen)[:7]==day(t)[:7]) and row[4] in ('Firebase console','Google Cloud console') and isinstance(row[5],str) and row[5].strip(),'Manual byte evidence invalid/stale')
            vals[i]=max(vals[i],row[1]) if num(vals[i]) else row[1]
    return [v if num(v) else None for v in vals]
def reservations(rows,t):
    require(rows and rows[0]==HEAD and len(rows)<=10001,'Reservation journal schema/size changed')
    totals=[0]*5; ids=set(); current=day(t)
    for row in rows[1:]:
        require(len(row)==9 and isinstance(row[0],str) and re.fullmatch(r'[-A-Za-z0-9_]{8,100}',row[0]) and row[0] not in ids and row[2] in ('migration','rehearsal') and row[8]=='reserved' and all(num(v) for v in row[3:8]) and any(row[3:8]),'Invalid or duplicate journal reservation')
        at=ts(row[1]);require(at<=t+dt.timedelta(seconds=30),'Future reservation')
        ids.add(row[0]);d=day(at)
        if row[2]!='migration':continue
        for i,v in enumerate(row[3:8]):
            if (i<3 and d!=current) or (i==4 and d[:7]!=current[:7]):continue
            totals[i]+=v
    return totals,ids
def check_headroom(actual,reserved,additional):
    for i,(value,existing,plan,cap) in enumerate(zip(actual,reserved,additional,CAP)):
        require(existing+plan<cap*.8,'Independent reservation stop would be reached')
        if value is not None:require(value+existing+plan<cap,'Known actual headroom would be exceeded')
        else:require(i in (3,4),'Missing daily operation total')
def put_checkpoint(path,state):
    tmp=path.with_suffix('.tmp')
    fd=os.open(tmp,os.O_WRONLY|os.O_CREAT|os.O_TRUNC,0o600)
    with os.fdopen(fd,'w') as f:
        json.dump(state,f,sort_keys=True);f.flush();os.fsync(f.fileno())
    os.replace(tmp,path)
    d=os.open(path.parent,os.O_DIRECTORY)
    try:os.fsync(d)
    finally:os.close(d)
def assert_rules(access):
    base='https://firebaserules.googleapis.com/v1/'
    rel=api(base+'projects/'+PROJECT+'/releases/cloud.firestore',access)
    rs=api(base+rel['rulesetName'],access)
    raw=''.join(f['content'] for f in rs['source']['files'])
    require(hashlib.sha256(raw.encode()).hexdigest()==RULE_HASH,'Released rules changed since verified default-deny test')
def source(book,access):
    ranges=[f"'{name}'!A1:{end}2000" for name,end in [('Club Events','H'),('Volunteer Assignments','J'),('Event Checklist','H')]]
    qs=urllib.parse.urlencode([('valueRenderOption','UNFORMATTED_VALUE'),('majorDimension','ROWS')]+[('ranges',x) for x in ranges])
    data=api(SHEET+book+'/values:batchGet?'+qs,access,quota=QUOTA_PROJECT)['valueRanges']
    require(len(data)==3,'Source tabs missing')
    records=[]
    for i,item in enumerate(data):
        rows=item.get('values',[]);require(rows and rows[0]==EVENT_HEADERS[i],'Source schema changed')
        records.append([r for r in rows[1:] if any(x not in ('',None) for x in r)])
    require([len(r) for r in records]==[1,0,0],'Source changed; no canary')
    row=records[0][0];require(len(row)<=8,'Unexpected source fields')
    row=row+['']*(8-len(row));require(all(isinstance(x,str) for x in row) and bool(re.fullmatch(r'[-A-Za-z0-9_]{1,120}',row[0])),'Invalid source data')
    return dict(zip(KEYS,row),schemaVersion=1)
def encode(record):return {k:({'integerValue':str(v)} if type(v) is int else {'stringValue':v}) for k,v in record.items()}
def decoded(doc):
    require(isinstance(doc,dict) and isinstance(doc.get('fields'),dict),'Missing document fields')
    d={}
    for k,v in doc['fields'].items():
        require(isinstance(v,dict) and len(v)==1,'Malformed field')
        if 'stringValue' in v and isinstance(v['stringValue'],str):d[k]=v['stringValue']
        elif 'integerValue' in v and re.fullmatch(r'\d+',str(v['integerValue'])):d[k]=int(v['integerValue'])
        else:raise Hold('Unexpected field type')
    return d
def list_baseline(access,expected):
    result=api(FIRE+':runQuery',access,payload={'structuredQuery':{'from':[{'collectionId':'clubEvents'}],'limit':2}})
    require(isinstance(result,list) and not any(r.get('error') or r.get('skippedResults') for r in result),'Baseline query incomplete')
    docs=[r['document'] for r in result if 'document' in r]
    require(len(docs)==1 and docs[0]['name']==ROOT+'/documents/clubEvents/'+expected['eventId'] and decoded(docs[0])==expected,'Baseline does not exactly match source')
    return docs[0]['updateTime']
def get_doc(access,id):
    return api(FIRE+'/clubEvents/'+id,access,missing_ok=True)
def commit(access,write):
    r=api(FIRE+':commit',access,payload={'writes':[write]})
    require(isinstance(r.get('writeResults'),list) and len(r['writeResults'])==1,'Commit receipt ambiguous')
    return r['writeResults'][0]
def run(args,folder):
    access=token()
    billing=json.loads(subprocess.check_output(['gcloud','billing','projects','describe',PROJECT,'--format=json'],text=True))
    require(billing.get('billingEnabled') is False,'Project billing status not verified as disabled')
    assert_rules(access)
    baseline=source(args.source,access)
    t=now();actual=usage(args.journal,access,t)
    rows=sheet_range(args.journal,'Ledger!B5:J',access);prior,ids=reservations(rows,t)
    require(not any(i.startswith('oneroad-ev-live-') for i in ids),'Only one authorized live pilot; prior reservation found')
    addition=[a+b for a,b in zip(FWD,ROLL)];check_headroom(actual,prior,addition)
    pilot='oneroad-ev-live-'+uuid.uuid4().hex
    create_id='oneroad-canary-'+pilot.split('-')[-1]
    path=folder/(pilot+'.json')
    name=ROOT+'/documents/clubEvents/'+create_id
    state={'id':pilot,'document':name,'stage':'planned','checkedAt':iso(t),'knownActual':actual,'reservation':addition,'billingEnabled':False}
    put_checkpoint(path,state)
    stamp=iso(t)
    newrows=[[pilot+'-forward',stamp,'migration',*FWD,'reserved'],[pilot+'-rollback',stamp,'migration',*ROLL,'reserved']]
    url=SHEET+args.journal+'/values/'+urllib.parse.quote('Ledger!B5:J',safe='')+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS'
    resp=api(url,access,quota=QUOTA_PROJECT,payload={'majorDimension':'ROWS','values':newrows})
    require(resp.get('updates',{}).get('updatedRows')==2,'Reservation receipt missing; no Firestore operations')
    t2=now();rs=sheet_range(args.journal,'Ledger!B5:J',access);reserved,ids2=reservations(rs,t2)
    require(all(row in rs for row in newrows) and day(t2)==day(t),'Reservation readback or quota day changed')
    check_headroom(usage(args.journal,access,t2),reserved,[0]*5)
    state['stage']='reserved';put_checkpoint(path,state)
    baseline_rev=list_baseline(access,baseline)
    require(get_doc(access,create_id) is None,'Unexpected synthetic ID; no write')
    record=dict(zip(KEYS,[create_id,'OneRoad synthetic validation — NOT a club event',day(t),'Synthetic validation only','','Planning','Temporary rollback rehearsal; no club data',iso(now())]),schemaVersion=1)
    edited={**record,'status':'Completed','updatedAt':iso(now()+dt.timedelta(milliseconds=1))}
    state['stage']='pre-create';put_checkpoint(path,state)
    failed=None;created=False;cleaned=False
    try:
        cr=commit(access,{'update':{'name':name,'fields':encode(record)},'currentDocument':{'exists':False}})
        doc=get_doc(access,create_id)
        require(doc and doc['name']==name and decoded(doc)==record and doc.get('updateTime')==cr.get('updateTime'),'Create readback failed')
        created=True;state['stage']='created-verified';state['createRevision']=doc['updateTime'];put_checkpoint(path,state)
        e=commit(access,{'update':{'name':name,'fields':encode({'status':edited['status'],'updatedAt':edited['updatedAt']})},'updateMask':{'fieldPaths':['status','updatedAt']},'currentDocument':{'updateTime':doc['updateTime']}})
        doc=get_doc(access,create_id)
        require(doc and doc['name']==name and decoded(doc)==edited and doc.get('updateTime')==e.get('updateTime'),'Edit readback failed')
        state['stage']='edited-verified';state['editRevision']=doc['updateTime'];put_checkpoint(path,state)
    except Exception as exc:
        failed=str(exc);state['stage']='forward-uncertain';put_checkpoint(path,state)
    finally:
        # One conditional cleanup of only this unique synthetic record; never
        # overwrite/delete a real event or blindly retry an ambiguous commit.
        try:
            doc=get_doc(access,create_id)
            if doc is not None:
                require(doc['name']==name and decoded(doc) in (record,edited),'Synthetic document no longer exact; HOLD for manual reconciliation')
                state['stage']='cleanup-pending';state['cleanupRevision']=doc['updateTime'];put_checkpoint(path,state)
                commit(access,{'delete':name,'currentDocument':{'updateTime':doc['updateTime']}})
            require(get_doc(access,create_id) is None,'Synthetic cleanup not verified')
            require(list_baseline(access,baseline)==baseline_rev and source(args.source,access)==baseline,'Baseline changed during canary; HOLD to reconcile')
            cleaned=True;state['stage']='rolled-back-verified';put_checkpoint(path,state)
        except Exception as exc:
            state['stage']='HOLD-cleanup-or-baseline-review';put_checkpoint(path,state)
            raise Hold('Canary not fully reconciled; inspect private checkpoint. '+str(exc)) from None
    require(not failed and created and cleaned,'Canary forward did not pass; synthetic cleanup verified. '+str(failed))
    state['stage']='complete';put_checkpoint(path,state)
    print('ONEROAD_EVENT_CANARY_PASS: create, conditional edit, exact readback, conditional delete, no residual document, unchanged baseline; source Sheets unchanged; Spark billing disabled.')
    print('PRODUCTION_SOURCE_SWITCH: NOT PERFORMED. Existing IAM administrator smoke test only; no scoped hosted service or new rules deployed.')
    print('RESERVATION:',addition,'KNOWN_ACTUAL:',actual,'PRIVATE_CHECKPOINT:',path.name)
def main():
    p=argparse.ArgumentParser(__doc__);p.add_argument('--journal',required=True);p.add_argument('--source',required=True);p.add_argument('--confirm-one-bounded-pilot',action='store_true');args=p.parse_args()
    require(args.confirm_one_bounded_pilot,'Explicit owner pilot confirmation required')
    require(all(re.fullmatch(r'[-A-Za-z0-9_]{20,120}',x) for x in (args.journal,args.source)),'Invalid sheet ID')
    folder=pathlib.Path.home()/'.oneroad-event-canary';folder.mkdir(mode=0o700,exist_ok=True);os.chmod(folder,0o700)
    with (folder/'exclusive.lock').open('a') as lock:
        try:fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        except BlockingIOError:raise Hold('An operator canary is already running') from None
        run(args,folder)
if __name__=='__main__':
    try:main()
    except Exception as exc:print('ONEROAD_EVENT_CANARY_HOLD:',str(exc),file=sys.stderr);sys.exit(1)
