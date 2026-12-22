import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verifyDraw, winnersPost } from '../verify.js';
import { fingerprint, draw } from '../giveaway.js';

const list = ['Dana_K', 'yossi.b', 'noa', 'dana_k#2', 'avi_cohen', 'shira.m'];
const seed = 'לוטו 3812: 4 11 19 23 30 35 (7)';

test('an honest draw verifies, in any pasting order and case, with @', async () => {
  const fp = await fingerprint(list);
  const r = await draw(list, seed, 2);
  const v = await verifyDraw({ entrants: ['@Shira.M', ...list.slice(0, 5).reverse()], publishedFingerprint: fp.toUpperCase(), seed, winners: 2, claimed: r.winners.map(w => '@' + w) });
  assert.equal(v.listOk, true); assert.equal(v.winnersOk, true); assert.deepEqual(v.problems, []);
  assert.equal(v.entrants, 6);
});

test('a name added after the fingerprint was published is caught', async () => {
  const fp = await fingerprint(list);
  const v = await verifyDraw({ entrants: [...list, 'friend_of_owner'], publishedFingerprint: fp, seed, winners: 1, claimed: ['friend_of_owner'] });
  assert.equal(v.listOk, false);
  assert.match(v.problems[0], /לא תואמת/);
});

test('a hand-picked winner (right list, wrong winner) is caught', async () => {
  const fp = await fingerprint(list);
  const r = await draw(list, seed, 1);
  const other = list.map(x => x.toLowerCase()).find(x => x !== r.winners[0]);
  const v = await verifyDraw({ entrants: list, publishedFingerprint: fp, seed, winners: 1, claimed: [other] });
  assert.equal(v.listOk, true); assert.equal(v.winnersOk, false);
});

test('winners in a different order are not accepted (order decides who replaces whom)', async () => {
  const fp = await fingerprint(list);
  const r = await draw(list, seed, 2);
  const v = await verifyDraw({ entrants: list, publishedFingerprint: fp, seed, winners: 2, claimed: [...r.winners].reverse() });
  assert.equal(v.winnersOk, false);
});

test('missing fingerprint or seed is reported, not crashed on', async () => {
  const v = await verifyDraw({ entrants: list, publishedFingerprint: '', seed: '', winners: 1, claimed: [] });
  assert.equal(v.listOk, false); assert.equal(v.winnersOk, false);
  assert.equal(v.problems.length, 2);
});

test('"am I in?" counts my tickets, including numbered extra ones', async () => {
  const v = await verifyDraw({ entrants: list, publishedFingerprint: '', seed: 'x', winners: 1, claimed: [], me: '@DANA_K' });
  assert.equal(v.meIn, 2);
  const w = await verifyDraw({ entrants: list, publishedFingerprint: '', seed: 'x', winners: 1, claimed: [], me: 'nobody' });
  assert.equal(w.meIn, 0);
});

test('winners post: owner handles without ticket numbers, required lines present', () => {
  const t = winnersPost({ title: 'הגרלת חנוכה', winners: ['dana_k#2', 'noa'], fingerprint: 'ab12', seed: '7 8 9', seedSource: 'הגרלת הלוטו 3812', entrants: 6 });
  assert.match(t, /1\. @dana_k\n2\. @noa/);
  assert.ok(!t.includes('#2'));
  assert.match(t, /אינו מיועד לקטינים/);
  assert.match(t, /\[קישור לרשימה\]/);
});

test('a winner drawn on an extra ticket verifies when the post shows only the person', async () => {
  const many = ['a', 'b', 'c', 'dana_k', ...Array.from({ length: 30 }, (_, i) => `dana_k#${i + 2}`)];
  const fp = await fingerprint(many);
  const r = await draw(many, 'seed-1', 1);
  assert.match(r.winners[0], /^dana_k#/); // almost all tickets are dana's extras
  const v = await verifyDraw({ entrants: many, publishedFingerprint: fp, seed: 'seed-1', winners: 1, claimed: ['@dana_k'] });
  assert.equal(v.winnersOk, true);
});
