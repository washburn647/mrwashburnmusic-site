/* The email bulletin: the Worker's sign-up and studio side (worker/index.js, with Buttondown's API
   faked), and in Chromium with the site's headers the homepage form (grown-ups only) and the
   studio tool sending a test and a bulletin. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { register, createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

register('./cf-loader.mjs', import.meta.url);
const W = await import('../worker/index.js');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ENV = { BUTTONDOWN_API_KEY: 'k', ACCESS_TEAM: 'example.cloudflareaccess.com', ACCESS_AUD: 'aud' };
const post = (path, body, headers = {}) => new Request('https://mrwashburnmusic.com' + path,
  { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

/* Buttondown, in memory. */
async function withButtondown(run, { subs = [], fail } = {}) {
  const calls = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url);
    assert.equal(u.origin, 'https://api.buttondown.com');
    assert.equal(init.headers.Authorization, 'Token k');
    const body = init.body ? JSON.parse(init.body) : null;
    calls.push({ method: init.method || 'GET', path: u.pathname + u.search, body });
    const json = (j, status = 200) => new Response(JSON.stringify(j), { status, headers: { 'Content-Type': 'application/json' } });
    if (fail) return json({ detail: fail }, 400);
    if (u.pathname === '/v1/subscribers' && init.method === 'POST') {
      if (subs.some((s) => s.email_address === body.email_address)) return json({ code: 'email_already_exists', detail: 'This email address already exists.' }, 400);
      subs.push({ email_address: body.email_address, metadata: body.metadata || {}, type: 'unactivated', creation_date: '2026-12-04T12:00:00Z' });
      return json(subs.at(-1), 201);
    }
    if (u.pathname === '/v1/subscribers') return json({ results: subs, next: null, count: subs.length });
    if (u.pathname.startsWith('/v1/subscribers/') && init.method === 'DELETE') return new Response(null, { status: 204 });
    if (u.pathname === '/v1/emails' && init.method === 'POST') return json({ id: 'em_1', ...body }, 201);
    if (u.pathname === '/v1/emails') return json({ results: [{ subject: 'Hello', status: 'sent', publish_date: '2026-12-01T00:00:00Z' }, { subject: 'Test', status: 'draft' }] });
    if (/\/send-draft$/.test(u.pathname)) return json({});
    return json({ detail: 'not found' }, 404);
  };
  try { await run(calls, subs); } finally { globalThis.fetch = real; }
}

test('signing up hands only the email and a name to Buttondown, and says the same for a repeat', async () => {
  await withButtondown(async (calls, subs) => {
    let r = await W.bulletinSignup(post('/api/bulletin/signup', { email: ' Pat@Example.com ', name: 'Pat <b>' }), ENV);
    assert.deepEqual(await r.json(), { ok: true });
    assert.deepEqual(calls[0].body, { email_address: 'pat@example.com', metadata: { name: 'Pat b' } });
    assert.equal(subs[0].type, 'unactivated');   // waits for the confirming link
    r = await W.bulletinSignup(post('/api/bulletin/signup', { email: 'pat@example.com' }), ENV);
    assert.deepEqual(await r.json(), { ok: true });
    r = await W.bulletinSignup(post('/api/bulletin/signup', { email: 'nope' }), ENV);
    assert.equal(r.status, 400);
    // The hidden box: a robot is told yes, and nothing is sent on.
    r = await W.bulletinSignup(post('/api/bulletin/signup', { email: 'bot@example.com', website: 'x' }), ENV);
    assert.deepEqual(await r.json(), { ok: true });
    assert.equal(calls.length, 2);
  });
  const r = await W.bulletinSignup(post('/api/bulletin/signup', { email: 'a@b.co' }), {});
  assert.equal(r.status, 503);
});

test('sign-ups are held to a few a minute from one place', async () => {
  const env = { ...ENV, BULLETIN_LIMIT: { limit: async () => ({ success: false }) } };
  await withButtondown(async (calls) => {
    const r = await W.bulletinSignup(post('/api/bulletin/signup', { email: 'a@b.co' }), env);
    assert.equal(r.status, 429);
    assert.equal(calls.length, 0);
  });
});

test('the studio side needs the studio sign-in', async () => {
  for (const path of ['/studio/api/bulletin/subscribers', '/studio/api/bulletin/send']) {
    const r = await W.default.fetch(new Request('https://mrwashburnmusic.com' + path, { method: path.endsWith('send') ? 'POST' : 'GET' }), ENV, {});
    assert.equal(r.status, 401, path);
  }
  // Before launch, a visitor can't sign up (the homepage is hidden too).
  const r = await W.default.fetch(post('/api/bulletin/signup', { email: 'a@b.co' }), { ...ENV, PRELAUNCH: '1' }, {});
  assert.equal(r.status, 404);
});

test('the studio lists, removes, tests and sends', async () => {
  const subs = [
    { email_address: 'a@example.com', metadata: { name: 'Ann' }, type: 'regular', creation_date: '2026-12-01T00:00:00Z', ip_address: '1.2.3.4' },
    { email_address: 'b@example.com', metadata: {}, type: 'unactivated', creation_date: '2026-12-02T00:00:00Z' },
  ];
  await withButtondown(async (calls) => {
    const get = (p) => new Request('https://mrwashburnmusic.com/studio/api/bulletin/' + p);
    let j = await (await W.bulletinStudio(get('subscribers'), ENV, 'subscribers', 'kyle@example.com')).json();
    assert.deepEqual(j.subscribers, [
      { email: 'a@example.com', name: 'Ann', status: 'regular', since: '2026-12-01T00:00:00Z' },
      { email: 'b@example.com', name: '', status: 'unactivated', since: '2026-12-02T00:00:00Z' },
    ]);
    j = await (await W.bulletinStudio(get('emails'), ENV, 'emails', 'kyle@example.com')).json();
    assert.deepEqual(j.emails, [{ subject: 'Hello', status: 'sent', date: '2026-12-01T00:00:00Z' }]);
    const del = new Request('https://x/', { method: 'DELETE' });
    assert.equal((await W.bulletinStudio(del, ENV, 'subscribers/b%40example.com', 'kyle@example.com')).status, 200);
    assert.ok(calls.some((c) => c.method === 'DELETE' && c.path === '/v1/subscribers/b%40example.com'));

    calls.length = 0;
    const msg = { subject: 'Winter concert', body: 'Hello!\n\nSee you there.' };
    j = await (await W.bulletinStudio(post('/x', msg), ENV, 'test', 'Kyle@Example.com')).json();
    assert.deepEqual(j, { ok: true, to: 'kyle@example.com' });
    assert.equal(calls[0].body.status, 'draft');
    assert.equal(calls[0].body.archival_mode, 'disabled');
    assert.deepEqual(calls[1].body, { recipients: ['kyle@example.com'] });

    calls.length = 0;
    j = await (await W.bulletinStudio(post('/x', msg), ENV, 'send', 'kyle@example.com')).json();
    assert.deepEqual(j, { ok: true });
    assert.deepEqual(calls[0].body, { ...msg, archival_mode: 'disabled', status: 'about_to_send' });

    assert.equal((await W.bulletinStudio(post('/x', { subject: '', body: 'x' }), ENV, 'send', 'k@e.co')).status, 400);
  }, { subs });
  await withButtondown(async () => {
    const r = await W.bulletinStudio(post('/x', { subject: 's', body: 'b' }), ENV, 'send', 'k@e.co');
    assert.equal(r.status, 502);
    assert.match((await r.json()).error, /Buttondown: Sending domain not verified/);
  }, { fail: 'Sending domain not verified' });
});

/* ---------- In Chromium ---------- */

let mock, browser;
before(async () => {
  mock = await startMock({ headers: true });
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); await mock?.close(); });

test('the homepage form shows on the grown-ups side only, and signs up', async () => {
  const p = await browser.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  let sent = null;
  await p.route('**/api/bulletin/signup', async (r) => {
    sent = JSON.parse(r.request().postData());
    await r.fulfill({ contentType: 'application/json', body: sent.email === 'taken@x.co' ? '{"error":"busy"}' : '{"ok":true}', status: sent.email === 'taken@x.co' ? 429 : 200 });
  });
  await p.goto(mock.base + '/home/#kids');
  await p.waitForSelector('#site:not([hidden])');
  assert.equal(await p.isVisible('#bulletin'), false);
  await p.goto(mock.base + '/home/#grownups');
  await p.waitForSelector('#bulletin:not([hidden])');
  await p.fill('#bulletin-form [name=email]', 'oops');
  await p.click('#bulletin-form button');
  assert.equal(await p.textContent('#bulletin-said'), 'That email doesn’t look right.');
  assert.equal(sent, null);
  await p.fill('#bulletin-form [name=email]', 'pat@example.com');
  await p.fill('#bulletin-form [name=name]', 'Pat');
  await p.click('#bulletin-form button');
  await p.waitForFunction(() => document.getElementById('bulletin-said').textContent.includes('confirm'));
  assert.deepEqual(sent, { email: 'pat@example.com', name: 'Pat', website: '' });
  assert.equal(await p.inputValue('#bulletin-form [name=email]'), '');
  await p.fill('#bulletin-form [name=email]', 'taken@x.co');
  await p.click('#bulletin-form button');
  await p.waitForFunction(() => document.getElementById('bulletin-said').textContent.includes('minute'));
  assert.deepEqual(errors.filter((e) => !/429|404|Failed to load resource/.test(e)), []);
  await p.close();
});

test('the studio tool sends a test, then a bulletin after asking once more', async () => {
  const p = await browser.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const hits = [];
  await p.route('**/studio/api/bulletin/**', async (r) => {
    const path = new URL(r.request().url()).pathname.replace('/studio/api/bulletin/', '');
    hits.push([r.request().method(), path, r.request().postData()]);
    const body = path === 'subscribers' ? { subscribers: [
      { email: 'a@example.com', name: 'Ann', status: 'regular', since: '2026-12-01T00:00:00Z' },
      { email: 'b@example.com', name: '', status: 'unactivated', since: '2026-12-02T00:00:00Z' }] }
      : path === 'emails' ? { emails: [] } : path === 'test' ? { ok: true, to: 'kyle@example.com' } : { ok: true };
    await r.fulfill({ contentType: 'application/json', body: JSON.stringify(body) });
  });
  await p.goto(mock.base + '/studio/bulletin/');
  await p.waitForSelector('text=Subscribers · 1');
  assert.ok(await p.isVisible('text=Waiting to confirm'));
  assert.ok(!(await p.textContent('#app')).includes('null'));
  await p.fill('.bl-subject', 'Winter concert');
  await p.fill('.bl-words', 'See you there.');
  await p.click('text=Send me a test');
  await p.waitForSelector('text=Test sent to kyle@example.com.');
  await p.click('text=Send to 1');
  assert.ok(!hits.some((h) => h[1] === 'send'), 'asks once more first');
  await p.click('text=Sure? Send to 1');
  await p.waitForSelector('text=Sent.');
  const send = hits.find((h) => h[1] === 'send');
  assert.deepEqual(JSON.parse(send[2]), { subject: 'Winter concert', body: 'See you there.' });
  assert.equal(await p.inputValue('.bl-subject'), '');
  assert.deepEqual(errors, []);
  await p.close();
});
