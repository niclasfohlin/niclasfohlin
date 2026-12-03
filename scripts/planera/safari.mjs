// Planera i WebKit, Safaris motor, som en iPhone 13 (Planera 1.0, 2026-12-03; modulprovet i scripts/planera/modulprov.mjs kör
// det): planen görs, följs, laddas ner, öppnas i en tom webbläsare, listas i appen, packas som zip och öppnas igen, och Lär dig
// metoden gör samma sak. Sidorna serveras ur repots dist. Playwright med WebKit ligger utanför repot, i PLAYWRIGHT_DIR eller i
// planera-playwright bredvid repot, eftersom sajten inte behöver det; hur det installeras står i PLANERA.md under Modulprovet.
//
//   node scripts/planera/safari.mjs [<ut>]      bilderna och resultat.json i <ut>; förval underlag/prov/modulprov/safari
import http from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const rot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const pw = [process.env.PLAYWRIGHT_DIR, join(rot, '..', 'planera-playwright')].find((m) => m && existsSync(join(m, 'node_modules', 'playwright')));
if (!pw) { console.error('safari: Playwright med WebKit saknas (PLANERA.md under Modulprovet).'); process.exit(2); }
const playwright = await import(pathToFileURL(join(pw, 'node_modules', 'playwright', 'index.mjs')).href);
const { webkit, devices } = playwright.webkit ? playwright : playwright.default;
const dist = join(rot, 'dist');
const ut = process.argv[2] ?? join(rot, 'underlag', 'prov', 'modulprov', 'safari');
mkdirSync(ut, { recursive: true });
const TYPER = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.woff': 'font/woff', '.pdf': 'application/pdf', '.ico': 'image/x-icon', '.xml': 'application/xml', '.txt': 'text/plain', '.mp4': 'video/mp4' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let fil = join(dist, p);
  if (existsSync(fil) && statSync(fil).isDirectory()) fil = join(fil, 'index.html');
  if (!existsSync(fil) && existsSync(`${fil}.html`)) fil = `${fil}.html`;
  if (!existsSync(fil)) { res.writeHead(404); res.end('saknas'); return; }
  res.writeHead(200, { 'Content-Type': TYPER[extname(fil)] ?? 'application/octet-stream' });
  res.end(readFileSync(fil));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const bas = `http://127.0.0.1:${server.address().port}`;

const browser = await webkit.launch();
const resultat = [];
const fel = [];
const sant = (namn, ok, belagg) => { resultat.push({ namn, ok: !!ok, ...(ok ? {} : { belagg }) }); console.log(`${ok ? 'ok  ' : 'FEL '} ${namn}${ok ? '' : `  ${JSON.stringify(belagg)?.slice(0, 400)}`}`); };
const iphone = devices['iPhone 13'];
const NU = new Date('2026-11-18T10:00:00+01:00');
async function webblasare(namn) {
  const ctx = await browser.newContext({ ...iphone, acceptDownloads: true, locale: 'sv-SE', timezoneId: 'Europe/Stockholm' });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(NU);
  page.on('pageerror', (e) => fel.push(`${namn}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|goatcounter|Failed to load resource/i.test(m.text())) fel.push(`${namn} (konsolen): ${m.text()}`); });
  return { ctx, page };
}
const vanta = (ms) => new Promise((r) => setTimeout(r, ms));
const lagrade = (page) => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('insatser') ?? 'null'); } catch { return 'oläsbar'; } });
const klicka = (page, sel) => page.evaluate((s) => { const el = document.querySelector(s); if (!el) return false; el.click(); return true; }, sel);
const hamta = async (page, sel, namn) => {
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), klicka(page, sel)]);
  const fil = join(ut, namn ?? dl.suggestedFilename());
  await dl.saveAs(fil);
  return { fil, namn: dl.suggestedFilename() };
};
const rullarISidled = (page) => page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
const besked = (page, id = 'pl-toast') => page.evaluate((i) => { const t = document.getElementById(i); return t && !t.hidden ? t.textContent.replace(/\s+/g, ' ').trim() : ''; }, id);

try {
  // 1. Planera insatsen i Textsamtal i grupp: spara, följ, elever, bock, ladda ner, kalendern och sammanställningen.
  const A = await webblasare('A');
  const PLAN = `${bas}/stodundervisning/textsamtal-i-grupp/planera`;
  await A.page.goto(PLAN);
  await vanta(800);
  sant('planera: sidan rullar inte i sidled i iPhone 13', !(await rullarISidled(A.page)));
  await A.page.screenshot({ path: join(ut, '1-planera.png'), fullPage: false });
  await klicka(A.page, '#pl-spara');
  await vanta(500);
  const l1 = await lagrade(A.page);
  sant('planera: planen sparas i Safaris lagring', l1?.v === 6 && l1.planer?.length === 1, l1);
  sant('planera: beskedet säger att planen är sparad', (await besked(A.page)).includes('Planen är sparad'), await besked(A.page));
  await A.page.evaluate(() => { const f = document.getElementById('pl-folj'); if (f && !f.checked) f.click(); });
  await vanta(400);
  await A.page.evaluate(() => { const t = document.getElementById('pl-elever'); t.value = 'Ali\nBea'; t.dispatchEvent(new Event('input', { bubbles: true })); t.dispatchEvent(new Event('change', { bubbles: true })); t.dispatchEvent(new FocusEvent('blur')); });
  await vanta(800);
  const bockad = await klicka(A.page, '[data-bock="2026-11-18"]');
  await vanta(500);
  const l2 = await lagrade(A.page);
  sant('planera: Följ insatsen, eleverna och dagens bock sparas', l2?.planer?.[0]?.folj === true && l2.planer[0].foljd?.elever?.length === 2 && (!bockad || l2.planer[0].foljd?.gjorda?.includes('2026-11-18')), { bockad, foljd: l2?.planer?.[0]?.foljd });
  await A.page.reload();
  await vanta(800);
  const l3 = await lagrade(A.page);
  sant('planera: allt står kvar efter omladdning', JSON.stringify(l3?.planer?.[0]?.foljd) === JSON.stringify(l2?.planer?.[0]?.foljd), l3?.planer?.[0]?.foljd);
  const planfil = await hamta(A.page, '#pl-kopia-spara', 'plan.json');
  const fil = JSON.parse(readFileSync(planfil.fil, 'utf8'));
  sant('planera: Ladda ner planen ger en plan i format 6 med det som förts in', fil.typ === 'planera-insatsen' && fil.v === 6 && fil.plan?.foljd?.elever?.length === 2 && planfil.namn.endsWith('.json'), { namn: planfil.namn, v: fil.v, typ: fil.typ });
  await A.page.evaluate(() => { const k = document.getElementById('pl-kalender'); if (k) k.hidden = false; });
  const ics = await hamta(A.page, '#pl-kalender', 'kalender.ics');
  const icsText = readFileSync(ics.fil, 'utf8');
  sant('planera: kalenderfilen laddas ner och är en kalender', icsText.startsWith('BEGIN:VCALENDAR') && (icsText.match(/BEGIN:VEVENT/g) ?? []).length >= 6 && ics.namn.endsWith('.ics'), icsText.slice(0, 120));
  // Sammanställningen som pdf, ur provfilen som 1.0 skrev (avslutet, skattningarna och utvärderingen), efter insatsen.
  {
    const H = await webblasare('H');
    await H.page.clock.setFixedTime(new Date('2026-12-10T10:00:00+01:00'));
    const lagring = readFileSync('C:/niclasfohlin.se/niclasfohlin-site-starter/scripts/planera/filer/lagring-1.0.0.json', 'utf8');
    const v100 = JSON.parse(lagring).planer.find((x) => x.id === 'ver100');
    await H.page.goto(PLAN);
    await H.page.evaluate((l) => localStorage.setItem('insatser', l), lagring);
    await H.page.goto(`${PLAN}#${v100.val}&p=ver100`);
    await vanta(1000);
    await klicka(H.page, '#pl-veckan .pl-remsa [data-vy="efter"]');
    await vanta(600);
    const harPdf = await H.page.evaluate(() => !!document.querySelector('#pl-samman [data-gruppdf]'));
    if (harPdf) {
      const pdf = await hamta(H.page, '#pl-samman [data-gruppdf]', 'samman.pdf');
      const b = readFileSync(pdf.fil);
      sant('planera: sammanställningen som pdf laddas ner', b.subarray(0, 5).toString() === '%PDF-' && b.length > 5000 && pdf.namn.endsWith('.pdf'), { namn: pdf.namn, storlek: b.length });
      const elev = await H.page.evaluate(() => !!document.querySelector('#pl-samman [data-elevpdf]'));
      if (elev) { const ep = await hamta(H.page, '#pl-samman [data-elevpdf]', 'elev.pdf'); sant('planera: elevens pdf laddas ner', readFileSync(ep.fil).subarray(0, 5).toString() === '%PDF-', ep.namn); }
    } else sant('planera: knappen för sammanställningen som pdf finns efter insatsen', false, await H.page.evaluate(() => document.getElementById('pl-samman')?.outerHTML.slice(0, 300) ?? 'ingen ruta'));
    await H.page.screenshot({ path: join(ut, '2b-efter.png'), fullPage: false });
  }
  await A.page.screenshot({ path: join(ut, '2-planera-foljd.png'), fullPage: false });

  // 2. En tom Safari öppnar filen: planen och det som förts in kommer med.
  const B = await webblasare('B');
  await B.page.goto(PLAN);
  await vanta(600);
  await B.page.setInputFiles('#pl-kopia-fil', planfil.fil);
  await vanta(1200);
  const lb = await lagrade(B.page);
  sant('en tom Safari öppnar planens fil med allt som förts in', lb?.planer?.length === 1 && lb.planer[0].id === fil.plan.id && JSON.stringify(lb.planer[0].foljd) === JSON.stringify(fil.plan.foljd), { b: lb?.planer?.map((p) => p.id), besked: await besked(B.page) });
  sant('beskedet efter filen', (await besked(B.page)).length > 0, await besked(B.page));
  await B.page.screenshot({ path: join(ut, '3-oppnad.png'), fullPage: false });

  // 3. Appen: listan, Ladda ner planer som zip och Öppna planer i en tom Safari.
  await A.page.goto(`${bas}/app`);
  await vanta(800);
  sant('appen: sidan rullar inte i sidled', !(await rullarISidled(A.page)));
  const appText = await A.page.evaluate(() => document.body.innerText);
  sant('appen: planen står i listan', /Textsamtal i grupp/.test(appText), appText.slice(0, 300));
  await A.page.screenshot({ path: join(ut, '4-appen.png'), fullPage: false });
  const zip = await hamta(A.page, '[data-alla-ner]', 'planer.zip');
  const zb = readFileSync(zip.fil);
  sant('appen: Ladda ner planer ger en zip', zb.subarray(0, 2).toString() === 'PK' && zip.namn.endsWith('.zip'), { namn: zip.namn, storlek: zb.length });
  const D = await webblasare('D');
  await D.page.goto(`${bas}/app`);
  await vanta(600);
  await D.page.setInputFiles('[data-alla-oppna]', zip.fil);
  await vanta(1500);
  const ld = await lagrade(D.page);
  sant('appen: en tom Safari öppnar zip-filen med planen och det som förts in', ld?.planer?.length === 1 && JSON.stringify(ld.planer[0].foljd) === JSON.stringify(l3?.planer?.[0]?.foljd), ld?.planer?.map((p) => p.id));
  sant('appen: listan visar planen efter zip-filen', /Textsamtal i grupp/.test(await D.page.evaluate(() => document.body.innerText)));

  // 4. Lär dig metoden i Explicit undervisning: planen, nedladdningen och filen i en tom Safari.
  const E = await webblasare('E');
  const LD = `${bas}/metoder/explicit-undervisning/lar-dig`;
  await E.page.goto(LD);
  await vanta(800);
  sant('Lär dig metoden: sidan rullar inte i sidled', !(await rullarISidled(E.page)));
  if (!(await klicka(E.page, '#ld-vyn [data-spara]'))) { await klicka(E.page, '#ld-remsa [data-vy="fore"]'); await vanta(300); await klicka(E.page, '#ld-vyn [data-spara]'); }
  await vanta(600);
  const lE = await lagrade(E.page);
  sant('Lär dig metoden: Spara planen sparar i Safaris lagring', lE?.planer?.some((p) => p.samling === 'metoder'), lE);
  await E.page.screenshot({ path: join(ut, '5-lardig.png'), fullPage: false });
  const ldNer = await E.page.evaluate(() => { const b = document.getElementById('ld-ladda-ner'); return !!b && b.checkVisibility(); });
  if (ldNer) {
    const ldFil = await hamta(E.page, '#ld-ladda-ner', 'lardig.json');
    const lf = JSON.parse(readFileSync(ldFil.fil, 'utf8'));
    sant('Lär dig metoden: Ladda ner planen ger en plan i format 6', lf.typ === 'planera-insatsen' && lf.v === 6 && lf.plan?.samling === 'metoder', { v: lf.v, samling: lf.plan?.samling });
    const F = await webblasare('F');
    await F.page.goto(LD);
    await vanta(600);
    await F.page.setInputFiles('#ld-fil', ldFil.fil);
    await vanta(1200);
    const lff = await lagrade(F.page);
    sant('Lär dig metoden: en tom Safari öppnar filen', lff?.planer?.some((p) => p.id === lf.plan.id), lff?.planer?.map((p) => p.id));
  } else sant('Lär dig metoden: Ladda ner planen syns efter första trycket', false, 'knappen syns inte');

  // 5. En lagring som inte går att läsa, som när Safari har rensat halvvägs: sidan stannar inte och säger det.
  const G = await webblasare('G');
  await G.page.goto(PLAN);
  await G.page.evaluate(() => localStorage.setItem('insatser', '{trasig'));
  await G.page.reload();
  await vanta(800);
  sant('en oläsbar lagring får inte sidan att stanna', !fel.some((x) => x.startsWith('G:')) && (await G.page.evaluate(() => !!document.getElementById('pl-spara'))), fel.filter((x) => x.startsWith('G:')));
} catch (e) {
  fel.push(`provet: ${e.stack ?? e}`);
}
sant('inga fel i sidornas skript i Safaris motor', !fel.length, fel);
writeFileSync(join(ut, 'resultat.json'), JSON.stringify({ webkit: browser.version(), resultat, fel }, null, 1));
console.log(`WebKit ${browser.version()}: ${resultat.filter((r) => r.ok).length} av ${resultat.length} ok`);
await browser.close();
server.close();
process.exit(resultat.every((r) => r.ok) ? 0 : 1);
