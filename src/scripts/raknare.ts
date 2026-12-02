// Det minsta som sidornas skript delar utan att läsa in standarden (K-644): appens skript står på varje sida i appens delar
// (src/scripts/appdelen.ts) och ska vara litet. src/scripts/insatser-lagring.ts lämnar dem vidare till planens sidor.

/** Dagens datum i läsarens egen tid, ÅÅÅÅ-MM-DD. */
export const idagLokalt = () => new Intl.DateTimeFormat('sv-SE', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

/** GoatCounter, när count.js har laddats; det laddas bara på sajtens egen adress (Base.astro) och kan vara stoppat. */
export const goatcounter = () => (window as { goatcounter?: { count?: (v: object) => void } }).goatcounter;

/**
 * Nyckeln där lärarens planer sparas i webbläsaren, och om några planer är sparade, en rot för lagringen
 * (src/scripts/insatser-lagring.ts) och appens skript, som bara frågar om planer finns (rotprovet inför Planera 1.0, nr 30, och
 * Codex B10: appens skript läste lagringen med ett eget mönster, som inte såg planer som var sparade med blanksteg i texten).
 */
export const PLANERNAS_NYCKEL = 'insatser';
export function harSparadePlaner(): boolean {
  try { const v = JSON.parse(localStorage.getItem(PLANERNAS_NYCKEL) ?? 'null'); return Array.isArray(v?.planer) && v.planer.length > 0; } catch { return false; }
}

/**
 * Knapparna under listan med planerna, i båda samlingarna och på appens sida (Niclas 2026-10-28). Namnen står här, så att appens
 * skript och beskedet i den gamla appen säger dem utan standarden (rotprovet inför Planera 1.0, nr 31: namnen stod som text där).
 */
export const LISTANS_KNAPPAR = Object.freeze({ laddaNer: 'Ladda ner planer', oppna: 'Öppna planer' });
