#!/usr/bin/env python3
"""Provider rules simulator only: test candidate fragment against currently
released rules, with synthetic identities/documents. No ruleset release,
actual Firestore document access, billing change or service identity creation.
Run in authorized Cloud Shell. Do not print bearer credentials or live rules.
"""
import argparse, hashlib, json, pathlib, re, subprocess, urllib.request, urllib.error
PROJECT='bssc-members-portal'
BASE='https://firebaserules.googleapis.com/v1/'
EXPECTED='85b3c64ea8aad4de30008941971c874422cb02c844f73617d16372fc9065e9c1'
SVC={'uid':'ONEROAD_EVENTS_SCOPED_UID_PLACEHOLDER','token':{'email':'ONEROAD_EVENTS_SCOPED_EMAIL_PLACEHOLDER'}}
MEM={'uid':'synthetic-member','token':{'email':'synthetic-member@example.test'}}
SPOOF={'uid':'NOT_THE_SCOPED_UID','token':SVC['token']}
ROOT='/databases/(default)/documents/'
# Rules REST simulator coerces RFC3339-looking JSON strings into timestamp
# values. Use a historical date-only string for rule write checks; the actual
# typed stringValue ISO path is covered in the server binding tests.
STAMP='2026-12-25'
P='synthetic-parent'; C='synthetic-child'
event={'eventId':P,'event':'Synthetic event','date':'2026-12-31','location':'Venue','lead':'','status':'Planning','notes':'','updatedAt':STAMP,'schemaVersion':1}
assignment={'assignmentId':C,'eventId':P,'member':'Synthetic member','role':'Helper','shiftStart':'2026-12-31T10:00','shiftEnd':'2026-12-31T11:00','status':'Assigned','hours':'1','notes':'','updatedAt':STAMP,'schemaVersion':1}
checklist={'checklistId':C,'eventId':P,'task':'Synthetic task','owner':'','dueDate':'','status':'Open','notes':'','updatedAt':STAMP,'schemaVersion':1}
def call(url,token,body=None):
    req=urllib.request.Request(url,headers={'Authorization':'Bearer '+token,'Content-Type':'application/json'},data=json.dumps(body).encode() if body is not None else None)
    try:
        with urllib.request.urlopen(req,timeout=45) as r:return json.load(r)
    except urllib.error.HTTPError as error:
        raise RuntimeError('Rules API HTTP '+str(error.code)) from None
def released(token):
    rel=call(BASE+'projects/'+PROJECT+'/releases/cloud.firestore',token)
    data=call(BASE+rel['rulesetName'],token)
    files=data['source']['files']
    assert len(files)==1,'Unexpected multi-file rules'
    raw=files[0]['content']; assert hashlib.sha256(raw.encode()).hexdigest()==EXPECTED,'Existing rules changed; no test performed'
    return files[0]['name'],raw
def cases():
    out=[]
    def add(name,method,path,auth,expect,record=None,parent=None,limit=None,prior=None):
        request={'method':method,'path':ROOT+path,'auth':auth}
        if record is not None:request['resource']={'data':record}
        if limit is not None:request['query']={'limit':limit}
        tc={'expectation':expect,'request':request,'pathEncoding':'PLAIN'}
        if prior is not None:tc['resource']={'data':prior}
        if parent is not None:tc['functionMocks']=[{'function':'exists','args':[{'anyValue':{}}],'result':{'value':parent}}]
        out.append((name,tc))
    for collection,record,identifier in [('clubEvents',event,P),('clubVolunteerAssignments',assignment,C),('clubEventChecklist',checklist,C)]:
        path=collection+'/'+identifier; child=collection!='clubEvents'
        add(collection+' service get','get',path,SVC,'ALLOW')
        add(collection+' anonymous get','get',path,None,'DENY')
        add(collection+' ordinary member get','get',path,MEM,'DENY')
        add(collection+' spoofed email get','get',path,SPOOF,'DENY')
        add(collection+' service create','create',path,SVC,'ALLOW',record,parent=True if child else None)
        add(collection+' service update','update',path,SVC,'ALLOW',record,parent=True if child else None,prior=record)
        add(collection+' wrong id create','create',collection+'/wrong-id',SVC,'DENY',record,parent=True if child else None)
        add(collection+' unknown field create','create',path,SVC,'DENY',{**record,'unexpected':'x'},parent=True if child else None)
        add(collection+' member create','create',path,MEM,'DENY',record,parent=True if child else None)
        add(collection+' service delete','delete',path,SVC,'DENY',prior=record)
        add(collection+' bounded list','list',path,SVC,'ALLOW',limit=100)
        add(collection+' excessive list','list',path,SVC,'DENY',limit=101)
        add(collection+' unbounded list','list',path,SVC,'DENY')
        if child:add(collection+' missing parent create','create',path,SVC,'DENY',record,parent=False)
    for path in ['bikeNights/synthetic-bike','unrelated/synthetic-record','clubEvents/synthetic-parent/private/synthetic-record']:
        add(path+' service get','get',path,SVC,'DENY')
        add(path+' service create','create',path,SVC,'DENY',event)
    return out
def main():
    p=argparse.ArgumentParser();p.add_argument('--fragment',type=pathlib.Path,required=True);args=p.parse_args()
    token=subprocess.check_output(['gcloud','auth','print-access-token'],text=True).strip()
    name,raw=released(token);frag=args.fragment.read_text()
    match=re.search(r'match\s+/databases/\{database\}/documents\s*\{',raw)
    assert match,'Unexpected released match anchor'
    candidate=raw[:match.end()]+'\n'+frag+'\n'+raw[match.end():]
    suite=cases()
    test=call(BASE+'projects/'+PROJECT+':test',token,{'source':{'files':[{'name':name,'content':candidate}]},'testSuite':{'testCases':[t for _,t in suite]}})
    issues=test.get('issues',[]); errors=[i for i in issues if i.get('severity')=='ERROR']
    # Only rule compiler diagnostics and synthetic case names are printed.
    if errors:
        print('RULE_COMPILER_ERRORS',json.dumps(errors));return 1
    results=test.get('testResults',[])
    failures=[(name,r.get('state'),r.get('debugMessages',[])[:2]) for (name,_),r in zip(suite,results) if r.get('state')!='SUCCESS']
    print('CANDIDATE_RULES_SIMULATOR',len(results)-len(failures),'/',len(suite),'PASS; warnings',len(issues))
    for failure in failures:print('CASE_FAILURE',json.dumps(failure))
    released(token)
    print('RELEASED_RULES_UNCHANGED')
    return int(len(results)!=len(suite) or bool(failures))
if __name__=='__main__':raise SystemExit(main())
