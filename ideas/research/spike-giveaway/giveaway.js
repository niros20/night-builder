// Giveaway check for Israeli small businesses (research spike, run 7).
// Pure functions, run in the browser and in Node 22 (Web Crypto).
// Information only, not legal advice. Conditions come from secondary sources
// (see ../broad/17-giveaway-permit-2027.md); the permit text itself was not read.

export const EXEMPT = {
  maxTurnover: 10_000_000,   // annual turnover, NIS
  maxTotalPrizes: 10_000,    // all prizes in the campaign, NIS
  maxPerYear: 2,             // giveaways in the same fiscal year, including this one
  effectiveFrom: '2027-01-01',
};
export const REGULAR = { maxPrize: 200_000, maxTotal: 2_000_000 };
export const BANNED_PRIZES = ['cash', 'alcohol', 'tobacco', 'medicine'];

const BANNED_LABEL = { cash: 'כסף מזומן', alcohol: 'אלכוהול', tobacco: 'טבק', medicine: 'תרופות או טיפולים רפואיים' };

/**
 * a = {
 *   drawDate: 'YYYY-MM-DD', turnover, isChain, prizes: [{name, value, kind?}],
 *   countThisYear (including this one), entry: 'free'|'purchase'|'purchase-raised'|'fee',
 *   minorsExcluded, adSaysNoMinors, targetsMinors,
 * }
 * Returns { track: 'exempt'|'regular'|'not-allowed'|'before-permit', reasons: [], warnings: [] }
 */
export function checkEligibility(a) {
  const reasons = [];   // why not exempt
  const warnings = [];  // things to fix or verify even if exempt
  const prizes = a.prizes || [];
  const total = prizes.reduce((s, p) => s + (Number(p.value) || 0), 0);
  const maxPrize = prizes.reduce((m, p) => Math.max(m, Number(p.value) || 0), 0);

  if (a.drawDate && a.drawDate < EXEMPT.effectiveFrom) {
    return {
      track: 'before-permit', total, reasons: ['ההגרלה לפני 1.1.2027: חל עדיין ההיתר של 2010, שדורש מפקח (עו"ד או רו"ח), תקנון ודיווח, גם להגרלה קטנה ברשתות.'],
      warnings,
    };
  }

  // Hard stops (any track)
  const hard = [];
  if (a.targetsMinors) hard.push('הגרלה שמכוונת לקטינים אסורה בכל מסלול.');
  if (a.entry === 'fee') hard.push('דמי השתתפות נפרדים: לא במסלול הפטור. צריך ייעוץ של עו"ד לפני שממשיכים.');
  if (maxPrize > REGULAR.maxPrize) hard.push(`פרס בודד מעל ${fmt(REGULAR.maxPrize)} ₪ חורג גם מהמסלול הרגיל.`);
  if (total > REGULAR.maxTotal) hard.push(`סך הפרסים מעל ${fmt(REGULAR.maxTotal)} ₪ חורג גם מהמסלול הרגיל.`);
  if (hard.length) return { track: 'not-allowed', total, reasons: hard, warnings };

  // Exempt-track conditions
  if (!(Number(a.turnover) <= EXEMPT.maxTurnover)) reasons.push(`מחזור שנתי מעל ${fmt(EXEMPT.maxTurnover)} ₪ (או לא ידוע).`);
  if (a.isChain) reasons.push('העסק הוא חלק מרשת חנויות.');
  if (total > EXEMPT.maxTotalPrizes) reasons.push(`שווי כל הפרסים ${fmt(total)} ₪, מעל ${fmt(EXEMPT.maxTotalPrizes)} ₪.`);
  if (!(Number(a.countThisYear) <= EXEMPT.maxPerYear)) reasons.push(`זו הגרלה מספר ${a.countThisYear} השנה. מותר עד ${EXEMPT.maxPerYear} בשנת כספים.`);
  if (a.entry === 'purchase-raised') reasons.push('ההשתתפות מותנית ברכישה במחיר שהועלה.');
  if (!a.minorsExcluded) reasons.push('קטינים יכולים להשתתף או לזכות.');

  if (!a.adSaysNoMinors) warnings.push('להוסיף לכל פוסט ומודעה: "המבצע אינו מיועד לקטינים (מתחת לגיל 18)".');
  const banned = prizes.filter(p => BANNED_PRIZES.includes(p.kind));
  if (banned.length) {
    const names = [...new Set(banned.map(p => BANNED_LABEL[p.kind]))].join(', ');
    if (reasons.length) reasons.push(`פרס אסור במסלול הרגיל: ${names}.`);
    else warnings.push(`פרס מסוג ${names}: אסור במסלול הרגיל. לא ברור אם האיסור חל גם במסלול הפטור (אין הנחיה רשמית). עדיף להחליף את הפרס.`);
  }
  if (a.entry === 'free') warnings.push('לא ברור אם "לייק / תייגו חבר" נחשב תשלום. אין פסיקה או הנחיה רשמית.');

  return { track: reasons.length ? 'regular' : 'exempt', total, reasons, warnings };
}

/** Parse pasted entrants: one per line, or comma/space separated @handles. */
export function parseEntrants(text, { onePerPerson = true } = {}) {
  const raw = String(text || '')
    .split(/[\n,;]+/)
    .map(s => s.trim())
    .filter(Boolean)
    .map(s => s.replace(/^@+/, '').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  if (!onePerPerson) return raw;
  const seen = new Set();
  const out = [];
  for (const r of raw) {
    const k = r.toLowerCase();
    if (!seen.has(k)) { seen.add(k); out.push(r); }
  }
  return out;
}

/** Canonical form: lowercased, sorted, unique, joined by \n. Order of pasting does not matter. */
export function canonical(entrants) {
  return [...new Set(entrants.map(e => e.toLowerCase()))].sort().join('\n');
}

export async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/** Fingerprint published BEFORE the draw. */
export async function fingerprint(entrants) {
  return sha256Hex(canonical(entrants));
}

/**
 * Deterministic draw. seed = public text nobody knew when the list closed
 * (e.g. the numbers of a named national lottery draw). Same list + same seed
 * = same winners, for anyone who reruns it.
 * Unbiased: rejection sampling on 32-bit chunks of SHA-256 outputs.
 */
export async function draw(entrants, seed, winners = 1) {
  const pool = canonical(entrants).split('\n').filter(Boolean);
  if (!pool.length) throw new Error('אין משתתפים');
  if (!String(seed || '').trim()) throw new Error('חסר מספר אקראי ציבורי (seed)');
  const n = Math.min(winners, pool.length);
  const fp = await sha256Hex(pool.join('\n'));
  const picked = [];
  let counter = 0;
  for (let i = 0; i < n; i++) {
    const m = pool.length;
    const limit = Math.floor(0x100000000 / m) * m; // reject values >= limit
    let idx = -1;
    while (idx < 0) {
      const h = await sha256Hex(`${fp}|${String(seed).trim()}|${counter++}`);
      for (let j = 0; j + 8 <= h.length && idx < 0; j += 8) {
        const v = parseInt(h.slice(j, j + 8), 16);
        if (v < limit) idx = v % m;
      }
    }
    picked.push(pool.splice(idx, 1)[0]);
  }
  return { fingerprint: fp, seed: String(seed).trim(), winners: picked, entrants: pool.length + picked.length };
}

/** Draft rules text (Hebrew). A template, not legal advice. */
export function draftRules(d) {
  const prizes = (d.prizes || []).map((p, i) => `${i + 1}. ${p.name} (שווי משוער ${fmt(p.value)} ₪)`).join('\n');
  const total = (d.prizes || []).reduce((s, p) => s + (Number(p.value) || 0), 0);
  return [
    `טיוטת תקנון הגרלה: ${d.title || 'הגרלה'}`,
    `(טיוטה שנוצרה אוטומטית. זה לא ייעוץ משפטי. מומלץ שעו"ד יעבור עליה.)`,
    '',
    `1. עורך ההגרלה: ${d.business || '[שם העסק]'}${d.businessId ? `, ח.פ./ע.מ. ${d.businessId}` : ''}.`,
    `2. תקופת ההשתתפות: מ-${heDate(d.start)} ועד ${heDate(d.end)} בשעה ${d.endTime || '23:59'}.`,
    `3. מי יכול להשתתף: בגירים (מגיל 18) בלבד. המבצע אינו מיועד לקטינים, וקטין לא יזכה בפרס.`,
    `4. איך משתתפים: ${d.howToEnter || '[למשל: תגובה בפוסט]'}. ${d.purchase ? 'ההשתתפות מותנית ברכישה, במחיר הרגיל של המוצר, שלא הועלה בשל המבצע.' : 'ההשתתפות אינה מותנית ברכישה ואינה כרוכה בתשלום.'}`,
    `5. כל משתתף נספר פעם אחת, גם אם השתתף יותר מפעם אחת.`,
    `6. הפרסים (סך הכול ${fmt(total)} ₪):`,
    prizes || '[רשימת פרסים]',
    `7. מועד ההגרלה ואופן ביצועה: ב-${heDate(d.drawDate)}. לפני ההגרלה תפורסם "טביעת אצבע" (SHA-256) של רשימת המשתתפים. הזוכים ייבחרו באופן אקראי ממספר ציבורי שלא היה ידוע כשנסגרה ההשתתפות: ${d.seedSource || '[מקור המספר האקראי]'}. כל אחד יכול להריץ את ההגרלה מחדש ולקבל אותה תוצאה.`,
    `8. הודעה לזוכים: בהודעה פרטית תוך ${d.notifyDays || 3} ימים. זוכה שלא ישיב תוך ${d.claimDays || 7} ימים יוחלף בזוכה הבא ברשימה.`,
    `9. הזכייה אינה מותנית בפרסום שם הזוכה. פרס אינו ניתן להמרה בכסף.`,
    `10. ${d.platformNote || 'ההגרלה אינה ממומנת, מאושרת או מנוהלת על ידי Instagram או Meta.'}`,
    '',
    `הערה פנימית (למחוק לפני פרסום): לפי מקורות משניים, עסק במסלול הפטור של ההיתר הכללי (מ-1.1.2027) פטור ממפקח ומדיווח. יש לבדוק מול נוסח ההיתר המלא באתר משרד האוצר.`,
  ].join('\n');
}

/** Required lines for every post (from the permit as described by secondary sources). */
export function postLines(d) {
  return [
    `ההגרלה בתוקף עד ${heDate(d.end)}.`,
    `המבצע אינו מיועד לקטינים (מתחת לגיל 18).`,
    `התקנון: ${d.rulesUrl || '[קישור לתקנון]'}`,
  ];
}

/** Record file kept by the business after the draw. */
export function recordText(rec) {
  return [
    `תיעוד הגרלה`,
    `עסק: ${rec.business || ''}`,
    `נוצר: ${rec.createdAt || new Date().toISOString()}`,
    `מספר משתתפים (אחרי הסרת כפולים): ${rec.entrants}`,
    `טביעת אצבע של הרשימה (SHA-256): ${rec.fingerprint}`,
    `מספר אקראי ציבורי: ${rec.seed}`,
    `זוכים לפי הסדר: ${rec.winners.join(', ')}`,
    `שיטה: SHA-256(טביעת אצבע|מספר|מונה), דגימה בלי הטיה (rejection sampling). קוד פתוח, ניתן להרצה חוזרת.`,
  ].join('\n');
}

function fmt(n) { return Number(n || 0).toLocaleString('en-US'); }
function heDate(iso) {
  if (!iso) return '[תאריך]';
  const [y, m, d] = String(iso).split('-');
  return `${Number(d)}.${Number(m)}.${y}`;
}
