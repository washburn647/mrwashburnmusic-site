/* The games (/games/): the leaderboards in Node (games/scores.js, the Worker's scoresApi and Live's
   lb* methods), Copy Cat's songs, Music Memory's decks, the word games' words, Word Search's grids,
   Guess the Word's words and band, and Trivia's questions; and in Chromium with the site's headers
   the games page, a Copy Cat Marathon, a Music Memory game of each deck, a game of Word Search,
   Guess the Word and Trivia, the word games on a phone and a tablet, and the studio's Leaderboards
   tool. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register, createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

register('./cf-loader.mjs', import.meta.url);
const W = await import('../worker/index.js');
const S = await import('../games/scores.js');
const { KEYBOARDS } = await import('../games/copy-cat/keyboards.js');
const { SONGS, songsFor } = await import('../games/copy-cat/songs.js');
const D = await import('../games/memory/decks.js');
const { SYMBOLS, symbol } = await import('../games/memory/symbols.js');
const { art } = await import('../museum/art.js');
const WD = await import('../games/words.js');
const WS = await import('../games/word-search/grid.js');
const GV = await import('../games/groove.js');
const GL = await import('../games/guess/levels.js');
const TV = await import('../games/trivia/questions.js');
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
  const list = GV.check(JSON.parse(fs.readFileSync(new URL('musician-maker/grooves.json', ROOT), 'utf8')).grooves);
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

/* A page with the leaderboards answered by the real Worker, in memory. */
async function open(path, { env = makeEnv().env, viewport = { width: 1024, height: 768 } } = {}) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${path}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(`${path}: ${m.text()}`); });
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
    [['Copy Cat', 'copy-cat/'], ['Music Memory', 'memory/'], ['Word Search', 'word-search/'], ['Guess the Word', 'guess/'], ['Trivia', 'trivia/']]);
  assert.equal(await page.locator('[data-game="memory"] .hub-cards svg').count(), 2);
  assert.equal(await page.locator('[data-game="word-search"] .hub-grid text.on').count(), 4);
  assert.equal(await page.locator('[data-game="guess"] .hub-band svg').count(), 3);
  assert.equal(await page.locator('[data-game="trivia"] .hub-ask-cat').count(), 1);
  await ctx.close();
  assert.deepEqual(errors, []);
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

test('Trivia: a round to the end, each missed question back until it’s right, and the stars kept', async () => {
  const { ctx, page } = await open('/games/trivia/');
  await page.waitForSelector('.tv-pick');
  assert.deepEqual(await page.locator('.tv-level-name').allTextContents(), ['Easy', 'Medium', 'Hard']);
  await page.click('.tv-level[data-level="easy"]');
  await page.waitForSelector('.tv-play');
  assert.equal(await page.locator('.tv-dots i').count(), 6);
  const right = new Map();
  const asked = [];
  const missed = new Set();
  for (let k = 0; k < 30; k++) {
    // Wait for a question to answer (its sound played), or the end.
    const state = await (await page.waitForFunction(() => (document.querySelector('.g-end') ? 'end'
      : document.querySelector('.tv-choices:not(.wait) .tv-choice') && !document.querySelector('.tv-choice.right, .tv-choice.wrong') ? 'ask' : null))).jsonValue();
    if (state === 'end') break;
    const q = await page.evaluate(() => ({ ask: document.querySelector('.tv-q').textContent,
      labels: [...document.querySelectorAll('.tv-choice')].map((b) => b.getAttribute('aria-label')) }));
    const key = `${q.ask} ${q.labels.join(' / ')}`;
    asked.push(key);
    await page.locator('.tv-choice').nth(Math.max(0, q.labels.indexOf(right.get(key)))).click();
    await page.waitForSelector('.tv-choice.right, .tv-choice.wrong');
    if (await page.locator('.tv-choice.wrong').count()) {
      assert.ok(!missed.has(key), 'the right one was shown');
      missed.add(key);
      right.set(key, await page.locator('.tv-choice.show').getAttribute('aria-label'));
    }
  }
  await page.waitForSelector('.g-end');
  assert.equal(asked.length, 6 + missed.size);
  for (const key of missed) assert.ok(asked.indexOf(key) < 6 && asked.lastIndexOf(key) >= 6, `${key} came back at the end`);
  const got = 6 - missed.size;
  assert.equal(await page.getAttribute('.tv-final', 'aria-label'), `${got} of 6 right the first time`);
  assert.equal(await page.locator('.tv-dots i.on').count(), got);
  assert.equal(await page.locator('.tv-dots i.late').count(), missed.size);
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

test('the studio’s Leaderboards tool lists the boards, removes a score and turns them off', async () => {
  const { env, live, storage } = makeEnv();
  await live.lbAdd('1.1.1.1', 'copy-cat-easy', { i: 'KAY', icon: 'rocket', s: 9 });
  await live.lbAdd('2.2.2.2', 'copy-cat-easy', { i: 'MAX', icon: 'dino', s: 4 });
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
  assert.deepEqual(await page.locator('.lb-game h2').allTextContents(), ['Copy Cat', 'Music Memory', 'Word Search', 'Guess the Word']);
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
