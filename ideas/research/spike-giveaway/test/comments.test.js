import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseComments, isNoise, ticketOwner } from '../comments.js';
import { fingerprint, draw } from '../giveaway.js';

// Invented paste in the shape of a copied Instagram comment section (English UI).
const EN = `salon_mor
Giveaway! Comment and tag 2 friends 🎁
2d

dana_k
3h
wow amazing!! @yossi_b @noa.levi 😍
Reply
See translation

yossi_b
2h
@dana_k thanks for the tag @salon_mor
1 like
Reply

dana_k
1h
again @noa.levi @noa.levi
Reply

salon_mor
45m
Good luck everyone ❤️
Reply

avi99
20m
❤️❤️
Reply`;

// Same thing in Hebrew UI.
const HE = `dana_k
לפני 3 ש'
מהמם!! @yossi_b @noa.levi
השב

yossi_b
2 ש'
@dana_k
השב

noa.levi
1 ד'
😍😍😍
השב`;

test('noise lines are recognised', () => {
  for (const l of ['3h', '2 ש\'', 'Reply', 'השב', '1 like', '12 לייקים', 'See translation', '❤️❤️', 'לפני 3 ש\'', '14.12']) assert.ok(isNoise(l), l);
  for (const l of ['dana_k', 'wow amazing!! @yossi', 'מהמם']) assert.ok(!isNoise(l), l);
});

test('one ticket per commenter; business and caption excluded; repeated commenter counted once', () => {
  const r = parseComments(EN, { ownHandle: '@salon_mor' });
  assert.equal(r.mode, 'comments');
  assert.deepEqual(r.tickets, ['dana_k', 'yossi_b', 'avi99']);
  assert.ok(r.excluded.some(e => e.handle === 'salon_mor'));
  const dana = r.people.find(p => p.handle === 'dana_k');
  assert.equal(dana.comments, 2);
  assert.deepEqual(dana.tags.sort(), ['noa.levi', 'yossi_b']);
});

test('per-tag: each different friend = one ticket; tagging the business does not count', () => {
  const r = parseComments(EN, { ownHandle: 'salon_mor', rule: 'per-tag' });
  const own = h => r.tickets.filter(t => ticketOwner(t) === h).length;
  assert.equal(own('dana_k'), 2);
  assert.equal(own('yossi_b'), 1); // tagged dana_k; salon_mor ignored
  assert.equal(own('avi99'), 1);   // no tags: still one ticket
  assert.ok(r.tickets.includes('dana_k#2'));
});

test('minTags excludes commenters who did not tag enough friends', () => {
  const r = parseComments(EN, { ownHandle: 'salon_mor', minTags: 2 });
  assert.deepEqual(r.tickets, ['dana_k']);
  assert.ok(r.excluded.some(e => e.handle === 'avi99' && e.why.includes('0')));
});

test('Hebrew UI paste works the same way', () => {
  const r = parseComments(HE, { ownHandle: 'salon_mor', minTags: 1 });
  assert.deepEqual(r.tickets, ['dana_k', 'yossi_b']);
});

test('plain list falls back to the old parser and warns that tags cannot be counted', () => {
  const r = parseComments('@dana\n@Dana\nyossi, noa', { rule: 'per-tag' });
  assert.equal(r.mode, 'list');
  assert.deepEqual(r.tickets, ['dana', 'yossi', 'noa']);
  assert.ok(r.warnings.some(w => w.includes('רשימת שמות')));
});

test('per-tag tickets still give a stable fingerprint and a reproducible draw', async () => {
  const r = parseComments(EN, { ownHandle: 'salon_mor', rule: 'per-tag' });
  const a = await draw(r.tickets, '12-34-56', 1);
  const b = await draw(r.tickets, '12-34-56', 1);
  assert.deepEqual(a, b);
  assert.equal(a.entrants, 4); // extra tickets survive draw()'s de-duplication
  assert.equal(typeof await fingerprint(r.tickets), 'string');
});
