// Symbolerna för strukturernas slag, Par, Grupp, Klass och Kamratlärande (K-650, K-835): en rot för kortet, filtret och
// strukturens sida. De är ritade i bildernas stil, med runda huvuden och tunn mörk linje, men så enkla att de syns i 16
// punkter och i svartvitt: två huvuden för Par, fyra runt ett bord för Grupp, sju i två rader för Klass och två huvuden
// med en pratbubbla med en bock för Kamratlärande. Färgen är slagets och bär aldrig slaget ensam, eftersom korten ofta
// skrivs ut i svartvitt.
//
//   import { SLAGEN, symbol } from './symboler.mjs'
//   symbol('par')            svg med viewBox 0 0 48 48, i slagets färg
//   symbol('par', { farg })   med en annan färg, som vitt på en mörk yta
//   symbol('par', { klass })  med en annan klass än st-symbol, eller ingen med klass: ''

// Slagen, namnen och färgerna står i standarden, en rot för kortet, filtret och sidan.
import { STRUKTURENS_SLAG } from '../../src/lib/standard/strukturer.js';
export const SLAGEN = STRUKTURENS_SLAG;

const LINJE = '#2b2b30';
const huvud = (x, y, r, fyll) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fyll}" stroke="${LINJE}" stroke-width="2.2"/>`;
const axlar = (x, y, b, fyll) => `<path d="M${x - b} ${y + b * 0.95}C${x - b} ${y + b * 0.1} ${x - b * 0.55} ${y - b * 0.15} ${x} ${y - b * 0.15}C${x + b * 0.55} ${y - b * 0.15} ${x + b} ${y + b * 0.1} ${x + b} ${y + b * 0.95}" fill="${fyll}" stroke="${LINJE}" stroke-width="2.2" stroke-linejoin="round"/>`;

export function symbol(slag, { farg, klass = 'st-symbol' } = {}) {
  const s = SLAGEN[slag];
  if (!s) throw new Error(`Slaget ${slag} finns inte`);
  const f = farg || s.farg;
  const ljus = farg ? '#ffffff' : s.ljus;
  let inne;
  if (slag === 'par') {
    // Två figurer, huvud och axlar, lite vända mot varandra.
    inne = axlar(15, 34, 11, f) + huvud(15, 20, 7.5, ljus) + axlar(33, 34, 11, f) + huvud(33, 20, 7.5, ljus);
  } else if (slag === 'grupp') {
    // Fyra huvuden runt ett bord, sett uppifrån.
    inne = `<rect x="15" y="15" width="18" height="18" rx="3" fill="${f}" stroke="${LINJE}" stroke-width="2.2"/>`
      + huvud(24, 7.5, 5.5, ljus) + huvud(24, 40.5, 5.5, ljus) + huvud(7.5, 24, 5.5, ljus) + huvud(40.5, 24, 5.5, ljus);
  } else if (slag === 'kamratlarande') {
    // Två figurer i par, och mellan huvudena en pratbubbla med en bock: den ena hjälper den andra, och det blev rätt.
    const bubbla = `<path d="M15 4.5h18a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4h-6l-3 4-3-4h-6a4 4 0 0 1-4-4v-6a4 4 0 0 1 4-4z" fill="#ffffff" stroke="${LINJE}" stroke-width="2"/>`
      + `<path d="M18.5 11.8l3.6 3.4 7.4-7" fill="none" stroke="${f}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
    inne = axlar(11, 38, 9.5, f) + huvud(11, 26, 6.5, ljus) + axlar(37, 38, 9.5, f) + huvud(37, 26, 6.5, ljus) + bubbla;
  } else {
    // Sju huvuden i två rader, med axlarna i slagets färg.
    const rad = (y, xs, r) => xs.map((x) => axlar(x, y + r * 1.2, r * 1.25, f) + huvud(x, y, r, ljus)).join('');
    inne = rad(12, [9, 19.7, 30.3, 41], 5) + rad(29, [14, 24, 34], 5.6);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"${klass ? ` class="${klass}"` : ''} aria-hidden="true">${inne}</svg>`;
}
