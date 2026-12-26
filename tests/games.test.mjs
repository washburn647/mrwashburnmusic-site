/* The games (/games/): the leaderboards in Node (games/scores.js, the Worker's scoresApi and Live's
   lb* methods), Copy Cat's songs and drum rhythms, Music Memory's decks, the word games' words,
   Word Search's grids, Guess the Word's words and band, Cat on a Wire's notes and tunes,
   Fish Finder's notes and time, Trivia's
   questions, Name That Tune's songs and rounds, and what Kyle publishes (game options, Name That Tune's songs) through the Worker;
   and in Chromium with the site's headers the games page, a Copy Cat Marathon and a game of Drums,
   a Music Memory game of each deck, a game of Word Search, Guess the Word, Cat on a Wire (its
   lesson too), Trivia and Name That Tune, the word games on a phone and a tablet, the games playing by the options, coming soon, and
   the studio's Game options, Leaderboards and Name That Tune tools. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register, createRequire } from 'node:module';
import { startMock, fixed } from './mock-server.mjs';

register('./cf-loader.mjs', import.meta.url);
const W = await import('../worker/index.js');
const S = await import('../games/scores.js');
const { KEYBOARDS } = await import('../games/copy-cat/keyboards.js');
const { SONGS, songsFor } = await import('../games/copy-cat/songs.js');
const DR = await import('../games/copy-cat/drums.js');
const D = await import('../games/memory/decks.js');
const { SYMBOLS, symbol, beats } = await import('../games/memory/symbols.js');
const { art } = await import('../museum/art.js');
const WD = await import('../games/words.js');
const WS = await import('../games/word-search/grid.js');
const GV = await import('../games/groove.js');
const GL = await import('../games/guess/levels.js');
const CW = await import('../games/cat-on-a-wire/notes.js');
const FF = await import('../games/fish-finder/levels.js');
const TV = await import('../games/trivia/questions.js');
const O = await import('../games/options.js');
const NT = await import('../games/name-that-tune/tunes.js');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = new URL('../', import.meta.url);

function memStorage() {
  const m = new Map();
  const clone = (v) => (v === undefined ? undefined : structuredClone(v));
  return {
    m,
    async get(k) {
      if (Array.isArray(k)) return new Map(k.filter((x) => m.has(x)).map((x) => [x, clone(m.get(x))]));
      return clone(m.get(k));
    },
    async put(k, v) {
      if (typeof k === 'object') { for (const [a, b] of Object.entries(k)) m.set(a, clone(b)); return; }
      m.set(k, clone(v));
    },
    async delete(k) { for (const x of [].concat(k)) m.delete(x); },
    async list({ prefix = '' } = {}) {
      const keys = [...m.keys()].filter((k) => k.startsWith(prefix)).sort();
      return new Map(keys.map((k) => [k, clone(m.get(k))]));
    }
  };
}

function makeEnv() {
  const storage = memStorage();
  const live = new W.Live({ storage }, {});
  const names = [];
  return { storage, live, names, env: { LIVE: { idFromName: (n) => { names.push(n); return n; }, get: () => live },
    ACCESS_TEAM: 'example.cloudflareaccess.com', ACCESS_AUD: 'aud' } };
}

const post = (env, board, body, { ip = '203.0.113.7', origin = 'https://mrwashburnmusic.com', raw } = {}) => W.default.fetch(
  new Request(`https://mrwashburnmusic.com/api/scores/${board}`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip, ...(origin ? { Origin: origin } : {}) },
    body: raw ?? JSON.stringify(body) }), env, {});
const get = (env, board) => W.default.fetch(new Request(`https://mrwashburnmusic.com/api/scores/${board}`), env, {});
const studio = async (env, path, method = 'GET', body) => (await W.scoresApi(new Request('https://x/', { method,
  ...(body ? { body: JSON.stringify(body) } : {}) }), env, true, path));
const DAY = 24 * 3600e3;
/** The same numbers each run, so a failure can be run again. */
const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/* ---- The rules (games/scores.js) ---- */

test('initials are three letters, in capitals, and never a rude word', () => {
  assert.equal(S.initials(' kay '), 'KAY');
  for (const bad of ['KA', 'KAYS', 'K4Y', 'ÉLI', '', null, 42, 'K Y']) assert.equal(S.initials(bad), null, String(bad));
  for (const rude of ['ass', 'POO', 'Fat']) assert.equal(S.initials(rude), null, rude);
});

test('a score is checked against its board', () => {
  assert.deepEqual(S.cleanScore('copy-cat-easy', { initials: 'kay', icon: 'owl', score: 7 }), { i: 'KAY', icon: 'owl', s: 7 });
  assert.equal(S.cleanScore('copy-cat-huge', { initials: 'KAY', icon: 'owl', score: 7 }), 'no such board');
  assert.equal(S.cleanScore('copy-cat-easy', { initials: 'KAY', icon: 'skull', score: 7 }), 'icon');
  assert.equal(S.cleanScore('copy-cat-easy', { initials: 'KAY', icon: 'toString', score: 7 }), 'icon');
  for (const score of [0, 501, 2.5, '7x', null]) assert.equal(S.cleanScore('copy-cat-easy', { initials: 'KAY', icon: 'owl', score }), 'score', String(score));
  // Music Memory can't be done in fewer turns than it has pairs.
  assert.equal(S.cleanScore('memory-words-hard', { initials: 'KAY', icon: 'owl', score: 9 }), 'score');
  assert.deepEqual(S.cleanScore('memory-words-hard', { initials: 'KAY', icon: 'owl', score: 10 }), { i: 'KAY', icon: 'owl', s: 10 });
  for (const deck of Object.keys(D.DECKS)) {
    for (const [size, { pairs }] of Object.entries(D.SIZES)) {
      const b = S.BOARDS[`memory-${deck}-${size}`];
      assert.ok(b && b.order === 'low' && b.min === pairs, `memory-${deck}-${size}`);
    }
  }
});

test('Copy Cat puts the longest first, Music Memory the fewest turns, and a tie goes after', () => {
  const list = (...s) => s.map((x) => ({ s: x }));
  assert.equal(S.placeOf('copy-cat-easy', list(9, 7, 7, 3), 7), 3);
  assert.equal(S.placeOf('copy-cat-easy', list(9, 7), 10), 0);
  assert.equal(S.placeOf('memory-listen-easy', list(3, 5, 5, 8), 5), 3);
  assert.equal(S.placeOf('memory-listen-easy', list(3, 5), 4), 1);
  const full = list(...Array.from({ length: S.TOP }, (_, k) => 20 - k));
  assert.equal(S.placeOf('copy-cat-easy', full, 11), -1);
  assert.equal(S.placeOf('copy-cat-easy', full, 12), S.TOP - 1);
});

test('Word Search puts the fastest first and shows the time; Guess the Word puts the most words first', () => {
  for (const kind of Object.keys(WD.KINDS)) {
    for (const size of Object.keys(WS.SIZES)) {
      const b = S.BOARDS[`word-search-${kind}-${size}`];
      assert.ok(b && b.game === 'Word Search' && b.order === 'low' && b.time, `${kind} ${size}`);
    }
  }
  for (const level of Object.keys(GL.LEVELS)) assert.equal(S.BOARDS[`guess-${level}`]?.order, 'high', level);
  assert.equal(S.scoreText('word-search-song-easy', 75), '1:15');
  assert.equal(S.scoreText('word-search-song-easy', 9), '0:09');
  assert.equal(S.scoreText('guess-easy', 12), '12');
  assert.equal(S.scoreText('copy-cat-easy', 75), '75');
  for (const score of [2, 3601]) assert.equal(S.cleanScore('word-search-term-hard', { initials: 'KAY', icon: 'owl', score }), 'score', String(score));
  assert.deepEqual(S.cleanScore('word-search-term-hard', { initials: 'KAY', icon: 'owl', score: 95 }), { i: 'KAY', icon: 'owl', s: 95 });
  assert.equal(S.placeOf('word-search-song-easy', [{ s: 40 }, { s: 90 }], 60), 1);
  assert.equal(S.placeOf('guess-hard', [{ s: 9 }, { s: 4 }], 5), 1);
  // A blocked word, wherever it is in a run of letters.
  assert.deepEqual(S.blocked('HARPO'), []);
  assert.deepEqual(S.blocked('XXPOOXX'), [[2, 3]]);
});

/* ---- The Worker ---- */

test('a score is kept with its initials and icon, and never the sender’s IP', async () => {
  const { env, storage, names } = makeEnv();
  const r = await post(env, 'copy-cat-easy', { initials: 'kay', icon: 'rocket', score: 6 });
  assert.equal(r.status, 200);
  const out = await r.json();
  assert.deepEqual(out.placed, { today: 1, all: 1 });
  assert.match(out.id, /^[0-9a-z]{8,40}$/);
  assert.deepEqual(out.today, [{ id: out.id, i: 'KAY', icon: 'rocket', s: 6 }]);
  assert.deepEqual(out.all, out.today);
  assert.ok(names.every((n) => n === 'scores'));
  assert.ok(!JSON.stringify([...storage.m]).includes('203.0.113.7'));
  assert.deepEqual(await (await get(env, 'copy-cat-easy')).json(), { today: out.today, all: out.all });
});

test('boards keep the best ten in order, and today’s starts again each day', async () => {
  const { live } = makeEnv();
  const t = Date.UTC(2026, 11, 6, 17);
  for (const [k, s] of [4, 9, 2, 12, 7, 9, 1, 15, 3, 8, 6, 11].entries()) await live.lbAdd(`10.0.0.${k}`, 'copy-cat-hard', { i: 'ABC', icon: 'cat', s }, t + k);
  let b = await live.lbRead('copy-cat-hard', t + 100);
  assert.deepEqual(b.all.map((e) => e.s), [15, 12, 11, 9, 9, 8, 7, 6, 4, 3]);
  assert.deepEqual(b.today.map((e) => e.s), b.all.map((e) => e.s));
  for (const [k, s] of [14, 9, 22, 10].entries()) await live.lbAdd(`10.0.1.${k}`, 'memory-instruments-medium', { i: 'ABC', icon: 'cat', s }, t + k);
  assert.deepEqual((await live.lbRead('memory-instruments-medium', t + 100)).all.map((e) => e.s), [9, 10, 14, 22]);
  b = await live.lbRead('copy-cat-hard', t + DAY);
  assert.deepEqual(b.today, []);
  assert.equal(b.all.length, 10);
  const next = await live.lbAdd('10.0.2.1', 'copy-cat-hard', { i: 'NEW', icon: 'owl', s: 2 }, t + DAY);
  assert.deepEqual(next.placed, { today: 1, all: 0 });
  assert.deepEqual(next.today.map((e) => e.i), ['NEW']);
});

test('bad scores, other sites and big sends are turned away, and nothing is kept', async () => {
  const { env, storage } = makeEnv();
  const ok = { initials: 'KAY', icon: 'owl', score: 5 };
  const cases = [
    [{ ...ok, initials: 'ASS' }, {}, 400, 'initials'],
    [{ ...ok, icon: 'skull' }, {}, 400, 'icon'],
    [{ ...ok, score: -1 }, {}, 400, 'score'],
    [ok, { origin: 'https://evil.example' }, 403, 'forbidden'],
    [ok, { raw: JSON.stringify({ ...ok, extra: 'x'.repeat(2000) }) }, 413, 'too big'],
    [ok, { raw: '{nope' }, 400, 'bad request'],
  ];
  for (const [body, opts, status, error] of cases) {
    const r = await post(env, 'copy-cat-easy', body, opts);
    assert.equal(r.status, status, error);
    assert.equal((await r.json()).error, error);
  }
  assert.equal((await get(env, 'copy-cat-huge')).status, 404);
  assert.equal((await W.default.fetch(new Request('https://mrwashburnmusic.com/api/scores/copy-cat-easy', { method: 'PUT', body: '{}' }), env, {})).status, 405);
  assert.deepEqual([...storage.m.keys()].filter((k) => k.startsWith('lb:')), []);
});

test('one sender can send only so many, and the Worker’s own limit answers first', async () => {
  const { env, live, storage } = makeEnv();
  for (let k = 0; k < W.LB_MAX; k++) assert.equal((await post(env, 'copy-cat-easy', { initials: 'KAY', icon: 'owl', score: 1 + k }, { ip: '1.1.1.1' })).status, 200);
  assert.equal((await post(env, 'copy-cat-easy', { initials: 'KAY', icon: 'owl', score: 99 }, { ip: '1.1.1.1' })).status, 429);
  assert.equal((await post(env, 'copy-cat-easy', { initials: 'MAX', icon: 'dino', score: 98 }, { ip: '2.2.2.2' })).status, 200);
  // Later on, the same sender is welcome again, and the studio forgets who sent what long ago.
  assert.equal((await live.lbAdd('1.1.1.1', 'copy-cat-easy', { i: 'KAY', icon: 'owl', s: 3 }, Date.now() + W.LB_WINDOW + 1000)).busy, undefined);
  await live.lbAll(Date.now() + 2 * W.LB_WINDOW + 2000);
  assert.deepEqual([...storage.m.keys()].filter((k) => k.startsWith('lbwho:')), []);

  const fresh = makeEnv();
  fresh.env.SCORES_LIMIT = { limit: async () => ({ success: false }) };
  assert.equal((await post(fresh.env, 'copy-cat-easy', { initials: 'KAY', icon: 'owl', score: 5 })).status, 429);
  assert.deepEqual([...fresh.storage.m.keys()], []);
});

test('the studio side needs the studio sign-in', async () => {
  const { env } = makeEnv();
  for (const [path, method] of [['all', 'GET'], ['off', 'PUT'], ['copy-cat-easy', 'DELETE'], ['copy-cat-easy/abcdefgh12', 'DELETE']]) {
    const r = await W.default.fetch(new Request('https://mrwashburnmusic.com/studio/api/scores/' + path, { method }), env, {});
    assert.equal(r.status, 401, path);
  }
});

test('the studio sees every board without senders, removes a score, clears a board and turns them off', async () => {
  const { env, storage } = makeEnv();
  const a = await (await post(env, 'copy-cat-medium', { initials: 'KAY', icon: 'owl', score: 8 }, { ip: '1.1.1.1' })).json();
  await post(env, 'copy-cat-medium', { initials: 'MAX', icon: 'dino', score: 5 }, { ip: '2.2.2.2' });
  await post(env, 'memory-words-easy', { initials: 'ELI', icon: 'frog', score: 4 }, { ip: '3.3.3.3' });
  let all = await (await studio(env, 'all')).json();
  assert.equal(all.off, false);
  assert.deepEqual(Object.keys(all.boards).sort(), Object.keys(S.BOARDS).sort());
  assert.deepEqual(all.boards['copy-cat-medium'].all.map((e) => e.i), ['KAY', 'MAX']);
  assert.ok(Object.values(all.boards).every((b) => [...b.today, ...b.all].every((e) => !('who' in e) && typeof e.at === 'number')));

  assert.deepEqual(await (await studio(env, `copy-cat-medium/${a.id}`, 'DELETE')).json(), { ok: true, removed: 2 });
  assert.equal((await studio(env, 'copy-cat-medium/../x', 'DELETE')).status, 404);
  assert.equal((await studio(env, 'nope', 'DELETE')).status, 404);
  all = await (await studio(env, 'all')).json();
  assert.deepEqual(all.boards['copy-cat-medium'].all.map((e) => e.i), ['MAX']);
  await studio(env, 'memory-words-easy', 'DELETE');
  assert.equal(await storage.get('lb:memory-words-easy'), undefined);

  assert.deepEqual(await (await studio(env, 'off', 'PUT', { off: true })).json(), { ok: true, off: true });
  assert.deepEqual(await (await get(env, 'copy-cat-medium')).json(), { off: true });
  assert.deepEqual(await (await post(env, 'copy-cat-medium', { initials: 'NEW', icon: 'owl', score: 30 })).json(), { off: true });
  await studio(env, 'off', 'PUT', { off: false });
  assert.deepEqual((await (await get(env, 'copy-cat-medium')).json()).all.map((e) => e.i), ['MAX']);
});

test('feedback from a game is the studio’s Games part', async () => {
  const { env } = makeEnv();
  const r = await W.default.fetch(new Request('https://mrwashburnmusic.com/api/feedback', { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '1.2.3.4', Origin: 'https://mrwashburnmusic.com' },
    body: JSON.stringify({ page: '/games/memory/', message: 'More cards!' }) }), env, {});
  assert.equal(r.status, 200);
  assert.equal((await env.LIVE.get().fbAll()).items[0].part, 'site-games');
});

/* ---- What the games play ---- */

const SOUNDS = JSON.parse(fs.readFileSync(new URL('assets/sounds/index.json', ROOT), 'utf8')).instruments;

test('Copy Cat offers a song only on a keyboard with all its notes', () => {
  for (const kb of Object.values(KEYBOARDS)) {
    for (const s of songsFor(kb)) assert.ok(s.phrases.flat().every(([m]) => kb.notes.includes(m)), `${s.id} on ${kb.id}`);
    const zones = SOUNDS[kb.sound].zones.map((z) => z.midi);
    assert.ok(Math.min(...zones) <= kb.notes[0] + 7 && Math.max(...zones) >= kb.notes.at(-1) - 7, kb.sound);
  }
  assert.deepEqual(songsFor(KEYBOARDS.easy).map((s) => s.id), ['hot-cross-buns', 'mary', 'ode-to-joy']);
  assert.ok(SONGS.every((s) => songsFor(KEYBOARDS.hard).includes(s)));
});

test('Copy Cat’s drums: a beat longer each time, rests only between, two drums on Hard, and a rhythm judged by its own beat', () => {
  const random = seeded(7);
  const seen = { rest: 0, high: 0 };
  for (const L of Object.values(DR.DRUM_LEVELS)) {
    assert.ok(L.sounds.every((x) => SOUNDS[x]?.kind === 'hit'), L.id);
    assert.equal(L.colors.length, L.sounds.length);
    for (let game = 0; game < 40; game++) {
      let p = [];
      for (let round = 0; round < 12; round++) {
        const next = DR.grow(p, L.id, random);
        // The same pattern, then a beat more (with a rest before it, now and then).
        assert.deepEqual(next.slice(0, p.length), p);
        const added = next.slice(p.length);
        assert.ok(added.length === 1 || (added.length === 2 && added[0].b === 'rest'), JSON.stringify(added));
        assert.notEqual(next.at(-1).b, 'rest');
        p = next;
      }
      assert.notEqual(p[0].b, 'rest');
      assert.ok(p.every((x, k) => !(x.b === 'rest' && p[k + 1]?.b === 'rest')));
      assert.ok(p.every((x) => L.beats.includes(x.b)), L.id);
      assert.ok(p.every((x) => x.d.length === { du: 1, dude: 2, rest: 0 }[x.b] && x.d.every((d) => d < L.sounds.length)));
      seen.rest += L.id === 'easy' ? 0 : p.filter((x) => x.b === 'rest').length;
      seen.high += p.flatMap((x) => x.d).filter((d) => d === 1).length;
    }
  }
  assert.ok(seen.rest > 20 && seen.high > 20, JSON.stringify(seen));
  // Each hit, in beats from the first.
  const pattern = [{ b: 'du', d: [0] }, { b: 'dude', d: [1, 0] }, { b: 'rest', d: [] }, { b: 'du', d: [1] }];
  const want = DR.hits(pattern);
  assert.deepEqual(want, [{ at: 0, drum: 0 }, { at: 1, drum: 1 }, { at: 1.5, drum: 0 }, { at: 3, drum: 1 }]);
  // The rhythm from the player's first hit, at Mookie's speed or a little off it, give or take a little.
  const B = 600;
  const taps = (ats, scale = 1) => ats.map((a) => 5000 + a * B * scale);
  assert.ok(DR.judge(want, taps([0, 1, 1.5, 3]), B));
  assert.ok(DR.judge(want, taps([0, 1, 1.5, 3], 1.2), B));
  assert.ok(DR.judge(want, taps([0, 1, 1.5, 3], 0.85), B));
  assert.ok(DR.judge(want, taps([0, 1.15, 1.6, 2.85]), B));
  assert.ok(!DR.judge(want, taps([0, 1, 1.5, 3], 1.5), B), 'far too slow');
  assert.ok(!DR.judge(want, taps([0, 1, 2, 3]), B), 'du du du du');
  assert.ok(!DR.judge(want, taps([0, 1, 1.5, 2]), B), 'no rest');
  assert.ok(!DR.judge(want, taps([0, 1, 1.5]), B), 'one short');
  assert.ok(!DR.judge(want, taps([0, 0.1, 0.2, 0.3]), B), 'all at once');
  assert.ok(DR.judge(DR.hits([{ b: 'du', d: [0] }]), [123], B));
  // The rhythm as drawn: a beat for each, a note for each hit, marked with its drum.
  const svg = beats(pattern.map((x) => x.b), want.map((h) => h.drum));
  assert.equal((svg.match(/class="beat/g) || []).length, 4);
  assert.deepEqual([...svg.matchAll(/class="hit (d\d)"/g)].map((m) => m[1]), ['d0', 'd1', 'd0', 'd1']);
});

test('Music Memory: each game’s pairs look and sound different, and every card has its picture and sound', () => {
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const level = { easy: 1, medium: 2, hard: 3 };
  for (const deck of Object.keys(D.DECKS)) {
    for (const [size, { pairs }] of Object.entries(D.SIZES)) {
      for (let k = 0; k < 40; k++) {
        const got = D.draw(deck, size, random);
        assert.equal(got.length, pairs, `${deck} ${size}`);
        assert.equal(new Set(got.map((p) => p.group)).size, pairs, `${deck} ${size}`);
        assert.ok(got.every((p) => p.level <= level[size]), `${deck} ${size}`);
      }
    }
  }
  for (const p of D.INSTRUMENTS) assert.ok(art(p.id), p.id);
  for (const p of D.WORDS) assert.ok(SYMBOLS.includes(p.id) && symbol(p.id).startsWith('<svg viewBox="'), p.id);
  for (const p of [...D.INSTRUMENTS, ...D.WORDS]) {
    for (const part of p.sound) {
      const spec = SOUNDS[part.i];
      assert.ok(spec, `${p.id}: ${part.i}`);
      if (spec.kind === 'hit') continue;
      const zones = spec.zones.map((z) => z.midi);
      for (const [, m] of part.n) assert.ok(m >= Math.min(...zones) && m <= Math.max(...zones), `${p.id}: ${part.i} ${m}`);
    }
  }
  assert.deepEqual(D.WORDS.find((p) => p.id === 'rest').sound, []);
  assert.deepEqual([[3, 3], [5, 3], [6, 2], [8, 2], [9, 1]].map(([t]) => D.stars('easy', t)), [3, 3, 2, 2, 1]);
});

test('the word games’ words: capitals, once each in their kind, with their pictures and sounds, a song’s word in its title', () => {
  const seen = {};
  for (const x of WD.WORDS) {
    assert.match(x.w, /^[A-Z]{3,12}$/, x.w);
    assert.ok(WD.KINDS[x.kind] && [1, 2, 3].includes(x.level), x.w);
    assert.ok(!(seen[x.kind] ||= new Set()).has(x.w), `${x.w} twice`);
    seen[x.kind].add(x.w);
    if (x.kind === 'instrument') assert.ok(art(x.art) && (x.family === null || WD.FAMILIES[x.family].includes(x.id)), x.w);
    if (x.kind === 'term') assert.ok(x.clue && (x.symbol ? SYMBOLS.includes(x.symbol) : x.pic), x.w);
    if (x.kind === 'song') {
      assert.ok(x.pic && WD.blankTitle(x), `${x.w}: ${x.song}`);
      assert.ok(!x.tune || SONGS.some((song) => song.id === x.tune), x.w);
    }
    for (const part of x.sound || []) assert.ok(SOUNDS[part.i], `${x.w}: ${part.i}`);
  }
  for (const id of Object.values(WD.FAMILIES).flat()) assert.ok(art(id), id);
  assert.deepEqual(WD.blankTitle(WD.WORDS.find((x) => x.w === 'BUNS')), ['Hot Cross ', '']);
  // A game's words never look alike.
  const random = seeded(3);
  for (let k = 0; k < 60; k++) {
    const got = WD.pickWords(WD.WORDS, 12, random);
    assert.equal(new Set(got.map((x) => x.w)).size, 12);
    assert.equal(new Set(got.map((x) => x.art || x.symbol || x.pic)).size, 12);
  }
});

test('Word Search: each grid holds its words just once, along its lines, and spells nothing blocked by chance', () => {
  const random = seeded(11);
  const rev = (w) => [...w].reverse().join('');
  for (const kind of Object.keys(WD.KINDS)) {
    for (const [size, z] of Object.entries(WS.SIZES)) {
      for (let k = 0; k < 20; k++) {
        const words = WS.wordsFor(kind, size, random);
        assert.equal(words.length, z.words, `${kind} ${size}`);
        for (const x of words) {
          assert.ok(x.kind === kind && x.w.length <= z.n, x.w);
          assert.ok(size === 'easy' ? x.level === 1 : size === 'medium' ? x.level <= 2 : x.level >= 2, `${size}: ${x.w}`);
          for (const y of words) if (y !== x) assert.ok(WS.apart(x.w, y.w), `${x.w} ${y.w}`);
        }
        const { grid, placed } = WS.makeGrid(words.map((x) => x.w), size, random);
        assert.ok(grid.length === z.n && grid.every((row) => row.length === z.n && row.every((L) => /^[A-Z]$/.test(L))));
        const owner = new Map();
        for (const p of placed) {
          assert.ok(z.diagonal || !p.dr || !p.dc, `${p.w} on a diagonal in ${size}`);
          for (let j = 0; j < p.w.length; j++) {
            assert.equal(grid[p.r + p.dr * j][p.c + p.dc * j], p.w[j], p.w);
            const at = `${p.r + p.dr * j},${p.c + p.dc * j}`;
            owner.set(at, [...(owner.get(at) || []), p.w]);
          }
        }
        const runs = WS.lines(z.n).flatMap((cells) => [cells, [...cells].reverse()]).map((cells) => [cells, cells.map(([r, c]) => grid[r][c]).join('')]);
        for (const p of placed) {
          let times = 0;
          for (const [, text] of runs) for (let i = text.indexOf(p.w); i >= 0; i = text.indexOf(p.w, i + 1)) times++;
          assert.equal(times, p.w === rev(p.w) ? 2 : 1, p.w);
        }
        for (const [cells, text] of runs) {
          for (const [at, len] of S.blocked(text)) {
            const by = cells.slice(at, at + len).map(([r, c]) => owner.get(`${r},${c}`) || []);
            assert.ok(by[0].some((w) => by.every((o) => o.includes(w))), `${text.slice(at, at + len)} by chance in ${size}`);
          }
        }
      }
    }
  }
  // A drag snaps to a line inside the grid; two taps make a line, or none.
  assert.deepEqual(WS.snap({ r: 0, c: 0 }, { r: 1, c: 4 }, 6, false), { r: 0, c: 4 });
  assert.deepEqual(WS.snap({ r: 2, c: 2 }, { r: 2, c: 9 }, 6, false), { r: 2, c: 5 });
  assert.deepEqual(WS.snap({ r: 0, c: 0 }, { r: 3, c: 4 }, 10, true), { r: 4, c: 4 });
  assert.equal(WS.between({ r: 0, c: 0 }, { r: 1, c: 2 }), null);
  assert.equal(WS.between({ r: 5, c: 0 }, { r: 2, c: 3 }).length, 4);
});

test('Guess the Word: a level’s own words first, then the level below’s, none twice; every groove brings its band in part by part', () => {
  const random = seeded(5);
  for (const [level, L] of Object.entries(GL.LEVELS)) {
    const q = GL.queue(level, random);
    assert.equal(new Set(q.map((x) => x.w)).size, q.length, level);
    const split = q.findIndex((x) => x.level !== L.n);
    assert.ok(split === -1 ? L.n === 1 : split >= 20, level);
    assert.ok(q.slice(split === -1 ? q.length : split).every((x) => x.level === L.n - 1), level);
    if (level === 'easy') assert.ok(q.every((x) => x.level === 1 && x.w.length <= 6));
  }
  const list = GV.check(fixed('musician-maker/grooves.json').grooves);
  assert.ok(list.length >= 3);
  for (const g of list) {
    assert.deepEqual(Object.keys(g.seats).sort(), [...GV.LAYERS].sort(), g.name);
    assert.equal(new Set(Object.values(g.seats)).size, 5, `${g.name}: each seat drawn differently`);
    for (const a of Object.values(g.seats)) assert.ok(art(a), `${g.name}: ${a}`);
    for (const inst of Object.keys(GV.instrumentsOf(g))) assert.ok(SOUNDS[inst], `${g.name}: ${inst}`);
    let before = 0;
    for (let on = 1; on <= 5; on++) {
      const n = Array.from({ length: g.beats }, (_, k) => GV.beatNotes(g, k, on, 0.5).length).reduce((a, b) => a + b);
      assert.ok(n > before, `${g.name}: part ${on} adds notes`);
      before = n;
    }
  }
  assert.deepEqual(GV.check([{ ...list[0], hidden: true }]), []);
  assert.deepEqual(GV.check(null), []);
});

test('Cat on a Wire: every section’s notes have a tune, in tune and in time; the lesson goes line, space, the same line', () => {
  for (const s of CW.SONGS) {
    // Its chords are whole bars, and its notes fill them.
    const beats = s.notes.reduce((a, [, b]) => a + b, 0);
    assert.equal(s.chords.length % 4, 0, s.name);
    assert.ok(Math.abs(beats - s.pick - s.chords.length * s.pulse) < 1e-9, s.name);
  }
  for (const [id, L] of Object.entries(CW.LEVELS)) {
    for (const [clef, { top, bottom }] of Object.entries(CW.STAFF)) {
      for (const set of L[clef]) {
        const at = `${id} ${clef} ${set.map(CW.nameOf).join('')}`;
        assert.ok(set.every((d) => d >= bottom - 2 && d <= top + 2), `${at}: no more than a ledger line off the staff`);
        const can = CW.SONGS.filter((s) => CW.fits(s, set).length);
        assert.ok(can.length, `${at}: a tune`);
        for (const s of can) {
          for (const low of CW.fits(s, set)) {
            const doh = CW.midi(low + s.base);
            for (const [n] of s.notes) assert.ok([0, 2, 4, 5, 7, 9, 11].includes((CW.midi(low + n) - doh + 24) % 12), `${at}: ${s.name} in its key`);
          }
        }
      }
      assert.ok(S.BOARDS[`cat-on-a-wire-${L.grand ? id : `${clef}-${id}`}`]?.order === 'high', `${id} ${clef}: a board`);
    }
  }
  assert.deepEqual([CW.midi(28), CW.nameOf(28), CW.midi(32), CW.nameOf(32)], [60, 'C', 67, 'G']);
  for (const birds of Object.values(CW.LESSON)) {
    assert.deepEqual(birds.map((b) => CW.onLine(b.d, b.staff)), [true, false, true]);
    assert.deepEqual(birds[2], birds[0]);
  }
});

test('Fish Finder: every note is a fair step up or down inside its level, and there’s less and less time for it', () => {
  for (const [id, L] of Object.entries(FF.LEVELS)) {
    let up = 0, n = 0;
    for (let game = 0; game < 60; game++) {
      let at = FF.MIDDLE;
      const ways = [];
      for (let stage = 0; stage < 12; stage++) {
        const [least, most] = FF.gapOf(id, stage);
        for (let k = 0; k < FF.SCHOOL; k++) {
          const m = FF.nextNote(id, stage, at, ways), gap = Math.abs(m - at);
          assert.ok(m >= FF.LOW && m <= FF.HIGH && gap >= least && gap <= most && L.scale.includes(m % 12), `${id}, place ${stage}: ${at} to ${m}`);
          ways.push(m > at ? 1 : -1);
          assert.ok(ways.length < 4 || new Set(ways.slice(-4)).size > 1, 'never four the same way');
          up += m > at;
          n++;
          at = m;
        }
      }
    }
    assert.ok(Math.abs(up / n - 0.5) < 0.05, `${id}: up as often as down (${up / n})`);
    // Shorter at every place, down to about a second, so no game goes on for good.
    const waits = Array.from({ length: 24 }, (_, stage) => FF.waitOf(id, stage));
    waits.forEach((w, k) => assert.ok(!k || w < waits[k - 1] || w === 1.2, `${id}: ${waits}`));
    assert.equal(waits.at(-1), 1.2);
    assert.ok(FF.waitOf(id, 0, 'slower') > waits[0] && FF.waitOf(id, 0, 'faster') < waits[0]);
    assert.ok(S.BOARDS[`fish-finder-${id}`]?.order === 'high', `${id}: a board`);
  }
  assert.ok(FF.waitOf('easy', 0) > FF.waitOf('medium', 0) && FF.waitOf('medium', 0) > FF.waitOf('hard', 0));
});

test('Trivia: each round asks its level’s questions, the right answer always among the choices, with its sounds and pictures', () => {
  const random = seeded(9);
  const titles = new Set(WD.WORDS.filter((x) => x.kind === 'song').map((x) => x.song));
  const MEASURE = {
    faster: (n) => n[0][0] - n[1][0], slower: (n) => n[1][0] - n[0][0],
    louder: (n) => n[0][3], softer: (n) => -n[0][3],
    higher: (n) => n[0][1], lower: (n) => -n[0][1],
    longer: (n) => n[0][2], shorter: (n) => -n[0][2],
  };
  for (const [level, L] of Object.entries(TV.LEVELS)) {
    const types = new Set();
    for (let k = 0; k < 300; k++) {
      const qs = TV.round(level, random);
      assert.equal(qs.length, L.count, level);
      assert.equal(new Set(qs.map((q) => q.ask + q.answer)).size, qs.length, `${level}: a question twice`);
      qs.forEach((q, j) => {
        types.add(q.type);
        assert.ok(j === 0 || q.type !== qs[j - 1].type, `${level}: two ${q.type} in a row`);
        const ids = q.choices.map((c) => c.id);
        assert.ok(ids.length >= 2 && ids.length <= 4 && new Set(ids).size === ids.length && ids.includes(q.answer), q.ask);
        for (const part of [q.sound, ...q.choices.map((c) => c.sound)].filter(Boolean).flat()) assert.ok(SOUNDS[part.i], `${q.ask} ${part.i}`);
        if (q.play === 'auto') assert.ok(q.sound?.length, q.ask);
        if (q.layout === 'pics') assert.ok(q.choices.every((c) => art(c.art) && c.label), q.ask);
        if (q.layout === 'symbols') assert.ok(q.choices.every((c) => SYMBOLS.includes(c.symbol)), q.ask);
        if (q.type === 'ear') assert.deepEqual(q.sound, WD.WORDS.find((x) => x.kind === 'instrument' && x.id === q.answer).sound);
        if (q.type === 'compare') {
          assert.ok(q.play === 'pair' && q.choices.every((c) => c.sound), q.ask);
          const [a, b] = q.choices.map((c) => MEASURE[q.ask.match(/^Which is (\w+)\?$/)[1]](c.sound[0].n));
          assert.ok(a !== b && (a > b ? '1' : '2') === q.answer, q.ask);
        }
        if (q.type === 'count') assert.equal(q.sound[0].n.length, Number(q.answer));
        if (q.type === 'rhythm') {
          assert.ok(q.choices.every((c) => c.beats.length === 4 && c.beats.some((x) => x !== 'rest')), q.ask);
          assert.deepEqual(q.sound, TV.rhythmSound(q.answer.split(' ')));
        }
        if (q.type === 'song') {
          for (const c of q.choices) {
            assert.ok(titles.has(c.label), c.label);
            assert.equal(new RegExp(`\\b${q.answer}\\b`).test(c.label.toUpperCase()), c.id === q.answer, `${q.ask} ${c.label}`);
          }
        }
        if (q.type === 'family') {
          const F = WD.FAMILIES;
          const yes = /strings/.test(q.ask) ? F.strings : /blow/.test(q.ask) ? [...F.woodwinds, ...F.brass] : F.hit;
          for (const c of q.choices) assert.equal(yes.includes(c.id), c.id === q.answer, `${q.ask} ${c.id}`);
        }
      });
    }
    assert.ok(['ear', 'compare', 'count', 'song', 'family'].every((t) => types.has(t)), level);
    if (level !== 'easy') assert.ok(types.has('rhythm') && types.has('symbol'), level);
  }
  assert.deepEqual([[6, 6], [5, 6], [4, 6], [3, 6]].map(([right, all]) => TV.stars(right, all)), [3, 2, 2, 1]);
  assert.equal(TV.thing({ w: 'OWL' }), 'an owl');
  assert.equal(TV.thing({ w: 'BUNS' }), 'buns');
});

/* ---- Game options (games/options.js) ---- */

/* A song as Kyle might add it (London Bridge, traditional), and the MusicXML it comes from: a
   chord, a second voice, a grace note, a rest and a tie, which the tune leaves out or joins. */
const LONDON = { id: 'london-bridge', name: 'London Bridge', pic: '🎵', on: true, bpm: 108, open: 7,
  notes: [[67, 1.5], [69, 0.5], [67, 1], [65, 1], [64, 1], [65, 1], [67, 2], [62, 1], [64, 1], [65, 1], [0, 1], [64, 1], [65, 1], [67, 2]] };
const n = (step, dur, more = '') => `<note>${more.includes('<rest/>') ? '' : `<pitch><step>${step}</step><octave>4</octave></pitch>`}${more}<duration>${dur}</duration><voice>1</voice></note>`;
const LONDON_XML = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="3.1"><work><work-title>London Bridge</work-title></work>
<part-list><score-part id="P1"><part-name>Voice</part-name></score-part></part-list>
<part id="P1">
<measure number="1"><attributes><divisions>2</divisions></attributes><direction><sound tempo="108"/></direction>
${n('G', 3)}<note><chord/><pitch><step>E</step><octave>4</octave></pitch><duration>3</duration><voice>1</voice></note>${n('A', 1)}${n('G', 2)}${n('F', 2)}
<backup><duration>8</duration></backup><note><pitch><step>C</step><octave>4</octave></pitch><duration>8</duration><voice>2</voice></note></measure>
<measure number="2">${n('E', 2)}${n('F', 2)}<note><grace/><pitch><step>A</step><octave>4</octave></pitch><voice>1</voice></note>${n('G', 4)}</measure>
<measure number="3">${n('D', 2)}${n('E', 2)}${n('F', 2)}${n('', 2, '<rest/>')}</measure>
<measure number="4">${n('E', 2)}${n('F', 2)}${n('G', 2, '<tie type="start"/>')}${n('G', 2, '<tie type="stop"/>')}</measure>
</part></score-partwise>`;

test('Name That Tune’s songs: Copy Cat’s, and Kyle’s made right; a round asks each once with others to choose from, and more of it after a miss', () => {
  // Copy Cat's songs, each opening with its first phrase.
  assert.deepEqual(NT.BUILT_IN.map((t) => [t.id, t.name, t.pic, t.open, t.notes.length]),
    SONGS.map((x) => [x.id, x.name, x.pic, x.phrases[0].length, x.phrases.flat().length]));
  // What the studio publishes, made right, or turned away.
  assert.deepEqual(NT.clean({}), { off: [], tunes: [] });
  assert.deepEqual(NT.clean({ off: ['mary', 'nope', 'mary'], tunes: [LONDON] }), { off: ['mary'], tunes: [LONDON] });
  for (const bad of [null, [], 'x', { tunes: {} }]) assert.equal(NT.clean(bad), 'not tunes', JSON.stringify(bad));
  const broken = [{ ...LONDON, id: 'Mary!' }, { ...LONDON, id: 'mary' }, { ...LONDON, name: '  ' }, { ...LONDON, notes: [[60, 1], [62, 1]] },
    { ...LONDON, notes: [...LONDON.notes, [130, 1]] }, { ...LONDON, notes: [...LONDON.notes, [60, 0]] }, { ...LONDON, notes: [...LONDON.notes, ['C', 1]] }];
  for (const t of broken) assert.equal(NT.clean({ tunes: [t] }), 'tune 1 isn’t right'.replace('’', "'"), JSON.stringify(t).slice(0, 80));
  assert.equal(NT.clean({ tunes: [LONDON, LONDON] }), 'two tunes with one id');
  assert.equal(NT.clean({ tunes: Array.from({ length: 61 }, (_, k) => ({ ...LONDON, id: `t${k}` })) }), 'too many tunes');
  const fixed = NT.clean({ tunes: [{ ...LONDON, name: ' London   Bridge ', pic: '<b>', on: 'yes', bpm: 999, open: 999, notes: [...LONDON.notes, ...Array(500).fill([60, 0.33333])] }] }).tunes[0];
  assert.deepEqual([fixed.name, fixed.pic, fixed.on, fixed.bpm, fixed.open, fixed.notes.length, fixed.notes.at(-1)], ['London Bridge', '🎵', true, 220, 400, 400, [60, 0.333]]);
  assert.equal(NT.cleanPic('🌉'), '🌉');
  assert.equal(NT.cleanPic('A'), '🎵');
  // Every song, Copy Cat's first; the ones on.
  const pub = NT.clean({ off: ['mary'], tunes: [LONDON, { ...LONDON, id: 'quiet', on: false }] });
  assert.deepEqual(NT.all(pub).map((t) => t.id), [...SONGS.map((x) => x.id), 'london-bridge', 'quiet']);
  assert.deepEqual(NT.playing(pub).map((t) => t.id), [...SONGS.map((x) => x.id).filter((id) => id !== 'mary'), 'london-bridge']);
  assert.deepEqual(NT.playing(null).map((t) => t.id), SONGS.map((x) => x.id));
  assert.equal(NT.slug('Frère Jacques!'), 'frere-jacques');
  // A round: each song once, the right one always among the choices, as many choices as the level has.
  const random = seeded(5);
  const tunes = NT.playing(pub);
  for (const [level, L] of Object.entries(NT.LEVELS)) {
    for (let k = 0; k < 20; k++) {
      const r = NT.round(level, tunes, 5, random);
      assert.equal(r.length, 5);
      assert.equal(new Set(r.map((q) => q.tune.id)).size, 5);
      for (const q of r) {
        assert.equal(q.choices.length, L.choices);
        assert.equal(new Set(q.choices.map((t) => t.id)).size, L.choices);
        assert.ok(q.choices.includes(q.tune));
      }
    }
  }
  assert.equal(NT.round('easy', tunes.slice(0, 2), 6, random).length, 2);
  assert.equal(NT.round('medium', tunes.slice(0, 2), 6, random)[0].choices.length, 2);
  // How much Mookie plays: the opening (Hard: four notes of it), and another opening's worth after each miss.
  assert.deepEqual([0, 1, 2, 5].map((m) => NT.heard(LONDON, 'easy', m)), [7, 14, 14, 14]);
  assert.deepEqual([0, 1].map((m) => NT.heard(LONDON, 'hard', m)), [4, 11]);
  assert.equal(NT.heard(NT.BUILT_IN[0], 'hard'), 3);
  assert.deepEqual([NT.stars(5, 5), NT.stars(3, 5), NT.stars(2, 5)], [3, 2, 1]);
});

test('the studio publishes Name That Tune’s songs (signed in only), and the site gives them out', async () => {
  const { env } = makeEnv();
  const site = (path, init) => W.default.fetch(new Request('https://mrwashburnmusic.com' + path, init), env, {});
  const put = (body, headers = {}) => site('/studio/api/live/tunes', { method: 'PUT', headers, body });
  assert.equal((await site('/api/live/tunes.json')).status, 404);
  const mine = { off: ['twinkle'], tunes: [LONDON] };
  assert.equal((await put(JSON.stringify(mine))).status, 401);
  const kyle = await signIn();
  try {
    for (const bad of ['nope', '[]', JSON.stringify({ tunes: [{ ...LONDON, notes: [] }] }), 'x'.repeat(600 * 1024)]) {
      assert.ok([400, 413].includes((await put(bad, kyle.headers)).status), bad.slice(0, 20));
    }
    assert.equal((await put(JSON.stringify(mine), kyle.headers)).status, 200);
    const r = await site('/api/live/tunes.json');
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), mine);
  } finally {
    kyle.done();
  }
});

test('game options: every game, all it has, the defaults in the repo, and nothing wrong kept', () => {
  const ids = (o) => Object.keys(o);
  const f = (game, key) => O.GAMES.find((g) => g.id === game).fields.find((x) => x.key === key);
  assert.deepEqual(O.GAMES.map((g) => g.id), ['copy-cat', 'memory', 'word-search', 'guess', 'cat-on-a-wire', 'fish-finder', 'trivia', 'name-that-tune', 'conductor']);
  // Each names just what its game has.
  assert.deepEqual(ids(f('copy-cat', 'keyboards').items), Object.keys(KEYBOARDS));
  assert.deepEqual(ids(f('copy-cat', 'glow').items), Object.keys(KEYBOARDS));
  assert.deepEqual(ids(f('copy-cat', 'songs').items), SONGS.map((x) => x.id));
  assert.deepEqual(ids(f('copy-cat', 'drums').items), Object.keys(DR.DRUM_LEVELS));
  assert.deepEqual(ids(f('copy-cat', 'rhythm').items), Object.keys(DR.DRUM_LEVELS));
  assert.deepEqual(ids(f('memory', 'decks').items), Object.keys(D.DECKS));
  assert.deepEqual(ids(f('memory', 'sizes').items), Object.keys(D.SIZES));
  assert.deepEqual(ids(f('word-search', 'kinds').items), Object.keys(WD.KINDS));
  assert.deepEqual(ids(f('word-search', 'sizes').items), Object.keys(WS.SIZES));
  assert.deepEqual(ids(f('guess', 'levels').items), Object.keys(GL.LEVELS));
  assert.deepEqual(ids(f('guess', 'kinds').items), Object.keys(WD.KINDS));
  assert.deepEqual(ids(f('cat-on-a-wire', 'levels').items), Object.keys(CW.LEVELS));
  assert.deepEqual(ids(f('cat-on-a-wire', 'clefs').items), Object.keys(CW.STAFF));
  assert.deepEqual(ids(f('cat-on-a-wire', 'songs').items), CW.SONGS.map((x) => x.id));
  assert.deepEqual(ids(f('fish-finder', 'levels').items), Object.keys(FF.LEVELS));
  assert.deepEqual(ids(f('trivia', 'levels').items), Object.keys(TV.LEVELS));
  assert.deepEqual(ids(f('trivia', 'types').items), TV.TYPES);
  assert.deepEqual(ids(f('name-that-tune', 'levels').items), Object.keys(NT.LEVELS));
  assert.deepEqual(ids(f('name-that-tune', 'count').items), Object.keys(NT.LEVELS));
  // The defaults are the games as they were.
  const d = O.complete();
  assert.deepEqual(d.trivia.count, Object.fromEntries(Object.values(TV.LEVELS).map((L) => [L.id, L.count])));
  assert.deepEqual(d['word-search'].diagonal, Object.fromEntries(Object.values(WS.SIZES).map((x) => [x.id, x.diagonal])));
  assert.deepEqual([d['copy-cat'].fish, d['copy-cat'].speed, d.guess.tries], [3, 'normal', 6]);
  assert.deepEqual([O.onIds(d['copy-cat'].modes), O.onIds(d['copy-cat'].drums), O.onIds(d['copy-cat'].rhythm)], [['marathon', 'songs', 'drums'], ['easy', 'medium', 'hard'], ['easy']]);
  assert.ok(O.GAMES.every((g) => d[g.id].on));
  // Name That Tune starts as coming soon, and the Conductor isn't ready: coming soon or off, never to play.
  assert.deepEqual(O.GAMES.filter((g) => d[g.id].soon).map((g) => g.id), ['name-that-tune', 'conductor']);
  assert.deepEqual(O.GAMES.filter((g) => O.playable(d[g.id])).map((g) => g.id), ['copy-cat', 'memory', 'word-search', 'guess', 'cat-on-a-wire', 'fish-finder', 'trivia']);
  const later = O.complete({ 'name-that-tune': { soon: false }, conductor: { on: true, soon: false }, guess: { soon: true } });
  assert.deepEqual([later['name-that-tune'], later.conductor, later.guess.soon].map((x) => (typeof x === 'object' ? O.playable(x) : x)), [true, false, true]);
  assert.deepEqual(O.complete({ conductor: { on: false } }).conductor, { on: false, soon: true });
  // A game with leaderboards can turn them off, and only those.
  const withBoards = new Set(Object.values(S.BOARDS).map((b) => b.gameId));
  for (const g of O.GAMES) assert.equal(g.fields.some((x) => x.key === 'board'), withBoards.has(g.id), g.id);
  // The games page has the same games, and the repo's copy is whole options as tools/pull_live.py writes them
  // (what Kyle last published, so not always the defaults).
  const hub = fs.readFileSync(new URL('games/index.html', ROOT), 'utf8');
  assert.deepEqual([...hub.matchAll(/data-game="([^"]+)"/g)].map((m) => m[1]).sort(), O.GAMES.map((g) => g.id).sort());
  const repo = fs.readFileSync(new URL('games/options.json', ROOT), 'utf8');
  assert.equal(repo, JSON.stringify(O.complete(JSON.parse(repo)), null, 1) + '\n');

  // Anything not right is the default; a set keeps at least one on (unless none is fine).
  const o = O.complete({
    'copy-cat': { on: 'no', fish: 99, speed: 'warp', keyboards: { easy: false, medium: false, hard: false }, glow: { easy: false },
      songs: { mary: false, nope: true }, board: 0 },
    trivia: { count: { easy: 2.4, medium: 40, hard: '9' }, types: { ear: false } },
    guess: { tries: 4.6, kinds: { song: false } }, memory: [], nope: { on: false } });
  assert.deepEqual(o['copy-cat'], { ...d['copy-cat'], fish: 5, glow: { easy: false, medium: false, hard: false }, songs: { ...d['copy-cat'].songs, mary: false } });
  assert.deepEqual(o.trivia.count, { easy: 3, medium: 12, hard: 8 });
  assert.deepEqual(O.onIds(o.trivia.types), TV.TYPES.filter((t) => t !== 'ear'));
  assert.deepEqual([o.guess.tries, O.onIds(o.guess.kinds)], [5, ['instrument', 'term']]);
  assert.deepEqual(o.memory, d.memory);
  assert.deepEqual(Object.keys(o), O.GAMES.map((g) => g.id));
  // What the studio publishes has to be some game's options.
  for (const bad of [null, [], 'x', 7, {}, { nope: {} }, { 'copy-cat': 'on' }]) assert.equal(O.clean(bad), 'no games', JSON.stringify(bad));
  assert.deepEqual(O.clean({ memory: { on: false } }), { ...d, memory: { ...d.memory, on: false } });
  // A game that's off or coming soon has its leaderboards off too; Trivia has none.
  assert.deepEqual(O.boardsOff(O.complete({ memory: { on: false }, guess: { board: false }, trivia: { on: false } })), ['memory', 'guess']);
  assert.deepEqual(O.boardsOff(O.complete({ 'word-search': { soon: true } })), ['word-search']);
});

test('game options shape the games: Trivia’s rounds, Guess the Word’s words, Word Search’s diagonals', () => {
  const random = seeded(31);
  // Trivia: just the kinds that are on, as many as asked.
  for (let k = 0; k < 30; k++) {
    const r = TV.round('easy', random, { types: ['ear', 'song'], count: 10 });
    assert.equal(r.length, 10);
    assert.ok(r.every((q) => q.type === 'ear' || q.type === 'song'), r.map((q) => q.type).join());
    // Fewer: that many different kinds.
    assert.equal(new Set(TV.round('hard', random, { count: 3 }).map((q) => q.type)).size, 3);
    // A level with none of its own kinds on asks the others that are.
    assert.deepEqual([...new Set(TV.round('easy', random, { types: ['term', 'symbol'] }).map((q) => q.type))].sort(), ['symbol', 'term']);
  }
  // Guess the Word: just the kinds of word that are on, still that level's words first.
  const q = GL.queue('medium', random, ['song']);
  assert.ok(q.length > 5 && q.every((x) => x.kind === 'song'));
  assert.ok(q.findIndex((x) => x.level === 1) > q.findLastIndex((x) => x.level === 2));
  // Word Search: words on the diagonals where they're on, and never where they're off.
  const grid = (words, size, diagonal) => { for (;;) { const m = WS.makeGrid(words, size, random, diagonal); if (m) return m; } };
  const easy = WS.wordsFor('instrument', 'easy', random).map((x) => x.w);
  let slanted = 0;
  for (let k = 0; k < 30; k++) slanted += grid(easy, 'easy', true).placed.filter((p) => p.dr && p.dc).length;
  assert.ok(slanted > 0);
  const hard = WS.wordsFor('term', 'hard', random).map((x) => x.w);
  for (let k = 0; k < 10; k++) assert.ok(grid(hard, 'hard', false).placed.every((p) => !(p.dr && p.dc)));
});

/* Kyle's sign-in to the studio, as Cloudflare Access gives it (its keys answered here). Each has a
   key of its own (the Worker keeps the keys it has seen for an hour, and looks again for a new one). */
let signIns = 0;
async function signIn() {
  const pair = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const kid = `games-test-${++signIns}`;
  const jwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid };
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init) => (String(url) === 'https://example.cloudflareaccess.com/cdn-cgi/access/certs'
    ? new Response(JSON.stringify({ keys: [jwk] })) : real(url, init));
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const h = enc({ alg: 'RS256', kid });
  const p = enc({ aud: ['aud'], iss: 'https://example.cloudflareaccess.com', exp: Math.floor(Date.now() / 1000) + 600 });
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, new TextEncoder().encode(h + '.' + p));
  return { headers: { 'Cf-Access-Jwt-Assertion': `${h}.${p}.${Buffer.from(sig).toString('base64url')}` }, done: () => { globalThis.fetch = real; } };
}

test('the studio publishes game options (signed in only), the site gives them out, and a game’s leaderboards follow', async () => {
  const { env } = makeEnv();
  const site = (path, init) => W.default.fetch(new Request('https://mrwashburnmusic.com' + path, init), env, {});
  const put = (body, headers = {}) => site('/studio/api/live/game-options', { method: 'PUT', headers, body });
  assert.equal((await site('/api/live/game-options.json')).status, 404);
  const mine = { memory: { on: false }, guess: { board: false, tries: 8 } };
  assert.equal((await put(JSON.stringify(mine))).status, 401);
  const kyle = await signIn();
  try {
    for (const bad of ['nope', '{"x":1}', '[]', 'x'.repeat(70 * 1024)]) assert.ok([400, 413].includes((await put(bad, kyle.headers)).status), bad.slice(0, 9));
    assert.equal((await put(JSON.stringify(mine), kyle.headers)).status, 200);
    const r = await site('/api/live/game-options.json');
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), O.complete(mine));
    // Their leaderboards show nothing and take nothing; the others go on as before.
    assert.ok((await (await post(env, 'copy-cat-easy', { initials: 'KAY', icon: 'owl', score: 4 })).json()).id);
    assert.deepEqual(await (await get(env, 'guess-easy')).json(), { off: true });
    assert.deepEqual(await (await post(env, 'memory-words-easy', { initials: 'KAY', icon: 'owl', score: 5 })).json(), { off: true });
    assert.deepEqual(await (await post(env, 'guess-hard', { initials: 'KAY', icon: 'owl', score: 5 })).json(), { off: true });
    assert.deepEqual((await (await get(env, 'copy-cat-easy')).json()).all.map((e) => e.i), ['KAY']);
    assert.deepEqual((await (await studio(env, 'all')).json()).games, ['memory', 'guess']);
    // Back on.
    assert.equal((await put(JSON.stringify(O.complete()), kyle.headers)).status, 200);
    assert.deepEqual(await (await get(env, 'guess-easy')).json(), { today: [], all: [] });
    assert.deepEqual((await (await studio(env, 'all')).json()).games, []);
  } finally {
    kyle.done();
  }
});

/* ---- In the browser ---- */

let browser, mock;
const errors = [];
before(async () => {
  mock = await startMock({ headers: true });
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  await mock?.close();
});

/* The Worker, in memory, answering a page's request. */
async function worker(route, env, path = new URL(route.request().url()).pathname, headers = {}) {
  const r = route.request();
  const res = await W.default.fetch(new Request('https://mrwashburnmusic.com' + path, { method: r.method(),
    headers: { 'CF-Connecting-IP': '198.51.100.4', Origin: 'https://mrwashburnmusic.com', ...headers },
    body: ['POST', 'PUT'].includes(r.method()) ? r.postData() : undefined }), env, {});
  await route.fulfill({ status: res.status, contentType: 'application/json', body: await res.text() });
}

/* A page with the leaderboards, Kyle's game options and his Name That Tune songs answered by the
   real Worker, in memory. init: a script for the page to run first (and its argument). */
async function open(path, { env = makeEnv().env, viewport = { width: 1024, height: 768 }, init } = {}) {
  const ctx = await browser.newContext({ viewport });
  if (init) await ctx.addInitScript(...init);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${path}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(`${path}: ${m.text()}`); });
  await page.route('**/api/live/game-options.json', (route) => worker(route, env));
  await page.route('**/api/live/tunes.json', (route) => worker(route, env));
  await page.route('**/api/scores/**', async (route) => {
    const r = route.request();
    const res = await W.default.fetch(new Request('https://mrwashburnmusic.com' + new URL(r.url()).pathname, { method: r.method(),
      headers: { 'CF-Connecting-IP': '198.51.100.4', Origin: 'https://mrwashburnmusic.com' }, body: r.method() === 'POST' ? r.postData() : undefined }), env, {});
    await route.fulfill({ status: res.status, contentType: 'application/json', body: await res.text() });
  });
  await page.goto(mock.base + path);
  return { ctx, page, env };
}

test('the games page shows each game, drawn, with no errors under the site’s headers', async () => {
  const { ctx, page } = await open('/games/');
  await page.waitForSelector('.hub-pic svg');
  assert.deepEqual(await page.locator('.hub-link').evaluateAll((a) => a.map((x) => [x.textContent, x.getAttribute('href')])),
    [['Copy Cat', 'copy-cat/'], ['Music Memory', 'memory/'], ['Cat on a Wire', 'cat-on-a-wire/'], ['Fish Finder', 'fish-finder/'], ['Trivia', 'trivia/'], ['Name That Tune', null], ['Conductor', null],
      ['Word Search', 'word-search/'], ['Guess the Word', 'guess/']]);
  assert.deepEqual(await page.locator('.hub-section').evaluateAll((s) => s.map((x) => [x.querySelector('h2').textContent, x.querySelectorAll('.hub-game').length])),
    [['Musical', 7], ['Just for Fun', 2]]);
  // Coming soon: the card, with no way in.
  assert.deepEqual(await page.locator('.hub-game.soon').evaluateAll((li) => li.map((x) => [x.dataset.game, x.querySelector('.hub-soon').textContent])),
    [['name-that-tune', 'Coming soon'], ['conductor', 'Coming soon']]);
  assert.equal(await page.locator('[data-game="name-that-tune"] .hub-picks span').count(), 3);
  assert.equal(await page.locator('[data-game="conductor"] .hub-baton').count(), 1);
  assert.equal(await page.locator('[data-game="memory"] .hub-cards svg').count(), 2);
  assert.equal(await page.locator('[data-game="word-search"] .hub-grid text.on').count(), 4);
  assert.equal(await page.locator('[data-game="guess"] .hub-band svg').count(), 3);
  assert.equal(await page.locator('[data-game="cat-on-a-wire"] .hub-wire-cat').count(), 1);
  assert.equal(await page.locator('[data-game="fish-finder"] .hub-dive').count(), 1);
  assert.equal(await page.locator('[data-game="trivia"] .hub-ask-cat').count(), 1);
  await ctx.close();
  assert.deepEqual(errors, []);
});

test('the games page: a section with no games on isn’t there, nor High Scores with no boards on', async () => {
  const { env, live } = makeEnv();
  await live.putText('game-options', JSON.stringify(O.complete({ 'word-search': { on: false }, guess: { on: false }, memory: { board: false }, 'copy-cat': { board: false }, 'cat-on-a-wire': { board: false }, 'fish-finder': { board: false } })));
  const { ctx, page } = await open('/games/', { env });
  await page.waitForSelector('.hub-games.ready');
  assert.deepEqual(await page.locator('.hub-section h2:visible').allTextContents(), ['Musical']);
  assert.equal(await page.locator('.hub-scores').isVisible(), false);
  await ctx.close();
});

test('High Scores: every game’s top scores, today and all time, Mr. Washburn by name and face, a whole list on a tap, and no boards that are off', async () => {
  const { env, live } = makeEnv();
  const add = (board, i, icon, s, at) => live.lbAdd('203.0.113.7', board, { i, icon, s }, at);
  const before = Date.now() - 3 * DAY;
  await live.lbAdd('203.0.113.7', 'copy-cat-easy', { i: 'MRW', icon: 'piano', s: 20, kyle: true }, before);
  await add('copy-cat-easy', 'KAY', 'owl', 9);
  await add('copy-cat-drums-hard', 'ZED', 'drum', 7, before);
  await add('word-search-song-easy', 'KAY', 'owl', 75);
  await add('guess-easy', 'KAY', 'owl', 5);
  for (const [i, s] of [['AAA', 9], ['BBB', 8], ['CCC', 7]]) await add('guess-hard', i, 'star', s);
  await live.lbSetGames(['memory']);
  const all = await (await get(env, 'all')).json();
  assert.equal(Object.keys(all.boards).length, Object.values(S.BOARDS).filter((b) => b.gameId !== 'memory').length);
  assert.deepEqual(all.boards['copy-cat-easy'].all.map((e) => Object.keys(e).sort().join()), ['i,icon,id,kyle,s', 'i,icon,id,s']);

  const { ctx, page } = await open('/games/', { env });
  await page.click('.hub-scores');
  await page.waitForSelector('.hs-game');
  assert.deepEqual(await page.locator('.hs-game h2').allTextContents(), ['Copy Cat', 'Word Search', 'Guess the Word', 'Cat on a Wire', 'Fish Finder']);
  assert.deepEqual(await page.locator('[data-game="copy-cat"] h3').allTextContents(), ['Keyboard', 'Drums']);
  assert.equal(await page.locator('.hs-top').count(), Object.keys(all.boards).length);
  const top = (board) => page.locator(`[data-board="${board}"] > span:not(.hs-level)`).allTextContents();
  assert.deepEqual(await top('copy-cat-easy'), ['', 'Mr. Washburn', '20']);
  assert.match(await page.getAttribute('[data-board="copy-cat-easy"] img', 'src'), /excited\.webp$/);
  assert.deepEqual(await top('copy-cat-drums-hard'), ['🥁', 'ZED', '7']);
  assert.deepEqual(await top('word-search-song-easy'), ['🦉', 'KAY', '1:15']);
  assert.deepEqual(await top('copy-cat-medium'), ['–']);
  await page.click('[data-tab="today"]');
  assert.deepEqual(await top('copy-cat-easy'), ['🦉', 'KAY', '9']);
  assert.deepEqual(await top('copy-cat-drums-hard'), ['–']);
  await page.click('[data-tab="all"]');
  await page.click('[data-board="copy-cat-easy"]');
  await page.waitForSelector('.g-overlay .g-board-list li');
  assert.deepEqual(await page.locator('.g-overlay .g-initials').allTextContents(), ['Mr. Washburn', 'KAY']);
  assert.ok(await page.locator('.g-overlay img').evaluate((i) => i.decode().then(() => i.naturalWidth > 0)));
  await ctx.close();

  await live.lbSetOff(true);
  assert.deepEqual(await (await get(env, 'all')).json(), { off: true });
  const shut = await open('/games/high-scores/', { env });
  await shut.page.waitForSelector('.hs-say');
  assert.equal(await shut.page.locator('.hs-say .g-btn').count(), 0);
  await shut.ctx.close();
  assert.deepEqual(errors, []);
});

test('only Kyle, signed in to the studio, goes on a board as Mr. Washburn; his scores from before that still do', async () => {
  const { env, live } = makeEnv();
  const send = (score, headers = {}, body = {}) => W.default.fetch(new Request('https://mrwashburnmusic.com/api/scores/copy-cat-easy', { method: 'POST',
    headers: { Origin: 'https://mrwashburnmusic.com', 'CF-Connecting-IP': '203.0.113.7', ...headers },
    body: JSON.stringify({ initials: 'MRW', icon: 'piano', score, ...body }) }), env, {}).then((r) => r.json());
  await live.lbAdd('203.0.113.7', 'copy-cat-easy', { i: 'MRW', icon: 'piano', s: 40 }, S.KYLE_SINCE - 1000);
  await live.lbAdd('203.0.113.7', 'copy-cat-easy', { i: 'MRW', icon: 'piano', s: 39 }, S.KYLE_SINCE + 1000);
  const kyle = await signIn();
  try {
    const cookie = { Cookie: `a=b; CF_Authorization=${kyle.headers['Cf-Access-Jwt-Assertion']}` };
    await send(30);
    await send(29, { Cookie: 'CF_Authorization=junk' }, { kyle: true });
    await send(28, cookie);
    const out = await send(27, cookie, { initials: 'KAY' });
    const want = [[40, true], [39, undefined], [30, undefined], [29, undefined], [28, true], [27, undefined]];
    assert.deepEqual(out.all.map((e) => [e.s, e.kyle]), want);
    assert.deepEqual((await (await get(env, 'all')).json()).boards['copy-cat-easy'].all.map((e) => [e.s, e.kyle]), want);
    assert.deepEqual((await (await studio(env, 'all')).json()).boards['copy-cat-easy'].all.map((e) => [e.s, e.kyle]), want);
  } finally {
    kyle.done();
  }
});

test('Mr. Washburn’s face is happier the higher he is; anyone else is their initials and icon', () => {
  const kyle = { i: 'MRW', icon: 'piano', kyle: true };
  const faces = [0, 1, 2, 3, 9].map((k) => S.shownAs(kyle, k).face);
  assert.deepEqual(faces.map((f) => f.match(/(\w+)\.webp$/)[1]), ['excited', 'happy', 'calm', 'worried', 'worried']);
  for (const f of faces) assert.ok(fs.existsSync(new URL(f.slice(1), ROOT)), f);
  assert.deepEqual(S.shownAs({ i: 'MRW', icon: 'piano' }, 0), { name: 'MRW', icon: '🎹' });
  assert.deepEqual(S.shownAs({ i: 'KAY', icon: 'piano' }, 0), { name: 'KAY', icon: '🎹' });
});

test('Copy Cat: copy Mookie’s notes, lose three fish, and put initials on the board', async () => {
  const { ctx, page, env } = await open('/games/copy-cat/');
  await page.waitForSelector('.cc-pick');
  assert.equal(await page.locator('.cc-board[aria-checked="true"]').getAttribute('data-kb'), 'easy');
  await page.click('text=Marathon');
  await page.waitForSelector('.cc-play');
  // Mookie's notes, as he plays them, and the moment the keys are the player's.
  await page.evaluate(() => {
    const st = document.querySelector('.cc-play .cc-stage');
    const keys = document.querySelector('.cc-keys');
    window.heard = [];
    window.turn = null;
    new MutationObserver(() => window.heard.push(Number(st.dataset.played))).observe(st, { attributes: true, attributeFilter: ['data-n'] });
    new MutationObserver(() => {
      if (keys.classList.contains('go') && window.heard.length) { window.turn = window.heard; window.heard = []; }
    }).observe(keys, { attributes: true, attributeFilter: ['class'] });
  });
  const pattern = async () => {
    await page.waitForFunction(() => window.turn);
    return page.evaluate(() => { const t = window.turn; window.turn = null; return t; });
  };
  const tap = (i) => page.dispatchEvent(`.cc-key[data-i="${i}"]`, 'pointerdown');
  for (let round = 1; round <= 2; round++) {
    const p = await pattern();
    assert.equal(p.length, round);
    for (const i of p) await tap(i);
    await page.waitForFunction((n) => document.querySelector('.cc-count').textContent === String(n), round);
  }
  for (let miss = 0; miss < 3; miss++) {
    const p = await pattern();
    assert.equal(p.length, 3, 'a miss plays the same pattern again');
    await tap((p[0] + 1) % 5);
  }
  await page.waitForSelector('.g-end .g-ask');
  assert.equal(await page.textContent('.g-final-n'), '2');
  for (const L of ['K', 'A', 'Y']) await page.click(`.g-letters button:text-is("${L}")`);
  await page.click('.g-icons [data-icon="rocket"]');
  await page.click('.g-go');
  await page.waitForSelector('.g-board-list li.lit');
  assert.deepEqual(await page.locator('.g-board-list li.lit span').allTextContents(), ['1', '🚀', 'KAY', '2']);
  assert.deepEqual((await env.LIVE.get().lbRead('copy-cat-easy')).all.map(({ i, icon, s }) => [i, icon, s]), [['KAY', 'rocket', 2]]);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('copy-cat')).best.easy), 2);
  // Back at the start: the best on this device, and the trophy shows the board.
  await page.click('.g-end-buttons button:has-text("Menu")');
  await page.waitForSelector('.cc-pick');
  assert.equal(await page.textContent('.cc-board[data-kb="easy"] .cc-board-best'), '⭐ 2');
  await page.click('.cc-trophy');
  await page.waitForSelector('.g-overlay .g-board-list li');
  assert.deepEqual(await page.locator('.g-overlay .g-initials').allTextContents(), ['KAY']);
  await page.click('.g-overlay .g-close');
  assert.equal(await page.locator('.g-overlay').count(), 0);
  await ctx.close();
  assert.deepEqual(errors, []);
});

/* Watches Mookie on his drums: each hit as he plays it ([drum, beat]), handed over when the drums
   are the player's; and plays hits back on the player's drums, in time (times scale). */
async function watchDrums(page) {
  await page.evaluate(() => {
    const st = document.querySelector('.cc-play .cc-stage');
    const pads = document.querySelector('.cc-pads');
    window.heard = [];
    window.turn = null;
    new MutationObserver(() => window.heard.push([Number(st.dataset.played), Number(st.dataset.at)])).observe(st, { attributes: true, attributeFilter: ['data-n'] });
    new MutationObserver(() => {
      if (pads.classList.contains('go') && window.heard.length) { window.turn = window.heard; window.heard = []; }
    }).observe(pads, { attributes: true, attributeFilter: ['class'] });
  });
  const beat = Number(await page.getAttribute('.cc-play .cc-stage', 'data-beat'));
  return {
    beat,
    async rhythm() {
      await page.waitForFunction(() => window.turn);
      return page.evaluate(() => { const t = window.turn; window.turn = null; return t; });
    },
    play: (hits, scale = 1) => page.evaluate(({ list, ms }) => new Promise((ok) => {
      for (const [d, at] of list) setTimeout(() => document.querySelector(`.cc-pad[data-i="${d}"]`).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })), at * ms);
      setTimeout(ok, list.at(-1)[1] * ms + 30);
    }), { list: hits, ms: beat * scale }),
  };
}

test('Copy Cat’s drums: play Mookie’s rhythm back, lose fish to the wrong drum, the wrong rhythm and stopping, and put initials on the board', async () => {
  const { ctx, page, env } = await open('/games/copy-cat/');
  await page.waitForSelector('.cc-pick');
  await page.click('.cc-go:has-text("Drums")');
  await page.waitForSelector('.cc-drum-pick');
  assert.deepEqual(await page.locator('.cc-drum').evaluateAll((b) => b.map((x) => x.dataset.level)), ['easy', 'medium', 'hard']);
  // Easy: one drum, and the rhythm shows, a note for each hit; Stop goes back to the drums.
  await page.click('.cc-drum[data-level="easy"]');
  await page.waitForSelector('.cc-play .cc-pad');
  let drums = await watchDrums(page);
  assert.equal(drums.beat, 600);
  const first = await drums.rhythm();
  assert.equal(await page.locator('.cc-pad').count(), 1);
  assert.ok([1, 2].includes(first.length) && first.every(([d]) => d === 0), JSON.stringify(first));
  assert.equal(await page.locator('.cc-rhythm .beat').count(), 1);
  assert.equal(await page.locator('.cc-rhythm .hit').count(), first.length);
  await drums.play(first);
  await page.waitForFunction(() => document.querySelector('.cc-count').textContent === '1');
  await page.click('.cc-quit');
  await page.waitForSelector('.cc-drum-pick');

  // Hard: two drums, the rhythm hidden.
  await page.click('.cc-drum[data-level="hard"]');
  await page.waitForSelector('.cc-play .cc-pad');
  drums = await watchDrums(page);
  assert.equal(await page.locator('.cc-pad').count(), 2);
  assert.equal(await page.locator('.cc-rhythm').count(), 0);
  for (let round = 1; round <= 2; round++) {
    const r = await drums.rhythm();
    assert.ok(r.length >= round, JSON.stringify(r));
    // A little slower than Mookie is fine.
    await drums.play(r, round === 2 ? 1.1 : 1);
    await page.waitForFunction((n) => document.querySelector('.cc-count').textContent === String(n), round);
  }
  // The wrong drum: a fish gone, and the same rhythm again.
  const r = await drums.rhythm();
  await drums.play([[1 - r[0][0], 0]]);
  assert.deepEqual(await drums.rhythm(), r);
  assert.equal(await page.locator('.cc-lives i.gone').count(), 1);
  // The right drums, all at once: another.
  await drums.play(r.map(([d], k) => [d, k * 0.1]));
  assert.deepEqual(await drums.rhythm(), r);
  assert.equal(await page.locator('.cc-lives i.gone').count(), 2);
  // One hit, and then nothing: the last.
  await drums.play(r.slice(0, 1));
  await page.waitForSelector('.g-end .g-ask');
  assert.equal(await page.textContent('.g-final-n'), '2');
  for (const L of ['K', 'A', 'Y']) await page.click(`.g-letters button:text-is("${L}")`);
  await page.click('.g-icons [data-icon="drum"]');
  await page.click('.g-go');
  await page.waitForSelector('.g-board-list li.lit');
  assert.deepEqual((await env.LIVE.get().lbRead('copy-cat-drums-hard')).all.map(({ i, icon, s }) => [i, icon, s]), [['KAY', 'drum', 2]]);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('copy-cat')).drums.hard), 2);
  // Back at the drums: the best on this device, and the trophy has each level's board.
  await page.click('.g-end-buttons button:has-text("Drums")');
  await page.waitForSelector('.cc-drum-pick');
  assert.equal(await page.textContent('.cc-drum[data-level="hard"] .cc-board-best'), '⭐ 2');
  await page.click('.cc-trophy-drums');
  await page.waitForSelector('.g-overlay .g-switch');
  assert.deepEqual(await page.locator('.g-overlay .g-switch button').allTextContents(), ['Easy', 'Medium', 'Hard']);
  await page.click('.g-overlay .g-switch button:text-is("Hard")');
  await page.waitForSelector('.g-overlay .g-board-list li');
  assert.deepEqual(await page.locator('.g-overlay .g-initials').allTextContents(), ['KAY']);
  await ctx.close();
  assert.deepEqual(errors, []);
});

/* Plays a Music Memory game with a perfect memory: a card's pair can be read only while it's up. */
async function playMemory(page) {
  const cards = page.locator('.mm-card');
  const n = await cards.count();
  const seen = new Map();
  const done = new Set();
  let turns = 0;
  const flip = async (k) => {
    await cards.nth(k).click();
    const p = await cards.nth(k).getAttribute('data-pair');
    assert.ok(p, `card ${k} shows its pair once up`);
    seen.set(k, p);
    return p;
  };
  while (done.size < n) {
    const mates = [...seen].filter(([k]) => !done.has(k));
    const pair = mates.find(([k, p]) => mates.some(([j, q]) => j !== k && q === p));
    let a, b;
    if (pair) {
      a = pair[0];
      b = mates.find(([j, q]) => j !== a && q === pair[1])[0];
      await flip(a);
      await flip(b);
    } else {
      a = [...Array(n).keys()].find((k) => !seen.has(k));
      const pa = await flip(a);
      const known = mates.find(([, q]) => q === pa);
      b = known ? known[0] : [...Array(n).keys()].find((k) => !seen.has(k));
      await flip(b);
    }
    turns++;
    if (seen.get(a) === seen.get(b)) { done.add(a); done.add(b); }
    assert.equal(await page.textContent('.mm-turns-n'), String(turns));
    // A pair found settles, two that don't match turn back down.
    await page.waitForFunction(() => !document.querySelector('.mm-card.up:not(.found)'));
  }
  return turns;
}

test('Music Memory: a game of each deck to the end, its turns counted and kept, and a good one on the board', async () => {
  const { ctx, page, env } = await open('/games/memory/');
  for (const deck of ['listen', 'words', 'instruments']) {
    await page.waitForSelector('.mm-pick');
    await page.click(`.mm-deck[data-deck="${deck}"]`);
    assert.equal(await page.locator('.mm-deck[aria-checked="true"]').getAttribute('data-deck'), deck);
    await page.click('.mm-size[data-size="easy"]');
    await page.waitForSelector('.mm-play');
    assert.equal(await page.locator('.mm-card').count(), 6);
    assert.equal(await page.locator('.mm-card[data-pair]').count(), 0, 'no card gives itself away face down');
    if (deck === 'listen') {
      // Face up, every Listen card looks the same: a speaker, no picture.
      await page.locator('.mm-card').nth(0).click();
      assert.equal(await page.locator('.mm-card.up .mm-ear').isVisible(), true);
      assert.equal(await page.locator('.mm-card.up .mm-reveal').isVisible(), false);
      await page.locator('.mm-card').nth(0).click();
    }
    const turns = await playMemory(page);
    await page.waitForSelector('.g-end');
    assert.equal(await page.locator('.mm-card.found').count(), 6);
    assert.equal(await page.textContent('.g-final-n'), String(turns));
    assert.equal(await page.locator('.g-end .g-stars.big i.on').count(), D.stars('easy', turns));
    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('memory')));
    assert.equal(kept.best[`${deck}-easy`], turns);
    assert.equal(kept.stars[`${deck}-easy`], D.stars('easy', turns));
    if (deck === 'listen') assert.equal(await page.locator('.mm-card.found .mm-reveal svg').count(), 6, 'found, a Listen pair shows its picture');
    if (deck !== 'instruments') {
      await page.click('.g-ask .g-x');
      await page.click('.g-end-buttons button:has-text("Menu")');
      continue;
    }
    await page.waitForSelector('.g-ask');
    for (const L of ['E', 'V', 'A']) await page.click(`.g-letters button:text-is("${L}")`);
    await page.click('.g-icons [data-icon="owl"]');
    await page.click('.g-go');
    await page.waitForSelector('.g-board-list li.lit');
    assert.deepEqual((await env.LIVE.get().lbRead('memory-instruments-easy')).all.map(({ i, icon, s }) => [i, icon, s]), [['EVA', 'owl', turns]]);
  }
  // Back at the start, the stars got show on each deck's Easy.
  await page.click('.g-end-buttons button:has-text("Menu")');
  await page.waitForSelector('.mm-pick');
  assert.ok(await page.locator('.mm-size[data-size="easy"] .g-stars i.on').count() >= 1);
  await page.click('[aria-label="Leaderboard"]');
  await page.waitForSelector('.g-overlay .g-board-list li');
  assert.deepEqual(await page.locator('.g-switch button').allTextContents(), ['Easy', 'Medium', 'Hard']);
  assert.equal(await page.locator('.g-switch button[aria-selected="true"]').textContent(), 'Easy');
  await ctx.close();
  assert.deepEqual(errors, []);
});

test('Music Memory: every card’s picture fits its card, on a phone and a tablet', async () => {
  for (const viewport of [{ width: 390, height: 844 }, { width: 1180, height: 820 }]) {
    for (const deck of ['words', 'instruments']) {
      const { ctx, page } = await open('/games/memory/', { viewport });
      await page.click(`.mm-deck[data-deck="${deck}"]`);
      await page.click('.mm-size[data-size="hard"]');
      await page.waitForSelector('.mm-play');
      // Every card found at once: pictures, and pictures over words.
      await page.evaluate(() => document.querySelectorAll('.mm-card').forEach((c) => { c.style.animation = 'none'; c.classList.add('found'); }));
      await page.waitForTimeout(600);
      const out = await page.evaluate(() => [...document.querySelectorAll('.mm-card')].flatMap((c) => {
        const r = c.getBoundingClientRect();
        return [...c.querySelectorAll('.mm-face svg, .mm-word')].filter((x) => x.getClientRects().length).map((x) => {
          const q = x.getBoundingClientRect();
          return q.left < r.left - 1 || q.right > r.right + 1 || q.top < r.top - 1 || q.bottom > r.bottom + 1 ? `${c.getAttribute('aria-label')} ${x.tagName}` : null;
        });
      }).filter(Boolean));
      assert.deepEqual(out, [], `${deck} ${viewport.width}`);
      const grid = await page.locator('.mm-grid').boundingBox();
      const vp = page.viewportSize();
      assert.ok(grid.y + grid.height <= vp.height && grid.x + grid.width <= vp.width, 'the cards fit the screen');
      await ctx.close();
    }
  }
  assert.deepEqual(errors, []);
});

/* Puts initials and an icon on the board an end panel asks for. */
async function sign(page, initials, icon) {
  await page.waitForSelector('.g-ask');
  for (const L of initials) await page.click(`.g-letters button:text-is("${L}")`);
  await page.click(`.g-icons [data-icon="${icon}"]`);
  await page.click('.g-go');
  await page.waitForSelector('.g-board-list li.lit');
}

test('Word Search: words found by dragging, backwards and by tapping their ends, the time kept and on the board', async () => {
  const { ctx, page, env } = await open('/games/word-search/');
  await page.waitForSelector('.ws-pick');
  await page.click('.ws-kind[data-kind="song"]');
  assert.equal(await page.locator('.ws-kind[aria-checked="true"]').getAttribute('data-kind'), 'song');
  await page.click('.ws-size[data-size="easy"]');
  await page.waitForSelector('.ws-cell');
  const { n, rows, words } = await page.evaluate(() => {
    const cells = [...document.querySelectorAll('.ws-cell')];
    const n = Math.round(Math.sqrt(cells.length));
    return { n, rows: Array.from({ length: n }, (_, r) => cells.slice(r * n, r * n + n).map((c) => c.textContent).join('')),
      words: [...document.querySelectorAll('.ws-word button')].map((b) => b.getAttribute('aria-label')) };
  });
  assert.equal(n, 6);
  assert.equal(words.length, 4);
  assert.ok(words.every((w) => WD.WORDS.some((x) => x.kind === 'song' && x.level === 1 && x.w === w)), words.join());
  // Easy's words go across or down.
  const where = (w) => {
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (rows[r].startsWith(w, c)) return [{ r, c }, { r, c: c + w.length - 1 }];
        if (Array.from(w, (_, k) => rows[r + k]?.[c]).join('') === w) return [{ r, c }, { r: r + w.length - 1, c }];
      }
    }
    return null;
  };
  await page.waitForTimeout(500);
  const box = await page.locator('.ws-board').boundingBox();
  const xy = ({ r, c }) => ({ x: box.x + ((c + 0.5) * box.width) / n, y: box.y + ((r + 0.5) * box.height) / n });
  const drag = async (a, b) => {
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x + 3, b.y - 2, { steps: 6 });
    await page.mouse.up();
  };
  // Two letters are no word.
  await drag(xy({ r: 0, c: 0 }), xy({ r: 0, c: 1 }));
  assert.equal(await page.locator('.ws-word.found').count(), 0);
  for (const [k, w] of words.entries()) {
    const [a, b] = where(w);
    if (k === 1) {
      await page.mouse.click(xy(a).x, xy(a).y);
      await page.mouse.click(xy(b).x, xy(b).y);
    } else if (k === 2) await drag(xy(b), xy(a));
    else await drag(xy(a), xy(b));
    await page.waitForFunction((n) => document.querySelectorAll('.ws-word.found').length === n, k + 1);
    assert.deepEqual(await page.locator('.ws-board').boundingBox(), box, 'the letters never move');
  }
  await page.waitForSelector('.g-end .g-ask');
  const secs = Number((await page.getAttribute('.g-final-n', 'aria-label')).split(' ')[0]);
  assert.equal(await page.textContent('.g-final-n'), S.scoreText('word-search-song-easy', secs));
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('word-search')).best['song-easy']), secs);
  await sign(page, 'KAY', 'owl');
  assert.deepEqual((await env.LIVE.get().lbRead('word-search-song-easy')).all.map(({ i, icon, s }) => [i, icon, s]), [['KAY', 'owl', Math.max(3, secs)]]);
  assert.match(await page.textContent('.g-board-list li.lit'), new RegExp(S.scoreText('word-search-song-easy', Math.max(3, secs))));
  await ctx.close();
  assert.deepEqual(errors, []);
});

test('Guess the Word: a right letter brings in one more of the band, a wrong one knocks one out, and six stop the music', async () => {
  const { ctx, page, env } = await open('/games/guess/');
  await page.waitForSelector('.gw-pick');
  await page.click('.gw-level[data-level="easy"]');
  await page.waitForSelector('.gw-slot');
  const word = () => page.locator('.gw-slot').evaluateAll((ss) => ss.map((x) => x.dataset.letter).join(''));
  const easy = new Set(GL.queue('easy').map((x) => x.w));
  let w = await word();
  assert.ok(easy.has(w), w);
  assert.equal(await page.locator('.gw-seat').count(), 5);
  assert.equal(await page.locator('.gw-seat.on').count(), 0);
  const letters = [...new Set(w)];
  const wrong = [...'QZXJVKWYFGBHPM'].filter((L) => !w.includes(L));
  await page.click(`.gw-key[data-key="${letters[0]}"]`);
  assert.equal(await page.locator('.gw-seat.on').count(), 1);
  assert.equal(await page.locator('.gw-slot.on').count(), [...w].filter((L) => L === letters[0]).length);
  await page.click(`.gw-key[data-key="${wrong[0]}"]`);
  assert.equal(await page.locator('.gw-seat.on').count(), 0);
  assert.equal(await page.locator('.gw-lives i.gone').count(), 1);
  assert.equal(await page.locator(`.gw-key[data-key="${wrong[0]}"]`).isDisabled(), true);
  for (const L of letters.slice(1)) await page.keyboard.press(L);
  await page.waitForFunction(() => document.querySelector('.gw-score-n').textContent === '1');
  assert.equal(await page.locator('.gw-seat.on').count(), 5, 'solved, the whole band plays');
  await page.click('.gw-next');
  await page.waitForFunction((w) => [...document.querySelectorAll('.gw-slot')].map((x) => x.dataset.letter).join('') !== w, w);
  w = await word();
  assert.ok(easy.has(w), w);
  for (const L of [...'QZXJVKWYFGBHPM'].filter((L) => !w.includes(L)).slice(0, 6)) await page.keyboard.press(L);
  await page.waitForSelector('.gw-slot.missed');
  assert.equal(await page.locator('.gw-seat.on').count(), 0, 'six wrong, the music stops');
  await page.waitForSelector('.g-end .g-ask');
  assert.equal(await page.textContent('.g-final-n'), '1');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('guess')).best.easy), 1);
  await sign(page, 'MAX', 'dino');
  assert.deepEqual((await env.LIVE.get().lbRead('guess-easy')).all.map(({ i, icon, s }) => [i, icon, s]), [['MAX', 'dino', 1]]);
  await ctx.close();
  assert.deepEqual(errors, []);
});

test('Guess the Word: Finish ends the game with the words solved so far, for the leaderboard', async () => {
  const { ctx, page, env } = await open('/games/guess/');
  await page.waitForSelector('.gw-pick');
  await page.click('.gw-level[data-level="easy"]');
  await page.waitForSelector('.gw-slot');
  assert.equal(await page.locator('.gw-finish').isVisible(), false, 'nothing solved yet');
  const solve = async () => {
    const w = await page.locator('.gw-slot').evaluateAll((ss) => ss.map((x) => x.dataset.letter).join(''));
    for (const L of new Set(w)) await page.keyboard.press(L);
    return w;
  };
  let w = await solve();
  await page.waitForFunction(() => document.querySelector('.gw-score-n').textContent === '1');
  await page.click('.gw-next');
  await page.waitForFunction((w) => [...document.querySelectorAll('.gw-slot')].map((x) => x.dataset.letter).join('') !== w, w);
  w = await solve();
  await page.waitForFunction(() => document.querySelector('.gw-score-n').textContent === '2');
  await page.click('.gw-next');
  await page.waitForFunction((w) => [...document.querySelectorAll('.gw-slot')].map((x) => x.dataset.letter).join('') !== w, w);
  // Partway through the third word, the player stops.
  await page.click('.gw-finish');
  await page.waitForSelector('.g-end .g-ask');
  assert.equal(await page.textContent('.g-final-n'), '2');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('guess')).best.easy), 2);
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('.g-end').count(), 1, 'Enter doesn’t carry on under the end panel');
  await sign(page, 'ZOE', 'owl');
  assert.deepEqual((await env.LIVE.get().lbRead('guess-easy')).all.map(({ i, icon, s }) => [i, icon, s]), [['ZOE', 'owl', 2]]);
  await ctx.close();
  assert.deepEqual(errors, []);
});

/* Cat on a Wire's frames, each a twentieth of a second on from the last: as fast as it can draw them. */
const FRAMES = [() => {
  const frame = window.requestAnimationFrame.bind(window);
  let ms = 0;
  window.requestAnimationFrame = (fn) => frame(() => fn(ms += 50));
}];
const wire = (page) => ({
  phase: (p) => page.waitForFunction((x) => document.body.dataset.phase === x, p),
  letters: () => page.locator('.cw-keys button:visible').allTextContents(),
  tap: (l) => page.dispatchEvent(`.cw-keys [data-k="${l}"]`, 'pointerdown'),
  says: (text) => page.waitForFunction((x) => !document.querySelector('.cw-say').hidden && document.querySelector('.cw-say').textContent === x, text),
});

test('Cat on a Wire: the first game starts with a lesson, which waits for each letter and costs nothing; after that, only when asked for', async () => {
  const { ctx, page } = await open('/games/cat-on-a-wire/', { viewport: { width: 390, height: 700 }, init: FRAMES });
  const w = wire(page);
  await page.click('.cw-go');
  await w.phase('lesson');
  // One letter at a time; Mookie's paw shows the first at once.
  await w.says('Tap the bird’s letter!');
  assert.deepEqual(await w.letters(), ['G']);
  await page.waitForSelector('.cw-keys [data-k="G"] .cw-paw');
  await w.tap('G');
  await w.says('Now one in a space!');
  assert.deepEqual(await w.letters(), ['A', 'G']);
  // A wrong letter fades, and he goes on waiting: the paw shows the right one.
  await w.tap('G');
  await page.waitForSelector('.cw-keys [data-k="G"].out');
  await page.waitForSelector('.cw-keys [data-k="A"] .cw-paw');
  await page.waitForTimeout(700);
  await w.tap('A');
  await w.says('Same line, same letter!');
  await w.tap('G');
  await w.phase('notes');
  assert.deepEqual(await w.letters(), ['A', 'B', 'G']);
  assert.equal(await page.locator('.cw-fish span:not(.gone)').count(), 3);
  assert.equal(await page.textContent('.cw-score'), '0');
  // Not again, except from the ?, and then it can be skipped.
  await page.click('[aria-label="Pause"]');
  await page.click('.g-panel button:has-text("Menu")');
  await page.click('.cw-go');
  assert.equal(await page.getAttribute('body', 'data-phase'), 'notes');
  await page.keyboard.press('Escape');
  await page.click('.g-panel button:has-text("Menu")');
  await page.click('#bar [aria-label="How to play"]');
  await w.phase('lesson');
  await page.click('.cw-skip');
  await w.phase('notes');
  await ctx.close();
  assert.deepEqual(errors, []);
});

test('Cat on a Wire: right letters bring on a tune, then new notes; three birds missed end it, and initials go on the board', async () => {
  const { ctx, page, env } = await open('/games/cat-on-a-wire/', { viewport: { width: 390, height: 700 }, init: FRAMES });
  await page.evaluate(() => localStorage.setItem('cat-on-a-wire', JSON.stringify({ taught: true })));
  await page.reload();
  const w = wire(page);
  await page.click('.cw-go');
  assert.equal(await page.getAttribute('body', 'data-phase'), 'notes');
  assert.deepEqual(await w.letters(), ['A', 'B', 'G']);
  // Each bird's letter as soon as it's in sight, until the tune's over.
  await page.evaluate(() => {
    window.phases = [];
    new MutationObserver(() => window.phases.push(document.body.dataset.phase)).observe(document.body, { attributeFilter: ['data-phase'] });
    window.player = setInterval(() => {
      const l = document.querySelector('.cw-stage').dataset.next;
      if (l) document.querySelector(`.cw-keys [data-k="${l}"]`).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
    }, 20);
  });
  await page.waitForFunction(() => window.phases.includes('bow'), null, { timeout: 90000 });
  await page.evaluate(() => clearInterval(window.player));
  await w.phase('notes');
  assert.deepEqual(await page.evaluate(() => window.phases), ['clear', 'tune', 'bow', 'notes']);
  assert.deepEqual(await w.letters(), ['A', 'B', 'C', 'D', 'G'], 'two more notes after a tune');
  await page.waitForSelector('.g-end .g-ask');
  const score = await page.textContent('.cw-score');
  assert.ok(Number(score) > CW.LEVELS.easy.need, score);
  assert.equal(await page.textContent('.g-final-n'), score);
  assert.equal(await page.textContent('.cw-tunes'), '1 tune');
  for (const L of ['K', 'A', 'Y']) await page.click(`.g-letters button:text-is("${L}")`);
  await page.click('.g-icons [data-icon="cat"]');
  await page.click('.g-go');
  await page.waitForSelector('.g-board-list li.lit');
  assert.deepEqual((await env.LIVE.get().lbRead('cat-on-a-wire-treble-easy')).all.map(({ i, icon, s }) => [i, icon, s]), [['KAY', 'cat', Number(score)]]);
  // Back at the menu: the best on this device, for this clef and level.
  await page.click('.g-end-buttons button:has-text("Menu")');
  assert.equal(await page.textContent('.cw-best'), `👑 ${score}`);
  await page.click('.cw-menu [data-clef="bass"]');
  assert.equal(await page.textContent('.cw-best'), '');
  await page.click('.cw-menu [data-level="super"]');
  assert.deepEqual(await page.locator('.cw-clef [aria-checked="true"]').allTextContents(), ['Treble', 'Bass']);
  await ctx.close();
  assert.deepEqual(errors, []);
});

test('Cat on a Wire fits a phone, a tablet and a phone on its side', async () => {
  for (const viewport of [{ width: 375, height: 667 }, { width: 1180, height: 820 }, { width: 844, height: 390 }]) {
    const { ctx, page } = await open('/games/cat-on-a-wire/', { viewport, init: FRAMES });
    const off = (sel) => page.evaluate((x) => [...document.querySelectorAll(x)].filter((e) => e.offsetParent).filter((e) => {
      const r = e.getBoundingClientRect();
      return r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight;
    }).map((e) => e.className || e.textContent), sel);
    await page.waitForSelector('.cw-menu');
    await page.click('.cw-menu [data-level="super"]');
    assert.deepEqual(await off('#bar > *, .cw-menu h1, .cw-seg, .cw-go'), [], `${viewport.width}: the menu`);
    await page.click('.cw-go');
    await wire(page).says('Tap the bird’s letter!');
    await page.waitForTimeout(500);
    assert.deepEqual(await off('.cw-say, .cw-skip, .cw-hud .g-round, .cw-keys button'), [], `${viewport.width}: the lesson`);
    const [say, skip] = await Promise.all(['.cw-say', '.cw-skip'].map((x) => page.locator(x).boundingBox()));
    assert.ok(say.y >= skip.y + skip.height || say.x + say.width <= skip.x, `${viewport.width}: Skip is clear of what he says (${JSON.stringify([say, skip])})`);
    await page.click('.cw-skip');
    await wire(page).phase('notes');
    await page.waitForTimeout(500);
    assert.deepEqual(await off('.cw-fish, .cw-meter, .cw-hud .g-round, .cw-keys button'), [], `${viewport.width}: the game`);
    await ctx.close();
  }
  assert.deepEqual(errors, []);
});

test('Trivia: a round to the end, each missed question back until it’s right, and the stars kept', async () => {
  const { ctx, page } = await open('/games/trivia/');
  await page.waitForSelector('.tv-pick');
  assert.deepEqual(await page.locator('.tv-level-name').allTextContents(), ['Easy', 'Medium', 'Hard']);
  await page.click('.tv-level[data-level="easy"]');
  await page.waitForSelector('.tv-play');
  assert.equal(await page.locator('.tv-dots i').count(), 6);
  // Two questions can look the same (Which is slower? 1 or 2), so one's told by when it's asked: the missed ones come back in turn.
  const asked = [];
  const missed = [];
  for (let k = 0; k < 30; k++) {
    // Wait for a question to answer (its sound played), or the end.
    const state = await (await page.waitForFunction(() => (document.querySelector('.g-end') ? 'end'
      : document.querySelector('.tv-choices:not(.wait) .tv-choice') && !document.querySelector('.tv-choice.right, .tv-choice.wrong') ? 'ask' : null))).jsonValue();
    if (state === 'end') break;
    const q = await page.evaluate(() => ({ ask: document.querySelector('.tv-q').textContent,
      labels: [...document.querySelectorAll('.tv-choice')].map((b) => b.getAttribute('aria-label')) }));
    const key = `${q.ask} ${q.labels.join(' / ')}`;
    const again = missed[asked.length - 6];
    asked.push(key);
    if (again) assert.equal(key, again.key, 'it came back at the end');
    await page.locator('.tv-choice').nth(again ? q.labels.indexOf(again.right) : 0).click();
    await page.waitForSelector('.tv-choice.right, .tv-choice.wrong');
    if (await page.locator('.tv-choice.wrong').count()) {
      assert.ok(!again, 'the right one was shown');
      missed.push({ key, right: await page.locator('.tv-choice.show').getAttribute('aria-label') });
    }
  }
  await page.waitForSelector('.g-end');
  assert.equal(asked.length, 6 + missed.length);
  const got = 6 - missed.length;
  assert.equal(await page.getAttribute('.tv-final', 'aria-label'), `${got} of 6 right the first time`);
  assert.equal(await page.locator('.tv-dots i.on').count(), got);
  assert.equal(await page.locator('.tv-dots i.late').count(), missed.length);
  assert.equal(await page.locator('.g-end .g-stars.big i.on').count(), TV.stars(got, 6));
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('trivia')).stars.easy), TV.stars(got, 6));
  await page.click('.g-end-buttons button:has-text("Menu")');
  await page.waitForSelector('.tv-pick');
  assert.equal(await page.locator('.tv-level[data-level="easy"] .g-stars i.on').count(), TV.stars(got, 6));
  await ctx.close();
  assert.deepEqual(errors, []);
});

test('the word games fit a phone, a tablet and a phone on its side', async () => {
  const GAMES = [
    ['/games/word-search/', '.ws-pick', '.ws-size[data-size="hard"]', '.ws-cell', '.ws-board, .ws-word'],
    ['/games/guess/', '.gw-pick', '.gw-level[data-level="hard"]', '.gw-slot', '.gw-key, .gw-seat, .gw-slot, .gw-clue'],
    ['/games/trivia/', '.tv-pick', '.tv-level[data-level="hard"]', '.tv-choice', '.tv-choice, .tv-bubble, .tv-cat-box'],
  ];
  for (const viewport of [{ width: 390, height: 844 }, { width: 1180, height: 820 }, { width: 844, height: 390 }]) {
    for (const [path, pick, go, ready, parts] of GAMES) {
      const at = `${path} ${viewport.width}×${viewport.height}`;
      const { ctx, page } = await open(path, { viewport });
      await page.waitForSelector(pick);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${at}: the start is no wider than the screen`);
      await page.click(go);
      await page.waitForSelector(ready);
      await page.waitForTimeout(800);
      const out = await page.evaluate((sel) => [...document.querySelectorAll(sel)].filter((x) => {
        const r = x.getBoundingClientRect();
        return r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1;
      }).map((x) => x.className), parts);
      assert.deepEqual(out, [], at);
      await ctx.close();
    }
  }
  assert.deepEqual(errors, []);
});

test('Word Search: every word shows whole, Mookie covers none, on phones, iPads, Chromebooks and zoomed-in laptops', async () => {
  // The eight longest words a hard game can have, all at once, found (a song's title shows then).
  const longest = (kind) => WD.wordsOf(kind, { max: 10 }).filter((x) => x.level >= 2).sort((a, b) => b.w.length - a.w.length).slice(0, 8);
  const SCREENS = [
    [390, 844], [375, 667], [360, 800], // phones
    [820, 1180], [1180, 820], // an iPad
    [1366, 768], [1093, 614], // a Chromebook, and at 125%
    [853, 533], [640, 400], // a laptop at 150% and 200%
    [844, 390], [667, 375], // phones on their side
  ];
  for (const [width, height] of SCREENS) {
    for (const kind of Object.keys(WD.KINDS)) {
      const at = `${kind} at ${width}×${height}`;
      const { ctx, page } = await open('/games/word-search/', { viewport: { width, height } });
      await page.click(`.ws-kind[data-kind="${kind}"]`);
      await page.click('.ws-size[data-size="hard"]');
      await page.waitForSelector('.ws-cell');
      const r = await page.evaluate(async (words) => {
        document.querySelectorAll('.ws-word').forEach((li, k) => {
          li.querySelector('.ws-letters-of').textContent = words[k].w;
          li.querySelector('.ws-title')?.replaceChildren(words[k].song || '');
          li.classList.add('found');
        });
        await new Promise((go) => setTimeout(go, 700));
        const box = (x) => x.getBoundingClientRect();
        const list = document.querySelector('.ws-list');
        const chips = [...document.querySelectorAll('.ws-word button')];
        const inside = (a, b) => a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
        const cat = document.querySelector('.ws-cat');
        const c = cat.getClientRects().length ? box(cat) : null;
        return {
          cut: chips.filter((b) => { const t = b.querySelector('.ws-letters-of'); return t.scrollWidth > t.clientWidth + 1 || box(t).right > box(b).right; }).map((b) => b.textContent),
          hidden: chips.filter((b) => !inside(box(b), box(list)) || !inside(box(b), { left: 0, top: 0, right: innerWidth, bottom: innerHeight })).map((b) => b.textContent),
          scrolls: list.scrollHeight > list.clientHeight + 1,
          covered: c ? chips.filter((b) => { const k = box(b); return k.left < c.right && k.right > c.left && k.top < c.bottom && k.bottom > c.top; }).map((b) => b.textContent) : [],
          dotRows: new Set([...document.querySelectorAll('.ws-dots i')].map((i) => Math.round(box(i).top))).size,
          board: box(document.querySelector('.ws-board')).width,
        };
      }, longest(kind));
      assert.deepEqual(r.cut, [], `${at}: a word cut off`);
      assert.deepEqual(r.hidden, [], `${at}: a word out of sight`);
      assert.equal(r.scrolls, false, `${at}: the words scroll`);
      assert.deepEqual(r.covered, [], `${at}: Mookie over a word`);
      assert.equal(r.dotRows, 1, `${at}: the dots on one row`);
      assert.ok(r.board >= 280, `${at}: the letters ${r.board}px across`);
      await ctx.close();
    }
  }
  assert.deepEqual(errors, []);
});

test('Guess the Word: the longest word fits a phone, upright and on its side', async () => {
  const { WORDS } = await import('../games/words.js');
  const longest = WORDS.reduce((a, x) => (x.w.length > a.length ? x.w : a), '');
  for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 667, height: 375 }]) {
    const { ctx, page } = await open('/games/guess/', { viewport });
    await page.click('.gw-level[data-level="hard"]');
    await page.waitForSelector('.gw-slot');
    // The word on screen swapped for the longest, as guess.js lays a word out.
    const out = await page.evaluate((w) => {
      const slots = document.querySelector('.gw-slots');
      slots.replaceChildren(...[...w].map(() => Object.assign(document.createElement('span'), { className: 'gw-slot' })));
      slots.style.setProperty('--len', w.length);
      return [...document.querySelectorAll('.gw-slot, .gw-key')].filter((x) => {
        const r = x.getBoundingClientRect();
        return r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1;
      }).map((x) => x.className);
    }, longest);
    assert.deepEqual(out, [], `${longest} at ${viewport.width}×${viewport.height}`);
    await ctx.close();
  }
});

/* Watches Copy Cat: each pattern Mookie plays, once the keys are the player's (window.turn), and
   whether any of the player's keys lit up as he played (window.hinted). */
async function watchCopyCat(page) {
  await page.evaluate(() => {
    const st = document.querySelector('.cc-play .cc-stage');
    const keys = document.querySelector('.cc-keys');
    window.heard = [];
    window.turn = null;
    window.hinted = false;
    new MutationObserver(() => window.heard.push(Number(st.dataset.played))).observe(st, { attributes: true, attributeFilter: ['data-n'] });
    new MutationObserver(() => {
      if (keys.classList.contains('go') && window.heard.length) { window.turn = window.heard; window.heard = []; }
    }).observe(keys, { attributes: true, attributeFilter: ['class'] });
    new MutationObserver(() => { if (keys.querySelector('.hint')) window.hinted = true; }).observe(keys, { attributes: true, subtree: true, attributeFilter: ['class'] });
  });
  return async () => {
    await page.waitForFunction(() => window.turn);
    return page.evaluate(() => { const t = window.turn; window.turn = null; return t; });
  };
}

const dive = (page) => ({
  phase: (p) => page.waitForFunction((x) => document.body.dataset.phase === x, p),
  next: () => page.getAttribute('.ff-stage', 'data-next'),
  tap: (w) => page.dispatchEvent(`.ff-${w}`, 'pointerdown'),
});
/* The same quick frames, counted; and with the lesson done or not. */
const DIVE = (taught) => [(done) => {
  const frame = window.requestAnimationFrame.bind(window);
  let ms = 0;
  window.drawn = 0;
  window.requestAnimationFrame = (fn) => frame(() => { window.drawn++; fn(ms += 50); });
  if (done && !localStorage.getItem('fish-finder')) localStorage.setItem('fish-finder', JSON.stringify({ taught: true }));
}, taught];

test('Fish Finder: the first game starts with two fish that wait and cost nothing; after that, only when asked for', async () => {
  const { ctx, page } = await open('/games/fish-finder/', { viewport: { width: 390, height: 700 }, init: DIVE(false) });
  const d = dive(page);
  await page.click('.ff-go');
  await d.phase('choose');
  assert.equal(await d.next(), 'up');
  await page.evaluate(() => { window.drawn = 0; });
  await page.waitForFunction((n) => window.drawn > n, (FF.waitOf('easy', 0) + 2) * 20); // longer than a fish waits in the game
  assert.equal(await page.getAttribute('body', 'data-phase'), 'choose');
  // Wrong, and the same fish again.
  await d.tap('down');
  await d.phase('back');
  await d.phase('choose');
  assert.equal(await d.next(), 'up');
  await d.tap('up');
  await d.phase('go');
  await d.phase('choose');
  assert.equal(await d.next(), 'down');
  await d.tap('down');
  await page.waitForFunction(() => !document.body.classList.contains('ff-lesson'));
  assert.equal(await page.textContent('.ff-score'), '0');
  assert.equal(await page.getAttribute('.ff-air', 'aria-label'), '3 bubbles of air');
  await page.click('[aria-label="Pause"]');
  await page.click('.g-panel button:has-text("Menu")');
  await page.click('.ff-go');
  assert.equal(await page.evaluate(() => document.body.classList.contains('ff-lesson')), false);
  await ctx.close();
  assert.deepEqual(errors, []);
});

test('Fish Finder: eight right are a song and a new place; a wrong answer or no answer costs air, and initials go on the board', async () => {
  const { ctx, page, env } = await open('/games/fish-finder/', { viewport: { width: 390, height: 700 }, init: DIVE(true) });
  const d = dive(page);
  await page.click('.ff-go');
  // No golden seahorse (a 0.4 chance): one that gets away costs no air.
  await page.evaluate(() => { const random = Math.random; Math.random = () => 0.4 + random() * 0.6; });
  await page.evaluate(() => {
    window.player = setInterval(() => {
      const w = document.querySelector('.ff-stage').dataset.next;
      if (w) document.querySelector(`.ff-${w}`).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
    }, 20);
  });
  await d.phase('song');
  await page.evaluate(() => clearInterval(window.player));
  const score = await page.textContent('.ff-score');
  assert.ok(Number(score) >= FF.SCHOOL, score);
  await d.phase('choose');
  // Wrong once, then no answer at all until the air's gone.
  await d.tap((await d.next()) === 'up' ? 'down' : 'up');
  await d.phase('back');
  assert.equal(await page.getAttribute('.ff-air', 'aria-label'), '2 bubbles of air');
  await page.waitForSelector('.g-end .g-ask');
  assert.equal(await page.textContent('.g-final-n'), score);
  for (const L of ['K', 'A', 'Y']) await page.click(`.g-letters button:text-is("${L}")`);
  await page.click('.g-icons [data-icon="cat"]');
  await page.click('.g-go');
  await page.waitForSelector('.g-board-list li.lit');
  assert.deepEqual((await env.LIVE.get().lbRead('fish-finder-easy')).all.map(({ i, icon, s }) => [i, icon, s]), [['KAY', 'cat', Number(score)]]);
  await page.click('.g-end-buttons button:has-text("Menu")');
  assert.equal(await page.textContent('.ff-best'), `👑 ${score}`);
  // My Fish has what was caught, by name, and only the shapes of the rest.
  await page.click('.ff-mine');
  assert.ok(await page.locator('.ff-album li.on').count() >= 4);
  assert.ok(await page.locator('.ff-album li:not(.on)').count() > 0);
  await ctx.close();
  assert.deepEqual(errors, []);
});

test('Fish Finder fits a phone, a tablet and a phone on its side', async () => {
  for (const viewport of [{ width: 375, height: 667 }, { width: 1180, height: 820 }, { width: 844, height: 390 }]) {
    const { ctx, page } = await open('/games/fish-finder/', { viewport, init: DIVE(true) });
    const off = (sel) => page.evaluate((x) => [...document.querySelectorAll(x)].filter((e) => e.offsetParent).filter((e) => {
      const r = e.getBoundingClientRect();
      return r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight;
    }).map((e) => e.className || e.textContent), sel);
    await page.waitForSelector('.ff-menu');
    assert.deepEqual(await off('#bar > *, .ff-menu h1, .ff-seg, .ff-go'), [], `${viewport.width}: the menu`);
    await page.click('.ff-go');
    await dive(page).phase('choose');
    assert.deepEqual(await off('.ff-air, .ff-school, .ff-score, .g-round, .ff-up, .ff-down'), [], `${viewport.width}: the game`);
    await ctx.close();
  }
});

test('the games play by Kyle’s options: a game that’s off is gone, so are choices that are off, and fish, tries and questions as set', async () => {
  const made = makeEnv();
  const mine = O.complete({
    memory: { on: false },
    'copy-cat': { keyboards: { easy: false }, modes: { songs: false, drums: false }, fish: 5, speed: 'faster', glow: { medium: false }, board: false },
    'word-search': { kinds: { song: false }, sizes: { hard: false } },
    guess: { levels: { easy: false }, kinds: { instrument: false, term: false }, tries: 9, board: false },
    'cat-on-a-wire': { levels: { easy: false, super: false }, clefs: { treble: false }, places: { city: false, sea: false, snow: false }, fish: 1, board: false },
    'fish-finder': { levels: { easy: false }, air: 1, speed: 'faster', board: false },
    trivia: { levels: { medium: false, hard: false }, types: Object.fromEntries(TV.TYPES.map((t) => [t, t === 'ear'])), count: { easy: 4 } },
  });
  await made.live.putText('game-options', JSON.stringify(mine));
  await made.live.lbSetGames(O.boardsOff(mine));
  const env = made.env;

  // The games page without Music Memory; its own page goes back there.
  let { ctx, page } = await open('/games/', { env });
  await page.waitForSelector('.hub-games.ready');
  assert.deepEqual(await page.locator('.hub-link:visible').allTextContents(), ['Copy Cat', 'Cat on a Wire', 'Fish Finder', 'Trivia', 'Name That Tune', 'Conductor', 'Word Search', 'Guess the Word']);
  await page.goto(mock.base + '/games/memory/');
  await page.waitForURL(/\/games\/$/);
  await page.waitForSelector('.hub-games.ready');
  await ctx.close();

  // Copy Cat: Medium and Hard, Marathon only, five fish, no keys lit, and no leaderboard.
  ({ ctx, page } = await open('/games/copy-cat/', { env }));
  await page.waitForSelector('.cc-pick');
  assert.deepEqual(await page.locator('.cc-board').evaluateAll((b) => b.map((x) => x.dataset.kb)), ['medium', 'hard']);
  assert.equal(await page.locator('.cc-board[aria-checked="true"]').getAttribute('data-kb'), 'medium');
  assert.equal(await page.locator('.cc-go:visible').count(), 1);
  assert.match(await page.locator('.cc-go:visible').innerText(), /Marathon/);
  assert.equal(await page.locator('.cc-trophy').count(), 0);
  await page.click('text=Marathon');
  await page.waitForSelector('.cc-play');
  assert.equal(await page.locator('.cc-lives i').count(), 5);
  const pattern = await watchCopyCat(page);
  const tap = (i) => page.dispatchEvent(`.cc-key[data-i="${i}"]`, 'pointerdown');
  for (const i of await pattern()) await tap(i);
  await page.waitForFunction(() => document.querySelector('.cc-count').textContent === '1');
  for (let miss = 0; miss < 5; miss++) {
    const p = await pattern();
    await tap((p[0] + 1) % 8);
  }
  await page.waitForSelector('.g-end');
  assert.equal(await page.textContent('.g-final-n'), '1');
  await page.waitForTimeout(400);
  assert.equal(await page.locator('.g-ask, .g-end-board').count(), 0);
  assert.equal(await page.evaluate(() => window.hinted), false);
  await ctx.close();

  // Word Search: two kinds and two sizes, and its leaderboards.
  ({ ctx, page } = await open('/games/word-search/', { env }));
  await page.waitForSelector('.ws-pick');
  assert.deepEqual(await page.locator('.ws-kind').evaluateAll((b) => b.map((x) => x.dataset.kind)), ['instrument', 'term']);
  assert.deepEqual(await page.locator('.ws-size').evaluateAll((b) => b.map((x) => x.dataset.size)), ['easy', 'medium']);
  assert.equal(await page.locator('#bar [aria-label="Leaderboard"]').count(), 1);
  await ctx.close();

  // Guess the Word: Medium and Hard, song words only, nine tries, no leaderboard.
  ({ ctx, page } = await open('/games/guess/', { env }));
  await page.waitForSelector('.gw-pick');
  assert.deepEqual(await page.locator('.gw-level').evaluateAll((b) => b.map((x) => x.dataset.level)), ['medium', 'hard']);
  assert.equal(await page.locator('#bar [aria-label="Leaderboard"]').count(), 0);
  await page.click('.gw-level[data-level="medium"]');
  await page.waitForSelector('.gw-slot');
  assert.equal(await page.locator('.gw-lives i').count(), 9);
  assert.match(await page.textContent('.gw-kind'), /Song/);
  await ctx.close();

  // Cat on a Wire: Medium and Hard in the bass clef, one fish, no leaderboard; no choice of the one clef or the one place.
  ({ ctx, page } = await open('/games/cat-on-a-wire/', { env, viewport: { width: 390, height: 700 }, init: FRAMES }));
  await page.waitForSelector('.cw-menu');
  assert.deepEqual(await page.locator('.cw-menu [role="radio"]').evaluateAll((b) => b.map((x) => x.dataset.level)), ['medium', 'hard']);
  assert.equal(await page.locator('#bar [aria-label="Leaderboard"]').count(), 0);
  await page.click('.cw-go');
  await page.click('.cw-skip');
  assert.equal(await page.locator('.cw-fish span').count(), 1);
  await page.waitForSelector('.g-end');
  assert.equal(await page.textContent('.g-final-n'), '0');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('cat-on-a-wire')).clef), 'bass');
  await ctx.close();

  // Fish Finder: Medium and Hard, one bubble of air, no leaderboard.
  ({ ctx, page } = await open('/games/fish-finder/', { env, viewport: { width: 390, height: 700 }, init: DIVE(true) }));
  await page.waitForSelector('.ff-menu');
  assert.deepEqual(await page.locator('.ff-menu [role="radio"]').evaluateAll((b) => b.map((x) => x.dataset.level)), ['medium', 'hard']);
  assert.equal(await page.locator('#bar [aria-label="Leaderboard"]').count(), 0);
  await page.click('.ff-go');
  assert.equal(await page.locator('.ff-air > *').count(), 1);
  await page.waitForSelector('.g-end');
  assert.equal(await page.locator('.g-end .g-ask').count(), 0);
  await ctx.close();

  // Trivia: Easy only, four questions, every one by ear.
  ({ ctx, page } = await open('/games/trivia/', { env }));
  await page.waitForSelector('.tv-pick');
  assert.deepEqual(await page.locator('.tv-level').evaluateAll((b) => b.map((x) => x.dataset.level)), ['easy']);
  assert.equal(await page.locator('.tv-level .tv-qs i').count(), 4);
  await page.click('.tv-level[data-level="easy"]');
  await page.waitForSelector('.tv-q');
  assert.equal(await page.locator('.tv-dots i').count(), 4);
  assert.equal(await page.textContent('.tv-q'), 'Which instrument is this?');
  await ctx.close();

  // The studio's Try: Music Memory with the options it left on this device, though it's off on the site.
  ({ ctx, page } = await open('/games/memory/?try', { env, init: [(v) => localStorage.setItem('game-options-try', v),
    JSON.stringify({ ...mine, memory: { ...mine.memory, on: true, decks: { instruments: true, listen: false, words: false } } })] }));
  await page.waitForSelector('.mm-pick');
  assert.deepEqual(await page.locator('.mm-deck').evaluateAll((b) => b.map((x) => x.dataset.deck)), ['instruments']);
  await ctx.close();
  assert.deepEqual(errors, []);
});

test('Copy Cat with only its drums on starts at the drums, just those on, the rhythm showing where Kyle has it', async () => {
  const made = makeEnv();
  await made.live.putText('game-options', JSON.stringify(O.complete({
    'copy-cat': { modes: { marathon: false, songs: false }, drums: { medium: false }, rhythm: { easy: false, hard: true }, speed: 'slower', board: false } })));
  const { ctx, page } = await open('/games/copy-cat/', { env: made.env });
  await page.waitForSelector('.cc-drum-pick');
  assert.deepEqual(await page.locator('.cc-drum').evaluateAll((b) => b.map((x) => x.dataset.level)), ['easy', 'hard']);
  assert.equal(await page.locator('.cc-drum-pick [aria-label="Back"], .cc-trophy-drums').count(), 0);
  await page.click('.cc-drum[data-level="hard"]');
  await page.waitForSelector('.cc-play .cc-pad');
  const drums = await watchDrums(page);
  assert.equal(drums.beat, 780);
  const r = await drums.rhythm();
  // Each note in the rhythm marked with its drum.
  assert.deepEqual(await page.locator('.cc-rhythm.two .hit').evaluateAll((g) => g.map((x) => (x.classList.contains('d1') ? 1 : 0))), r.map(([d]) => d));
  await page.click('.cc-quit');
  await page.waitForSelector('.cc-drum-pick');
  await page.click('.cc-drum[data-level="easy"]');
  await page.waitForSelector('.cc-play .cc-pad');
  assert.equal(await page.locator('.cc-rhythm').count(), 0);
  await ctx.close();
  assert.deepEqual(errors, []);
});

/* Listens to Mookie playing a song: the notes he played (midi), handed over when he stops. */
async function watchTune(page) {
  await page.evaluate(() => {
    const st = document.querySelector('.nt-main .nt-stage');
    window.notes = [];
    window.heardAll = null;
    new MutationObserver(() => window.notes.push(Number(st.dataset.played))).observe(st, { attributes: true, attributeFilter: ['data-n'] });
    new MutationObserver(() => {
      if (!st.classList.contains('playing') && window.notes.length) { window.heardAll = window.notes; window.notes = []; }
    }).observe(st, { attributes: true, attributeFilter: ['class'] });
  });
  return async () => {
    await page.waitForFunction(() => window.heardAll);
    return page.evaluate(() => { const t = window.heardAll; window.heardAll = null; return t; });
  };
}

test('Name That Tune: coming soon, its page goes back to the games page; switched on, a round with Kyle’s songs, more of one after a wrong pick, and the stars kept', async () => {
  const made = makeEnv();
  let { ctx, page } = await open('/games/name-that-tune/', { env: made.env });
  await page.waitForURL(/\/games\/$/);
  await page.waitForSelector('.hub-games.ready');
  await ctx.close();

  // On, four songs a round on Easy: Kyle's London Bridge, and Copy Cat's but three.
  await made.live.putText('game-options', JSON.stringify(O.complete({ 'name-that-tune': { soon: false, count: { easy: 4 } } })));
  const pub = NT.clean({ off: ['ode-to-joy', 'hot-cross-buns', 'eensy-weensy-spider'], tunes: [{ ...LONDON, pic: '👑' }] });
  await made.live.putText('tunes', JSON.stringify(pub));
  const tunes = NT.playing(pub);
  ({ ctx, page } = await open('/games/', { env: made.env }));
  await page.waitForSelector('.hub-games.ready');
  assert.equal(await page.locator('[data-game="name-that-tune"].soon').count(), 0);
  await page.click('[data-game="name-that-tune"] .hub-link');
  await page.waitForSelector('.nt-pick');
  assert.deepEqual(await page.locator('.nt-level').evaluateAll((b) => b.map((x) => [x.dataset.level, x.querySelectorAll('.nt-qs i').length])),
    [['easy', 4], ['medium', 4], ['hard', 4]]);
  await page.click('.nt-level[data-level="easy"]');
  await page.waitForSelector('.nt-choice');
  const heard = await watchTune(page);
  const sounds = (t, misses) => t.notes.slice(0, NT.heard(t, 'easy', misses)).map(([m]) => m).filter(Boolean);
  const asked = [];
  for (let q = 0; q < 4; q++) {
    const notes = await heard();
    const ids = await page.locator('.nt-choice').evaluateAll((b) => b.map((x) => x.dataset.tune));
    assert.equal(ids.length, 3);
    assert.ok(ids.every((id) => tunes.some((t) => t.id === id)), ids.join());
    // The song is the one whose opening he played.
    const right = ids.find((id) => JSON.stringify(sounds(tunes.find((t) => t.id === id), 0)) === JSON.stringify(notes));
    assert.ok(right, JSON.stringify(notes));
    asked.push(right);
    if (q === 0) {
      const wrong = ids.find((id) => id !== right);
      await page.click(`.nt-choice[data-tune="${wrong}"]`);
      assert.deepEqual(await heard(), sounds(tunes.find((t) => t.id === right), 1));
      assert.equal(await page.locator(`.nt-choice[data-tune="${wrong}"]`).isDisabled(), true);
    }
    await page.click(`.nt-choice[data-tune="${right}"]`);
  }
  assert.deepEqual(asked.sort(), tunes.map((t) => t.id).sort());
  await page.waitForSelector('.g-end');
  assert.equal(await page.locator('.g-end .g-stars i.on').count(), 2);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('name-that-tune')).stars.easy), 2);
  await page.click('.g-end-buttons button:has-text("Menu")');
  await page.waitForSelector('.nt-pick');
  assert.equal(await page.locator('.nt-level[data-level="easy"] .g-stars i.on').count(), 2);
  await ctx.close();
  assert.deepEqual(errors, []);
});

test('the studio’s Name That Tune tool adds a song from MusicXML, sets it up, turns one of Copy Cat’s off, keeps a draft, tries it and publishes', async () => {
  const { env, live } = makeEnv();
  const kyle = await signIn();
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 1000 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`tunes: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(`tunes: ${m.text()}`); });
  await ctx.route('**/api/live/game-options.json', (route) => worker(route, env));
  await ctx.route('**/api/live/tunes.json', (route) => worker(route, env));
  await page.route('**/studio/api/live/tunes', (route) => worker(route, env, '/studio/api/live/tunes', kyle.headers));
  const mine = { off: ['ode-to-joy'], tunes: [{ ...LONDON, name: 'London Bridge Is Falling Down', pic: '👑', open: 8 }] };
  try {
    await page.goto(mock.base + '/studio/tunes/');
    await page.waitForSelector('.tn-tune');
    assert.equal(await page.textContent('.status'), 'Songs match the site.');
    assert.deepEqual(await page.locator('.tn-tune').evaluateAll((x) => x.map((t) => t.dataset.tune)), SONGS.map((x) => x.id));
    // London Bridge from its MusicXML: the tune of its first voice, its speed and its first two bars.
    await page.setInputFiles('.tn-add input[type="file"]', { name: 'london-bridge.musicxml', mimeType: 'application/xml', buffer: Buffer.from(LONDON_XML) });
    await page.waitForSelector('.tn-tune[data-tune="london-bridge"]');
    assert.equal(await page.textContent('.status'), 'Added London Bridge.');
    const draft = () => page.evaluate(() => JSON.parse(localStorage.getItem('tunes-draft')));
    assert.deepEqual((await draft()).tunes, [LONDON]);
    // Not a score: said so.
    await page.setInputFiles('.tn-add input[type="file"]', { name: 'notes.xml', mimeType: 'application/xml', buffer: Buffer.from('<html/>') });
    await page.waitForFunction(() => document.querySelector('.status').textContent.startsWith('Couldn\'t read notes.xml'));
    // A picture, a longer opening and a longer name; Ode to Joy off.
    const card = page.locator('.tn-tune[data-tune="london-bridge"]');
    await card.locator('button.tn-pic').click();
    await card.locator('.tn-pick:text-is("👑")').click();
    await card.locator('.tn-set', { hasText: 'Opening' }).locator('button[aria-label="More"]').click();
    await card.locator('input.tn-name').fill('London Bridge Is Falling Down');
    await page.locator('.tn-tune[data-tune="ode-to-joy"] .switch').click();
    // Kept on this device.
    await page.reload();
    await page.waitForSelector('.tn-tune[data-tune="london-bridge"]');
    assert.match(await page.textContent('.status'), /only on this device/);
    assert.deepEqual(await draft(), mine);
    assert.equal(await page.locator('.tn-tune[data-tune="ode-to-joy"]').getAttribute('class'), 'card tn-tune off');
    // Try: the game with these songs, though it's coming soon on the site.
    const [tab] = await Promise.all([ctx.waitForEvent('page'), page.click('a:text-is("Try")')]);
    await tab.waitForSelector('.nt-pick');
    assert.match(tab.url(), /\/games\/name-that-tune\/\?try$/);
    await tab.close();
    // Publish.
    await page.click('button:text-is("Publish to site")');
    await page.waitForFunction(() => document.querySelector('.status').textContent.startsWith('Published'));
    assert.deepEqual(JSON.parse(await live.raw('tunes')), mine);
    assert.equal(await page.evaluate(() => localStorage.getItem('tunes-draft')), null);
    // Delete asks first.
    await card.locator('button:text-is("Delete")').click();
    await card.locator('button:text-is("Sure?")').click();
    await page.waitForSelector('.tn-tune[data-tune="london-bridge"]', { state: 'detached' });
    assert.match(await page.textContent('.status'), /only on this device/);
  } finally {
    kyle.done();
    await ctx.close();
  }
  assert.deepEqual(errors, []);
});

test('the studio’s Game options tool turns a game off, tunes another, keeps a draft, tries it and publishes', async () => {
  const { env, live } = makeEnv();
  const kyle = await signIn();
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 1000 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`game options: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(`game options: ${m.text()}`); });
  await ctx.route('**/api/live/game-options.json', (route) => worker(route, env));
  await page.route('**/studio/api/live/game-options', (route) => worker(route, env, '/studio/api/live/game-options', kyle.headers));
  try {
    await page.goto(mock.base + '/studio/game-options/');
    await page.waitForSelector('.go-game');
    assert.equal(await page.textContent('.status'), 'Options match the site.');
    assert.deepEqual(await page.locator('.go-game h2').allTextContents(), O.GAMES.map((g) => g.name));
    const card = (id) => page.locator(`.go-game[data-game="${id}"]`);
    const row = (id, key) => card(id).locator(`[data-key="${key}"]`);
    const pressed = (id, key) => row(id, key).locator('.chip').evaluateAll((b) => b.map((x) => x.getAttribute('aria-pressed') === 'true'));
    // Music Memory off, and Name That Tune on; the Conductor isn't ready, so it's only coming soon or off, and has no Try.
    const show = (id) => card(id).locator('.go-show button[aria-checked="true"]').getAttribute('data-show');
    assert.deepEqual([await show('memory'), await show('name-that-tune'), await show('conductor')], ['on', 'soon', 'soon']);
    await card('memory').locator('.go-show [data-show="off"]').click();
    assert.match(await card('memory').getAttribute('class'), /\boff\b/);
    assert.match(await page.textContent('.status'), /only on this device/);
    await card('name-that-tune').locator('.go-show [data-show="on"]').click();
    assert.equal(await show('name-that-tune'), 'on');
    assert.deepEqual(await card('conductor').locator('.go-show button').allTextContents(), ['Coming soon', 'Off']);
    assert.equal(await card('conductor').locator('a:text-is("Try")').count(), 0);
    // Copy Cat: five fish (no more), faster, no Easy keyboard, and its last way to play stays on.
    for (let k = 0; k < 4; k++) await row('copy-cat', 'fish').locator('button[aria-label="More"]').click({ force: true });
    assert.equal(await row('copy-cat', 'fish').locator('output').textContent(), '5');
    assert.equal(await row('copy-cat', 'fish').locator('button[aria-label="More"]').isDisabled(), true);
    await row('copy-cat', 'speed').locator('button:text-is("Faster")').click();
    await row('copy-cat', 'keyboards').locator('.chip:text-is("Easy")').click();
    for (const mode of ['Marathon', 'Songs', 'Drums']) await row('copy-cat', 'modes').locator(`.chip:text-is("${mode}")`).click();
    assert.deepEqual(await pressed('copy-cat', 'keyboards'), [false, true, true]);
    assert.deepEqual(await pressed('copy-cat', 'modes'), [false, false, true]);
    // Trivia: ten questions on Easy.
    for (let k = 0; k < 4; k++) await row('trivia', 'count').locator('button[aria-label="More"]').first().click();
    assert.equal(await row('trivia', 'count').locator('output').first().textContent(), '10');
    // Kept on this device: still there after a reload.
    await page.reload();
    await page.waitForSelector('.go-game');
    assert.match(await card('memory').getAttribute('class'), /\boff\b/);
    assert.equal(await row('copy-cat', 'fish').locator('output').textContent(), '5');
    assert.match(await page.textContent('.status'), /only on this device/);
    // Try: Music Memory as set here, on though it's off.
    const [tab] = await Promise.all([ctx.waitForEvent('page'), card('memory').locator('a:text-is("Try")').click()]);
    await tab.waitForSelector('.mm-pick');
    assert.match(tab.url(), /\/games\/memory\/\?try$/);
    await tab.close();
    // Publish: on the site, and Music Memory's leaderboards off.
    await page.click('button:text-is("Publish to site")');
    await page.waitForFunction(() => document.querySelector('.status').textContent.startsWith('Published'));
    const pub = JSON.parse(await live.raw('game-options'));
    assert.deepEqual([pub.memory.on, pub['copy-cat'].fish, pub['copy-cat'].speed, pub['copy-cat'].keyboards.easy, pub.trivia.count.easy], [false, 5, 'faster', false, 10]);
    assert.deepEqual([pub['name-that-tune'], pub.conductor], [{ ...O.complete()['name-that-tune'], soon: false }, { on: true, soon: true }]);
    assert.deepEqual((await live.lbAll()).games, ['memory']);
    assert.equal(await page.evaluate(() => localStorage.getItem('game-options-draft')), null);
    await page.reload();
    await page.waitForSelector('.go-game');
    assert.equal(await page.textContent('.status'), 'Options match the site.');
    assert.deepEqual([await show('memory'), await show('name-that-tune')], ['off', 'on']);
  } finally {
    kyle.done();
    await ctx.close();
  }
  assert.deepEqual(errors, []);
});

test('the studio’s Leaderboards tool lists the boards, removes a score and turns them off', async () => {
  const { env, live, storage } = makeEnv();
  await live.lbAdd('1.1.1.1', 'copy-cat-easy', { i: 'KAY', icon: 'rocket', s: 9 });
  await live.lbAdd('2.2.2.2', 'copy-cat-easy', { i: 'MAX', icon: 'dino', s: 4 });
  await live.lbSetGames(['guess']);
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`studio: ${e.message}`));
  await page.route('**/studio/api/scores/**', async (route) => {
    const r = route.request();
    const path = new URL(r.url()).pathname.replace('/studio/api/scores/', '');
    const res = await W.scoresApi(new Request('https://x/', { method: r.method(), body: r.method() === 'PUT' ? r.postData() : undefined }), env, true, path);
    await route.fulfill({ status: res.status, contentType: 'application/json', body: await res.text() });
  });
  await page.goto(mock.base + '/studio/scores/');
  await page.waitForSelector('.lb-game');
  assert.deepEqual(await page.locator('.lb-game h2').evaluateAll((hs) => hs.map((x) => x.firstChild.textContent)), ['Copy Cat', 'Music Memory', 'Word Search', 'Guess the Word', 'Cat on a Wire', 'Fish Finder']);
  // Guess the Word's are off in Game options.
  assert.deepEqual(await page.locator('.lb-game h2 a.lb-state.off').evaluateAll((a) => a.map((x) => [x.parentElement.firstChild.textContent, x.getAttribute('href')])),
    [['Guess the Word', '/studio/game-options/']]);
  const easy = page.locator('.lb-board', { has: page.locator('h3', { hasText: /^Easy$/ }) });
  assert.deepEqual(await easy.locator('.lb-list').first().locator('li strong').allTextContents(), ['KAY', 'MAX']);
  const remove = easy.locator('.lb-list').first().locator('li', { hasText: 'KAY' }).locator('button');
  await remove.click();
  await remove.click();
  await page.waitForFunction(() => ![...document.querySelectorAll('.lb-board li strong')].some((s) => s.textContent === 'KAY'));
  assert.deepEqual((await live.lbRead('copy-cat-easy')).all.map((e) => e.i), ['MAX']);
  await page.click('button:text-is("Turn off")');
  await page.waitForSelector('.lb-state.off');
  assert.equal(await storage.get('lboff'), true);
  await ctx.close();
  assert.deepEqual(errors, []);
});
