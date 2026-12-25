import unittest,datetime as dt
from issuer import EASTERN
from updates import first_tuesday,voting_deadline_field,renewal_field
class VotingReminderTests(unittest.TestCase):
 def setUp(self):
  self.session={'profile':{'year':2027},'renewal':{'targetYear':2028,'registrationComplete':False}}
  self.date=dt.datetime(2027,11,2,9,0,tzinfo=EASTERN)
 def test_first_tuesday(self):
  for year in range(2026,2040):
   d=first_tuesday(year,11);self.assertEqual(d.weekday(),1);self.assertLessEqual(d.day,7)
  self.assertEqual(first_tuesday(2027,11),dt.date(2027,11,2))
 def test_separate_single_alert(self):
  self.assertNotIn('changeMessage',voting_deadline_field(self.session,self.date-dt.timedelta(minutes=1)))
  f=voting_deadline_field(self.session,self.date)
  self.assertEqual(f['changeMessage'],'%@');self.assertIn('November 2, 2027',f['value']);self.assertIn('2028 voting eligibility',f['value'])
  self.assertNotEqual(f['key'],renewal_field(self.session,self.date)['key'])
  self.assertEqual(f,voting_deadline_field(self.session,self.date+dt.timedelta(hours=1)))
  self.assertEqual(f,voting_deadline_field(self.session,self.date+dt.timedelta(days=1),previous=f))
  self.assertNotIn('changeMessage',voting_deadline_field(self.session,self.date+dt.timedelta(days=1)))
 def test_registration_not_dues_or_roster(self):
  for dues in ('Paid','Exempt','Unpaid'):
   for year in (2027,2028):
    s={**self.session,'profile':{'year':year,'dues':dues}}
    self.assertIn('changeMessage',voting_deadline_field(s,self.date))
    self.assertNotIn('changeMessage',voting_deadline_field({**s,'renewal':{'targetYear':2028,'registrationComplete':True}},self.date))
    self.assertNotIn('changeMessage',voting_deadline_field({**s,'renewal':{}},self.date))
if __name__=='__main__':unittest.main()
