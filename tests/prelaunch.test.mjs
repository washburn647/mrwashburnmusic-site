/* Before launch (PRELAUNCH): visitors get only the coming soon page; Kyle, signed in to the
   studio, gets everything; the sub view, Class, lesson pages and Song Burner stay as they were. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register } from 'node:module';

register('./cf-loader.mjs', import.meta.url);
const W = await import('../worker/index.js');

const TEAM = 'example.cloudflareaccess.com';
const pair = await crypto.subtle.generateKey(
  { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
  true, ['sign', 'verify']);
const jwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid: 'k1' };
const keys = async () => [jwk];
const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
async function jwt(body) {
  const h = enc({ alg: 'RS256', kid: 'k1' }), p = enc(body);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, new TextEncoder().encode(h + '.' + p));
  return h + '.' + p + '.' + Buffer.from(sig).toString('base64url');
}
const now = () => Math.floor(Date.now() / 1000);
const env = { PRELAUNCH: '1', ACCESS_TEAM: TEAM, ACCESS_AUD: 'studio-aud' };
const gate = (path, { cookie, html = true, method = 'GET' } = {}) => W.prelaunchGate(
  new Request('https://mrwashburnmusic.com' + path, { method, headers: {
    ...(html ? { Accept: 'text/html,*/*' } : {}), ...(cookie ? { Cookie: 'a=b; CF_Authorization=' + cookie } : {}) } }),
  env, undefined, keys);

const OPEN = ['/', '/index.html', '/favicon.svg', '/robots.txt', '/assets/fonts/fredoka-latin.woff2',
  '/sub/', '/api/sub/deck', '/class/', '/class/render.js', '/lesson/', '/lesson/lesson.js', '/api/s/abc',
  '/songburner/', '/songburner/gate/', '/api/songburner/me', '/studio/', '/studio/api/live/home',
  '/api/class/state', '/api/live/units.json', '/api/live/voice/kyle.json'];
const SHUT = ['/home/', '/videos/', '/videos/charlie/clips/a.mp4', '/museum/', '/musician-maker/', '/radio/',
  '/games/', '/games/copy-cat/', '/games/memory/', '/games/word-search/', '/games/guess/', '/games/cat-on-a-wire/', '/games/fish-finder/', '/games/trivia/', '/games/name-that-tune/', '/games/high-scores/', '/api/scores/copy-cat-easy',
  '/api/live/home.json', '/api/live/news.json', '/api/live/videos.json', '/api/live/game-options.json', '/games/options.json',
  '/api/live/tunes.json', '/games/name-that-tune/tunes.json', '/subway/', '/lessons/', '/help/', '/api/live/help.json', '/donate/', '/api/live/donate.json',
  '/oldtime/', '/api/live/oldtime.json', '/api/live/oldtime/0123456789abcdef.mp3',
  '/courses/', '/api/live/courses.json', '/hall-of-fame/', '/api/live/fame.json', '/music-tools/', '/notation/'];

test('before launch, the coming soon page and the code-locked pages stay open', async () => {
  for (const p of OPEN) assert.equal(await gate(p), null, p);
});

test('before launch, a visitor is sent to the coming soon page, and other files are not found', async () => {
  for (const p of SHUT) {
    const r = await gate(p);
    assert.equal(r.status, 302, p);
    assert.equal(r.headers.get('Location'), 'https://mrwashburnmusic.com/', p);
    assert.equal(r.headers.get('Cache-Control'), 'no-store');
    assert.equal((await gate(p, { html: false })).status, 404, p);
  }
});

test('Kyle, signed in to the studio, gets everything', async () => {
  const tok = await jwt({ aud: ['studio-aud'], iss: 'https://' + TEAM, exp: now() + 600, email: 'k@example.org' });
  for (const p of SHUT) assert.equal(await gate(p, { cookie: tok }), null, p);
});

test('a login for another application, an expired one or a forged one does not open it', async () => {
  const other = await jwt({ aud: ['songburner-aud'], iss: 'https://' + TEAM, exp: now() + 600 });
  const old = await jwt({ aud: ['studio-aud'], iss: 'https://' + TEAM, exp: now() - 10 });
  const good = await jwt({ aud: ['studio-aud'], iss: 'https://' + TEAM, exp: now() + 600 });
  const [h, , s] = good.split('.');
  const forged = h + '.' + enc({ aud: ['studio-aud'], iss: 'https://' + TEAM, exp: now() + 99999 }) + '.' + s;
  for (const c of [other, old, forged, 'junk']) assert.equal((await gate('/videos/', { cookie: c })).status, 302);
});

test('with PRELAUNCH empty, the worker lets every page through', async () => {
  const ASSETS = { fetch: async (req) => new Response('static ' + new URL(req.url).pathname) };
  const r = await W.default.fetch(new Request('https://mrwashburnmusic.com/videos/', { headers: { Accept: 'text/html' } }),
    { ...env, PRELAUNCH: '', ASSETS }, { waitUntil() {} });
  assert.equal(await r.text(), 'static /videos/');
  const shut = await W.default.fetch(new Request('https://mrwashburnmusic.com/videos/', { headers: { Accept: 'text/html' } }),
    { ...env, ASSETS }, { waitUntil() {} });
  assert.equal(shut.status, 302);
});

test('/api/me says only whether this is Kyle, signed in to the studio', async () => {
  const me = async (cookie) => W.default.fetch(new Request('https://mrwashburnmusic.com/api/me',
    { headers: cookie ? { Cookie: 'CF_Authorization=' + cookie } : {} }), { ...env, PRELAUNCH: '' }, { waitUntil() {} });
  const tok = await jwt({ aud: ['studio-aud'], iss: 'https://' + TEAM, exp: now() + 600, email: 'k@example.org' });
  const old = await jwt({ aud: ['studio-aud'], iss: 'https://' + TEAM, exp: now() - 10 });
  assert.deepEqual(await (await me()).json(), { kyle: false });
  assert.deepEqual(await (await me('junk')).json(), { kyle: false });
  assert.deepEqual(await (await me(old)).json(), { kyle: false });
  assert.equal(await W.kyleCookie(new Request('https://x/', { headers: { Cookie: 'CF_Authorization=' + tok } }), env, keys), true);
  assert.equal((await me()).headers.get('Cache-Control'), 'no-store');
});

test('at launch, wrangler’s local files are neither kept in the repo nor served', () => {
  const lines = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8').split('\n').map((x) => x.trim());
  assert.ok(lines('.gitignore').includes('.wrangler/'));
  for (const x of ['.wrangler', 'node_modules', '.git', 'worker', 'tests', 'tools']) assert.ok(lines('.assetsignore').includes(x), x);
});
