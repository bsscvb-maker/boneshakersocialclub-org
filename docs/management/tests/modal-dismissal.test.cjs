const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const applicationDirs = ['bank-sync', 'marketplace', 'merchandise-catalog', 'training', 'setup'];
const ignored = new Set(['.git', 'node_modules', 'assets', 'tests', 'product-photos', 'self-paced']);
function sourceFiles(dir, recursive = false) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return recursive && !ignored.has(entry.name) ? sourceFiles(file, true) : [];
    return /\.(?:html|js)$/.test(entry.name) && !/^(?:ride-partner-artwork|records-card-photos)/.test(entry.name) ? [file] : [];
  });
}

test('portal modal windows never use backdrop clicks to dismiss', () => {
  const files = [...sourceFiles(root), ...applicationDirs.flatMap(dir => sourceFiles(path.join(root, dir), true))];
  const targetThenClose = /(?:\b[\w$]+\.target\s*={2,3}\s*[\w$]*(?:dialog|modal|overlay|backdrop|viewer)\b|\b[\w$]*(?:dialog|modal|overlay|backdrop|viewer)\s*={2,3}\s*[\w$]+\.target\b)[\s\S]{0,350}?(?:\b(?:close|dismiss|hide|remove)[\w$]*\s*\(|\.\s*(?:close|remove|hide)\s*\()/i;
  const nativeLightDismiss = /\bclosedby\s*[:=]\s*["']any["']|\.setAttribute\(\s*["']closedby["']\s*,\s*["']any["']\s*\)/i;
  assert.ok(files.length > 30, 'expected the main portal and its application scripts');
  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    const name = path.relative(root, file);
    assert.equal(targetThenClose.test(source), false, name + ' closes on backdrop click');
    assert.equal(nativeLightDismiss.test(source), false, name + ' enables native light dismiss');
  }
});

test('attendance selection survives declined Cancel and Escape and cannot close while saving', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const start = html.indexOf('      let savingAttendance=false,attendanceSaved=false;');
  const end = html.indexOf("      const select=modal.querySelector('#attendanceEventSelect')", start);
  assert.ok(start >= 0 && end > start, 'attendance close guard exists');
  const bindings = new Function('modal', 'document', 'window', html.slice(start, end) +
    '\nreturn {saving(){savingAttendance=true},saved(){savingAttendance=false;attendanceSaved=true}};');
  let removed = 0, prompts = 0, allow = false;
  const handlers = {};
  const modal = {remove(){removed++}, querySelector(selector) {
    if (selector === '#attendanceEntryRoster') return {hidden:false};
    return {addEventListener(_event, fn){handlers[selector]=fn}};
  }};
  const document = {addEventListener(event, fn){handlers[event]=fn},removeEventListener(){}};
  const window = {confirm(){prompts++;return allow}};
  const state = bindings(modal, document, window);
  assert.equal(handlers.click, undefined);
  handlers['.attendance-entry-cancel']();
  handlers.keydown({key:'Escape',preventDefault(){}});
  assert.equal(prompts, 2);
  assert.equal(removed, 0);
  state.saving();
  allow = true;
  handlers['.attendance-entry-close']();
  assert.equal(removed, 0);
  state.saved();
  handlers.keydown({key:'Escape',preventDefault(){}});
  assert.equal(removed, 1);
});
