import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STEPS, SOURCES, CONFLICTS, CHANGES, KABA_BANDS, kabaBand, isStale } from '../steps.js';

test('every step cites at least one known source', () => {
  for (const st of STEPS) {
    assert.ok(st.sources.length > 0, st.id);
    for (const k of st.sources) assert.ok(SOURCES[k], `${st.id}: unknown source ${k}`);
  }
});

test('every step that relies only on a stale source says so in its text', () => {
  for (const st of STEPS) {
    const fresh = st.sources.filter(k => !isStale(k));
    const onlyStaleForTiming = fresh.every(k => k === 'mitgaisim');
    if (onlyStaleForTiming && st.sources.some(isStale)) {
      assert.match(st.when + st.what.join(' '), /לבדוק|לא מצאתי|ישן/, st.id);
    }
  }
});

test('step ids are unique and order starts with tzav prep', () => {
  const ids = STEPS.map(s => s.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(ids[0], 'before-tzav');
  assert.ok(ids.indexOf('tzav') < ids.indexOf('maha'));
  assert.ok(ids.indexOf('maha') < ids.indexOf('preferences'));
});

test('all source urls are https', () => {
  for (const [k, s] of Object.entries(SOURCES)) assert.match(s.url, /^https:\/\//, k);
});

test('conflicts reference known sources and two different ones', () => {
  for (const c of CONFLICTS) {
    assert.ok(SOURCES[c.a[0]] && SOURCES[c.b[0]], c.topic);
    assert.notEqual(c.a[0], c.b[0], c.topic);
  }
});

test('kaba bands cover 41..56 with no gaps or overlaps', () => {
  for (let v = 41; v <= 56; v++) {
    assert.equal(KABA_BANDS.filter(b => v >= b.min && v <= b.max).length, 1, String(v));
  }
});

test('kabaBand edges and invalid input', () => {
  assert.equal(kabaBand(41).label, 'מתחת לסף');
  assert.equal(kabaBand(44).label, 'שירות רגיל');
  assert.equal(kabaBand(51).label, 'תפקידי פיקוד');
  assert.match(kabaBand(56).label, /עילית/);
  assert.equal(kabaBand(40), null);
  assert.equal(kabaBand(57), null);
  assert.equal(kabaBand(47.5), null);
  assert.equal(kabaBand(NaN), null);
});

test('isStale flags 2017 article, not undated official docs', () => {
  assert.equal(isStale('mako2017'), true);
  assert.equal(isStale('zavre'), false);
  assert.equal(isStale('nope'), true);
});

test('no claim of confidential test content anywhere', () => {
  const all = JSON.stringify(STEPS);
  assert.doesNotMatch(all, /שאלות אמיתיות|שאלות מהמבחן/);
});

test('process changes cite known sources and are not stale', () => {
  assert.ok(CHANGES.length > 0);
  for (const c of CHANGES) for (const k of c.sources) {
    assert.ok(SOURCES[k], k);
    assert.equal(isStale(k), false, k);
  }
});

test('mechina step comes before placement and keeps its warning', () => {
  const ids = STEPS.map(s => s.id);
  assert.ok(ids.indexOf('mechina') > ids.indexOf('selections'));
  assert.ok(ids.indexOf('mechina') < ids.indexOf('placement'));
  const m = STEPS.find(s => s.id === 'mechina');
  assert.ok(m.warning && m.warning.includes('צו'));
  assert.match(m.when, /ספטמבר|מרץ/);
});
