/* The Song Burner side of worker/index.js, run in Node: who gets the app's pages, the session
   cookie, and the Vault that keeps each tester's library. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register } from 'node:module';

register('./cf-loader.mjs', import.meta.url);
const W = await import('../worker/index.js');
const worker = W.default;

/* Durable Object storage, in memory. */
function memStorage() {
  const m = new Map();
  const clone = (v) => (v === undefined ? undefined : structuredClone(v));
  return {
    async get(k) {
      if (Array.isArray(k)) return new Map(k.filter((x) => m.has(x)).map((x) => [x, clone(m.get(x))]));
      return clone(m.get(k));
    },
    async put(k, v) {
      if (typeof k === 'object') { for (const [a, b] of Object.entries(k)) m.set(a, clone(b)); return; }
      m.set(k, clone(v));
    },
    async delete(k) { for (const x of [].concat(k)) m.delete(x); },
    async deleteAll() { m.clear(); },
    async list({ prefix = '', end, limit } = {}) {
      const keys = [...m.keys()].filter((k) => k.startsWith(prefix) && (end === undefined || k < end)).sort();
      return new Map(keys.slice(0, limit || keys.length).map((k) => [k, clone(m.get(k))]));
    }
  };
}

function makeEnv() {
  const objects = new Map();
  const VAULTS = {
    idFromName: (name) => name,
    get(id) {
      if (!objects.has(id)) objects.set(id, new W.Vault({ storage: memStorage() }, {}));
      return objects.get(id);
    }
  };
  const ASSETS = {
    async fetch(req) {
      const p = new URL(req.url).pathname;
      const pages = { '/songburner/': 'APP', '/songburner/backup/': 'BACKUP', '/songburner/gate/': 'GATE', '/songburner/account/': 'ACCOUNT' };
      if (pages[p]) return new Response(pages[p], { headers: { 'Content-Type': 'text/html' } });
      return new Response('static ' + p, { status: 200 });
    }
  };
  return { VAULTS, ASSETS, SONGBURNER_AUD: 'test-aud', ACCESS_TEAM: 'example.cloudflareaccess.com', ACCESS_AUD: 'studio-aud' };
}

const ctx = { waitUntil() {} };
const get = (env, path, cookie, init = {}) => worker.fetch(new Request('https://mrwashburnmusic.com' + path,
  { ...init, headers: { ...(cookie ? { Cookie: 'sb_session=' + cookie } : {}), ...(init.headers || {}) } }), env, ctx);
async function sha256(t) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

test('signed out: the app pages are the sign-in page, with 401', async () => {
  const env = makeEnv();
  for (const p of ['/songburner/', '/songburner/index.html', '/songburner/backup/']) {
    const r = await get(env, p);
    assert.equal(r.status, 401, p);
    assert.equal(await r.text(), 'GATE', p);
    assert.equal(r.headers.get('Cache-Control'), 'no-store');
  }
});

test('signed in: the app pages are served, never kept stale', async () => {
  const env = makeEnv();
  const tok = await W.sbMint(env, 'kid@example.org');
  let r = await get(env, '/songburner/', tok);
  assert.equal(r.status, 200);
  assert.equal(await r.text(), 'APP');
  assert.equal(r.headers.get('Cache-Control'), 'private, no-cache');
  r = await get(env, '/songburner/backup/', tok);
  assert.equal(await r.text(), 'BACKUP');
});

test('a forged, tampered or expired cookie gets the sign-in page', async () => {
  const env = makeEnv();
  const tok = await W.sbMint(env, 'kid@example.org');
  const [payload, sig] = tok.split('.');
  const other = btoa(JSON.stringify({ e: 'someone@else.org', x: Math.floor(Date.now() / 1000) + 9999 }))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  for (const bad of [other + '.' + sig, payload + '.' + sig.slice(0, -2) + 'AA', 'garbage']) {
    assert.equal((await get(env, '/songburner/', bad)).status, 401, bad);
  }
  // 30 days on, the same cookie has run out
  const now = Date.now;
  Date.now = () => now() + 31 * 86400e3;
  try { assert.equal((await get(env, '/songburner/', tok)).status, 401); } finally { Date.now = now; }
  assert.equal((await get(env, '/songburner/', tok)).status, 200);
  // a cookie signed with a different key (another deployment) is refused too
  const elsewhere = await W.sbMint(makeEnv(), 'kid@example.org');
  assert.equal((await get(env, '/songburner/', elsewhere)).status, 401);
});

test('a tester removed in the studio is signed out of the app', async () => {
  const env = makeEnv();
  const tok = await W.sbMint(env, 'kid@example.org');
  assert.equal((await get(env, '/songburner/', tok)).status, 200);
  await new Promise((r) => setTimeout(r, 5));
  await env.VAULTS.get('songburner:' + await sha256('kid@example.org')).remove();
  assert.equal((await get(env, '/songburner/', tok)).status, 401);
  assert.equal((await get(env, '/api/songburner/me', tok)).status, 401);
});

/* Song Burner's sign-in, as Cloudflare Access gives it to /songburner/account/ (its keys answered here). */
async function accessSignIn(email, iat) {
  const pair = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const kid = 'sb-test-' + Math.random().toString(36).slice(2);
  const jwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid };
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init) => (String(url) === 'https://example.cloudflareaccess.com/cdn-cgi/access/certs'
    ? new Response(JSON.stringify({ keys: [jwk] })) : real(url, init));
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const h = enc({ alg: 'RS256', kid });
  const p = enc({ aud: ['test-aud'], iss: 'https://example.cloudflareaccess.com', email, iat, exp: Math.floor(Date.now() / 1000) + 3600 });
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, new TextEncoder().encode(h + '.' + p));
  return { jwt: `${h}.${p}.${Buffer.from(sig).toString('base64url')}`, done: () => { globalThis.fetch = real; } };
}
const signInPage = (env, jwt) => get(env, '/songburner/account/', null, { headers: { 'Cf-Access-Jwt-Assertion': jwt } });
const cookieOf = (r) => (/sb_session=([^;]+)/.exec(r.headers.get('Set-Cookie') || '') || [])[1];

test('a removed tester can’t sign back in with the Access sign-in they already had', async () => {
  const env = makeEnv();
  const now = Math.floor(Date.now() / 1000);
  // Signed in to Access an hour ago; Access keeps that sign-in after the policy changes.
  const old = await accessSignIn('kid@example.org', now - 3600);
  try {
    let r = await signInPage(env, old.jwt);
    assert.equal(r.headers.get('X-SB-Signin'), 'ok');
    const tok = cookieOf(r);
    assert.equal((await get(env, '/songburner/', tok)).status, 200);
    await env.VAULTS.get('songburner:' + await sha256('kid@example.org')).remove();
    // Signing in again with that same Access sign-in gives no new cookie…
    r = await signInPage(env, old.jwt);
    assert.equal(r.headers.get('X-SB-Signin'), 'removed');
    assert.equal(r.headers.get('Set-Cookie'), null);
    // …and the cookie it gave before is over.
    assert.equal((await get(env, '/songburner/', tok)).status, 401);
    assert.equal((await get(env, '/api/songburner/me', tok)).status, 401);
  } finally { old.done(); }
  // Let back in from the studio later: a new Access sign-in works.
  const fresh = await accessSignIn('kid@example.org', now + 5);
  try {
    const r = await signInPage(env, fresh.jwt);
    assert.equal(r.headers.get('X-SB-Signin'), 'ok');
    assert.equal((await get(env, '/songburner/', cookieOf(r))).status, 200);
  } finally { fresh.done(); }
});

test('a cookie made before the sign-in time was kept in it still goes by when it was made', async () => {
  const env = makeEnv();
  const tok = await W.sbMint(env, 'kid@example.org');
  const [payload] = tok.split('.');
  assert.equal(typeof JSON.parse(Buffer.from(payload, 'base64url')).i, 'number');
  // An older cookie, without i, as the Worker made them before.
  const key = await crypto.subtle.importKey('raw', await env.VAULTS.get('songburner-signing-key').signingKey(),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const body = Buffer.from(JSON.stringify({ e: 'kid@example.org', x: Math.floor(Date.now() / 1000) + 30 * 86400 })).toString('base64url');
  const sig = Buffer.from(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body))).toString('base64url');
  assert.equal((await get(env, '/songburner/', body + '.' + sig)).status, 200);
  await new Promise((r) => setTimeout(r, 5));
  await env.VAULTS.get('songburner:' + await sha256('kid@example.org')).remove();
  assert.equal((await get(env, '/songburner/', body + '.' + sig)).status, 401);
});

test('deleting your own cloud copy does not undo a removal', async () => {
  const env = makeEnv();
  const vault = env.VAULTS.get('songburner:x');
  await vault.write('{"tabs":{},"order":[]}', 0);
  await vault.remove();
  await vault.clear();
  assert.equal(await vault.allowed(Math.floor(Date.now() / 1000) - 60), false);
});

test('the static files, privacy and terms pages stay open', async () => {
  const env = makeEnv();
  for (const p of ['/songburner/app.js', '/songburner/privacy/', '/songburner/terms/', '/songburner/gate/gate.js', '/songburner/icons/icon-192.png']) {
    assert.equal((await get(env, p)).status, 200, p);
  }
});

test('with sync not set up, nobody gets the app', async () => {
  const env = makeEnv();
  const tok = await W.sbMint(env, 'kid@example.org');
  env.SONGBURNER_AUD = '';
  assert.equal((await get(env, '/songburner/', tok)).status, 401);
});

test('the cookie: /me hands it to the app pages, sign-out clears both paths', async () => {
  const env = makeEnv();
  const tok = await W.sbMint(env, 'kid@example.org');
  let r = await get(env, '/api/songburner/me', tok);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { email: 'kid@example.org' });
  const set = r.headers.get('Set-Cookie') || '';
  assert.match(set, /sb_session=[^;]+; Path=\/songburner\/; Max-Age=\d+; HttpOnly; Secure; SameSite=Lax/);
  r = await get(env, '/api/songburner/signout', tok, { method: 'POST' });
  const cleared = r.headers.getSetCookie();
  assert.equal(cleared.length, 2);
  assert.ok(cleared.some((c) => c.includes('Path=/api/songburner/') && c.includes('Max-Age=0')));
  assert.ok(cleared.some((c) => c.includes('Path=/songburner/;') && c.includes('Max-Age=0')));
});

test('the library: versions stop two devices writing over each other', async () => {
  const env = makeEnv();
  const tok = await W.sbMint(env, 'kid@example.org');
  const lib = JSON.stringify({ tabs: { Songs: [['id', 'title'], ['a', 'One']] }, order: ['Songs'] });
  let r = await get(env, '/api/songburner/library', tok, { method: 'PUT', body: lib, headers: { 'If-Match': '0' } });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).version, 1);
  r = await get(env, '/api/songburner/library', tok, { method: 'PUT', body: lib, headers: { 'If-Match': '0' } });
  assert.equal(r.status, 409);
  r = await get(env, '/api/songburner/library', tok);
  const back = await r.json();
  assert.equal(back.version, 1);
  assert.deepEqual(back.library, JSON.parse(lib));
  r = await get(env, '/api/songburner/library', tok, { method: 'PUT', body: '{"nope":1}', headers: { 'If-Match': '1' } });
  assert.equal(r.status, 400);
});

test('a big library is stored in pieces and comes back whole', async () => {
  const env = makeEnv();
  const vault = env.VAULTS.get('songburner:big');
  const rows = [['id', 'title']];
  for (let i = 0; i < 40000; i++) rows.push(['s' + i, 'Song number ' + i + ' ' + 'x'.repeat(20)]);
  const text = JSON.stringify({ tabs: { Songs: rows }, order: ['Songs'] });
  assert.ok(text.length > 1024 * 1024);
  await vault.write(text, 0);
  const back = await (await vault.read()).json();
  assert.equal(back.library.tabs.Songs.length, rows.length);
  // shrinking drops the pieces that are no longer needed
  await vault.write('{"tabs":{},"order":[]}', 1);
  assert.deepEqual((await (await vault.read()).json()).library, { tabs: {}, order: [] });
});

test('dashboard: the probe only asks, and nothing is kept while the feed is off', async () => {
  const env = makeEnv();
  const tok = await W.sbMint(env, 'kid@example.org');
  const put = (body, probe) => get(env, '/api/songburner/dashboard', tok, { method: 'PUT', body,
    headers: { 'Content-Type': 'application/json', ...(probe ? { 'X-SB-Probe': '1' } : {}) } });
  assert.deepEqual(await (await put('{}', true)).json(), { on: false });
  const snap = JSON.stringify({ at: Date.now(), songs: [{ id: 'a', title: 'T', score: 5, hot: true, hotDays: 2 }] });
  assert.deepEqual(await (await put(snap)).json(), { on: false });
  const feed = (await (await get(env, '/api/songburner/dashboard', tok)).json()).feed;
  assert.deepEqual(await (await put('{}', true)).json(), { on: true });
  assert.deepEqual(await (await put(snap)).json(), { on: true });
  const r = await get(env, new URL(feed).pathname);
  assert.equal(r.status, 200);
  const d = (await r.json()).data;
  assert.equal(d.songs, 1);
  assert.equal(d.counter[0].title, 'T');
  assert.equal((await get(env, new URL(feed).pathname.replace(/[^/]+$/, 'wrongkeywrongkeywrong'))).status, 403);
});

test('beta requests: an age yes, a real-looking email, and a few a day per address', async () => {
  const env = makeEnv();
  const apply = (body, ip = '1.2.3.4') => worker.fetch(new Request('https://mrwashburnmusic.com/api/songburner/apply',
    { method: 'POST', body: JSON.stringify(body), headers: { 'CF-Connecting-IP': ip } }), env, ctx);
  assert.equal((await apply({ email: 'a@b.org' })).status, 400);
  assert.equal((await apply({ email: 'not an email', age13: true })).status, 400);
  assert.equal((await apply({ email: 'x@y.org\r\nBcc: z@q.org', age13: true })).status, 400);
  for (let i = 0; i < 5; i++) assert.equal((await apply({ email: `k${i}@b.org`, age13: true })).status, 200);
  assert.equal((await apply({ email: 'k9@b.org', age13: true })).status, 429);
  assert.equal((await apply({ email: 'k9@b.org', age13: true }, '5.6.7.8')).status, 200);
});

test('beta requests keep how their email went, for the studio', async () => {
  const env = makeEnv();
  const waits = [];
  const c = { waitUntil: (p) => waits.push(p) };
  const apply = (email) => worker.fetch(new Request('https://mrwashburnmusic.com/api/songburner/apply',
    { method: 'POST', body: JSON.stringify({ email, age13: true }), headers: { 'CF-Connecting-IP': '9.9.9.9' } }), env, c);
  await apply('none@b.org');
  env.BETA_FROM = 'site@example.org'; env.BETA_TO = 'me@example.org';
  env.BETA_MAIL = { send: async () => { throw new Error('destination address not verified'); } };
  await apply('bad@b.org');
  const sent = [];
  env.BETA_MAIL = { send: async (m) => { sent.push(m); } };
  await apply('good@b.org');
  await Promise.all(waits);
  const mail = Object.fromEntries((await env.VAULTS.get('songburner-roster').requests()).map((r) => [r.email, r.mail]));
  assert.match(mail['none@b.org'], /^failed: not set up: BETA_MAIL, BETA_TO, BETA_FROM/);
  assert.equal(mail['bad@b.org'], 'failed: destination address not verified');
  assert.equal(mail['good@b.org'], 'sent');
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, 'me@example.org');
});

/* A stand-in for Cloudflare's API: one account, the Song Burner app, and its Allow policy,
   reusable (the usual kind) or an older app-scoped one. */
function fakeCloudflare({ reusable = true, include = [{ email: { email: 'kyle@example.org' } }] } = {}) {
  const policy = { id: 'pol1', name: 'Testers', decision: 'allow', include, exclude: [], require: [],
    created_at: 'x', updated_at: 'x', reusable, precedence: 1 };
  const calls = [];
  const ok = (result) => new Response(JSON.stringify({ success: true, result }), { status: 200 });
  const fail = (status) => new Response(JSON.stringify({ success: false, errors: [{ message: 'no' }] }), { status });
  const fn = async (url, init = {}) => {
    const u = new URL(url);
    const method = init.method || 'GET';
    calls.push({ method, path: u.pathname, body: init.body && JSON.parse(init.body), auth: init.headers.Authorization });
    const p = u.pathname.replace('/client/v4', '');
    if (p === '/accounts') return ok([{ id: 'acc1' }]);
    if (p === '/accounts/acc1/access/apps') return ok([{ id: 'other', aud: 'nope', policies: [] },
      { id: 'app1', aud: 'test-aud', policies: [{ id: 'pol1', decision: 'allow', precedence: 1 }] }]);
    const own = p === '/accounts/acc1/access/policies/pol1';
    const old = p === '/accounts/acc1/access/apps/app1/policies/pol1';
    if ((own && reusable) || (old && !reusable)) {
      if (method === 'GET') return ok(policy);
      if (method === 'PUT') { Object.assign(policy, JSON.parse(init.body)); return ok(policy); }
    }
    return fail(404);
  };
  return { fn, calls, policy };
}

async function withFetch(fake, run) {
  const real = globalThis.fetch;
  globalThis.fetch = fake.fn;
  try { return await run(); } finally { globalThis.fetch = real; }
}

test('Approve puts the address on the beta policy, Remove takes it off, others untouched', async () => {
  const env = { ...makeEnv(), CF_API_TOKEN: 'tok' };
  const cf = fakeCloudflare();
  await withFetch(cf, () => W.betaAccess(env, ' New@Example.org ', true));
  const put = cf.calls.find((c) => c.method === 'PUT');
  assert.equal(put.path, '/client/v4/accounts/acc1/access/policies/pol1');
  assert.equal(put.auth, 'Bearer tok');
  assert.deepEqual(put.body.include.map((r) => r.email.email), ['kyle@example.org', 'new@example.org']);
  assert.equal(put.body.decision, 'allow');
  assert.ok(!('id' in put.body) && !('created_at' in put.body) && !('reusable' in put.body));
  // Again: already there, so nothing is written.
  cf.calls.length = 0;
  await withFetch(cf, () => W.betaAccess(env, 'new@example.org', true));
  assert.ok(!cf.calls.some((c) => c.method === 'PUT'));
  await withFetch(cf, () => W.betaAccess(env, 'new@example.org', false));
  assert.deepEqual(cf.policy.include.map((r) => r.email.email), ['kyle@example.org']);
});

test('Approve works on an older app-scoped policy too', async () => {
  const env = { ...makeEnv(), CF_API_TOKEN: 'tok' };
  const cf = fakeCloudflare({ reusable: false });
  await withFetch(cf, () => W.betaAccess(env, 'a@b.org', true));
  const put = cf.calls.find((c) => c.method === 'PUT');
  assert.equal(put.path, '/client/v4/accounts/acc1/access/apps/app1/policies/pol1');
  assert.equal(put.body.precedence, 1);
});

test('Approve says what is wrong rather than guessing', async () => {
  await assert.rejects(W.betaAccess(makeEnv(), 'a@b.org', true), /CF_API_TOKEN/);
  const env = { ...makeEnv(), CF_API_TOKEN: 'tok', SONGBURNER_AUD: 'missing' };
  await assert.rejects(withFetch(fakeCloudflare(), () => W.betaAccess(env, 'a@b.org', true)), /Audience tag/);
  // Never empties the policy, which would let nobody in (or, worse, confuse Access).
  const cf = fakeCloudflare();
  await assert.rejects(withFetch(cf, () => W.betaAccess({ ...makeEnv(), CF_API_TOKEN: 't' }, 'kyle@example.org', false)), /nobody/);
});

test('an approved request stays in the list, marked, until Done or sign-in', async () => {
  const env = makeEnv();
  const roster = env.VAULTS.get('songburner-roster');
  await roster.apply('h1', 'a@b.org', 'ip');
  assert.equal((await roster.request('h1')).email, 'a@b.org');
  await roster.markApproved('h1');
  const [r] = await roster.requests();
  assert.ok(r.approved > 0);
  assert.equal(await roster.request('nope'), null);
});

test('roster counts never include a title or a score', async () => {
  const lib = { tabs: {
    Songs: [['id', 'title'], ['a', 'Secret title'], ['b', 'Other']],
    Attempts: [['id', 'songId', 'date', 'accuracy'], ['r1', 'a', Date.now(), 99], ['r2', 'b', Date.now(), 50]]
  }, order: ['Songs', 'Attempts'] };
  const st = W.libraryStats(lib, 123);
  assert.equal(st.songs, 2);
  assert.equal(st.runs, 2);
  const json = JSON.stringify(st);
  assert.doesNotMatch(json, /Secret|accuracy/);
  // No score anywhere. Whole numbers only: a timestamp can have 99 in it.
  const nums = json.match(/\d+/g).map(Number);
  assert.ok(!nums.includes(99) && !nums.includes(50), json);
});

test('the avatar shop: only its own fields go live, in range, and anyone can read it', async () => {
  assert.equal(W.shopFile({}), 'no items');
  assert.equal(W.shopFile({ items: { hat: [{ id: 'crown' }, { id: 'crown' }] } }), 'bad item in hat');
  assert.equal(W.shopFile({ items: { hat: [{ id: '<b>' }] } }), 'bad item in hat');
  const clean = W.shopFile({
    items: {
      hat: [
        { id: 'crown', name: '  Big crown ', price: 99, hidden: true, extra: 'x' },
        { id: 'cheese', price: 0, unlock: { boss: 'mouse-catcher' } },
        { id: 'beret', unlock: { step: 'unit-1:5' } },
        { id: 'party', price: 5000, unlock: { level: 99 } },
        { id: 'bow', unlock: null },
      ],
      secrets: [{ id: 'x' }],
    },
    earn: { every: 0, boss: 9, daily: '4' },
    groovePrice: 70,
    owner: 'someone',
  });
  assert.deepEqual(clean, {
    items: {
      hat: [
        { id: 'crown', name: 'Big crown', price: 99, hidden: true },
        { id: 'cheese', price: 0, unlock: { boss: 'mouse-catcher' } },
        { id: 'beret', unlock: { step: 'unit-1:5' } },
        { id: 'party' },
        { id: 'bow', unlock: null },
      ],
    },
    earn: { boss: 9, daily: 4 },
    groovePrice: 70,
  });

  const live = new W.Live({ storage: memStorage() }, {});
  const env = { ...makeEnv(), LIVE: { idFromName: (n) => n, get: () => live } };
  assert.equal((await get(env, '/api/live/shop.json')).status, 404);
  await live.putText('shop', JSON.stringify(clean));
  const r = await get(env, '/api/live/shop.json');
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), clean);
  // Publishing needs Kyle's sign-in.
  const put = await get(env, '/studio/api/live/shop', null, { method: 'PUT', body: JSON.stringify(clean) });
  assert.equal(put.status, 401);
});

test('a video player\'s clips come by byte range (iPads play nothing else)', async () => {
  const bytes = Uint8Array.from({ length: 1000 }, (_, i) => i % 251);
  const seen = [];
  const env = { ...makeEnv(), ASSETS: {
    async fetch(req) {
      seen.push(new URL(req.url).pathname);
      // The static files send the whole file, whatever the Range: in pieces, like a real body.
      const body = new ReadableStream({ start(c) { for (let i = 0; i < 1000; i += 64) c.enqueue(bytes.slice(i, i + 64)); c.close(); } });
      return new Response(req.method === 'HEAD' ? null : body, { headers: { 'Content-Type': 'video/mp4', 'Content-Length': '1000', ETag: '"x"' } });
    },
  } };
  const clip = (range, method = 'GET') => get(env, '/videos/charlie/clips/verse1.mp4', null, { method, headers: range ? { Range: range } : {} });
  const part = async (r) => new Uint8Array(await r.arrayBuffer());

  let r = await clip('bytes=0-1');
  assert.equal(r.status, 206);
  assert.equal(r.headers.get('Content-Range'), 'bytes 0-1/1000');
  assert.equal(r.headers.get('Content-Length'), '2');
  assert.equal(r.headers.get('Accept-Ranges'), 'bytes');
  assert.equal(r.headers.get('Content-Type'), 'video/mp4');
  assert.deepEqual(await part(r), bytes.slice(0, 2));

  r = await clip('bytes=100-299');
  assert.equal(r.headers.get('Content-Range'), 'bytes 100-299/1000');
  assert.deepEqual(await part(r), bytes.slice(100, 300));
  r = await clip('bytes=990-');
  assert.deepEqual(await part(r), bytes.slice(990));
  r = await clip('bytes=-10');
  assert.equal(r.headers.get('Content-Range'), 'bytes 990-999/1000');
  assert.deepEqual(await part(r), bytes.slice(990));
  r = await clip('bytes=500-5000');
  assert.equal(r.headers.get('Content-Range'), 'bytes 500-999/1000');
  assert.equal((await part(r)).length, 500);

  r = await clip(null);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('Accept-Ranges'), 'bytes');
  assert.deepEqual(await part(r), bytes);
  for (const odd of ['bytes=5-2', 'bytes=0-1,5-6', 'items=0-1']) {
    r = await clip(odd);
    assert.equal(r.status, 200, odd);
    assert.equal((await part(r)).length, 1000, odd);
  }
  r = await clip('bytes=1000-');
  assert.equal(r.status, 416);
  assert.equal(r.headers.get('Content-Range'), 'bytes */1000');

  r = await clip('bytes=0-99', 'HEAD');
  assert.equal(r.status, 206);
  assert.equal(r.headers.get('Content-Length'), '100');

  // Only the clips: everything else is the static file as it is.
  seen.length = 0;
  r = await get(env, '/videos/charlie/player.js', null, { headers: { Range: 'bytes=0-1' } });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('Accept-Ranges'), null);
  assert.deepEqual(seen, ['/videos/charlie/player.js']);
});

/* Lesson students' boxes and the radio's lookups: held to a few tries a minute per address. */
function boxEnv(allow = Infinity) {
  const objects = new Map(), asked = [];
  const limiter = (name) => {
    const left = new Map();
    return { async limit({ key }) {
      asked.push(name);
      const n = left.has(key) ? left.get(key) : allow;
      left.set(key, n - 1);
      return { success: n > 0 };
    } };
  };
  const BOXES = {
    idFromName: (n) => n,
    get(id) {
      if (!objects.has(id)) objects.set(id, new W.Box({ storage: memStorage() }, {}));
      return objects.get(id);
    }
  };
  return { asked, objects, env: { BOXES, LESSON_LIMIT: limiter('open'), LESSON_SEND_LIMIT: limiter('send'),
    RADIO_LIMIT: limiter('now'), RADIO_FIND_LIMIT: limiter('find') } };
}
const site = (env, path, init = {}) => worker.fetch(new Request('https://mrwashburnmusic.com' + path,
  { ...init, headers: { 'CF-Connecting-IP': '198.51.100.4', ...(init.headers || {}) } }), env, ctx);

test('a lesson code can’t be guessed by trying one after another', async () => {
  const { env, objects } = boxEnv(3);
  const id = (i) => i.toString(16).padStart(32, '0');
  const codes = [];
  for (let i = 0; i < 5; i++) codes.push((await site(env, `/api/s/${id(i)}`)).status);
  assert.deepEqual(codes, [404, 404, 404, 429, 429]);
  assert.equal(objects.size, 3, 'past the limit, no box is even asked');
  // Another address still gets in.
  assert.equal((await site(env, `/api/s/${id(9)}`, { headers: { 'CF-Connecting-IP': '203.0.113.9' } })).status, 404);
});

test('a result with a wrong token is let go with the same answer as one kept', async () => {
  const { env } = boxEnv();
  const id = 'ab'.repeat(16);
  const token = 'secret-token';
  const box = env.BOXES.get(id);
  assert.equal((await box.publish(JSON.stringify({ iv: 'i', ct: 'c', token: await sha256(token) }))).status, 200);
  const send = (tok, at = id) => site(env, `/api/s/${at}/r`, { method: 'POST', headers: { 'X-Token': tok }, body: JSON.stringify({ iv: 'x', ct: 'y' }) });
  for (const [tok, at] of [['wrong', id], [token, 'cd'.repeat(16)]]) {
    const r = await send(tok, at);
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { ok: true });
  }
  assert.equal((await (await box.results()).json()).results.length, 0, 'nothing kept');
  assert.equal((await send(token)).status, 200);
  assert.equal((await (await box.results()).json()).results.length, 1);
  assert.equal((await site(env, `/api/s/${id}/r`, { method: 'POST', headers: { 'X-Token': 'wrong' }, body: 'nope' })).status, 400);
});

test('results have their own, roomier limit, and the studio has none', async () => {
  const { env, asked } = boxEnv(1);
  const id = 'ef'.repeat(16);
  await site(env, `/api/s/${id}`);
  await site(env, `/api/s/${id}/r`, { method: 'POST', headers: { 'X-Token': 't' }, body: '{"iv":"a","ct":"b"}' });
  assert.deepEqual(asked, ['open', 'send']);
  await site(env, `/studio/api/s/${id}`);
  assert.deepEqual(asked, ['open', 'send'], 'Kyle’s side isn’t counted');
  const limits = fs.readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
  const of = (name) => Number(new RegExp(`"${name}".*?"limit": (\\d+)`).exec(limits)?.[1]);
  assert.ok(of('LESSON_LIMIT') > 0 && of('LESSON_LIMIT') <= 20, 'opening: a handful a minute');
  assert.ok(of('LESSON_SEND_LIMIT') >= 30, 'results: room for a practice session');
});

test('the radio’s lookups are held to a few a minute per address', async () => {
  const { env } = boxEnv(0);
  const real = globalThis.fetch;
  let fetched = 0;
  globalThis.fetch = async () => { fetched++; return new Response('', { status: 404 }); };
  try {
    let r = await site(env, '/api/radio/find?u=' + encodeURIComponent('https://radio.example/'));
    assert.equal(r.status, 429);
    r = await site(env, '/api/radio/now?u=' + encodeURIComponent('https://radio.example/stream'));
    assert.equal(r.status, 429);
    assert.equal(r.headers.get('Access-Control-Allow-Origin'), '*', 'Kyle’s dashboard still reads it');
    assert.equal(fetched, 0, 'nothing was fetched for them');
  } finally { globalThis.fetch = real; }
});

