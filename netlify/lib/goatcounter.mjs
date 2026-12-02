// GoatCounter från en rot (K-730; Niclas 2026-11-07: "Se till att statistiken är robust, från en rot och hållbar över tid till
// månadsbrev"): allt på servern som läser statistiken går genom den här filen, månadsbrevet (netlify/lib/manadsbrev.mjs och
// scripts/manadsbrev.mjs) och topplistan i verktyget Strukturer (netlify/functions/strukturer-topp.mjs och
// scripts/strukturer/topplistan.mjs). Statistiksidan frågar GoatCounter direkt från webbläsaren med egen kö och läser samma tal:
// en post räknas efter besöken på postens egen sida (src/pages/statistik.astro), och samlingarna kommer ur src/lib/samlingar.ts.
//
// Två sätt att fråga. sidornasBesok frågar efter sidorna med namn, så att svaret tar lika lång tid hur många händelser sajten än får:
// oktober 2026 hade 1 247 sidor och händelser, och att läsa dem alla tog 13 anrop, men posternas sidor tog 3 anrop, en sekund, och
// gav exakt samma tal. allaHits läser allt, och behövs bara när händelserna också räknas. GoatCounter tar högst 4 anrop i sekunden
// och 500 i timmen (DRIFT.md under Besöksstatistik).
const BAS = 'https://niclasfohlin.goatcounter.com/api/v0';
const SIDA = 100; // GoatCounters största limit
const sov = (ms) => new Promise((r) => setTimeout(r, ms));
export const gcTid = (d) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');

// Svar som görs om (K-847). 429 är gränsen per sekund, och det anropet görs om efter en sekund. 404, serverns fel och ett svar som
// dröjer görs om en gång, efter tio sekunder: månadsbrevet fick 404 kl. 06.01 UTC den 1 och 2 december 2026, och samma fråga gick
// igenom en halvtimme senare. Niclas samma dag: "när man trycker 'ge mig statistik' så tar det ibland mer än 1-3 sekunder att dyka
// upp. Och ibland behöver man göra 2 gånger efter säg 10s när det inte funkade första gången." Ett svar får därför ta sex sekunder.
// senast är en tid då frågorna ska vara klara: ett nytt försök som inte hinner före den görs inte, så att Netlifys 30 sekunder räcker
// till beskedet. 401 och 403 är fel nyckel och görs aldrig om.
const SERVERNS = new Set([404, 500, 502, 503, 504]);

async function fraga(vag, parametrar, nyckel, { hamta = fetch, forsok = 3, vantan = 1100, vila = 10000, timeout = 6000, senast } = {}) {
  const u = new URL(`${BAS}${vag}`);
  for (const [k, v] of Object.entries(parametrar)) u.searchParams.set(k, String(v));
  // Ett nytt försök efter ett fel hos GoatCounter, en gång och bara när det hinner.
  const hinner = () => !senast || Date.now() + vila + timeout < senast;
  let igen = forsok > 1;
  for (let i = 1; ; i++) {
    let r;
    try {
      r = await hamta(u, { headers: { Authorization: `Bearer ${nyckel}` }, signal: AbortSignal.timeout(timeout) });
    } catch (fel) {
      if (igen && hinner()) { igen = false; await sov(vila); continue; }
      throw new Error(`GoatCounter svarade inte på ${vag}${i > 1 ? ` efter ${i} försök` : ''}: ${String(fel?.message ?? fel).slice(0, 120)}`);
    }
    if (r.status === 429 && i < forsok) { await sov(vantan); continue; }
    if (SERVERNS.has(r.status) && igen && hinner()) { igen = false; await sov(vila); continue; }
    if (!r.ok) {
      // Svaret följer med felet, så att beskedet till Niclas och loggen säger vad GoatCounter svarade.
      const text = String((await r.text?.().catch(() => '')) ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
      throw new Error(`GoatCounter svarade ${r.status} på ${vag}${i > 1 ? ` efter ${i} försök` : ''}${text ? `: ${text}` : ''}`);
    }
    return r.json();
  }
}

/** Alla sidor och händelser i perioden, 100 i taget med de hämtade som exclude_paths. API:t har inget filter (400 prövat 2026-11-01). */
export async function allaHits(nyckel, { start, slut, hamta, tidsgrans = 6000, paus = 300, timeout = 4000, varv = 20 } = {}) {
  const borjan = Date.now();
  const ut = [];
  const sedda = new Set();
  for (let i = 0; i < varv && Date.now() - borjan < tidsgrans; i++) {
    // GoatCounter tar högst fyra anrop i sekunden och svarar annars 429 (prövat 2026-11-01: sjätte sidan utan paus).
    if (i && paus) await sov(paus);
    const json = await fraga('/stats/hits', { start: gcTid(start), end: gcTid(slut), limit: SIDA, ...(sedda.size ? { exclude_paths: [...sedda].join(',') } : {}) }, nyckel, { hamta, forsok: 1, timeout });
    const nya = (json.hits ?? []).filter((h) => !sedda.has(h.path_id));
    for (const h of nya) { sedda.add(h.path_id); ut.push(h); }
    if (!json.more || !nya.length) break;
  }
  return ut;
}

/** Besöken per sida, utan händelserna. En sida med snedstreck sist är samma sida. */
export function besokPerSida(hits) {
  const ut = new Map();
  for (const h of hits) {
    if (h.event || !h.path) continue;
    const sida = h.path.replace(/\/$/, '') || '/';
    ut.set(sida, (ut.get(sida) ?? 0) + (h.count ?? 0));
  }
  return ut;
}

/**
 * Besöken på de här sidorna i perioden. Sidorna går i frågan med sina namn (path_by_name), högst 100 i varje, och med och utan
 * snedstreck sist. Säger GoatCounter att mer finns än frågan gav är något fel, och då stannar det hellre än att talen blir för låga.
 */
export async function sidornasBesok(nyckel, sidor, { start, slut, hamta, paus = 300, vantan, vila, senast } = {}) {
  // Namnen skiljs åt med kommatecken i frågan. Sajtens adresser har inga, och en sådan adress skulle ge fel tal utan att det syns.
  if (sidor.some((s) => s.includes(','))) throw new Error('En adress med kommatecken går inte att fråga efter med namn');
  const namn = [...new Set(sidor)].flatMap((s) => [s, `${s}/`]);
  const hits = [];
  for (let i = 0; i < namn.length; i += SIDA) {
    if (i && paus) await sov(paus);
    const json = await fraga('/stats/hits', { start: gcTid(start), end: gcTid(slut), limit: SIDA, path_by_name: 'true', include_paths: namn.slice(i, i + SIDA).join(',') }, nyckel, { hamta, vantan, vila, senast });
    if (json.more) throw new Error('GoatCounter säger att svaret inte är helt');
    hits.push(...(json.hits ?? []));
  }
  return besokPerSida(hits);
}

/** Alla besök i perioden, utan händelserna, med ett enda anrop. */
export async function periodensBesok(nyckel, { start, slut, hamta, vantan, vila, senast } = {}) {
  const json = await fraga('/stats/total', { start: gcTid(start), end: gcTid(slut) }, nyckel, { hamta, vantan, vila, senast });
  return (json.total ?? 0) - (json.total_events ?? 0);
}
