/* What the nightly backup copies into the repo from the studio (tools/pull_live.py): each file
   passes the site's own check, whatever Kyle has published, and the other tests run on a fixed
   copy of it (FIXED in mock-server.mjs), so a backup never breaks them. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { FIXED, fixed } from './mock-server.mjs';
import { cleanHelp } from '../help/clean.js';
import { cleanFame } from '../hall-of-fame/clean.js';
import { cleanHome, cleanNews } from '../home/clean.js';
import { cleanMuseum } from '../museum/clean.js';
import { cleanVideos } from '../videos/links.js';
import { clean as cleanDonate } from '../donate/ledger.js';
import { complete } from '../games/options.js';
import { clean as cleanTunes } from '../games/name-that-tune/tunes.js';
import { cleanCourses } from '../courses/clean.js';
import { cleanOldTime, fileSrc } from '../oldtime/clean.js';

const ROOT = new URL('../', import.meta.url);
const repo = (file) => JSON.parse(fs.readFileSync(new URL(file, ROOT), 'utf8'));
const CHECKS = {
  'courses/courses.json': cleanCourses,
  'donate/donate.json': cleanDonate,
  'games/name-that-tune/tunes.json': cleanTunes,
  'games/options.json': complete,
  'hall-of-fame/fame.json': cleanFame,
  'help/help.json': cleanHelp,
  'home/home.json': cleanHome,
  'home/news.json': cleanNews,
  'museum/museum.json': cleanMuseum,
  'oldtime/oldtime.json': cleanOldTime,
  'videos/videos.json': cleanVideos,
};

for (const [file, check] of Object.entries(CHECKS)) {
  test(`${file} passes its own check, and so does the tests' copy; its pictures are there`, () => {
    assert.deepEqual(check(repo(file)), repo(file));
    assert.deepEqual(check(fixed(file)), fixed(file), "the tests' copy");
    for (const [, pic] of JSON.stringify(repo(file)).matchAll(/"pic":"(\/[^"?#]+)/g)) {
      assert.ok(fs.existsSync(new URL(pic.slice(1), ROOT)), pic);
    }
  });
}

test("the Old Time Corner's recordings and sheet music in the repo are there", () => {
  for (const t of repo('oldtime/oldtime.json').tunes) {
    for (const f of [...Object.values(t.stems), t.score || ''].filter((x) => x && !x.startsWith('/api/'))) {
      assert.ok(fs.existsSync(new URL(fileSrc(f).slice(1), ROOT)), f);
    }
  }
});

test('every file the backup writes has a fixed copy for the tests', () => {
  // The list at the top of pull_live.py: "the homepage → home/home.json".
  const listed = new Set(fs.readFileSync(new URL('tools/pull_live.py', ROOT), 'utf8').split('"""')[1].match(/[\w-]+(?:\/[\w-]+)+\.json/g));
  // The library's tests work with whatever tracks are there, since its recordings come and go with it.
  listed.delete('library/library.json');
  listed.delete('library/new.json');
  assert.ok(listed.size > 5);
  assert.deepEqual([...listed].sort(), Object.keys(FIXED).sort());
  for (const file of Object.keys(FIXED)) assert.ok(fixed(file), file);
});

test('the backup keeps the options of a game that Kyle hasn’t published with yet', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pull-'));
  for (const d of ['games', 'library', 'tools', 'assets/sounds']) fs.mkdirSync(path.join(dir, d), { recursive: true });
  fs.writeFileSync(path.join(dir, 'assets/sounds/index.json'), '{}');
  for (const f of ['tools/pull_live.py', 'games/options.json']) fs.copyFileSync(new URL(f, ROOT), path.join(dir, f));
  // Published before Cat on a Wire, and before one of Copy Cat's songs.
  const mine = complete({ guess: { tries: 9 }, 'copy-cat': { songs: { twinkle: false } } });
  delete mine['cat-on-a-wire'];
  delete mine['copy-cat'].songs.mary;
  const live = http.createServer((q, r) => {
    if (q.url !== '/api/live/game-options.json') { r.writeHead(404); r.end(); return; }
    r.end(JSON.stringify(mine));
  });
  await new Promise((ok) => live.listen(0, '127.0.0.1', ok));
  try {
    await promisify(execFile)('python3', [path.join(dir, 'tools/pull_live.py'), `http://127.0.0.1:${live.address().port}`]);
    const text = fs.readFileSync(path.join(dir, 'games/options.json'), 'utf8');
    const got = JSON.parse(text);
    assert.deepEqual(got, complete(got));
    assert.equal(text, JSON.stringify(complete(got), null, 1) + '\n');
    assert.deepEqual([got.guess.tries, got['copy-cat'].songs.twinkle, got['copy-cat'].songs.mary], [9, false, repo('games/options.json')['copy-cat'].songs.mary]);
    assert.deepEqual(got['cat-on-a-wire'], repo('games/options.json')['cat-on-a-wire']);
  } finally {
    live.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
