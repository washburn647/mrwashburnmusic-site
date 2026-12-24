/* What the nightly backup copies into the repo from the studio (tools/pull_live.py): each file
   passes the site's own check, whatever Kyle has published, and the other tests run on a fixed
   copy of it (FIXED in mock-server.mjs), so a backup never breaks them. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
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
