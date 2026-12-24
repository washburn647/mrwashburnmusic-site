/* A stand-in for the website while testing Song Burner in a browser: serves the repo's files
   as they are, and answers /api/songburner/ and /api/live/ the way worker/index.js does, with
   one library per signed-in email kept in memory. The sign-in check itself (songBurnerGate)
   is tested against the real Worker in worker.test.mjs.
   What Kyle publishes from the studio is the exception: the browser gets the fixed copies in
   tests/fixtures/ instead (see FIXED).
   startMock({ headers: true }) also sends each file with the headers _headers gives it, as the
   site does (its Content-Security-Policy among them). */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLIPS = /^\/(videos\/[\w-]+\/clips\/[\w-]+\.mp4|library\/audio\/[\w-]+\.mp3)$/;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.mp4': 'video/mp4' };

/* The files the nightly backup (tools/pull_live.py) overwrites with what Kyle has published, and
   the fixed copy in tests/fixtures/ that tests use in place of each, so a backup never changes a
   test. published.test.mjs checks the real ones, and that this list has them all. */
export const FIXED = {
  'assets/patterns/units.json': 'units.json',
  'courses/courses.json': 'courses.json',
  'donate/donate.json': 'donate.json',
  'games/name-that-tune/tunes.json': 'tunes.json',
  'games/options.json': 'options.json',
  'hall-of-fame/fame.json': 'fame.json',
  'help/help.json': 'help.json',
  'home/home.json': 'home.json',
  'home/news.json': 'news.json',
  'museum/museum.json': 'museum.json',
  'oldtime/oldtime.json': 'oldtime.json',
  'musician-maker/games.json': 'games.json',
  'musician-maker/grooves.json': 'grooves.json',
  'musician-maker/shop.json': 'shop.json',
  'radio/stations.json': 'stations.json',
  'videos/videos.json': 'videos.json',
};
const fixedPath = (file) => path.join(ROOT, 'tests', 'fixtures', FIXED[file]);
/* A test's own copy of one of them: fixed('help/help.json'). */
export const fixed = (file) => JSON.parse(fs.readFileSync(fixedPath(file), 'utf8'));

/* The headers _headers gives a path, the way Cloudflare reads it: every rule whose path
   matches (* for anything, :name for one part), in order; a header two rules set gets both
   values, and "! Name" takes away what the rules before gave. */
export function headersFor(pathname, text = fs.readFileSync(path.join(ROOT, '_headers'), 'utf8')) {
  const out = {};
  let on = false;
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd();
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      const re = line.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/:\w+/g, '[^/]+');
      on = new RegExp(`^${re}$`).test(pathname);
      continue;
    }
    if (!on) continue;
    const l = line.trim();
    if (l.startsWith('!')) { delete out[l.slice(1).trim().toLowerCase()]; continue; }
    const i = l.indexOf(':');
    const name = l.slice(0, i).trim().toLowerCase();
    const value = l.slice(i + 1).trim();
    out[name] = out[name] ? `${out[name]}, ${value}` : value;
  }
  return out;
}

export function startMock({ headers = false } = {}) {
  const rules = headers ? fs.readFileSync(path.join(ROOT, '_headers'), 'utf8') : null;
  const state = { libs: {}, who: 't@example.com', log: [], delay: 0, dashOn: false, busy: 0 };
  const server = http.createServer((q, s) => {
    const u = new URL(q.url, 'http://x');
    if (u.pathname.startsWith('/api/')) {
      state.busy++;                          // answers still to send (see settle in songburner.test.mjs)
      s.on('close', () => { state.busy--; });
      let body = '';
      q.on('data', (d) => { body += d; });
      q.on('end', () => setTimeout(() => {
        state.log.push({ t: Date.now(), m: q.method, p: u.pathname, n: body.length, probe: q.headers['x-sb-probe'] || '' });
        const L = state.libs[state.who] || (state.libs[state.who] = { version: 0, lib: null });
        const j = (o, c = 200) => { s.writeHead(c, { 'Content-Type': 'application/json' }); s.end(typeof o === 'string' ? o : JSON.stringify(o)); };
        if (u.pathname === '/api/live/songburner.json') return j({ error: 'not found' }, 404);
        if (u.pathname === '/api/version') return j({ v: 'test' });   // the deploy id (assets/update.js)
        if (u.pathname === '/api/count') { state.counts = [...(state.counts || []), body]; return j({ ok: true }); }   // assets/count.js
        // The museum asks before every visit; nothing published is the same as the repo's
        // museum.json, answered without the 404 the browser would log as an error.
        // The tiles' New and Updated marks (assets/fresh/): none, unless a test sets state.fresh.
        if (u.pathname === '/api/live/fresh.json') return j(state.fresh || { stamps: {} });
        if (u.pathname === '/api/live/museum.json') return j(fixed('museum/museum.json'));
        if (u.pathname === '/api/live/library.json') return j(fs.readFileSync(path.join(ROOT, 'library', 'library.json'), 'utf8'));
        if (u.pathname === '/api/live/courses.json') return j(fixed('courses/courses.json'));
        if (u.pathname === '/api/live/oldtime.json') return j(fixed('oldtime/oldtime.json'));
        // The radio's link finder (radioFind in worker/index.js): a made-up station site.
        if (u.pathname === '/api/radio/find') {
          const l = u.searchParams.get('u') || '';
          if (l.startsWith('https://station.test/')) return j({ url: 'https://stream.station.test/live.mp3', name: 'Station Test' });
          return j({ error: 'not found' }, 404);
        }
        if (!state.who) return j({ error: 'sign in' }, 401);
        if (u.pathname === '/api/songburner/me') return j({ email: state.who });
        if (u.pathname === '/api/songburner/dashboard') return j({ on: state.dashOn });
        if (u.pathname === '/api/songburner/library') {
          if (q.method === 'GET') return j('{"version":' + L.version + ',"at":1,"library":' + (L.lib || 'null') + '}');
          if (q.method === 'PUT') {
            if (Number(q.headers['if-match']) !== L.version) return j({ error: 'changed', version: L.version }, 409);
            L.lib = body; L.version++;
            return j({ version: L.version, at: Date.now() });
          }
          if (q.method === 'DELETE') { L.lib = null; L.version = 0; return j({ ok: true }); }
        }
        if (u.pathname === '/api/songburner/signout') return j({ ok: true });
        return j({ error: 'not found' }, 404);
      }, state.delay));
      return;
    }
    if (u.pathname.startsWith('/cdn-cgi/')) { s.writeHead(302, { Location: '/songburner/' }); s.end(); return; }
    let p = path.join(ROOT, decodeURIComponent(u.pathname));
    if (!p.startsWith(ROOT)) { s.writeHead(403); s.end(); return; }
    if (p.endsWith(path.sep)) p += 'index.html';
    const file = path.relative(ROOT, p).split(path.sep).join('/');
    if (Object.hasOwn(FIXED, file)) p = fixedPath(file);
    fs.readFile(p, (e, d) => {
      if (e) { s.writeHead(404); s.end('not found'); return; }
      const head = { ...(rules ? headersFor(u.pathname, rules) : {}), 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' };
      // A video player's clips come by byte range, as the Worker sends them (clipRange).
      if (CLIPS.test(u.pathname)) {
        head['Accept-Ranges'] = 'bytes';
        const r = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range || '');
        if (r && (r[1] || r[2])) {
          const start = r[1] ? +r[1] : Math.max(0, d.length - +r[2]);
          const end = r[1] && r[2] ? Math.min(+r[2], d.length - 1) : d.length - 1;
          if (start >= d.length) { s.writeHead(416, { ...head, 'Content-Range': `bytes */${d.length}` }); s.end(); return; }
          s.writeHead(206, { ...head, 'Content-Range': `bytes ${start}-${end}/${d.length}`, 'Content-Length': end - start + 1 });
          s.end(d.subarray(start, end + 1));
          return;
        }
      }
      s.writeHead(200, head);
      s.end(d);
    });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => {
    const base = 'http://127.0.0.1:' + server.address().port;
    resolve({
      base, state,
      cloudSongs(email) {
        const L = state.libs[email || state.who];
        if (!L || !L.lib) return null;
        return JSON.parse(L.lib).tabs.Songs.slice(1).map((r) => String(r[1])).sort();
      },
      reset() { state.libs = {}; state.who = 't@example.com'; state.log = []; state.delay = 0; state.dashOn = false; },
      close: () => new Promise((r) => server.close(r))
    });
  }));
}
