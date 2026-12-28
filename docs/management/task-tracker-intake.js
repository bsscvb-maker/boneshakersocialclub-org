'use strict';

{
  const get = id => document.getElementById(id);
  const scopes = [...document.querySelectorAll('[data-work-scope]')];
  const priorityLabels = { tier1: 'High', tier2: 'Medium', tier3: 'Low' };
  const intakePriorities = { High: 'tier1', Medium: 'tier2', Low: 'tier3' };
  const sharedStates = { ready: 'Not started', working: 'In progress', waiting: 'Waiting', done: 'Completed' };
  const intakeStates = ['Needs review', 'Open', 'Done', 'Dismissed'];
  let scope = 'active';
  let intake = [];
  let intakeError = '';
  let intakeLoading = false;
  let scanRunning = false;
  const savingTasks = new Set();
  let intakeRevision = 0;
  let intakeWrites = 0;
  let renderedRows = '';

  function make(tag, text, className) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function service() {
    if (window.parent === window || !window.parent.taskIntake) return null;
    return window.parent.taskIntake;
  }

  function addedLabel(value) {
    if (!value) return 'Date unavailable';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 'Date unavailable' : noteStamp(date);
  }

  const addedDate = new Intl.DateTimeFormat('en-US', {timeZone:'America/New_York', month:'short', day:'numeric', year:'numeric'});
  const addedTime = new Intl.DateTimeFormat('en-US', {timeZone:'America/New_York', hour:'numeric', minute:'2-digit'});

  function addedColumns(value) {
    const date = new Date(value);
    if (!value || Number.isNaN(date.getTime())) return ['—', '—'];
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return [addedDate.format(new Date(value + 'T12:00:00Z')), '—'];
    return [addedDate.format(date), addedTime.format(date)];
  }

  function sharedItems() {
    return tasks.map(task => {
      const details = meta(task);
      const status = statusOf(task);
      const reviewChoice = details.reviewChoice || (details.needsReview === false ? 'Accepted' : 'Needs review');
      return {
        title: task.text, notes: details.notes, added: task.createdAt, project: details.project,
        updates: details.updates || [],
        priority: tierOf(task), due: details.due, status: sharedStates[status],
        complete: status === 'done', review: reviewChoice === 'Needs review', reviewChoice, company: details.company, task
      };
    });
  }

  function isRoutineChaseAlert(item) {
    if (!item.id || !/^https:\/\/mail\.google\.com\//i.test(item.link || '')) return false;
    const title = item.title || '';
    const description = item.description || '';
    if (/\b(?:fraud|suspicious|unrecognized|unauthorized|verify|security|clos(?:e|ed|ing|ure)|suspend(?:ed|ing)?|action required|contact Chase|respond by|reply by)\b/i.test(title)) return false;
    if (/^\s*(?:Review:\s*)?Chase\b/i.test(title)
      && /^Informational (?:daily account summary|balance threshold notification|debit card alert|deposit confirmation)\b/i.test(description)) return true;
    const subject = title.replace(/^\s*(?:Review:\s*)?(?:Chase\s*[—–:-]\s*)?/i, '');
    return /^(?:Your daily summary for account ending in|Your account.s available balance is (?:above|below) your .* limit for account ending in|Your debit card transaction .* from account ending in)\b/i.test(subject);
  }

  function inScope(item, filter = scope) {
    if (item.status === 'Dismissed' || isRoutineChaseAlert(item)) return false;
    if (filter === 'complete') return item.complete;
    if (item.complete) return false;
    if (filter === 'review') return item.review;
    if (filter === 'overdue') return Boolean(item.due && item.due < dateKey());
    return true;
  }

  function category(item) {
    if (item.project) return item.project;
    if (/helmet|bike lock|fire truck|bikes for tykes|parade/i.test(item.title)) return 'Bikes for Tykes';
    if (/bylaw|ratification|ratify|board decision|board business/i.test(item.title)) return 'Board business';
    if (/funding|utility|shutoff|financial assistance/i.test(item.title)) return 'Community support';
    if (/wreaths|volunteer|event|appreciation letter/i.test(item.title)) return 'Events';
    if (/sister patch|patch selection|price ring|ring/i.test(item.title)) return 'Membership';
    if (/shelving|storage/i.test(item.title)) return 'Storage';
    if (/sheets.*arriv|inventory|supplies/i.test(item.title)) return 'Purchasing';
    if (/reconcil|transaction|ledger|finance/i.test(item.title)) return 'Finance';
    if (item.source === 'Board minutes') return 'Board business';
    if (item.source === 'Portal check') return 'Portal maintenance';
    return 'Club operations';
  }

  function compare(a, b) {
    const sort = get('workSort').value;
    if (sort === 'category') return category(a).localeCompare(category(b)) || a.title.localeCompare(b.title);
    if (sort === 'title') return a.title.localeCompare(b.title);
    const byDue = (a.due || '9999').localeCompare(b.due || '9999');
    if (sort === 'due') {
      const rank = {tier1:0,tier2:1,tier3:2};
      return byDue || ((rank[a.priority] ?? 3) - (rank[b.priority] ?? 3)) || a.title.localeCompare(b.title);
    }
    const addedAt = item => new Date(item.added || 0).getTime() || 0;
    return addedAt(b) - addedAt(a);
  }

  function renderWork() {
    const items = [...sharedItems(), ...intake];
    const counts = Object.fromEntries(scopes.map(button => {
      const filter = button.dataset.workScope;
      return [filter, items.filter(item => inScope(item, filter)).length];
    }));
    get('workSummary').textContent = busy && !ready ? 'Loading tasks…'
      : counts.active + ' active · ' + counts.review + ' need review';
    get('workNew').disabled = busy || !ready;
    get('workRefresh').disabled = busy || intakeLoading || scanRunning;
    get('workRefresh').textContent = scanRunning ? 'Checking email…' : 'Refresh';
    for (const button of scopes) {
      const filter = button.dataset.workScope;
      button.setAttribute('aria-pressed', String(filter === scope));
      button.querySelector('span').textContent = counts[filter];
    }

    const query = get('workSearch').value.trim().toLowerCase();
    const priority = get('workPriority').value;
    const visible = items.filter(item => inScope(item)
      && (!priority || item.priority === priority)
      && [item.title, item.description, item.notes, category(item)].filter(Boolean).join(' ').toLowerCase().includes(query)
    ).sort(compare);

    const results = get('workResults');
    const rowsKey = JSON.stringify(visible.length ? [visible, items.map(category)] : [busy || intakeLoading]);
    if (rowsKey === renderedRows) return;
    renderedRows = rowsKey;
    results.replaceChildren();
    if (!visible.length) {
      const message = busy || intakeLoading ? 'Loading tasks…' : 'No tasks match this view.';
      results.append(make('p', message, 'work-empty'));
      return;
    }
    const heading = make('div', '', 'work-column-head');
    for (const label of ['Date added', 'Time', 'Task description', 'Company', 'Category', 'Due date', 'Priority', 'Review', 'Actions']) {
      heading.append(make('span', label));
    }
    results.append(heading);
    const availableCategories = [...new Set([
      'Bikes for Tykes', 'Board business', 'Club operations', 'Community support', 'Events', 'Finance',
      'Membership', 'Portal maintenance', 'Purchasing', 'Storage', 'Uncategorized',
      ...items.map(category)
    ])].sort((a,b) => a.localeCompare(b));
    for (const item of visible) results.append(taskRow(item, availableCategories));
  }

  function showError(message) {
    const feedback = get('workFeedback');
    feedback.dataset.tone = 'error';
    feedback.textContent = message;
    feedback.hidden = !message;
  }

  function statusChanged() {
    const message = get('message');
    const error = [message.classList.contains('error') ? message.textContent : '', intakeError].filter(Boolean).join(' ');
    if (error) showError(error);
    else if (get('workFeedback').dataset.tone === 'error') showError('');
    renderWork();
  }

  function destination(item) {
    const labels = { 'President email': 'President inbox', 'Club email': 'BSSC inbox', 'Portal check': 'Administration' };
    if (item.task) {
      const link = meta(item.task).links?.find(value => /^https:\/\//i.test(value));
      return { label: link ? 'Task attachment' : 'Task Tracker', link };
    }
    const source = (labels[item.source] || item.source || 'Task Tracker').replace(/@gmail\.com(?:\s+inbox)?$/i, '').replace(/\s+inbox$/i, '');
    return { label: source, link: item.link };
  }


  async function loadEmailPreview(item, content) {
    content.textContent = 'Loading email preview…';
    content.setAttribute('aria-live', 'polite');
    try {
      const api = service();
      if (!api?.preview) throw Error('Reload the portal to connect email previews.');
      const snapshot = await api.preview(item.id);
      if (!content.isConnected) return;
      if (!snapshot?.messages?.length) throw Error('The email snapshot is not ready yet. It will appear after the next preview sync.');
      content.replaceChildren(make('p', snapshot.mailbox || destination(item).label, 'work-email-mailbox'));
      for (const message of snapshot.messages) {
        const card = make('article', '', 'work-email-card');
        card.append(make('h3', message.subject || '(No subject)'));
        card.append(make('p', [message.sender, message.date].filter(Boolean).join(' · '), 'work-email-meta'));
        card.append(make('div', message.text || 'No readable message text.', 'work-email-text'));
        content.append(card);
      }
      content.append(make('p', 'Saved copy from the source mailbox. Attachments are available in the original email.', 'work-email-note'));
    } catch (error) {
      if (content.isConnected) content.textContent = error.message || 'Could not load this email preview. Try again after refreshing.';
    }
  }

  function emailSource(item) {
    return Boolean(item.id && /^https:\/\/mail\.google\.com\//i.test(item.link || ''));
  }

  function sourceDetails(item) {
    const email = emailSource(item);
    const details = make('section', '', 'work-source');
    details.append(make('h3', email ? 'Saved email' : 'Source details'));
    if (item.description) details.append(make('p', item.description, 'work-email-note'));
    if (email) {
      const preview = make('div', 'Loading saved email…', 'work-email-preview');
      details.append(preview);
      void loadEmailPreview(item, preview);
    } else {
      details.append(make('p', item.source || 'Added in Task Tracker'));
    }
    if (/^https:\/\//i.test(item.link || '')) {
      const link = make('a', email ? 'Open original in Gmail' : 'Open original', email ? 'work-email-original' : '');
      link.href = item.link;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      details.append(link);
    }
    return details;
  }

  async function saveIntake(item, status, adjustments = {}) {
    intakeWrites++;
    intakeRevision++;
    try {
      await service().update(item.id, { status, ...adjustments });
      const saved = (await service().read()).find(row => row[0] === item.id);
      if (!saved || (status !== undefined && saved[6] !== status)
        || (adjustments.title !== undefined && saved[2] !== adjustments.title)
        || (adjustments.due !== undefined && (saved[4] || '') !== adjustments.due)
        || (adjustments.priority && saved[8] !== adjustments.priority)
        || (adjustments.category !== undefined && (saved[11] || '') !== adjustments.category)
        || (adjustments.reviewChoice !== undefined && saved[12] !== adjustments.reviewChoice)
        || (adjustments.company !== undefined && saved[13] !== adjustments.company)) {
        throw new Error('The change could not be verified. Refresh and try again.');
      }
      if (adjustments.title !== undefined) item.title = saved[2];
      if (adjustments.due !== undefined) item.due = adjustments.due;
      if (adjustments.priority) item.priority = intakePriorities[adjustments.priority];
      if (adjustments.category !== undefined) item.project = adjustments.category;
      if (adjustments.company !== undefined) item.company = adjustments.company;
      if (adjustments.reviewChoice !== undefined) item.reviewChoice = adjustments.reviewChoice;
      item.status = saved[6];
      item.complete = saved[6] === 'Done';
      item.review = item.reviewChoice === 'Needs review';
      renderWork();
      return true;
    } catch (error) {
      showError(error.message);
      return false;
    } finally {
      intakeWrites--;
    }
  }

  function openDetails(item) {
    get('workDetailTitle').textContent = item.title;
    const body = get('workDetailBody');
    body.replaceChildren(make('p', [item.status, addedLabel(item.added), item.due ? dateLabel(item.due) : 'No due date'].join(' · ')));
    if (emailSource(item)) body.append(sourceDetails(item));
    body.append(make('p', 'Category: ' + category(item)));
    if (item.notes) body.append(make('p', item.notes));
    if (item.updates?.length) {
      const updates = make('details', '', 'work-source');
      updates.append(make('summary', 'Progress notes (' + item.updates.length + ')'));
      for (const update of [...item.updates].reverse()) {
        updates.append(make('p', noteStamp(update.at) + ' · ' + update.text));
      }
      body.append(updates);
    }
    if (item.task) {
      const edit = make('button', 'Edit task');
      edit.onclick = () => { get('workDetails').close(); open(item.task); };
      const addNote = make('button', 'Add note');
      addNote.onclick = () => { get('workDetails').close(); openNote(item.task); };
      body.append(edit, addNote);
    }
    if (item.task) {
      const links = meta(item.task).links;
      if (links?.length) body.append(...links.map(link => sourceDetails({ link, source: 'Task attachment' })));
    } else if (!emailSource(item)) {
      body.append(sourceDetails(item));
    }
    const form = make('form', '', 'work-source');
    form.append(make('h3', 'Edit task details'));
    const descriptionLabel = make('label', 'Task description');
    const description = document.createElement('textarea');
    description.rows = 4;
    description.maxLength = 3000;
    description.required = true;
    description.value = item.title;
    description.style.cssText = 'display:block;width:100%;box-sizing:border-box;font:inherit';
    descriptionLabel.append(description);
    form.append(descriptionLabel);

    let readChanges = () => ({});
    let selectedStatus;
    if (!item.task) {
      const label = make('label', 'Status ');
      const select = document.createElement('select');
      intakeStates.forEach(state => select.add(new Option(state)));
      select.value = item.status;
      label.append(select);
      const dueLabel = make('label', 'Due date ');
      const due = document.createElement('input');
      due.type = 'date';
      due.value = item.due || '';
      dueLabel.append(due);
      const priorityLabel = make('label', 'Priority ');
      const priority = document.createElement('select');
      Object.keys(intakePriorities).forEach(value => priority.add(new Option(value)));
      priority.value = priorityLabels[item.priority] || 'Medium';
      priorityLabel.append(priority);
      form.append(label, dueLabel, priorityLabel);
      readChanges = () => {
        selectedStatus = select.value === item.status ? undefined : select.value;
        return {
          due: due.value,
          priority: priority.value,
          reviewChoice: selectedStatus === 'Needs review' ? 'Needs review' : selectedStatus === 'Open' ? 'Accepted' : undefined
        };
      };
    }

    const save = make('button', 'Save changes');
    save.type = 'submit';
    const feedback = make('p', '', 'work-edit-feedback');
    feedback.setAttribute('role', 'status');
    form.append(save, feedback);
    form.onsubmit = async event => {
      event.preventDefault();
      const title = description.value.trim();
      if (!title) {
        feedback.textContent = 'Enter a task description.';
        return;
      }
      save.disabled = true;
      feedback.textContent = 'Saving changes…';
      try {
        let saved;
        if (item.task) {
          const current = tasks.find(record => record.id === item.task.id);
          if (!current) throw Error('This task is no longer available.');
          if (current.text !== item.title) throw Error('This description changed. Reopen the task and try again.');
          saved = await persist(tasks.map(record => record === current
            ? {...record, text: title, updatedAt: new Date().toISOString()} : record));
          if (!saved) throw Error(get('message').textContent || 'The task could not be saved.');
        } else {
          const changes = readChanges();
          saved = await saveIntake(item, selectedStatus, {...changes, title});
          if (!saved) throw Error(get('workFeedback').textContent || 'The task could not be saved.');
        }
        if (form.isConnected) get('workDetails').close();
      } catch (error) {
        feedback.textContent = error.message;
      } finally {
        save.disabled = false;
      }
    };
    body.append(form);
    const dialog = get('workDetails');
    if (!dialog.open) dialog.showModal();
  }

  async function completeItem(item) {
    const key = item.id || item.task.id;
    const wasComplete = item.complete;
    if (savingTasks.has(key)) return;
    savingTasks.add(key);
    renderWork();
    try {
      if (item.task) {
        await updateStatus(item.task, wasComplete ? 'ready' : 'done');
        const saved = tasks.find(task => task.id === item.task.id);
        if (!saved || (statusOf(saved) === 'done') !== !wasComplete) return;
      } else if (!await saveIntake(item, wasComplete ? 'Open' : 'Done')) return;
      const feedback = get('workFeedback');
      feedback.dataset.tone = 'success';
      feedback.textContent = wasComplete ? 'Task reopened. Moved to All active.' : 'Task completed. Moved to Completed.';
      feedback.hidden = false;
      return true;
    } catch (error) {
      showError(error.message);
    } finally {
      savingTasks.delete(key);
      renderWork();
    }
  }

  function openTaskActions(item) {
    const dialog = get('workTaskActions');
    const title = get('workTaskActionsTitle');
    const message = get('workTaskActionsMessage');
    const complete = get('workTaskComplete');
    const remove = get('workTaskDelete');
    const close = get('workTaskActionsClose');
    title.textContent = item.title;
    message.textContent = '';
    complete.textContent = item.complete ? 'Reopen' : 'Complete';
    complete.hidden = false;
    remove.textContent = 'Delete task';
    close.textContent = 'Cancel';
    let confirming = false;
    const setBusy = busy => {
      complete.disabled = remove.disabled = close.disabled = busy;
    };
    dialog.oncancel = event => {
      if (close.disabled) event.preventDefault();
    };
    close.onclick = () => dialog.close();
    complete.onclick = async () => {
      setBusy(true);
      const saved = await completeItem(item);
      setBusy(false);
      if (saved) dialog.close();
      else message.textContent = get('workFeedback').textContent || 'Could not update the task. Refresh and try again.';
    };
    remove.onclick = async () => {
      if (!confirming) {
        confirming = true;
        complete.hidden = true;
        remove.textContent = 'Confirm delete';
        message.textContent = /^https:\/\/mail\.google\.com\//i.test(item.link || '')
          ? 'Delete this task from the tracker? The original stays in Gmail.'
          : 'Delete this task from the tracker?';
        close.focus();
        return;
      }
      setBusy(true);
      const saved = await deleteTask(item);
      setBusy(false);
      if (saved) dialog.close();
      else message.textContent = get('workFeedback').textContent || 'Could not delete the task. Refresh and try again.';
    };
    dialog.showModal();
  }

  async function deleteTask(item) {
    const key = item.id || item.task.id;
    if (savingTasks.has(key)) return false;
    savingTasks.add(key);
    renderWork();
    try {
      const saved = item.task
        ? await persist(tasks.filter(task => task.id !== item.task.id))
        : await saveIntake(item, 'Dismissed');
      if (!saved) return false;
      const feedback = get('workFeedback');
      feedback.dataset.tone = 'success';
      feedback.textContent = 'Task deleted.';
      feedback.hidden = false;
      return true;
    } catch (error) {
      showError(error.message);
      return false;
    } finally {
      savingTasks.delete(key);
      renderWork();
    }
  }

  function rowSelect(item, label, value, options) {
    const select = make('select', '', 'work-row-field work-' + label.toLowerCase());
    select.setAttribute('aria-label', label + ' for ' + item.title);
    for (const [key, name] of options) select.add(new Option(name, key));
    select.value = value;
    return select;
  }

  async function saveRowChanges(item, {category:group, due, priority, review, company}) {
    if (!item.task) {
      return saveIntake(item, review === undefined ? undefined : review === 'Needs review' ? 'Needs review' : 'Open', {category:group, due, priority:priorityLabels[priority], reviewChoice:review, company});
    }
    const task = tasks.find(record => record.id === item.task.id);
    if (!task) throw Error('This task is no longer available.');
    const details = meta(task);
    if (group !== undefined) details.project = group;
    if (due !== undefined) details.due = due;
    if (review !== undefined) { details.reviewChoice = review; details.needsReview = review === 'Needs review'; }
    if (company !== undefined) details.company = company;
    const tier = priority || tierOf(task);
    if (priority) details.priority = priority;
    return persist(tasks.map(record => record === task ? {
      ...record, notes:pack(details), tier:statusOf(task) === 'done' ? 'parked' : tier,
      previousTier:tier, updatedAt:new Date().toISOString()
    } : record));
  }

  function taskRow(item, availableCategories) {
    const row = make('article', '', 'work-row');
    const task = make('div', '', 'work-task');
    const title = make('button', item.title, 'work-title');
    title.type = 'button';
    title.onclick = () => {
      try {
        openDetails(item);
      } catch (error) {
        showError('Could not open task details. ' + error.message);
      }
    };
    task.append(title);
    if (item.description) {
      const summary = make('p', item.description, 'work-email-note');
      summary.style.margin = '0';
      task.append(summary);
    }
    const [date, time] = addedColumns(item.added);
    const added = make('span', date, 'work-added');
    const clock = make('span', time, 'work-time');
    const group = rowSelect(item, 'Category', category(item), availableCategories.map(name => [name, name]));
    const due = make('input', '', 'work-row-field work-due');
    due.type = 'date';
    due.value = item.due || '';
    due.setAttribute('aria-label', 'Due date for ' + item.title);
    due.classList.toggle('work-late', inScope(item, 'overdue'));
    const priorityOptions = Object.entries(priorityLabels);
    if (item.task && item.priority && !priorityLabels[item.priority]) priorityOptions.push([item.priority, item.priority]);
    if (!item.priority) priorityOptions.unshift(['', '—']);
    const priority = rowSelect(item, 'Priority', item.priority || '', priorityOptions);
    priority.classList.add('bssc-work-priority');
    const review = rowSelect(item, 'Review', item.reviewChoice, [
      ['Needs review', 'Needs review'], ['Accepted', 'Accepted'], ['Declined', 'Declined']
    ]);
    review.dataset.state = item.reviewChoice.toLowerCase().replace('needs ', '');
    review.disabled = item.complete;
    const companies = [...new Set(['BoneShakers Social Club', 'Chase', 'CubeSmart', 'Dominion Energy', 'PayPal', 'Not applicable', item.company].filter(Boolean))];
    const company = rowSelect(item, 'Company', item.company || '', [
      ['', 'Pick company'], ...companies.map(name => [name, name]), ['__other', 'Other…']
    ]);
    company.dataset.unset = String(!item.company);
    const fields = [group, due, priority, review, company];
    async function apply(field, previous, changes) {
      row.setAttribute('aria-busy', 'true');
      fields.forEach(control => { control.disabled = true; });
      actionButton.disabled = true;
      try {
        if (!await saveRowChanges(item, changes)) field.value = previous;
      } catch (error) {
        field.value = previous;
        showError(error.message);
      } finally {
        fields.forEach(control => { control.disabled = control === review && item.complete; });
        actionButton.disabled = false;
        row.removeAttribute('aria-busy');
      }
    }
    group.onchange = () => apply(group, category(item), {category:group.value});
    due.onchange = () => apply(due, item.due || '', {due:due.value});
    const priorityColors = {
      tier1: ['#f8d7da', '#70202b', '#e6a3ac'],
      tier2: ['#fff0b8', '#554000', '#e6cc72'],
      tier3: ['#d3f0dc', '#205638', '#9ad2ac']
    };
    function paintPriority() {
      const colors = priorityColors[priority.value];
      ['background-color', 'color', 'border-color'].forEach((property, index) => {
        if (colors) priority.style.setProperty(property, colors[index], 'important');
        else priority.style.removeProperty(property);
      });
    }
    paintPriority();
    priority.onchange = async () => {
      paintPriority();
      try {
        await apply(priority, item.priority || '', {priority:priority.value});
      } finally {
        paintPriority();
      }
    };
    review.onchange = () => apply(review, item.reviewChoice, {review:review.value});
    company.onchange = () => {
      const previous = item.company || '';
      const value = company.value === '__other' ? window.prompt('Company name')?.trim() : company.value;
      if (value == null || (company.value === '__other' && !value)) {
        company.value = previous;
        return;
      }
      return apply(company, previous, {company:value});
    };
    const done = make('div', '', 'work-done');
    const actionButton = make('button', 'Actions', 'work-view-email work-row-actions');
    actionButton.type = 'button';
    actionButton.disabled = savingTasks.has(item.id || item.task.id);
    actionButton.setAttribute('aria-label', 'Actions for ' + item.title);
    actionButton.setAttribute('aria-haspopup', 'dialog');
    actionButton.onclick = () => openTaskActions(item);
    done.append(actionButton);
    row.append(added, clock, task, company, group, due, priority, review, done);
    return row;
  }

  const reviewedSuggestions = new Set();

  function offerCompletion() {
    if (document.hidden || document.querySelector('dialog[open]')) return;
    const proposal = intake.find(item => inScope(item, 'active') && item.evidence && !reviewedSuggestions.has(item.id));
    if (!proposal) return;
    reviewedSuggestions.add(proposal.id);
    const dialog = get('workDetails');
    get('workDetailTitle').textContent = 'Confirm task completion';
    const body = get('workDetailBody');
    body.replaceChildren(make('strong', proposal.title), make('p', proposal.evidence));
    if (/^https:\/\//i.test(proposal.evidenceLink)) {
      const link = make('a', 'Open matching record');
      link.href = proposal.evidenceLink;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      body.append(link);
    }
    const later = make('button', 'Keep open');
    later.onclick = () => dialog.close();
    const complete = make('button', 'Confirm complete');
    const feedback = make('p', '');
    feedback.setAttribute('role', 'status');
    complete.onclick = async () => {
      complete.disabled = true;
      if (await saveIntake(proposal, 'Done')) dialog.close();
      else {
        feedback.textContent = get('workFeedback').textContent;
        complete.disabled = false;
      }
    };
    body.append(complete, later, feedback);
    dialog.showModal();
  }

  let lastIntakeCheck = 0;
  async function refreshIntake() {
    const api = service();
    if (!api?.ready() || intakeLoading || intakeWrites) return;
    const revision = intakeRevision;
    intakeLoading = true;
    lastIntakeCheck = Date.now();
    renderWork();
    try {
      const rows = await api.read();
      if (revision !== intakeRevision) return;
      const unique = new Map();
      for (const [id, source, title, , due, link, status, added, priority, evidence, evidenceLink, project, decision, company, , description] of rows) {
        if (!id || !title || unique.has(id)) continue;
        const reviewChoice = decision || (status === 'Open' || status === 'Done' ? 'Accepted' : 'Needs review');
        unique.set(id, {id, source, title, added, due, link, status, project, company, evidence, evidenceLink, description,
          priority:intakePriorities[priority] || 'tier3', reviewChoice, review:reviewChoice === 'Needs review', complete:status === 'Done'});

      }
      intake = [...unique.values()];
      intakeError = '';
    } catch (error) {
      intakeError = 'Could not load incoming tasks. ' + error.message;
    } finally {
      intakeLoading = false;
      statusChanged();
      offerCompletion();
    }
  }

  async function refreshWork() {
    if (scanRunning) return;
    const mailbox = get('workMailboxCheck');
    const status = get('workMailboxStatus');
    const report = (message, progress) => {
      status.textContent = message;
      if (progress?.total) mailbox.style.setProperty('--mail-progress', (100 * progress.finished / progress.total) + '%');
    };
    scanRunning = true;
    mailbox.hidden = false;
    mailbox.style.setProperty('--mail-progress', '0%');
    mailbox.dataset.checking = 'true';
    report('Checking email…');
    renderWork();
    try {
      const savedTasks = Promise.allSettled([load(), refreshIntake()]);
      if (!window.requestTaskEmailCheck) throw Error('Email checking is unavailable. Reload the portal and try again.');
      const result = await window.requestTaskEmailCheck(report);
      if (result.complete) mailbox.style.setProperty('--mail-progress', '100%');
      report(result.message);
      await savedTasks;
      await refreshIntake();
    } catch (error) {
      report(error.message || 'Could not check email.');
    } finally {
      scanRunning = false;
      mailbox.dataset.checking = 'false';
      renderWork();
    }
  }
  get('workRefresh').onclick = refreshWork;
  get('workNew').onclick = () => open();
  get('workClose').onclick = () => get('workDetails').close();
  get('workSearch').oninput = renderWork;
  get('workPriority').onchange = renderWork;
  get('workSort').onchange = renderWork;
  for (const button of scopes) {
    button.onclick = () => { scope = button.dataset.workScope; renderWork(); };
  }

  new MutationObserver(statusChanged).observe(get('message'), { attributes: true, childList: true, subtree: true });
  render = () => { fillOptions(); renderWork(); };
  get('legacyTracker').hidden = true;
  get('workDashboard').hidden = false;
  if (window.parent !== window) {
    document.documentElement.classList.add('tracker-embedded');
    get('workDashboard').querySelector('h1').textContent = 'Work queue';
  }
  renderWork();
  refreshIntake();
  if (window.parent !== window) {
    window.parent.addEventListener('bssc-task-intake-ready', refreshIntake);
    window.addEventListener('pagehide', () => {
      window.parent.removeEventListener('bssc-task-intake-ready', refreshIntake);
    });
    // An embedded document can remain visible to the browser after its module is hidden.
    // Refresh on return or active use, never just because a minute elapsed.
    const workspace = window.frameElement?.closest('#trackerWorkspace');

    function checkIntakeOnUse() {
      if (document.hidden || !workspace?.classList.contains('active') ||
          Date.now() - lastIntakeCheck < 60000 || intakeLoading || intakeWrites ||
          scanRunning || !service()?.ready()) return;
      lastIntakeCheck = Date.now();
      void refreshIntake();
    }
    const watchWorkspace = new MutationObserver(checkIntakeOnUse);
    if (workspace) watchWorkspace.observe(workspace, {attributes:true, attributeFilter:['class']});
    for (const event of ['click','keyup','scroll','visibilitychange']) {
      document.addEventListener(event, checkIntakeOnUse, {passive:true});
    }
    get('workDetails').addEventListener('close', offerCompletion);
  }
}
