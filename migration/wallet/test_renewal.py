import unittest,datetime as dt
from issuer import EASTERN
from updates import renewal_field,first_tuesday_october
class RenewalTests(unittest.TestCase):
 def setUp(self):
  self.session={'profile':{'year':2027},'renewal':{'targetYear':2028,'registrationComplete':False}}
  self.before=dt.datetime(2027,10,5,8,59,tzinfo=EASTERN)
  self.start=dt.datetime(2027,10,5,9,0,tzinfo=EASTERN)
 def test_calendar(self):
  for year in range(2026,2040):
   d=first_tuesday_october(year);self.assertEqual(d.weekday(),1);self.assertLessEqual(d.day,7)
  self.assertEqual(first_tuesday_october(2027),dt.date(2027,10,5))
 def test_due_once(self):
  self.assertNotIn('changeMessage',renewal_field(self.session,self.before))
  f=renewal_field(self.session,self.start);self.assertIn('2028',f['value']);self.assertIn('December 31, 2027',f['value']);self.assertEqual(f['changeMessage'],'%@')
  self.assertEqual(f,renewal_field(self.session,self.start+dt.timedelta(days=14)))
 def test_completed_or_unknown_only(self):
  for dues in ('Paid','Exempt','Unpaid'):
   for year in (2027,2028):
    s={**self.session,'profile':{'year':year,'dues':dues}}
    self.assertIn('changeMessage',renewal_field(s,self.start))
    self.assertNotIn('changeMessage',renewal_field({**s,'renewal':{'targetYear':2028,'registrationComplete':True}},self.start))
    self.assertNotIn('changeMessage',renewal_field({**s,'renewal':{}},self.start))
 def test_unknown_preserves_existing(self):
  f=renewal_field(self.session,self.start)
  self.assertEqual(f,renewal_field({'profile':{'year':2027}},self.start,previous=f))
  self.assertNotIn('changeMessage',renewal_field({**self.session,'renewal':{'targetYear':2028,'registrationComplete':True}},self.start,previous=f))
if __name__=='__main__':unittest.main()
