// "הגרלה כשרה", לילה 2 (הוכן מראש בריצה 14): ייבוא תגובות מהדבקה חופשית.
// בעל העסק מסמן את התגובות בפוסט, מעתיק ומדביק. ההדבקה מלאה רעש:
// שעות ("3h", "לפני 2 ש'"), "Reply"/"השב", "Like", מספרי לייקים, "See translation",
// אימוג'ים, ותגובות של בעל העסק עצמו.
// הפרסר מזהה שורת שם משתמש (אותיות לטיניות, ספרות, נקודה וקו תחתון, עד 30 תווים),
// ואת התגובה שאחריה עד שם המשתמש הבא.
// ⚠️ נבדק רק על דוגמאות שהמצאתי לפי איך שהעתקה נראית בדרך כלל, לא על העתקה אמיתית.
// כשאין שום סימן למבנה של תגובות (אין שעות ואין "השב"), חוזרים לרשימה פשוטה.

import { parseEntrants } from './giveaway.js';

const HANDLE = /^([a-z0-9._]{1,30})$/i; // commenter names are shown without @
const TAG = /@([a-z0-9._]{1,30})/gi;
const TIME = /^(\d+\s*(s|m|h|d|w|y|sec|min|hr|hrs|wk|wks|ש'|שע'|ד'|ימים|יום|שבועות|שבוע|שנים)\.?|לפני\s+\d+.*|\d{1,2}[./]\d{1,2}([./]\d{2,4})?)$/i;
const NOISE = /^(reply|replies|השב|הגב|תגובה|like|liked|לייק|אהבתי|see translation|הצגת תרגום|ראה תרגום|view replies.*|הצג תגובות.*|הצגת \d+ תגובות.*|hide replies|הסתר תגובות|verified|מאומת|edited|נערך|pinned|מוצמד|author|יוצר|follow|עקוב|\d+\s*(likes?|לייקים|לייק)|·|•)$/i;

export function isNoise(line) {
  const l = line.trim();
  return !l || TIME.test(l) || NOISE.test(l) || /^[\p{Extended_Pictographic}\s\u200d\ufe0f]+$/u.test(l);
}

/**
 * text: pasted comments. opts = { ownHandle?, rule: 'per-person' | 'per-tag', minTags? }
 * per-person: every commenter gets one ticket, however many comments.
 * per-tag: every DIFFERENT friend tagged by a commenter = one ticket (tagging
 *   yourself or the business does not count; the same friend twice counts once).
 * minTags: a commenter needs at least this many different tags to enter.
 * Returns { mode: 'comments'|'list', people: [{handle, comments, tags:[]}], tickets: [handle...],
 *           excluded: [{handle, why}], warnings: [] }
 */
export function parseComments(text, opts = {}) {
  const rule = opts.rule || 'per-person';
  const own = (opts.ownHandle || '').replace(/^@/, '').toLowerCase();
  const minTags = Number(opts.minTags) || 0;
  const lines = String(text || '').split(/\r?\n/).map(l => l.trim());
  const structured = lines.some(l => TIME.test(l) || /^(reply|השב)$/i.test(l));
  const warnings = [];

  if (!structured) {
    const list = parseEntrants(text).filter(h => h.toLowerCase() !== own);
    if (rule === 'per-tag' || minTags > 0) warnings.push('ההדבקה נראית כמו רשימת שמות, בלי תגובות. אי אפשר לספור תיוגים; כל שם = כרטיס אחד.');
    return { mode: 'list', people: list.map(h => ({ handle: h, comments: 0, tags: [] })), tickets: list, excluded: [], warnings };
  }

  // A line is a commenter if it looks like a handle (no @) and is followed by a
  // time stamp. Only if the paste has no time stamps at all: a handle line that
  // starts a block (first line, or right after "Reply"/noise).
  const hasTimes = lines.some(l => TIME.test(l));
  const people = new Map();
  let current = null;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (isNoise(l)) { continue; }
    const m = l.match(HANDLE);
    const next = lines.slice(i + 1).find(x => x !== '');
    const prev = [...lines.slice(0, i)].reverse().find(x => x !== '');
    const startsBlock = !prev || isNoise(prev);
    if (m && (hasTimes ? !!(next && TIME.test(next)) : startsBlock)) {
      const h = m[1];
      const key = h.toLowerCase();
      if (!people.has(key)) people.set(key, { handle: h, comments: 0, tags: new Set(), text: [] });
      current = people.get(key);
      current.comments++;
      continue;
    }
    if (!current) continue; // text before the first commenter (e.g. the post caption)
    current.text.push(l);
    for (const t of l.matchAll(TAG)) current.tags.add(t[1].toLowerCase());
  }

  const excluded = [];
  const out = [];
  for (const [key, p] of people) {
    p.tags.delete(key);
    if (own) p.tags.delete(own);
    if (own && key === own) { excluded.push({ handle: p.handle, why: 'זה החשבון של העסק' }); continue; }
    if (p.tags.size < minTags) { excluded.push({ handle: p.handle, why: `תייג/ה ${p.tags.size} חברים, צריך לפחות ${minTags}` }); continue; }
    out.push({ handle: p.handle, comments: p.comments, tags: [...p.tags] });
  }
  const tickets = [];
  for (const p of out) {
    const n = rule === 'per-tag' ? Math.max(1, p.tags.length) : 1;
    // draw() keeps only unique lines, so extra tickets get a number: "dana_k#2".
    for (let i = 1; i <= n; i++) tickets.push(i === 1 ? p.handle : `${p.handle}#${i}`);
  }
  if (out.some(p => p.comments > 1) && rule === 'per-person') warnings.push('יש מי שהגיב כמה פעמים. בכלל "מגיב אחד = כרטיס אחד" כל אחד נספר פעם אחת.');
  if (rule === 'per-tag') warnings.push('כרטיס לכל חבר מתויג: לכתוב את זה בתקנון מראש. לא ברור אם "תייגו חברים" נחשב תשלום (אין הנחיה רשמית).');
  if (rule === 'per-tag') warnings.push('אם מגרילים כמה פרסים, אותו אדם יכול לזכות פעמיים (בשני כרטיסים). לכתוב בתקנון מה קורה אז; בדרך כלל מגרילים שוב.');
  if (!own) warnings.push('לא הוזן שם המשתמש של העסק. אם העסק הגיב בפוסט, הוא ייספר כמשתתף.');
  return { mode: 'comments', people: out, tickets, excluded, warnings };
}

/** "dana_k#2" -> "dana_k". */
export function ticketOwner(ticket) { return String(ticket).replace(/#\d+$/, ''); }
