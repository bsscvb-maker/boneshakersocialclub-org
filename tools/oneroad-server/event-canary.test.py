import contextlib,importlib.util,io,json,pathlib,tempfile,unittest
from unittest.mock import patch
from types import SimpleNamespace
p=pathlib.Path(__file__).with_name('event-canary.py')
spec=importlib.util.spec_from_file_location('canary',p);c=importlib.util.module_from_spec(spec);spec.loader.exec_module(c)
class Canary(unittest.TestCase):
 def test_unknown_bytes_allowed_only_with_bounded_headroom(self):
  c.check_headroom([10978,4044,75,None,None],[16154,4056,1,205520896,2163212288],[16,2,1,131072,2097152])
  with self.assertRaises(c.Hold):c.check_headroom([44999,1,1,None,None],[0]*5,[16,2,1,131072,2097152])
  with self.assertRaises(c.Hold):c.check_headroom([1,1,None,None,None],[0]*5,[16,2,1,131072,2097152])
  with self.assertRaises(c.Hold):c.check_headroom([100,1,0,None,None],[36000,0,0,0,0],[16,2,1,131072,2097152])
 def test_valid_journal_duplicate_and_period(self):
  t=c.now();r=['synthetic-123',c.iso(t),'migration',1,1,0,0,10,'reserved']
  self.assertEqual(c.reservations([c.HEAD,r],t)[0],[1,1,0,0,10])
  with self.assertRaises(c.Hold):c.reservations([c.HEAD,r,r],t)
 def exercise(self,fail_edit=False,previous=False):
  args=SimpleNamespace(source='synthetic_source',journal='synthetic_journal')
  ledger=[c.HEAD[:]]; calls=[]; docs={}; baseline={'eventId':'synthetic-real-event','schemaVersion':1}
  if previous:ledger.append(['oneroad-ev-live-prior-forward',c.iso(c.now()),'migration',1,1,0,0,1,'reserved'])
  def ap(url,access,**kwargs):
   self.assertIn('append',url);ledger.extend(kwargs['payload']['values']);return {'updates':{'updatedRows':2}}
  def get(a,i):return docs.get(i)
  def commit(a,write):
   calls.append(write)
   if 'delete' in write:
    key=write['delete'].split('/')[-1];assert write['currentDocument']['updateTime']==docs[key]['updateTime'];del docs[key];return {}
   key=write['update']['name'].split('/')[-1]
   if write['currentDocument'].get('exists')==False:assert key not in docs
   else:
    assert docs[key]['updateTime']==write['currentDocument']['updateTime']
    if fail_edit:raise c.Hold('simulated commit failure')
   fields={**docs.get(key,{}).get('fields',{}),**write['update']['fields']}
   rev=c.iso(c.now())+'-'+str(len(calls)) # simulated exact provider revision identity
   docs[key]={'name':write['update']['name'],'fields':fields,'updateTime':rev};return {'updateTime':rev}
  with tempfile.TemporaryDirectory() as d,contextlib.ExitStack() as es:
   for name,fn in {'token':lambda:'synthetic-token','assert_rules':lambda a:None,'source':lambda b,a:baseline,'usage':lambda b,a,t:[100,10,0,None,None],'sheet_range':lambda b,r,a:ledger,'api':ap,'list_baseline':lambda a,b:'baseline-unchanged','get_doc':get,'commit':commit}.items():es.enter_context(patch.object(c,name,side_effect=fn))
   es.enter_context(patch.object(c.subprocess,'check_output',return_value='{"billingEnabled":false}'))
   out=io.StringIO()
   with contextlib.redirect_stdout(out):
    if fail_edit or previous:
     with self.assertRaises(c.Hold):c.run(args,pathlib.Path(d))
    else:c.run(args,pathlib.Path(d))
   self.assertFalse(docs)
   if previous:self.assertFalse(calls);return
   self.assertEqual(len(calls),3)
   self.assertEqual(len(ledger),3)
   self.assertEqual(json.loads(next(pathlib.Path(d).glob('*.json')).read_text())['stage'],'rolled-back-verified' if fail_edit else 'complete')
   if not fail_edit:self.assertIn('ONEROAD_EVENT_CANARY_PASS',out.getvalue())
 def test_success_and_rollback(self):self.exercise()
 def test_failed_edit_still_cleans_exact_synthetic(self):self.exercise(fail_edit=True)
 def test_existing_pilot_reservation_refuses_repeat(self):self.exercise(previous=True)
if __name__=='__main__':unittest.main()
