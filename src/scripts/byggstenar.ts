// Byggstenarna i planens sidor (K-630; underlag/prov/metoder/PLANERA-LAGRET.md under Rot och lager): det som Planera insatsen
// (src/scripts/planera.ts) och Lär dig metoden (src/scripts/lardig.ts) ritar och binder lika, så att det står på ett ställe
// och inte glider isär (Niclas 2026-10-30: "Den modulen ska vara clean och aldrig ha flera saker som räknar på en och samma
// sak"). Här räknas inget: det som räknas och de texter som visas på flera ställen står i standarden
// (src/lib/standard/plan.js), och det som sparas i src/scripts/insatser-lagring.ts. Varje sida anropar byggstenen med sina
// egna element och ord.
import { ANLEDNINGENS_LANGD, AVSLUTETS_ANLEDNINGAR, PLANERA, RADET_I_FOLJD, esc, isoVecka, kalendervecka, kapaVidOrd, kalenderveckaUtskriven, lovetLast, sistaInfort, PLANKNAPPAR, skolveckansDagar, stor, taBortFragan, utanFogar, veckonyckel } from '../lib/standard/index.js';
import { APPENS_PLANER, BESKEDETS_NYCKEL, ersattaPlaner, filenErsatterNyare, filensFraga, horTill, lagringenArNyare, lasPlaner, LISTANS_KNAPPAR, laggTillbaka, NYARE_SEDAN, NYARE_VERSION, oppnaPaSinSida, planfilen, somLagrad, taBortPlanen, UTAN_SIDA, planensInnehall, planenUrFaltet, PLANEN_SOM_FIL, STATUSNAMN, type Samling, type SparadPlan, type Status } from './insatser-lagring.ts';
import { laddaNer } from './skattning.ts';
import { iAppen, vagenUt, webblasaren, webblasarensBesked } from './webblasaren.ts';

/**
 * Ett tryck som tar bort något frågar först i sidan, med Avbryt förvalt (Niclas 2026-10-24: "med någon spärr för misstryck"),
 * och det borttagna går att ångra efteråt, i båda lagren (K-851: Lär dig metoden tog bort planen utan fråga).
 */
export function fragaForst(knapp: HTMLElement, fraga: string, ja: string, gor: () => void) {
  if (knapp.nextElementSibling?.classList.contains('pl-fraga-forst')) return;
  const ruta = document.createElement('div');
  ruta.className = 'pl-fraga-forst';
  // En fråga som läraren svarar på, som beskedet inte täcker (beskedet nedan).
  ruta.dataset.fraga = '';
  ruta.setAttribute('role', 'group');
  ruta.setAttribute('aria-label', fraga);
  ruta.innerHTML = `<p>${esc(fraga)}</p><p class="pl-andra-knappar"><button type="button" class="knapp liten pl-farlig" data-ja>${esc(ja)}</button><button type="button" class="knapp sekundar liten" data-nej>Avbryt</button></p>`;
  knapp.hidden = true;
  knapp.after(ruta);
  ruta.querySelector<HTMLButtonElement>('[data-nej]')!.focus();
  ruta.addEventListener('click', (e) => {
    const b = (e.target as Element).closest('button');
    if (!b) return;
    ruta.remove();
    knapp.hidden = false;
    if (b.hasAttribute('data-ja')) gor(); else knapp.focus();
  });
}

/**
 * Planen ur filfältet Öppna en nedladdad plan, hela vägen, en rot för båda lagren (rotprovet inför Planera 1.0, nr 11: flödet
 * stod i två uppsättningar, och frågan före en äldre fil var en ruta med Avbryt i Planera insatsen och ett besked som gick bort
 * efter en stund i Lär dig metoden). Roten läser filen (planenUrFaltet), öppnar en plan för en annan sida där (oppnaPaSinSida),
 * frågar före en fil som är äldre än planen här, med Avbryt förvalt (filenErsatterNyare, filensFraga och fragaForst), och säger
 * när planen inte gick att spara. Sidan ger sina egna delar: fore sparar det som väntar, forbered gör planen ur filen till
 * sidans, som kopian av datumen ur valen, finns är planen som filen skulle ersätta, och oppna sparar och visar planen och
 * säger om det gick.
 */
export async function oppnaPlanenUrFaltet(e: Event, o: { samling: Samling; metod: string; visaBesked: ReturnType<typeof beskedet>; fore?: () => void; forbered: (p: SparadPlan) => void; finns: (p: SparadPlan) => SparadPlan | undefined; oppna: (p: SparadPlan, varningar: string[], finns: SparadPlan | undefined) => boolean }) {
  const vid = (e.target as HTMLElement).closest('label') as HTMLElement;
  const last = await planenUrFaltet(e, BESKEDETS_NYCKEL[o.samling], o.samling, o.visaBesked);
  if (!last) return;
  const p = last.plan, har = horTill(p, o.samling, o.metod);
  o.fore?.();
  if (har) o.forbered(p);
  const finns = har ? o.finns(p) : lasPlaner().planer.find((x) => x.id === p.id);
  // Samma plan som är sparad här med samma innehåll skrivs inte, och sidan står kvar där läraren är och säger det, som appen
  // (Fable 2026-12-03, slutrundan P3: sidan sa att planen var öppnad och visade en annan vecka). En plan ur en länk som inte är
  // sparad sparas ur filen som förut.
  const sparad = lasPlaner().planer.find((x) => x.id === p.id);
  if (har && finns && sparad && [finns, sparad].every((x) => planensInnehall(x) === planensInnehall(p))) { o.visaBesked(PLANEN_SOM_FIL.oforandrad); return; }
  const oppna = async () => {
    const r = har ? o.oppna(p, last.varningar, finns) : await oppnaPaSinSida(p, last.varningar);
    if (r === 'utan sida') { o.visaBesked(`${UTAN_SIDA} ${LISTANS_KNAPPAR.laddaNer}, under Dina insatser.`); return; }
    if (r) return;
    if (lagringenArNyare()) o.visaBesked(`${PLANEN_SOM_FIL.inteOppnad} ${NYARE_VERSION}`, { text: 'Ladda om sidan', gor: () => location.reload(), kvar: true });
    else o.visaBesked(PLANEN_SOM_FIL.gickInte);
  };
  if (finns && filenErsatterNyare(finns, p)) fragaForst(vid, filensFraga(finns, p), PLANEN_SOM_FIL.ersatt, () => void oppna());
  else await oppna();
}

/**
 * Ladda ner planen, en väg för båda lagren (Fable 2026-12-03, slutrundan: stegen stod likadant i båda lagren). En nyare version
 * har sparat planerna: sidan säger det och laddar inget, så att filen får allt efter omladdningen (K-851, Codex A2). Annars får
 * planen dagens kopia och sparas med flikens minne, så att filen får det en annan flik har sparat sedan (Codex A4), och filen har
 * tiden då innehållet senast ändrades och inte nedladdningens (somLagrad; Fable, slutrundan P1). Sidan ger sitt eget: beskedet om
 * den nyare versionen, hur planen sparas och läses, filens namn, och det som ritas och sägs efter.
 */
export function laddaNerPlanen(aktiv: { kopia?: string }, idag: string, o: { nyare: (text: string) => void; spara: () => void; sparad: () => SparadPlan; filnamn: string; klar: () => void }) {
  if (lagringenArNyare()) { o.nyare(NYARE_VERSION); return; }
  aktiv.kopia = idag;
  o.spara();
  laddaNer(new Blob([planfilen(somLagrad(o.sparad()), PLANERA.version)], { type: 'application/json' }), o.filnamn);
  o.klar();
}

/**
 * Ta bort planen, en väg för båda lagren: frågan före, med det som är infört, den senaste nedladdningen och om planen är ändrad
 * efter den (taBortFragan; Fable 2026-12-03, slutrundan P3), och beskedet med Ångra, som står kvar tills läraren stänger det
 * (samma runda: det försvann efter åtta sekunder). Ångra lägger aldrig en äldre plan över en nyare med samma id, som en annan
 * flik har öppnat ur en fil sedan (laggTillbaka; K-851, Codex A5). Sidan ger sitt eget: det som görs före, planen som den är
 * på sidan, hur sidan ritas efter, och vad den säger när det inte gick.
 */
export function taBortMedAngra(knapp: HTMLElement, o: { plan: { id: string; kopia?: string }; medInfort: boolean; visaBesked: ReturnType<typeof beskedet>; fore?: () => void; sparad: () => SparadPlan; fel: () => void; borttagen: () => void; tillbaka: (p: SparadPlan) => void; angraFel: () => void }) {
  fragaForst(knapp, taBortFragan(o.medInfort, o.plan.kopia, lasPlaner().planer.find((x) => x.id === o.plan.id)?.andrad), 'Ta bort planen', () => {
    o.fore?.();
    const borttagen = lasPlaner().planer.find((x) => x.id === o.plan.id) ?? o.sparad();
    if (!taBortPlanen(o.plan.id)) { o.fel(); return; }
    o.borttagen();
    o.visaBesked(PLANEN_SOM_FIL.borttagen, { text: 'Ångra', kvar: true, gor: () => {
      const r = laggTillbaka(borttagen);
      if (!r) { o.angraFel(); return; }
      o.tillbaka(r === 'nyare' ? lasPlaner().planer.find((x) => x.id === borttagen.id) ?? borttagen : borttagen);
      o.visaBesked(r === 'nyare' ? NYARE_SEDAN : PLANEN_SOM_FIL.tillbaka);
    } });
  });
}

/**
 * Beskedet som en annan sida eller filerna lämnade, med Ångra när filerna bytte ut planer här, en rot för båda lagren
 * (lamnatBesked och ersattaPlaner; Fable 2026-12-03, slutrundan P2). Ångra lägger tillbaka planerna och läser om sidan.
 */
export function lamnatMedAngra(lamnat: string, nyckel: string, visaBesked: ReturnType<typeof beskedet>) {
  const ersatta = ersattaPlaner(nyckel);
  if (lamnat) visaOppnad(visaBesked, lamnat, ersatta.planer.length ? () => { if (!ersatta.angra()) visaBesked(PLANEN_SOM_FIL.gickInte); } : undefined);
}
/**
 * Beskedet efter en plan som är öppnad ur en fil, en rot för båda lagren och för sidan som filen ledde till (lamnatMedAngra): det
 * står kvar tills läraren gör något annat, med Ångra när filen bytte ut en plan här (slutrundan inför 1.0, Fable P3: beskedet gick
 * bort efter åtta sekunder när ingen plan byttes ut, så att läraren som tittade upp från filerna inte såg att planen var öppnad).
 */
export const visaOppnad = (visaBesked: ReturnType<typeof beskedet>, text: string, angra?: () => void) => visaBesked(text, angra ? { text: 'Ångra', kvar: true, gor: angra } : undefined, { kvar: true });

/** Beskedet när en inklistrad text var längre än fältet rymmer och kapades. */
export const kapadText = (max: number) => `Fältet rymmer ${max} tecken, så texten slutar med tre punkter. Det som inte kom med finns kvar där du kopierade det.`;

/**
 * Det som klistras in i ett fält, en rot för båda lagren (Fable 2026-12-03, slutrundan: Planera insatsen hade ett eget handtag och
 * Lär dig metoden inget). Rader blir mellanslag i ett fält på en rad, där webbläsaren annars skriver ihop dem, "igång.Rad två". En
 * text som är längre än fältets gräns kapas vid ett ord, med tre punkter sist (kapaVidOrd), i stället för mitt i ett ord där
 * webbläsaren kapar den (K-543; buggjakten 2026-10-25: "Mycket lång anl." i sammanställningen), och beskedet säger gränsen. Det
 * som ryms är fältets gräns utan texten före och efter markeringen, som står kvar (Codex 2026-10-25: texten efter markören
 * försvann). En lista med ett namn per rad, som elevlistan, får webbläsarens inklistring. En textruta vars text sparas som en
 * rad, som Ditt mål, är märkt data-en-rad och är ett fält på en rad: Enter ger ingen ny rad där, och inklistrade rader blir
 * mellanslag (slutrundan inför 1.0, Fable P3: två rader i Ditt mål blev en rad först när målet sparades, så att läraren såg
 * raderna på sidan men en mening i filen och pdf:en).
 */
export function inklistringen(o: { visaBesked: (text: string) => void; utom?: HTMLElement[] }) {
  document.addEventListener('beforeinput', (e) => {
    if ((e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') && enRad(e.target)) e.preventDefault();
  });
  // En rad som ändå kommer in, som ur en diktering eller ett verktyg, blir ett mellanslag direkt i fältet, före lagrets egen
  // läsning av fältet (Haiku som klasslärare inför 1.0, P3: målet visade två rader tills planen sparades och visades igen).
  document.addEventListener('input', (e) => {
    const f = e.target;
    if (!enRad(f) || !/[\r\n]/.test(f.value)) return;
    const a = f.selectionStart ?? f.value.length, rad = (x: string) => x.replace(/\s*[\r\n]+\s*/g, ' ');
    const fore = rad(f.value.slice(0, a));
    f.value = fore + rad(f.value.slice(a));
    f.setSelectionRange(fore.length, fore.length);
  }, true);
  document.addEventListener('paste', (e) => {
    const f = e.target;
    if (!(f instanceof HTMLInputElement || f instanceof HTMLTextAreaElement) || o.utom?.includes(f)) return;
    if (f instanceof HTMLInputElement && f.type !== 'text') return;
    const inklistrat = e.clipboardData?.getData('text/plain') ?? '';
    const a = f.selectionStart ?? f.value.length, b = f.selectionEnd ?? a;
    const rum = f.maxLength > 0 ? f.maxLength - (f.value.length - (b - a)) : Infinity;
    const rader = (f instanceof HTMLInputElement || enRad(f)) && /[\r\n]/.test(inklistrat);
    if (!rader && inklistrat.length <= rum) return;
    e.preventDefault();
    const text = rader ? inklistrat.replace(/\s*[\r\n]+\s*/g, ' ').trim() : inklistrat;
    const kapad = text.length > rum;
    const del = !kapad ? text : rum >= 2 ? kapaVidOrd(text.replace(/\s+/g, ' '), rum) : '';
    f.value = f.value.slice(0, a) + del + f.value.slice(b);
    f.setSelectionRange(a + del.length, a + del.length);
    f.dispatchEvent(new Event('input', { bubbles: true }));
    if (kapad) o.visaBesked(kapadText(f.maxLength));
  });
}
/** En textruta märkt data-en-rad, vars text sparas som en rad (inklistringen). */
const enRad = (f: EventTarget | null): f is HTMLTextAreaElement => f instanceof HTMLTextAreaElement && f.hasAttribute('data-en-rad');
/** Statistikens namn för ett tryck, en rot för båda lagren och samlingarna (granskningen rot-3, fynd 14): samlingens led, metoden och vad, och titeln med metodens namn. Svaret ger attributen. */
export const goatFor = (led: string, metod: string, titel: string) => (vad: string, text: string) => `data-goatcounter-click="${esc(led)}:${esc(metod)}:${vad}" data-goatcounter-title="${esc(titel)}: ${esc(text)}"`;
/** Ett element i sidan ur sitt id. */
export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
/** Knappen, eller elementet som väljaren säger, som ett tryck i en ruta träffade. */
export const knappen = <T extends Element = HTMLButtonElement>(e: Event, valjare = 'button') => (e.target as Element).closest<T>(valjare);
/** Ett tryck på en knapp i rutan, som rutan tar hand om: rutans knappar ritas om, så trycket lyssnas efter på rutan. */
export const vidTryck = (ruta: HTMLElement, gor: (b: HTMLButtonElement) => void) => ruta.addEventListener('click', (e) => { const b = knappen(e); if (b) gor(b); });
/**
 * Checklistan med ett kryss per punkt, lika i Före i Planera insatsen och i Lär dig metoden: punkterna som kryssrutor efter sitt
 * nummer, de kryssade ur foljd.bockat (K-850). attr är rutans dataattribut, som sidan lyssnar efter, och text ritar punktens text.
 */
export const kryssLista = (klass: string, punkter: string[], bockat: number[] | undefined, attr: string, text: (punkt: string) => string) => `<ul class="${klass}">${punkter.map((p, i) => `<li><label class="pl-kryss"><input type="checkbox" ${attr}="${i}"${(bockat ?? []).includes(i) ? ' checked' : ''} /> <span>${text(p)}</span></label></li>`).join('')}</ul>`;
/** En rad med knappar, eller inget utan knappar. */
export const knappraden = (knappar: string[]) => (knappar.length ? `<p class="pl-andra-knappar">${knappar.join('')}</p>` : '');

/**
 * Text till urklipp, som vanlig text utan ordfogarna som håller ihop F–5 och 2–6 på sidan (verifieringen 2026-10-25), med
 * en reserv för webbläsare utan urklippets API; false när den inte gick att kopiera.
 */
export async function kopiera(text: string): Promise<boolean> {
  text = utanFogar(text);
  // En apps egen webbläsare kan låta skrivningen vänta utan svar; efter en sekund kopieras texten på det äldre sättet, så
  // att läraren alltid får ett besked (granskningen inför lanseringen, B4).
  try { await Promise.race([navigator.clipboard.writeText(text), new Promise((_, nej) => setTimeout(() => nej(new Error('svarar inte')), 1000))]); return true; } catch {
    const t = document.createElement('textarea');
    t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;top:0;opacity:0';
    document.body.append(t); t.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    t.remove();
    return ok;
  }
}
// En knapp som har gjort det den ska säger det själv en stund, intill där läraren tryckte (de kalla läsarna 2026-10-24:
// "Kopiera texten ger ingen bekräftelse").
export function kvittera(knapp: HTMLElement, text: string) {
  if (!knapp.dataset.text) knapp.dataset.text = knapp.textContent ?? '';
  knapp.textContent = `${text} ✓`;
  knapp.classList.add('pl-kvitto');
  window.setTimeout(() => { if (knapp.dataset.text) knapp.textContent = knapp.dataset.text; knapp.classList.remove('pl-kvitto'); delete knapp.dataset.text; }, 3000);
}

/**
 * Beskedet överst i planens sidor (PlanNotis.astro): det som gäller hela sidan, som en plan ur en länk, en metod som har
 * ändrats, en webbläsare som inte sparar och webbläsarens besked. Svaret är funktionen som visar en text med knappar, och en
 * tom text tar bort beskedet.
 */
export const notisen = (id: string) => (text: string, knappar = '') => {
  $(`${id}-text`).textContent = text;
  const k = $(`${id}-knappar`);
  k.innerHTML = knappar;
  k.hidden = !knappar;
  $(id).hidden = !text;
};

// ---------- Webbläsarens besked ----------
// I båda modulerna (K-644; Niclas 2026-10-30: "Måste ha samma kod och rot för både metoder och stödundervisning när man går in
// på modulen i någon av dem"): vilket besked som gäller avgör webblasarensBesked (src/scripts/webblasaren.ts), och här ritas
// knapparna och binds trycken. Knapparnas id börjar med sidans förled, pl i Planera insatsen och ld i Lär dig metoden, och
// adressen är planens adress som den är vid trycket, så att vägen ut fortsätter där läraren är (K-510).
interface Webblasarensrad { forled: string; adress: () => string; goat: (vad: string, text: string) => string }
/** Beskedet om webbläsaren med sina knappar, eller null där inget besked gäller. */
export function webblasarensRad(o: Webblasarensrad): { slag: 'appens' | 'safari'; text: string; knappar: string } | null {
  // Planen skyddas med planens knapp här (granskaren 2026-11-08, K-748). Hur filen öppnas i appen säger appens sida
  // (src/scripts/appen.ts), dit beskedets knapp leder (K-867).
  const b = webblasarensBesked(o.adress(), { laddaNer: PLANKNAPPAR.laddaNer });
  if (!b) return null;
  // Safari i iPhone och iPad: knappen till appens sida, där stegen står utfällda.
  if (b.slag === 'safari') return { slag: b.slag, text: b.text, knappar: `<a class="knapp liten" id="${o.forled}-till-appen" href="${esc(b.till.href)}" ${o.goat('till-appen', 'Så lägger du till appen, från Safari')}>${esc(b.till.text)}</a>` };
  const w = webblasaren();
  const ut = b.ut ? `<a class="knapp liten" id="${o.forled}-ut" href="${esc(b.ut.href)}" ${o.goat('ut-ur-appen', `${b.ut.text} från ${w.app} webbläsare`)}>${esc(b.ut.text)}</a>` : '';
  return { slag: b.slag, text: b.text, knappar: `${ut}<button type="button" class="knapp liten${b.ut ? ' sekundar' : ''}" id="${o.forled}-ut-kopiera" ${o.goat('lank-ur-appen', `länken kopierad i ${w.app} webbläsare`)}>Kopiera länken</button>` };
}
/**
 * Varför filen skyddar planen, efter texten om planen som fil: i appen att planerna försvinner med appen (APPENS_PLANER),
 * annars inget. I Safari i iPhone och iPad säger beskedet överst att Safari kan radera planen, och meningen står bara där
 * (användbarhetsprovet 2026-10-31: samma mening i två rutor i rad och en gång till i Planen som fil).
 */
export const filensSkal = (_adress: string) => (iAppen() ? APPENS_PLANER : '');
/** Vägen ut får adressen som den är nu: sidan ritar om den efter en ändring, och trycket gör det en gång till. */
export function vagenUtNu(o: Pick<Webblasarensrad, 'forled' | 'adress'>) {
  const ut = document.getElementById(`${o.forled}-ut`) as HTMLAnchorElement | null;
  const dit = ut && vagenUt(o.adress(), webblasaren());
  if (ut && dit) ut.href = dit.href;
}
/** Trycken i beskedet: vägen ut med adressen som den är nu, och Kopiera länken, som kopierar samma adress. */
export function webblasarensTryck(ruta: HTMLElement, o: Pick<Webblasarensrad, 'forled' | 'adress'> & { visaBesked: (text: string) => void }) {
  ruta.addEventListener('click', async (e) => {
    if ((e.target as Element).closest(`#${o.forled}-ut`)) { vagenUtNu(o); return; }
    const knapp = (e.target as Element).closest<HTMLButtonElement>(`#${o.forled}-ut-kopiera`);
    if (!knapp) return;
    const ok = await kopiera(o.adress());
    if (ok) kvittera(knapp, 'Kopierad');
    o.visaBesked(ok ? `Länken är kopierad. Klistra in den i ${webblasaren().ios ? 'Safari' : 'webbläsaren'}.` : 'Länken gick inte att kopiera i den här webbläsaren.');
  });
}

/**
 * En knapp i beskedet: Ångra, eller ett svar när beskedet är en fråga. Med kvar står beskedet tills läraren trycker någon annanstans
 * eller stänger det, som Ångra efter Ta bort planen (Fable 2026-12-03, slutrundan: Ångra gick bort efter en stund, och flaggan
 * som skulle hålla kvar det lästes inte).
 */
export type BeskedetsKnapp = { text: string; gor: () => void; kvar?: boolean };
/**
 * Beskedet längst ned på skärmen, där läraren ser det (granskningarna 2026-10-24: beskedet överst syntes inte från knapparna
 * längre ned), med en knapp när något går att ångra. Ett besked utan knapp går bort efter en stund, ett med knapp efter längre,
 * och båda vid nästa tryck någon annanstans eller när läraren skriver något utanför det, så att det inte täcker det läraren
 * gör och Ångra aldrig tar bort det som skrevs efter beskedet (de kalla läsarna 2026-10-24 och Codex 2026-10-25). Svaret är
 * funktionen som visar ett besked, och en tom text tar bort det. Ett besked som är en fråga har en knapp för varje svar, som
 * frågan om samma elev med Samma elev och Ny elev (K-851, UT2: frågan stod bara under elevlistan, där läraren inte var). Med
 * kvar står ett besked utan knapp kvar på samma sätt som ett med Ångra, tills läraren trycker någon annanstans eller stänger det.
 */
export function beskedet(id: string) {
  let tid = 0, vid = 0, tryckVid = 0, ram = 0;
  let gor: (() => void)[] = [];
  const ruta = () => $(id);
  const gom = () => { ruta().hidden = true; gor = []; };
  // Beskedet täcker aldrig en fråga som läraren ska svara på (data-fraga), som frågan om samma elev eller Ta bort?: skulle det
  // täcka frågan längst ned står det överst, och täcker det den också där flyttas sidan så att frågan står ovanför beskedet
  // (verifieringen 4 inför lanseringen, fynd 1: beskedet låg över Samma elev och Ny elev i telefonen). Platsen prövas när
  // beskedet har ritats, efter det som ritades i samma tryck, och igen när sidan rullar eller ändrar storlek; då flyttas sidan
  // aldrig, så att beskedet inte rullar mot läraren.
  const fri = (flytta: boolean) => {
    const t = ruta();
    t.classList.remove('uppe');
    if (t.hidden) return;
    // Sidans luft under beskedet följer beskedets höjd och avstånd till skärmens kant, så att det sista på sidan går att rulla
    // fram ovanför också ett långt besked på en smal skärm eller med förstorad text (Codex för Planera 1.0.3, P3).
    document.documentElement.style.setProperty('--beskedets-luft', `${Math.ceil(window.innerHeight - t.getBoundingClientRect().top) + 8}px`);
    const fragor = [...document.querySelectorAll<HTMLElement>('[data-fraga]')].filter((f) => !f.hidden && f.getClientRects().length);
    const tacker = () => { const r = t.getBoundingClientRect(); return fragor.find((f) => { const q = f.getBoundingClientRect(); return q.bottom > r.top && q.top < r.bottom; }); };
    if (!tacker()) return;
    t.classList.add('uppe');
    if (!tacker()) return;
    t.classList.remove('uppe');
    const f = tacker();
    if (f && flytta) window.scrollBy(0, f.getBoundingClientRect().bottom - t.getBoundingClientRect().top + 8);
  };
  const friSnart = (flytta = false) => { cancelAnimationFrame(ram); ram = requestAnimationFrame(() => fri(flytta)); };
  const visa = (text: string, atgard?: BeskedetsKnapp | BeskedetsKnapp[], o: { kvar?: boolean } = {}) => {
    const t = ruta();
    window.clearTimeout(tid);
    const knappar = atgard ? (Array.isArray(atgard) ? atgard : [atgard]) : [];
    gor = knappar.map((k) => k.gor);
    if (!text) { t.hidden = true; t.innerHTML = ''; return; }
    t.innerHTML = `<p>${esc(text)}</p>${knappar.map((k, i) => `<button type="button" class="pl-toast-knapp" data-toast-gor="${i}">${esc(k.text)}</button>`).join('')}<button type="button" class="pl-toast-stang" data-toast-stang aria-label="Stäng beskedet">×</button>`;
    t.hidden = false;
    vid = performance.now();
    tid = o.kvar || knappar.some((k) => k.kvar) ? 0 : window.setTimeout(gom, knappar.length ? 30000 : 8000);
    friSnart(true);
  };
  for (const h of ['scroll', 'resize']) window.addEventListener(h, () => { if (!ruta().hidden) friSnart(); }, { passive: true });
  document.addEventListener('pointerdown', () => { tryckVid = performance.now(); }, true);
  // Ett besked som kom av samma tryck, som när ett fält lämnas, står kvar; ett tryck med tangentbordet har inget pointerdown.
  document.addEventListener('click', (e) => { if (e.detail > 0 && vid > tryckVid) return; if (!ruta().hidden && !ruta().contains(e.target as Node)) gom(); }, true);
  document.addEventListener('input', (e) => { if (!ruta().hidden && !ruta().contains(e.target as Node)) gom(); }, true);
  vidTryck(ruta(), (b) => {
    const g = b.hasAttribute('data-toast-gor') ? gor[Number(b.dataset.toastGor) || 0] : null;
    gom();
    g?.();
  });
  return visa;
}

/**
 * Är lovknappens vecka låst mot det som är infört nu? Prövas igen när knappen trycks, efter att en annan fliks plan har hämtats,
 * i båda lagren (K-851, Codex A9 och B2: knappen var olåst när den ritades, och ett lov flyttade det som förts in sedan).
 */
export const lovknappLast = (b: HTMLElement, foljd: Parameters<typeof sistaInfort>[0], plan: Parameters<typeof sistaInfort>[1]) => lovetLast(b.dataset.mandag ?? '', sistaInfort(foljd, plan));
/** En lovvecka som knapp: kalenderveckan och skolveckans dagar, tryckt när veckan är lov, och låst när något är infört i veckan eller senare, ur det senast införda datumet (lovetLast i standarden). */
// etikett står under datumet, som Före på veckan där det som görs före start står (lovetsEtikett i standarden).
export function lovknapp(m: string, lov: Set<string>, sista: string | undefined, etikett = '') {
  const k = veckonyckel(m), pa = lov.has(k), v = isoVecka(m).vecka, dagar = esc(skolveckansDagar(m));
  return `<button type="button" class="pl-chip pl-lovchip" data-lovvecka="${k}" data-mandag="${m}" aria-pressed="${pa}"${lovetLast(m, sista) ? ' disabled' : ''} aria-label="${stor(kalenderveckaUtskriven(v))}, ${dagar}${pa ? ', lov' : ''}${lovetLast(m, sista) ? ', går inte att ändra' : ''}"><span>${kalendervecka(v)}</span><small>${dagar}</small>${etikett ? `<small class="pl-lovchip-etikett">${esc(etikett)}</small>` : ''}</button>`;
}

/** En vecka i remsan överst, i båda lagren: talet och vilken gång, vald när den visas, och märkt när den är veckan läraren eller gruppen är i, med steg som det aktuella steget för en skärmläsare. */
export const remsansKnapp = (vy: string | number, k: { tal: string; om: string }, o: { nu: boolean; vald: boolean; etikett: string; steg?: boolean }) => `<button type="button" class="pl-remsa-vecka${o.nu ? ' nu' : ''}" data-vy="${vy}" aria-pressed="${o.vald}" aria-label="${esc(o.etikett)}"${o.steg && o.nu ? ' aria-current="step"' : ''}>${esc(k.tal)}${k.om ? `<small>${esc(k.om)}</small>` : ''}</button>`;
/**
 * Kolumnerna i remsan med veckorna i den minsta telefonen: alla knappar på en rad upp till sex, och annars jämna rader, så att ingen
 * knapp står ensam (formgranskningen 2026-10-30; K-647: veckoraden i Planera insatsen bröts så att Efter stod ensam).
 */
export const remsansKolumner = (antal: number) => (antal <= 6 ? antal : Math.ceil(antal / 2));
/** En lista med en etikett och en text per rad, som metodens uppföljning (pl-uppf). Texten och det som står efter den är HTML. */
export const etikettlista = (rader: { etikett?: string; html?: string; efter?: string }[]) => `<ul class="pl-uppf">${rader.map((r) => `<li>${r.etikett ? `<span class="pl-etikett">${esc(r.etikett)}</span>` : ''}${r.html ? `<p>${r.html}</p>` : ''}${r.efter ?? ''}</li>`).join('')}</ul>`;
/** En ruta som fälls ut och står kvar utfälld när sidan ritas om (data-ruta). Rubriken är text och det som står i rutan HTML. */
export const fallut = (ruta: string, rubrik: string, inne: string, oppen: boolean) => `<details class="pl-fallut" data-ruta="${esc(ruta)}"${oppen ? ' open' : ''}><summary>${esc(rubrik)}</summary>${inne}</details>`;
/** Vad linjen säger: skattningens regler med uppföljningens råd, i en ruta som fälls ut, och hur veckorna räknas. */
export const linjensRegler = (ruta: string, rubrik: string, oppen: boolean, rader: { etikett: string; html: string }[]) => fallut(ruta, rubrik, `<p class="pl-hjalp">${esc(RADET_I_FOLJD.regel)}</p>${etikettlista(rader)}`, oppen);

// ---------- Avslutet ----------
// Formuläret Avsluta, raden överst och rutan med bocken, i båda lagren (Planera insatsen K-542; Lär dig metoden K-631, Niclas
// 2026-10-30: "Läraren ska också kunna avsluta likt stödundervisning med två förvalda [rimliga] skäl eller skriva i själv").

/** Lägets märke, Pågående, Kommande eller Avslutad, lika i raden överst i planen, i Dina planer för metoden och i listorna med planerna (rotprovet inför 1.0, nr 24: märket skrevs på tre ställen). */
export const lagetsMarke = (lage: Status) => `<span class="pl-status ${lage}">${STATUSNAMN[lage]}</span>`;
/** Bocken i raden överst och i rutan, som ritas fram när läraren just har avslutat planen. */
const BOCKEN = '<svg class="pl-avslutad-bock" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21"/><path d="M14 24.5l7 7 13-14"/></svg>';
/**
 * Raden överst i en sparad plan: läget som märke, som i listan med planerna (statusAv), och texten, med bocken när planen är
 * avslutad, och lägets knappar och det som står under dem, som formuläret Avsluta.
 */
export function lagesraden(lage: Status, text: string, o: { ny?: boolean; knappar?: string[]; under?: string } = {}) {
  const knappar = (o.knappar ?? []).filter(Boolean);
  return `<p${lage === 'avslutad' && o.ny ? ' role="status"' : ''}>${lage === 'avslutad' ? BOCKEN : ''}${lagetsMarke(lage)} ${esc(text)}</p>${knappraden(knappar)}${o.under ?? ''}`;
}
/** Knappen i raden överst som öppnar och stänger formuläret Avsluta. */
export const avslutaKnappen = (text: string, formular: string, oppen: boolean) => `<button type="button" class="knapp sekundar liten" data-gor="avsluta" aria-expanded="${oppen}" aria-controls="${formular}">${esc(text)}</button>`;
/** Knappen som ångrar avslutet, i raden överst och i rutan. */
export const ANGRA_AVSLUTET = '<button type="button" class="knapp sekundar liten" data-gor="angra-avslut">Ångra avslutet</button>';
/** Rutan för en avslutad plan: bocken, rubriken, vad som hände och vägen vidare. Med ny ritas bocken fram och rutan läses upp. */
export const avslutsrutan = (o: { rubrik: string; text: string; knappar: string[]; ny: boolean }) => `<div class="pl-avslutad${o.ny ? ' ny' : ''}"${o.ny ? ' role="status"' : ''}>${BOCKEN}<div><p class="pl-avslutad-rubrik">${esc(o.rubrik)}</p><p class="pl-avslutad-text">${esc(o.text)}</p>${knappraden(o.knappar)}</div></div>`;
/**
 * Formuläret Avsluta: det sidan säger först, som Planera insatsens sista pass, anledningen med samlingens två förslag
 * (AVSLUTETS_ANLEDNINGAR i standarden) eller lärarens egen, vad som händer, och knappen som avslutar och Avbryt. Fältet heter
 * som formuläret med -not efter.
 */
export function avslutsformularet(o: { id: string; oppen: boolean; samling: Samling; enElev?: boolean; fore: string; not: string; hjalp: string; knapp: string; goat: string }) {
  const forslag = AVSLUTETS_ANLEDNINGAR[o.enElev ? 'enElev' : o.samling].map((x) => `<button type="button" class="pl-chip" data-anledning="${esc(x)}" aria-pressed="${o.not === x}">${esc(x)}</button>`).join('');
  return `<div class="pl-flytta pl-avsluta" id="${o.id}"${o.oppen ? '' : ' hidden'}>${o.fore}<span class="pl-etikett">Varför, om du vill</span><p class="pl-andra-knappar">${forslag}</p><label class="pl-etikett" for="${o.id}-not">Eget skäl</label><input class="pl-falt pl-brett" type="text" id="${o.id}-not" maxlength="${ANLEDNINGENS_LANGD}" value="${esc(o.not)}" /><p class="pl-hjalp">${esc(o.hjalp)}</p><p class="pl-andra-knappar"><button type="button" class="knapp liten" data-gor="avsluta-klar" ${o.goat}>${esc(o.knapp)}</button><button type="button" class="pl-textknapp" data-gor="avsluta-avbryt">Avbryt</button></p></div>`;
}
/** Ett förslag på anledning skriver den i fältet, där läraren kan skriva vidare. Svaret är fältets text, eller null när knappen inte är ett förslag. */
export function anledningenIFaltet(knapp: HTMLElement, falt: HTMLInputElement): string | null {
  if (knapp.dataset.anledning === undefined) return null;
  falt.value = knapp.dataset.anledning;
  markeraAnledningen(falt);
  return falt.value;
}
/** Förslaget som står i fältet syns som valt, också när läraren skriver det själv eller ändrar det (den kalla läsaren 2026-10-30, nr 15). */
export function markeraAnledningen(falt: HTMLInputElement) {
  for (const x of falt.closest('.pl-avsluta')?.querySelectorAll<HTMLElement>('[data-anledning]') ?? []) x.setAttribute('aria-pressed', String(x.dataset.anledning === falt.value.trim()));
}
