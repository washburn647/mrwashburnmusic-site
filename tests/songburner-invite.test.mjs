// The studio's "Email them" link for an approved Song Burner tester.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inviteLink, SUBJECT, BODY } from '../studio/songburner/invite.js';

test('Email them opens Gmail compose with the address, subject and words', () => {
  const link = inviteLink('first.last+beta@example.com');
  const u = new URL(link);
  assert.equal(u.origin + u.pathname, 'https://mail.google.com/mail/');
  assert.equal(u.searchParams.get('view'), 'cm');
  assert.equal(u.searchParams.get('to'), 'first.last+beta@example.com');
  assert.equal(u.searchParams.get('su'), SUBJECT);
  assert.equal(u.searchParams.get('body'), BODY);
  assert.ok(!link.includes('+'), 'spaces are %20, not +, so Gmail never shows a plus');
});

test('the Testers tab uses it in a new tab, not a mailto: link', () => {
  const src = readFileSync(new URL('../studio/songburner/songburner.js', import.meta.url), 'utf8');
  assert.ok(!src.includes('mailto:'));
  assert.match(src, /href: inviteLink\(q\.email\), target: '_blank'/);
});
