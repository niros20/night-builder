// Research spike (run 5): read the key numbers from a DIGITAL Form 106 PDF in
// the browser. Nothing is uploaded: pdf.js runs locally and we only look at
// the text. Scanned PDFs / photos need OCR and are out of scope.
//
// Finding (run 5): pdf.js applies its own bidi heuristic per text item. A PDF
// with Hebrew stored in *visual* order comes out readable, and one stored in
// *logical* order comes out REVERSED (the opposite of pdfplumber, see
// spike-allocation). Digits survive both ways. So the parser relies on field
// codes and numbers, and looks for Hebrew words in both directions.
//
// Field codes (Bizportal "טופס 106", gov.il form): 158/172 salary,
// 042 income tax withheld, 086/045 employee pension deposit, 037/237 donations.
// Real layouts differ between payroll vendors; tested only on invented samples.

export const FIELDS = {
  salary: ['158', '172'],
  taxWithheld: ['042'],
  pension: ['086', '045'],
  donations: ['037', '237'],
};
const ALL_CODES = new Set(Object.values(FIELDS).flat());
const NUM = /\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/g;

// Group pdf.js text items into lines by their y coordinate.
export function itemsToLines(items, tol = 3) {
  const rows = [];
  for (const it of items) {
    if (!it.str || !it.str.trim()) continue;
    const y = it.transform[5], x = it.transform[4];
    let row = rows.find(r => Math.abs(r.y - y) <= tol);
    if (!row) { row = { y, parts: [] }; rows.push(row); }
    row.parts.push({ x, s: it.str });
  }
  rows.sort((a, b) => b.y - a.y);
  // right-to-left page: rightmost item first
  return rows.map(r => r.parts.sort((a, b) => b.x - a.x).map(p => p.s).join('  '));
}

const has = (line, word) => line.includes(word) || line.includes([...word].reverse().join(''));
const toNum = s => Number(s.replace(/,/g, ''));

export function parse106(lines) {
  const out = { year: null, salary: null, taxWithheld: null, pension: null, donations: null, months: null, warnings: [] };
  for (const line of lines) {
    const tokens = line.match(NUM) || [];
    if (out.year === null && tokens.includes('106')) {
      const y = tokens.find(t => /^20\d\d$/.test(t));
      if (y) out.year = Number(y);
    }
    if (has(line, 'חודשי') || has(line, 'חודשים')) {
      const ms = tokens.map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= 12);
      if (ms.length) out.months = new Set(ms).size;
    }
    const codes = tokens.filter(t => ALL_CODES.has(t));
    if (!codes.length) continue;
    const amounts = tokens.filter(t => !ALL_CODES.has(t) && (t.includes(',') || t.includes('.')));
    if (!amounts.length) continue;
    const amount = Math.max(...amounts.map(toNum));
    for (const [field, fc] of Object.entries(FIELDS)) {
      if (codes.some(c => fc.includes(c))) {
        if (out[field] !== null && out[field] !== amount) out.warnings.push(`נמצאו שני ערכים לשדה ${fc.join('/')}: ${out[field]} ו-${amount}. בדוק ידנית.`);
        else out[field] = amount;
        break;
      }
    }
  }
  if (out.salary === null) out.warnings.push('לא נמצאה משכורת (158/172). אם זה טופס סרוק או צילום, צריך להקליד ידנית.');
  if (out.taxWithheld === null) out.warnings.push('לא נמצא מס שנוכה (042).');
  return out;
}

// Several 106 forms (one per employer) for the same year: sum the amounts.
export function combine106(results) {
  const out = { year: null, salary: null, taxWithheld: null, donations: null, pension: null, warnings: [] };
  const years = new Set(results.map(r => r.year).filter(Boolean));
  if (years.size > 1) out.warnings.push(`הטפסים משנים שונות (${[...years].join(', ')}). צריך לחשב כל שנה בנפרד.`);
  out.year = years.size === 1 ? [...years][0] : null;
  for (const f of ['salary', 'taxWithheld', 'donations', 'pension']) {
    const vals = results.map(r => r[f]).filter(v => v !== null);
    out[f] = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) * 100) / 100 : null;
  }
  const seen = new Set();
  for (const r of results) {
    const key = `${r.year}|${r.salary}|${r.taxWithheld}`;
    if (r.salary !== null && seen.has(key)) out.warnings.push('שני טפסים עם אותם סכומים בדיוק. אולי העלית את אותו טופס פעמיים?');
    seen.add(key);
  }
  for (const r of results) for (const w of r.warnings) out.warnings.push(results.length > 1 && r.name ? `${r.name}: ${w}` : w);
  return out;
}
