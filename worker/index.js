/* The site is static files. This Worker only answers /api/:
   - /api/class/ (and /studio/api/class/, for the studio's picture library): the Class app's
     files kept on the website (decks, pictures, plans, picture library, slide recordings, timings) in a private R2 bucket. Cloudflare Access guards /api/class (Kyle's login),
     and every request is checked here too, so a missing Access rule never opens it up.
   - /api/s/ and /studio/api/s/: a locked box for each private lesson student (see Box).
   - /studio/api/lessons/, /studio/api/cues/, /studio/api/notation/ and /studio/api/grooves/: the
     studio's lesson pages (students, pieces, practice library), video cue sheets, Notation
     Station's tunes and Groove Lab's grooves (with earlier versions of each), kept in the same
     private R2 bucket so every device Kyle signs in on sees them (see recordsApi).
   - /api/live/ and /studio/api/live/: what Kyle publishes from the studio straight to the
     site (grooves, game options, voice takes, units), read by the games and lessons (see Live).
   - /api/sub/: a substitute's view of the deck Kyle picks for them, opened with a code he
     sets (see subApi). /api/class/sub is where he sets it.
   - /api/songburner/: Song Burner's cloud copy, one private library per signed-in tester,
     behind its own Cloudflare Access application (see songBurnerApi and Vault).
   - /studio/api/songburner/: the studio's view of the Song Burner testers (see songBurnerStudio).
   - /songburner/ and /songburner/backup/: the app's pages, served only to a signed-in tester;
     everyone else gets the sign-in page (see songBurnerGate).
   - /api/videos/progress: which songs each grade has reached this year on the Class app's
     planner, for Song Videos' locks: song names, and each planned song's icon from its category
     deck (see videosProgress). /api/videos/icon/<hash>: one of those icons, and no other picture.
   - /videos/<player>/clips/: a video player's clips, by byte range (see clipRange).
   - /library/audio/: the Music Library's recordings, the same way.
   - /api/bulletin/signup and /studio/api/bulletin/: the email bulletin, kept at Buttondown
     (see bulletinSignup and bulletinStudio).
   - /api/feedback and /studio/api/feedback/: what visitors say about a page, and Kyle's inbox of
     it (see feedbackPost and feedbackStudio).
   - /api/scores/ and /studio/api/scores/: the games' leaderboards (three initials and an icon per
     score), and Kyle's view of them to remove a score (see scoresApi).
   - /api/count and /studio/api/stats/: the site's own counts (page visits, videos and games
     played to the end, per day), and Kyle's view of them (see countPost and Live's st* methods).
   - /api/version: which deploy is live, for /assets/update.js's refresh pop-up.
   - /api/me: whether the visitor is Kyle, signed in to the studio (kyleCookie), and nothing else.
   - Before launch (PRELAUNCH in wrangler.jsonc), every other page is for Kyle only: see
     prelaunchGate.

   wrangler.jsonc sets ACCESS_TEAM (the Zero Trust team domain) and ACCESS_AUD
   (the Access application's Audience tag). */

import { DurableObject } from 'cloudflare:workers';
import { EmailMessage } from 'cloudflare:email';
import { cleanVideos } from '../videos/links.js';
import { reached, yearOf, songIcons } from '../videos/reached.js';
import { normName } from '../class/plans.js';
import { cleanHome, cleanNews, LIVE_PIC } from '../home/clean.js';
import { cleanMuseum, museumPics } from '../museum/clean.js';
import { cleanHelp, helpPics } from '../help/clean.js';
import { cleanFame, famePics, sealed, keepSealed } from '../hall-of-fame/clean.js';
import { cleanLibrary, uploadOf } from '../library/clean.js';
import { cleanOldTime, uploadsOf as oldTimeUploads } from '../oldtime/clean.js';
import { cleanCourses, coursePics } from '../courses/clean.js';
import { BOARDS, TOP, cleanScore, isKyles, kyleMark, placeOf, today } from '../games/scores.js';
import { clean as cleanGameOptions, boardsOff } from '../games/options.js';
import { clean as cleanTunes } from '../games/name-that-tune/tunes.js';
import { clean as cleanDonate } from '../donate/ledger.js';
import { cleanStamps, applyStamps, arrivals, KEY as FRESH_KEY, KINDS as FRESH_KINDS } from '../assets/fresh/stamps.js';
import { nowSource, splitTitle, cleanNow } from '../radio/now.js';

const KINDS = new Set(['decks', 'plans', 'library']);
const ID = /^[\w.-]{1,80}$/;
const HASH = /^[0-9a-f]{16,128}$/;
const TIMINGS = /^[\w-]{1,80}$/;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (env.PRELAUNCH) {
      const shut = await prelaunchGate(request, env, url);
      if (shut) return shut;
    }
    const records = /^\/studio\/api\/(lessons|cues|notation|grooves)\/(.*)$/.exec(url.pathname);
    if (records) {
      if (!env.ACCESS_TEAM || !env.ACCESS_AUD || !env.CLASS_FILES) return reply({ error: 'not set up' }, 503);
      if (!(await signedIn(request, env))) return reply({ error: 'sign in' }, 401);
      try {
        return await recordsApi(request, env.CLASS_FILES, RECORDS[records[1]], records[2].split('/'));
      } catch (err) {
        return reply({ error: String(err && err.message || err) }, 500);
      }
    }
    // Which deploy is live (it changes with every deploy): /assets/update.js asks pages to refresh.
    if (url.pathname === '/api/version') return reply({ v: env.CF_VERSION_METADATA?.id || '' });
    // Whether this is Kyle, signed in to the studio: the homepage shows him the way there.
    if (url.pathname === '/api/me') return reply({ kyle: await kyleCookie(request, env) });
    const box = /^\/(studio\/)?api\/s\/([^/]+)(\/r)?$/.exec(url.pathname);
    if (box) return boxApi(request, env, box);
    const live = /^\/(studio\/)?api\/live\/(.+)$/.exec(url.pathname);
    if (live) return liveApi(request, env, !!live[1], live[2]);
    if (url.pathname === '/songburner/account/' || url.pathname === '/songburner/account/index.html') {
      return songBurnerSignIn(request, env);
    }
    if (SB_GATED.test(url.pathname)) {
      try {
        return await songBurnerGate(request, env);
      } catch (err) {
        return reply({ error: 'server error' }, 500);
      }
    }
    if (url.pathname.startsWith('/studio/api/songburner/')) {
      if (!env.ACCESS_TEAM || !env.ACCESS_AUD || !env.VAULTS) return reply({ error: 'not set up' }, 503);
      if (!(await signedIn(request, env))) return reply({ error: 'sign in' }, 401);
      try {
        return await songBurnerStudio(request, env, url.pathname.slice('/studio/api/songburner/'.length));
      } catch (err) {
        return reply({ error: 'server error' }, 500);
      }
    }
    if (url.pathname.startsWith('/api/songburner/')) {
      try {
        return await songBurnerApi(request, env, url.pathname.slice('/api/songburner/'.length), ctx);
      } catch (err) {
        return reply({ error: 'server error' }, 500);
      }
    }
    const icon = /^\/api\/videos\/icon\/([0-9a-f]{16,128})$/.exec(url.pathname);
    if (icon && request.method === 'GET') return videoIcon(env, icon[1]).catch(() => reply({ error: 'unavailable' }, 502));
    if (url.pathname === '/api/videos/progress' && request.method === 'GET') {
      const body = await videosProgress(env).catch(() => null);
      if (!body) return reply({ error: 'unavailable' }, 502);
      const res = reply(body);
      res.headers.set('Cache-Control', 'public, max-age=600');
      return res;
    }
    if (url.pathname === '/api/radio/find' && request.method === 'GET') {
      // Each find can fetch about 15 pages for whoever asks: a few a minute per address.
      if (env.RADIO_FIND_LIMIT && !(await env.RADIO_FIND_LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') || '' })).success) {
        return reply({ error: 'busy' }, 429);
      }
      const found = await radioFind(url.searchParams.get('u') || '').catch(() => null);
      return found ? reply(found) : reply({ error: 'not found' }, 404);
    }
    if (url.pathname === '/api/radio/now' && request.method === 'GET') return radioNowApi(url, ctx, request, env);
    if (url.pathname === '/api/radio/search' && request.method === 'GET') {
      const list = await radioSearch(url.searchParams.get('q') || '').catch(() => null);
      if (!list) return reply({ error: 'unavailable' }, 502);
      const res = reply({ stations: list });
      res.headers.set('Cache-Control', 'public, max-age=3600');
      return res;
    }
    if (url.pathname === '/api/bulletin/signup') {
      try {
        return await bulletinSignup(request, env);
      } catch (err) {
        return reply({ error: 'server error' }, 500);
      }
    }
    if (url.pathname.startsWith('/studio/api/bulletin/')) {
      if (!env.ACCESS_TEAM || !env.ACCESS_AUD) return reply({ error: 'not set up' }, 503);
      const who = await accessToken(request, env, env.ACCESS_AUD);
      if (!who) return reply({ error: 'sign in' }, 401);
      try {
        return await bulletinStudio(request, env, url.pathname.slice('/studio/api/bulletin/'.length), who.email);
      } catch (err) {
        return reply({ error: 'server error' }, 500);
      }
    }
    if (url.pathname === '/api/feedback') {
      try {
        return await feedbackPost(request, env);
      } catch (err) {
        return reply({ error: 'server error' }, 500);
      }
    }
    if (url.pathname.startsWith('/studio/api/feedback/')) {
      if (!env.ACCESS_TEAM || !env.ACCESS_AUD) return reply({ error: 'not set up' }, 503);
      if (!(await signedIn(request, env))) return reply({ error: 'sign in' }, 401);
      try {
        return await feedbackStudio(request, env, url.pathname.slice('/studio/api/feedback/'.length));
      } catch (err) {
        return reply({ error: 'server error' }, 500);
      }
    }
    if (url.pathname === '/api/count') {
      try {
        return await countPost(request, env, accessKeys, ctx);
      } catch (err) {
        return reply({ error: 'server error' }, 500);
      }
    }
    if (url.pathname === '/studio/api/stats/all') {
      if (!env.ACCESS_TEAM || !env.ACCESS_AUD || !env.LIVE) return reply({ error: 'not set up' }, 503);
      if (!(await signedIn(request, env))) return reply({ error: 'sign in' }, 401);
      if (request.method !== 'GET') return reply({ error: 'method not allowed' }, 405);
      return reply(await env.LIVE.get(env.LIVE.idFromName('stats')).stAll());
    }
    const scores = /^\/(studio\/)?api\/scores\/(.*)$/.exec(url.pathname);
    if (scores) {
      if (!env.LIVE) return reply({ error: 'not set up' }, 503);
      if (scores[1]) {
        if (!env.ACCESS_TEAM || !env.ACCESS_AUD) return reply({ error: 'not set up' }, 503);
        if (!(await signedIn(request, env))) return reply({ error: 'sign in' }, 401);
      }
      try {
        return await scoresApi(request, env, !!scores[1], scores[2]);
      } catch (err) {
        return reply({ error: 'server error' }, 500);
      }
    }
    if (url.pathname.startsWith('/api/sub/')) {
      if (!env.CLASS_FILES) return reply({ error: 'not set up' }, 503);
      try {
        return await subApi(request, env, url.pathname.slice('/api/sub/'.length).split('/'));
      } catch (err) {
        return reply({ error: 'server error' }, 500);
      }
    }
    if (CLIPS.test(url.pathname)) return clipRange(request, await env.ASSETS.fetch(request));
    // The studio's picture library page reaches the same files under /studio/ (same Access login).
    const classPath = /^\/(studio\/)?api\/class\/(.*)$/.exec(url.pathname);
    if (!classPath) return env.ASSETS.fetch(request);
    if (!env.ACCESS_TEAM || !env.ACCESS_AUD || !env.CLASS_FILES) return reply({ error: 'not set up' }, 503);
    if (!(await signedIn(request, env))) return reply({ error: 'sign in' }, 401);
    try {
      return await classApi(request, env, classPath[2].split('/'));
    } catch (err) {
      return reply({ error: String(err && err.message || err) }, 500);
    }
  }
};

async function classApi(request, env, [what, id, extra]) {
  const bucket = env.CLASS_FILES;
  const method = request.method;
  if (extra !== undefined) return reply({ error: 'not found' }, 404);

  // Access sends you here after its login page; go back to the app.
  if (what === 'login' && !id) return Response.redirect(new URL('/class/', request.url).href, 302);

  if (what === 'sub' && !id) return subSetup(request, bucket);
  if (what === 'grab' && !id && method === 'POST') return grabPicture(request, bucket);

  if (what === 'state' && !id && method === 'GET') {
    const out = { decks: {}, plans: {}, library: {}, media: [], timings: [] };
    for (const kind of KINDS) {
      for (const o of await listAll(bucket, kind + '/')) {
        const m = o.customMetadata || {};
        out[kind][o.key.slice(kind.length + 1)] = { u: Number(m.u) || 0, gone: m.gone === '1', name: m.n || '' };
      }
    }
    out.media = (await listAll(bucket, 'media/', false)).map((o) => o.key.slice(6));
    out.timings = (await listAll(bucket, 'timings/', false)).map((o) => o.key.slice(8));
    return reply(out);
  }

  if (KINDS.has(what) && id && ID.test(id)) {
    const key = what + '/' + id;
    if (method === 'GET') {
      const o = await bucket.get(key);
      if (!o || (o.customMetadata || {}).gone === '1') return reply({ error: 'not found' }, 404);
      return new Response(o.body, { headers: headers({ 'Content-Type': 'application/json' }) });
    }
    if (method === 'PUT' || method === 'DELETE') {
      // base: the version the device last had. Someone else saved since: 409, and the device sorts it out.
      const params = new URL(request.url).searchParams;
      const u = Number(params.get('u'));
      if (!u) return reply({ error: 'u needed' }, 400);
      const now = await bucket.head(key);
      const have = now ? Number((now.customMetadata || {}).u) || 0 : 0;
      if (have && String(have) !== params.get('base')) return reply({ u: have }, 409);
      if (method === 'DELETE') {
        await bucket.put(key, '', { customMetadata: { u: String(u), gone: '1' } });
      } else {
        const body = await request.text();
        const name = String(JSON.parse(body).name || '').slice(0, 200);
        await bucket.put(key, body, { httpMetadata: { contentType: 'application/json' }, customMetadata: { u: String(u), n: name } });
      }
      return reply({ u });
    }
  }

  if (what === 'media' && id && HASH.test(id)) {
    const key = 'media/' + id;
    if (method === 'GET') {
      const o = await bucket.get(key);
      if (!o) return reply({ error: 'not found' }, 404);
      const m = o.customMetadata || {};
      return new Response(o.body, { headers: headers({
        'Content-Type': (o.httpMetadata && o.httpMetadata.contentType) || 'application/octet-stream',
        'X-Rights': m.rights || 'classroom', 'X-Name': m.name || '' }) });
    }
    if (method === 'PUT') {
      // Pictures are named by a hash of their bytes, so one already there is the same picture.
      if (await bucket.head(key)) return reply({ ok: true });
      await bucket.put(key, await request.arrayBuffer(), {
        httpMetadata: { contentType: request.headers.get('Content-Type') || 'application/octet-stream' },
        customMetadata: { rights: (request.headers.get('X-Rights') || 'classroom').slice(0, 40),
                          name: (request.headers.get('X-Name') || '').slice(0, 200) } });
      return reply({ ok: true });
    }
  }

  // Timings come in batches, one file per upload, never changed after.
  if (what === 'timings' && id && TIMINGS.test(id)) {
    const key = 'timings/' + id;
    if (method === 'GET') {
      const o = await bucket.get(key);
      return o ? new Response(o.body, { headers: headers({ 'Content-Type': 'application/json' }) }) : reply({ error: 'not found' }, 404);
    }
    if (method === 'PUT') {
      const body = await request.text();
      if (!Array.isArray(JSON.parse(body))) return reply({ error: 'list needed' }, 400);
      await bucket.put(key, body, { httpMetadata: { contentType: 'application/json' } });
      return reply({ ok: true });
    }
  }

  return reply({ error: 'not found' }, 404);
}

/* A picture from the web for the picture library, by its address (POST { url, name }):
   fetched here, since the browser can't, and kept with the other pictures.
   Returns { hash, type }. A Google Images result link gives its picture's own address. */
const GRAB_MAX = 10 * 1024 * 1024;
const GRAB_TYPES = /^image\/(png|jpeg|gif|webp|avif|bmp)$/;

async function grabPicture(request, bucket) {
  let body = {};
  try { body = await request.json(); } catch (e) { /* none */ }
  let url;
  try { url = new URL(String(body.url || '').trim()); } catch (e) { return reply({ error: 'That isn\'t a web address.' }, 400); }
  const inner = url.searchParams.get('imgurl') || url.searchParams.get('mediaurl');
  if (inner) { try { url = new URL(inner); } catch (e) { /* keep the outer one */ } }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return reply({ error: 'That isn\'t a web address.' }, 400);
  let res;
  try {
    res = await fetch(url.href, { redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 (compatible; picture library)', Accept: 'image/*' } });
  } catch (e) {
    return reply({ error: 'That address didn\'t answer.' }, 502);
  }
  const type = (res.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  if (!res.ok || !GRAB_TYPES.test(type)) return reply({ error: 'That address isn\'t a picture.' }, 422);
  const bytes = await res.arrayBuffer();
  if (bytes.byteLength > GRAB_MAX) return reply({ error: 'That picture is too big.' }, 413);
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const hash = Array.from(d.slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
  const key = 'media/' + hash;
  if (!(await bucket.head(key))) {
    await bucket.put(key, bytes, { httpMetadata: { contentType: type },
      customMetadata: { rights: 'classroom', name: String(body.name || '').slice(0, 200) } });
  }
  return reply({ hash, type });
}

/* Sub view. Kyle picks a deck for a substitute and a code to open it (sub/config.json:
   { code, deck, decks: [ids of the decks it links into], key }). The sub page sends the code
   to open, and gets those decks plus `key`, a random string that fetches their pictures.
   A new code makes a new key. Wrong codes are rate limited (SUB_LIMIT, per address).
   PUT  /api/class/sub   { code, deck, decks } sets it (no code: keeps it); { code: '' } turns it off (Kyle only)
   GET  /api/class/sub   what is set (Kyle only)
   POST /api/sub/open    { code } -> { start, decks: [{ id, name, deck }], tracks: [{ id, name, layers }], key }
   GET  /api/sub/media/<hash>   with X-Sub-Key: a picture of those decks, or a layer of a recording
                                their Recording widgets play (slide audio, class/tracks.js) */
const SUB = 'sub/config.json', SUB_ALLOW = 'sub/media.json';
const normCode = (c) => String(c || '').toLowerCase().replace(/[^a-z0-9]/g, '');

async function readJson(bucket, key) {
  const o = await bucket.get(key);
  if (!o) return null;
  try { return JSON.parse(await o.text()); } catch (e) { return null; }
}

async function subSetup(request, bucket) {
  if (request.method === 'GET') {
    const c = await readJson(bucket, SUB);
    return reply(c && c.code ? { code: c.code, deck: c.deck, decks: c.decks } : { code: '' });
  }
  if (request.method !== 'PUT') return reply({ error: 'method not allowed' }, 405);
  const body = await request.json();
  const old = await readJson(bucket, SUB);
  // No code in the body: keep the one set (the app sends the decks again when links change).
  const code = String(body.code === undefined ? (old && old.code) || '' : body.code || '').trim().slice(0, 40);
  if (!code) {
    await bucket.delete([SUB, SUB_ALLOW]);
    return reply({ code: '' });
  }
  if (normCode(code).length < 6) return reply({ error: 'The code needs at least 6 letters or numbers.' }, 400);
  const deck = String(body.deck || '');
  const decks = [deck, ...(Array.isArray(body.decks) ? body.decks : [])].map(String).filter((d) => ID.test(d));
  if (!ID.test(deck)) return reply({ error: 'deck needed' }, 400);
  const key = old && old.key && normCode(old.code) === normCode(code) ? old.key : randomKey();
  const config = { code, deck, decks: [...new Set(decks)].slice(0, 60), key };
  await bucket.put(SUB, JSON.stringify(config), { httpMetadata: { contentType: 'application/json' } });
  if (!old || old.key !== key) await bucket.delete(SUB_ALLOW);   // the old key stops working
  return reply({ code, deck, decks: config.decks });
}

function randomKey() {
  return Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Pictures a deck uses (the same as mediaOf in class/store.js). */
function deckMedia(deck, out) {
  const take = (f) => { if (f && f.type === 'image' && f.media) out.add(f.media); };
  for (const s of (deck && deck.slides) || []) {
    take(s.bg);
    for (const el of s.els || []) {
      if (el.media) out.add(el.media);
      if (el.pics) for (const p of el.pics) if (p && p.media) out.add(p.media);
      take(el.fill);
    }
  }
  if (deck && deck.subSongs && typeof deck.subSongs.lock === 'string') out.add(deck.subSongs.lock);
  if (deck && deck.subSongs && deck.subSongs.looks) for (const l of Object.values(deck.subSongs.looks)) take(l && l.bg);
}

/** Recordings a deck's Recording widgets play (slide audio). */
function deckTracks(deck, out) {
  for (const s of (deck && deck.slides) || []) {
    for (const el of s.els || []) {
      if (el.t === 'wg' && el.kind === 'player' && typeof el.track === 'string' && el.track.startsWith('audio-') && ID.test(el.track)) out.add(el.track);
    }
  }
}

function sameText(a, b) {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i] || 0) ^ (y[i] || 0);
  return d === 0;
}

async function subApi(request, env, [what, id, extra]) {
  const bucket = env.CLASS_FILES;
  if (what === 'open' && !id && request.method === 'POST') {
    const ip = request.headers.get('CF-Connecting-IP') || 'here';
    if (env.SUB_LIMIT && !(await env.SUB_LIMIT.limit({ key: ip })).success) {
      return reply({ error: 'Too many tries. Wait a minute and try again.' }, 429);
    }
    let code = '';
    try { code = (await request.json()).code; } catch (e) { /* no body */ }
    const c = await readJson(bucket, SUB);
    if (!c || !c.code || !normCode(code) || !sameText(normCode(code), normCode(c.code))) {
      return reply({ error: 'That code doesn\'t open anything.' }, 403);
    }
    const decks = [], media = new Set(), trackIds = new Set();
    for (const deckId of c.decks || [c.deck]) {
      const o = await bucket.get('decks/' + deckId);
      if (!o || (o.customMetadata || {}).gone === '1') continue;
      const rec = JSON.parse(await o.text());
      deckMedia(rec.deck, media);
      deckTracks(rec.deck, trackIds);
      decks.push({ id: rec.id, name: rec.name, deck: rec.deck });
    }
    if (!decks.some((d) => d.id === c.deck)) return reply({ error: 'That code doesn\'t open anything.' }, 403);
    // Only what playing them needs: names and layers, never anything else in the library.
    const tracks = [];
    for (const id of trackIds) {
      const o = await bucket.get('library/' + id);
      if (!o || (o.customMetadata || {}).gone === '1') continue;
      let t = null;
      try { t = JSON.parse(await o.text()); } catch (e) { continue; }
      if (!t || t.kind !== 'audio' || !Array.isArray(t.layers)) continue;
      const layers = t.layers.filter((l) => l && typeof l.media === 'string' && HASH.test(l.media))
        .map((l) => ({ id: l.id, name: l.name, kind: l.kind, media: l.media, nudge: l.nudge || 0, vol: l.vol ?? 1 }));
      for (const l of layers) media.add(l.media);
      tracks.push({ id: t.id, name: t.name, layers });
    }
    const allow = [...media].sort();
    const had = await readJson(bucket, SUB_ALLOW);
    if (!had || had.key !== c.key || JSON.stringify(had.media) !== JSON.stringify(allow)) {
      await bucket.put(SUB_ALLOW, JSON.stringify({ key: c.key, media: allow }), { httpMetadata: { contentType: 'application/json' } });
    }
    return reply({ start: c.deck, decks, tracks, key: c.key });
  }
  if (what === 'media' && id && HASH.test(id) && extra === undefined && request.method === 'GET') {
    const key = request.headers.get('X-Sub-Key') || '';
    const allow = await readJson(bucket, SUB_ALLOW);
    if (!key || !allow || !sameText(key, allow.key) || !allow.media.includes(id)) return reply({ error: 'not found' }, 404);
    const o = await bucket.get('media/' + id);
    if (!o) return reply({ error: 'not found' }, 404);
    return new Response(o.body, { headers: headers({
      'Content-Type': (o.httpMetadata && o.httpMetadata.contentType) || 'application/octet-stream' }) });
  }
  return reply({ error: 'not found' }, 404);
}

/* The studio's records that sync between Kyle's devices (studio/sync.js), one JSON file per
   record under <base><kind>/<id>: lesson pages under lessons/, cue sheets under studio/cues/,
   Notation Station's tunes under notation/tunes/ (and what not to suggest, notation/passed/), Groove Lab's grooves under studio/grooves/.
   GET    state                      { <kind>: { id: { u, gone } }, ... }
   GET    <kind>/<id>                one record
   PUT    <kind>/<id>?u=&base=       save it; base is the version the device last saw (409 if it changed)
   DELETE <kind>/<id>?u=&base=       remove it everywhere (kept as a marker so other devices remove it too)

   With past, earlier versions are kept too, under <base>past/<kind>/<id>/<u>, the last PAST_MOST:
   the record as it was left whenever it's changed after a rest of PAST_REST or more, one every
   PAST_EVERY of steady work, and one written over by changes from another device (keep=1).
   Removing the record removes them.
   GET    <kind>/<id>/past           { past: [u, ...] }, newest first
   GET    <kind>/<id>/<u>            one of them
   PUT    <kind>/<id>/<u>            keep this one (what a device had when newer changes won) */
export const RECORDS = {
  lessons: { base: 'lessons/', kinds: ['students', 'pieces', 'library'] },
  cues: { base: 'studio/', kinds: ['cues'] },
  notation: { base: 'notation/', kinds: ['tunes', 'passed'], past: true },
  grooves: { base: 'studio/', kinds: ['grooves'], past: true },
};
const MAX_RECORD = 8 * 1024 * 1024;
const PAST_REST = 10 * 60 * 1000;
const PAST_EVERY = 30 * 60 * 1000;
const PAST_MOST = 40;

export async function recordsApi(request, bucket, { base, kinds, past }, [what, id, version, extra]) {
  const method = request.method;
  if (extra !== undefined || (version !== undefined && !past)) return reply({ error: 'not found' }, 404);
  if (what === 'state' && !id && method === 'GET') {
    const out = {};
    for (const kind of kinds) {
      out[kind] = {};
      const prefix = `${base}${kind}/`;
      for (const o of await listAll(bucket, prefix)) {
        const m = o.customMetadata || {};
        out[kind][o.key.slice(prefix.length)] = { u: Number(m.u) || 0, gone: m.gone === '1' };
      }
    }
    return reply(out);
  }
  if (!kinds.includes(what) || !id || !ID.test(id)) return reply({ error: 'not found' }, 404);
  const key = `${base}${what}/${id}`;
  const earlier = `${base}past/${what}/${id}/`;
  if (version !== undefined) return pastApi(request, bucket, earlier, id, version);
  if (method === 'GET') {
    const o = await bucket.get(key);
    if (!o || (o.customMetadata || {}).gone === '1') return reply({ error: 'not found' }, 404);
    return new Response(o.body, { headers: headers({ 'Content-Type': 'application/json' }) });
  }
  if (method !== 'PUT' && method !== 'DELETE') return reply({ error: 'method not allowed' }, 405);
  const params = new URL(request.url).searchParams;
  const u = Number(params.get('u'));
  if (!u) return reply({ error: 'u needed' }, 400);
  const was = (await bucket.head(key))?.customMetadata || {};
  const have = Number(was.u) || 0;
  if (have && String(have) !== params.get('base')) return reply({ u: have }, 409);
  if (method === 'DELETE') {
    await bucket.put(key, '', { customMetadata: { u: String(u), gone: '1' } });
    const keys = past ? (await listAll(bucket, earlier)).map((o) => o.key) : [];
    if (keys.length) await bucket.delete(keys);
    return reply({ u });
  }
  const body = await request.text();
  if (body.length > MAX_RECORD) return reply({ error: 'too big' }, 413);
  const rec = JSON.parse(body);
  if (!rec || rec.id !== id) return reply({ error: 'wrong id' }, 400);
  const meta = { u: String(u) };
  if (past) {
    let since = Number(was.since) || u;       // when the last earlier version was kept, or it was new
    if (have && was.gone !== '1' && (params.get('keep') || u - have >= PAST_REST || u - since >= PAST_EVERY)) {
      const o = await bucket.get(key);
      if (o) await keepPast(bucket, earlier, have, await new Response(o.body).text());
      since = u;
    }
    meta.since = String(since);
  }
  await bucket.put(key, body, { httpMetadata: { contentType: 'application/json' }, customMetadata: meta });
  return reply({ u });
}

/* A record's earlier versions (dir), each named by its u. */
async function pastApi(request, bucket, dir, id, version) {
  if (version === 'past' && request.method === 'GET') {
    const past = (await listAll(bucket, dir)).map((o) => Number(o.key.slice(dir.length)));
    return reply({ past: past.sort((a, b) => b - a) });
  }
  if (!/^\d{1,16}$/.test(version)) return reply({ error: 'not found' }, 404);
  if (request.method === 'GET') {
    const o = await bucket.get(dir + version);
    if (!o) return reply({ error: 'not found' }, 404);
    return new Response(o.body, { headers: headers({ 'Content-Type': 'application/json' }) });
  }
  if (request.method !== 'PUT') return reply({ error: 'method not allowed' }, 405);
  const body = await request.text();
  if (body.length > MAX_RECORD) return reply({ error: 'too big' }, 413);
  const rec = JSON.parse(body);
  if (!rec || rec.id !== id || String(rec.u) !== version) return reply({ error: 'wrong id' }, 400);
  await keepPast(bucket, dir, version, body);
  return reply({ u: rec.u });
}

async function keepPast(bucket, dir, u, body) {
  await bucket.put(dir + u, body, { httpMetadata: { contentType: 'application/json' } });
  const keys = (await listAll(bucket, dir)).map((o) => o.key).sort((a, b) => Number(b.slice(dir.length)) - Number(a.slice(dir.length)));
  if (keys.length > PAST_MOST) await bucket.delete(keys.slice(PAST_MOST));
}

async function listAll(bucket, prefix, meta = true) {
  const out = [];
  let cursor;
  do {
    const page = await bucket.list({ prefix, cursor, limit: 1000, include: meta ? ['customMetadata'] : [] });
    out.push(...page.objects);
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return out;
}

/* A player's video clips, by byte range. Safari (iPads) only plays a video from a server that
   answers a Range request with just those bytes, and the static files are always sent whole,
   so wrangler.jsonc sends these through here. One range (bytes=a-b, a-, -n); anything else
   gets the whole file. The part is streamed, not held in memory. */
// A video player's clips, the site tour's parts, and the Music Library's recordings (long: seeking needs ranges too).
const CLIPS = /^\/(videos\/[\w-]+\/clips\/[\w-]+\.mp4|tour\/clips\/[\w-]+\.mp4|library\/audio\/[\w-]+\.mp3)$/;
export async function clipRange(request, res) {
  const head = new Headers(res.headers);
  head.set('Accept-Ranges', 'bytes');
  const m = /^bytes=(\d*)-(\d*)$/.exec((request.headers.get('Range') || '').trim());
  if (res.status !== 200 || !m || (!m[1] && !m[2]) || (m[1] && m[2] && Number(m[2]) < Number(m[1]))) {
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: head });
  }
  let body = res.body;
  let size = Number(res.headers.get('Content-Length'));
  if (!res.headers.has('Content-Length') || !(size >= 0)) { // not said: count it
    const buf = await res.arrayBuffer();
    size = buf.byteLength;
    body = new Response(buf).body;
  }
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (start >= size) {
    body?.cancel().catch(() => {});
    head.delete('Content-Length');
    head.set('Content-Range', `bytes */${size}`);
    return new Response(null, { status: 416, headers: head });
  }
  const length = end - start + 1;
  head.set('Content-Range', `bytes ${start}-${end}/${size}`);
  head.set('Content-Length', String(length));
  if (request.method === 'HEAD' || !body) return new Response(null, { status: 206, headers: head });
  return new Response(slice(body, start, length), { status: 206, headers: head });
}

/* length bytes of a stream, from start. */
function slice(body, start, length) {
  const reader = body.getReader();
  let skip = start;
  let left = length;
  const part = new ReadableStream({
    async pull(out) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) return out.close();
        let c = value;
        if (skip >= c.byteLength) { skip -= c.byteLength; continue; }
        if (skip) { c = c.subarray(skip); skip = 0; }
        if (c.byteLength >= left) {
          out.enqueue(c.subarray(0, left));
          out.close();
          reader.cancel().catch(() => {});
          return;
        }
        left -= c.byteLength;
        out.enqueue(c);
        return;
      }
    },
    cancel(why) { return reader.cancel(why); },
  });
  // Cloudflare sends a stream's Content-Length only through a FixedLengthStream.
  if (typeof FixedLengthStream !== 'function') return part;
  const fixed = new FixedLengthStream(length);
  part.pipeTo(fixed.writable).catch(() => {});
  return fixed.readable;
}

function headers(extra) {
  return { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex, nofollow', ...extra };
}

function reply(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: headers({ 'Content-Type': 'application/json' }) });
}

// ---- Song Videos' locks --------------------------------------------------------

/* This school year's plan (plans/<year> in the Class app's bucket, as sync.js keeps it), cut down
   to the song names each grade has reached by today in New York (reached.js), with every catalog
   song's icon (the 1-inch picture on its slide in the category deck; Kyle OK'd these for the
   public site). Nothing else of the plan or the decks leaves the bucket. */
export async function videosProgress(env, now = Date.now()) {
  const iso = today(now);
  const year = yearOf(iso);
  const rec = await currentPlan(env, year);
  if (!rec) return { year };
  const out = reached(rec, iso);
  const icons = await videoIcons(env, rec).catch(() => ({}));
  if (Object.keys(icons).length) out.icons = icons;
  return out;
}

async function currentPlan(env, year) {
  if (!env.CLASS_FILES) return null;
  const o = await env.CLASS_FILES.get('plans/' + year);
  if (!o || (o.customMetadata || {}).gone === '1') return null;
  try { return JSON.parse(await o.text()); } catch { return null; }
}

/* song key -> icon hash. Reading the category decks is slow, so the answer is kept in the
   bucket (site/video-icons.json) with the versions it was made from, and made again only when
   the plan or a category deck changes. */
const ICONS_KEY = 'site/video-icons.json';
async function videoIcons(env, rec) {
  const bucket = env.CLASS_FILES;
  const want = new Set((rec.categories || []).map((c) => normName(c)));
  const decks = (await listAll(bucket, 'decks/')).filter((o) => {
    const m = o.customMetadata || {};
    return m.gone !== '1' && want.has(normName(m.n));
  });
  const sig = ['v2', rec.year, rec.updated || 0, ...decks.map((o) => o.key + ':' + ((o.customMetadata || {}).u || 0)).sort()].join('|');
  const kept = await bucket.get(ICONS_KEY);
  if (kept) {
    try { const k = JSON.parse(await kept.text()); if (k.sig === sig) return k.icons || {}; } catch { /* make it again */ }
  }
  const loaded = [];
  for (const o of decks) {
    const d = await bucket.get(o.key);
    if (!d) continue;
    try { loaded.push({ name: (o.customMetadata || {}).n, deck: JSON.parse(await d.text()) }); } catch { /* skip it */ }
  }
  const icons = songIcons(rec, loaded);
  await bucket.put(ICONS_KEY, JSON.stringify({ sig, icons }), { httpMetadata: { contentType: 'application/json' } });
  return icons;
}

/* An icon, only when it is one of this year's song icons: every other picture in the bucket
   stays private. Named by a hash of its bytes, so it never changes. */
async function videoIcon(env, hash) {
  // The icons the last /api/videos/progress found (the page always asks that first).
  let icons = {};
  const kept = env.CLASS_FILES && await env.CLASS_FILES.get(ICONS_KEY);
  if (kept) { try { icons = JSON.parse(await kept.text()).icons || {}; } catch { /* none */ } }
  if (!Object.values(icons).includes(hash)) return reply({ error: 'not found' }, 404);
  const o = await env.CLASS_FILES.get('media/' + hash);
  if (!o) return reply({ error: 'not found' }, 404);
  const type = (o.httpMetadata && o.httpMetadata.contentType) || '';
  if (!/^image\/(png|jpeg|gif|webp|bmp|svg\+xml)$/.test(type)) return reply({ error: 'not found' }, 404);
  // An SVG opened on its own runs nothing.
  return new Response(o.body, { headers: headers({ 'Content-Type': type, 'Cache-Control': 'public, max-age=86400',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" }) });
}

// ---- Cloudflare Access ------------------------------------------------------

let keyCache = null;                       // { team, at, keys }

async function accessKeys(team, fresh) {
  if (!fresh && keyCache && keyCache.team === team && Date.now() - keyCache.at < 3600e3) return keyCache.keys;
  const res = await fetch('https://' + team + '/cdn-cgi/access/certs');
  if (!res.ok) throw new Error('Access keys: ' + res.status);
  keyCache = { team, at: Date.now(), keys: (await res.json()).keys || [] };
  return keyCache.keys;
}

const b64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const part = (s) => JSON.parse(new TextDecoder().decode(b64(s)));

/** The Access login token on the request is genuine, current and for this application. */
export async function signedIn(request, env, keys = accessKeys) {
  return !!(await accessToken(request, env, env.ACCESS_AUD, keys));
}

/** The verified body of the Access login token for the application `aud`, or null. */
export async function accessToken(request, env, aud, keys = accessKeys) {
  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token || !aud || !env.ACCESS_TEAM) return null;
  const team = String(env.ACCESS_TEAM).replace(/^https?:\/\//, '').replace(/\/+$/, '');
  try {
    const [h, p, s] = token.split('.');
    const head = part(h), body = part(p);
    if (head.alg !== 'RS256') return null;
    let jwk = (await keys(team)).find((k) => k.kid === head.kid);
    if (!jwk) jwk = (await keys(team, true)).find((k) => k.kid === head.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64(s), new TextEncoder().encode(h + '.' + p));
    const now = Date.now() / 1000;
    const auds = Array.isArray(body.aud) ? body.aud : [body.aud];
    const good = ok && auds.includes(aud) && body.iss === 'https://' + team &&
      typeof body.exp === 'number' && body.exp > now && !(body.nbf > now + 60);
    return good ? body : null;
  } catch (e) {
    return null;
  }
}

// ---- Before launch ------------------------------------------------------------

/* UNTIL LAUNCH THE SITE IS KYLE'S. With PRELAUNCH set, a visitor sees the coming soon page
   and nothing else: any other page sends them to it, and any other file is not found. Kyle
   gets everything once signed in to the studio (open /studio/ first): every Access
   application on this domain shares one CF_Authorization cookie, and the Worker checks it is
   a genuine, current login for the studio's application.
   Still open to everyone, because each already shows nothing without a code or sign-in:
   the sub view (/sub/, /api/sub/), the Class app (an empty shell until Kyle signs in: its
   decks come from /api/class/, behind Access; locking the page itself could put this page on
   the classroom TV, through its offline copy, when a login runs out),
   the lesson students' pages (/lesson/, /api/s/), Song Burner (its own sign-in gate), and the
   shared files those use (/assets/, the units and voice takes on /api/live/).
   The studio and its API stay behind Access as before. To launch, empty PRELAUNCH. */
const OPEN = [
  /^\/(index\.html|404\.html|favicon\.svg|robots\.txt)?$/,
  /^\/api\/version$/,
  /^\/assets\//,
  /^\/(sub|class|lesson|songburner|studio)(\/|$)/,
  /^\/api\/(sub|s|songburner|class)\//, /^\/studio\/api\//,
  /^\/api\/live\/(units\.json|songburner\.json|voice\/)/,
];

/** The request carries the studio's login cookie, genuine and current: it's Kyle's. Every
    Access application on this domain shares the one CF_Authorization cookie. */
export async function kyleCookie(request, env, keys = accessKeys) {
  const m = /(?:^|;\s*)CF_Authorization=([^;]+)/.exec(request.headers.get('Cookie') || '');
  if (!m || !env.ACCESS_AUD) return false;
  const asHeader = new Request(request.url, { headers: { 'Cf-Access-Jwt-Assertion': m[1] } });
  return !!(await accessToken(asHeader, env, env.ACCESS_AUD, keys));
}

/** Null when the request may go on; otherwise the answer for a visitor before launch. */
export async function prelaunchGate(request, env, url = new URL(request.url), keys = accessKeys) {
  if (OPEN.some((re) => re.test(url.pathname))) return null;
  if (await kyleCookie(request, env, keys)) return null;
  const page = request.method === 'GET' && (request.headers.get('Accept') || '').includes('text/html');
  const out = page ? Response.redirect(new URL('/', request.url).href, 302)
    : new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain' } });
  const res = new Response(out.body, out);
  res.headers.set('Cache-Control', 'no-store');
  res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return res;
}

// ---- Lesson students ----------------------------------------------------------

/* Lesson students: a locked box for each private student.
   Everything in a box is encrypted in the browser with a key made from the student's code
   (see /lesson/locked.js), so nothing stored here can be read on this side. A box is found
   by an id made from the same code; the code itself never reaches this server.

   GET    /api/s/:id            the student's pages             (anyone with the code)
   POST   /api/s/:id/r          add a practice result           (X-Token from the code)
   PUT    /studio/api/s/:id     publish the student's pages     (Kyle, through Cloudflare Access)
   GET    /studio/api/s/:id/r   the student's practice results (Kyle)
   DELETE /studio/api/s/:id     empty the box                   (Kyle)

   Studio calls are checked against the Cloudflare Access token as well as being behind
   Access: set ACCESS_TEAM (the team name in <team>.cloudflareaccess.com) and ACCESS_AUD
   (the Access application's audience tag) in the Worker's settings. */

const BOX_ID = /^[0-9a-f]{32}$/;
const MAX_PAGE = 8 * 1024 * 1024;   // encrypted pages, pieces included
const MAX_RESULT = 16 * 1024;
const MAX_RESULTS = 5000;
const CHUNK = 1024 * 1024;


async function boxApi(request, env, [, studio, id, results]) {
  if (!BOX_ID.test(id)) return reply({ error: 'not found' }, 404);
  if (studio && !(env.ACCESS_TEAM && env.ACCESS_AUD && await signedIn(request, env))) return reply({ error: 'sign in' }, 401);
  const method = request.method;
  /* A student's side is held to a few tries a minute per address, before any box is asked:
     the box's id comes from the code, so without this someone who knows a student's first name
     could try code after code. Opening the page is a handful of tries at most (LESSON_LIMIT);
     results come one by one as a student practises (LESSON_SEND_LIMIT), and one that's turned
     away waits on the device for next time. */
  if (!studio) {
    const ip = request.headers.get('CF-Connecting-IP') || 'here';
    const limit = results ? env.LESSON_SEND_LIMIT : env.LESSON_LIMIT;
    if (limit && !(await limit.limit({ key: ip })).success) return reply({ error: 'Too many tries. Wait a minute and try again.' }, 429);
  }
  const box = env.BOXES.get(env.BOXES.idFromName(id));
  if (!studio && !results && method === 'GET') return box.read();
  if (!studio && results && method === 'POST') {
    const body = await request.text();
    if (body.length > MAX_RESULT) return reply({ error: 'too big' }, 413);
    return box.add(request.headers.get('X-Token') || '', body);
  }
  if (studio && !results && method === 'PUT') {
    const body = await request.text();
    if (body.length > MAX_PAGE) return reply({ error: 'too big' }, 413);
    return box.publish(body);
  }
  if (studio && results && method === 'GET') return box.results();
  if (studio && !results && method === 'DELETE') return box.clear();
  return reply({ error: 'method not allowed' }, 405);
}

// ---- Published from the studio ------------------------------------------------

/* Live: what Kyle publishes from the studio, so it reaches the site without a new deploy.
   One Durable Object holds it all. Anyone can read it (it's what the public games play);
   only Kyle can change it.

   GET  /api/live/grooves.json              Groove Lab's grooves (musician-maker/grooves.json's shape)
   GET  /api/live/games.json                the game workshop's options (musician-maker/games.json's shape)
   GET  /api/live/game-options.json         the games page's options: each game on, coming soon or off,
                                            and how it plays (games/options.json's shape)
   GET  /api/live/tunes.json                Name That Tune's songs (games/name-that-tune/tunes.json's shape)
   GET  /api/live/units.json                the voice recorder's units (assets/patterns/units.json's shape)
   GET  /api/live/songburner.json           Song Burner's default settings (only what differs from
                                            the built-in values; see siteDefaults in Code.gs)
   GET  /api/live/radio.json                the radio's station library and Kyle's picks; any
                                            origin may read it (Kyle's dashboard does)
                                            (radio/stations.json's shape)
   GET  /api/live/home.json                 the homepage's words, places, tunes, secret codes and photos (home/home.json's shape)
   GET  /api/live/news.json                 the homepage's news posts (home/news.json's shape)
   GET  /api/live/museum.json               Kyle's changes to the Instrument Museum (museum/museum.json's shape)
   GET  /api/live/help.json                 the Help page's how-tos and questions (help/help.json's shape)
   GET  /api/live/fame.json                 the Hall of Fame (hall-of-fame/fame.json's shape); a class
                                            whose reveal hasn't come is sent sealed: its year, its
                                            reveal and how many, never who (sealed in hall-of-fame/clean.js)
   GET  /api/live/pic/:id.jpg               a picture in a news post, on a museum placard or in a how-to
   GET  /api/live/videos.json               Song Videos' categories and videos (videos/videos.json's shape)
   GET  /api/live/library.json              the Music Library's shelves and tracks (library/library.json's shape)
   GET  /api/live/library/:id.mp3           a recording uploaded for the Music Library (byte ranges too)
   GET  /api/live/courses.json              the courses: their maps and lessons (courses/courses.json's shape, courses/clean.js)
   GET  /api/live/oldtime.json              the Old Time Corner's tunes (oldtime/oldtime.json's shape, oldtime/clean.js)
   GET  /api/live/oldtime/:id.mp3           one instrument's recording of a tune (byte ranges too)
   GET  /api/live/oldtime/:id.musicxml      a tune's sheet music
   GET  /api/live/donate.json               the Donation Station's months: costs, charity, what came in (donate/ledger.js)
   GET  /api/live/fresh.json                the tiles marked New or Updated (assets/fresh/stamps.js): a publish of
                                            Song Videos, Game options or the homepage marks what it opened New,
                                            and Kyle marks tiles Updated (or New, or takes a mark off) in the studio
   GET  /api/live/shop.json                 the avatar shop: items, prices, prizes, what runs pay
                                            (musician-maker/shop.json's shape)
   GET  /api/live/voice/:voice.json         a voice's takes (index.json "voices" entry's shape)
   GET  /api/live/voice/:voice/:take.mp3    one take
   PUT  /studio/api/live/grooves            publish the grooves                       (Kyle)
   PUT  /studio/api/live/games              publish the game options                  (Kyle)
   PUT  /studio/api/live/game-options       publish the games page's options (checked by clean in
                                            games/options.js); a game's leaderboards follow them  (Kyle)
   PUT  /studio/api/live/tunes              publish Name That Tune's songs (checked by clean in
                                            games/name-that-tune/tunes.js)            (Kyle)
   PUT  /studio/api/live/songburner         publish Song Burner's default settings    (Kyle)
   PUT  /studio/api/live/radio              publish the radio's stations              (Kyle)
   PUT  /studio/api/live/home               publish the homepage (checked by cleanHome in home/clean.js)  (Kyle)
   PUT  /studio/api/live/news               publish the news posts (checked by cleanNews in home/clean.js);
                                            pictures neither the news, the homepage nor the museum shows,
                                            uploaded over a week ago, are deleted  (Kyle)
   PUT  /studio/api/live/museum             publish the museum's changes (checked by cleanMuseum in museum/clean.js)  (Kyle)
   PUT  /studio/api/live/help               publish the Help page (checked by cleanHelp in help/clean.js)  (Kyle)
   GET  /studio/api/live/fame               the Hall of Fame as published, sealed classes and all  (Kyle)
   PUT  /studio/api/live/fame               publish the Hall of Fame (checked by cleanFame); a class sent
                                            sealed keeps the inductees already published for its year  (Kyle)
   PUT  /studio/api/live/pic/:id.jpg        upload a picture for a news post, the homepage's photos, a
                                            museum placard or a how-to (a JPEG without camera data)  (Kyle)
   PUT  /studio/api/live/donate             publish the Donation Station (checked by clean in donate/ledger.js)  (Kyle)
   PUT  /studio/api/live/shop               publish the avatar shop                   (Kyle)
   POST /studio/api/live/fresh              mark one tile: { key, kind } (kind 'new', 'updated', or null to
                                            take its mark off); answers every mark     (Kyle)
   PUT  /studio/api/live/videos             publish Song Videos (checked by cleanVideos in videos/links.js)  (Kyle)
   PUT  /studio/api/live/library/:id.mp3    upload a recording for the Music Library  (Kyle)
   PUT  /studio/api/live/library            publish the Music Library (checked by cleanLibrary in library/clean.js);
                                            every upload it plays must be there      (Kyle)
   PUT  /studio/api/live/oldtime/:id.mp3    upload an instrument's recording for the Old Time Corner (Kyle)
   PUT  /studio/api/live/oldtime/:id.musicxml   upload a tune's sheet music (MusicXML)  (Kyle)
   PUT  /studio/api/live/courses            publish the courses (checked by cleanCourses in courses/clean.js)  (Kyle)
   PUT  /studio/api/live/oldtime            publish the Old Time Corner (checked by cleanOldTime in oldtime/clean.js);
                                            every upload it uses must be there        (Kyle)
   GET  /studio/api/live/voice/:voice       ids of the takes already uploaded         (Kyle)
   PUT  /studio/api/live/voice/:voice/:take.mp3   upload a take                       (Kyle)
   PUT  /studio/api/live/voice/:voice       publish the take list and units; takes it
                                            no longer lists are deleted               (Kyle)

   The site falls back to the files in the repo when nothing is published here, and
   tools/pull_live.py copies what is published back into the repo. */

const VOICE = /^[a-z0-9]{1,20}$/;
const TAKE = /^[0-9a-f-]{8,40}$/;
const MAX_TEXT = 4 * 1024 * 1024;
const MAX_TAKE = 1.5 * 1024 * 1024;   // one stored value; takes are a few seconds of 24 kHz mono
const MAX_PIC = 1.5 * 1024 * 1024;    // one stored value; the studio sends pictures at most 1600 px across
const PIC = /^pic\/([0-9a-f]{16,32})\.jpg$/;
const LIB_AUDIO = /^library\/([0-9a-f]{16,32})\.mp3$/;
const OT_FILE = /^oldtime\/([0-9a-f]{16,32})\.(mp3|musicxml)$/;
const OT_TYPES = { mp3: 'audio/mpeg', musicxml: 'application/vnd.recordare.musicxml+xml' };
const MAX_SCORE = 4 * 1024 * 1024;
// One recording; a Durable Object call carries at most 32 MiB. MP3s around 128 kbps: over half an hour.
const MAX_LIB_AUDIO = 30 * 1024 * 1024;
const WEEK = 7 * 24 * 3600 * 1000;

/* A JPEG with nothing before the picture but what describes it: no APP1 segment, where cameras
   and phones keep Exif and XMP (the time, the place, the device). The studio's pictures are drawn
   afresh and have none. */
export function plainJpeg(b) {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return false;
  let i = 2;
  while (i + 2 <= b.length && b[i] === 0xff) {
    const marker = b[i + 1];
    if (marker === 0xda) return true;
    if (marker === 0xe1 || i + 4 > b.length) return false;
    i += 2 + ((b[i + 2] << 8) | b[i + 3]);
  }
  return false;
}

/* Starts like an MP3: an ID3 tag or a frame. */
function isMp3(b) {
  return b.length === 3 && ((b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0));
}

/* What was published before, read (null for nothing, or not JSON). */
function parsed(text) {
  try { return text ? JSON.parse(text) : null; } catch { return null; }
}

function liveHeaders(type, cache = 'no-cache') {
  return { 'Content-Type': type, 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex, nofollow' };
}

async function liveApi(request, env, studio, path) {
  const method = request.method;
  if (studio && !(env.ACCESS_TEAM && env.ACCESS_AUD && await signedIn(request, env))) return reply({ error: 'sign in' }, 401);
  const live = env.LIVE.get(env.LIVE.idFromName('site'));
  let m;
  if (!studio) {
    if (method !== 'GET' && method !== 'HEAD') return reply({ error: 'method not allowed' }, 405);
    if (path === 'grooves.json') return live.text('grooves');
    if (path === 'units.json') return live.text('units');
    if (path === 'games.json') return live.text('games');
    if (path === 'game-options.json') return live.text('game-options');
    if (path === 'tunes.json') return live.text('tunes');
    if (path === 'songburner.json') return live.text('songburner');
    if (path === 'home.json') return live.text('home');
    if (path === 'shop.json') return live.text('shop');
    if (path === 'videos.json') return live.text('videos');
    if (path === 'news.json') return live.text('news');
    if (path === 'museum.json') return live.text('museum');
    if (path === 'help.json') return live.text('help');
    if (path === 'fame.json') {
      const raw = await live.raw('fame');
      if (!raw) return reply({ error: 'not published' }, 404);
      const c = cleanFame(JSON.parse(raw));
      if (typeof c === 'string') return reply({ error: 'not published' }, 404);
      return new Response(JSON.stringify(sealed(c)), { headers: liveHeaders('application/json', 'no-store') });
    }
    if (path === 'library.json') return live.text('library');
    if (path === 'donate.json') return live.text('donate');
    if (path === 'fresh.json') return live.fresh();
    if ((m = LIB_AUDIO.exec(path))) return live.libAudio(m[1], request.headers.get('Range') || '', method === 'HEAD');
    if (path === 'oldtime.json') return live.text('oldtime');
    if (path === 'courses.json') return live.text('courses');
    if ((m = OT_FILE.exec(path))) return live.blob('otfile', `${m[1]}.${m[2]}`, OT_TYPES[m[2]], request.headers.get('Range') || '', method === 'HEAD');
    if ((m = PIC.exec(path))) return live.pic(m[1]);
    if (path === 'radio.json') {
      // Kyle's desktop dashboard reads the station list too, so any page may fetch it (it's public).
      const r = await live.text('radio');
      const out = new Response(r.body, r);
      out.headers.set('Access-Control-Allow-Origin', '*');
      return out;
    }
    if ((m = /^voice\/([^/]+)\.json$/.exec(path)) && VOICE.test(m[1])) return live.text('voice:' + m[1]);
    if ((m = /^voice\/([^/]+)\/([^/]+)\.mp3$/.exec(path)) && VOICE.test(m[1]) && TAKE.test(m[2])) return live.take(m[1], m[2]);
    return reply({ error: 'not found' }, 404);
  }
  if (path === 'grooves' && method === 'PUT') {
    const text = await request.text();
    if (text.length > MAX_TEXT) return reply({ error: 'too big' }, 413);
    let data;
    try { data = JSON.parse(text); } catch { return reply({ error: 'not JSON' }, 400); }
    const list = data && data.grooves;
    if (!Array.isArray(list) || !list.length || !list.every((g) => g && typeof g === 'object' && typeof g.id === 'string')) {
      return reply({ error: 'no grooves' }, 400);
    }
    return live.putText('grooves', text);
  }
  if (path === 'games' && method === 'PUT') {
    const text = await request.text();
    if (text.length > MAX_TEXT) return reply({ error: 'too big' }, 413);
    let data;
    try { data = JSON.parse(text); } catch { return reply({ error: 'not JSON' }, 400); }
    const games = data && data.games;
    if (!games || typeof games !== 'object' || Array.isArray(games) || !Object.keys(games).length) return reply({ error: 'no games' }, 400);
    return live.putText('games', text);
  }
  if (path === 'game-options' && method === 'PUT') {
    const text = await request.text();
    if (text.length > 64 * 1024) return reply({ error: 'too big' }, 413);
    let data;
    try { data = JSON.parse(text); } catch { return reply({ error: 'not JSON' }, 400); }
    const clean = cleanGameOptions(data);
    if (typeof clean === 'string') return reply({ error: clean }, 400);
    const before = await live.raw('game-options');
    const out = await live.putText('game-options', JSON.stringify(clean));
    await live.freshArrive(arrivals('game-options', parsed(before), clean));
    // The leaderboards of a game that's off, or has them off, take and show no scores.
    await env.LIVE.get(env.LIVE.idFromName('scores')).lbSetGames(boardsOff(clean));
    return out;
  }
  if (path === 'tunes' && method === 'PUT') {
    const text = await request.text();
    if (text.length > 512 * 1024) return reply({ error: 'too big' }, 413);
    let data;
    try { data = JSON.parse(text); } catch { return reply({ error: 'not JSON' }, 400); }
    const clean = cleanTunes(data);
    if (typeof clean === 'string') return reply({ error: clean }, 400);
    return live.putText('tunes', JSON.stringify(clean));
  }
  if (path === 'donate' && method === 'PUT') {
    const text = await request.text();
    if (text.length > 256 * 1024) return reply({ error: 'too big' }, 413);
    let data;
    try { data = JSON.parse(text); } catch { return reply({ error: 'not JSON' }, 400); }
    const clean = cleanDonate(data);
    if (typeof clean === 'string') return reply({ error: clean }, 400);
    return live.putText('donate', JSON.stringify(clean));
  }
  if (path === 'songburner' && method === 'PUT') {
    const text = await request.text();
    if (text.length > 256 * 1024) return reply({ error: 'too big' }, 413);
    let data;
    try { data = JSON.parse(text); } catch { return reply({ error: 'not JSON' }, 400); }
    if (!data || typeof data !== 'object' || Array.isArray(data) || !data.diff) return reply({ error: 'not settings' }, 400);
    return live.putText('songburner', text);
  }
  if (path === 'radio' && method === 'PUT') {
    const text = await request.text();
    if (text.length > 256 * 1024) return reply({ error: 'too big' }, 413);
    let data;
    try { data = JSON.parse(text); } catch { return reply({ error: 'not JSON' }, 400); }
    const clean = radioLibrary(data);
    if (typeof clean === 'string') return reply({ error: clean }, 400);
    return live.putText('radio', JSON.stringify(clean));
  }
  if (path === 'home' && method === 'PUT') {
    const text = await request.text();
    if (text.length > 512 * 1024) return reply({ error: 'too big' }, 413);
    let data;
    try { data = JSON.parse(text); } catch { return reply({ error: 'not JSON' }, 400); }
    const clean = cleanHome(data);
    if (typeof clean === 'string') return reply({ error: clean }, 400);
    const pics = [...clean.photos.map((p) => p.file), ...(clean.tour || []).map((t) => t.pic || '')]
      .map((f) => LIVE_PIC.exec(f)).filter(Boolean).map((x) => x[1]);
    const before = await live.raw('home');
    const out = await live.putWithPics('home', JSON.stringify(clean), pics);
    if (out.ok) await live.freshArrive(arrivals('home', parsed(before), clean));
    return out;
  }
  if (path === 'news' && method === 'PUT') {
    const text = await request.text();
    if (text.length > 1024 * 1024) return reply({ error: 'too big' }, 413);
    let data;
    try { data = JSON.parse(text); } catch { return reply({ error: 'not JSON' }, 400); }
    const clean = cleanNews(data);
    if (typeof clean === 'string') return reply({ error: clean }, 400);
    const pics = clean.posts.map((p) => LIVE_PIC.exec(p.pic || '')).filter(Boolean).map((x) => x[1]);
    return live.putWithPics('news', JSON.stringify(clean), pics);
  }
  if (path === 'museum' && method === 'PUT') {
    const text = await request.text();
    if (text.length > 512 * 1024) return reply({ error: 'too big' }, 413);
    let data;
    try { data = JSON.parse(text); } catch { return reply({ error: 'not JSON' }, 400); }
    const clean = cleanMuseum(data);
    if (typeof clean === 'string') return reply({ error: clean }, 400);
    return live.putMuseum(JSON.stringify(clean), museumPics(clean));
  }
  if (path === 'help' && method === 'PUT') {
    const text = await request.text();
    if (text.length > 512 * 1024) return reply({ error: 'too big' }, 413);
    let data;
    try { data = JSON.parse(text); } catch { return reply({ error: 'not JSON' }, 400); }
    const clean = cleanHelp(data);
    if (typeof clean === 'string') return reply({ error: clean }, 400);
    return live.putWithPics('help', JSON.stringify(clean), helpPics(clean));
  }
  if (path === 'fame' && method === 'GET') {
    const r = await live.text('fame');
    const out = new Response(r.body, r);
    out.headers.set('Cache-Control', 'no-store');
    return out;
  }
  if (path === 'fame' && method === 'PUT') {
    const text = await request.text();
    if (text.length > 2 * 1024 * 1024) return reply({ error: 'too big' }, 413);
    let data;
    try { data = JSON.parse(text); } catch { return reply({ error: 'not JSON' }, 400); }
    const clean = cleanFame(data);
    if (typeof clean === 'string') return reply({ error: clean }, 400);
    // A class sent sealed (the public copy, say) keeps what was published for its year.
    let old = null;
    if (clean.classes.some((c) => c.sealed)) {
      try { old = cleanFame(JSON.parse((await live.raw('fame')) || 'null')); } catch { /* none */ }
    }
    const out = keepSealed(clean, old);
    return live.putWithPics('fame', JSON.stringify(out), famePics(out));
  }
  if (path === 'fresh' && method === 'POST') {
    const text = await request.text();
    if (text.length > 1024) return reply({ error: 'too big' }, 413);
    let data;
    try { data = JSON.parse(text); } catch { return reply({ error: 'not JSON' }, 400); }
    if (!data || !FRESH_KEY.test(data.key) || !(data.kind === null || FRESH_KINDS.includes(data.kind))) return reply({ error: 'bad mark' }, 400);
    return live.freshSet([{ key: data.key, kind: data.kind }]);
  }
  if ((m = PIC.exec(path)) && method === 'PUT') {
    const bytes = await request.arrayBuffer();
    if (bytes.byteLength > MAX_PIC) return reply({ error: 'too big' }, 413);
    if (!plainJpeg(new Uint8Array(bytes))) return reply({ error: 'not a JPEG without camera data' }, 400);
    return live.putPic(m[1], bytes);
  }
  if (path === 'shop' && method === 'PUT') {
    const text = await request.text();
    if (text.length > 256 * 1024) return reply({ error: 'too big' }, 413);
    let data;
    try { data = JSON.parse(text); } catch { return reply({ error: 'not JSON' }, 400); }
    const clean = shopFile(data);
    if (typeof clean === 'string') return reply({ error: clean }, 400);
    return live.putText('shop', JSON.stringify(clean));
  }
  if (path === 'videos' && method === 'PUT') {
    const text = await request.text();
    if (text.length > 512 * 1024) return reply({ error: 'too big' }, 413);
    let data;
    try { data = JSON.parse(text); } catch { return reply({ error: 'not JSON' }, 400); }
    const clean = cleanVideos(data);
    if (typeof clean === 'string') return reply({ error: clean }, 400);
    const before = await live.raw('videos');
    const out = await live.putText('videos', JSON.stringify(clean));
    await live.freshArrive(arrivals('videos', parsed(before), clean));
    return out;
  }
  if (path === 'library' && method === 'PUT') {
    const text = await request.text();
    if (text.length > 1024 * 1024) return reply({ error: 'too big' }, 413);
    let data;
    try { data = JSON.parse(text); } catch { return reply({ error: 'not JSON' }, 400); }
    const clean = cleanLibrary(data);
    if (typeof clean === 'string') return reply({ error: clean }, 400);
    return live.putLibrary(JSON.stringify(clean), clean.tracks.map((t) => uploadOf(t.file)).filter(Boolean));
  }
  if ((m = LIB_AUDIO.exec(path)) && method === 'PUT') {
    const bytes = await request.arrayBuffer();
    if (bytes.byteLength > MAX_LIB_AUDIO) return reply({ error: 'too big' }, 413);
    if (!isMp3(new Uint8Array(bytes, 0, Math.min(3, bytes.byteLength)))) return reply({ error: 'not an mp3' }, 400);
    return live.putLibAudio(m[1], bytes);
  }
  if (path === 'courses' && method === 'PUT') {
    const text = await request.text();
    if (text.length > 2 * 1024 * 1024) return reply({ error: 'too big' }, 413);
    let data;
    try { data = JSON.parse(text); } catch { return reply({ error: 'not JSON' }, 400); }
    const clean = cleanCourses(data);
    if (typeof clean === 'string') return reply({ error: clean }, 400);
    return live.putWithPics('courses', JSON.stringify(clean), coursePics(clean));
  }
  if (path === 'oldtime' && method === 'PUT') {
    const text = await request.text();
    if (text.length > 1024 * 1024) return reply({ error: 'too big' }, 413);
    let data;
    try { data = JSON.parse(text); } catch { return reply({ error: 'not JSON' }, 400); }
    const clean = cleanOldTime(data);
    if (typeof clean === 'string') return reply({ error: clean }, 400);
    return live.putOldTime(JSON.stringify(clean), oldTimeUploads(clean));
  }
  if ((m = OT_FILE.exec(path)) && method === 'PUT') {
    const bytes = await request.arrayBuffer();
    if (m[2] === 'mp3') {
      if (bytes.byteLength > MAX_LIB_AUDIO) return reply({ error: 'too big' }, 413);
      if (!isMp3(new Uint8Array(bytes, 0, Math.min(3, bytes.byteLength)))) return reply({ error: 'not an mp3' }, 400);
    } else {
      if (bytes.byteLength > MAX_SCORE) return reply({ error: 'too big' }, 413);
      const head = new TextDecoder().decode(new Uint8Array(bytes, 0, Math.min(4096, bytes.byteLength)));
      if (!/^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE[^>]*>\s*)?<score-partwise[\s>]/.test(head)) return reply({ error: 'not MusicXML' }, 400);
    }
    return live.putBlob('otfile', `${m[1]}.${m[2]}`, bytes, `/api/live/oldtime/${m[1]}.${m[2]}`);
  }
  if ((m = /^voice\/([^/]+)$/.exec(path)) && VOICE.test(m[1])) {
    if (method === 'GET') return live.takeIds(m[1]);
    if (method === 'PUT') {
      const text = await request.text();
      if (text.length > MAX_TEXT) return reply({ error: 'too big' }, 413);
      return live.putVoice(m[1], text);
    }
  }
  if ((m = /^voice\/([^/]+)\/([^/]+)\.mp3$/.exec(path)) && VOICE.test(m[1]) && TAKE.test(m[2]) && method === 'PUT') {
    const bytes = await request.arrayBuffer();
    if (bytes.byteLength > MAX_TAKE) return reply({ error: 'too big' }, 413);
    if (!isMp3(new Uint8Array(bytes, 0, Math.min(3, bytes.byteLength)))) return reply({ error: 'not an mp3' }, 400);
    return live.putTake(m[1], m[2], bytes);
  }
  return reply({ error: 'not found' }, 404);
}

// The radio plays these links on every visitor's dial, so only the fields it reads are kept,
// and every link must be https. Returns the cleaned library, or what is wrong with it.
const STATION = /^[a-z0-9-]{1,40}$/;
export function radioLibrary(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.stations) || !data.stations.length) return 'no stations';
  if (data.stations.length > 500) return 'too many stations';
  const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const genres = (Array.isArray(data.genres) ? data.genres : []).map((g) => str(g, 40)).filter(Boolean).slice(0, 30);
  const ids = new Set();
  const stations = [];
  for (const o of data.stations) {
    if (!o || typeof o !== 'object' || !STATION.test(o.id) || ids.has(o.id)) return 'bad station id';
    let url;
    try { url = new URL(o.url); } catch { return `bad link: ${o.id}`; }
    if (url.protocol !== 'https:' || url.username || url.password) return `link must be https: ${o.id}`;
    const name = str(o.name, 40);
    if (!name) return `no name: ${o.id}`;
    const s = { id: o.id, name };
    if (o.freq != null && o.freq !== '') {
      const f = Math.round(Number(o.freq) * 10) / 10;
      if (!(f >= 87.5 && f <= 108)) return `frequency out of range: ${o.id}`;
      s.freq = f;
    }
    s.where = str(o.where, 60);
    s.genre = str(o.genre, 40);
    s.url = url.href;
    if (o.kids === true) s.kids = true;   // on the kids' radio too (/radio/kids/)
    ids.add(o.id);
    stations.push(s);
  }
  const picks = [...new Set(Array.isArray(data.picks) ? data.picks : [])].filter((id) => ids.has(id));
  return { genres, picks, stations };
}

/* The radio's "Add your own link": a listener pastes a station's website or playlist file
   (.pls, .m3u), and this finds the live stream inside it, the way the old help told them to by
   hand. Only the stream's link and a name go back; nothing about the listener is kept.
     GET /api/radio/find?u=<link>   → { url, name } or 404
   A link is a live stream when it answers with audio and no length (or Icecast's icy- headers):
   a podcast episode or a song file has a length. A website is searched for stream and playlist
   links; failing that, Radio Browser (a public station directory) is asked for a station whose
   homepage is that site. Every link found must play over https. */
const RB_HOSTS = ['de1.api.radio-browser.info', 'de2.api.radio-browser.info', 'all.api.radio-browser.info'];
const RADIO_UA = 'mrwashburnmusic-radio/1';
const PLAYLIST = /\.(pls|m3u)$/i;
const PLAYLIST_TYPE = /scpls|pls\+xml|x-mpegurl|audio\/mpegurl/i;

function radioLink(raw) {
  let u;
  try { u = new URL(String(raw).trim()); } catch { return null; }
  if (u.protocol === 'http:') u.protocol = 'https:';
  if (u.protocol !== 'https:' || u.username || u.password) return null;
  return u;
}

// Some directory links carry another listener's id: those parts of the query go.
function noTrack(u) {
  if (!u) return u;
  for (const k of [...u.searchParams.keys()]) {
    if (/^(listenerid|nyprbrowserid|uuid|sid|awparams|aw_0_.*|t302|lsid|aisgetoriginalstream)$/i.test(k)) u.searchParams.delete(k);
  }
  return u;
}

async function radioGet(u, fetcher) {
  return fetcher(u.href, {
    headers: { 'User-Agent': RADIO_UA, 'Icy-MetaData': '0', Accept: '*/*' },
    redirect: 'follow',
    signal: AbortSignal.timeout(6000),
  });
}

async function readSome(res, max) {
  const reader = res.body && res.body.getReader();
  if (!reader) return '';
  const parts = [];
  let n = 0;
  while (n < max) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); n += value.length;
  }
  reader.cancel().catch(() => {});
  const all = new Uint8Array(Math.min(n, max));
  let at = 0;
  for (const p of parts) { const k = Math.min(p.length, all.length - at); all.set(p.subarray(0, k), at); at += k; if (at >= all.length) break; }
  return new TextDecoder().decode(all);
}

const isStream = (res) => {
  const type = (res.headers.get('Content-Type') || '').toLowerCase();
  if ([...res.headers.keys()].some((k) => k.startsWith('icy-'))) return true;
  return /^(audio\/(?!x-mpegurl|mpegurl|x-scpls)|application\/ogg)/.test(type) && !res.headers.get('Content-Length');
};

// links in a playlist file, in order
function playlistLinks(text) {
  return text.split(/\r?\n/).map((l) => l.trim().replace(/^File\d+=/i, '')).filter((l) => /^https?:\/\//i.test(l));
}

// stream and playlist links on a web page, likeliest first
function pageLinks(html, base) {
  const out = new Map();
  const re = /(?:https?:)?\/\/[^\s"'<>\\)]+/g;
  for (const m of html.matchAll(re)) {
    let u;
    try { u = new URL(m[0].replace(/&amp;/g, '&'), base); } catch { continue; }
    const s = u.href;
    if (/\.(m3u8|js|css|png|jpe?g|gif|svg|webp|ico|woff2?|json|xml|html?)(\?|$)/i.test(u.pathname)) continue;
    let score = 0;
    if (/\.(mp3|aac|ogg|opus)$/i.test(u.pathname)) score += 2;
    if (PLAYLIST.test(u.pathname)) score += 2;
    if (/stream|icecast|shoutcast|live|radio|listen|cdnstream|streamtheworld|broadcasttool|somafm|:\d{4}/i.test(s)) score += 2;
    if (/\/20\d\d\/\d\d\//.test(u.pathname) || /podcast|episode|segment/i.test(s)) score -= 4;
    if (score > 1 && !out.has(s)) out.set(s, score);
  }
  return [...out].sort((a, b) => b[1] - a[1]).map(([s]) => s);
}

function pageName(html) {
  const m = /<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)/i.exec(html) || /<title[^>]*>([^<]+)/i.exec(html);
  if (!m) return '';
  return m[1].replace(/&amp;/g, '&').replace(/&#0?39;|&apos;/g, '’').replace(/&[a-z#0-9]+;/gi, ' ')
    .split(/\s[|–—-]\s/)[0].trim().slice(0, 40);
}

// What a link turns out to be: a live stream (its https link), a playlist or page to look inside, or nothing.
async function radioLook(u, fetcher, depth) {
  let res;
  try { res = await radioGet(u, fetcher); } catch { return null; }
  if (!res.ok) { res.body?.cancel().catch(() => {}); return null; }
  const final = radioLink(res.url || u.href) || u;
  // the link as found, not where it redirected: a redirect can carry a listener id
  if (isStream(res)) { res.body?.cancel().catch(() => {}); return { url: u.href }; }
  const type = res.headers.get('Content-Type') || '';
  if (depth > 1) { res.body?.cancel().catch(() => {}); return null; }
  if (PLAYLIST.test(final.pathname) || PLAYLIST_TYPE.test(type)) {
    const links = playlistLinks(await readSome(res, 64 * 1024)).map(radioLink).filter(Boolean).slice(0, 4);
    for (const l of links) { const r = await radioLook(l, fetcher, depth + 1); if (r) return r; }
    return null;
  }
  if (/html/i.test(type) && depth === 0) {
    const html = await readSome(res, 768 * 1024);
    const name = pageName(html);
    const links = pageLinks(html, final).map(radioLink).filter(Boolean).slice(0, 8);
    const tries = await Promise.all(links.map((l) => radioLook(l, fetcher, 1)));
    const hit = tries.find(Boolean);
    if (hit) return { ...hit, name };
    return { page: final, name };
  }
  res.body?.cancel().catch(() => {});
  return null;
}

// Radio Browser: a station whose homepage is this site, most listened first
async function radioDirectory(page, name, fetcher) {
  const host = page.hostname.replace(/^www\./, '');
  const words = [...new Set([host.split('.')[0], name].filter((w) => w && w.length > 1))];
  for (const word of words) {
    for (const h of RB_HOSTS) {
      let list;
      try {
        const q = new URLSearchParams({ name: word, hidebroken: 'true', order: 'clickcount', reverse: 'true', limit: '50' });
        const r = await fetcher(`https://${h}/json/stations/search?${q}`, { headers: { 'User-Agent': RADIO_UA }, signal: AbortSignal.timeout(6000) });
        if (!r.ok) continue;
        list = await r.json();
      } catch { continue; }
      // this site's stations, links without a query first (some carry another listener's id)
      const found = [];
      for (const st of Array.isArray(list) ? list : []) {
        let home;
        try { home = new URL(st.homepage).hostname.replace(/^www\./, ''); } catch { continue; }
        if (home !== host && !home.endsWith('.' + host)) continue;
        for (const raw of [st.url, st.url_resolved]) {
          const l = noTrack(radioLink(raw || ''));
          if (l && !found.some((f) => f.l.href === l.href)) found.push({ l, name: String(st.name || '').trim().slice(0, 40) });
        }
      }
      // and the station named like the site ahead of its side channels
      const flat = (t) => String(t).toLowerCase().replace(/[^a-z0-9]/g, '');
      const same = (f) => words.some((w) => flat(f.name) === flat(w));
      found.sort((a, b) => (!!a.l.search - !!b.l.search) || (same(b) - same(a)));
      for (const f of found.slice(0, 6)) if (await radioLook(f.l, fetcher, 1)) return { url: f.l.href, name: f.name };
      break;
    }
  }
  return null;
}

/* The grown-ups' radio searches Radio Browser by name and by genre: stations that play over
   https and were working when last checked, most listened first. Anyone can add a station to
   that directory, so stations with adult words in their name or tags are left out. The kids'
   radio never searches. */
const RADIO_ADULT = /erotic|\bsex|xxx|porn|nsfw|\badult(?!\s*(contemporary|alternative|standards|hits|album))|\bexplicit|uncensored|fetish|hentai|playboy|strip ?club|\b18\s?\+|\bnaked|\bnude/i;
export function radioSafe(st) {
  return !RADIO_ADULT.test(String(st.name || '') + ' ' + String(st.tags || ''));
}
export async function radioSearch(raw, fetcher = fetch) {
  const q = String(raw).trim().slice(0, 60);
  if (q.length < 2) return [];
  const base = { hidebroken: 'true', is_https: 'true', order: 'clickcount', reverse: 'true', limit: '60', tagExact: 'true' };
  for (const h of RB_HOSTS) {
    try {
      const get = async (by) => {
        const r = await fetcher(`https://${h}/json/stations/search?${new URLSearchParams({ ...base, [by]: q })}`,
          { headers: { 'User-Agent': RADIO_UA }, signal: AbortSignal.timeout(6000) });
        if (!r.ok) throw new Error(r.status);
        const j = await r.json();
        return Array.isArray(j) ? j : [];
      };
      const [byName, byTag] = await Promise.all([get('name'), get('tag')]);
      const seen = new Set();
      const out = [];
      // most listened first, North American stations ahead of the rest
      const home = (st) => (/^(US|CA)$/.test(st.countrycode) ? 1 : 0);
      const all = [...byName, ...byTag].sort((a, b) => (home(b) - home(a)) || ((b.clickcount || 0) - (a.clickcount || 0)));
      for (const st of all) {
        if (!st || seen.has(st.stationuuid) || !radioSafe(st)) continue;
        // the station's own link first: the resolved one can carry another listener's id
        const url = [st.url, st.url_resolved].map((l) => noTrack(radioLink(l || ''))).find((l) => l && !l.search)
          || noTrack(radioLink(st.url || '')) || noTrack(radioLink(st.url_resolved || ''));
        const name = String(st.name || '').trim().slice(0, 40);
        if (!url || !name || PLAYLIST.test(url.pathname) || /\.m3u8$/i.test(url.pathname) || seen.has(url.href)) continue;
        seen.add(st.stationuuid); seen.add(url.href);
        const where = [st.state, st.countrycode === 'US' ? '' : st.country].map((x) => String(x || '').trim()).filter(Boolean).join(', ');
        const genre = String(st.tags || '').split(',').map((t) => t.trim()).filter(Boolean).slice(0, 2).join(', ');
        out.push({ name, url: url.href, where: where.slice(0, 60), genre: genre.slice(0, 40) });
        if (out.length >= 40) break;
      }
      return out;
    } catch { /* the next server */ }
  }
  return null;
}

export async function radioFind(raw, fetcher = fetch) {
  const u = radioLink(raw);
  if (!u || raw.length > 2000) return null;
  const r = await radioLook(u, fetcher, 0);
  if (!r) return null;
  if (r.url) return { url: r.url, name: r.name || '' };
  const d = await radioDirectory(r.page, r.name, fetcher);
  return d && { url: d.url, name: r.name || d.name };
}

/* What's on: GET /api/radio/now?u=<stream link> → { title, artist, album } (only the parts the
   station gives), or {} when it gives nothing that may be shown (radio/now.js says what may).
   Each radio asks every 20 s or so while it sits on a station; the answer is kept 15 s, so
   many listeners make one ask. Any page may read it (Kyle's dashboard does). Nothing about
   the listener is kept or passed on. */
export async function radioNowApi(url, ctx, request, env = {}) {
  const raw = url.searchParams.get('u') || '';
  const key = new Request('https://radio-now.internal/?u=' + encodeURIComponent(raw));
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const hit = cache && await cache.match(key).catch(() => null);
  if (hit) return hit;
  /* Only an answer that has to be fetched counts, per address: a classroom of radios on one
     school network asks every 20 s each, mostly answered from the cache. */
  if (env.RADIO_LIMIT && !(await env.RADIO_LIMIT.limit({ key: request?.headers.get('CF-Connecting-IP') || '' })).success) {
    const busy = reply({ error: 'busy' }, 429);
    busy.headers.set('Access-Control-Allow-Origin', '*');
    return busy;
  }
  const now = await radioNow(raw).catch(() => ({}));
  const res = new Response(JSON.stringify(now), { headers: headers({ 'Content-Type': 'application/json' }) });
  res.headers.set('Cache-Control', 'public, max-age=15');
  res.headers.set('Access-Control-Allow-Origin', '*');
  if (cache && ctx) ctx.waitUntil(cache.put(key, res.clone()).catch(() => {}));
  return res;
}

export async function radioNow(raw, fetcher = fetch) {
  const u = radioLink(raw);
  if (!u || raw.length > 2000) return {};
  const src = nowSource(u.href);
  const json = async (l) => {
    const r = await fetcher(l, { headers: { 'User-Agent': RADIO_UA, Accept: 'application/json' }, signal: AbortSignal.timeout(5000) });
    if (!r.ok) throw new Error(r.status);
    return r.json();
  };
  try {
    if (src?.kind === 'soma') {
      const s = (await json(`https://somafm.com/songs/${src.id}.json`)).songs?.[0];
      return cleanNow(s || {});
    }
    if (src?.kind === 'rp') return cleanNow(await json(`https://api.radioparadise.com/api/now_playing?chan=${src.id}`));
    if (src?.kind === 'kexp') {
      const p = (await json('https://api.kexp.org/v2/plays/?limit=1')).results?.[0];
      // between songs the DJ is talking: nothing to show
      return p && p.play_type === 'trackplay' ? cleanNow({ title: p.song, artist: p.artist, album: p.album }) : {};
    }
  } catch { /* the station's site is down: read the stream instead */ }
  return cleanNow(splitTitle(await icyTitle(u, fetcher)));
}

/* An Icecast or SHOUTcast stream, asked for its titles, puts one after every icy-metaint bytes
   of sound: StreamTitle='Artist - Title';. Only that far is read, and the sound let go. */
async function icyTitle(u, fetcher) {
  const res = await fetcher(u.href, {
    headers: { 'User-Agent': RADIO_UA, 'Icy-MetaData': '1', Accept: '*/*' },
    redirect: 'follow',
    signal: AbortSignal.timeout(6000),
  });
  const every = parseInt(res.headers.get('icy-metaint') || '', 10);
  const reader = res.ok && res.body && res.body.getReader();
  if (!reader || !(every > 0 && every <= 256 * 1024)) { res.body?.cancel().catch(() => {}); return ''; }
  try {
    const parts = [];
    let n = 0, need = every + 1;
    while (n < need) {
      const { done, value } = await reader.read();
      if (done) return '';
      parts.push(value); n += value.length;
      if (n > every && need === every + 1) {
        const all = join(parts, n);
        need = every + 1 + all[every] * 16;
      }
    }
    const all = join(parts, n);
    const meta = all.subarray(every + 1, need);
    let text;
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(meta); } catch { text = new TextDecoder('latin1').decode(meta); }
    const m = /StreamTitle='(.*?)';/s.exec(text);
    return m ? m[1] : '';
  } finally {
    reader.cancel().catch(() => {});
  }
}
function join(parts, n) {
  const all = new Uint8Array(n);
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.length; }
  return all;
}

/* The avatar shop from the studio's shop editor (musician-maker/shop.js completeShop reads
   it): each slot's items in order, with a name, a price in notes, hidden, and how a prize is
   won; what runs pay; a groove's price. Only those fields, in range, go through; the game
   ignores ids it has no drawing for. */
const SHOP_SLOTS = ['kind', 'color', 'pattern', 'face', 'hat', 'glasses', 'neck', 'shoes', 'hold', 'bg'];
const SHOP_ID = /^[a-z0-9-]{1,40}$/;
const SHOP_EARN = { every: [1, 50], clean: [0, 50], boss: [0, 50], bossTry: [0, 50], daily: [0, 50] };
export function shopFile(data) {
  if (!data || typeof data !== 'object' || !data.items || typeof data.items !== 'object' || Array.isArray(data.items)) return 'no items';
  const int = (v, lo, hi) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) && n >= lo && n <= hi ? n : null;
  };
  const items = {};
  for (const slot of SHOP_SLOTS) {
    const list = data.items[slot];
    if (list === undefined) continue;
    if (!Array.isArray(list) || list.length > 300) return `bad ${slot} list`;
    const seen = new Set();
    items[slot] = [];
    for (const o of list) {
      if (!o || typeof o.id !== 'string' || !SHOP_ID.test(o.id) || seen.has(o.id)) return `bad item in ${slot}`;
      seen.add(o.id);
      const it = { id: o.id };
      if (typeof o.name === 'string' && o.name.trim()) it.name = o.name.trim().slice(0, 40);
      const price = int(o.price, 0, 999);
      if (price !== null) it.price = price;
      if (o.hidden === true) it.hidden = true;
      const u = o.unlock;
      if (u && typeof u === 'object') {
        if (typeof u.boss === 'string' && SHOP_ID.test(u.boss)) it.unlock = { boss: u.boss };
        else if (typeof u.step === 'string' && /^unit-\d{1,2}:\d{1,2}$/.test(u.step)) it.unlock = { step: u.step };
        else if (int(u.level, 2, 50) !== null) it.unlock = { level: int(u.level, 2, 50) };
      } else if ('unlock' in o) it.unlock = null;
      items[slot].push(it);
    }
  }
  const earn = {};
  for (const [k, [lo, hi]] of Object.entries(SHOP_EARN)) {
    const n = int(data.earn?.[k], lo, hi);
    if (n !== null) earn[k] = n;
  }
  const out = { items, earn };
  const g = int(data.groovePrice, 0, 999);
  if (g !== null) out.groovePrice = g;
  return out;
}

export class Live extends DurableObject {
  // text:<name> → { chunks, at }, text:<name>:<i> → a piece of it (names: grooves, games, units, songburner, radio, home, news, shop, videos, voice:<voice>)
  // takes:<voice> → [take ids], take:<voice>:<id> → the mp3's bytes
  // pics → { id: when uploaded }, pic:<id> → a picture's bytes (a JPEG), for the news or the homepage's photos
  // libaudio → { id: { at, size, chunks } }, libaudio:<id>:<i> → a piece of a Music Library recording
  // otfile → { <id>.<mp3|musicxml>: { at, size, chunks } }, otfile:<id>.<ext>:<i> → a piece of an Old Time Corner recording or sheet music
  async text(name) {
    const meta = await this.ctx.storage.get(`text:${name}`);
    if (!meta) return reply({ error: 'not published' }, 404);
    return new Response(await this.raw(name, meta), { headers: { ...liveHeaders('application/json'), 'Last-Modified': new Date(meta.at).toUTCString() } });
  }

  /* What is published under a name, as text ('' for nothing). */
  async raw(name, meta) {
    meta ||= await this.ctx.storage.get(`text:${name}`);
    if (!meta) return '';
    const parts = await this.ctx.storage.get([...Array(meta.chunks).keys()].map((i) => `text:${name}:${i}`));
    let text = '';
    for (let i = 0; i < meta.chunks; i++) text += parts.get(`text:${name}:${i}`) || '';
    return text;
  }

  async putText(name, text) {
    const old = await this.ctx.storage.get(`text:${name}`);
    const chunks = Math.ceil(text.length / CHUNK) || 1;
    const put = {};
    for (let i = 0; i < chunks; i++) put[`text:${name}:${i}`] = text.slice(i * CHUNK, (i + 1) * CHUNK);
    put[`text:${name}`] = { chunks, at: Date.now() };
    await this.ctx.storage.put(put);
    if (old && old.chunks > chunks) await this.ctx.storage.delete([...Array(old.chunks - chunks).keys()].map((i) => `text:${name}:${chunks + i}`));
    return reply({ ok: true, at: put[`text:${name}`].at });
  }

  /* The New and Updated marks (assets/fresh/stamps.js), kept under 'fresh'. */
  async fresh() {
    const d = cleanStamps(await this.ctx.storage.get('fresh'));
    return new Response(JSON.stringify(d), { headers: liveHeaders('application/json') });
  }

  async freshSet(changes) {
    const d = applyStamps(await this.ctx.storage.get('fresh'), changes);
    await this.ctx.storage.put('fresh', d);
    return reply(d);
  }

  /* What a publish opened: marked New. */
  async freshArrive(keys) {
    if (keys.length) await this.freshSet(keys.map((key) => ({ key, kind: 'new' })));
  }

  async pic(id) {
    const bytes = await this.ctx.storage.get(`pic:${id}`);
    if (!bytes) return reply({ error: 'not found' }, 404);
    // A picture's id names one upload, never changed after.
    return new Response(bytes, { headers: liveHeaders('image/jpeg', 'public, max-age=31536000, immutable') });
  }

  async putPic(id, bytes) {
    const pics = (await this.ctx.storage.get('pics')) || {};
    pics[id] = Date.now();
    await this.ctx.storage.put({ [`pic:${id}`]: bytes, pics });
    return reply({ ok: true, pic: `/api/live/pic/${id}.jpg` });
  }

  /* The news, the homepage, the museum, Help, the Hall of Fame or the courses (name), once every picture it shows (used) is
     uploaded. A picture none shows goes a week after it was uploaded (something still being
     written elsewhere may be about to use it). */
  async putMuseum(text, used) { return this.putWithPics('museum', text, used); }

  async putWithPics(name, text, used) {
    const pics = (await this.ctx.storage.get('pics')) || {};
    if (used.some((id) => !pics[id])) return reply({ error: 'a picture is not uploaded' }, 409);
    const res = await this.putText(name, text);
    const shown = new Set(used);
    for (const other of ['home', 'news', 'museum', 'help', 'fame', 'courses']) {
      if (other === name) continue;
      for (const m of (await this.raw(other)).matchAll(/\/api\/live\/pic\/([0-9a-f]{16,32})\.jpg/g)) shown.add(m[1]);
    }
    const gone = Object.keys(pics).filter((id) => !shown.has(id) && Date.now() - pics[id] > WEEK);
    if (gone.length) {
      for (const id of gone) delete pics[id];
      await this.ctx.storage.put('pics', pics);
      await this.ctx.storage.delete(gone.map((id) => `pic:${id}`));
    }
    return res;
  }

  /* A Music Library recording, or the bytes a Range asks for (one range: a-b, a-, -n). An
     upload's id names one file, never changed after. */
  async libAudio(id, range = '', head = false) { return this.blob('libaudio', id, 'audio/mpeg', range, head); }

  async putLibAudio(id, bytes) { return this.putBlob('libaudio', id, bytes, `/api/live/library/${id}.mp3`); }

  /* The Music Library, once every upload it plays (used) is here. An upload it doesn't play
     goes a week after it was uploaded (it may be about to be added back). */
  async putLibrary(text, used) { return this.putWithBlobs('library', text, 'libaudio', used, 'a recording is not uploaded'); }

  /* The Old Time Corner's tunes, once every recording and sheet music they use is here. */
  async putOldTime(text, used) { return this.putWithBlobs('oldtime', text, 'otfile', used, 'a file is not uploaded'); }

  /* An uploaded file kept in pieces (store → { id: { at, size, chunks } }, store:<id>:<i> → a
     piece), or the bytes a Range asks for (one range: a-b, a-, -n). An upload's id names one
     file, never changed after. Stores: libaudio (the Music Library), otfile (the Old Time Corner). */
  async blob(store, id, type, range = '', head = false) {
    const meta = ((await this.ctx.storage.get(store)) || {})[id];
    if (!meta) return reply({ error: 'not found' }, 404);
    const size = meta.size;
    const hdr = { ...liveHeaders(type, 'public, max-age=31536000, immutable'), 'Accept-Ranges': 'bytes' };
    const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    let start = 0, end = size - 1, status = 200;
    if (m && (m[1] || m[2]) && !(m[1] && m[2] && Number(m[2]) < Number(m[1]))) {
      start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
      end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
      if (start >= size) return new Response(null, { status: 416, headers: { ...hdr, 'Content-Range': `bytes */${size}` } });
      status = 206;
      hdr['Content-Range'] = `bytes ${start}-${end}/${size}`;
    }
    hdr['Content-Length'] = String(end - start + 1);
    if (head) return new Response(null, { status, headers: hdr });
    const first = Math.floor(start / CHUNK), last = Math.floor(end / CHUNK);
    const keys = [];
    for (let i = first; i <= last; i++) keys.push(`${store}:${id}:${i}`);
    const parts = await this.ctx.storage.get(keys);
    const out = new Uint8Array(end - start + 1);
    let at = 0;
    for (let i = first; i <= last; i++) {
      const c = new Uint8Array(parts.get(`${store}:${id}:${i}`) || new ArrayBuffer(0));
      const from = i === first ? start - i * CHUNK : 0;
      const to = i === last ? end - i * CHUNK + 1 : c.byteLength;
      out.set(c.subarray(from, to), at);
      at += to - from;
    }
    return new Response(out, { status, headers: hdr });
  }

  async putBlob(store, id, bytes, file) {
    const all = (await this.ctx.storage.get(store)) || {};
    const old = all[id];
    const u8 = new Uint8Array(bytes);
    const chunks = Math.ceil(u8.byteLength / CHUNK) || 1;
    const put = {};
    for (let i = 0; i < chunks; i++) put[`${store}:${id}:${i}`] = u8.slice(i * CHUNK, (i + 1) * CHUNK).buffer;
    all[id] = { at: Date.now(), size: u8.byteLength, chunks };
    put[store] = all;
    await this.ctx.storage.put(put);
    if (old && old.chunks > chunks) await this.ctx.storage.delete([...Array(old.chunks - chunks).keys()].map((i) => `${store}:${id}:${chunks + i}`));
    return reply({ ok: true, file });
  }

  /* Publishes name once every upload it uses (used) is in store. An upload it doesn't use
     goes a week after it was uploaded (it may be about to be put back). */
  async putWithBlobs(name, text, store, used, missing) {
    const all = (await this.ctx.storage.get(store)) || {};
    if (used.some((id) => !all[id])) return reply({ error: missing }, 409);
    const res = await this.putText(name, text);
    const keep = new Set(used);
    const gone = Object.keys(all).filter((id) => !keep.has(id) && Date.now() - all[id].at > WEEK);
    if (gone.length) {
      const keys = gone.flatMap((id) => [...Array(all[id].chunks).keys()].map((i) => `${store}:${id}:${i}`));
      for (const id of gone) delete all[id];
      await this.ctx.storage.put(store, all);
      for (let i = 0; i < keys.length; i += 100) await this.ctx.storage.delete(keys.slice(i, i + 100));
    }
    return res;
  }

  async takeIds(voice) {
    return reply({ takes: (await this.ctx.storage.get(`takes:${voice}`)) || [] });
  }

  async take(voice, id) {
    const bytes = await this.ctx.storage.get(`take:${voice}:${id}`);
    if (!bytes) return reply({ error: 'not found' }, 404);
    // A take's id names one recording, never changed after.
    return new Response(bytes, { headers: liveHeaders('audio/mpeg', 'public, max-age=31536000, immutable') });
  }

  async putTake(voice, id, bytes) {
    const ids = (await this.ctx.storage.get(`takes:${voice}`)) || [];
    if (!ids.includes(id)) ids.push(id);
    await this.ctx.storage.put({ [`take:${voice}:${id}`]: bytes, [`takes:${voice}`]: ids });
    return reply({ ok: true });
  }

  /* list: { label, patterns: { id: [{ take, speed, bpm, key?, as?, style?, tempo?, lead? }] }, cues: { id: [{ take, speed, bpm }] }, units? }
     Every take it names must be uploaded already. */
  async putVoice(voice, text) {
    let list;
    try { list = JSON.parse(text); } catch { return reply({ error: 'not JSON' }, 400); }
    const have = new Set((await this.ctx.storage.get(`takes:${voice}`)) || []);
    const used = new Set();
    const missing = [];
    const files = (groups) => {
      const out = {};
      for (const [id, options] of Object.entries(groups && typeof groups === 'object' ? groups : {})) {
        if (!Array.isArray(options)) continue;
        out[id] = options.filter((o) => o && TAKE.test(o.take || '')).map((o) => {
          if (!have.has(o.take)) missing.push(o.take);
          used.add(o.take);
          const entry = { file: `/api/live/voice/${voice}/${o.take}.mp3`, speed: String(o.speed || ''), bpm: Number(o.bpm) || 0 };
          if (o.as === 'bum') entry.as = 'bum';
          // The voice a rhythm take is in (normal, robot...), from the recorder's list.
          if (typeof o.style === 'string' && /^[a-z0-9-]{1,24}$/.test(o.style)) entry.style = o.style;
          if (typeof o.key === 'number') entry.key = o.key;
          // How the take really kept the beat (assets/sounds/timing.js).
          if (typeof o.tempo === 'number' && o.tempo > 20 && o.tempo < 300) entry.tempo = o.tempo;
          if (typeof o.lead === 'number' && o.lead > 0 && o.lead < 1) entry.lead = o.lead;
          return entry;
        });
      }
      return out;
    };
    const spec = { label: String(list.label || voice).slice(0, 80), patterns: files(list.patterns), cues: files(list.cues) };
    if (missing.length) return reply({ error: 'takes not uploaded', missing }, 409);
    await this.putText(`voice:${voice}`, JSON.stringify(spec));
    if (Array.isArray(list.units) && list.units.every((u) => u && typeof u.id === 'string')) {
      await this.putText('units', JSON.stringify({ units: list.units }));
    }
    const gone = [...have].filter((id) => !used.has(id));
    if (gone.length) {
      await this.ctx.storage.put(`takes:${voice}`, [...used]);
      for (let i = 0; i < gone.length; i += 100) await this.ctx.storage.delete(gone.slice(i, i + 100).map((id) => `take:${voice}:${id}`));
    }
    return reply({ ok: true, takes: used.size, deleted: gone.length });
  }

  /* Page feedback (feedbackPost, feedbackStudio), in the object named "feedback":
     fb:<id> → { id, at, path, part, message, name, who, read }; ids sort by time.
     fbwho:<who> → { times: [the last day's sends], until: blocked until (Infinity: for good) }
     fbkey → the key the senders' IPs are hashed with.
     fbn → how many fb: there are, so a new message needn't list the inbox to keep it to FB_KEEP
       (every row listed is a row read, and the free plan allows only so many a day). */
  async fbCount() {
    const n = await this.ctx.storage.get('fbn');
    return typeof n === 'number' ? n : (await this.ctx.storage.list({ prefix: 'fb:' })).size;
  }

  async fbWho(ip) {
    let key = await this.ctx.storage.get('fbkey');
    if (!key) {
      key = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('');
      await this.ctx.storage.put('fbkey', key);
    }
    return (await sha256(key + '|' + ip)).slice(0, 24);
  }

  async fbAdd(ip, { path, part, message, name }, now = Date.now()) {
    const who = await this.fbWho(ip);
    const seen = (await this.ctx.storage.get(`fbwho:${who}`)) || { times: [], until: 0 };
    if (seen.until > now) return false;
    // The day's sends are kept through a pause, so a pause doesn't start the day's count again.
    seen.times = seen.times.filter((t) => now - t < DAY);
    seen.times.push(now);
    if (seen.times.length > FB_DAY_MAX || seen.times.filter((t) => now - t < FB_WINDOW).length > FB_MAX) {
      seen.until = now + FB_BLOCK;
      await this.ctx.storage.put(`fbwho:${who}`, seen);
      return false;
    }
    // Ids sort in the order messages came, even two in one millisecond.
    const t = this.fbLast = Math.max(now, (this.fbLast || 0) + 1);
    const id = t.toString(36).padStart(9, '0') + [...crypto.getRandomValues(new Uint8Array(4))].map((b) => b.toString(36)).join('').slice(0, 6).padEnd(6, '0');
    let n = (await this.fbCount()) + 1;
    await this.ctx.storage.put({ [`fbwho:${who}`]: seen, [`fb:${id}`]: { id, at: now, path, part, message, name, who, read: false }, fbn: n });
    if (n > FB_KEEP) {
      // Only the oldest ones over the limit are read, to drop them.
      const old = await this.ctx.storage.list({ prefix: 'fb:', limit: n - FB_KEEP });
      await this.fbDrop([...old.keys()]);
      n -= old.size;
      await this.ctx.storage.put('fbn', n);
    }
    return true;
  }

  async fbItems() {
    return [...(await this.ctx.storage.list({ prefix: 'fb:' })).values()];
  }

  /* Who sent a message stays in here: the studio sees messages without it. */
  async fbAll(now = Date.now()) {
    const items = (await this.fbItems()).reverse().map(({ who, ...item }) => item);
    // The inbox is listed whole here anyway, so the count is put right if it ever drifted.
    if ((await this.ctx.storage.get('fbn')) !== items.length) await this.ctx.storage.put('fbn', items.length);
    const senders = await this.ctx.storage.list({ prefix: 'fbwho:' });
    const blocked = [...senders.values()].filter((s) => s.until > now).length;
    // A sender who is neither blocked nor sent anything today needn't be remembered.
    await this.fbDrop([...senders].filter(([, s]) => s.until <= now && !s.times.some((t) => now - t < DAY)).map(([k]) => k));
    return { items, blocked };
  }

  async fbDrop(keys) {
    for (let i = 0; i < keys.length; i += 100) await this.ctx.storage.delete(keys.slice(i, i + 100));
  }

  async fbCounts() {
    const counts = {};
    for (const f of await this.fbItems()) if (!f.read) counts[f.part] = (counts[f.part] || 0) + 1;
    return counts;
  }

  async fbRead(ids) {
    for (let i = 0; i < ids.length; i += 100) {
      const got = await this.ctx.storage.get(ids.slice(i, i + 100).map((id) => `fb:${id}`));
      const put = {};
      for (const [k, f] of got) if (!f.read) put[k] = { ...f, read: true };
      if (Object.keys(put).length) await this.ctx.storage.put(put);
    }
  }

  async fbDelete(id) {
    if (!(await this.ctx.storage.get(`fb:${id}`))) return;
    const n = await this.fbCount();
    await this.ctx.storage.delete(`fb:${id}`);
    await this.ctx.storage.put('fbn', Math.max(0, n - 1));
  }

  async fbBlock(id) {
    const f = await this.ctx.storage.get(`fb:${id}`);
    if (!f) return 0;
    await this.ctx.storage.put(`fbwho:${f.who}`, { times: [], until: Infinity });
    const items = await this.fbItems();
    const gone = items.filter((x) => x.who === f.who).map((x) => `fb:${x.id}`);
    await this.fbDrop(gone);
    await this.ctx.storage.put('fbn', items.length - gone.length);
    return gone.length;
  }

  async fbUnblockAll() {
    await this.fbDrop([...(await this.ctx.storage.list({ prefix: 'fbwho:' })).keys()]);
  }

  /* Site counts (countPost, /studio/api/stats/all), in the object named "stats":
     st:<YYYY-MM-DD> → that day's counts (a blank stDay()), kept ST_KEEP days;
     mo:<YYYY-MM> → the counts of the month's days that are older than that, added up.
     Only counts: no sender or address ever reaches here, and a note's time (countPost batches
     them) only says which day it goes in; it is never kept. */
  async stAdd(note, now = Date.now()) {
    return this.stAddAll([{ ...note, at: now }]);
  }

  /* A batch of notes (countPost sends them so), each with when it was sent: a read and a write
     of each day's tallies for the whole batch. */
  async stAddAll(notes) {
    const days = new Map();
    for (const n of notes) {
      const day = today(Number(n.at) || Date.now());
      if (!days.has(day)) days.set(day, []);
      days.get(day).push(n);
    }
    for (const [day, list] of days) {
      const d = { ...stDay(), ...(await this.ctx.storage.get(`st:${day}`)) };
      for (const n of list) stBump(d, n);
      await this.ctx.storage.put(`st:${day}`, d);
    }
    const last = [...days.keys()].sort().pop();
    if (last && this.stDayDone !== last) {
      this.stDayDone = last;
      await this.stFold(last);
    }
  }

  /* Days older than ST_KEEP become their month's totals. */
  async stFold(day) {
    const cut = new Date(Date.parse(day + 'T12:00:00Z') - ST_KEEP * 86400e3).toISOString().slice(0, 10);
    const old = [...(await this.ctx.storage.list({ prefix: 'st:', end: `st:${cut}` }))];
    if (!old.length) return;
    const months = {};
    for (const [k, d] of old) {
      const m = k.slice(3, 10);
      months[m] ||= stMerge(stDay(), (await this.ctx.storage.get(`mo:${m}`)) || {});
      stMerge(months[m], d);
    }
    await this.ctx.storage.put(Object.fromEntries(Object.entries(months).map(([m, d]) => [`mo:${m}`, d])));
    for (let i = 0; i < old.length; i += 100) await this.ctx.storage.delete(old.slice(i, i + 100).map(([k]) => k));
  }

  async stAll() {
    const strip = (map, n) => Object.fromEntries([...map].map(([k, d]) => [k.slice(n), d]));
    return { days: strip(await this.ctx.storage.list({ prefix: 'st:' }), 3), months: strip(await this.ctx.storage.list({ prefix: 'mo:' }), 3) };
  }

  /* Leaderboards (scoresApi), in the object named "scores":
     lb:<board> → { day, today: [entries], all: [entries] }, best first, TOP of each; an entry is
       { id, i (initials), icon, s (score), at, who, kyle (true: sent with Kyle's sign-in) }. Today's list starts again each day (today()).
     lbwho:<who> → recent sends, to slow a flood (LB_MAX in LB_WINDOW); lboff → Kyle turned them off;
     lbgames → the games whose boards are off in Game options (games/options.js's boardsOff).
     A sender is known only by the keyed hash fbWho makes (its key is this object's own), never
     shown, not even to the studio. */
  async lbBoard(board, now = Date.now()) {
    const day = today(now);
    const b = (await this.ctx.storage.get(`lb:${board}`)) || { day, today: [], all: [] };
    if (b.day !== day) { b.day = day; b.today = []; }
    return b;
  }

  /* Whether a board is off: all of them are, or its game's are. */
  async lbOff(board) {
    const got = await this.ctx.storage.get(['lboff', 'lbgames']);
    return !!got.get('lboff') || (got.get('lbgames') || []).includes(BOARDS[board]?.gameId);
  }

  async lbRead(board, now = Date.now()) {
    if (await this.lbOff(board)) return { off: true };
    const b = await this.lbBoard(board, now);
    const shown = (list) => list.map((e) => ({ id: e.id, i: e.i, icon: e.icon, s: e.s, ...(isKyles(e) ? { kyle: true } : {}) }));
    return { today: shown(b.today), all: shown(b.all) };
  }

  /* Every board that's on, as High Scores shows them. */
  async lbShown(now = Date.now()) {
    const got = await this.ctx.storage.get(['lboff', 'lbgames']);
    if (got.get('lboff')) return { off: true };
    const off = got.get('lbgames') || [];
    const ids = Object.keys(BOARDS).filter((board) => !off.includes(BOARDS[board].gameId));
    const boards = {};
    await Promise.all(ids.map(async (board) => { boards[board] = await this.lbRead(board, now); }));
    return { boards };
  }

  async lbAdd(ip, board, { i, icon, s, kyle }, now = Date.now()) {
    if (await this.lbOff(board)) return { off: true };
    const who = await this.fbWho(ip);
    const times = ((await this.ctx.storage.get(`lbwho:${who}`)) || []).filter((t) => now - t < LB_WINDOW);
    if (times.length >= LB_MAX) return { busy: true };
    times.push(now);
    const b = await this.lbBoard(board, now);
    const id = now.toString(36) + [...crypto.getRandomValues(new Uint8Array(4))].map((x) => x.toString(36)).join('').slice(0, 6).padEnd(6, '0');
    const entry = { id, i, icon, s, at: now, who, ...(kyle ? { kyle: true } : {}) };
    const add = (list) => {
      const at = placeOf(board, list, s);
      if (at < 0) return 0;
      list.splice(at, 0, entry);
      list.length = Math.min(list.length, TOP);
      return at + 1;
    };
    const placed = { today: add(b.today), all: add(b.all) };
    const put = { [`lbwho:${who}`]: times };
    if (placed.today || placed.all) put[`lb:${board}`] = b;
    await this.ctx.storage.put(put);
    return { placed, id: placed.today || placed.all ? id : null, ...(await this.lbRead(board, now)) };
  }

  /* Every board as the studio sees it (no senders), whether they're off, and the games whose are. */
  async lbAll(now = Date.now()) {
    const boards = {};
    for (const board of Object.keys(BOARDS)) {
      const b = await this.lbBoard(board, now);
      const shown = (list) => list.map(({ who, kyle, ...e }) => ({ ...e, ...(isKyles({ ...e, kyle }) ? { kyle: true } : {}) }));
      boards[board] = { day: b.day, today: shown(b.today), all: shown(b.all) };
    }
    // A sender with nothing sent lately needn't be remembered.
    const senders = await this.ctx.storage.list({ prefix: 'lbwho:' });
    await this.fbDrop([...senders].filter(([, t]) => !t.some((x) => now - x < LB_WINDOW)).map(([k]) => k));
    return { off: !!(await this.ctx.storage.get('lboff')), games: (await this.ctx.storage.get('lbgames')) || [], boards };
  }

  async lbDelete(board, id, now = Date.now()) {
    const b = await this.lbBoard(board, now);
    const n = b.today.length + b.all.length;
    b.today = b.today.filter((e) => e.id !== id);
    b.all = b.all.filter((e) => e.id !== id);
    if (b.today.length + b.all.length !== n) await this.ctx.storage.put(`lb:${board}`, b);
    return n - b.today.length - b.all.length;
  }

  async lbClear(board) {
    await this.ctx.storage.delete(`lb:${board}`);
  }

  async lbSetOff(off) {
    if (off) await this.ctx.storage.put('lboff', true);
    else await this.ctx.storage.delete('lboff');
  }

  async lbSetGames(ids) {
    const list = [...new Set(ids)].filter((id) => Object.values(BOARDS).some((b) => b.gameId === id));
    if (list.length) await this.ctx.storage.put('lbgames', list);
    else await this.ctx.storage.delete('lbgames');
  }
}

async function sha256(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export class Box extends DurableObject {
  // page: { iv, ct, token } as published; ct is split into chunks of stored text.
  async read() {
    const meta = await this.ctx.storage.get('meta');
    if (!meta) return reply({ error: 'not found' }, 404);
    const parts = await this.ctx.storage.get([...Array(meta.chunks).keys()].map((i) => `page:${i}`));
    let ct = '';
    for (let i = 0; i < meta.chunks; i++) ct += parts.get(`page:${i}`) || '';
    return reply({ iv: meta.iv, ct, at: meta.at });
  }

  async publish(text) {
    let page;
    try { page = JSON.parse(text); } catch { return reply({ error: 'bad page' }, 400); }
    if (typeof page.iv !== 'string' || typeof page.ct !== 'string' || !/^[0-9a-f]{64}$/.test(page.token || '')) return reply({ error: 'bad page' }, 400);
    const old = await this.ctx.storage.get('meta');
    const chunks = Math.ceil(page.ct.length / CHUNK) || 1;
    const put = {};
    for (let i = 0; i < chunks; i++) put[`page:${i}`] = page.ct.slice(i * CHUNK, (i + 1) * CHUNK);
    put.meta = { iv: page.iv, chunks, token: page.token, at: Date.now() };
    await this.ctx.storage.put(put);
    if (old && old.chunks > chunks) await this.ctx.storage.delete([...Array(old.chunks - chunks).keys()].map((i) => `page:${chunks + i}`));
    return reply({ ok: true });
  }

  async add(token, text) {
    let r;
    try { r = JSON.parse(text); } catch { return reply({ error: 'bad result' }, 400); }
    if (!r || typeof r.iv !== 'string' || typeof r.ct !== 'string') return reply({ error: 'bad result' }, 400);
    /* A result for no box, or with the wrong token, is let go with the same answer as one kept:
       a different answer would tell someone trying codes that they had found a real one. Only
       the code's own device has the token, so a real student's results are never let go. */
    const meta = await this.ctx.storage.get('meta');
    if (!meta || meta.token !== await sha256(token)) return reply({ ok: true });
    const count = (await this.ctx.storage.get('count')) || 0;
    if (count >= MAX_RESULTS) return reply({ error: 'full' }, 507);
    const key = `r:${String(Date.now()).padStart(15, '0')}:${crypto.randomUUID().slice(0, 8)}`;
    await this.ctx.storage.put({ [key]: { iv: r.iv, ct: r.ct, ...(r.z === 0 ? { z: 0 } : {}) }, count: count + 1 });
    return reply({ ok: true });
  }

  async results() {
    const list = await this.ctx.storage.list({ prefix: 'r:' });
    return reply({ results: [...list.values()] });
  }

  async clear() {
    await this.ctx.storage.deleteAll();
    return reply({ ok: true });
  }
}

// ---- Song Burner's cloud copy -------------------------------------------------

/* One private library per tester, for the closed beta. A separate Cloudflare Access
   application (SONGBURNER_AUD) guards /songburner/account/ and /api/songburner/, and only
   invited email addresses can sign in. Every request is checked here too.

   The library is the same thing as a backup file: { tabs, order }. The browser merges its
   copy with this one (see songburner/host.js) and sends the result back; this side only
   stores it, with a version number so two devices never write over each other unseen.
   The Durable Object is named by a hash of the email address, and the address itself is
   not stored.

   GET    /api/songburner/me        who is signed in              { email }
   GET    /api/songburner/library   the stored library            { version, at, library }
   PUT    /api/songburner/library   replace it; If-Match: version { version, at } or 409
   DELETE /api/songburner/library   delete the cloud copy
   GET    /api/songburner/dashboard turn the dashboard feed on    { feed } (the same link each time)
   POST   /api/songburner/dashboard a new feed link; the old stops { feed }
   DELETE /api/songburner/dashboard turn the feed off
   PUT    /api/songburner/dashboard where the songs stand now     { on } (stored only while on;
                                     with X-SB-Probe: 1, only says whether the feed is on)
   GET    /api/songburner/feed/:hash/:key   the feed itself, no sign-in: the key is the lock

   THE DASHBOARD FEED. Kyle's second-screen dashboard (a page on his PC, outside this site)
   shows the Fridge and the Counter. The scores are worked out in the app, on the device, so
   the app sends a small snapshot after every sync (each song's score, heat and rate, nothing
   else; never a lyric) and the feed walks it forward a night at a time to today, with the
   same rules as scoreFromAttempts in songburner/src/Code.gs. A tester who never turns the
   feed on stores nothing. */

const MAX_LIBRARY = 24 * 1024 * 1024;

/* SONG BURNER'S OWN SESSION COOKIE.
   Access guards /songburner/account/, the page Sign in lands on. When a request reaches it,
   Access has just checked who it is, so the Worker hands the browser a session cookie of its
   own, signed here and sent to /api/songburner/ (the API) and to /songburner/ (the app's pages,
   see songBurnerGate): the same value under two paths, so it goes nowhere else on the site.
   Why: every Access application on this domain shares one CF_Authorization cookie, so a
   browser also signed in to the studio could arrive at /api/songburner/ carrying the
   studio's token. Access answered with a redirect the app cannot follow, and the app looked
   signed out. */
const SB_COOKIE = 'sb_session';
const SB_DAYS = 30;

async function sbKey(env) {
  const raw = await env.VAULTS.get(env.VAULTS.idFromName('songburner-signing-key')).signingKey();
  return crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/* A cookie for email, good for SB_DAYS. `since` (seconds) is when Access signed them in: the
   removal check (Vault.allowed) goes by that, not by when the cookie was made, so a sign-in
   Access gave out before Kyle removed a tester can't buy a fresh cookie afterwards. */
export async function sbMint(env, email, since = Math.floor(Date.now() / 1000)) {
  const body = JSON.stringify({ e: email, x: Math.floor(Date.now() / 1000) + SB_DAYS * 86400, i: since });
  const payload = b64url(new TextEncoder().encode(body));
  const sig = await crypto.subtle.sign('HMAC', await sbKey(env), new TextEncoder().encode(payload));
  return payload + '.' + b64url(sig);
}

/** The email in a valid Song Burner session cookie and when it was made (seconds), or null. */
async function sbSession(request, env) {
  const m = /(?:^|;\s*)sb_session=([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)/.exec(request.headers.get('Cookie') || '');
  if (!m) return null;
  try {
    const ok = await crypto.subtle.verify('HMAC', await sbKey(env), b64(m[2]), new TextEncoder().encode(m[1]));
    if (!ok) return null;
    const body = part(m[1]);
    if (typeof body.e !== 'string' || !(body.x > Date.now() / 1000)) return null;
    // Cookies made before `i` was added were dated from when they were made.
    const iat = typeof body.i === 'number' ? body.i : body.x - SB_DAYS * 86400;
    return { email: body.e, iat, token: m[1] + '.' + m[2], exp: body.x };
  } catch (e) {
    return null;
  }
}
const SB_PATHS = ['/api/songburner/', '/songburner/'];
function sbCookie(value, maxAge, path = SB_PATHS[0]) {
  return `${SB_COOKIE}=${value}; Path=${path}; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
}
/** Sets (or, with maxAge 0, clears) the session cookie on both of its paths. */
function sbCookies(res, value, maxAge) {
  for (const path of SB_PATHS) res.headers.append('Set-Cookie', sbCookie(value, maxAge, path));
  return res;
}

/* THE APP IS FOR SIGNED-IN TESTERS ONLY (beta 1.08). The app's pages (/songburner/ and
   /songburner/backup/) are served only with a valid session cookie whose tester has not been
   removed in the studio. Everyone else gets the sign-in page, songburner/gate/, with status 401
   so the app's offline copy (sw.js) never keeps it. The scripts, fonts and icons stay plain
   files: the code is public on GitHub anyway, and nothing in them is anyone's data.
   No-cache on the app's pages, so a browser always comes back here before reusing one. */
const SB_GATED = /^\/songburner\/(index\.html)?$|^\/songburner\/backup\/(index\.html)?$/;

export async function songBurnerGate(request, env) {
  let ok = false;
  if (env.SONGBURNER_AUD && env.VAULTS) {
    const who = await sbSession(request, env);
    if (who) {
      const vault = env.VAULTS.get(env.VAULTS.idFromName('songburner:' + await sha256(who.email)));
      ok = await vault.allowed(who.iat);
    }
  }
  if (ok) {
    const res = await env.ASSETS.fetch(request);
    const out = new Response(res.body, res);
    out.headers.set('Cache-Control', 'private, no-cache');
    return out;
  }
  const page = await env.ASSETS.fetch(new Request(new URL('/songburner/gate/', request.url)));
  const out = new Response(page.body, { status: 401, headers: page.headers });
  out.headers.set('Cache-Control', 'no-store');
  out.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return out;
}

/** The sign-in landing page. Behind Access, so a valid token here starts a session.
    X-SB-Signin says how it went, as a short code the page shows if sign-in fails:
    ok, off, page (the page itself did not load), no-token (Access sent nothing),
    bad-token (a token, but not for this application), no-email, removed (Kyle removed this
    tester in the studio after Access signed them in: Access keeps a sign-in it gave out until
    it runs out, even once the address is off the policy). */
async function songBurnerSignIn(request, env) {
  // a plain GET, so the asset never comes back as a 304 with no page to put the cookie on
  const page = await env.ASSETS.fetch(new Request(new URL('/songburner/account/', request.url)));
  const done = async (code, token) => {
    const res = new Response(page.body, page);
    if (token) sbCookies(res, token, SB_DAYS * 86400);
    res.headers.set('X-SB-Signin', code);
    res.headers.set('Cache-Control', 'no-store');
    return res;
  };
  if (!env.SONGBURNER_AUD || !env.VAULTS) return done('off');
  if (!page.ok) return done('page');
  if (!request.headers.get('Cf-Access-Jwt-Assertion')) return done('no-token');
  const who = await accessToken(request, env, env.SONGBURNER_AUD);
  if (!who) return done('bad-token');
  const email = typeof who.email === 'string' ? who.email.trim().toLowerCase() : '';
  if (!email) return done('no-email');
  const since = Number(who.iat) || 0;
  const vault = env.VAULTS.get(env.VAULTS.idFromName('songburner:' + await sha256(email)));
  if (!(await vault.allowed(since))) return done('removed');
  return done('ok', await sbMint(env, email, since));
}

async function songBurnerApi(request, env, path, ctx) {
  if (!env.SONGBURNER_AUD || !env.VAULTS) return reply({ error: 'not set up' }, 503);
  const method = request.method;
  if (path === 'signout' && method === 'POST') {
    return sbCookies(reply({ ok: true }), '', 0);
  }
  if (path === 'apply') return betaApply(request, env, ctx);
  // The session cookie, or an Access token while /api/songburner/ is still behind Access too.
  const feed = /^feed\/([0-9a-f]{64})\/([A-Za-z0-9_-]{16,100})$/.exec(path);
  if (feed) return dashFeed(request, env, feed[1], feed[2]);
  let who = await sbSession(request, env);
  if (!who) {
    const t = await accessToken(request, env, env.SONGBURNER_AUD);
    const e = t && typeof t.email === 'string' ? t.email.trim().toLowerCase() : '';
    who = e ? { email: e, iat: Number(t.iat) || 0 } : null;
  }
  if (!who) return reply({ error: 'sign in' }, 401);
  const email = who.email;
  const hash = await sha256(email);
  const vault = env.VAULTS.get(env.VAULTS.idFromName('songburner:' + hash));
  // Removed from the studio: sessions made before that are over.
  if (!(await vault.allowed(who.iat))) return reply({ error: 'sign in' }, 401);
  const later = (p) => { if (ctx) ctx.waitUntil(p.catch(() => {})); };
  const roster = sbRoster(env);
  if (path === 'me' && method === 'GET') {
    later(roster.seen(hash, email));
    /* A tester signed in before the app's pages needed the cookie has it only under
       /api/songburner/: give it to /songburner/ too, for what is left of the session. */
    const res = reply({ email });
    if (who.token) {
      const left = Math.floor(who.exp - Date.now() / 1000);
      if (left > 0) res.headers.append('Set-Cookie', sbCookie(who.token, left, SB_PATHS[1]));
    }
    return res;
  }
  if (path === 'dashboard') return dashSetup(request, vault, hash, method);
  if (path !== 'library') return reply({ error: 'not found' }, 404);
  if (method === 'GET') {
    // A tester the roster has no numbers for yet (signed up before it existed) gets them now.
    later(roster.seen(hash, email).then((fresh) => fresh && vault.stats().then((st) => st && roster.note(hash, email, st))));
    return vault.read();
  }
  if (method === 'DELETE') {
    later(roster.forget(hash));
    return vault.clear();
  }
  if (method === 'PUT') {
    if (Number(request.headers.get('Content-Length')) > MAX_LIBRARY * 4) return reply({ error: 'too big' }, 413);
    const text = await request.text();
    if (text.length > MAX_LIBRARY) return reply({ error: 'too big' }, 413);
    let lib;
    try { lib = JSON.parse(text); } catch { return reply({ error: 'bad library' }, 400); }
    if (!lib || typeof lib.tabs !== 'object' || !Array.isArray(lib.order)) return reply({ error: 'bad library' }, 400);
    const base = Number(request.headers.get('If-Match') || '0');
    const res = await vault.write(text, Number.isFinite(base) ? base : -1);
    if (res.ok) later(roster.note(hash, email, libraryStats(lib, text.length)));
    return res;
  }
  return reply({ error: 'method not allowed' }, 405);
}

/* APPLY FOR THE BETA. Anyone can ask, with an email and a yes to "13 or older". The request is
   kept in the roster Vault for the studio's Testers tab, and, once Email Routing is on, mailed
   to Kyle: a send_email binding named BETA_MAIL, BETA_FROM (the site's address, in
   wrangler.jsonc) and BETA_TO (his verified inbox, a secret in the Worker's settings, never in
   this repo).
   No sign-in, so it is held to a few a day from one place and a few hundred waiting. */
const EMAIL_RE = /^[^\s@<>",;]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;

async function betaApply(request, env, ctx) {
  if (request.method !== 'POST') return reply({ error: 'method not allowed' }, 405);
  if (Number(request.headers.get('Content-Length')) > 2048) return reply({ error: 'too big' }, 413);
  let body;
  try { body = JSON.parse(await request.text()); } catch { return reply({ error: 'bad request' }, 400); }
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (body?.age13 !== true) return reply({ error: 'age' }, 400);
  if (email.length > 254 || !EMAIL_RE.test(email)) return reply({ error: 'email' }, 400);
  const from = await sha256('beta-ip:' + (request.headers.get('CF-Connecting-IP') || ''));
  const roster = sbRoster(env);
  const hash = await sha256(email);
  const res = await roster.apply(hash, email, from);
  if (res === 'busy') return reply({ error: 'busy' }, 429);
  if (res === 'new' && ctx) {
    // How the email went is kept on the request, so the studio can show it.
    const missing = ['BETA_MAIL', 'BETA_TO', 'BETA_FROM'].filter((k) => !env[k]);
    ctx.waitUntil((missing.length ? Promise.reject(new Error('not set up: ' + missing.join(', ')))
      : betaMail(env, email))
      .then(() => 'sent', (e) => 'failed: ' + String((e && e.message) || e).slice(0, 300))
      .then((mail) => roster.markMail(hash, mail)).catch(() => {}));
  }
  return reply({ ok: true });
}

function betaMail(env, email) {
  const raw = [
    `From: Song Burner <${env.BETA_FROM}>`,
    `To: <${env.BETA_TO}>`,
    'Subject: Song Burner beta request',
    `Message-ID: <${crypto.randomUUID()}@${env.BETA_FROM.split('@')[1]}>`,
    `Date: ${new Date().toUTCString()}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    '',
    `${email} asked to join the Song Burner beta and says they are 13 or older.`,
    '',
    'Approve them in the studio: Song Burner > Testers.',
    ''
  ].join('\r\n');
  return env.BETA_MAIL.send(new EmailMessage(env.BETA_FROM, env.BETA_TO, raw));
}

// ---- Email bulletin ------------------------------------------------------------

/* THE EMAIL BULLETIN. Grown-ups sign up on the homepage with an email and, if they like, a name;
   nothing else is asked or kept. The list lives at Buttondown (buttondown.com), which mails the
   confirming link (double opt-in), puts an unsubscribe link in every bulletin, and sends them.
   The site keeps no copy: the studio reads and changes the list through Buttondown's API.
   BUTTONDOWN_API_KEY is a Worker secret, never in this repo; without it signing up answers 503.

   POST   /api/bulletin/signup                 { email, name? }      anyone (BULLETIN_LIMIT per address)
   GET    /studio/api/bulletin/subscribers     the list               Kyle, through Cloudflare Access
   DELETE /studio/api/bulletin/subscribers/:e  take one off           Kyle
   GET    /studio/api/bulletin/emails          bulletins sent         Kyle
   POST   /studio/api/bulletin/test            { subject, body } to Kyle's own address only
   POST   /studio/api/bulletin/send            { subject, body } to everyone confirmed */
const BD_API = 'https://api.buttondown.com/v1';
const MAX_NAME = 80;
const MAX_SUBJECT = 200;
const MAX_BODY = 100 * 1024;

async function bd(env, path, init = {}) {
  const res = await fetch(BD_API + path, { ...init, headers: { Authorization: 'Token ' + env.BUTTONDOWN_API_KEY,
    'Content-Type': 'application/json', ...(init.headers || {}) } });
  const j = res.status === 204 ? null : await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, j };
}

function bdError(r) {
  const j = r.j || {};
  const d = j.detail;
  const msg = typeof d === 'string' ? d : Array.isArray(d) ? d.map((x) => x && (x.msg || x.message) || '').join(' ')
    : typeof j.message === 'string' ? j.message : '';
  return 'Buttondown: ' + (msg || 'error ' + r.status).slice(0, 300);
}

export async function bulletinSignup(request, env) {
  if (request.method !== 'POST') return reply({ error: 'method not allowed' }, 405);
  if (!env.BUTTONDOWN_API_KEY) return reply({ error: 'not set up' }, 503);
  if (Number(request.headers.get('Content-Length')) > 2048) return reply({ error: 'too big' }, 413);
  const text = await request.text();
  if (text.length > 2048) return reply({ error: 'too big' }, 413);
  let body;
  try { body = JSON.parse(text); } catch { return reply({ error: 'bad request' }, 400); }
  // A box people can't see: only a robot fills it in. It is told all went well.
  if (body?.website) return reply({ ok: true });
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (email.length > 254 || !EMAIL_RE.test(email)) return reply({ error: 'email' }, 400);
  const name = typeof body?.name === 'string' ? body.name.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, MAX_NAME) : '';
  const ip = request.headers.get('CF-Connecting-IP') || '';
  if (env.BULLETIN_LIMIT && !(await env.BULLETIN_LIMIT.limit({ key: ip })).success) return reply({ error: 'busy' }, 429);
  const r = await bd(env, '/subscribers', { method: 'POST',
    body: JSON.stringify({ email_address: email, ...(name ? { metadata: { name } } : {}) }) });
  /* Already on the list: the same answer, so the form can't be used to find out who is.
     Buttondown says no to an address it thinks is fake. */
  if (r.ok || r.status === 409 || (r.status === 400 && /already|exists/i.test(JSON.stringify(r.j || '')))) return reply({ ok: true });
  if (r.status === 400 || r.status === 422) return reply({ error: 'email' }, 400);
  if (r.status === 429) return reply({ error: 'busy' }, 429);
  return reply({ error: 'server error' }, 502);
}

const SHOWN_TYPES = new Set(['regular', 'unactivated', 'unsubscribed', 'undeliverable', 'complained', 'removed', 'blocked']);

export async function bulletinStudio(request, env, path, me) {
  if (!env.BUTTONDOWN_API_KEY) return reply({ error: 'BUTTONDOWN_API_KEY is not set in the Worker’s settings.' }, 503);
  const method = request.method;
  if (path === 'subscribers' && method === 'GET') {
    const out = [];
    for (let page = 1; page <= 50; page++) {
      const r = await bd(env, '/subscribers?ordering=-creation_date&page=' + page);
      if (!r.ok) return reply({ error: bdError(r) }, 502);
      for (const s of r.j?.results || []) {
        if (!SHOWN_TYPES.has(s.type)) continue;
        out.push({ email: s.email_address, name: String(s.metadata?.name || '').slice(0, MAX_NAME),
          status: s.type, since: s.creation_date });
      }
      if (!r.j?.next) break;
    }
    return reply({ subscribers: out });
  }
  const one = /^subscribers\/(.+)$/.exec(path);
  if (one && method === 'DELETE') {
    const email = decodeURIComponent(one[1]).trim().toLowerCase();
    if (!EMAIL_RE.test(email)) return reply({ error: 'email' }, 400);
    const r = await bd(env, '/subscribers/' + encodeURIComponent(email), { method: 'DELETE' });
    if (!r.ok && r.status !== 404) return reply({ error: bdError(r) }, 502);
    return reply({ ok: true });
  }
  if (path === 'emails' && method === 'GET') {
    const r = await bd(env, '/emails?ordering=-creation_date');
    if (!r.ok) return reply({ error: bdError(r) }, 502);
    const emails = (r.j?.results || []).filter((e) => e.status !== 'draft' && e.status !== 'deleted')
      .slice(0, 50).map((e) => ({ subject: e.subject, status: e.status, date: e.publish_date || e.creation_date }));
    return reply({ emails });
  }
  if ((path === 'test' || path === 'send') && method === 'POST') {
    let body;
    try { body = JSON.parse(await request.text()); } catch { return reply({ error: 'bad request' }, 400); }
    const subject = typeof body?.subject === 'string' ? body.subject.trim() : '';
    const words = typeof body?.body === 'string' ? body.body.trim() : '';
    if (!subject || subject.length > MAX_SUBJECT) return reply({ error: 'A subject, please.' }, 400);
    if (!words || words.length > MAX_BODY) return reply({ error: 'Some words, please.' }, 400);
    // Not kept on a public page at Buttondown: the bulletin goes only to the people on the list.
    const email = { subject, body: words, archival_mode: 'disabled' };
    if (path === 'test') {
      if (!me || !EMAIL_RE.test(String(me).toLowerCase())) return reply({ error: 'No address on your studio sign-in.' }, 400);
      // A draft at Buttondown, sent only to Kyle. Buttondown keeps it with his drafts.
      const d = await bd(env, '/emails', { method: 'POST', body: JSON.stringify({ ...email, subject: '[Test] ' + subject, status: 'draft' }) });
      if (!d.ok || !d.j?.id) return reply({ error: bdError(d) }, 502);
      const t = await bd(env, '/emails/' + encodeURIComponent(d.j.id) + '/send-draft', { method: 'POST',
        body: JSON.stringify({ recipients: [String(me).toLowerCase()] }) });
      if (!t.ok) return reply({ error: bdError(t) }, 502);
      return reply({ ok: true, to: String(me).toLowerCase() });
    }
    const r = await bd(env, '/emails', { method: 'POST', body: JSON.stringify({ ...email, status: 'about_to_send' }) });
    if (!r.ok) return reply({ error: bdError(r) }, 502);
    return reply({ ok: true });
  }
  return reply({ error: 'not found' }, 404);
}

// ---- Page feedback -------------------------------------------------------------

/* PAGE FEEDBACK. The button in a corner of the site's pages (/assets/feedback.js) sends a message
   and, if they like, a name. Nothing else is asked or kept: no email, and never the sender's IP.
   Each sender is known only by a keyed hash of their IP (the key is made once, inside the
   Durable Object, and never leaves it), so the studio can block a spammer without anyone seeing
   where they are. The site part is worked out here from the page, not taken from the sender.

   Too many from one sender (FB_MAX in FB_WINDOW, or FB_DAY_MAX in a day) pauses them for
   FB_BLOCK. A whole class on one school network shares one IP, so a class sending at once gets
   through, and a pause is short; the day's limit keeps one sender from flooding the inbox. Kyle
   can block a sender for good from a message, and unblock everyone.

   POST   /api/feedback                        { page, message, name? }   anyone
   GET    /studio/api/feedback/all             every message, newest first, and how many are blocked
   GET    /studio/api/feedback/counts          new (unread) messages per site part
   POST   /studio/api/feedback/read            { ids } mark read
   DELETE /studio/api/feedback/item/:id        delete one
   POST   /studio/api/feedback/block/:id       block its sender for good, and delete their messages
   DELETE /studio/api/feedback/blocked         unblock everyone

   It is kept in the LIVE namespace's object named "feedback" (Live's fb* methods), so the
   Worker needs no new Durable Object namespace. */
export const FB_MAX = 40;
export const FB_WINDOW = 10 * 60e3;
export const FB_DAY_MAX = 200;
export const FB_BLOCK = 3600e3;
const FB_KEEP = 3000;
const MAX_FB = 2000;
const FB_ID = /^[0-9a-z]{8,40}$/;

/* The site part a page belongs to: the studio's section ids (studio/sections.js). */
const FB_PARTS = [
  [/^\/(home\/)?(index\.html)?$/, 'homepage'],
  [/^\/help\//, 'homepage'],
  [/^\/donate\//, 'homepage'],
  [/^\/hall-of-fame\//, 'hall-of-fame'],
  [/^\/musician-maker\//, 'musician-maker'],
  [/^\/videos\//, 'song-videos'],
  [/^\/radio\//, 'radio'],
  [/^\/museum\//, 'museum'],
  [/^\/oldtime\//, 'oldtime'],
  [/^\/courses\//, 'courses'],
  [/^\/notation\//, 'notation'],
  [/^\/songburner\//, 'songburner'],
  [/^\/(class|sub|lesson)\//, 'teaching'],
  [/^\/games\//, 'site-games'],
];

export function feedbackPage(raw) {
  let path = '';
  try { path = new URL(String(raw || ''), 'https://x').pathname; } catch { return null; }
  if (path.length > 200 || !/^\/[\w\-./]*$/.test(path) || path.includes('..')) return null;
  return { path, part: (FB_PARTS.find(([re]) => re.test(path)) || [, 'other'])[1] };
}

const fbText = (v, max) => (typeof v === 'string' ? v : '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, max);

export async function feedbackPost(request, env) {
  if (request.method !== 'POST') return reply({ error: 'method not allowed' }, 405);
  if (!env.LIVE) return reply({ error: 'not set up' }, 503);
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return reply({ error: 'forbidden' }, 403);
  if (Number(request.headers.get('Content-Length')) > 8192) return reply({ error: 'too big' }, 413);
  const text = await request.text();
  if (text.length > 8192) return reply({ error: 'too big' }, 413);
  let body;
  try { body = JSON.parse(text); } catch { return reply({ error: 'bad request' }, 400); }
  // A box people can't see: only a robot fills it in. It is told all went well.
  if (body?.website) return reply({ ok: true });
  const message = fbText(body?.message, MAX_FB);
  const name = fbText(body?.name, MAX_NAME).replace(/[\n\r\t<>]/g, ' ');
  const page = feedbackPage(body?.page);
  if (!message || !page) return reply({ error: 'bad request' }, 400);
  const ip = request.headers.get('CF-Connecting-IP') || '';
  if (env.FEEDBACK_LIMIT && !(await env.FEEDBACK_LIMIT.limit({ key: ip })).success) return reply({ error: 'busy' }, 429);
  const box = env.LIVE.get(env.LIVE.idFromName('feedback'));
  const ok = await box.fbAdd(ip, { ...page, message, name });
  return ok ? reply({ ok: true }) : reply({ error: 'busy' }, 429);
}

/* The site's own counts. /assets/count.js, on each public page, sends one small note when the
   page opens and one when a video or game on it is played to the end:
     POST /api/count  { kind: 'v', page, fresh, back, device, app }   a visit: fresh is the device's
                       first page today (the device remembers that day itself; nothing that tells
                       devices apart is sent), back that it came on an earlier day too, device is
                       phone, tablet or computer, app is opened as an app
                      { kind: 'play' | 'done', page, key? }     a video started or played to the end,
                       or a game played to the end; key is a Song Videos card's id
                      { kind: 'grade', page: '/videos/', key }    Song Videos opened by a grade (or guest)
                      { kind: 'class', page: '/videos/', key }    Music Class: start, stepN watched, end
     GET  /studio/api/stats/all                                  every day's counts, and older months'
   Nothing is kept but the day's tallies (Live's st* methods): no IP, no cookie, no time of day.
   Kyle, signed in to the studio (kyleCookie), isn't counted. Only public pages count: the studio, Class, the sub view, lessons and Song Burner never do. */
export const ST_KEEP = 400;
const ST_KEYS = 400;
const ST_DEVICES = new Set(['phone', 'tablet', 'computer']);
const ST_KEY = /^[\w-]{1,40}$/;
const ST_GRADE = /^(guest|PK|K|[1-8])$/;
const ST_CLASS = /^(start|end|step[1-9])$/;
const ST_PRIVATE = /^\/(studio|class|sub|lesson|songburner|api)\//;

export const stDay = () => ({ v: {}, new: 0, back: 0, dev: {}, app: 0, play: {}, done: {}, grade: {}, class: {} });
const ST_MAPS = ['v', 'dev', 'play', 'done', 'grade', 'class'];

export function stMerge(into, d) {
  for (const k of ST_MAPS) for (const [x, n] of Object.entries(d[k] || {})) into[k][x] = (into[k][x] || 0) + n;
  for (const k of ['new', 'back', 'app']) into[k] += d[k] || 0;
  return into;
}

/* One note into a day's tallies. A map holds at most ST_KEYS names, so made-up ones can't fill it. */
function stBump(d, { kind, path, key, fresh, back, device, app }) {
  const bump = (map, k) => {
    if (k in map || Object.keys(map).length < ST_KEYS) map[k] = (map[k] || 0) + 1;
  };
  if (kind === 'v') {
    bump(d.v, path);
    if (fresh) d.new++;
    if (fresh && back) d.back++;
    bump(d.dev, device);
    if (app) d.app++;
  } else if (kind === 'grade' || kind === 'class') bump(d[kind], key);
  else bump(d[kind], key ? `${path}#${key}` : path);
}

/* A public page's path, without index.html, or null. */
export function countPage(raw) {
  let path = '';
  try { path = new URL(String(raw || ''), 'https://x').pathname; } catch { return null; }
  path = path.replace(/index\.html$/, '');
  if (path.length > 80 || !/^\/([a-z0-9-]+\/){0,3}$/.test(path) || ST_PRIVATE.test(path)) return null;
  return path === '/home/' ? '/' : path;
}

/* Notes are sent to the stats object in batches: the first note waits COUNT_WAIT for the ones
   that come after it, and they go in one call. On the free plan every call to a Durable Object
   is a request, and every row it reads or writes counts, each with a daily limit for the whole
   site; one call per note let one busy address (or a script) use up the day for Song Burner,
   lessons, leaderboards and everything published from the studio. Counts in a batch whose
   Worker is stopped before it sends are lost: they are only tallies. */
export const COUNT_WAIT = 20e3;
const COUNT_BATCH = 500;
let countQueue = null;            // { live, notes }

function countSend(q) {
  if (countQueue === q) countQueue = null;
  return q.live.stAddAll(q.notes);
}

function countLater(env, ctx, note, wait) {
  // Without a way to wait past the answer (tests), each note goes straight away.
  if (!ctx || typeof ctx.waitUntil !== 'function') return countSend({ live: env.LIVE.get(env.LIVE.idFromName('stats')), notes: [note] });
  if (countQueue && countQueue.notes.length < COUNT_BATCH) { countQueue.notes.push(note); return; }
  const q = countQueue = { live: env.LIVE.get(env.LIVE.idFromName('stats')), notes: [note] };
  ctx.waitUntil(new Promise((ok) => setTimeout(ok, wait)).then(() => countSend(q)).catch(() => {}));
}

export async function countPost(request, env, keys = accessKeys, ctx = null, wait = COUNT_WAIT) {
  if (request.method !== 'POST') return reply({ error: 'method not allowed' }, 405);
  if (!env.LIVE) return reply({ error: 'not set up' }, 503);
  const origin = request.headers.get('Origin');
  if (origin !== new URL(request.url).origin) return reply({ error: 'forbidden' }, 403);
  const text = await request.text();
  if (text.length > 1024) return reply({ error: 'too big' }, 413);
  let body;
  try { body = JSON.parse(text); } catch { return reply({ error: 'bad request' }, 400); }
  const kind = body?.kind;
  const path = countPage(body?.page);
  if (!['v', 'play', 'done', 'grade', 'class'].includes(kind) || !path) return reply({ error: 'bad request' }, 400);
  const note = { kind, path };
  if (kind === 'v') {
    note.fresh = body.fresh === true;
    note.back = body.back === true;
    note.device = ST_DEVICES.has(body.device) ? body.device : 'computer';
    note.app = body.app === true;
  } else if (body.key != null) {
    if (!ST_KEY.test(String(body.key))) return reply({ error: 'bad request' }, 400);
    note.key = String(body.key);
  }
  if ((kind === 'grade' && !(path === '/videos/' && ST_GRADE.test(note.key || ''))) ||
      (kind === 'class' && !(path === '/videos/' && ST_CLASS.test(note.key || '')))) return reply({ error: 'bad request' }, 400);
  // A flood from one address is turned away before it reaches the counts. The address is
  // checked here and not kept.
  const ip = request.headers.get('CF-Connecting-IP') || '';
  if (env.COUNT_LIMIT && !(await env.COUNT_LIMIT.limit({ key: ip })).success) return reply({ error: 'busy' }, 429);
  // Kyle, signed in to the studio, isn't counted.
  if (request.headers.get('Cookie')?.includes('CF_Authorization=') && await kyleCookie(request, env, keys)) return reply({ ok: true });
  note.at = Date.now();   // only to put it in the right (New York) day; never kept
  await countLater(env, ctx, note, wait);
  return reply({ ok: true });
}

export async function feedbackStudio(request, env, path) {
  if (!env.LIVE) return reply({ error: 'not set up' }, 503);
  const box = env.LIVE.get(env.LIVE.idFromName('feedback'));
  const method = request.method;
  let m;
  if (path === 'all' && method === 'GET') return reply(await box.fbAll());
  if (path === 'counts' && method === 'GET') return reply({ counts: await box.fbCounts() });
  if (path === 'read' && method === 'POST') {
    let body;
    try { body = JSON.parse(await request.text()); } catch { return reply({ error: 'bad request' }, 400); }
    const ids = Array.isArray(body?.ids) ? body.ids.filter((id) => FB_ID.test(id)).slice(0, FB_KEEP) : [];
    await box.fbRead(ids);
    return reply({ ok: true });
  }
  if ((m = /^item\/([^/]+)$/.exec(path)) && method === 'DELETE' && FB_ID.test(m[1])) {
    await box.fbDelete(m[1]);
    return reply({ ok: true });
  }
  if ((m = /^block\/([^/]+)$/.exec(path)) && method === 'POST' && FB_ID.test(m[1])) {
    return reply({ ok: true, deleted: await box.fbBlock(m[1]) });
  }
  if (path === 'blocked' && method === 'DELETE') {
    await box.fbUnblockAll();
    return reply({ ok: true });
  }
  return reply({ error: 'not found' }, 404);
}

// ---- Leaderboards ---------------------------------------------------------------

/* LEADERBOARDS. A game that ends with a score good enough for a board (games/board.js asks first)
   sends three initials, an icon and the score; games/scores.js says which boards there are and
   checks all three (initials: letters only, none of its rude words). Nothing else is asked or
   kept: never the sender's IP, only fbWho's keyed hash of it, to slow anyone sending lots
   (LB_MAX in LB_WINDOW; a whole class on one school network shares one IP, so it is generous).
   Kyle removes a score, clears a board or turns them all off in the studio (/studio/scores/), and
   turns a game's off in Game options (/studio/game-options/, see liveApi).

   GET    /api/scores/:board              { today, all } (best first, TOP each), or { off: true }
   POST   /api/scores/:board              { initials, icon, score } → { placed: { today, all } (1 is
                                          the top, 0 not on it), id, today, all }
   GET    /api/scores/all                 { boards: { board: { today, all } } }, the boards that are on, or { off: true }
   GET    /studio/api/scores/all          { off, games (whose boards are off), boards: { board: { day, today, all } } }
   DELETE /studio/api/scores/:board/:id   remove one score (from both lists)
   DELETE /studio/api/scores/:board       clear a board
   PUT    /studio/api/scores/off          { off } turn them all off, or back on

   Kept in the LIVE namespace's object named "scores" (Live's lb* methods), so the Worker needs no
   new Durable Object namespace. */
export const LB_MAX = 120;
export const LB_WINDOW = 10 * 60e3;
const LB_ID = /^[0-9a-z]{8,40}$/;

export async function scoresApi(request, env, studio, path) {
  const box = env.LIVE.get(env.LIVE.idFromName('scores'));
  const method = request.method;
  let m;
  if (studio) {
    if (path === 'all' && method === 'GET') return reply(await box.lbAll());
    if (path === 'off' && method === 'PUT') {
      let body;
      try { body = JSON.parse(await request.text()); } catch { return reply({ error: 'bad request' }, 400); }
      await box.lbSetOff(!!body?.off);
      return reply({ ok: true, off: !!body?.off });
    }
    if ((m = /^([\w-]+)\/([^/]+)$/.exec(path)) && method === 'DELETE' && BOARDS[m[1]] && LB_ID.test(m[2])) {
      return reply({ ok: true, removed: await box.lbDelete(m[1], m[2]) });
    }
    if (BOARDS[path] && method === 'DELETE') {
      await box.lbClear(path);
      return reply({ ok: true });
    }
    return reply({ error: 'not found' }, 404);
  }
  if (path === 'all' && method === 'GET') return reply(await box.lbShown());
  if (!BOARDS[path]) return reply({ error: 'not found' }, 404);
  if (method === 'GET') return reply(await box.lbRead(path));
  if (method !== 'POST') return reply({ error: 'method not allowed' }, 405);
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return reply({ error: 'forbidden' }, 403);
  if (Number(request.headers.get('Content-Length')) > 1024) return reply({ error: 'too big' }, 413);
  const text = await request.text();
  if (text.length > 1024) return reply({ error: 'too big' }, 413);
  let body;
  try { body = JSON.parse(text); } catch { return reply({ error: 'bad request' }, 400); }
  const score = cleanScore(path, body);
  if (typeof score === 'string') return reply({ error: score }, 400);
  const ip = request.headers.get('CF-Connecting-IP') || '';
  if (env.SCORES_LIMIT && !(await env.SCORES_LIMIT.limit({ key: ip })).success) return reply({ error: 'busy' }, 429);
  // Only Kyle, signed in to the studio, goes on a board as Mr. Washburn.
  if (kyleMark(score) && await kyleCookie(request, env)) score.kyle = true;
  const out = await box.lbAdd(ip, path, score);
  if (out.busy) return reply({ error: 'busy' }, 429);
  return reply(out);
}

const MAX_DASH = 512 * 1024;

/** The tester's own side of the feed: make, replace or drop its link, and store a snapshot. */
async function dashSetup(request, vault, hash, method) {
  const link = (key) => new URL(`/api/songburner/feed/${hash}/${key}`, request.url).href;
  if (method === 'GET' || method === 'POST') {
    const key = await vault.dashKey(method === 'POST');
    return reply({ feed: link(key),
      note: 'Paste this into songburnerFeedUrl in the dashboard\'s config.js. Anyone with it sees your song titles and scores. POST here for a new one (the old one stops working); DELETE turns the feed off.' });
  }
  if (method === 'DELETE') { await vault.dashOff(); return reply({ ok: true }); }
  if (method === 'PUT') {
    // The app asks first, so a tester who never turned the feed on sends no song titles at all.
    if (request.headers.get('X-SB-Probe') === '1') return reply({ on: await vault.dashIsOn() });
    const text = await request.text();
    if (text.length > MAX_DASH) return reply({ error: 'too big' }, 413);
    let snap;
    try { snap = JSON.parse(text); } catch { return reply({ error: 'bad snapshot' }, 400); }
    if (!snap || !Array.isArray(snap.songs) || !(Number(snap.at) > 0)) return reply({ error: 'bad snapshot' }, 400);
    return reply({ on: await vault.dashPut(text) });
  }
  return reply({ error: 'method not allowed' }, 405);
}

/** The dashboard runs from a file on Kyle's PC (origin "null"), so the feed answers any origin. */
function corsed(res) {
  res.headers.set('Access-Control-Allow-Origin', '*');
  return res;
}

async function dashFeed(request, env, hash, key) {
  if (request.method === 'OPTIONS') {
    return corsed(new Response(null, { status: 204, headers: { 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Max-Age': '86400' } }));
  }
  if (request.method !== 'GET') return corsed(reply({ ok: false, error: 'method not allowed' }, 405));
  const vault = env.VAULTS.get(env.VAULTS.idFromName('songburner:' + hash));
  const text = await vault.dashRead(key);
  if (text === null) return corsed(reply({ ok: false, error: 'Wrong or missing key' }, 403));
  if (text === '') return corsed(reply({ ok: false, error: 'Open Song Burner once (signed in) to fill the feed' }, 404));
  return corsed(reply({ ok: true, at: new Date().toISOString(), data: dashProject(JSON.parse(text), Date.now()) }));
}

const round1 = (n) => Math.round(n * 10) / 10;

/** nightsToZero in Code.gs. */
function nightsToZero(score, hot, hotDays, coldRate, y) {
  if (score <= 0) return 0;
  let rate = hot ? y : coldRate;
  if (rate <= 0 && y <= 0) return null;
  let nights = hot ? hotDays + 1 : 0, left = score, guard = 0;
  while (left > 0 && guard++ < 4000) {
    left = round1(left - rate);
    rate = Math.round(rate + y);
    nights++;
  }
  return nights;
}

/** One song, `nights` nights on: nightsUntil in scoreFromAttempts (Code.gs), with no quizzes. */
function songAfter(s, nights, y) {
  let score = Number(s.score) || 0, hot = !!s.hot, hotDays = Number(s.hotDays) || 0, coldRate = Number(s.coldRate) || 0;
  for (let n = 0; n < nights; n++) {
    if (hot) {
      if (hotDays > 0) { const jump = Math.min(nights - n, hotDays); hotDays -= jump; n += jump - 1; continue; }
      hot = false; coldRate = y; continue;           // the turn itself is free
    }
    if (score <= 0 || (coldRate <= 0 && y <= 0)) break;
    score = Math.max(0, round1(score - coldRate));
    if (score <= 0) { coldRate = 0; break; }         // frozen: the arrears die with the score
    coldRate = Math.round(coldRate + y);
  }
  return {
    id: s.id, title: s.title, artist: s.artist, score, hot,
    hotDays: hot ? hotDays : 0, coldRate: hot ? 0 : coldRate,
    daysSince: s.daysSince === null || s.daysSince === undefined ? null : Number(s.daysSince) + nights,
    daysLeft: nightsToZero(score, hot, hotDays, coldRate, y)
  };
}

/** The snapshot walked forward to today, in the shape the dashboard's tile reads. */
function dashProject(snap, now) {
  const tz = Number(snap.tz) || 0;                   // the device's getTimezoneOffset(), minutes
  const day = (ms) => Math.floor((ms - tz * 60000) / DAY);
  const nights = Math.max(0, day(now) - day(Number(snap.at)));
  const y = Number(snap.y) || 0;
  const songs = snap.songs.map((s) => songAfter(s, nights, y));
  const losing = songs.filter((s) => !s.hot && s.score > 0)
    .sort((a, b) => b.coldRate - a.coldRate || (a.daysLeft ?? 1e9) - (b.daysLeft ?? 1e9))
    .map((s) => ({ id: s.id, title: s.title, artist: s.artist, score: s.score, rate: s.coldRate, daysLeft: s.daysLeft, daysSince: s.daysSince }));
  const counter = songs.filter((s) => s.hot && s.hotDays <= 7)
    .sort((a, b) => a.hotDays - b.hotDays || a.score - b.score)
    .map((s) => ({ id: s.id, title: s.title, artist: s.artist, score: s.score, hotDays: s.hotDays, daysSince: s.daysSince }));
  return {
    build: snap.build || '', songs: songs.length, hot: songs.filter((s) => s.hot).length,
    total: round1(songs.reduce((n, s) => n + s.score, 0)),
    losingPerNight: round1(losing.reduce((n, s) => n + s.rate, 0)),
    losing, counter, snapshotAt: Number(snap.at), nightsSince: nights
  };
}

/* THE STUDIO'S VIEW OF THE TESTERS. One more Vault, named 'songburner-roster', keeps a line per
   tester: their email (so the teacher can tell who is who), when they were first and last seen,
   and counts worked out from their library at each sync. Never a song title, a lyric or a score:
   only what it takes to see who is using it and how much.

   GET    /studio/api/songburner/users          { users: [...] }                       (Kyle)
   DELETE /studio/api/songburner/users/:hash    take them off the beta's Access policy, delete
                                                their cloud copy and end their sessions (Kyle)
   GET    /studio/api/songburner/requests       beta requests waiting                   (Kyle)
   POST   /studio/api/songburner/requests/:hash/approve   add them to the Access policy (Kyle)
   DELETE /studio/api/songburner/requests/:hash dealt with                              (Kyle) */
const sbRoster = (env) => env.VAULTS.get(env.VAULTS.idFromName('songburner-roster'));
const DAY = 86400e3;

async function songBurnerStudio(request, env, path) {
  const method = request.method;
  const roster = sbRoster(env);
  if (path === 'users' && method === 'GET') return reply({ users: await roster.list(), now: Date.now() });
  if (path === 'requests' && method === 'GET') return reply({ requests: await roster.requests() });
  const q = /^requests\/([0-9a-f]{64})$/.exec(path);
  if (q && method === 'DELETE') { await roster.dropRequest(q[1]); return reply({ ok: true }); }
  const a = /^requests\/([0-9a-f]{64})\/approve$/.exec(path);
  if (a && method === 'POST') {
    const r = await roster.request(a[1]);
    if (!r) return reply({ error: 'That request is gone.' }, 404);
    try { await betaAccess(env, r.email, true); } catch (e) { return reply({ error: e.message }, 502); }
    await roster.markApproved(a[1]);
    return reply({ ok: true });
  }
  const m = /^users\/([0-9a-f]{64})$/.exec(path);
  if (m && method === 'DELETE') {
    const u = await roster.user(m[1]);
    // Off the Access policy first, so they can't sign straight back in. Removed either way.
    let access = 'removed';
    if (u && u.email) { try { await betaAccess(env, u.email, false); } catch (e) { access = e.message; } }
    await env.VAULTS.get(env.VAULTS.idFromName('songburner:' + m[1])).remove();
    await roster.forget(m[1]);
    return reply({ ok: true, access });
  }
  return reply({ error: 'not found' }, 404);
}

/* LETTING TESTERS IN FROM THE STUDIO. Approve adds the address to the Allow policy of Song
   Burner's Access application (the one whose Audience tag is SONGBURNER_AUD), and Remove takes it
   off, through Cloudflare's API with CF_API_TOKEN: a Worker secret, never in this repo, allowed
   only "Access: Apps and Policies Write". CF_ACCOUNT_ID is optional (else the token's account). */
const CF_API = 'https://api.cloudflare.com/client/v4';
const POLICY_READ_ONLY = ['id', 'uid', 'created_at', 'updated_at', 'app_count', 'reusable', 'account_id'];

async function cfApi(env, path, init = {}) {
  const res = await fetch(CF_API + path, { ...init,
    headers: { Authorization: 'Bearer ' + env.CF_API_TOKEN, 'Content-Type': 'application/json' } });
  const j = await res.json().catch(() => null);
  if (!res.ok || !j || !j.success) {
    const e = new Error('Cloudflare: ' + ((j && j.errors && j.errors[0] && j.errors[0].message) || res.status));
    e.status = res.status;
    throw e;
  }
  return j.result;
}

/** The beta's Allow policy and the API path that updates it. */
async function betaPolicy(env) {
  if (!env.CF_API_TOKEN) throw new Error('Not set up: add the CF_API_TOKEN secret.');
  let acc = env.CF_ACCOUNT_ID;
  if (!acc) acc = ((await cfApi(env, '/accounts'))[0] || {}).id;
  if (!acc) throw new Error('Cloudflare: the token reaches no account. Set CF_ACCOUNT_ID.');
  const apps = await cfApi(env, `/accounts/${acc}/access/apps?per_page=100`);
  const app = (apps || []).find((x) => x.aud === env.SONGBURNER_AUD);
  if (!app) throw new Error('Cloudflare: no Access application has the Song Burner Audience tag.');
  const allow = (app.policies || []).filter((x) => x.decision === 'allow')
    .sort((x, y) => (x.precedence || 0) - (y.precedence || 0))[0];
  if (!allow) throw new Error('Cloudflare: the Song Burner application has no Allow policy.');
  // A reusable policy (the usual kind now) is edited on its own; an older one through its app.
  try {
    const path = `/accounts/${acc}/access/policies/${allow.id}`;
    return { path, policy: await cfApi(env, path) };
  } catch (e) {
    if (e.status !== 404 && e.status !== 400) throw e;
    const path = `/accounts/${acc}/access/apps/${app.id}/policies/${allow.id}`;
    return { path, policy: await cfApi(env, path) };
  }
}

const ruleMail = (r) => (r && r.email && typeof r.email.email === 'string' ? r.email.email.toLowerCase() : '');

/** Put an address on the beta's Allow policy (on) or take it off. */
export async function betaAccess(env, email, on) {
  email = String(email).trim().toLowerCase();
  const { path, policy } = await betaPolicy(env);
  const inc = Array.isArray(policy.include) ? policy.include : [];
  const has = inc.some((r) => ruleMail(r) === email);
  if (has === on) return;
  const include = on ? [...inc, { email: { email } }] : inc.filter((r) => ruleMail(r) !== email);
  if (!include.length) throw new Error('That would leave the beta with nobody allowed. Not changed.');
  const body = { ...policy, include };
  for (const k of POLICY_READ_ONLY) delete body[k];
  await cfApi(env, path, { method: 'PUT', body: JSON.stringify(body) });
}

/** Counts only, from a library ({ tabs, order }): songs, runs, and runs per day for the last 60 days. */
export function libraryStats(lib, bytes) {
  const rows = (name) => {
    const t = lib && lib.tabs && lib.tabs[name];
    return Array.isArray(t) ? t : [];
  };
  const real = (r) => Array.isArray(r) && r[0] !== '' && r[0] != null;
  const songs = rows('Songs').slice(1).filter(real).length;
  const att = rows('Attempts');
  const iDate = Array.isArray(att[0]) ? att[0].indexOf('date') : -1;
  const recent = {};
  let runs = 0, last = 0;
  const since = Math.floor(Date.now() / DAY) - 60;
  for (const r of att.slice(1)) {
    if (!real(r)) continue;
    runs++;
    if (iDate < 0) continue;
    const v = r[iDate];
    const t = typeof v === 'number' ? v : Date.parse(v);
    if (!(t > 0)) continue;
    if (t > last) last = t;
    const d = Math.floor(t / DAY);
    if (d >= since) recent[d] = (recent[d] || 0) + 1;
  }
  return { songs, runs, lastRun: last, days: recent, bytes: bytes || 0, synced: Date.now() };
}

const VAULT_CHUNK = 512 * 1024;   // characters per stored value, well under the 2 MB limit

export class Vault extends DurableObject {
  /** A session made at iat (seconds) may use this library: false once the studio removed it after. */
  async allowed(iat) {
    const cut = await this.ctx.storage.get('cut');
    return !cut || Number(iat) * 1000 > cut;
  }

  async read() {
    const meta = await this.ctx.storage.get('meta');
    if (!meta) return reply({ version: 0, at: 0, library: null });
    const parts = await this.ctx.storage.get([...Array(meta.chunks).keys()].map((i) => `lib:${i}`));
    let text = '';
    for (let i = 0; i < meta.chunks; i++) text += parts.get(`lib:${i}`) || '';
    return new Response('{"version":' + meta.version + ',"at":' + meta.at + ',"library":' + text + '}',
      { headers: headers({ 'Content-Type': 'application/json' }) });
  }

  async write(text, base) {
    const old = (await this.ctx.storage.get('meta')) || { version: 0, chunks: 0 };
    if (base !== old.version) return reply({ error: 'changed', version: old.version }, 409);
    const chunks = Math.ceil(text.length / VAULT_CHUNK) || 1;
    const put = {};
    for (let i = 0; i < chunks; i++) put[`lib:${i}`] = text.slice(i * VAULT_CHUNK, (i + 1) * VAULT_CHUNK);
    const meta = { version: old.version + 1, chunks, at: Date.now() };
    put.meta = meta;
    await this.ctx.storage.put(put);
    if (old.chunks > chunks) await this.ctx.storage.delete([...Array(old.chunks - chunks).keys()].map((i) => `lib:${chunks + i}`));
    return reply({ version: meta.version, at: meta.at });
  }

  async clear() {
    // A tester deleting their own copy must not undo a removal from the studio: keep 'cut'.
    const cut = await this.ctx.storage.get('cut');
    await this.ctx.storage.deleteAll();
    if (cut) await this.ctx.storage.put('cut', cut);
    return reply({ ok: true });
  }

  /** Removed from the studio: the library goes, and so does every session made before now. */
  async remove() {
    await this.ctx.storage.deleteAll();
    await this.ctx.storage.put('cut', Date.now());
  }

  /** The counts for the roster, from the stored library, or null if there is none. */
  async stats() {
    const meta = await this.ctx.storage.get('meta');
    if (!meta) return null;
    const parts = await this.ctx.storage.get([...Array(meta.chunks).keys()].map((i) => `lib:${i}`));
    let text = '';
    for (let i = 0; i < meta.chunks; i++) text += parts.get(`lib:${i}`) || '';
    try { return { ...libraryStats(JSON.parse(text), text.length), synced: meta.at }; } catch (e) { return null; }
  }

  /* The dashboard feed (see dashSetup). The key is kept as is, so the same link can be
     shown again; it is never sent anywhere but to the tester who asks for it. */
  async dashKey(fresh) {
    let key = fresh ? null : await this.ctx.storage.get('dashkey');
    if (!key) {
      key = b64url(crypto.getRandomValues(new Uint8Array(24)));
      await this.ctx.storage.put('dashkey', key);
    }
    return key;
  }

  async dashIsOn() {
    return !!(await this.ctx.storage.get('dashkey'));
  }

  async dashOff() {
    await this.ctx.storage.delete(['dashkey', 'dash']);
  }

  /** Stores a snapshot while the feed is on; says whether it is. */
  async dashPut(text) {
    if (!(await this.ctx.storage.get('dashkey'))) return false;
    await this.ctx.storage.put('dash', text);
    return true;
  }

  /** The snapshot for the right key: null for a wrong key, '' before the first one arrives. */
  async dashRead(key) {
    const [k, text] = [await this.ctx.storage.get('dashkey'), await this.ctx.storage.get('dash')];
    if (!k || !key || k.length !== key.length) return null;
    let diff = 0;
    for (let i = 0; i < k.length; i++) diff |= k.charCodeAt(i) ^ key.charCodeAt(i);
    return diff ? null : (text || '');
  }

  /* Only on the one Vault named 'songburner-roster': a line per tester, keyed by the hash. */
  async seen(hash, email) {
    const key = 'u:' + hash;
    const now = Date.now();
    const u = (await this.ctx.storage.get(key)) || { first: now };
    const fresh = !u.synced;
    u.email = email;
    u.seen = now;
    await this.ctx.storage.put(key, u);
    if (fresh) await this.ctx.storage.delete('r:' + hash);   // signed in, so no longer waiting
    return fresh;
  }

  async note(hash, email, st) {
    const key = 'u:' + hash;
    const now = Date.now();
    const u = (await this.ctx.storage.get(key)) || { first: now };
    Object.assign(u, st, { email, seen: now });
    await this.ctx.storage.put(key, u);
  }

  async forget(hash) {
    await this.ctx.storage.delete('u:' + hash);
  }

  /** A beta request: 'new', 'again' (already waiting), or 'busy' (too many). */
  async apply(hash, email, from) {
    const key = 'r:' + hash;
    if (await this.ctx.storage.get(key)) return 'again';
    const day = Math.floor(Date.now() / DAY);
    const ipKey = `ip:${day}:${from}`;
    const n = (await this.ctx.storage.get(ipKey)) || 0;
    if (n >= 5) return 'busy';
    const waiting = await this.ctx.storage.list({ prefix: 'r:', limit: 301 });
    if (waiting.size >= 300) return 'busy';
    await this.ctx.storage.put({ [key]: { email, at: Date.now() }, [ipKey]: n + 1 });
    // yesterday's counts are no longer needed
    const old = await this.ctx.storage.list({ prefix: 'ip:', end: `ip:${day}:` });
    if (old.size) await this.ctx.storage.delete([...old.keys()]);
    return 'new';
  }

  async markMail(hash, mail) {
    const r = await this.ctx.storage.get('r:' + hash);
    if (r) await this.ctx.storage.put('r:' + hash, { ...r, mail });
  }

  async requests() {
    const all = await this.ctx.storage.list({ prefix: 'r:' });
    return [...all].map(([k, r]) => ({ id: k.slice(2), ...r }));
  }

  async request(hash) {
    return (await this.ctx.storage.get('r:' + hash)) || null;
  }

  async markApproved(hash) {
    const r = await this.ctx.storage.get('r:' + hash);
    if (r) await this.ctx.storage.put('r:' + hash, { ...r, approved: Date.now() });
  }

  async user(hash) {
    return (await this.ctx.storage.get('u:' + hash)) || null;
  }

  async dropRequest(hash) {
    await this.ctx.storage.delete('r:' + hash);
  }

  async list() {
    const all = await this.ctx.storage.list({ prefix: 'u:' });
    return [...all].map(([k, u]) => ({ id: k.slice(2), ...u }));
  }

  /* Only on the one Vault named 'songburner-signing-key': the key that signs session
     cookies, made the first time it is asked for and never leaving the Worker. */
  async signingKey() {
    let key = await this.ctx.storage.get('hmac');
    if (!key) {
      key = crypto.getRandomValues(new Uint8Array(32)).buffer;
      await this.ctx.storage.put('hmac', key);
    }
    return key;
  }
}
