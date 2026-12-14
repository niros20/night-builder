import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  checkEligibility, parseEntrants, canonical, fingerprint, sha256Hex, draw, draftRules, postLines, recordText,
} from '../giveaway.js';

const base = {
  drawDate: '2027-02-01', turnover: 800_000, isChain: false,
  prizes: [{ name: 'סט טיפוח', value: 600 }], countThisYear: 1, entry: 'free',
  minorsExcluded: true, adSaysNoMinors: true, targetsMinors: false,
};

test('small salon, one prize, after 1.1.2027 = exempt', () => {
  const r = checkEligibility(base);
  assert.equal(r.track, 'exempt');
  assert.equal(r.reasons.length, 0);
});

test('before 1.1.2027 the old permit applies', () => {
  assert.equal(checkEligibility({ ...base, drawDate: '2026-12-31' }).track, 'before-permit');
  assert.equal(checkEligibility({ ...base, drawDate: '2027-01-01' }).track, 'exempt');
});

test('prize total exactly 10,000 is exempt, 10,001 is not', () => {
  assert.equal(checkEligibility({ ...base, prizes: [{ name: 'a', value: 10_000 }] }).track, 'exempt');
  const r = checkEligibility({ ...base, prizes: [{ name: 'a', value: 6_000 }, { name: 'b', value: 4_001 }] });
  assert.equal(r.track, 'regular');
  assert.equal(r.total, 10_001);
});

test('third giveaway in the year leaves the exempt track', () => {
  assert.equal(checkEligibility({ ...base, countThisYear: 2 }).track, 'exempt');
  assert.equal(checkEligibility({ ...base, countThisYear: 3 }).track, 'regular');
});

test('turnover cap, chain, raised price, minors not excluded', () => {
  assert.equal(checkEligibility({ ...base, turnover: 10_000_000 }).track, 'exempt');
  assert.equal(checkEligibility({ ...base, turnover: 10_000_001 }).track, 'regular');
  assert.equal(checkEligibility({ ...base, turnover: undefined }).track, 'regular');
  assert.equal(checkEligibility({ ...base, isChain: true }).track, 'regular');
  assert.equal(checkEligibility({ ...base, entry: 'purchase-raised' }).track, 'regular');
  assert.equal(checkEligibility({ ...base, entry: 'purchase' }).track, 'exempt');
  assert.equal(checkEligibility({ ...base, minorsExcluded: false }).track, 'regular');
});

test('targeting minors or a separate entry fee = not allowed', () => {
  assert.equal(checkEligibility({ ...base, targetsMinors: true }).track, 'not-allowed');
  assert.equal(checkEligibility({ ...base, entry: 'fee' }).track, 'not-allowed');
});

test('regular-track caps', () => {
  assert.equal(checkEligibility({ ...base, prizes: [{ name: 'car', value: 200_001 }] }).track, 'not-allowed');
  assert.equal(checkEligibility({ ...base, prizes: [{ name: 'car', value: 200_000 }] }).track, 'regular');
});

test('missing "not for minors" line is a warning, not a disqualifier', () => {
  const r = checkEligibility({ ...base, adSaysNoMinors: false });
  assert.equal(r.track, 'exempt');
  assert.ok(r.warnings.some(w => w.includes('קטינים')));
});

test('banned prize: warning in exempt track, reason in regular track', () => {
  const e = checkEligibility({ ...base, prizes: [{ name: 'יין', value: 200, kind: 'alcohol' }] });
  assert.equal(e.track, 'exempt');
  assert.ok(e.warnings.some(w => w.includes('אלכוהול')));
  const r = checkEligibility({ ...base, isChain: true, prizes: [{ name: '₪', value: 500, kind: 'cash' }] });
  assert.equal(r.track, 'regular');
  assert.ok(r.reasons.some(w => w.includes('כסף')));
});

test('parseEntrants strips @, dedupes case-insensitively, splits on lines and commas', () => {
  const list = parseEntrants('@Dana\n@dana\nyossi, @Noa ;  noa\n\n  @@avi  ');
  assert.deepEqual(list, ['Dana', 'yossi', 'Noa', 'avi']);
  assert.equal(parseEntrants('a\na', { onePerPerson: false }).length, 2);
});

test('fingerprint ignores order and case', async () => {
  const a = await fingerprint(['Dana', 'Yossi', 'noa']);
  const b = await fingerprint(['noa', 'yossi', 'DANA']);
  assert.equal(a, b);
  assert.notEqual(a, await fingerprint(['Dana', 'Yossi']));
  assert.equal(canonical(['b', 'A', 'a']), 'a\nb');
});

test('sha256 matches a known vector', async () => {
  assert.equal(await sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

test('draw is reproducible and depends on the seed', async () => {
  const people = Array.from({ length: 50 }, (_, i) => `user${i}`);
  const a = await draw(people, 'לוטו 3891: 4 11 19 23 30 35', 3);
  const b = await draw([...people].reverse(), 'לוטו 3891: 4 11 19 23 30 35', 3);
  assert.deepEqual(a.winners, b.winners);
  assert.equal(a.winners.length, 3);
  assert.equal(new Set(a.winners).size, 3);
  const c = await draw(people, 'לוטו 3892: 1 2 3 4 5 6', 3);
  assert.notDeepEqual(a.winners, c.winners);
  assert.equal(a.entrants, 50);
});

test('draw: more winners than entrants, empty list, missing seed', async () => {
  const r = await draw(['a', 'b'], 's', 5);
  assert.equal(r.winners.length, 2);
  await assert.rejects(() => draw([], 's', 1));
  await assert.rejects(() => draw(['a'], '  ', 1));
});

test('draw is roughly uniform (no obvious bias)', async () => {
  const people = ['a', 'b', 'c'];
  const counts = { a: 0, b: 0, c: 0 };
  for (let i = 0; i < 600; i++) counts[(await draw(people, `seed${i}`, 1)).winners[0]]++;
  for (const k of people) assert.ok(counts[k] > 150 && counts[k] < 250, JSON.stringify(counts));
});

test('draft rules and post lines contain the required sentences', () => {
  const d = {
    business: 'סטודיו נוי', start: '2027-01-10', end: '2027-01-20', drawDate: '2027-01-21',
    prizes: [{ name: 'טיפול פנים', value: 450 }], howToEnter: 'תגובה בפוסט ותיוג חבר/ה', seedSource: 'מספרי הלוטו בהגרלה של 20.1.2027',
  };
  const t = draftRules(d);
  assert.ok(t.includes('אינו מיועד לקטינים'));
  assert.ok(t.includes('20.1.2027'));
  assert.ok(t.includes('450'));
  assert.ok(t.includes('לא ייעוץ משפטי'));
  assert.ok(t.includes('אינה מותנית ברכישה'));
  assert.ok(draftRules({ ...d, purchase: true }).includes('במחיר הרגיל'));
  const p = postLines({ ...d, rulesUrl: 'https://example.com/rules' });
  assert.equal(p.length, 3);
  assert.ok(p[1].includes('קטינים'));
});

test('record text lists fingerprint, seed and winners', () => {
  const t = recordText({ business: 'X', entrants: 3, fingerprint: 'ff', seed: 's', winners: ['a', 'b'], createdAt: '2027-01-21T10:00:00Z' });
  assert.ok(t.includes('ff') && t.includes('a, b') && t.includes('2027-01-21'));
});
