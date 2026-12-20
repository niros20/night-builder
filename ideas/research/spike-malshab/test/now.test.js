import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RULES, whatNow, confidenceOf, gradeFromGradYear } from '../now.js';
import { SOURCES, STEPS } from '../steps.js';

test('every rule cites known sources and a known step', () => {
  const steps = new Set(STEPS.map(s => s.id));
  for (const r of RULES) {
    for (const k of r.sources) assert.ok(SOURCES[k], `${r.id}: ${k}`);
    if (r.step) assert.ok(steps.has(r.step), `${r.id}: ${r.step}`);
  }
});

test('rules that rest only on an old source say "לבדוק"', () => {
  for (const r of RULES) if (confidenceOf(r.sources, 2026) === 'old') assert.match(r.text, /לבדוק/, r.id);
});

test('12th grade in December: mechina registration and decision, official items first', () => {
  const r = whatNow(12, '2026-12-20');
  const ids = r.now.map(x => x.id);
  assert.ok(ids.includes('mechina-reg') && ids.includes('mechina-decide'));
  assert.ok(!ids.includes('prefs-close'));
  // soon: January selections window (old source) and the February deferral form
  assert.ok(r.soon.some(x => x.id === 'selections-a' && x.confidence === 'old'));
  assert.ok(r.soon.some(x => x.id === 'mechina-deferral' && x.month === 2));
  const conf = r.now.map(x => x.confidence);
  assert.deepEqual(conf, [...conf].sort((a, b) => ['official', 'unofficial', 'old'].indexOf(a) - ['official', 'unofficial', 'old'].indexOf(b)));
});

test('11th grade in July: preferences questionnaire is coming (unofficial)', () => {
  const r = whatNow(11, '2026-07-10');
  const p = r.now.find(x => x.id === 'prefs-open');
  assert.equal(p.confidence, 'unofficial');
});

test('10th grade: no task yet; look-ahead never crosses into the next school year', () => {
  const r = whatNow(10, '2026-06-15');
  assert.ok(r.now.some(x => x.id === 'g10-nothing'));
  assert.ok(r.soon.some(x => x.id === 'g10-summer'));
  const s = whatNow(12, '2026-07-15');
  assert.ok(s.soon.every(x => x.month !== 9));
});

test('grade from graduation year', () => {
  assert.equal(gradeFromGradYear(2027, '2026-12-20'), 12);
  assert.equal(gradeFromGradYear(2028, '2026-12-20'), 11);
  assert.equal(gradeFromGradYear(2027, '2026-08-01'), 11);
  assert.equal(gradeFromGradYear(2027, '2026-09-01'), 12);
});

test('unsupported grade throws', () => {
  assert.throws(() => whatNow(9, '2026-12-20'));
});
