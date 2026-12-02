#!/usr/bin/env node
// Intaget av strukturerna (K-650): läser grundbokens bank (docs/strukturer.md) och skriver en fil per struktur i
// src/content/strukturer/<id>.yaml. Banken är källan för namnet, andra namn, syftet och stegen (Niclas 2026-10-31), och
// intaget skriver om dem varje gång. Det sajten äger, slaget, bilden, förslagen, prövningen och om strukturen är ett
// utkast, står kvar. Banken läses med grundbokens egen scripts/strukturbank.js, så att namnen och stegen blir desamma.
//
//   node scripts/strukturer/intag.mjs [--bank <grundbokens rot>] [--slag <slagen.md>] [--prov]
//        --bank   förval C:/grundbok-repo
//        --slag   tabellen med slaget för en ny struktur (förval underlag/prov/strukturer/slagen.md); en ny struktur utan
//                 slag i tabellen stannar intaget
//        --prov   skriver inget: säger vilka strukturer som har ändrats i banken sedan intaget, och vilka som saknas
//
//   node scripts/strukturer/intag.mjs --metod <metodens id> [--paket <mapp>] [--prov]
//        en metods egna kort, som Kamratlärandes (K-835; Niclas 2026-12-01: "Nya ska inte in i grundbokens bank. De kan
//        däremot finns på struktursidan sen på sajten under "Kamratlärande" som kategori"). Riggens paket, förval
//        C:/metodrigg/out/<metod>/strukturkort-till-sajten/, har ett kort per fil i strukturer/ och scenen i scener/. Allt i
//        kortet kommer ur metoden, också slaget, bilden och förslagen, och skrivs om; prövningen (provad) och utkast är
//        sajtens. Korten är metodens fält strukturkort, varken fler eller färre, och scenerna läggs i scripts/strukturer/scener/.
//
// Kontrollsumman i kalla.summa (strukturensSumma i standarden) är över de fält som kommer ur banken, och schemat stannar
// bygget när de har ändrats för hand. För en metods kort är den metodkortetsSumma, över hela kortet. Netlify kan inte läsa
// grundbokens repo eller riggen, så det är filerna här som byggs.
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import YAML from 'yaml';
import { slugAv, strukturensSumma, strukturensFel, metodkortetsSumma, STRUKTURENS_SLAG } from '../../src/lib/standard/index.js';

const ROT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MAPP = join(ROT, 'src', 'content', 'strukturer');
const args = process.argv.slice(2);
const varde = (n, f) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : f; };
const BANK = varde('--bank', 'C:/grundbok-repo');
const SLAGFIL = varde('--slag', join(ROT, 'underlag', 'prov', 'strukturer', 'slagen.md'));
const prov = args.includes('--prov');

// Strukturer som enligt sajtens förslag till grundboken går upp i en annan som variant (Niclas 2026-10-31: "Jag säger
// ja", underlag/prov/strukturer/till-grundboken.md). De står som utkast tills banken har avgjort det, och deras bilder
// ritas inte. När banken har slagit ihop dem försvinner de ur banken och tas bort här.
// Vi jämför står kvar som en egen struktur (Niclas 2026-11-14: "Tycker Vi jämför och EPK är annorlunda strukturer"): i Vi
// jämför skriver var och en sitt svar och paret jämför texterna, i EPK tänker de och bygger en lösning ihop (K-781).
const GAR_UPP_I = {
  'Frågerundan': 'Solfjäder', 'Switcheroo!': 'En får gå', 'Kunskapsbanken': 'Snöbollar i mitten',
  'Påhittad': 'Sant eller falskt', 'Multisvar i par': 'Visa!',
};

// Kortets fil som yaml, med ett datum som text inom citattecken, som provad.datum: utan dem läser Astros yaml det som ett datum,
// och schemat stannar (intaget av Ljuda och läsa ord 2026-12-02 skrev datum: 2026-12-02).
const somYaml = (post) => {
  const doc = new YAML.Document(post);
  YAML.visit(doc, { Scalar(_, n) { if (typeof n.value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(n.value)) n.type = 'QUOTE_DOUBLE'; } });
  return doc.toString({ lineWidth: 0 });
};
const arMetodkort = (fil) => 'metod' in (YAML.parse(readFileSync(fil, 'utf8'))?.kalla ?? {});

if (args.includes('--metod')) {
  const metod = varde('--metod');
  const paket = varde('--paket', `C:/metodrigg/out/${metod}/strukturkort-till-sajten`);
  const metodfil = join(ROT, 'src', 'content', 'undervisningsmetoder', `${metod}.yaml`);
  if (!existsSync(metodfil)) { console.error(`Metoden ${metod} finns inte i src/content/undervisningsmetoder/.`); process.exit(1); }
  if (!existsSync(join(paket, 'strukturer'))) { console.error(`Paketet ${paket} har ingen mapp strukturer/.`); process.exit(1); }
  const ids = YAML.parse(readFileSync(metodfil, 'utf8')).strukturkort?.strukturer ?? [];
  const ipaket = readdirSync(join(paket, 'strukturer')).filter((f) => f.endsWith('.yaml')).map((f) => f.replace(/\.yaml$/, ''));
  const fel = [], andrade = [], nya = [];
  for (const id of ipaket.filter((x) => !ids.includes(x))) fel.push(`${id} står i paketet men inte i metodens fält strukturkort`);
  for (const id of ids.filter((x) => !ipaket.includes(x))) {
    const fil = join(MAPP, `${id}.yaml`);
    if (!existsSync(fil) || arMetodkort(fil)) fel.push(`${id} står i metodens fält strukturkort men inte i paketet`);
  }
  for (const id of ids.filter((x) => ipaket.includes(x))) {
    const kort = YAML.parse(readFileSync(join(paket, 'strukturer', `${id}.yaml`), 'utf8'));
    if (kort.kalla?.metod !== metod) { fel.push(`${id}: kalla.metod är ${kort.kalla?.metod}, inte ${metod}`); continue; }
    if (!(kort.slag in STRUKTURENS_SLAG)) { fel.push(`${id}: slaget ${kort.slag} finns inte i standarden (STRUKTURENS_SLAG)`); continue; }
    const scen = kort.bild?.scen;
    const scenfil = scen && join(paket, 'scener', `${scen}.yaml`);
    if (!scenfil || !existsSync(scenfil)) { fel.push(`${id}: scenen ${scen} saknas i paketets scener/`); continue; }
    const fil = join(MAPP, `${id}.yaml`);
    const forut = existsSync(fil) ? YAML.parse(readFileSync(fil, 'utf8')) : null;
    if (forut && !('metod' in (forut.kalla ?? {}))) { fel.push(`${id} finns redan som en struktur ur grundbokens bank`); continue; }
    const ur = { namn: kort.namn, andra: kort.andra ?? [], syfte: kort.syfte, steg: kort.steg, slag: kort.slag, bild: { scen, alt: kort.bild.alt }, forslag: kort.forslag };
    const summa = metodkortetsSumma(ur);
    const scenen = readFileSync(scenfil, 'utf8').replace(/\r\n/g, '\n');
    const scenUt = join(ROT, 'scripts', 'strukturer', 'scener', `${scen}.yaml`);
    const nyScen = !existsSync(scenUt) || readFileSync(scenUt, 'utf8').replace(/\r\n/g, '\n') !== scenen;
    if (forut && forut.kalla.summa === summa && !nyScen) continue;
    if (forut) andrade.push(kort.namn); else nya.push(kort.namn);
    if (prov) continue;
    const post = {
      namn: ur.namn, andra: ur.andra, syfte: ur.syfte, steg: ur.steg, slag: ur.slag,
      kalla: { metod, fil: kort.kalla.fil, commit: kort.kalla.commit, summa },
      bild: ur.bild, forslag: ur.forslag,
      ...(forut?.provad ? { provad: forut.provad } : {}),
      utkast: forut?.utkast ?? true,
    };
    const brister = strukturensFel(post);
    if (brister.length) { fel.push(`${kort.namn}: ${brister.join(' ')}`); continue; }
    const huvud = `# ${kort.namn}. Ett eget kort i metoden ${metod}: allt i filen kommer ur metodens strukturkort hos riggen (kalla.fil)\n# och skrivs om av node scripts/strukturer/intag.mjs --metod ${metod}: ändra kortet i metoden. Prövningen är sajtens.\n`;
    writeFileSync(fil, huvud + somYaml(post));
    writeFileSync(scenUt, scenen);
  }
  console.log([
    `${metod}: ${ids.length} kort i metodens fält strukturkort.`,
    nya.length ? `${prov ? 'Saknas på sajten' : 'Nya'} (${nya.length}): ${nya.join(', ')}.` : '',
    andrade.length ? `${prov ? 'Ändrade i paketet sedan intaget' : 'Uppdaterade'} (${andrade.length}): ${andrade.join(', ')}.` : '',
  ].filter(Boolean).join('\n'));
  if (fel.length) { console.error(`Intaget stannade på ${fel.length}:\n  ${fel.join('\n  ')}`); process.exit(1); }
  process.exit(prov && (nya.length || andrade.length) ? 1 : 0);
}

if (!existsSync(join(BANK, 'docs', 'strukturer.md'))) { console.error(`Grundbokens bank finns inte i ${BANK}.`); process.exit(1); }
const require = createRequire(import.meta.url);
const bank = require(join(BANK, 'scripts', 'strukturbank.js'));
const banktext = readFileSync(join(BANK, 'docs', 'strukturer.md'), 'utf8');
const commit = execFileSync('git', ['-C', BANK, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
const poster = bank.poster(banktext);

// Slaget ur tabellen: | Struktur | Bankens gruppstorlek | Slag | Skäl |, där slaget kan ha ett frågetecken.
const slagen = new Map();
if (existsSync(SLAGFIL)) {
  for (const rad of readFileSync(SLAGFIL, 'utf8').split(/\r?\n/)) {
    const k = rad.split('|').map((c) => c.trim());
    if (k.length >= 5 && /^(Par|Grupp|Klass)/.test(k[3])) slagen.set(k[1], k[3].replace(/\s*\?$/, '').toLowerCase());
  }
}

const fran = (namn) => {
  const post = poster.find((p) => p.namn === namn);
  if (!post) throw new Error(`Registrets ${namn} har ingen post i banken`);
  return post.delar.filter((d) => d.del === 'Steg').map((d) => d.text.replace(/^\d+\.\s*/, ''));
};

if (!prov) mkdirSync(MAPP, { recursive: true });
const finns = new Set(existsSync(MAPP) ? readdirSync(MAPP).filter((f) => f.endsWith('.yaml') && !f.startsWith('_')).map((f) => f.replace(/\.yaml$/, '')) : []);
const sedda = new Set(), andrade = [], nya = [], fel = [];
for (const r of bank.lasRegister(banktext)) {
  const id = slugAv(r.namn);
  sedda.add(id);
  const fil = join(MAPP, `${id}.yaml`);
  const forut = finns.has(id) ? YAML.parse(readFileSync(fil, 'utf8')) : null;
  const ur = { namn: r.namn, andra: r.andra, syfte: r.syfte, steg: fran(r.namn) };
  const summa = strukturensSumma(ur);
  if (forut && forut.kalla?.summa === summa) continue;
  if (forut) andrade.push(r.namn); else nya.push(r.namn);
  if (prov) continue;
  const slag = forut?.slag ?? slagen.get(r.namn);
  if (!slag) { fel.push(`${r.namn} är ny och har inget slag i ${SLAGFIL}`); continue; }
  const post = {
    ...ur,
    slag,
    kalla: { rubrik: r.namn, commit, summa },
    ...(forut?.bild ? { bild: forut.bild } : {}),
    ...(forut?.forslag ? { forslag: forut.forslag } : {}),
    ...(forut?.provad ? { provad: forut.provad } : {}),
    ...(GAR_UPP_I[r.namn] ? { vantar: `Går upp i ${GAR_UPP_I[r.namn]} som variant: förslag till grundboken 2026-10-31` } : forut?.vantar ? { vantar: forut.vantar } : {}),
    utkast: GAR_UPP_I[r.namn] ? true : forut?.utkast ?? true,
  };
  const brister = strukturensFel(post);
  if (brister.length) { fel.push(`${r.namn}: ${brister.join(' ')}`); continue; }
  const huvud = `# ${r.namn}. Namnet, andra namn, syftet och stegen kommer ur grundbokens bank (docs/strukturer.md) och skrivs om av\n# node scripts/strukturer/intag.mjs: ändra dem i banken. Slaget, bilden och förslagen är sajtens.\n`;
  writeFileSync(fil, huvud + somYaml(post));
}
// En metods egna kort (kalla.metod) står inte i banken och tas in med --metod.
const borta = [...finns].filter((id) => !sedda.has(id) && !arMetodkort(join(MAPP, `${id}.yaml`)));
const rader = [
  `Banken vid ${commit}: ${sedda.size} strukturer.`,
  nya.length ? `${prov ? 'Saknas på sajten' : 'Nya'} (${nya.length}): ${nya.join(', ')}.` : '',
  andrade.length ? `${prov ? 'Ändrade i banken sedan intaget' : 'Uppdaterade'} (${andrade.length}): ${andrade.join(', ')}.` : '',
  borta.length ? `På sajten men inte i banken (${borta.length}), ta bort dem om banken har slagit ihop eller strukit dem: ${borta.join(', ')}.` : '',
].filter(Boolean);
console.log(rader.join('\n'));
if (fel.length) { console.error(`Intaget stannade på ${fel.length}:\n  ${fel.join('\n  ')}`); process.exit(1); }
if (prov && (nya.length || andrade.length || borta.length)) process.exit(1);
