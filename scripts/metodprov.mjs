#!/usr/bin/env node
// Provar en metod i stödundervisning efter bygget: att sidan och Word-filerna finns i dist,
// att upphovet står i varje Word-sektion, att modellens delar syns på sidan, att texten ur
// underlaget finns kvar, och tar skärmbilder med Chrome om det finns.
//
//   node scripts/metodprov.mjs <id>                          Kontrollera dist för metoden
//   node scripts/metodprov.mjs <id> --underlag <fil.md>      Jämför också meningarna i underlaget
//   node scripts/metodprov.mjs <id> --bilder                 Skärmbilder (desktop, mobil, utskrift) till underlag/prov/<id>/
//
// Kör npm run validera först så att dist är aktuell. Avslutar med 1 vid fel.

import { existsSync, readFileSync, readdirSync, mkdirSync, statSync, unlinkSync } from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';
import JSZip from 'jszip';
import { wordPdfSync } from 'wordparitet';
import { tidensDelar } from '../src/lib/standard/index.js';

const rot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const id = args.find((a) => !a.startsWith('--'));
if (!id) {
  console.error('Ange metodens id: node scripts/metodprov.mjs <id> [--underlag <fil>] [--bilder]');
  process.exit(1);
}
const underlag = args.includes('--underlag') ? args[args.indexOf('--underlag') + 1] : null;
const bilder = args.includes('--bilder');
const fel = [];
const ok = (text) => console.log(`  ok   ${text}`);
const nej = (text) => { fel.push(text); console.log(`  FEL  ${text}`); };

// 1. Källfilen och modellen.
const yamlFil = join(rot, 'src/content/stodundervisning', `${id}.yaml`);
if (!existsSync(yamlFil)) { console.error(`Hittar inte ${yamlFil}`); process.exit(1); }
const metod = parseYaml(readFileSync(yamlFil, 'utf8'));
console.log(`\n${metod.titel} (${id})`);
const delar = ['inledning', 'upplagg', 'gruppen', 'principer', 'passrutin', 'tidsschema', 'steg', 'arbetsform', 'tabeller', 'exempel', 'fastnar', 'roll', 'urval', 'hem', 'progression', 'uppfoljning', 'mal', 'snabbmall', 'checklista', 'grund', 'ramar', 'diplom'];
const finns = delar.filter((d) => metod[d] && (!Array.isArray(metod[d]) || metod[d].length));
console.log(`  delar i modellen: ${finns.join(', ')}`);
if (metod.utkast) console.log('  obs  utkast: true, metoden byggs inte i produktion');
// 1b. Dagord där metoden räknar i pass: med färre än fyra pass i veckan är nästa pass inte nästa dag
// (boksamtal och faktatextsamtal sa "nästa dag" till 2026-09-27). En varning, eftersom ordet kan stå i en elevtext.
const talord = { ett: 1, en: 1, två: 2, tre: 3, fyra: 4, fem: 5, sex: 6 };
// Delarna ur standardens rot, som också läser "per samtal" (tidensDelar; riggens brev 2026-12-03).
const hurOfta = tidensDelar(metod.tid).ofta ?? '';
const minstPass = Number(hurOfta.match(/\d+/)?.[0]) || talord[(hurOfta.match(/^[a-zåäö]+/i)?.[0] ?? '').toLowerCase()];
if (minstPass && minstPass < 4) {
  const dagord = [];
  const leta = (v, sti) => {
    if (typeof v === 'string') { if (/nästa dag|dagen efter|i morgon|imorgon/i.test(v)) dagord.push(sti); }
    else if (v && typeof v === 'object') for (const [k, u] of Object.entries(v)) leta(u, sti ? `${sti}.${k}` : k);
  };
  leta(metod, '');
  if (dagord.length) for (const s of dagord) console.log(`  obs  "nästa dag" eller liknande i ${s}, men metoden har ${minstPass} pass i veckan: menas nästa pass?`);
  else ok(`inga dagord där metoden räknar i pass (${minstPass} pass i veckan)`);
}

// 2. Bygget: sidan, JSON och Word-filerna.
const dist = join(rot, 'dist/stodundervisning');
const sida = join(dist, id, 'index.html');
const html = existsSync(sida) ? readFileSync(sida, 'utf8') : '';
html ? ok(`sidan finns (${(statSync(sida).size / 1024).toFixed(1)} kB)`) : nej('sidan saknas i dist; kör npm run validera');
if (html) {
  for (const d of finns.filter((x) => !['inledning', 'upplagg', 'gruppen', 'principer', 'tabeller'].includes(x))) {
    html.includes(`id="${d}"`) ? ok(`avsnittet ${d} finns på sidan`) : nej(`avsnittet ${d} saknas på sidan`);
  }
  html.includes('© Niclas Fohlin') ? ok('upphovet står på sidan') : nej('upphovet saknas på sidan');
  html.includes(`/stodundervisning/${id}.docx`) ? ok('nedladdningslänken finns') : nej('nedladdningslänken saknas');

  // 2b. Mottagarläsning som går att pröva maskinellt. Fet stil betyder rubrik: i en fri tabell
  // eller en ordlista (klassen fri) står rubrikerna i rad 1, så första kolumnen får inte vara radrubrik.
  const friaTabeller = [...html.matchAll(/<table class="m-tabell fri[^"]*">[\s\S]*?<\/table>/g)].map((m) => m[0]);
  const fetForsta = friaTabeller.filter((t) => /<th scope="row"/.test(t)).length;
  fetForsta ? nej(`${fetForsta} fria tabeller har fet första kolumn fast rubrikerna står i rad 1 (MetodTabell radrubrik)`) : ok(`${friaTabeller.length} fria tabeller och listor har vanlig text i första kolumnen`);
  // Ett spann som "F–3" får inte kunna brytas så att siffran hamnar på nästa rad: metod.ts ejBryt lägger ett ordfogtecken.
  const huvud = html.match(/<header class="metod-huvud">[\s\S]*?<\/header>/)?.[0] ?? '';
  const brytbara = [...huvud.matchAll(/\S–(?!⁠)\d/g)].map((m) => m[0]);
  brytbara.length ? nej(`spann som kan brytas över rad i sidhuvudet: ${brytbara.join(', ')} (ejBryt saknas)`) : ok('spannen i sidhuvudet kan inte brytas över rad');
  // En tabellrad skriven med versaler är en mellanrubrik och ska ritas som rubrikrad, inte som vanlig rad.
  const versalRader = [...html.matchAll(/<tr>(?:<td[^>]*>(?:<span class="forsta">)?[^<]*<\/span>?<\/td>){2,}<\/tr>/g)].map((m) => m[0]).filter((r) => { const celler = [...r.matchAll(/>([^<]+)</g)].map((x) => x[1].trim()).filter(Boolean); return celler.length > 1 && celler.every((c) => c === c.toUpperCase() && /\p{L}/u.test(c)); });
  versalRader.length ? nej(`${versalRader.length} rader med bara versaler ritas som vanliga rader i stället för mellanrubrik`) : ok('inga versalrader ritas som vanliga rader');
}
const json = join(dist, 'metoder.json');
if (existsSync(json)) {
  const alla = JSON.parse(readFileSync(json, 'utf8')).metoder;
  alla.some((m) => m.id === id) ? ok('metoden finns i metoder.json') : nej('metoden saknas i metoder.json');
} else nej('metoder.json saknas');

async function provaDocx(fil, namn) {
  if (!existsSync(fil)) { nej(`${namn} saknas`); return; }
  const zip = await JSZip.loadAsync(readFileSync(fil));
  const dokument = await zip.file('word/document.xml')?.async('string');
  // Upphovet per sektion: i sidfoten, eller på boksidorna (lästexterna) i sidhuvudet, där sidfoten är riggens rad Till
  // läraren och nivåns knapp. Varje sektion ska bära © Niclas Fohlin i den ena eller den andra.
  const rels = (await zip.file('word/_rels/document.xml.rels')?.async('string')) ?? '';
  const delar = new Map([...rels.matchAll(/<Relationship\b[^>]*Id="([^"]+)"[^>]*Target="([^"]+)"/g)].map((m) => [m[1], `word/${m[2].replace(/^\/?word\//, '')}`]));
  const harUpphov = new Map();
  for (const f of Object.keys(zip.files).filter((x) => /^word\/(header|footer)\d*\.xml$/.test(x))) harUpphov.set(f, (await zip.file(f).async('string')).includes('© Niclas Fohlin'));
  const sektionsdelar = [...(dokument ?? '').matchAll(/<w:sectPr\b[\s\S]*?<\/w:sectPr>/g)].map((m) => [...m[0].matchAll(/<w:(?:header|footer)Reference\b[^>]*r:id="([^"]+)"/g)].map((r) => delar.get(r[1])));
  const sektioner = sektionsdelar.length;
  // Ett blad som är en bild över hela den liggande sidan (bildblad i metoddocx.ts, Faktatextsamtal i grupp 2026-10-13) har
  // varken sidhuvud eller sidfot, eftersom bilden täcker dem: upphovet står som sista rad i bladets egen tabell. En
  // sektion bär därför upphovet också när det står i sektionens egen text.
  const sektionstexter = (dokument ?? '').split(/<w:sectPr\b[\s\S]*?<\/w:sectPr>/).slice(0, sektioner);
  const upphov = sektionsdelar.filter((d, i) => d.some((f) => harUpphov.get(f)) || (sektionstexter[i] ?? '').includes('© Niclas Fohlin')).length;
  const fotter = { length: sektioner };
  const stilar = await zip.file('word/styles.xml')?.async('string');
  const dubbla = ['Heading1', 'Heading2'].filter((s) => (stilar?.match(new RegExp(`w:styleId="${s}"`, 'g')) || []).length > 1);
  const text = (dokument || '').replace(/<[^>]+>/g, ' ');
  text.includes(metod.titel) ? ok(`${namn}: titeln finns`) : nej(`${namn}: titeln saknas`);
  upphov === fotter.length && fotter.length > 0 ? ok(`${namn}: upphov i alla ${sektioner} sektioner`) : nej(`${namn}: upphov i ${upphov} av ${fotter.length} sektioner (sidfoten, eller sidhuvudet på en boksida)`);
  dubbla.length === 0 ? ok(`${namn}: en definition per rubrikstil`) : nej(`${namn}: dubbla stilar ${dubbla.join(', ')}`);
  console.log(`       ${(statSync(fil).size / 1024).toFixed(1)} kB`);
}
await provaDocx(join(dist, `${id}.docx`), 'allt om metoden (docx)');
await provaDocx(join(dist, `${id}-mallar.docx`), 'mallarna (docx)');
// Filmerna som zip: en mp4 per film och textfilen om upphovet, och metodsidan länkar till filen.
if (metod.film) {
  const zipfil = join(dist, `${id}-filmer.zip`);
  if (existsSync(zipfil)) {
    const zip = await JSZip.loadAsync(readFileSync(zipfil));
    const filmer = 1 + (metod.filmer?.length ?? 0);
    const mp4 = Object.keys(zip.files).filter((f) => f.endsWith('.mp4')).length;
    mp4 === filmer ? ok(`filmerna (zip): ${filmer} ${filmer === 1 ? 'film' : 'filmer'} som mp4`) : nej(`filmerna (zip): ${mp4} mp4, metoden har ${filmer} filmer`);
    zip.file('Upphov.txt') && (await zip.file('Upphov.txt').async('string')).includes('© Niclas Fohlin') ? ok('filmerna (zip): textfilen om upphovet följer med') : nej('filmerna (zip): Upphov.txt saknas eller saknar upphovet');
    html.includes(`/stodundervisning/${id}-filmer.zip`) ? ok('metodsidan länkar till filmernas zip-fil') : nej('metodsidan länkar inte till filmernas zip-fil');
  } else nej('filmerna (zip) saknas i dist');
}
if (metod.lathund) {
  const lathund = join(dist, id, 'lathund', 'index.html');
  existsSync(lathund) && readFileSync(lathund, 'utf8').includes('© Niclas Fohlin') ? ok('lathundssidan finns med upphov') : nej('lathundssidan saknas eller saknar upphov');
  html.includes(`/stodundervisning/${id}/lathund`) ? ok('metodsidan länkar till lathunden') : nej('metodsidan länkar inte till lathunden');
  await provaDocx(join(dist, `${id}-lathund.docx`), 'lathunden (docx)');
  // Lathunden som PowerPoint: filmbilden först när metoden har film och sedan lathundens fyra bilder, med upphovet i
  // varje bilds anteckning. scripts/lathundprov.mjs prövar räkningen på varje bild.
  const pptx = join(dist, `${id}-lathund.pptx`);
  if (existsSync(pptx)) {
    const zip = await JSZip.loadAsync(readFileSync(pptx));
    const bilder = Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f));
    const noter = Object.keys(zip.files).filter((f) => /^ppt\/notesSlides\/notesSlide\d+\.xml$/.test(f));
    let upphov = 0;
    for (const f of noter) if ((await zip.file(f).async('string')).includes('© Niclas Fohlin')) upphov++;
    const filmer = (metod.film ? 1 : 0) + (metod.filmer?.length ?? 0);
    const vantat = 4 + (filmer ? 1 : 0);
    bilder.length === vantat ? ok(`lathunden (pptx): ${vantat} bilder${filmer ? ', filmbilden först' : ''}`) : nej(`lathunden (pptx): ${bilder.length} bilder, ska vara ${vantat}`);
    upphov === vantat ? ok(`lathunden (pptx): upphov i alla ${vantat} anteckningar`) : nej(`lathunden (pptx): upphov i ${upphov} av ${vantat} anteckningar`);
    if (filmer) {
      const forsta = await zip.file('ppt/slides/slide1.xml').async('string');
      const iFilen = Object.keys(zip.files).filter((f) => /^ppt\/media\/.*\.mp4$/.test(f)).length;
      (forsta.match(/name="Media \d+"/g) ?? []).length === filmer && iFilen === filmer ? ok(`lathunden (pptx): filmbilden har metodens ${filmer} ${filmer === 1 ? 'film' : 'filmer'} som mp4`) : nej(`lathunden (pptx): filmbilden har ${(forsta.match(/name="Media \d+"/g) ?? []).length} filmer och filen ${iFilen} mp4, metoden har ${filmer}`);
    }
    html.includes(`/stodundervisning/${id}-lathund.pptx`) ? ok('metodsidan länkar till lathundens pptx') : nej('metodsidan länkar inte till lathundens pptx');
    console.log(`       ${(statSync(pptx).size / 1024).toFixed(1)} kB`);
  } else nej('lathunden (pptx) saknas i dist');
} else console.log('  obs  ingen lathund i metoden');

// 3. Underlaget: meningar som ska finnas kvar i YAML-filen.
if (underlag) {
  const norm = (s) => s.toLowerCase().replace(/[”“"’'*_`|<>#•]/g, '').replace(/\s+/g, ' ').replace(/[–—-]/g, '-').replace(/\s\./g, '.').trim();
  const text = readFileSync(resolve(underlag), 'utf8').replace(/<[^>]+>/g, ' ').replace(/^\|?[-:| ]+\|?$/gm, ' ').replace(/\|/g, ' . ').replace(/^\s*[-•>]\s*/gm, '').replace(/^\s*\d+\.\s+/gm, '');
  const meningar = [...new Set(text.split(/(?<=[.?!])\s+|\n+/).map(norm).filter((m) => m.length >= 25))];
  const yaml = norm(readFileSync(yamlFil, 'utf8'));
  const saknas = meningar.filter((m) => !yaml.includes(m));
  console.log(`  underlag: ${meningar.length} meningar, ${meningar.length - saknas.length} finns ordagrant, ${saknas.length} avviker:`);
  for (const s of saknas) console.log(`       - ${s}`);
  console.log('       (avvikelser är ofta avsiktliga ändringar eller tabellformat; läs igenom listan)');
}

// 4. Skärmbilder med Chrome, om det finns.
if (bilder) {
  const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find((p) => existsSync(p));
  if (!chrome) nej('Chrome hittades inte, inga skärmbilder');
  else {
    const mapp = join(rot, 'underlag/prov', id);
    mkdirSync(mapp, { recursive: true });
    const port = 4323;
    // --ignore-lock: Astro 7 kör annars förhandsservern som en bakgrundsprocess med låsfil, och en
    // kvarglömd sådan skulle stoppa vår från att starta.
    const server = spawn('npx', ['astro', 'preview', '--port', String(port), '--ignore-lock'], { cwd: rot, shell: true, stdio: 'ignore' });
    const url = `http://localhost:${port}/stodundervisning/${id}`;
    // Vänta tills servern svarar på riktigt; en fast väntetid gav felsidor som skärmbilder.
    let svarar = false;
    for (let i = 0; i < 60 && !svarar; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      svarar = await fetch(url, { redirect: 'manual' }).then((r) => r.ok).catch(() => false);
    }
    if (!svarar) {
      nej(`förhandsservern svarade inte på ${url} inom 60 sekunder, inga skärmbilder`);
      try { execFileSync('taskkill', ['/F', '/T', '/PID', String(server.pid)], { stdio: 'ignore' }); } catch { server.kill(); }
      console.log(fel.length ? `\n${fel.length} fel.` : '\nAllt ok.');
      process.exit(1);
    }
    // Skärmbilderna tas med scripts/skarmbild.mjs, som emulerar en riktig mobil; headless Chrome
    // har en minsta fönsterbredd och ger annars en beskuren bredare sida. Utskriften tas direkt.
    const bild = (adress, fil, extra = []) => execFileSync(process.execPath, [join(rot, 'scripts/skarmbild.mjs'), adress, join(mapp, fil), ...extra], { stdio: 'ignore', timeout: 600000 });
    const tryck = (adress, fil) => execFileSync(chrome, ['--headless=new', '--disable-gpu', '--no-pdf-header-footer', `--print-to-pdf=${join(mapp, fil)}`, adress], { stdio: 'ignore', timeout: 60000 });
    // Förra körningens skärmbilder tas bort först, så att mappen bara har bilder av sidan som den är nu (granskningen
    // 2026-09-30: mobil-8.png var tre dagar äldre än resten).
    for (const f of readdirSync(mapp)) if (/^(lathund-)?(desktop|mobil)(-\d+)?\.png$/.test(f)) unlinkSync(join(mapp, f));
    try {
      bild(url, 'desktop.png');
      bild(url, 'mobil.png', ['--mobil']);
      tryck(url, 'utskrift.pdf');
      ok(`skärmbilder i ${mapp}: desktop.png, mobil.png, utskrift.pdf`);
      // Utskriften av sidan ska likna Word-filen: varje mall på en egen liggande sida i riktigt mått (arken per talsort
      // hänvisar till planeringsmallarna i stället). Sidantalet skrivs ut, så att en utskrift som växer syns.
      try {
        const info = execFileSync('pdfinfo', ['-f', '1', '-l', '9999', join(mapp, 'utskrift.pdf')], { encoding: 'utf8' });
        const storlekar = [...info.matchAll(/Page\s+\d+ size:\s+([\d.]+) x ([\d.]+)/g)];
        const liggande = storlekar.filter((s) => Number(s[1]) > Number(s[2])).length;
        const mallar = (metod.mallar ?? []).filter((m) => !(m.typ === 'matta' && m.enPerSida)).length;
        if (mallar) liggande >= mallar ? ok(`utskriften: ${storlekar.length} sidor, varav ${liggande} liggande för ${mallar} mallar`) : nej(`utskriften har ${liggande} liggande sidor, men metoden har ${mallar} mallar som ska stå liggande`);
        else ok(`utskriften: ${storlekar.length} sidor`);
      } catch { console.log('  obs  pdfinfo saknas, utskriftens sidor är inte räknade'); }
      // Huvudfilmens stillbilder (fältet film): rutan står på sidan 1, direkt efter faktarutan, både i utskriften och i
      // Word-filen med allt (Niclas 2026-09-30: "på s. 1 alltid"). Att varje film står i båda, och extrafilmerna på samma
      // plats i båda, prövar scripts/paritet.mjs i varje validering; att bygget har en huvudfilm, src/lib/film.ts.
      // Word-filen med allt som pdf, gjord av Word (wordPdfSync i wordparitet), så att sidorna prövas som Word lägger dem.
      const wordPdf = join(mapp, 'word.pdf');
      let wordSidor;
      try {
        wordPdfSync(join(rot, 'dist/stodundervisning', `${id}.docx`), wordPdf, { timeout: 180000 });
        wordSidor = execFileSync('pdftotext', ['-enc', 'UTF-8', wordPdf, '-'], { encoding: 'utf8' }).split('\f').map((t) => t.replace(/\s+/g, ' '));
      } catch { console.log('  obs  Word eller pdftotext saknas, Word-filens sidor är inte prövade'); }
      // Banken (src/lib/bank.ts, METODER.md under Banken): enheterna med följesidorna står i utskriften av metodens sida och i
      // Word-filen med allt, som andra metoders blad, och prövas nedan där. Den första enhetens sida tas som skärmbild,
      // enhet-desktop.png och enhet-mobil.png, och nivåerna i telefonen som bank-mobil.png.
      const bankfil = (() => { try { return JSON.parse(readFileSync(join(rot, 'dist/stodundervisning/bankfiler.json'), 'utf8')).find((f) => f.metod === id && !['niva', 'allt', 'metoden', 'lathundtext', 'hemsida', 'lektionskort', 'lektionskorten'].includes(f.slag)); } catch { return undefined; } })();
      if (bankfil) {
        const enheter = readdirSync(join(rot, 'dist/stodundervisning', id), { withFileTypes: true })
          .filter((x) => x.isDirectory() && !['lathund', 'serier'].includes(x.name) && existsSync(join(rot, 'dist/stodundervisning', id, x.name, 'index.html')))
          .map((x) => x.name);
        if (enheter.length) { bild(`${url}/${enheter[0]}`, 'enhet-desktop.png'); bild(`${url}/${enheter[0]}`, 'enhet-mobil.png', ['--mobil']); }
        bild(url, 'bank-mobil.png', ['--mobil', '--js', "document.querySelector('details.bank-niva').open = true", '--fran', '.bank', '--hojd', '5000']);
        ok(`banken: ${enheter.length} sidor med en enhet var, och skärmbilder av ${enheter[0]}`);
      }
      const tryckSidor = () => execFileSync('pdftotext', ['-enc', 'UTF-8', join(mapp, 'utskrift.pdf'), '-'], { encoding: 'utf8' }).split('\f').map((t) => t.replace(/\s+/g, ' '));
      const tryckNamn = 'utskriften';
      const wordNamn = 'Word';
      // Bladet Två lösningar (src/lib/problemform.ts): titeln och den sista frågan på exakt ett blad, i båda.
      const tva = (metod.ramar?.ramar ?? []).filter((r) => /^Två lösningar: /.test(String(r.rubrik)) && r.listor?.[1]?.rubrik === 'Frågorna');
      if (tva.length) {
        const norm = (s) => String(s).normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
        const nycklar = tva.map((r) => ({ rubrik: r.rubrik, delar: [norm(r.listor[0].rubrik), norm(String(r.listor[1].rader.at(-1)[0]).replace(/^\d+\.\s*/, ''))] }));
        for (const [sidor, var_] of [[(() => { try { return tryckSidor(); } catch { return undefined; } })(), tryckNamn], [wordSidor, wordNamn]]) {
          if (!sidor) continue;
          const ns = sidor.map(norm);
          const inteEn = nycklar.filter((k) => ns.filter((s) => k.delar.every((x) => s.includes(x))).length !== 1).map((k) => k.rubrik);
          inteEn.length ? nej(`${var_}: ${inteEn.length} av ${tva.length} blad Två lösningar står inte hela på ett blad (${inteEn.slice(0, 3).join('; ')}${inteEn.length > 3 ? ' …' : ''})`) : ok(`${var_}: ${tva.length} blad Två lösningar, ett helt blad var`);
        }
      }
      // Lösningsförslagen (src/lib/problemform.ts, K-423; Niclas 2026-10-18: "De ska alltid vara en A4a var"): titeln, svaret
      // och rutans sista punkt på exakt ett blad, i båda. Titeln står också på problemets sida, lärarens sida och Två
      // lösningar, men svaret och rutan bara på lösningsförslaget.
      const lfRamar = (metod.ramar?.ramar ?? []).filter((r) => /^Lösningsförslag: [^,]+, problem \d+, .+$/.test(String(r.rubrik)));
      const lfRuta = (metod.ramar?.ramar ?? []).find((r) => /^Lösningsförslagen: /.test(String(r.rubrik)));
      if (lfRamar.length && lfRuta) {
        const norm = (s) => String(s).normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
        const sistaPunkt = norm(lfRuta.delar?.[0]?.falt?.at(-1)?.text ?? '');
        const nycklar = lfRamar.map((r) => {
          const titel = String(r.rubrik).replace(/^Lösningsförslag: [^,]+, problem \d+, /, '');
          const svaret = r.delar?.find((x) => x.rubrik === 'Svaret')?.falt?.find((f) => f.rubrik === 'Svaret')?.text ?? '';
          return { rubrik: r.rubrik, delar: [norm(titel), norm(svaret), sistaPunkt] };
        });
        for (const [sidor, var_] of [[(() => { try { return tryckSidor(); } catch { return undefined; } })(), tryckNamn], [wordSidor, wordNamn]]) {
          if (!sidor) continue;
          const ns = sidor.map(norm);
          const inteEn = nycklar.filter((k) => ns.filter((s) => k.delar.every((x) => s.includes(x))).length !== 1).map((k) => k.rubrik);
          inteEn.length ? nej(`${var_}: ${inteEn.length} av ${lfRamar.length} lösningsförslag står inte hela på ett blad (${inteEn.slice(0, 3).join('; ')}${inteEn.length > 3 ? ' …' : ''})`) : ok(`${var_}: ${lfRamar.length} lösningsförslag, ett helt blad var`);
        }
      }
      if (metod.film) {
        const sista = metod.film.stillbilder[3].text;
        const sida1 = (pdf) => execFileSync('pdftotext', ['-enc', 'UTF-8', '-f', '1', '-l', '1', pdf, '-'], { encoding: 'utf8' }).replace(/\s+/g, ' ');
        try {
          sida1(join(mapp, 'utskrift.pdf')).includes(sista) ? ok('utskriften: huvudfilmens fyra stillbilder står på sidan 1') : nej(`utskriften: huvudfilmens stillbilder ryms inte på sidan 1 (”${sista}” står inte där); korta faktarutans Material eller ingressen`);
        } catch { console.log('  obs  pdftotext saknas, filmens stillbilder i utskriften är inte prövade'); }
        if (wordSidor) (wordSidor[0] ?? '').includes(sista) ? ok('Word: huvudfilmens fyra stillbilder står på sidan 1') : nej(`Word: huvudfilmens stillbilder ryms inte på sidan 1 (”${sista}” står inte där); korta faktarutans Material eller ingressen`);
      }
      // En sida i Word med bara sidhuvud och sidfot (granskningen 2026-09-30: tomma sidor efter mattorna, när elevens
      // typsnitt gav raderna dubbel höjd): texten utan raderna med adressen och sidnumret är tom.
      if (wordSidor) {
        const tomma = wordSidor.map((t, i) => [i + 1, t.split(metod.titel).join('').replace(/niclasfohlin\.se\S*/g, '').replace(/Sida \d+ av \d+/g, '').replace(/Niclas Fohlin|Mall|Lathund/gi, '').replace(/[\s·©]/g, '')]).filter(([i, t]) => !t && i < wordSidor.length).map(([i]) => i);
        // Ett blad i formen sida med bara ett textfält, utan titel, ruta att rita i och namnrad, är bara rader att skriva på
        // (Min bok: fler rader i Skrivkurs: gemensam berättelseram, 2026-10-10): sidaInnehall i metoddocx.ts ritar
        // textfältet utan etikett, och sidan har ingen text i Word. Så många sidor får vara utan.
        const radblad = (metod.ramar?.ramar ?? []).filter((r) => {
          const falt = r.delar.filter((del) => !/^Till läraren$/i.test(del.rubrik.trim())).flatMap((del) => del.falt);
          return r.sagoform?.form === 'sida' && !r.huvud?.length && falt.length === 1 && !/titel|rita|bild/i.test(falt[0].rubrik);
        }).length;
        // Ett blad som är en bild över hela sidan (en bild På bordet vars rubrik börjar med "Blad: ", src/lib/pabordet.ts)
        // har all sin text ritad i bilden, så sidan har ingen text i Word utom upphovet. Så många sidor till får vara utan.
        const bildblad = (metod.pabordet ?? []).filter((b) => /^Blad: /.test(String(b.rubrik ?? ''))).length;
        tomma.length > radblad + bildblad ? nej(`Word: sidan ${tomma.join(', ')} har bara sidhuvud och sidfot${radblad + bildblad ? ` (${radblad + bildblad} blad utan text väntas)` : ''}`)
          : ok(`Word: ${wordSidor.length - 1} sidor, ingen tom${tomma.length ? ` (sidan ${tomma.join(', ')} är ${bildblad ? 'blad utan text' : 'ett blad med bara rader'})` : ''}`);
      }
      // Läskorten (K-063): varje lästräningstext är ett A4 med båda korten, med stöd och utan stöd, som i Word. Står
      // korten på var sin sida har texten eller utskriftens mått vuxit (Upprepad läsning 2026-09-27: en marginal på 1 em
      // under varje mening gav 16 sidor i stället för 8).
      const laskort = (metod.ramar?.ramar ?? []).flatMap((r) => r.listor ?? []).filter((l) => (l.rader ?? []).some((r) => r.some((c) => String(c).includes('‿'))));
      if (laskort.length) {
        try {
          const sidor = execFileSync('pdftotext', ['-enc', 'UTF-8', join(mapp, 'utskrift.pdf'), '-'], { encoding: 'utf8' }).split('\f').map((s) => s.replace(/\s+/g, ' '));
          const isar = laskort.map((l) => (l.rubrik ?? '').match(/^\d+/)?.[0]).filter((nr) => nr && !sidor.some((s) => s.includes(`Lästräningstext ${nr} · med stöd`) && s.includes(`Lästräningstext ${nr} · utan stöd`)));
          isar.length ? nej(`läskorten för text ${isar.join(', ')} står på var sin sida i utskriften; varje text ska vara ett A4 med båda korten`) : ok(`utskriften: ${laskort.length} lästräningstexter, båda korten på samma sida`);
          if (wordSidor) {
            const isarW = laskort.map((l) => (l.rubrik ?? '').match(/^\d+/)?.[0]).filter((nr) => nr && !wordSidor.some((s) => s.includes(`Lästräningstext ${nr} · med stöd`) && s.includes(`Lästräningstext ${nr} · utan stöd`)));
            isarW.length ? nej(`Word: läskorten för text ${isarW.join(', ')} står på var sin sida; varje text ska vara ett A4 med båda korten`) : ok(`Word: ${laskort.length} lästräningstexter, båda korten på samma sida`);
          }
        } catch { console.log('  obs  pdftotext saknas, läskortens sidor i utskriften är inte prövade'); }
      }
      // Boksidorna (lästexterna, K-148; Niclas 2026-10-01: "En text per sida ska det vara. Så se till att inte blir något
      // knas. Varje text ska kunna skrivas ut så."): varje lästext står på en egen sida, med titeln, slutet av texten och
      // den sista frågan, i utskriften och i Word. Växer en text över sidan står slutet på nästa, och provet stannar; två
      // texter på samma sida stoppar också. Lästexten känns igen som i src/lib/ramform.ts (lastexter).
      const lastexter = (metod.ramar?.ramar ?? []).filter((ram) => {
        const m = String(ram.rubrik ?? '').match(/^([^,:]+), ([^:]+): (.+)$/);
        const [text, fragor] = ram.listor ?? [];
        return !!m && (ram.listor ?? []).length === 2 && text.rubrik === m[3] && fragor.rubrik === 'Frågorna' && !text.kolumner && !fragor.kolumner && !ram.huvud && !ram.oversikt;
      });
      if (lastexter.length) {
        const norm = (s) => String(s).normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
        // Textens och den sista frågans sista ord, vart för sig: en kort text slutar i raden under anfanget, och pdftotext
        // läser då ut den raden före resten (Saga A om räven i Skrivkurs: sagoboken, 2026-10-02), så att ett svep över de
        // sista tecknen inte hittas fast texten står hel på sidan.
        // Den sista frågan står dessutom hel, i följd: en veckas sida som nämner texten och dess personer har annars alla
        // de korta orden (Kaninen i gympapåsen i Texttyp: Berättande text, 2026-10-09, där veckans sida räknades som en
        // andra sida med texten).
        const sistaOrd = (s) => String(s).split(/\s+/).map(norm).filter(Boolean).slice(-6);
        // Problemets sida (src/lib/problemform.ts) har frågan i en ruta som heter Frågan eller Frågorna; lärarens sida till
        // problemet har samma problem och frågor överst, så rutans namn före den första frågan skiljer bladen åt.
        const arProblemsida = (ram) => /^[^,:]+, problem\b/i.test(String(ram.rubrik)) && (metod.pabordet ?? []).some((b) => b.efter === `ram: ${ram.rubrik}`);
        const nycklar = lastexter.map((ram) => {
          const [text, fragor] = ram.listor;
          const forsta = String(fragor.rader[0][0]).replace(/^\d+\.\s*/, '');
          const ruta = arProblemsida(ram) ? [norm(fragor.rader.length > 1 ? `Frågorna 1. ${forsta}` : `Frågan ${forsta}`)] : [];
          return { rubrik: ram.rubrik, delar: [norm(text.rubrik), ...sistaOrd(text.rader.at(-1)[0]), ...sistaOrd(fragor.rader.at(-1)[0]), norm(String(fragor.rader.at(-1)[0]).replace(/^\d+\.\s*/, '')), ...ruta] };
        });
        const prova = (sidor, var_) => {
          const ns = sidor.map(norm);
          const paSida = ns.map((s) => nycklar.filter((k) => k.delar.every((x) => s.includes(x))));
          const inteEn = nycklar.filter((k) => paSida.filter((p) => p.includes(k)).length !== 1).map((k) => k.rubrik);
          const delade = paSida.map((p, i) => [i + 1, p]).filter(([, p]) => p.length > 1).map(([i]) => i);
          if (inteEn.length) nej(`${var_}: ${inteEn.length} lästexter står inte hela på en egen sida (${inteEn.slice(0, 4).join('; ')}${inteEn.length > 4 ? ' …' : ''}); varje text ska vara ett A4`);
          else if (delade.length) nej(`${var_}: två lästexter på samma sida (sidan ${delade.join(', ')})`);
          else ok(`${var_}: ${lastexter.length} lästexter, en hel sida var`);
        };
        try { prova(tryckSidor(), tryckNamn); } catch { console.log('  obs  pdftotext saknas, boksidorna i utskriften är inte prövade'); }
        if (wordSidor) prova(wordSidor, wordNamn);
      }
      // Lärarens sidor (riggens ramar som heter Lärarens sida): varje sida står hel på ett blad, med rubriken och det sista
      // fältet på samma sida, i utskriften och i Word (granskningen 2026-10-01: i utskriften delades de på två eller tre).
      const lararsidor = (metod.ramar?.ramar ?? []).filter((ram) => /^Lärarens sida\b/.test(String(ram.rubrik ?? '')) && ram.delar?.length);
      if (lararsidor.length) {
        const norm = (s) => String(s).normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
        // En lärarsida med en bild vid en av sina delar (del: <rubrik>, som rutan för modellpasset med bilden Ett möjligt
        // resultat i Faktatextsamtal i grupp) är två sidor: rutan med bilden börjar på en ny sida. Då ska rubriken stå på en
        // sida och det sista fältet på samma sida eller nästa.
        const medBild = (ram) => ram.delar.some((del) => (metod.pabordet ?? []).some((b) => b.efter === `del: ${del.rubrik}`));
        const nycklar = lararsidor.map((ram) => ({ rubrik: ram.rubrik, tva: medBild(ram), delar: [norm(ram.rubrik), norm(ram.delar.at(-1).falt.at(-1).text).slice(-40)] }));
        const prova = (sidor, var_) => {
          const ns = sidor.map(norm);
          // Rubriken står också efter rutans namn på den andra sidan i utskriften (· Lärarens sida: …), så sidan räknas
          // från där rubriken först står, och det sista fältet ska stå på en enda sida.
          const hel = (k) => {
            if (!k.tva) return ns.filter((s) => k.delar.every((x) => s.includes(x))).length === 1;
            const forst = ns.findIndex((s) => s.includes(k.delar[0]));
            const sist = ns.map((s, i) => (s.includes(k.delar[1]) ? i : -1)).filter((i) => i >= 0);
            return forst >= 0 && sist.length === 1 && (sist[0] === forst || sist[0] === forst + 1);
          };
          const inteEn = nycklar.filter((k) => !hel(k)).map((k) => k.rubrik);
          inteEn.length ? nej(`${var_}: ${inteEn.length} av ${lararsidor.length} lärarsidor står inte hela på ett blad, eller på två i följd när sidan har en bild vid en del (${inteEn.slice(0, 3).join('; ')}${inteEn.length > 3 ? ' …' : ''})`) : ok(`${var_}: ${lararsidor.length} lärarsidor, ${nycklar.some((k) => k.tva) ? 'hela på ett blad eller två i följd' : 'ett helt blad var'}`);
        };
        try { prova(tryckSidor(), tryckNamn); } catch { console.log('  obs  pdftotext saknas, lärarsidorna i utskriften är inte prövade'); }
        if (wordSidor) prova(wordSidor, wordNamn);
      }
  console.log('       Läs bilderna som en lärare som ska köra passet i morgon: fet stil betyder rubrik, inget bryts så att det läses fel,');
  console.log('       likvärdiga saker ser likadana ut, det läraren behöver kommer först. Dela höga bilder i bitar innan du läser dem.');
      if (metod.lathund) {
        const lurl = `${url}/lathund`;
        bild(lurl, 'lathund-desktop.png');
        bild(lurl, 'lathund-mobil.png', ['--mobil']);
        tryck(lurl, 'lathund-utskrift.pdf');
        try {
          const info = execFileSync('pdfinfo', [join(mapp, 'lathund-utskrift.pdf')], { encoding: 'utf8' });
          const sidor = Number((info.match(/Pages:\s+(\d+)/) || [])[1]);
          sidor === 4 ? ok('lathundens utskrift är fyra sidor') : nej(`lathundens utskrift är ${sidor} sidor, ska vara fyra`);
        } catch { console.log('  obs  pdfinfo saknas, sidantalet i lathund-utskrift.pdf är inte räknat'); }
      }
    } catch (e) {
      nej(`skärmbilderna misslyckades: ${e.message}`);
    } finally {
      // Förhandsservern startas via ett skal, så hela trädet stängs.
      try { execFileSync('taskkill', ['/F', '/T', '/PID', String(server.pid)], { stdio: 'ignore' }); } catch { server.kill(); }
    }
  }
}

console.log(fel.length ? `\n${fel.length} fel.` : '\nAllt ok.');
process.exit(fel.length ? 1 : 0);
