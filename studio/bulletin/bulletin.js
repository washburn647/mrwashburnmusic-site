/* Email bulletin (/studio/bulletin/): write a bulletin and send it to everyone who signed up on
   the homepage and confirmed. The list is at Buttondown; this page reaches it through
   /studio/api/bulletin/ (worker/index.js), which holds the API key.
   - "Send me a test" mails it to the address you're signed in to the studio with.
   - "Send" asks once more, then sends to every confirmed subscriber. Buttondown adds the
     unsubscribe link. A blank line starts a new paragraph (Buttondown reads Markdown).
   - The draft is kept on this device until it is sent.
   - Remove takes someone off the list for good (Buttondown deletes them). */

import { h, grow, confirmButton } from '../dom.js';

const app = document.getElementById('app');
const DRAFT_KEY = 'studio-bulletin-draft';
const STATUS = { regular: 'Confirmed', unactivated: 'Waiting to confirm', unsubscribed: 'Unsubscribed',
  undeliverable: 'Bounced', complained: 'Marked as spam', removed: 'Removed', blocked: 'Blocked' };

let draft = { subject: '', body: '' };
let subs = null;
let sent = null;
let status = '';
let problem = '';
let busy = false;

try { Object.assign(draft, JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}')); } catch (e) {}
const keep = () => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch (e) {} };

async function api(path, init) {
  const r = await fetch('/studio/api/bulletin/' + path, init);
  let j = {};
  try { j = await r.json(); } catch (e) {}
  if (!r.ok) throw new Error(r.status === 401 ? 'Sign in again.' : j.error || `Error ${r.status}`);
  return j;
}

async function refresh() {
  try {
    const [a, b] = await Promise.all([api('subscribers'), api('emails')]);
    subs = a.subscribers;
    sent = b.emails;
    problem = '';
  } catch (e) {
    problem = e.message;
  }
  render();
}

const confirmed = () => (subs || []).filter((s) => s.status === 'regular').length;
const day = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }); };

async function send(test) {
  if (!draft.subject.trim() || !draft.body.trim()) { status = 'Write a subject and a message first.'; render(); return; }
  busy = true;
  status = test ? 'Sending you a test…' : 'Sending…';
  render();
  try {
    const j = await api(test ? 'test' : 'send', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subject: draft.subject, body: draft.body }) });
    if (test) status = `Test sent to ${j.to}.`;
    else {
      status = 'Sent.';
      draft = { subject: '', body: '' };
      try { localStorage.removeItem(DRAFT_KEY); } catch (e) {}
      refresh();
    }
  } catch (e) {
    status = e.message;
  }
  busy = false;
  render();
}

async function remove(s) {
  try {
    await api('subscribers/' + encodeURIComponent(s.email), { method: 'DELETE' });
    subs = subs.filter((x) => x !== s);
  } catch (e) {
    problem = e.message;
  }
  render();
}

function sendButton() {
  const n = confirmed();
  const label = `Send to ${n}`;
  let timer = null;
  const btn = h('button', { class: 'primary', disabled: busy || !n, onclick: () => {
    if (btn.dataset.armed) { clearTimeout(timer); send(false); return; }
    btn.dataset.armed = '1';
    btn.textContent = `Sure? Send to ${n}`;
    timer = setTimeout(() => { delete btn.dataset.armed; btn.textContent = label; }, 4000);
  } }, label);
  return btn;
}

function render() {
  const words = h('textarea', { class: 'bl-words', placeholder: 'Message', value: draft.body,
    oninput: (e) => { draft.body = e.target.value; keep(); grow(e.target); } });
  app.replaceChildren(
    h('div', { class: 'bar' }, h('h1', {}, 'Email bulletin')),
    problem ? h('p', { class: 'bl-problem' }, problem) : '',
    h('section', { class: 'bl-write' },
      h('input', { class: 'bl-subject', placeholder: 'Subject', value: draft.subject, maxLength: 200,
        oninput: (e) => { draft.subject = e.target.value; keep(); } }),
      words,
      h('div', { class: 'bar bl-go' },
        h('button', { disabled: busy, onclick: () => send(true) }, 'Send me a test'),
        sendButton(),
        h('span', { class: 'bl-status', role: 'status' }, status))),
    h('div', { class: 'bl-cols' },
      h('section', {},
        h('h2', {}, subs ? `Subscribers · ${confirmed()}` : 'Subscribers'),
        subs && subs.length ? h('ul', { class: 'bl-list' }, subs.map((s) => h('li', { class: s.status === 'regular' ? '' : 'off' },
          h('div', { class: 'bl-who' }, h('strong', {}, s.name || s.email), s.name ? h('small', {}, s.email) : null),
          h('small', { class: 'bl-state' }, `${STATUS[s.status] || s.status} · ${day(s.since)}`),
          confirmButton('Remove', 'Sure?', () => remove(s)))))
          : h('p', { class: 'bl-none' }, subs ? 'No one yet.' : 'Loading…')),
      h('section', {},
        h('h2', {}, 'Sent'),
        sent && sent.length ? h('ul', { class: 'bl-list' }, sent.map((e) => h('li', {},
          h('div', { class: 'bl-who' }, h('strong', {}, e.subject)),
          h('small', { class: 'bl-state' }, e.status === 'sent' ? day(e.date) : `${e.status.replace(/_/g, ' ')} · ${day(e.date)}`))))
          : h('p', { class: 'bl-none' }, sent ? 'Nothing yet.' : 'Loading…'))));
  requestAnimationFrame(() => grow(words));
}

render();
refresh();
