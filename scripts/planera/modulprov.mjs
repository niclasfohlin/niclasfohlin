#!/usr/bin/env node
// Modulprovet: modulen Planera i ett paket, Planera insatsen och Lär dig metoden med planfilerna och appens listor (Niclas
// 2026-12-03: "skapar en testrigg och testmetod för v 1.0 och kommande arbete med modulen som kan köras för att se att nya
// ändringar inte förstör någon av de centrala delarna: tidsberäkning, elever, filer, andra delar"). Paketet kör proven som
// redan finns, det snabba först, och säger för varje central del vilka prov som prövar den och om de är gröna. Inget prov
// räknar själv här: varje steg är ett av modulens egna prov, och raden under Modulprovet i PLANERA.md säger när paketet körs.
//
//   node scripts/planera/modulprov.mjs               hela paketet; sidornas och appens prov läser bygget i dist
//   node scripts/planera/modulprov.mjs --snabb       utan bygget: motorn, baslinjen, robustheten och gamla planer
//   node scripts/planera/modulprov.mjs --referens    baslinjens bild ur koden som den är nu blir referensen, efter en godkänd
//                                                    version, som 1.0; jämförelsen i nästa körning säger vad en ändring rörde
//   --utan-hamtning                                  gamla planer utan git fetch, mot det som senast hämtades från GitHub
//
// Sidornas och appens prov körs mot dist. Är valideringen grön för exakt det träd som HEAD har och arbetsträdet rent
// (scripts/stampel.mjs), har den redan kört dem, och paketet säger det i stället för att köra dem igen. Är dist äldre än
// källan stannar paketet på det steget och säger att bygget behövs (npm run validera). Safari-provet (scripts/planera/
// safari.mjs) körs när Playwright med WebKit finns i PLAYWRIGHT_DIR eller i planera-playwright bredvid repot, och hoppas
// annars över med ett ord om det.
//
// Resultatet står i underlag/prov/modulprov/senaste.md och i en fil per körning med datumet och commiten, och loggen för
// varje steg bredvid. Slutkod 0 när varje steg som kördes är grönt.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const rot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const SNABB = args.includes('--snabb');
const UT = join(rot, 'underlag', 'prov', 'modulprov');
const REFERENS = join(UT, 'referens');
const BILD = join(UT, 'bild');
mkdirSync(UT, { recursive: true });

const git = (a) => (spawnSync('git', a, { cwd: rot, encoding: 'utf8' }).stdout ?? '').trim();
const commit = git(['rev-parse', '--short', 'HEAD']);
const ren = git(['status', '--porcelain']) === '';
const nu = new Date();
const datum = `${nu.getFullYear()}-${String(nu.getMonth() + 1).padStart(2, '0')}-${String(nu.getDate()).padStart(2, '0')}`;

/** Ett av modulens prov som ett steg: slutkoden och, när det behövs, en rad i utskriften avgör om det är grönt. */
const steg = [];
function kor(namn, skript, argv, o = {}) {
  const start = Date.now();
  console.log(`…     ${namn}`);
  const r = spawnSync(process.execPath, [join(rot, skript), ...argv], { cwd: rot, encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, ...(o.env ?? {}) } });
  const utskrift = `${r.stdout ?? ''}${r.stderr ?? ''}`;
  const logg = join(UT, `logg-${namn.replace(/[^a-zåäö0-9]+/gi, '-').toLowerCase()}.txt`);
  writeFileSync(logg, utskrift);
  const ok = r.status === 0 && (!o.krav || o.krav.test(utskrift));
  const rader = utskrift.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  const rad = (o.rad ? rader.filter((x) => o.rad.test(x)).pop() : null) ?? rader.pop() ?? '';
  const s = { namn, ok, tid: Math.round((Date.now() - start) / 1000), rad: rad.slice(0, 280), logg };
  steg.push(s);
  console.log(`${ok ? 'grön' : 'RÖD '}  ${namn}, ${s.tid} s: ${s.rad}`);
  return s;
}
const hoppa = (namn, varfor, ok = true) => { steg.push({ namn, ok, hoppat: true, tid: 0, rad: varfor }); console.log(`${ok ? '–   ' : 'RÖD '}  ${namn}: ${varfor}`); };

// --referens: baslinjens bild ur koden som den är nu, med commiten, som nästa körning jämför med.
if (args.includes('--referens')) {
  if (!ren) console.log('obs: arbetsträdet har ändringar, och referensen blir bilden av dem, inte av commiten.');
  rmSync(REFERENS, { recursive: true, force: true });
  const s = kor('referensen', 'scripts/planera/baslinje.mjs', ['--ut', REFERENS], { krav: /utan undantag/ });
  writeFileSync(join(REFERENS, '_om.json'), `${JSON.stringify({ commit, ren, datum: nu.toISOString() }, null, 1)}\n`);
  console.log(s.ok ? `Referensen är baslinjens bild av ${commit}${ren ? '' : ' med ändringarna i arbetsträdet'}.` : 'Referensen gick inte att ta: läs loggen.');
  process.exit(s.ok ? 0 : 1);
}

// 1. Motorn: planprovet utan sidorna, alltså tidsberäkningen, elevlistans rot, lagringen och filerna, rötterna och spärren mot drift.
// Hela paketet kör planprovet med sidorna längre ned, som också kör motorn.
if (SNABB) kor('motorn', 'scripts/planprov.mjs', ['--utan-sida'], { krav: /räknar rätt/ });

// 2. Baslinjen: allt modulen räknar i varje metod och fall, utan undantag, och jämfört med referensen.
rmSync(BILD, { recursive: true, force: true });
kor('baslinjen', 'scripts/planera/baslinje.mjs', ['--ut', BILD], { krav: /utan undantag/, rad: /metoder och \d+ fall/ });
if (existsSync(join(REFERENS, '_baslinje.json'))) kor('jämförelsen med referensen', 'scripts/planera/baslinje.mjs', ['--jamfor', REFERENS, BILD], { rad: /skillnader/ });
else hoppa('jämförelsen med referensen', 'ingen referens än; ta en med --referens när en version är godkänd');

// 3. Robustheten: metoder som inte finns än, varianter av varje metod genom samma rötter.
kor('robustheten', 'scripts/planera/metodfuzz.mjs', [], { krav: /Inga fynd/ });

// 4. Gamla planer: det koden som ligger ute har sparat öppnas med den nya koden, med allt det har.
kor('gamla planer', 'scripts/planera/uppgradering.mjs', ['--ut', join(UT, 'uppgradering'), ...(args.includes('--utan-hamtning') ? ['--utan-hamtning'] : [])], { rad: /skillnader|utöver det avsedda|Inget skiljer/i });

// 5. Sidorna och appen ur bygget, och Safari.
if (!SNABB) {
  const { stampelForHead } = await import(pathToFileURL(join(rot, 'scripts', 'stampel.mjs')).href);
  const stampel = ren ? stampelForHead(rot) : null;
  const nyast = (mapp) => readdirSync(mapp, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).reduce((m, f) => Math.max(m, statSync(join(f.parentPath ?? f.path, f.name)).mtimeMs), 0);
  const bygget = join(rot, 'dist', 'index.html');
  const farskt = existsSync(bygget) && statSync(bygget).mtimeMs >= nyast(join(rot, 'src'));
  if (stampel) {
    hoppa('sidorna', `gröna i valideringen för exakt det här trädet (${String(stampel.tid).slice(0, 16)}), med planprovet i Chrome`);
    hoppa('appen', 'grön i samma validering');
  } else if (!farskt) {
    hoppa('sidorna', 'bygget i dist är äldre än källan: kör npm run validera, eller --snabb utan sidorna', false);
    hoppa('appen', 'samma bygge behövs', false);
  } else {
    kor('sidorna', 'scripts/planprov.mjs', [], { krav: /sidan prövad i Chrome/, rad: /sidan prövad i Chrome|fel/ });
    kor('appen', 'scripts/appprov.mjs', []);
  }
  const pw = [process.env.PLAYWRIGHT_DIR, join(rot, '..', 'planera-playwright')].find((m) => m && existsSync(join(m, 'node_modules', 'playwright')));
  if (!pw) hoppa('Safari', 'Playwright med WebKit saknas; så installeras det: PLANERA.md under Modulprovet');
  else if (!farskt && !stampel) hoppa('Safari', 'samma bygge behövs', false);
  else kor('Safari', 'scripts/planera/safari.mjs', [join(UT, 'safari')], { env: { PLAYWRIGHT_DIR: pw }, rad: /av \d+ ok/ });
}

// De centrala delarna och stegen som prövar dem.
const DELAR = [
  ['Tidsberäkningen', 'veckor, pass och datum ur valen, lov, röda dagar, jul och nyår, första veckan, flytt, ställ in och egna tider, avslut och förlängning, uppföljningens tillfällen', ['motorn', 'sidorna', 'baslinjen', 'jämförelsen med referensen', 'robustheten']],
  ['Eleverna', 'elevlistan och klasslistan, ett rättat namn, samma elev eller ny elev, borttagna elever, frånvaro, skattningar och resultat per elev', ['motorn', 'sidorna', 'baslinjen']],
  ['Filerna och lagringen', 'sparfilen och dess format, flera flikar, planen som fil, zip-filen, trasiga filer och gamla planer ur versionen som ligger ute', ['motorn', 'sidorna', 'gamla planer', 'appen']],
  ['Utskrifterna och texterna', 'sammanställningen och pdf:erna, texten till åtgärdsprogrammet och kalenderfilen', ['sidorna', 'baslinjen', 'jämförelsen med referensen']],
  ['Lär dig metoden', 'stegen, klasserna, lagret, Gick det?, avslutet och sammanställningen', ['motorn', 'sidorna', 'baslinjen']],
  ['Appen och listorna', 'appens sida, Dina insatser och Dina planer, läget och nästa pass', ['sidorna', 'appen', 'gamla planer']],
  ['Metoder som inte finns än', 'en metod som saknar ett fält eller skriver det på ett annat sätt stannar aldrig sidan', ['robustheten']],
  ['Safari', 'planen, filerna, appen och Lär dig metoden i Safaris motor, som en iPhone', ['Safari']],
];
const lage = (namn) => steg.find((s) => s.namn === namn);
const delrad = ([del, vad, prov]) => {
  const kordes = prov.map(lage).filter(Boolean);
  const rod = kordes.some((s) => !s.ok);
  const gjorda = kordes.filter((s) => !s.hoppat || /gröna? i valideringen/.test(s.rad));
  return `| ${del} | ${vad} | ${kordes.map((s) => s.namn).join(', ')} | ${rod ? 'RÖD' : gjorda.length ? 'grön' : 'inte prövad'} |`;
};
const allaGrona = steg.every((s) => s.ok);
const text = [
  `# Modulprovet ${datum}, ${commit}${ren ? '' : ' med ändringar i arbetsträdet'}${SNABB ? ', snabbt' : ''}`,
  '',
  allaGrona ? 'Alla steg som kördes är gröna.' : 'Något steg är rött: läs loggen för steget.',
  '',
  '| Del | Vad som prövas | Stegen | Läget |',
  '|---|---|---|---|',
  ...DELAR.map(delrad),
  '',
  '| Steg | Läget | Sekunder | Raden ur provet | Loggen |',
  '|---|---|---:|---|---|',
  ...steg.map((s) => `| ${s.namn} | ${s.hoppat ? (s.ok ? 'hoppades över' : 'RÖD') : s.ok ? 'grön' : 'RÖD'} | ${s.tid} | ${s.rad.replace(/\|/g, '/')} | ${s.logg ? s.logg.replace(rot, '').replace(/\\/g, '/') : ''} |`),
  '',
].join('\n');
writeFileSync(join(UT, `${datum}-${commit}${SNABB ? '-snabb' : ''}.md`), text);
writeFileSync(join(UT, 'senaste.md'), text);
console.log(`\n${text}`);
process.exit(allaGrona ? 0 : 1);
