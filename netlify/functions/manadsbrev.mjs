// Månadsbrevet går ut av sig självt den 1 varje månad (K-730; Niclas 2026-11-07: "Släpp den den 1 varje månad"): Netlify kör
// funktionen kl. 06.00 UTC, 07.00 svensk vintertid och 08.00 sommartid. Körningarna kl. 08 och 12 UTC och den 2 och 3 gör bara
// något om brevet inte har gått ut, så att ett fel hos GoatCounter eller Brevo inte kostar en månad. De två senare körningarna om
// dagen kom när GoatCounter svarade 404 kl. 06.01 UTC den 1 och 2 december 2026, och samma fråga gick igenom en halvtimme senare
// (K-847). Logiken står i netlify/lib/manadsbrev.mjs, och netlify/functions/manadsbrev-koll.mjs provkör samma kod utan att skicka.
// Ett fel mejlas till Niclas när dagens sista körning inte lyckas.
import { getStore } from '@netlify/blobs';
import { skickaManadsbrev } from '../lib/manadsbrev.mjs';

export const config = { schedule: '0 6,8,12 1-3 * *' };
// Dagens sista körning i schemat ovan: först då får Niclas besked om ett fel.
const SISTA_TIMMEN = 12;

export default async () => {
  const { BREVO_API_KEY, BREVO_LIST_ID, GC_LASNYCKEL, SITE_URL } = process.env;
  const lager = getStore({ name: 'utskick', consistency: 'strong' });
  try {
    const resultat = await skickaManadsbrev({ sajt: (SITE_URL ?? 'https://niclasfohlin.se').replace(/\/$/, ''), lager, brevoNyckel: BREVO_API_KEY, listId: BREVO_LIST_ID, gcNyckel: GC_LASNYCKEL, larma: new Date().getUTCHours() >= SISTA_TIMMEN });
    console.log(JSON.stringify({ funktion: 'manadsbrev', ...resultat }));
  } catch (fel) {
    console.log(JSON.stringify({ funktion: 'manadsbrev', steg: 'FEL', fel: String(fel?.stack ?? fel).replace(/\s+/g, ' ').slice(0, 600) }));
  }
};
