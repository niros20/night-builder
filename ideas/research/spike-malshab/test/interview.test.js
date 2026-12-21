import { test } from 'node:test';
import assert from 'node:assert/strict';
import { QUESTIONS, TOPICS, TIPS, pickSession, shapeNotes } from '../interview.js';
import { SOURCES } from '../steps.js';

test('every question has a known topic, a follow-up and a unique id; every tip has a source', () => {
  assert.equal(new Set(QUESTIONS.map(q => q.id)).size, QUESTIONS.length);
  for (const q of QUESTIONS) { assert.ok(TOPICS[q.topic]); assert.ok(q.follow); }
  for (const t of TIPS) assert.ok(t.source === 'ours' || SOURCES[t.source], t.text);
});

test('a session has distinct questions from distinct topics', () => {
  for (let i = 0; i < 50; i++) {
    const s = pickSession(4);
    assert.equal(new Set(s.map(q => q.id)).size, 4);
    assert.equal(new Set(s.map(q => q.topic)).size, 4);
  }
  assert.equal(pickSession(99).length, QUESTIONS.length);
  assert.equal(pickSession(0).length, 1);
});

test('shape notes: empty, short, no example, long, fine', () => {
  const w = n => Array(n).fill('מילה').join(' ');
  assert.match(shapeNotes('  ').notes[0], /עוד לא/);
  assert.match(shapeNotes(w(5)).notes[0], /קצר/);
  assert.match(shapeNotes(w(30)).notes[0], /דוגמה/);
  assert.match(shapeNotes(w(200)).notes[0], /ארוך/);
  assert.match(shapeNotes(w(30) + ' למשל בצופים').notes[0], /סביר/);
});
