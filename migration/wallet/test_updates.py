import unittest, tempfile, io, json
from pathlib import Path
from unittest.mock import patch
from issuer import *
from updates import *
from test_issuer import S,NOW
class UpdateTests(unittest.TestCase):
 def setUp(self):
  self.temp=tempfile.TemporaryDirectory()
  self.env={'BSSC_WALLET_ENABLED':'true','BSSC_WALLET_DB':str(Path(self.temp.name)/'wallet.sqlite'),'BSSC_WALLET_SERVICE_URL':'https://wallet.example.invalid','BSSC_SERIAL_SECRET':'q'*32,'APPLE_TEAM_ID':'ABCDEFGHIJ','BSSC_SYNC_URL':'https://script.google.com/macros/s/source/exec','BSSC_SYNC_SECRET':'z'*32}
  self.data=store_issued_pass(S,'uid-a',self.env,NOW)
  self.serial=self.data['serialNumber'];self.token=self.data['authenticationToken'];self.url='/v1/devices/device1/registrations/'+PASS_ID+'/'+self.serial
 def tearDown(self):self.temp.cleanup()
 def call(self,path,method='GET',auth='',body=None,query=''):
  data=compact(body) if body is not None else b'';status=[]
  env={'PATH_INFO':path,'REQUEST_METHOD':method,'HTTP_AUTHORIZATION':auth,'QUERY_STRING':query,'CONTENT_LENGTH':str(len(data)),'wsgi.input':io.BytesIO(data)}
  result=b''.join(wallet_api(env,lambda s,h:status.append(s),self.env))
  return status[0],result
 def register(self):
  self.assertEqual(self.call(self.url,'POST','ApplePass '+self.token,{'pushToken':'a'*64})[0],'201 Created')
 def test_register_and_list(self):
  self.assertEqual(self.call(self.url,'POST','ApplePass wrong',{'pushToken':'a'*64})[0],'401 Unauthorized');self.register()
  self.assertEqual(self.call(self.url,'POST','ApplePass '+self.token,{'pushToken':'a'*64})[0],'200 OK')
  self.assertEqual(self.call('/v1/devices/unknown/registrations/'+PASS_ID)[0],'204 No Content')
  status,body=self.call('/v1/devices/device1/registrations/'+PASS_ID)
  self.assertEqual(status,'200 OK');self.assertEqual(json.loads(body)['serialNumbers'],[self.serial])
  self.assertEqual(self.call('/v1/devices/device1/registrations/'+PASS_ID,query='passesUpdatedSince='+json.loads(body)['lastUpdated'])[0],'204 No Content')
  self.assertEqual(self.call(self.url,'DELETE','ApplePass '+self.token)[0],'200 OK')
 def test_changes_and_push_retry(self):
  self.register()
  def source(uid,env):return {'uid':uid,'state':'active','session':{**S,'profile':{**S['profile'],'currentOffice':'Director','dues':'Exempt'}}}
  # Freeze date for synthetic roster year.
  with patch('updates.reconcile_member',side_effect=lambda uid,snap,env:reconcile_member(uid,snap,env,NOW)):
   first=run_once(self.env,source,lambda t,e:'retry');self.assertEqual(first,{'changed':1,'sent':0,'errors':1})
   second=run_once(self.env,source,lambda t,e:'sent');self.assertEqual(second,{'changed':0,'sent':1,'errors':0})
   self.assertEqual(run_once(self.env,source,lambda t,e:'sent'),{'changed':0,'sent':0,'errors':0})
  with db(self.env) as conn:d=json.loads(conn.execute('SELECT data FROM passes').fetchone()[0])
  self.assertEqual(d['serialNumber'],self.serial);self.assertEqual(d['authenticationToken'],self.token)
  fields={f['key']:f['value'] for f in d['generic']['backFields']}
  self.assertEqual(fields['office-details'],'Director');self.assertEqual(fields['dues-status'],'Exempt')
 def test_source_failure_never_revokes(self):
  with self.assertRaises(Unavailable):reconcile_member('uid-a',{'uid':'uid-b','state':'revoked'},self.env,NOW)
  with self.assertRaises(Unavailable):reconcile_member('uid-a',{'uid':'uid-a','state':'unknown'},self.env,NOW)
  with db(self.env) as conn:self.assertNotIn('voided',json.loads(conn.execute('SELECT data FROM passes').fetchone()[0]))
 def test_revocation_and_reactivation(self):
  self.register();self.assertTrue(reconcile_member('uid-a',{'uid':'uid-a','state':'revoked'},self.env,NOW))
  self.assertFalse(reconcile_member('uid-a',{'uid':'uid-a','state':'revoked'},self.env,NOW))
  with db(self.env) as conn:self.assertTrue(json.loads(conn.execute('SELECT data FROM passes').fetchone()[0])['voided'])
  self.assertTrue(reconcile_member('uid-a',{'uid':'uid-a','state':'active','session':S},self.env,NOW))
  with db(self.env) as conn:self.assertNotIn('voided',json.loads(conn.execute('SELECT data FROM passes').fetchone()[0]))
 def test_fetch_requires_correct_pass_auth(self):
  self.assertEqual(self.call('/v1/passes/'+PASS_ID+'/'+self.serial,auth='ApplePass wrong')[0],'401 Unauthorized')
  self.env.update(APPLE_PASS_CERT='test',APPLE_PASS_KEY='test',APPLE_WWDR_CERT='test')
  with patch('updates.validate_certificate'),patch('updates.package',return_value=b'signed-test-only'):
   self.assertEqual(self.call('/v1/passes/'+PASS_ID+'/'+self.serial,auth='ApplePass '+self.token),('200 OK',b'signed-test-only'))
 def test_invalid_push_token_cleanup(self):
  self.register();result=run_once(self.env,lambda uid,e:{'uid':uid,'state':'revoked'},lambda t,e:'invalid')
  self.assertEqual(result['changed'],1)
  with db(self.env) as conn:self.assertEqual(conn.execute('SELECT count(*) FROM registrations').fetchone()[0],0)
if __name__=='__main__':unittest.main()
