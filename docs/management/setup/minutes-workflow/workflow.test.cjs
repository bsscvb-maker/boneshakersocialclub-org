const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const code = fs.readFileSync(require('node:path').join(__dirname, 'Code.gs'), 'utf8');
vm.runInNewContext(code + `
  const member = (first, last, email, status = 'Active') => Object.assign(Array(22).fill(''), {
    0: status, 1: last, 2: first, 21: email
  });
  const roster = minutesDirectory_(
    [member('Todd','Humphrey','todd@example.com'), member('Amy','Melfy','amy@example.com'),
     member('James','Henning','shared@example.com'), member('Larraine','Henning','shared@example.com'),
     member('Steve','Leone','steve@example.com'), member('Jeff','Martin','jeff@example.com','Prospect')],
    [['President','Todd Humphrey'], ['Secretary','Amy Melfy'], ['Srg at Arms','James Hennings'],
     ['Vice President','Steve Leone']], [1]
  );
  const president = minutesActor_('todd@example.com', roster);
  const secretary = minutesActor_('amy@example.com', roster);
  const board = minutesActor_('steve@example.com', roster);
  const memberOnly = minutesActor_('shared@example.com', roster);
  const prospect = minutesActor_('jeff@example.com', roster);
  assert.equal(president.president, true);
  assert.equal(secretary.secretary, true);
  assert.equal(board.board, true);
  assert.equal(memberOnly.board, false);
  assert.equal(prospect.member, false);
  assert.equal(minutesActor_('president@boneshakerssocialclub.com', roster).president, true);

  MINUTES.testMode = false;
  for (const type of ['general','board','emergency']) {
    const record = {type, date:'2026-12-01', status:'draft', draft:'Opening\\nOriginal\\nClosing',
      suggestions:[], history:[], attachment:{id:'private-drive-id',name:'draft.docx'}};
    assert.equal(minutesCanRead_(record, board), false);
    assert.throws(() => minutesTransition_(record,{action:'submit'},secretary,roster),/President/);
    minutesTransition_(record,{action:'submit'},president,roster);
    assert.throws(() => minutesTransition_(record,{action:'return',note:'', suggestions:[
      {start:2,end:2,replacement:'Revised',reason:''},
      {start:2,end:3,replacement:'Conflicting',reason:''}
    ]},secretary,roster),/overlap/);
    minutesTransition_(record,{action:'return',note:'',suggestions:[
      {start:2,end:2,replacement:'Revised',reason:'Correction'},
      {start:3,end:3,replacement:'Other',reason:''}
    ]},secretary,roster);
    assert.throws(() => minutesTransition_(record,{action:'publish',note:'',decisions:{1:'accept'}},president,roster),/every suggestion/);
    minutesTransition_(record,{action:'resubmit',note:'Please recheck',decisions:{1:'accept',2:'decline'}},president,roster);
    assert.equal(record.draft, 'Opening\\nRevised\\nClosing');
    assert.equal(record.history[2].suggestions[1].decision, 'decline');
    minutesTransition_(record,{action:'return',note:'Approved',suggestions:[]},secretary,roster);
    assert.throws(() => minutesTransition_(record,{action:'publish',note:'',decisions:{},audience:'board'},secretary,roster),/President/);
    const audience = type === 'general' ? 'members' : 'board';
    minutesTransition_(record,{action:'publish',note:'',decisions:{},audience},president,roster);
    assert.equal(minutesCanRead_(record, memberOnly), type === 'general');
    assert.equal(minutesCanRead_(record, board), true);
    assert.equal(minutesView_(record, board).publishedText, record.draft);
    assert.equal(minutesView_(record, board).history, undefined);
    assert.equal(minutesView_(record, president).attachment.id, undefined);
    const recipients = minutesRecipients_(record, roster).map(person => person.email);
    assert.equal(recipients.includes('shared@example.com'), type === 'general');
    assert.equal(recipients.includes('jeff@example.com'), false);
    const domain = '@boneshakerssocialclub.com';
    for (const mailbox of ['president', 'vicepresident', 'secretary', 'treasurer', 'bsscvb']) {
      assert(recipients.includes(mailbox + domain));
    }
    for (const mailbox of ['purchasing', 'tailgunner', 'director-ben', 'roadcaptain', 'sgtatarms']) {
      assert.equal(recipients.includes(mailbox + domain), type === 'general');
      assert.equal(minutesRecipients_({...record, audience:'board'}, roster).some(person => person.email === mailbox + domain), false);
    }
    const duplicate = {name:'Existing office', email:'president' + domain};
    const withDuplicate = {...roster, members:[...roster.members, duplicate], board:[...roster.board, duplicate]};
    assert.equal(minutesRecipients_(record, withDuplicate).filter(person => person.email === duplicate.email).length, 1);
    assert.equal(recipients.filter(email => email === 'shared@example.com').length, type === 'general' ? 1 : 0);
  }

  const token = '1'.repeat(64);
  const guestRecord = {id: 'review-id', type: 'general', status: 'secretary', version: 2,
    draft: 'Original', suggestions: [], history: [], attachment: {id: 'private', name: 'draft.docx'},
    reviewAccess: {email: 'amy@example.com', digest: token, expiresAt: Date.now() + 60000}};
  minutesStorage_ = () => ({});
  minutesRecord_ = () => ({record: guestRecord, file: {setContent() {}}});
  minutesReviewDigest_ = value => value;
  minutesSendReview_ = record => assert.equal(record.reviewNotice.target, 'president');
  assert.equal(minutesView_(guestRecord, president).reviewAccess, undefined);
  const get = {action: 'get', id: guestRecord.id, reviewToken: token};
  assert.equal(minutesGuestReview_(get, roster).record.draft, 'Original');
  assert.equal(minutesGuestReview_(get, roster).record.attachment, undefined);
  assert.throws(() => minutesGuestReview_({...get, reviewToken: '2'.repeat(64)}, roster), /expired/);
  guestRecord.reviewAccess.expiresAt = Date.now() - 1;
  assert.throws(() => minutesGuestReview_(get, roster), /expired/);
  guestRecord.reviewAccess.expiresAt = Date.now() + 60000;
  assert.throws(() => minutesGuestReview_({...get, action: 'publish'}, roster), /unavailable/);
  const submit = {...get, action: 'return', note: 'Secretary reviewed', comments: [{start: 0, end: 8, text: 'Check the figure'}], version: 2};
  assert.throws(() => minutesGuestReview_({...submit, version: 1}, roster), /changed/);
  assert.throws(() => minutesGuestReview_({...submit, comments: [{start: 0, end: 99, text: 'Bad range'}]}, roster), /Highlight/);
  assert.equal(minutesGuestReview_(submit, roster).reviewSubmitted, true);
  assert.equal(guestRecord.comments[0].quote, 'Original');
  assert.equal(guestRecord.draft, 'Original');
  assert.equal(guestRecord.history[0].comments[0].text, 'Check the figure');
  assert.equal(guestRecord.status, 'president');
  assert.throws(() => minutesGuestReview_(get, roster), /closed/);
  minutesTransition_(guestRecord, {action: 'publish', decisions: {}, note: '', audience: 'members', finalText: 'President revised'}, president, roster);
  assert.equal(guestRecord.publishedText, 'President revised');
  assert.equal(guestRecord.history[1].presidentEditedText, true);

  const reading = {type: 'general', status: 'published', audience: 'members', delivery: {
    entries: {'shared@example.com': 'sent', 'steve@example.com': 'sent'},
    engagement: {'shared@example.com': {link: 'private-marker', sentAt: '2026-12-01T12:00:00Z'}}
  }};
  assert.equal(minutesEngagementEvent_(reading, board, 'get', 'private-marker'), false);
  assert.equal(minutesEngagementEvent_(reading, memberOnly, 'get', 'wrong'), false);
  assert.equal(minutesEngagementEvent_(reading, memberOnly, 'get', 'private-marker'), true);
  assert.equal(minutesEngagementEvent_(reading, memberOnly, 'get', 'private-marker'), false);
  assert.equal(minutesEngagementEvent_(reading, memberOnly, 'acknowledge'), true);
  assert.equal(minutesEngagementEvent_(reading, memberOnly, 'acknowledge'), false);
  assert.ok(minutesView_(reading, memberOnly).readStatus.acknowledgedAt);
  assert.equal(minutesView_(reading, memberOnly).delivery, undefined);
  const report = minutesEngagementReport_(reading);
  assert.equal(report[0].link, undefined);
  assert.equal(report[1].sentAt, undefined);
  assert.ok(report[0].firstOpenedAt);
  MINUTES.testMode = true;
  const testRecord = {status: 'draft', history: [], suggestions: [], audience: 'members'};
  assert.equal(minutesRecipients_({audience: 'members'}, roster).length, 0);
  minutesTransition_(testRecord, {action: 'submit'}, president, roster);
  assert.equal(testRecord.testRun, true);
  assert.equal(minutesReviewRecipient_(testRecord, roster), 'purchasing@boneshakerssocialclub.com');
  testRecord.status = 'published';
  assert.equal(minutesCanRead_(testRecord, memberOnly), false);
  assert.equal(minutesRecipients_(testRecord, roster).map(recipient => recipient.email).join(','), MINUTES.testDistribution);

`, {assert, LockService: {getScriptLock: () => ({waitLock() {}, releaseLock() {}})}});
console.log('Minutes review, publication, and roster access tests passed.');
