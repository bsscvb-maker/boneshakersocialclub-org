const MINUTES = {
  roster: '1G1GhywDG-FYEo00fY_FeWheScve333LIdBqZpqLbZZM',
  client: '881518334290-kimg628u5oriddlrqoq6vb619m8gn13s.apps.googleusercontent.com',
  portal: 'https://boneshakerssocialclub.org/management/',
  president: 'president@boneshakerssocialclub.com',
  distributionSender: 'secretary@boneshakerssocialclub.com',
  gmailScope: 'https://www.googleapis.com/auth/gmail.send',
  testMode: false,
  testSecretary: 'purchasing@boneshakerssocialclub.com',
  testDistribution: 'bsscgrants@boneshakersocialclub.com',
  sections: {general: 'General', board: 'Board', emergency: 'Emergency'},
  boardDistribution: {
    president: 'President',
    vicepresident: 'Vice President',
    secretary: 'Secretary',
    treasurer: 'Treasurer',
    bsscvb: 'Web Administrator (BSSCVB)'
  },
  generalDistribution: {
    purchasing: 'Purchasing',
    tailgunner: 'Tail Gunner',
    'director-ben': 'Director Ben',
    roadcaptain: 'Road Captain',
    sgtatarms: 'Sergeant at Arms'
  },
  files: {'pdf':'application/pdf', 'docx':'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'txt':'text/plain'}
};

function setupMinutesWorkflow() {
  const properties = PropertiesService.getScriptProperties();
  if (!properties.getProperty('MINUTES_FOLDER')) {
    properties.setProperty('MINUTES_FOLDER', DriveApp.createFolder('BSSC Minutes Workflow - Private').getId());
  }
  minutesRoster_();
}

function doGet(event) {
  const query = event?.parameter || {};
  try {
    if (query.catalogPlacements === '1') return minutesOutput_({ok: true, placements: catalogPublishedPlacements_()});
    if (query.catalogArtwork) return minutesOutput_({ok: true, ...catalogPublishedArtwork_(query.catalogArtwork)});
    return minutesOutput_({service: 'bssc-minutes', version: 21});
  } catch (error) {
    return minutesOutput_({ok: false, error: error.message || 'Catalog data could not load.'});
  }
}

function doPost(event) {
  try {
    const body = event.postData.contents;
    if (body.length > 7150000) throw Error('Choose a document up to 5 MB.');
    const request = JSON.parse(body);
    if (['portalSecretaryRead','portalSecretaryWrite'].includes(request.action)) {
      return minutesOutput_({ok:true,...portalSecretaryRequest_(request,minutesIdentity_(request.token))});
    }
    if (['portalAccess', 'portalAdminSnapshot', 'portalSetPermission', 'portalSetCatalogRemoval', 'portalBikeRead', 'portalBikeWrite'].includes(request.action)) {
      return minutesOutput_({ok: true, ...portalControlRequest_(request, minutesIdentity_(request.token))});
    }
    if (request.minutesToken) return minutesOutput_({ok: true, ...minutesReadLink_(request)});
    const roster = minutesRoster_();
    if (request.reviewToken) return minutesOutput_({ok: true, ...minutesGuestReview_(request, roster)});
    const email = minutesIdentity_(request.token);
    const actor = minutesActor_(email, roster);
    if (!actor.member && !actor.president && !actor.secretary && !actor.testReader) throw Error('This account does not have minutes access.');
    return minutesOutput_({ok: true, ...minutesRequest_(request, actor, roster)});
  } catch (error) {
    return minutesOutput_({ok: false, error: error.message || 'The minutes request failed.'});
  }
}

function minutesOutput_(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}

function minutesIdentity_(token) {
  if (typeof token !== 'string' || !/^[A-Za-z0-9._~-]{20,4096}$/.test(token)) throw Error('Sign in through the club portal.');
  const responses = UrlFetchApp.fetchAll([
    {url: 'https://oauth2.googleapis.com/tokeninfo?access_token=' + encodeURIComponent(token), muteHttpExceptions: true},
    {url: 'https://www.googleapis.com/oauth2/v2/userinfo', headers: {Authorization: 'Bearer ' + token}, muteHttpExceptions: true}
  ]);
  if (responses.some(response => response.getResponseCode() !== 200)) throw Error('Sign in again through the club portal.');
  const [session, account] = responses.map(response => JSON.parse(response.getContentText()));
  if ((session.aud || session.issued_to) !== MINUTES.client || account.verified_email !== true) throw Error('Use the verified Google account associated with the club roster.');
  return minutesEmail_(account.email);
}

function minutesEmail_(value) {
  const email = String(value || '').trim().toLowerCase();
  return /^[^\s,@;]+@[^\s,@;]+\.[^\s,@;]+$/.test(email) ? email : '';
}

function minutesRoster_() {
  const year = Utilities.formatDate(new Date(), 'America/New_York', 'yyyy');
  const response = Sheets.Spreadsheets.Values.batchGet(MINUTES.roster, {
    ranges: ["'" + year + "'!A1:V", "'Officer List'!A1:AZ120"],
    valueRenderOption: 'FORMATTED_VALUE'
  });
  const [members, slate] = (response.valueRanges || []).map(range => range.values || []);
  if (members?.[0]?.[0] !== 'Status' || members[0][21] !== 'Email' || !slate?.[0]) {
    throw Error('The current year roster or Officer List is unavailable.');
  }
  const columns = slate[0].map((heading, index) => ({heading: heading.trim(), index}))
    .filter(({heading}) => new RegExp('^' + year + '-(?:Voted|Update#\\d+)', 'i').test(heading))
    .sort((a, b) => minutesSlateRank_(b.heading) - minutesSlateRank_(a.heading));
  if (!columns.length) throw Error('Add the current year to Officer List.');
  return minutesDirectory_(members.slice(1), slate.slice(1), columns.map(column => column.index));
}

function minutesSlateRank_(heading) {
  return Number(heading.match(/#(\d+)/)?.[1] || 0);
}

function minutesName_(value) {
  return String(value || '').toLowerCase().replace(/[.,]/g, '').replace(/\s+/g, ' ').trim();
}

function minutesDirectory_(rows, slate, columns) {
  const active = rows.filter(row => String(row[0]).trim().toLowerCase() === 'active');
  const activeRoster = active.map(row => ({name: [row[2], row[1]].filter(Boolean).join(' ').trim(), email: minutesEmail_(row[21])}))
    .filter(member => member.name || member.email);
  const members = activeRoster.filter(member => member.email);
  const board = [];
  const officers = {};
  slate.forEach(row => {
    const role = minutesName_(row[0]);
    if (!/^(president|vice president|treasurer|secretary|director|(?:srg|sgt|sergeant) at arms)$/.test(role)) return;
    const name = columns.map(column => row[column]).find(value => String(value || '').trim());
    if (!name) return;
    const normalized = minutesName_(name);
    const exact = members.filter(member => minutesName_(member.name) === normalized);
    const matches = exact.length ? exact : members.filter(member => normalized === minutesName_(member.name) + 's');
    if (matches.length > 1) throw Error('An officer matches more than one roster entry.');
    if (matches.length !== 1) return;
    const member = matches[0];
    board.push(member);
    if (role === 'president' || role === 'secretary') {
      if (officers[role]) throw Error('More than one current ' + role + ' is listed.');
      officers[role] = member;
    }
  });
  const directory = rows.map(row => ({
    name: [row[2], row[1]].filter(Boolean).join(' ').trim(),
    email: minutesEmail_(row[21]), status: String(row[0] || '').trim().toLowerCase()
  })).filter(person => person.name && person.email);
  return {members, activeRoster, directory, board, president: officers.president, secretary: officers.secretary};
}

function minutesOfficeEmail_(member, role, roster) {
  if (roster.members.filter(person => person.email === member.email).length === 1) return member.email;
  if (role === 'president') return MINUTES.president;
  if (role === 'secretary') return 'secretary@boneshakerssocialclub.com';
  return '';
}

function minutesBoardDirectory_(roster) {
  return roster.board.map(member => {
    const role = member === roster.president ? 'president' : member === roster.secretary ? 'secretary' : '';
    return {...member, email: minutesOfficeEmail_(member, role, roster)};
  });
}

function minutesActor_(email, roster) {
  return {
    email,
    testReader: email === MINUTES.testDistribution,
    president: Boolean(roster.president && (email === minutesOfficeEmail_(roster.president, 'president', roster) || email === MINUTES.president || email === 'bsscvb@boneshakerssocialclub.com')),
    secretary: Boolean(roster.secretary && (email === minutesOfficeEmail_(roster.secretary, 'secretary', roster) || email === 'secretary@boneshakerssocialclub.com')),
    board: minutesBoardDirectory_(roster).some(member => member.email === email),
    member: roster.members.some(member => member.email === email)
  };
}

function minutesStorage_() {
  const id = PropertiesService.getScriptProperties().getProperty('MINUTES_FOLDER');
  if (!id) throw Error('The club has not activated minutes storage.');
  return DriveApp.getFolderById(id);
}

function minutesRecord_(folder, id, prefix = '') {
  if (!/^[0-9a-f-]{36}$/.test(String(id || ''))) throw Error('Minutes record unavailable.');
  const files = folder.getFilesByName(prefix + id + '.json');
  if (!files.hasNext()) throw Error('Minutes record unavailable.');
  const file = files.next();
  return {file, record: JSON.parse(file.getBlob().getDataAsString())};
}

function minutesCanRead_(record, actor) {
  if (record.testRun) return actor.president || (actor.testReader && record.status === 'published');
  if (actor.president || actor.secretary) return true;
  return record.status === 'published' && (record.type === 'general' && record.audience === 'members' ? actor.member : actor.board);
}

function minutesSummary_(record) {
  const {id, type, date, title, status, version, publishedAt, audience, testRun} = record;
  return {id, type, date, title, status, version, publishedAt, audience, testRun};
}

function minutesView_(record, actor) {
  if (!minutesCanRead_(record, actor)) throw Error('Minutes record unavailable.');
  const reading = record.status === 'published' && record.delivery?.entries?.[actor.email] === 'sent' &&
    record.delivery?.engagement?.[actor.email];
  const readStatus = reading ? {acknowledgedAt: reading.acknowledgedAt || null} : undefined;
  const publishedLayout = record.status === 'published' ? minutesPublishedLayout_(record.publishedText) : undefined;
  if (actor.president || actor.secretary) {
    const {attachment, reviewAccess, delivery, ...review} = record;
    return {...review, publishedLayout, readStatus, delivery: actor.president && delivery ? {entries: delivery.entries} : undefined, document: record.status === 'published' ? undefined : minutesDocument_(record), attachment: {name: attachment.name}};
  }
  return {...minutesSummary_(record), publishedLayout, readStatus, publishedText: record.publishedText};
}

function minutesRequest_(request, actor, roster) {
  const {action} = request;
  if (['catalogPlacementPermission', 'catalogPlacementSave', 'catalogPlacementReset'].includes(action)) {
    return catalogPlacementRequest_(request, actor);
  }
  if (String(action).startsWith('clubEmail')) return clubEmailRequest_(request, actor, roster);
  if (['senderStatus','beginSenderConnection','connectSender'].includes(action)) {
    minutesRequire_(actor.president, 'Only the President can connect the distribution mailbox.');
    const mailbox = minutesSenderStatus_();
    if (action === 'senderStatus') return {mailbox};
    minutesRequire_(mailbox.configured, 'Gmail OAuth is not configured for the minutes service.');
    const cache = CacheService.getScriptCache();
    const key = 'minutes-sender-' + actor.email;
    if (action === 'beginSenderConnection') {
      const state = Utilities.getUuid();
      cache.put(key, state, 600);
      return {mailbox, state};
    }
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      minutesRequire_(request.state && cache.get(key) === request.state, 'The Gmail connection request expired. Start again.');
      cache.remove(key);
      minutesConnectSender_(request.code);
      return {mailbox: minutesSenderStatus_()};
    } finally {
      lock.releaseLock();
    }
  }
  const folder = minutesStorage_();
  if (action === 'engagementOverview') {
    minutesRequire_(actor.president, 'Only the President can view minutes engagement.');
    const meetings = [];
    const files = folder.getFiles();
    while (files.hasNext()) {
      const file = files.next();
      if (!/^[a-f0-9-]{36}\.json$/.test(file.getName())) continue;
      const record = JSON.parse(file.getBlob().getDataAsString());
      if (!record.testRun && record.status === 'published' && record.delivery) {
        meetings.push({...minutesSummary_(record), recipients: minutesEngagementReport_(record)});
      }
    }
    return {roster: roster.activeRoster, meetings: meetings.sort((a, b) => b.date.localeCompare(a.date))};
  }
  if (action === 'list') {
    const records = [];
    const files = folder.getFiles();
    while (files.hasNext()) {
      const file = files.next();
      if (!/^[0-9a-f-]{36}\.json$/.test(file.getName())) continue;
      const record = JSON.parse(file.getBlob().getDataAsString());
      if (minutesCanRead_(record, actor)) records.push(minutesSummary_(record));
    }
    records.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
    return {actor, records, finalTextEditing: true, anchoredComments: true, engagement: true, secretarySender: true, publishedDesign: true, testMode: MINUTES.testMode, secretary: roster.secretary?.name || ''};
  }
  if (action === 'get' && !request.emailLink) return {record: minutesView_(minutesRecord_(folder, request.id).record, actor)};
  if (action === 'approvedPdf' || action === 'notificationPreview') {
    const {record} = minutesRecord_(folder, request.id);
    minutesRequire_(record.status === 'published' && minutesCanRead_(record, actor), 'Published minutes unavailable.');
    if (action === 'approvedPdf') {
      const pdf = minutesApprovedPdf_(record);
      return {data: Utilities.base64Encode(pdf.getBytes()), filename: pdf.getName()};
    }
    minutesRequire_(actor.president, 'Only the President can preview distribution email.');
    const to = minutesRecipients_(record, roster)[0]?.email || 'Preview only';
    const notification = minutesDistributionMessage_(record, to, minutesLink_(record.id));
    return {notification: {to, from: MINUTES.distributionSender, subject: notification.subject, html: notification.htmlBody}};
  }
  if (action === 'original') {
    if (!actor.president && !actor.secretary) throw Error('The original upload is available to the reviewers.');
    const record = minutesRecord_(folder, request.id).record;
    minutesRequire_(minutesCanRead_(record, actor), 'Minutes record unavailable.');
    const {attachment} = record;
    const bytes = DriveApp.getFileById(attachment.id).getBlob().getBytes();
    return {name: attachment.name, mime: attachment.mime, data: Utilities.base64Encode(bytes)};
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    if (action === 'create') return {record: minutesView_(minutesCreate_(folder, request, actor), actor)};
    const {file, record} = minutesRecord_(folder, request.id);
    if (!minutesCanRead_(record, actor)) throw Error('Minutes record unavailable.');
    if (action === 'get' || action === 'acknowledge') {
      if (minutesEngagementEvent_(record, actor, action, request.emailLink)) file.setContent(JSON.stringify(record));
      return {record: minutesView_(record, actor)};
    }
    if (action === 'engagement') {
      minutesRequire_(actor.president && record.status === 'published', 'Only the President can view minutes engagement.');
      return {roster: roster.activeRoster, recipients: minutesEngagementReport_(record)};
    }
    if (action === 'recipients') {
      minutesRequire_(actor.president && record.status === 'published', 'Only the President can distribute published minutes.');
      const recipients = minutesRecipients_(record, roster);
      const missing = !record.testRun && !MINUTES.testMode && (record.type !== 'general' || record.audience === 'board') ? minutesBoardDirectory_(roster).filter(member => !member.email).map(member => member.name) : [];
      return {recipients, missing, mailbox: minutesSenderStatus_(), version: record.version, fingerprint: minutesFingerprint_(recipients), delivery: record.delivery ? {entries: record.delivery.entries} : null};
    }
    minutesRequire_(request.version === record.version, 'This record changed. Reopen it to load the latest version.');
    if (action === 'notify') return minutesNotify_(record, file, request, actor, roster);
    if (action === 'retryReviewNotice') return minutesRetry_(record, file, actor, roster);
    minutesTransition_(record, request, actor, roster);
    record.version++;
    file.setContent(JSON.stringify(record));
    if (record.reviewNotice?.state === 'queued') minutesSendReview_(record, file, roster);
    return {record: minutesView_(record, actor)};
  } finally {
    lock.releaseLock();
  }
}

function minutesRequire_(condition, error) {
  if (!condition) throw Error(error);
}

function minutesText_(value, max, label, required = true) {
  minutesRequire_(typeof value === 'string' && value.length <= max, 'Invalid ' + label + '.');
  const text = value.replace(/\r\n?/g, '\n').trim();
  minutesRequire_(!required || text.length, 'Enter ' + label + '.');
  return text;
}

function minutesCreate_(folder, request, actor) {
  minutesRequire_(actor.president, 'Only the President can upload minutes.');
  minutesRequire_(Object.hasOwn(MINUTES.sections, request.type), 'Choose the meeting type.');
  const title = minutesText_(request.title, 120, 'a title');
  const date = String(request.date || '');
  const parsed = new Date(date + 'T12:00:00Z');
  minutesRequire_(/^\d{4}-\d{2}-\d{2}$/.test(date) && !isNaN(parsed) && parsed.toISOString().slice(0, 10) === date, 'Enter a valid meeting date.');
  const name = minutesText_(request.name, 180, 'the source filename');
  const extension = name.split('.').pop().toLowerCase();
  minutesRequire_(Object.hasOwn(MINUTES.files, extension), 'Upload a PDF, Word document, or text file.');
  const data = request.data;
  minutesRequire_(typeof data === 'string' && data.length > 0 && data.length <= 6990508 && /^[A-Za-z0-9+/]+={0,2}$/.test(data), 'Upload a document up to 5 MB.');
  const bytes = Utilities.base64Decode(data);
  minutesRequire_(bytes.length <= 5242880, 'Upload a document up to 5 MB.');
  const id = String(request.id || '');
  minutesRequire_(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id), 'Reopen the upload form.');
  if (folder.getFilesByName(id + '.json').hasNext()) return minutesRecord_(folder, id).record;
  const mime = MINUTES.files[extension];
  const draft = minutesText_(String(request.text || '').trim() || minutesExtract_(bytes, extension), 60000, 'the editable minutes');
  const attachment = folder.createFile(Utilities.newBlob(bytes, mime, id + '.' + extension));
  const record = {id, type: request.type, date, title, draft, version: 1, status: 'draft', suggestions: [], history: [], attachment: {id: attachment.getId(), name, mime}};
  try {
    folder.createFile(id + '.json', JSON.stringify(record), MimeType.PLAIN_TEXT);
  } catch (error) {
    attachment.setTrashed(true);
    throw error;
  }
  return record;
}

function minutesExtract_(bytes, extension) {
  if (extension === 'txt') return Utilities.newBlob(bytes).getDataAsString('UTF-8');
  if (extension === 'pdf') throw Error('Paste the editable text of the PDF for line-by-line review.');
  return minutesWordParagraphs_(bytes).map(paragraph => paragraph.runs.map(run => run.text).join('')).join('\n');
}

function minutesDocument_(record) {
  if (record.attachment?.mime !== MINUTES.files.docx) return undefined;
  try {
    return minutesWordParagraphs_(DriveApp.getFileById(record.attachment.id).getBlob().getBytes());
  } catch (error) {
    return undefined;
  }
}

function minutesWordParagraphs_(bytes) {
  const document = Utilities.unzip(Utilities.newBlob(bytes, 'application/zip'))
    .find(file => file.getName() === 'word/document.xml');
  minutesRequire_(document, 'This Word file is missing its document body.');
  const source = document.getDataAsString('UTF-8');
  minutesRequire_(source.length <= 3000000 && !/<!DOCTYPE/i.test(source), 'Paste the editable text for this Word document.');
  const root = XmlService.parse(source).getRootElement();
  const ns = root.getNamespace();
  const body = root.getChild('body', ns);
  minutesRequire_(body, 'This Word file is missing its document body.');
  const value = (node, name) => node?.getChild(name, ns)?.getAttribute('val', ns)?.getValue();
  const enabled = (node, name) => Boolean(node?.getChild(name, ns)) && !['0','false','off','none'].includes(value(node, name));
  function runs(node, style = {}) {
    if (node.getNamespace().getURI() === ns.getURI()) {
      const name = node.getName();
      if (name === 't' || name === 'tab' || name === 'br') {
        return [{...style, text: name === 't' ? node.getText() : name === 'tab' ? '\t' : '\n'}];
      }
      if (name === 'r') {
        const properties = node.getChild('rPr', ns);
        style = {bold: enabled(properties, 'b'), italic: enabled(properties, 'i'), underline: enabled(properties, 'u'),
          size: Number(value(properties, 'sz')) || undefined};
      }
    }
    return node.getChildren().flatMap(child => runs(child, style));
  }
  function paragraphs(node) {
    if (node.getName() === 'p' && node.getNamespace().getURI() === ns.getURI()) {
      const properties = node.getChild('pPr', ns);
      const style = value(properties, 'pStyle') || '';
      const align = value(properties, 'jc');
      const spacing = properties?.getChild('spacing', ns);
      const indent = properties?.getChild('ind', ns);
      return [{style, align, before: Number(spacing?.getAttribute('before', ns)?.getValue()) || undefined,
        after: Number(spacing?.getAttribute('after', ns)?.getValue()) || undefined,
        indent: Number(indent?.getAttribute('left', ns)?.getValue()) || undefined, runs: runs(node)}];
    }
    return node.getChildren().flatMap(paragraphs);
  }
  return paragraphs(body);
}

function minutesSuggestions_(draft, suggestions) {
  minutesRequire_(Array.isArray(suggestions) && suggestions.length <= 60, 'Submit up to 60 suggestions per review.');
  const lines = draft.split('\n');
  const result = suggestions.map(({start, end, replacement, reason}, index) => {
    minutesRequire_(Number.isInteger(start) && Number.isInteger(end) && start >= 1 && end >= start && end <= lines.length, 'Choose valid line numbers.');
    const original = lines.slice(start - 1, end).join('\n');
    const revised = minutesText_(replacement, 10000, 'replacement text', false);
    minutesRequire_(revised !== original, 'Each suggestion needs a change.');
    return {id: index + 1, start, end, original, replacement: revised, reason: minutesText_(reason, 1500, 'a review note', false)};
  }).sort((a,b) => a.start - b.start);
  minutesRequire_(result.every((item, index) => index === 0 || result[index - 1].end < item.start), 'Suggestions cannot overlap.');
  return result;
}

function minutesComments_(draft, comments = []) {
  minutesRequire_(Array.isArray(comments) && comments.length <= 60, 'Submit up to 60 comments.');
  return comments.map(({start, end, text}) => {
    minutesRequire_(Number.isInteger(start) && Number.isInteger(end) &&
      start >= 0 && end > start && end <= draft.length && draft.slice(start, end).trim(),
      'Highlight the text that your comment refers to.');
    return {start, end, quote: draft.slice(start, end), text: minutesText_(text, 1500, 'a comment')};
  });
}

function minutesApply_(record, decisions) {
  const lines = record.draft.split('\n');
  minutesRequire_(decisions && typeof decisions === 'object' && record.suggestions.every(s => ['accept','decline'].includes(decisions[s.id])), 'Accept or decline every suggestion.');
  for (const suggestion of record.suggestions.slice().reverse()) {
    if (decisions[suggestion.id] === 'accept') {
      lines.splice(suggestion.start - 1, suggestion.end - suggestion.start + 1, ...(
        suggestion.replacement ? suggestion.replacement.split('\n') : []
      ));
    }
  }
  return minutesText_(lines.join('\n'), 60000, 'the resulting minutes');
}

function minutesTransition_(record, request, actor, roster) {
  const {action} = request;
  let event;
  const date = new Date().toISOString();
  if (action === 'submit') {
    minutesRequire_(actor.president && record.status === 'draft', 'Only the President can submit a draft.');
    if (MINUTES.testMode) record.testRun = true;
    minutesRequire_(minutesReviewRecipient_(record, roster), 'The Secretary must have an active roster entry and email.');
    record.status = 'secretary';
    record.reviewNotice = {state: 'queued', target: 'secretary'};
    event = {action, date, actor: actor.email};
  } else if (action === 'return') {
    minutesRequire_(actor.secretary && record.status === 'secretary', 'Only the Secretary can return minutes in review.');
    minutesRequire_(roster.president, 'The President must have an active roster entry.');
    record.suggestions = minutesSuggestions_(record.draft, request.suggestions || []);
    record.comments = minutesComments_(record.draft, request.comments);
    record.secretaryNote = minutesText_(request.note, 2000, 'a review note', false);
    delete record.reviewAccess;
    record.status = 'president';
    record.reviewNotice = {state: 'queued', target: 'president'};
    event = {action, date, actor: actor.email, note: record.secretaryNote, comments: record.comments};
  } else if (action === 'publish' || action === 'resubmit') {
    minutesRequire_(actor.president && record.status === 'president', 'Only the President can decide after Secretary review.');
    const note = minutesText_(request.note, 2000, 'a review note', false);
    const acceptedText = minutesApply_(record, request.decisions);
    const text = request.finalText === undefined ? acceptedText : minutesText_(request.finalText, 60000, 'the final minutes');
    event = {action, date, actor: actor.email, note, suggestions: record.suggestions.map(s => ({...s, decision: request.decisions[s.id]}))};
    if (text !== acceptedText) event.presidentEditedText = true;
    if (action === 'publish') {
      minutesRequire_(['members', 'board'].includes(request.audience), 'Choose who can read the published minutes.');
      record.audience = record.type === 'general' ? request.audience : 'board';
      record.publishedText = text;
      record.publishedAt = date;
      record.status = 'published';
      record.reviewNotice = null;
    } else {
      minutesRequire_(roster.secretary, 'The Secretary must have an active roster entry and email.');
      record.draft = text;
      record.status = 'secretary';
      record.reviewNotice = {state: 'queued', target: 'secretary'};
    }
    record.suggestions = [];
    delete record.secretaryNote;
    delete record.comments;
  } else {
    throw Error('Unknown minutes action.');
  }
  record.history.push(event);
}

function minutesLink_(id) {
  return MINUTES.portal + '?minutes=' + encodeURIComponent(id);
}

function minutesReaderLink_(id, token) {
  return MINUTES.portal + 'minutes-read.html#' + id + '.' + token;
}

function minutesReadLink_(request) {
  const isEmail = request.clubEmail === true;
  const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
  const unavailable = 'This minutes link is unavailable.';
  minutesRequire_(uuid.test(request.id || '') && uuid.test(request.minutesToken || '') &&
    ['get', 'approvedPdf', 'viewMetrics'].includes(request.action), unavailable);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  let record;
  try {
    const stored = minutesRecord_(minutesStorage_(), request.id, isEmail ? 'email-' : '');
    record = stored.record;
    minutesRequire_(record.status === 'published', unavailable);
    const email = Object.keys(record.delivery?.entries || {}).find(address =>
      record.delivery.entries[address] === 'sent' &&
      record.delivery.engagement?.[address]?.link === request.minutesToken);
    minutesRequire_(email, unavailable);
    if (request.action === 'viewMetrics') {
      const row = record.delivery.engagement[email];
      const session = String(request.session || '');
      minutesRequire_(uuid.test(session), unavailable);
      const seconds = Number(request.seconds), depth = Number(request.depth);
      minutesRequire_(Number.isFinite(seconds) && seconds >= 0 && seconds <= 86400 && Number.isFinite(depth) && depth >= 0 && depth <= 100, unavailable);
      row.views = row.views || {};
      const prior = row.views[session];
      minutesRequire_(prior || Object.keys(row.views).length < 500, 'Viewing history limit reached.');
      row.views[session] = {seconds: Math.max(prior?.seconds || 0, Math.floor(seconds)), depth: Math.max(prior?.depth || 0, Math.floor(depth))};
      row.lastViewedAt = new Date().toISOString();
      stored.file.setContent(JSON.stringify(record));
      return {tracked: true};
    }
    if (request.action === 'get' && minutesEngagementEvent_(record, {email}, 'get', request.minutesToken)) {
      stored.file.setContent(JSON.stringify(record));
    }
    if (request.action === 'approvedPdf') {
      const row = record.delivery.engagement[email];
      row.pdfDownloads = (row.pdfDownloads || 0) + 1;
      stored.file.setContent(JSON.stringify(record));
    }
  } finally {
    lock.releaseLock();
  }
  if (request.action === 'approvedPdf') {
    const pdf = minutesApprovedPdf_(record);
    return {data: Utilities.base64Encode(pdf.getBytes()), filename: pdf.getName()};
  }
  return {record: {id: record.id, title: record.title, date: record.date, type: record.type,
    testRun: record.testRun, sender: record.sender, bodyHtml: isEmail ? record.bodyHtml : undefined,
    publishedLayout: isEmail ? clubEmailLayout_(record.publishedText) : minutesPublishedLayout_(record.publishedText)}};
}

function minutesReviewDigest_(token) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token));
}

function minutesGuestReview_(request, roster) {
  minutesRequire_(['get', 'return'].includes(request.action) && /^[a-f0-9]{64}$/.test(request.reviewToken), 'Review link unavailable.');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const {file, record} = minutesRecord_(minutesStorage_(), request.id);
    const access = record.reviewAccess;
    const secretaryEmail = minutesReviewRecipient_(record, roster);
    minutesRequire_(record.status === 'secretary' && access && access.expiresAt > Date.now() &&
      access.email === secretaryEmail && access.digest === minutesReviewDigest_(request.reviewToken),
      'This review link has expired or the review is closed.');
    if (request.action === 'get') return {record: {...minutesSummary_(record), draft: record.draft, document: minutesDocument_(record), anchoredComments: true}};
    minutesRequire_(request.version === record.version, 'This record changed. Reopen the link to review the latest version.');
    minutesTransition_(record, request, {secretary: true, email: secretaryEmail}, roster);
    record.version++;
    file.setContent(JSON.stringify(record));
    minutesSendReview_(record, file, roster);
    return {reviewSubmitted: true};
  } finally {
    lock.releaseLock();
  }
}

function minutesReviewRecipient_(record, roster) {
  return record.testRun ? MINUTES.testSecretary : roster.secretary && minutesOfficeEmail_(roster.secretary, 'secretary', roster);
}

function minutesHtml_(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[char]);
}

function minutesPublishedLayout_(text) {
  const lines = String(text || '').split('\n').map(line => line.trim())
    .filter(line => line && !/^---+$/.test(line));
  while (/^(?:BoneShakers Social Club|(?:General|Board|Emergency) Meeting Minutes)$/i.test(lines[0] || '')) lines.shift();
  return lines.map(line => ({
    text: line,
    heading: /^\s*(?:\d{1,2}[.)]?\s+[^.!?]{2,80}|call to order|adjournment|old business|new business|treasurer.s report|officer reports)\s*$/i.test(line)
  }));
}

function minutesApprovedPdf_(record) {
  const logoUrls = ['bssc-favicon.png', 'assets/bft-logo.webp'];
  const logos = UrlFetchApp.fetchAll(logoUrls.map(path => ({url: MINUTES.portal + path, muteHttpExceptions: true})))
    .map(response => {
      minutesRequire_(response.getResponseCode() === 200, 'The club logos could not load. Try the PDF again.');
      const blob = response.getBlob();
      return 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
    });
  const date = Utilities.formatDate(new Date(record.date + 'T12:00:00Z'), 'America/New_York', 'MMMM d, yyyy');
  const layout = record.sender ? clubEmailLayout_(record.publishedText) : minutesPublishedLayout_(record.publishedText);
  const content = (record.sender && record.bodyHtml) || layout.map(line => {
    const value = minutesHtml_(line.text);
    if (!value.trim()) return '<div style="height:7pt"></div>';
    return line.heading ? '<h2>' + value + '</h2>' : '<p>' + value + '</p>';
  }).join('');
  const html = '<!doctype html><html><head><meta charset="utf-8"><style>' +
    '@page{size:letter;margin:0.65in}body{font:11pt/1.52 Arial,sans-serif;color:#181818;margin:0}' +
    'table{width:100%;border-collapse:collapse}h1{font-size:24pt;line-height:1.16;margin:5pt 0 7pt}' +
    'h2{font-size:13pt;color:#a61029;margin:11pt 0 3pt;page-break-after:avoid}' +
    'p{margin:0 0 4pt;white-space:pre-wrap;overflow-wrap:anywhere;orphans:2;widows:2}' +
    '.header{border-bottom:3pt solid #c8102e;padding:10pt 0 13pt;margin-bottom:17pt}' +
    '.brand{color:#a61029;font-size:9pt;font-weight:bold;letter-spacing:1pt}.meta{color:#4b4b4b;font-size:10pt}' +
    '</style></head><body><div class="header"><table><tr><td style="text-align:left">' +
    '<img src="' + logos[0] + '" alt="BoneShakers Social Club" width="82" height="82">' +
    '</td><td style="text-align:right"><img src="' + logos[1] + '" alt="Bikes for Tykes" width="82" height="82"></td></tr>' +
    '<tr><td colspan="2" style="padding-top:12pt"><div class="brand">BONESHAKERS SOCIAL CLUB</div><h1>' + minutesHtml_(record.title) +
    '</h1><div class="meta">' + minutesHtml_((record.sender || MINUTES.sections[record.type] + ' meeting') + ' · ' + date + (record.testRun ? ' · TEST COPY' : '')) +
    '</div></td></tr></table></div>' + content + '</body></html>';
  const filename = record.title.replace(/[^a-z0-9 _.-]/gi, '').trim() || 'Meeting Minutes';
  return HtmlService.createHtmlOutput(html).getAs(MimeType.PDF).setName(filename + '.pdf');
}

function minutesDistributionMessage_(record, email, url) {
  const meeting = MINUTES.sections[record.type];
  const date = Utilities.formatDate(new Date(record.date + 'T12:00:00Z'), 'America/New_York', 'MMMM d, yyyy');
  const subject = (record.testRun ? '[BSSC TEST] ' : '') + 'BSSC ' + meeting + ' Meeting Minutes | ' + date;
  const testLabel = record.testRun ? '<p style="margin:0 0 8px;font-size:12px;color:#a51d35">TEST WORKFLOW</p>' : '';
  const htmlBody = `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f5f4f2;color:#211e1e;font-family:Arial,sans-serif"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background:#fff;border:1px solid #e8e4df;border-top:4px solid #a51d35;border-radius:8px;text-align:left"><tr><td style="padding:25px 28px 12px"><table role="presentation" cellspacing="0" cellpadding="0"><tr><td style="padding-right:10px"><img width="38" height="38" alt="" src="https://boneshakerssocialclub.org/management/bssc-favicon.png" style="display:block"></td><td style="font-size:12px;font-weight:bold;letter-spacing:1px;color:#625754">BONESHAKERS SOCIAL CLUB</td></tr></table></td></tr><tr><td style="padding:8px 28px 24px">${testLabel}<p style="margin:0 0 8px;color:#a51d35;font-size:12px;font-weight:bold">${minutesHtml_(date.toUpperCase())}</p><h1 style="font-size:28px;line-height:1.2;margin:0 0 12px">${minutesHtml_(meeting)} Meeting Minutes</h1><p style="font-size:15px;line-height:1.6;margin:0 0 20px">The approved minutes from our ${minutesHtml_(date)} meeting are ready to read.</p><a href="${minutesHtml_(url)}" style="background:#a51d35;color:#fff;border-radius:6px;padding:13px 20px;display:inline-block;text-decoration:none;font-weight:bold;font-size:14px">Read the minutes</a><p style="font-size:12px;color:#665d58;margin:10px 0 0">No sign-in required.</p></td></tr><tr><td style="border-top:1px solid #eee8e3;padding:18px 28px;font-size:13px;line-height:1.5"><strong style="font-size:15px;color:#a51d35">Amy Melfy</strong><br>Secretary · BoneShakers Social Club<br><a href="mailto:secretary@boneshakerssocialclub.com" style="color:#514542">secretary@boneshakerssocialclub.com</a></td></tr><tr><td style="background:#faf8f6;padding:14px 28px 20px;color:#625754;font-size:11px;line-height:1.5"><strong>Confidentiality Notice</strong><p style="margin:6px 0 0">This email, including any attachments, is intended only for the designated recipient(s) and may contain confidential, privileged, or legally protected information. If you are not the intended recipient, any review, use, disclosure, or distribution is prohibited.</p><p style="margin:6px 0 0">Emails or their attachments containing personally identifiable information (PII) may include content subject to the Privacy Act of 1974 and are designated “Confidential – Privacy Sensitive.” Unauthorized use or disclosure may result in civil and criminal penalties.</p><p style="margin:6px 0 0">If you received this message in error, please notify the sender immediately by replying to this email and delete all copies.</p></td></tr></table></td></tr></table>`;
  const body = `The approved minutes from our ${date} meeting are ready to read.\n\n${url}\n\nAmy Melfy\nSecretary · BoneShakers Social Club\n\nConfidentiality Notice\nThis email, including any attachments, is intended only for the designated recipient(s) and may contain confidential, privileged, or legally protected information. If you are not the intended recipient, any review, use, disclosure, or distribution is prohibited.\n\nEmails or their attachments containing personally identifiable information (PII) may include content subject to the Privacy Act of 1974 and are designated “Confidential – Privacy Sensitive.” Unauthorized use or disclosure may result in civil and criminal penalties.\n\nIf you received this message in error, please notify the sender immediately by replying to this email and delete all copies.`;
  return {to: email, subject, body, htmlBody, name: 'BoneShakers Social Club'};
}

function minutesMessage_(record, email, title, description, action, url, footer) {
  const subject = (record.testRun ? '[BSSC TEST] ' : '') + title;
  const escape = value => String(value).replace(/[&<>"']/g, char =>
    ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[char]);
  const test = record.testRun ? 'Test workflow. This message is for the designated test inbox.\n\n' : '';
  const htmlBody = '<div style="background:#111113;padding:24px;font-family:Arial,sans-serif">' +
    '<div style="max-width:580px;margin:auto;background:#fff;border-radius:12px;overflow:hidden">' +
    '<div style="background:#0a0a0b;color:#fff;padding:20px;border-bottom:4px solid #c8102e;font-weight:bold">' +
    '<img width="46" height="46" alt="" style="vertical-align:middle;margin-right:12px" src="' + MINUTES.portal + 'bssc-favicon.png">BONESHAKERS SOCIAL CLUB</div>' +
    '<div style="padding:24px;color:#161616">' + (test ? '<p style="color:#a00d26"><strong>TEST WORKFLOW</strong></p>' : '') +
    '<h1 style="font-size:22px">' + escape(title) + '</h1><p>' + escape(description) + '</p>' +
    '<p><a style="display:inline-block;background:#c8102e;color:white;border-radius:6px;padding:12px 18px;text-decoration:none" href="' +
    escape(url) + '">' + escape(action) + '</a></p>' + (footer?.html || '') + '</div></div></div>';
  return {to: email, subject, body: test + description + '\n\n' + action + ': ' + url + (footer ? '\n\n' + footer.text : ''),
    htmlBody, name: 'BoneShakers Social Club'};
}

function minutesMail_(record, email, title, description, action, url) {
  MailApp.sendEmail(minutesMessage_(record, email, title, description, action, url));
}

function minutesSendReview_(record, file, roster) {
  const notice = record.reviewNotice;
  const email = notice.target === 'president' ? MINUTES.president : MINUTES.testMode && !record.testRun ? '' : minutesReviewRecipient_(record, roster);
  if (!email || MailApp.getRemainingDailyQuota() < 1) {
    notice.state = 'failed';
    notice.problem = email ? 'Email quota exhausted.' : 'No review recipient is configured.';
    file.setContent(JSON.stringify(record));
    return;
  }
  let link = minutesLink_(record.id);
  let instructions = 'Open the minutes in the portal:';
  if (notice.target === 'secretary') {
    const token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
    record.reviewAccess = {email, digest: minutesReviewDigest_(token), expiresAt: Date.now() + 7 * 86400000};
    link = MINUTES.portal + 'minutes-review.html#' + record.id + '.' + token;
    instructions = 'Use this private link within seven days to submit your review:';
  }
  delete notice.problem;
  notice.state = 'sending';
  file.setContent(JSON.stringify(record));
  try {
    const subject = notice.target === 'secretary' ? 'BoneShakers minutes ready for secretary review' : 'BoneShakers minutes ready for president decision';
    minutesMail_(record, email, subject,
      'The ' + MINUTES.sections[record.type] + ' meeting minutes dated ' + record.date + ' are ready. ' + instructions,
      notice.target === 'secretary' ? 'Review minutes' : 'Review secretary comments', link);
  } catch (error) {
    console.error('Minutes review email failed: ' + error.message);
    notice.state = 'failed';
    notice.problem = 'Google did not confirm the review email.';
    file.setContent(JSON.stringify(record));
    return;
  }
  notice.state = 'sent';
  notice.sentAt = new Date().toISOString();
  file.setContent(JSON.stringify(record));
}

function minutesRetry_(record, file, actor, roster) {
  minutesRequire_(actor.president || actor.secretary, 'Only the reviewers can retry this notification.');
  const isTestResend = actor.president && record.testRun && record.status === 'secretary' &&
    record.reviewNotice?.target === 'secretary';
  minutesRequire_(isTestResend || ['queued','failed'].includes(record.reviewNotice?.state), 'There is no review notification available to retry.');
  record.version++;
  file.setContent(JSON.stringify(record));
  minutesSendReview_(record, file, roster);
  return {record: minutesView_(record, actor)};
}

function minutesRecipients_(record, roster) {
  if (record.testRun) return [{name: 'Roster distribution test inbox', email: MINUTES.testDistribution}];
  if (MINUTES.testMode) return [];
  const general = record.type === 'general' && record.audience === 'members';
  const directory = general ? roster.members : minutesBoardDirectory_(roster);
  const offices = general ? {...MINUTES.boardDistribution, ...MINUTES.generalDistribution} : MINUTES.boardDistribution;
  const roleRecipients = Object.entries(offices).map(([mailbox, name]) => ({
    name, email: mailbox + '@boneshakerssocialclub.com'
  }));
  return [...new Map([...roleRecipients, ...directory.filter(member => member.email)].map(member => [member.email, member])).values()]
    .sort((a,b) => a.email.localeCompare(b.email));
}

function minutesFingerprint_(recipients) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256, JSON.stringify(recipients)
  ));
}

function minutesEngagementEvent_(record, actor, action, emailLink) {
  const row = record.status === 'published' && record.delivery?.entries?.[actor.email] === 'sent' &&
    record.delivery?.engagement?.[actor.email];
  if (action === 'acknowledge') {
    minutesRequire_(row, 'Reading acknowledgment is available to recipients of this distribution.');
    if (row.acknowledgedAt) return false;
    row.acknowledgedAt = new Date().toISOString();
    return true;
  }
  if (!row || !emailLink || row.link !== emailLink || row.firstOpenedAt) return false;
  row.firstOpenedAt = new Date().toISOString();
  return true;
}

function minutesEngagementReport_(record) {
  return Object.entries(record.delivery?.entries || {}).map(([email, deliveryState]) => {
    const row = record.delivery?.engagement?.[email];
    return {email, deliveryState, name: row?.name, sentAt: row?.sentAt,
      firstOpenedAt: row?.firstOpenedAt, lastViewedAt: row?.lastViewedAt,
      ...(row?.views ? {visits: Object.keys(row.views).length, viewingSeconds: Object.values(row.views).reduce((n,v)=>n+v.seconds,0), scrollDepth: Math.max(0,...Object.values(row.views).map(v=>v.depth)), pdfDownloads: row.pdfDownloads || 0} : row?.pdfDownloads ? {pdfDownloads: row.pdfDownloads} : {})};
  });
}

function minutesSenderStatus_() {
  const properties = PropertiesService.getScriptProperties();
  return {address: MINUTES.distributionSender,
    client: properties.getProperty('MINUTES_GMAIL_CLIENT_ID') || MINUTES.client,
    configured: Boolean(properties.getProperty('MINUTES_GMAIL_CLIENT_SECRET')),
    connected: Boolean(properties.getProperty('MINUTES_GMAIL_REFRESH_TOKEN')) &&
      properties.getProperty('MINUTES_GMAIL_AUTHORIZED_SENDER') === MINUTES.distributionSender};
}

function minutesGmailToken_(payload) {
  const properties = PropertiesService.getScriptProperties();
  const mailbox = minutesSenderStatus_();
  const response = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', {
    method: 'post', muteHttpExceptions: true,
    payload: {...payload, client_id: mailbox.client, client_secret: properties.getProperty('MINUTES_GMAIL_CLIENT_SECRET')}
  });
  minutesRequire_(response.getResponseCode() === 200, 'Google could not authorize this mailbox. Reconnect it before sending.');
  return JSON.parse(response.getContentText());
}

function minutesConnectSender_(code, sender = MINUTES.distributionSender) {
  minutesRequire_(typeof code === 'string' && code.length > 0 && code.length <= 4096, 'Google did not return an authorization code.');
  const origin = MINUTES.portal.match(/^https:\/\/[^/]+/)[0];
  const token = minutesGmailToken_({code, redirect_uri: origin, grant_type: 'authorization_code'});
  const response = UrlFetchApp.fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: {Authorization: 'Bearer ' + token.access_token}, muteHttpExceptions: true
  });
  minutesRequire_(response.getResponseCode() === 200, 'Google could not verify the mailbox identity.');
  const identity = JSON.parse(response.getContentText());
  minutesRequire_(identity.email_verified === true && minutesEmail_(identity.email) === sender,
    'Choose ' + sender + ' in the Google account picker.');
  minutesRequire_(String(token.scope || '').split(' ').includes(MINUTES.gmailScope) && token.refresh_token,
    'Google did not grant ongoing send permission. Reconnect and allow the Gmail send permission.');
  if (sender !== MINUTES.distributionSender) {
    PropertiesService.getScriptProperties().setProperty('CLUB_EMAIL_TOKEN_' + sender, token.refresh_token);
    return;
  }
  PropertiesService.getScriptProperties().setProperties({
    MINUTES_GMAIL_REFRESH_TOKEN: token.refresh_token, MINUTES_GMAIL_AUTHORIZED_SENDER: MINUTES.distributionSender
  });
}

function minutesGmailAccess_() {
  const mailbox = minutesSenderStatus_();
  minutesRequire_(mailbox.configured && mailbox.connected, 'Connect the secretary mailbox before sending minutes.');
  const refreshToken = PropertiesService.getScriptProperties().getProperty('MINUTES_GMAIL_REFRESH_TOKEN');
  const token = minutesGmailToken_({refresh_token: refreshToken, grant_type: 'refresh_token'});
  minutesRequire_(token.access_token, 'Google did not authorize the secretary mailbox.');
  return token.access_token;
}

function minutesSendFromSecretary_(accessToken, message, sender = MINUTES.distributionSender, name = 'Secretary') {
  minutesRequire_(minutesEmail_(message.to) === message.to, 'Invalid minutes recipient.');
  const head = [
    'From: BoneShakers Social Club ' + name + ' <' + sender + '>',
    ...(message.recipientType === 'cc' ? ['To: undisclosed-recipients:;', 'Cc: ' + message.to] :
      message.recipientType === 'bcc' ? ['To: undisclosed-recipients:;', 'Bcc: ' + message.to] : ['To: ' + message.to]),
    'Subject: =?UTF-8?B?' + Utilities.base64Encode(message.subject, Utilities.Charset.UTF_8) + '?=',
    'MIME-Version: 1.0', 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '',
    Utilities.base64Encode(message.htmlBody, Utilities.Charset.UTF_8).match(/.{1,76}/g).join('\r\n')
  ].join('\r\n');
  const response = UrlFetchApp.fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: {Authorization: 'Bearer ' + accessToken},
    payload: JSON.stringify({raw: Utilities.base64EncodeWebSafe(head, Utilities.Charset.UTF_8)})
  });
  const status = response.getResponseCode();
  if (status >= 400 && status < 500) return false;
  minutesRequire_(status === 200, 'Gmail did not confirm delivery.');
  return true;
}

function minutesNotify_(record, file, request, actor, roster) {
  minutesRequire_(actor.president && record.status === 'published', 'Only the President can distribute published minutes.');
  const recipients = minutesRecipients_(record, roster);
  minutesRequire_(recipients.length && request.fingerprint === minutesFingerprint_(recipients), 'The recipient list changed. Preview it again.');
  const previous = record.delivery?.entries || {};
  const pending = recipients.filter(member => !previous[member.email]);
  minutesRequire_(pending.length, 'All current recipients already have a sent or pending delivery.');
  const accessToken = minutesGmailAccess_();
  const engagement = record.delivery?.engagement || {};
  record.delivery = {entries: previous, engagement};
  for (const member of pending) {
    previous[member.email] = 'sending';
    const row = {name: member.name, link: Utilities.getUuid(), sentAt: new Date().toISOString()};
    engagement[member.email] = row;
    file.setContent(JSON.stringify(record));
    try {
      const sent = minutesSendFromSecretary_(accessToken, minutesDistributionMessage_(record, member.email, minutesReaderLink_(record.id, row.link)));
      if (!sent) {
        delete previous[member.email];
        delete engagement[member.email];
        file.setContent(JSON.stringify(record));
        return {record: minutesView_(record, actor), sendError: 'Gmail rejected the send. Verify Gmail API access and reconnect the secretary mailbox if needed.'};
      }
    } catch (error) {
      break;
    }
    previous[member.email] = 'sent';
    file.setContent(JSON.stringify(record));
  }
  return {record: minutesView_(record, actor)};
}

function clubEmailLayout_(body) {
  return body.split('\n').map(text => ({text}));
}

function clubEmailSenders_() {
  const names = {...MINUTES.boardDistribution, ...MINUTES.generalDistribution,
    grants: 'Grants', bsscgrants: 'BSSC Grants'};
  const properties = PropertiesService.getScriptProperties();
  const extra = JSON.parse(properties.getProperty('CLUB_EMAIL_ADDITIONAL_SENDERS') || '[]');
  const accounts = Object.entries(names).map(([key, name]) =>
    ({address: key + '@boneshakerssocialclub.com', name}));
  accounts.push({address: 'bsscvb@gmail.com', name: 'BoneShakers Gmail'});
  for (const address of extra) {
    if (minutesEmail_(address) === address && !accounts.some(account => account.address === address)) {
      accounts.push({address, name: address});
    }
  }
  const secretary = minutesSenderStatus_();
  return accounts.map(account => ({...account, connected: account.address === secretary.address ?
    secretary.connected : Boolean(properties.getProperty('CLUB_EMAIL_TOKEN_' + account.address))}));
}

function clubEmailGroups_() {
  return JSON.parse(PropertiesService.getScriptProperties().getProperty('CLUB_EMAIL_GROUPS') || '{}');
}

function clubEmailRecipients_(request, roster, actor, groups = clubEmailGroups_(), allowManual = true) {
  const directory = roster.directory || [];
  const audiences = {
    roster: directory,
    members: roster.members,
    board: minutesBoardDirectory_(roster).map((officer, index) => ({
      ...officer, email: officer.email || roster.board[index].email
    })),
    prospects: directory.filter(person => person.status === 'prospect'),
    self: [{name: 'My signed-in account', email: actor.email}]
  };
  const byAddress = new Map(directory.map(person => [person.email, person]));
  const audience = String(request.audience || '');
  let entries = Object.hasOwn(audiences, audience) ? audiences[audience] : [];
  if (audience === 'individual' && Array.isArray(request.people)) {
    entries = request.people.map(value => {
      const email = minutesEmail_(value);
      return byAddress.get(email) || (allowManual && email.length <= 254 &&
        /^[a-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(email) ? {name: email, email} : null);
    });
  }
  if (Object.hasOwn(groups, audience)) {
    return clubEmailRecipients_({audience: 'individual', people: groups[audience].people}, roster, actor, groups, false);
  }
  return [...new Map(entries.filter(person => person?.email).map(person =>
    [person.email, {name: person.name, email: person.email}])).values()].sort((a, b) => a.email.localeCompare(b.email));
}

const CLUB_EMAIL_RICH_TAGS = new Set([
  'a', 'b', 'blockquote', 'br', 'caption', 'code', 'del', 'div', 'em', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'hr', 'i', 'li', 'ol', 'p', 'pre', 's', 'span', 'strong', 'sub', 'sup', 'table', 'tbody', 'td', 'th', 'thead', 'tfoot', 'tr', 'u', 'ul'
]);
const CLUB_EMAIL_VOID_TAGS = new Set(['br', 'hr']);
const CLUB_EMAIL_INLINE_STYLES = new Set([
  'background-color', 'color', 'font-family', 'font-size', 'font-style', 'font-weight', 'line-height',
  'margin', 'margin-top', 'margin-bottom', 'margin-left', 'margin-right', 'padding', 'padding-top', 'padding-bottom',
  'padding-left', 'padding-right', 'text-align', 'text-decoration', 'white-space', 'border-collapse'
]);
const CLUB_EMAIL_BODY_STYLE = 'font-family:Arial,sans-serif;font-size:15px;line-height:1.55;color:#182432;overflow-wrap:anywhere';
const CLUB_EMAIL_DEFAULT_STYLES = {
  p: 'margin:0 0 12px', h1: 'font-size:28px;margin:0 0 12px', h2: 'font-size:22px;margin:0 0 10px',
  h3: 'font-size:18px;margin:0 0 8px', ul: 'margin:0 0 12px;padding-left:24px',
  ol: 'margin:0 0 12px;padding-left:24px', li: 'margin:0 0 4px',
  blockquote: 'margin:0 0 12px;padding-left:12px;border-left:3px solid #a6b6c0',
  pre: 'white-space:pre-wrap;margin:0 0 12px', table: 'border-collapse:collapse;margin:0 0 12px',
  td: 'padding:5px 8px;border:1px solid #a6b6c0', th: 'padding:5px 8px;border:1px solid #a6b6c0'
};

function clubEmailRichHtml_(text, content) {
  const wrap = html => '<div style="' + CLUB_EMAIL_BODY_STYLE + '">' + html + '</div>';
  if (content == null) return wrap('<div style="white-space:pre-wrap">' + minutesHtml_(text).replace(/\n/g, '<br>') + '</div>');
  minutesRequire_(Array.isArray(content) && JSON.stringify(content).length <= 250000, 'The formatted message is too large.');
  let nodes = 0;
  function render(entries, depth) {
    minutesRequire_(depth <= 35, 'The message formatting is nested too deeply.');
    return entries.map(entry => {
      minutesRequire_(++nodes <= 6000, 'The message has too many formatted elements.');
      if (typeof entry === 'string') return minutesHtml_(entry);
      minutesRequire_(entry && CLUB_EMAIL_RICH_TAGS.has(entry.tag) && Array.isArray(entry.children), 'Invalid message formatting.');
      const tag = entry.tag;
      const styles = [CLUB_EMAIL_DEFAULT_STYLES[tag]].filter(Boolean);
      for (const [key, value] of Object.entries(entry.styles || {})) {
        if (!CLUB_EMAIL_INLINE_STYLES.has(key) || typeof value !== 'string' || value.length > 120) continue;
        if (!/^[\w\s#.,%()'"-]+$/.test(value) || /(?:url|expression|var|attr)\s*\(/i.test(value)) continue;
        styles.push(key + ':' + value);
      }
      const attrs = styles.length ? [' style="' + minutesHtml_(styles.join(';')) + '"'] : [];
      if (tag === 'a' && typeof entry.href === 'string' && entry.href.length <= 2000 &&
          /^(https?:\/\/[^\s<>"']+|mailto:[^\s<>"']+)$/i.test(entry.href)) {
        attrs.push(' href="' + minutesHtml_(entry.href) + '"');
      }
      for (const key of (tag === 'ol' ? ['start'] : tag === 'td' || tag === 'th' ? ['colspan', 'rowspan'] : [])) {
        if (/^[1-9]\d{0,2}$/.test(String(entry[key] || ''))) attrs.push(' ' + key + '="' + entry[key] + '"');
      }
      const open = '<' + tag + attrs.join('') + '>';
      return CLUB_EMAIL_VOID_TAGS.has(tag) ? open : open + render(entry.children, depth + 1) + '</' + tag + '>';
    }).join('');
  }
  return wrap(render(content, 0));
}

function clubEmailDistributionRecipients_(request, roster, actor) {
  const excluded = new Set((Array.isArray(request.excluded) ? request.excluded : []).map(minutesEmail_).filter(Boolean));
  const groups = clubEmailGroups_();
  const sources = Array.isArray(request.audiences) ? [...new Set(request.audiences)] : [request.audience];
  if (Array.isArray(request.people) && request.people.length && Array.isArray(request.audiences)) sources.push('individual');
  const recipients = new Map();
  for (const audience of sources) {
    for (const person of clubEmailRecipients_({...request, audience}, roster, actor, groups)) {
      if (!excluded.has(person.email) && !recipients.has(person.email)) {
        recipients.set(person.email, {...person, recipientType: 'to'});
      }
    }
  }
  minutesRequire_(recipients.size, 'Keep at least one To recipient.');
  for (const type of ['cc', 'bcc']) {
    const value = request[type] ?? '';
    const label = type === 'cc' ? 'Cc' : 'Bcc';
    minutesRequire_(typeof value === 'string' && value.length <= 5000, 'Invalid ' + label + ' addresses.');
    const addresses = [...new Set(value.split(/[,;\n]/).map(email => email.trim().toLowerCase()).filter(Boolean))];
    const people = clubEmailRecipients_({audience: 'individual', people: addresses}, roster, actor, {});
    minutesRequire_(people.length === addresses.length, 'Enter valid email addresses in ' + label + '.');
    for (const person of people) {
      if (!excluded.has(person.email) && !recipients.has(person.email)) recipients.set(person.email, {...person, recipientType: type});
    }
  }
  return [...recipients.values()];
}

function clubEmailRequest_(request, actor, roster) {
  minutesRequire_(actor.president, 'Only the President or portal administrator can manage club email.');
  const {action} = request;
  if (action === 'clubEmailSetup') {
    const {client, configured} = minutesSenderStatus_();
    const groups = clubEmailGroups_();
    const previews = Object.keys({roster: true, members: true, board: true, prospects: true, ...groups});
    return {client, configured, manualRecipients: true, combinedRecipients: true, senders: clubEmailSenders_(), directory: roster.directory,
      groups: Object.entries(groups).map(([id, group]) => ({id, name: group.name})),
      audienceRecipients: Object.fromEntries(previews.map(audience =>
        [audience, clubEmailRecipients_({audience}, roster, actor, groups)]))};
  }

  if (action === 'clubEmailHistory') {
    const history = [];
    const files = minutesStorage_().getFiles();
    while (files.hasNext()) {
      const file = files.next();
      if (!/^email-[a-f0-9-]{36}\.json$/.test(file.getName())) continue;
      const record = JSON.parse(file.getBlob().getDataAsString());
      if (!record.removedFromSentAt || request.includeRemoved === true) {
        history.push({id: record.id, title: record.title, sender: record.sender, createdAt: record.createdAt,
          removed: Boolean(record.removedFromSentAt)});
      }
    }
    return {canRemoveSent: true, history: history.sort((a, b) => b.createdAt.localeCompare(a.createdAt))};
  }

  if (action === 'clubEmailStats') {
    const {record} = minutesRecord_(minutesStorage_(), request.id, 'email-');
    return {...clubEmailStats_(record), bodyHtml: record.bodyHtml || '', bodyText: record.publishedText || ''};
  }

  if (action === 'clubEmailPreview') {
    const recipients = clubEmailDistributionRecipients_(request, roster, actor);
    const bodyHtml = request.body == null ? undefined :
      clubEmailRichHtml_(minutesText_(request.body, 25000, 'Message'), request.bodyRich);
    return {recipients, fingerprint: minutesFingerprint_(recipients), bodyHtml};
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    if (action === 'clubEmailRemoveFromSent' || action === 'clubEmailRestoreToSent') {
      const {file, record} = minutesRecord_(minutesStorage_(), request.id, 'email-');
      const removing = action === 'clubEmailRemoveFromSent';
      if (removing && !record.removedFromSentAt) {
        record.removedFromSentAt = new Date().toISOString();
        record.removedFromSentBy = actor.email;
        file.setContent(JSON.stringify(record));
      } else if (!removing && record.removedFromSentAt) {
        delete record.removedFromSentAt;
        delete record.removedFromSentBy;
        file.setContent(JSON.stringify(record));
      }
      return {removed: removing};
    }
    if (action === 'clubEmailSaveGroup') {
      const name = minutesText_(request.name, 60, 'Group name');
      const people = clubEmailRecipients_({...request, audience: 'individual'}, roster, actor, {}, false).map(person => person.email);
      minutesRequire_(people.length > 0, 'Select at least one roster contact.');
      const groups = clubEmailGroups_();
      const id = Object.keys(groups).find(key => minutesName_(groups[key].name) === minutesName_(name)) || Utilities.getUuid();
      groups[id] = {name, people};
      const serialized = JSON.stringify(groups);
      minutesRequire_(Utilities.newBlob(serialized).getBytes().length < 8000, 'The saved groups exceed the storage limit.');
      PropertiesService.getScriptProperties().setProperty('CLUB_EMAIL_GROUPS', serialized);
      return {id};
    }

    if (action === 'clubEmailBeginConnection' || action === 'clubEmailConnect') {
      const sender = minutesEmail_(request.sender);
      const registered = clubEmailSenders_().some(item => item.address === sender);
      minutesRequire_(sender && (registered || sender.endsWith('@boneshakerssocialclub.com')) &&
        minutesSenderStatus_().configured, 'Enter a valid club Gmail address to connect.');
      const cache = CacheService.getScriptCache();
      const key = 'club-email-oauth-' + actor.email + '-' + sender;
      if (action === 'clubEmailBeginConnection') {
        const state = Utilities.getUuid();
        cache.put(key, state, 600);
        return {state};
      }
      minutesRequire_(request.state && cache.get(key) === request.state, 'The connection request expired. Start again.');
      cache.remove(key);
      minutesConnectSender_(request.code, sender);
      if (!registered) {
        const properties = PropertiesService.getScriptProperties();
        const extra = JSON.parse(properties.getProperty('CLUB_EMAIL_ADDITIONAL_SENDERS') || '[]');
        properties.setProperty('CLUB_EMAIL_ADDITIONAL_SENDERS', JSON.stringify([...extra, sender]));
      }
      return {};
    }

    const folder = minutesStorage_();
    if (action === 'clubEmailCreate') {
      minutesRequire_(/^[0-9a-f-]{36}$/.test(request.id || ''), 'Invalid email draft identifier.');
      if (folder.getFilesByName('email-' + request.id + '.json').hasNext()) {
        return clubEmailStats_(minutesRecord_(folder, request.id, 'email-').record);
      }
      const sender = clubEmailSenders_().find(item => item.address === request.sender && item.connected);
      minutesRequire_(sender, 'Connect the selected mailbox before sending.');
      const recipients = clubEmailDistributionRecipients_(request, roster, actor);
      minutesRequire_(request.fingerprint === minutesFingerprint_(recipients),
        'The recipient list changed. Preview it again.');
      const now = new Date();
      const content = minutesText_(request.body, 25000, 'Message');
      const record = {id: request.id, title: minutesText_(request.subject, 180, 'Subject').replace(/[\r\n]+/g, ' '),
        publishedText: content, bodyHtml: clubEmailRichHtml_(content, request.bodyRich), type: 'email', status: 'published',
        date: Utilities.formatDate(now, 'America/New_York', 'yyyy-MM-dd'), createdAt: now.toISOString(),
        sender: sender.address, senderName: sender.name, recipients, delivery: {entries: {}, engagement: {}}};
      folder.createFile('email-' + record.id + '.json', JSON.stringify(record), MimeType.PLAIN_TEXT);
      return clubEmailStats_(record);
    }

    if (action === 'clubEmailSendBatch') {
      const {file, record} = minutesRecord_(folder, request.id, 'email-');
      return clubEmailSendBatch_(file, record);
    }
    throw Error('Unknown club email action.');
  } finally {
    lock.releaseLock();
  }
}

function clubEmailStats_(record) {
  const tracked = new Map(minutesEngagementReport_(record).map(row => [row.email, row]));
  return {id: record.id, title: record.title, sender: record.sender, createdAt: record.createdAt,
    recipients: record.recipients.map(person => ({...person, deliveryState: 'queued', ...tracked.get(person.email)}))};
}

function clubEmailSendBatch_(file, record) {
  const {entries, engagement} = record.delivery;
  const pending = record.recipients.filter(person => !entries[person.email] || entries[person.email] === 'rejected').slice(0, 5);
  if (!pending.length) return {...clubEmailStats_(record), processed: 0};
  const refresh = PropertiesService.getScriptProperties().getProperty('CLUB_EMAIL_TOKEN_' + record.sender);
  const accessToken = record.sender === MINUTES.distributionSender ? minutesGmailAccess_() :
    minutesGmailToken_({refresh_token: refresh, grant_type: 'refresh_token'}).access_token;
  minutesRequire_(accessToken, 'Reconnect this mailbox before continuing.');
  let processed = 0;
  for (const person of pending) {
    const row = {name: person.name, link: Utilities.getUuid(), sentAt: new Date().toISOString()};
    engagement[person.email] = row;
    entries[person.email] = 'sending';
    file.setContent(JSON.stringify(record));
    const url = MINUTES.portal + 'minutes-read.html#email-' + record.id + '.' + row.link;
    const message = minutesMessage_(record, person.email, record.title,
      'You’ve received a message from BoneShakers Social Club. Please click the button below to read the full message on our club website.',
      'View message', url);
    let confirmed;
    try {
      const senderName = /^[a-z0-9 ()-]+$/i.test(record.senderName) ? record.senderName : '';
      confirmed = minutesSendFromSecretary_(accessToken, {...message, recipientType: person.recipientType}, record.sender, senderName);
    } catch (error) {
      entries[person.email] = 'uncertain';
      file.setContent(JSON.stringify(record));
      return {...clubEmailStats_(record), processed, sendError: 'Gmail could not confirm this send. Check Sent Mail before sending that recipient a new copy.'};
    }
    entries[person.email] = confirmed ? 'sent' : 'rejected';
    file.setContent(JSON.stringify(record));
    if (!confirmed) return {...clubEmailStats_(record), processed, sendError: 'Gmail rejected a message. Check the mailbox before continuing.'};
    processed++;
  }
  return {...clubEmailStats_(record), processed};
}

function catalogPlacementFolder_(create) {
  const properties = PropertiesService.getScriptProperties();
  const id = properties.getProperty('BSSC_CATALOG_PLACEMENT_FOLDER');
  if (id) return DriveApp.getFolderById(id);
  if (!create) return null;
  const folder = minutesStorage_().createFolder('Catalog Published Artwork');
  properties.setProperty('BSSC_CATALOG_PLACEMENT_FOLDER', folder.getId());
  return folder;
}

function catalogFile_(folder, name) {
  if (!folder) return null;
  const files = folder.getFilesByName(name);
  return files.hasNext() ? files.next() : null;
}

function catalogPublishedPlacements_() {
  const file = catalogFile_(catalogPlacementFolder_(false), 'placements.json');
  return file ? JSON.parse(file.getBlob().getDataAsString()) : {};
}

function catalogPublishedArtwork_(id) {
  minutesRequire_(/^[a-f0-9]{64}$/.test(id), 'Invalid artwork identifier.');
  const file = catalogFile_(catalogPlacementFolder_(false), id + '.json');
  minutesRequire_(file, 'Catalog artwork was not found.');
  return JSON.parse(file.getBlob().getDataAsString());
}

function catalogArtworkReference_(folder, url) {
  minutesRequire_(typeof url === 'string', 'Choose catalog artwork.');
  if (['../assets/club-skull.webp', '../assets/bft-pocket-artwork.webp'].includes(url)) return url;
  if (/^asset:[a-f0-9]{64}$/.test(url)) {
    minutesRequire_(catalogFile_(folder, url.slice(6) + '.json'), 'Choose the replacement artwork again.');
    return url;
  }
  minutesRequire_(url.length <= 3000000 && /^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(url),
    'Choose a PNG, JPG, WebP, or GIF under 2 MB.');
  const id = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, url)
    .map(byte => (byte & 255).toString(16).padStart(2, '0')).join('');
  if (!catalogFile_(folder, id + '.json')) {
    folder.createFile(id + '.json', JSON.stringify({url}), 'application/json');
  }
  return 'asset:' + id;
}

function catalogPlacementRequest_(request, actor) {
  minutesRequire_(actor.president, 'Only the President or portal administrator can publish catalog placements.');
  if (request.action === 'catalogPlacementPermission') return {canEdit: true};
  const key = String(request.key || '');
  minutesRequire_(/^[A-Za-z0-9_.-]{1,50}:(?:front|back)$/.test(key), 'Invalid catalog style or side.');
  const reset = request.action === 'catalogPlacementReset';
  minutesRequire_(reset || request.action === 'catalogPlacementSave', 'Unknown catalog action.');
  const layers = request.layers;
  const coordinate = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
  const position = row => row && coordinate(row.x, 0, 100) &&
    coordinate(row.y, 0, 100) && coordinate(row.size, 5, 45) &&
    (row.rotation === undefined || coordinate(row.rotation, 0, 360));
  const reference = request.reference;
  minutesRequire_(reset || Array.isArray(layers) && layers.length <= 2 && layers.every(position),
    'Choose valid positions for up to two logos.');
  minutesRequire_(reset || reference == null || Array.isArray(reference) && reference.length === 3 &&
    coordinate(reference[0], 0, 100) && coordinate(reference[1], 0, 100) && coordinate(reference[2], 1, 60),
    'Invalid product placement reference.');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const folder = catalogPlacementFolder_(!reset);
    if (!folder) return {key, placement: null};
    const file = catalogFile_(folder, 'placements.json');
    const placements = file ? JSON.parse(file.getBlob().getDataAsString()) : {};
    if (reset) delete placements[key];
    else {
      placements[key] = {
        layers: layers.map(({x, y, size, rotation = 0, url}) => ({x, y, size, rotation, url: catalogArtworkReference_(folder, url)})),
        reference: reference || null
      };
    }
    const body = JSON.stringify(placements);
    if (file) file.setContent(body);
    else folder.createFile('placements.json', body, 'application/json');
    return {key, placement: placements[key] || null};
  } finally {
    lock.releaseLock();
  }
}

const PORTAL_WEB_ADMIN = 'bsscvb@boneshakerssocialclub.com';
const PORTAL_CATALOG_TAB = 'merchandiseCatalog';
const PORTAL_ACCESS_LEVELS = ['none', 'read', 'write'];

function portalControlState_() {
  const file = catalogFile_(catalogPlacementFolder_(false), 'portal-control.json');
  if (!file) return {
    accounts: {'treasurer@boneshakerssocialclub.com': {[PORTAL_CATALOG_TAB]: 'write'}},
    removals: {},
    audit: []
  };
  return JSON.parse(file.getBlob().getDataAsString());
}

function portalControlSave_(state) {
  const folder = catalogPlacementFolder_(true);
  const file = catalogFile_(folder, 'portal-control.json');
  const contents = JSON.stringify(state);
  if (file) file.setContent(contents);
  else folder.createFile('portal-control.json', contents, 'application/json');
}

function portalControlRequest_(request, email) {
  const {action} = request;
  const isAdmin = email === PORTAL_WEB_ADMIN;
  if (action === 'portalBikeRead' || action === 'portalBikeWrite') return portalBikeRequest_(request, email);
  const adminAction = action === 'portalAdminSnapshot' || action === 'portalSetPermission';
  minutesRequire_(!adminAction || isAdmin, 'Only the web administrator can manage portal access.');
  if (action === 'portalAccess') {
    const {accounts, removals} = portalControlState_();
    const permissions = Object.hasOwn(accounts, email) ? accounts[email] : {};
    const canReadCatalog = isAdmin || ['read', 'write'].includes(permissions[PORTAL_CATALOG_TAB]);
    return {email, isAdmin, permissions, ...(canReadCatalog ? {removedStyles: Object.keys(removals)} : {})};
  }
  if (action === 'portalAdminSnapshot') {
    const {accounts, audit} = portalControlState_();
    return {accounts, audit: audit.slice(-100).reverse()};
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const state = portalControlState_();
    const event = {actor: email, at: new Date().toISOString()};
    if (action === 'portalSetPermission') {
      const account = minutesEmail_(request.email);
      minutesRequire_(account && account !== PORTAL_WEB_ADMIN, 'Choose a non-admin Google account.');
      const changes = Array.isArray(request.changes) ? request.changes : [request];
      minutesRequire_(changes.length > 0 && changes.length <= 250, 'Choose between 1 and 250 permissions.');
      for (const {tab, level} of changes) {
        minutesRequire_(typeof tab === 'string' && /^[a-z][a-z0-9-]*(?:\/[a-z0-9-]+)?$/i.test(tab) &&
          !['constructor', 'prototype'].includes(tab) && !/^admin(?:istration)?(?:\/|$)/i.test(tab), 'Choose a non-admin portal tab.');
        minutesRequire_(PORTAL_ACCESS_LEVELS.includes(level), 'Choose a valid access level.');
      }
      const permissions = state.accounts[account] || {};
      let changed = false;
      for (const {tab, level} of changes) {
        const exists = Object.hasOwn(permissions,tab);
        const previous = exists ? permissions[tab] : 'none';
        if (exists && previous === level) continue;
        permissions[tab] = level;
        state.audit.push({...event, action:'Change permission', account, tab, previous, level});
        changed = true;
      }
      if (changed) {
        state.accounts[account] = permissions;
        portalControlSave_(state);
      }
      return {permissions};
    }

    minutesRequire_(action === 'portalSetCatalogRemoval', 'Unknown portal access action.');
    minutesRequire_(isAdmin || state.accounts[email]?.[PORTAL_CATALOG_TAB] === 'write',
      'This account does not have catalog write access.');
    const style = typeof request.style === 'string' ? request.style.trim().toUpperCase() : '';
    minutesRequire_(/^[A-Z0-9][A-Z0-9_.-]{0,49}$/.test(style), 'Choose a valid catalog style.');
    minutesRequire_(typeof request.removed === 'boolean', 'Choose whether to remove or restore the style.');
    const {removed} = request;
    if (Object.hasOwn(state.removals, style) === removed) return {style, removed};
    if (removed) state.removals[style] = true;
    else delete state.removals[style];
    state.audit.push({...event, action: removed ? 'Remove catalog style' : 'Restore catalog style', style});
    portalControlSave_(state);
    return {style, removed};
  } finally {
    lock.releaseLock();
  }
}

const PORTAL_BIKE_TABS = {
  dashboard: ['Dashboard', 'A1:L54'],
  scorecard: ['Club Scorecard', 'A1:H220'],
  raw: ['Raw Data - Bike Nights', 'A1:H220']
};

function portalBikeAuthorized_(permissions, tab, write) {
  const moduleLevel = permissions.bikenights;
  const tabLevel = permissions['bikenights/' + tab] ?? moduleLevel;
  const allowed = write ? ['write'] : ['read', 'write'];
  return allowed.includes(moduleLevel) && allowed.includes(tabLevel);
}

function portalBikeRequest_(request, email) {
  const {tab, row, column, value} = request;
  const write = request.action === 'portalBikeWrite';
  minutesRequire_(Object.hasOwn(PORTAL_BIKE_TABS, tab), 'Choose a Bike Nights tab.');
  const [name, range] = PORTAL_BIKE_TABS[tab];
  const authorize = () => {
    if (email === PORTAL_WEB_ADMIN) return;
    const permissions = portalControlState_().accounts[email] || {};
    minutesRequire_(portalBikeAuthorized_(permissions, tab, write), 'Bike Nights access denied.');
  };
  const accessSheet = (a1, change) => {
    const book = '1rXMHIVq52X3kqj_ICz7g8oZoD_eXR_0qHP7bZ9jhU0k';
    const base = 'https://sheets.googleapis.com/v4/spreadsheets/' + book + '/values/';
    const url = base + encodeURIComponent("'" + name + "'!" + a1);
    const options = {headers: {Authorization: 'Bearer ' + ScriptApp.getOAuthToken()}, muteHttpExceptions: true};
    if (change) Object.assign(options, {method:'put', contentType:'application/json', payload:JSON.stringify({values:[[value]]})});
    const response = UrlFetchApp.fetch(url + (change ? '?valueInputOption=RAW' : '?valueRenderOption=FORMATTED_VALUE'), options);
    const status = response.getResponseCode();
    minutesRequire_(status >= 200 && status < 300, 'Bike Nights workbook request failed (Google Sheets ' + status + ').');
    return JSON.parse(response.getContentText());
  };
  if (!write) {
    authorize();
    return {values: accessSheet(range, false).values || []};
  }
  minutesRequire_(tab === 'raw' && Number.isInteger(row) && row >= 2 && row <= 220 &&
    Number.isInteger(column) && column >= 1 && column <= 8, 'Choose an editable Bike Nights data cell.');
  minutesRequire_(typeof value === 'boolean' || Number.isFinite(value) ||
    typeof value === 'string' && value.length <= 5000 && !value.trimStart().startsWith('='), 'Enter a plain cell value.');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    authorize();
    sheet().getRange(row, column).setValue(value);
    SpreadsheetApp.flush();
    return {saved: true};
  } finally {
    lock.releaseLock();
  }
}

const PORTAL_SECRETARY_EMAIL = 'secretary@boneshakerssocialclub.com';
const PORTAL_SECRETARY_TABS = {
  '2026': {key:'membership/roster', width:34, roster:true, height:855},
  '2027': {key:'membership/roster', width:37, roster:true, height:856},
  'Club Records': {key:'records/meeting-minutes', width:9, minutes:true},
  'Club Decisions': {key:'records/club-decisions', width:8},
  'Club Actions': {key:'records/club-actions', width:8},
  'Club Events': {key:'volunteers/events', width:8},
  'Volunteer Assignments': {key:'volunteers/volunteer-assignments', width:10},
  'Event Checklist': {key:'volunteers/event-checklist', width:8}
};

function portalSecretaryRequest_(request,email) {
  minutesRequire_(email === PORTAL_SECRETARY_EMAIL, 'This account cannot use the Secretary data service.');
  const {sheet, action, row, values, expected} = request;
  minutesRequire_(Object.hasOwn(PORTAL_SECRETARY_TABS,sheet), 'This workbook section is restricted.');
  const config = PORTAL_SECRETARY_TABS[sheet];
  const [module] = config.key.split('/');
  const write = action === 'portalSecretaryWrite';
  const accepted = write ? ['write'] : ['read','write'];
  const book = '1G1GhywDG-FYEo00fY_FeWheScve333LIdBqZpqLbZZM';
  const minuteCategories = /^(board|general|bikes for tykes|honoring jr) meeting minutes$/i;
  const isMinute = record => minuteCategories.test(String(record?.[2] || '').trim());
  const lastColumn = String.fromCharCode(65 + Math.floor((config.width - 1)/26) - 1) +
    String.fromCharCode(65 + (config.width - 1)%26);
  const right = config.width > 26 ? lastColumn : String.fromCharCode(64+config.width);
  const authorize = () => {
    const permissions = portalControlState_().accounts[email] || {};
    minutesRequire_(accepted.includes(permissions[module]) && accepted.includes(permissions[config.key] ?? permissions[module]), 'This Secretary section is restricted.');
  };
  function sheetValues(a1, method, rows) {
    const base = 'https://sheets.googleapis.com/v4/spreadsheets/'+book+'/values/'+encodeURIComponent("'"+sheet+"'!"+a1);
    const options = {method,headers:{Authorization:'Bearer '+ScriptApp.getOAuthToken()},muteHttpExceptions:true};
    if (rows) Object.assign(options,{contentType:'application/json',payload:JSON.stringify({values:rows})});
    const suffix = method === 'get' ? '?valueRenderOption=FORMATTED_VALUE' :
      method === 'post' ? ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS' : '?valueInputOption=RAW';
    const response = UrlFetchApp.fetch(base+suffix,options);
    minutesRequire_(response.getResponseCode() === 200,'The approved workbook section could not load (Google Sheets '+response.getResponseCode()+').');
    return JSON.parse(response.getContentText());
  }
  if (!write) {
    authorize();
    const limit = config.height || 2000;
    minutesRequire_(row == null || Number.isInteger(row) && row >= 2 && row <= limit,'Invalid row.');
    const data = sheetValues(row ? 'A'+row+':'+right+row : 'A1:'+right+limit,'get').values || [];
    if (config.minutes) return {values:data.map((record,i) => !row && i===0 || isMinute(record) ? record : [])};
    if (config.roster) {
      const permitted = new Set(['Status','Last Name','First Name','Road Name','Phone','Email']);
      const headers = data[0] || [];
      return {values:row ? [] : data.map((record,index) => index === 0 ? headers : headers.map((name,i) => permitted.has(String(name).trim()) ? record[i] || '' : ''))};
    }
    return {values:data};
  }
  minutesRequire_(module === 'records' && Array.isArray(values) && values.length === config.width &&
    values.every(value => typeof value === 'string' && value.length <= 20000) &&
    (!config.minutes || isMinute(values)), 'This change is outside the Secretary’s allowed records.');
  minutesRequire_(row == null || Number.isInteger(row) && row >= 2 && row <= 2000,'Invalid row.');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    authorize();
    if (row) {
      const actual = sheetValues('A'+row+':'+right+row,'get').values?.[0] || [];
      minutesRequire_((!config.minutes || isMinute(actual)) && JSON.stringify(actual) === JSON.stringify(expected) &&
        actual[0] === values[0], 'This record changed. Refresh and reopen it.');
    }
    sheetValues(row ? 'A'+row+':'+right+row : 'A:'+right,row ? 'put' : 'post',[values]);
    return {saved:true};
  } finally { lock.releaseLock(); }
}
