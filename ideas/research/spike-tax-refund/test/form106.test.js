import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { itemsToLines, parse106, combine106 } from '../form106.js';

let pdfjs = null;
try { pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs'); } catch { /* optional dev dependency */ }

async function readPdf(name) {
  const data = new Uint8Array(fs.readFileSync(new URL(`../samples106/${name}`, import.meta.url)));
  const doc = await pdfjs.getDocument({ data, verbosity: 0 }).promise;
  const tc = await (await doc.getPage(1)).getTextContent();
  return parse106(itemsToLines(tc.items));
}

test('parse106 on plain lines (both Hebrew directions)', () => {
  const r = parse106(['טופס 106 לשנת המס 2025', 'סה"כ משכורת (158/172): 18,450.00', '1,236.50 :)042( הכונש הסנכה סמ', 'מספר עובד: 0042']);
  assert.equal(r.year, 2025); assert.equal(r.salary, 18450); assert.equal(r.taxWithheld, 1236.5);
});

test('employee number 0042 is not mistaken for field 042', () => {
  const r = parse106(['מספר עובד: 0042 12.00']);
  assert.equal(r.taxWithheld, null);
});

test('missing salary gives a warning (e.g. scanned form)', () => {
  assert.ok(parse106(['טופס 106']).warnings.some(w => w.includes('158')));
});

for (const name of ['a_logical.pdf', 'a_visual.pdf']) {
  test(`sample ${name}: reads year, salary, tax, pension, donations, months`, { skip: !pdfjs && 'npm install pdfjs-dist@4 to run' }, async () => {
    const r = await readPdf(name);
    assert.deepEqual({ y: r.year, s: r.salary, t: r.taxWithheld, p: r.pension, d: r.donations, m: r.months },
      { y: 2025, s: 18450, t: 1236.5, p: 0, d: 250, m: 6 });
  });
}

test('sample b_columns.pdf: columns layout', { skip: !pdfjs && 'npm install pdfjs-dist@4 to run' }, async () => {
  const r = await readPdf('b_columns.pdf');
  assert.deepEqual({ y: r.year, s: r.salary, t: r.taxWithheld, p: r.pension, d: r.donations },
    { y: 2024, s: 42310.75, t: 3905, p: 2538.65, d: 0 });
});

test('combine106 sums two employers and warns on mixed years', () => {
  const a = { year: 2025, salary: 18450, taxWithheld: 1236.5, donations: 250, warnings: [] };
  const b = { year: 2025, salary: 10000.25, taxWithheld: 0, donations: null, warnings: [] };
  const r = combine106([a, b]);
  assert.deepEqual([r.year, r.salary, r.taxWithheld, r.donations], [2025, 28450.25, 1236.5, 250]);
  assert.equal(r.warnings.length, 0);
  const m = combine106([a, { ...b, year: 2024 }]);
  assert.equal(m.year, null); assert.ok(m.warnings[0].includes('שנים שונות'));
});

test('combine106 warns when the same form is loaded twice', () => {
  const a = { year: 2025, salary: 18450, taxWithheld: 1236.5, donations: null, warnings: [] };
  assert.ok(combine106([a, { ...a }]).warnings.some(w => w.includes('פעמיים')));
});
