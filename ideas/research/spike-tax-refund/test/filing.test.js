import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filingRoute, teenPoint, docsFor135 } from '../filing.js';
import { buildResult } from '../kit.js';

const TODAY = '2026-12-21';
const run = (birthDate, refund, extra) => buildResult({ today: TODAY, profile: { gender: 'm', birthDate }, refund, extra });

test('teen point: sure only at 16-17 all year, "maybe" in the years of turning 16 or 18', () => {
  assert.equal(teenPoint('2008-06-15', 2025), 'yes');   // turns 17
  assert.equal(teenPoint('2009-06-15', 2025), 'maybe'); // turns 16
  assert.equal(teenPoint('2007-06-15', 2025), 'maybe'); // turns 18
  assert.equal(teenPoint('2009-01-01', 2025), 'yes');   // 16 from the first day
  assert.equal(teenPoint('2007-01-01', 2025), 'no');    // 18 from the first day
  assert.equal(teenPoint('2006-06-15', 2025), 'no');
  assert.equal(teenPoint('2010-06-15', 2025), 'no');
});

test('salary only: form 135, no duty', () => {
  assert.deepEqual(filingRoute({ year: 2025, taxableIncome: 30000, birthDate: '2008-06-15' }), { form: '135', duty: 'no', reasons: [], notes: [] });
});

test('business or a company: 1301 and probably mandatory; abroad and crypto: 1301, duty unclear', () => {
  assert.equal(filingRoute({ year: 2025, taxableIncome: 0, extra: ['business'] }).duty, 'must');
  assert.equal(filingRoute({ year: 2025, taxableIncome: 0, extra: ['control'] }).duty, 'must');
  for (const k of ['abroad', 'crypto', 'other']) {
    const r = filingRoute({ year: 2025, taxableIncome: 0, extra: [k] });
    assert.deepEqual([r.form, r.duty], ['1301', 'check'], k);
  }
  assert.equal(filingRoute({ year: 2025, extra: ['business', 'abroad'] }).duty, 'must');
  assert.equal(filingRoute({ year: 2025, extra: ['abroad', 'business'] }).duty, 'must');
  assert.throws(() => filingRoute({ year: 2025, extra: ['typo'] }));
});

test('minor rule starts exactly at 91,450 and uses the age at the start of the year', () => {
  const at = (birthDate, taxableIncome) => filingRoute({ year: 2025, birthDate, taxableIncome }).duty;
  assert.equal(at('2008-06-15', 91449), 'no');
  assert.equal(at('2008-06-15', 91450), 'must');
  assert.equal(at('2009-06-15', 95000), 'no');    // 15 at the start
  assert.equal(at('2006-06-15', 95000), 'check'); // 18 at the start: "16-18" is unclear
  assert.equal(at('2005-06-15', 95000), 'no');
});

test('other years carry a note that the ceilings are from 2025', () => {
  assert.equal(filingRoute({ year: 2024, extra: ['abroad'] }).notes.length, 1);
  assert.equal(filingRoute({ year: 2025, extra: ['abroad'] }).notes.length, 0);
});

test('regression: age is taken in the tax year, not today', () => {
  const pay = { taxableIncome: 80000, taxWithheld: 3000 };
  // 17 today, turned 16 in 2025: point not counted, only mentioned
  const now17 = run('2009-06-15', { year: 2025, ...pay });
  // turned 17 during 2025, 18 today: point counted
  const now18 = run('2008-06-15', { year: 2025, ...pay });
  assert.ok(now18.total > now17.total);
  assert.ok(now17.know.some(k => k.includes('לא ספרנו אותה')));
  assert.ok(!now18.know.some(k => k.includes('לא ספרנו אותה')));
  // turned 19 in 2025: neither counted nor mentioned
  const older = run('2006-06-15', { year: 2025, ...pay });
  assert.equal(older.total, now17.total);
  assert.ok(!older.know.some(k => k.includes('לא ספרנו אותה')));
});

test('extra income: refund is not counted as money and 135 is not offered', () => {
  const r = run('2008-06-15', { year: 2025, taxableIncome: 24000, taxWithheld: 900 }, ['business']);
  assert.equal(r.total, 0);
  assert.equal(r.docs.length, 0);
  assert.ok(r.headline.includes('דוח שנתי'));
  assert.ok(r.todo.some(t => t.includes('1301')));
  assert.ok(!r.todo.some(t => t.includes('טופס 135')));
  assert.ok(!r.links.some(l => l.url.includes('itc135')));
  assert.ok(r.know.some(k => k.includes('לא נכללה')));
});

test('salary only with a refund: 135 plus a documents checklist', () => {
  const r = run('2008-06-15', { year: 2025, taxableIncome: 24000, taxWithheld: 900 });
  assert.equal(r.total, 900);
  assert.equal(r.docs.length, 2);
  assert.ok(r.links.some(l => l.url.includes('itc135')));
  assert.equal(docsFor135({ soldier: {}, degree: {}, donations: 500 }).length, 5);
});

test('extra income without a 106 is still explained', () => {
  const r = buildResult({ today: TODAY, profile: { gender: 'm', birthDate: '2008-06-15' }, extra: ['business'] });
  assert.ok(r.know.some(k => k.includes('עסק זעיר')));
  assert.ok(r.todo.some(x => x.includes('1301')));
  assert.ok(r.headline.includes('עוד אין'));
});

test('run 21: docsFor135 lists the reserve certificate from 30 days', async () => {
  const { docsFor135 } = await import('../filing.js');
  assert.ok(docsFor135({ reserveDays: 30 }).some(d => d.includes('מילואים')));
  assert.ok(!docsFor135({ reserveDays: 29 }).some(d => d.includes('מילואים')));
});
