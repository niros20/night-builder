// Run 16 ("night 1" leftover + "night 3" of idea 11): what a follower does to
// check a draw, and the "winners" post the business publishes. Browser + Node.
// Uses only the published inputs: the entrants list, the fingerprint posted
// BEFORE the draw, the public seed, and the number of winners.
import { canonical, fingerprint, draw } from './giveaway.js';
import { ticketOwner } from './comments.js';

const clean = s => String(s || '').trim().replace(/^@+/, '').toLowerCase();

/**
 * p = { entrants: string[], publishedFingerprint, seed, winners: number, claimed: string[], me? }
 * -> { listOk, winnersOk, recomputed, fingerprint, problems[], meIn? }
 */
export async function verifyDraw(p) {
  const problems = [];
  const entrants = (p.entrants || []).map(clean).filter(Boolean);
  const fp = await fingerprint(entrants);
  const published = clean(p.publishedFingerprint);
  const listOk = !!published && fp === published;
  if (!published) problems.push('לא פורסמה טביעת אצבע לפני ההגרלה, אז אי אפשר לדעת שהרשימה לא השתנתה אחרי.');
  else if (!listOk) problems.push('טביעת האצבע של הרשימה לא תואמת למה שפורסם לפני ההגרלה: הרשימה שונה (נוסף, נמחק או שונה מישהו).');
  let recomputed = [];
  if (!String(p.seed || '').trim()) problems.push('חסר המספר הציבורי (seed).');
  else if (entrants.length) recomputed = (await draw(entrants, p.seed, Number(p.winners) || 1)).winners;
  const claimed = (p.claimed || []).map(clean).filter(Boolean);
  // The winners post shows the person (@dana_k), not the ticket (dana_k#2), so compare owners.
  const winnersOk = recomputed.length > 0 && claimed.length === recomputed.length && claimed.every((c, i) => ticketOwner(c) === ticketOwner(recomputed[i]));
  if (recomputed.length && !winnersOk) problems.push('הזוכים שפורסמו לא זהים לזוכים שיוצאים מהרשימה ומהמספר הציבורי (כולל הסדר).');
  const out = { listOk, winnersOk, recomputed, fingerprint: fp, entrants: new Set(canonical(entrants).split('\n').filter(Boolean)).size, problems };
  if (p.me) {
    const me = clean(p.me);
    out.meIn = canonical(entrants).split('\n').filter(t => ticketOwner(t) === me).length; // number of tickets
  }
  return out;
}

/** The post the business publishes after the draw (draft template). */
export function winnersPost({ title, winners, fingerprint, seed, seedSource, entrants, listUrl, verifyUrl }) {
  const owner = w => '@' + ticketOwner(w);
  return [
    `🎉 הזוכים ב${title || 'הגרלה'}:`,
    ...winners.map((w, i) => `${i + 1}. ${owner(w)}`),
    '',
    `איך בחרנו: לפני ההגרלה פרסמנו "טביעת אצבע" של רשימת ${entrants} המשתתפים:`,
    fingerprint,
    `הזוכים נקבעו מ${seedSource || 'מספר ציבורי'} (${seed}), שלא היה ידוע כשההשתתפות נסגרה.`,
    `רוצים לבדוק בעצמכם? הרשימה: ${listUrl || '[קישור לרשימה]'} · הבודק: ${verifyUrl || '[קישור לבודק]'}`,
    '',
    'המבצע אינו מיועד לקטינים. ההגרלה אינה ממומנת או מנוהלת על ידי Instagram או Meta.',
  ].join('\n');
}
