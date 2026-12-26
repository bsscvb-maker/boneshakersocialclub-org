import unittest, datetime as dt, json, hashlib, io, zipfile, tempfile, subprocess
from pathlib import Path
from issuer import *
from unittest.mock import patch

NOW=dt.datetime(2026,12,25,tzinfo=EASTERN)
S={'sparkReadOnly':True,'testAccount':False,'profile':{'firstName':'Example','lastName':'Member','roadName':'Rider','status':'Active','membershipType':'General','year':2027,'memberSince':'2020','email':'private@example.invalid','dues':'Paid'}}
class WalletTests(unittest.TestCase):
 def data(self,s=S,uid='uid-a'): return pass_data(s,uid,'ABCDEFGHIJ',b'x'*32,NOW)
 def test_fields(self):
  p=self.data(); self.assertEqual(p['expirationDate'],'2028-01-01T00:00:00-05:00')
  self.assertEqual(p['generic']['primaryFields'][0]['value'],'Rider')
  self.assertNotIn('private@example',json.dumps(p)); self.assertEqual(next(f['value'] for f in p['generic']['backFields'] if f['key']=='dues-status'),'Paid')
  self.assertEqual(p['serialNumber'],self.data()['serialNumber'])
  self.assertNotEqual(p['serialNumber'],self.data(uid='uid-b')['serialNumber'])
 def test_denials(self):
  for s in [{**S,'testAccount':True},{**S,'testAccount':None},{**S,'prospectAccess':True},{**S,'activationRequired':True},{**S,'profile':{**S['profile'],'status':'Inactive'}},{**S,'profile':{**S['profile'],'year':2025}}]:
   with self.assertRaises(Denied): self.data(s)
 def test_disabled(self):
  with self.assertRaises(Unavailable): issue('not-a-token',{})
 def test_zip_signature(self):
  with tempfile.TemporaryDirectory() as d:
   cert=str(Path(d)/'test.pem'); key=str(Path(d)/'test.key')
   subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=TEST ONLY','-keyout',key,'-out',cert],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
   with zipfile.ZipFile(io.BytesIO(package(self.data(),cert,key,cert))) as z:
    manifest=z.read('manifest.json'); hashes=json.loads(manifest)
    for name,digest in hashes.items(): self.assertEqual(hashlib.sha1(z.read(name)).hexdigest(),digest)
    for name in ['manifest.json','signature']: (Path(d)/name).write_bytes(z.read(name))
    subprocess.run(['openssl','cms','-verify','-binary','-inform','DER','-in',str(Path(d)/'signature'),'-content',str(Path(d)/'manifest.json'),'-noverify','-out','/dev/null'],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 def test_endpoint_denial(self):
  status=[]
  application({'HTTP_ORIGIN':'https://other.invalid','PATH_INFO':'/membership-pass','REQUEST_METHOD':'POST'},lambda st,h: status.append(st))
  self.assertEqual(status,['403 Forbidden'])
if __name__=='__main__': unittest.main()
