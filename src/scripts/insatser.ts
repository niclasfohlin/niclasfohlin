// Din insats och Dina insatser (Planera insatsen, K-489; Codex-granskningen av utkastet 2026-10-24: "För flera grupper
// behövs Mina planer ... Annars förloras vägen tillbaka"). Lärarens sparade planer, ur webbläsaren
// (src/scripts/insatser-lagring.ts): på metodens sida raden under undertiteln med veckan i planen och nästa pass, och i
// metodbanken en rad per plan, den som har nästa pass först, och planerna som är slut hopfällda sist. Utan sparade planer
// syns ingenting. Samma kod visar Dina planer i Metoder, med planerna ur Lär dig metoden (K-628; Niclas 2026-10-30: "Om man
// sparar en metod ska den dyka upp under metoder som en sparad metod också med kommande, pågående och avslutad [likt]
// stödundervisning. [Men] Lär dig metoden ska bara såklart hamna i metoder"): elementets data-samling väljer samlingen och
// orden, och Stödundervisning visar aldrig Metoders planer eller tvärtom. Appens sida, /app, visar båda listorna med samma kod
// (K-644, src/components/Insatslista.astro).
import { esc, infort, liten, NY_TILL, PLANERA, taBortFragan } from '../lib/standard/index.js';
import { allaPlanerna, lagringenArNyare, NYARE_VERSION, ersattaPlaner, UTAN_SIDA, APPENS_PLANER, OLASBARA_PLANER, idagLokalt, INGET_PASS, iSamlingen, iTurOrdning, oppnaPlanerna, SAMLINGENS_ORD, valdaFiler, lageAv, lasPlaner, nastaPassAv, planensAdress, planensNamn, raknaPagaende, samlingen, planernasNamn, statusAv, vidNyttDygn, vidAndradePlaner, metodensPlaner, lamnatBesked, laggTillbaka, taBortPlanen, LISTANS_KNAPPAR, PLANEN_SOM_FIL, type Samling, type SparadPlan } from './insatser-lagring';
import { iAppen } from './webblasaren';
import { fragaForst, goatFor, lagetsMarke } from './byggstenar';
import { APPEN } from '../lib/appen';
import { laddaNer } from './skattning';

// Dagens datum, som listorna läser om när ett nytt dygn har börjat medan sidan stod öppen (vidNyttDygn nedan).
let idag = idagLokalt();
// Samlingens planer och ord: insatserna i Stödundervisning och planerna i Lär dig metoden under Metoder.
const samlingAv = (el: HTMLElement): Samling => samlingen({ samling: el.dataset.samling });
const planerI = (samling: Samling) => iSamlingen(lasPlaner().planer, samling);
// En plan som pågår säger det till statistiken, en gång i veckan (K-504); bara insatserna i Stödundervisning räknas.
raknaPagaende(planerI('stodundervisning'), idag);
const FARG: Record<string, string> = { Läsning: 'var(--farg-lasning)', Skrivning: 'var(--farg-skrivning)', Socialt: 'var(--farg-socialt)', Matematik: 'var(--farg-accent)' };

// Insatsens läge som märke, ur byggstenarnas rot (lagetsMarke), med läget ur kopian (statusAv i src/scripts/insatser-lagring.ts).
const marke = (p: SparadPlan) => lagetsMarke(statusAv(p, idag));

const din = document.getElementById('pl-din');
function ritaDin() {
  if (!din) return;
  // Skylten Ny på den breda knappen (src/components/Huvudknapp.astro) går bort för en lärare som har en plan i samlingen, och
  // för alla från NY_TILL, också när sidan byggdes före dagen (Niclas 2026-12-03).
  const harPlaner = planerI(samlingAv(din)).length > 0;
  for (const s of document.querySelectorAll<HTMLElement>('[data-ny]')) s.hidden = harPlaner || idag >= NY_TILL;
  const ord = SAMLINGENS_ORD[samlingAv(din)];
  // Planen med nästa pass först; med flera grupper står gruppens namn vid läget, så att det syns vilken plan det gäller
  // (granskningen 2026-10-24).
  const egna = metodensPlaner(samlingAv(din), din.dataset.metod ?? '').sort(iTurOrdning(idag));
  // Rutan och knappen den ersätter följer planerna som de är nu, åt båda hållen: en knapp som rutan ersätter, som Lär dig metoden
  // på metodens sida under Metoder, går undan när rutan visar planen med sin länk (lagningen inför lanseringen, A9), och kommer
  // tillbaka när planen har tagits bort i en annan flik (Codex B7 inför 1.0).
  for (const k of document.querySelectorAll<HTMLElement>('[data-din-ersatter]')) k.hidden = egna.length > 0;
  din.hidden = !egna.length;
  if (!egna.length) { din.innerHTML = ''; return; }
  const goat = goatFor(ord.led, egna[0].metod, din.dataset.titel ?? egna[0].titel)('din-insats', ord.pagar);
  // Varje plan står med läge, namn och en länk till sin vecka, ur samma rötter som raden i listan (lageAv, marke, planensAdress), så
  // att raden aldrig säger fler grupper än den visar (K-536: "2 grupper" men bara planen som pågår). Gruppens namn står efter den
  // som läraren skrev det (buggjakten 2026-10-24).
  const namnen = planernasNamn(egna);
  const rad = (p: SparadPlan) => { const lage = lageAv(p, idag); return `<div class="pl-din-plan"><p>${marke(p)}${esc(`${namnen.get(p.id) ?? planensNamn(p)}: ${liten(lage.text)}`)}</p><a href="${esc(planensAdress(p, lage.vecka))}" ${goat}>${ord.enLank}</a></div>`; };
  if (egna.length > 1) din.innerHTML = `<p class="pl-din-etikett pl-din-rubrik">${esc(ord.dina(egna.length))}</p>${egna.map(rad).join('')}`;
  else {
    const p = egna[0], lage = lageAv(p, idag);
    din.innerHTML = `<p><span class="pl-din-etikett">${esc(ord.din)} · <span class="pl-din-namn">${esc(planensNamn(p))}</span></span>${marke(p)}${esc(lage.text)}</p><a href="${esc(planensAdress(p, lage.vecka))}" ${goat}>${ord.enLank}</a>`;
  }
}
ritaDin();

// Listorna med planerna (src/components/Insatslista.astro): en på varje bank och två på appens sida, en för varje samling
// (K-644). Varje lista ritas för sig. Knapparna Ladda ner planer och Öppna planer står under en banks lista och på appens
// sida en gång under båda listorna, och de gäller alltid alla planer i båda samlingarna, i en zip, så att samma knapp gör
// samma sak på varje sida (src/components/PlanernasKnappar.astro; lagningen inför lanseringen, A1; Niclas 2026-10-31:
// "Ladda ner alla planer oavsett om man är på stöd eller metoder", "I zip").
const listorna = [...document.querySelectorAll<HTMLElement>('.pl-insatser[data-samling]')];
// Blocken med knapparna Ladda ner planer och Öppna planer: under varje banks lista, och på appens sida ett par för båda listorna.
const knappblocken = [...listorna, ...document.querySelectorAll<HTMLElement>('[data-alla-planer]')].filter((b) => !!b.querySelector('[data-alla-ner]'));
// En plan vars metod inte har någon sida med planen längre, som när en metod har bytt adress eller en fil kommer från en
// annan sajt: listan vet vilka metoder som har sidan (data-metoder ur bygget, src/components/Insatslista.astro), och raden
// leder då ingenstans utan säger det, med Ta bort planen (planfilerna inför 1.0: raden ledde till Sidan finns inte, och gick
// varken att ta bort eller öppna). Planen följer med i Ladda ner planer som de andra.
const harSida = (lista: HTMLElement, p: SparadPlan) => { const kanda = (lista.dataset.metoder ?? '').split(' ').filter(Boolean); return !kanda.length || kanda.includes(p.metod); };
// Båda står före första ritningen, som de andra värdena listan läser.
// Planer som läraren har tagit bort ur listan under besöket, som en plan vars metod inte har någon sida längre: raden står kvar
// med Ångra, så att inget tas bort utan en väg tillbaka.
const borttagna = new Map<string, SparadPlan>();
// Radernas egen text för en tom lista, som står kvar när raden har sagt att det sparade inte går att läsa (OLASBARA_PLANER).
const tomRadensText = new Map<HTMLElement, string>();
// Raden, listorna och knapparna ritas ur planerna som de är nu, med hela läget varje gång, tomt eller fyllt, en funktion för
// varje tillfälle (Codex B7 inför 1.0: en plan som togs bort i en annan flik stod kvar i appens lista, och en tom lista visade
// de gamla raderna under Inga planer än).
function ritaAllt() {
  ritaDin();
  for (const lista of listorna) ritaListan(lista);
  for (const block of knappblocken) knapparnasLage(block);
}
for (const lista of listorna) lista.addEventListener('click', vidTryckIListan);
// Appens par står, som listorna där, också utan planer, med Öppna planer, men inte i en webbläsare som inte sparar.
for (const block of document.querySelectorAll<HTMLElement>('[data-alla-planer]')) block.hidden = !lasPlaner().ok && !lasPlaner().olasbar;
for (const block of knappblocken) knapparna(block);
ritaAllt();
// Ett nytt dygn medan sidan står öppen: raden och listorna ritas om med dagens läge (vidNyttDygn; rotprovet 2026-10-31, Codex
// fynd 3). Och när en annan flik har sparat eller tagit bort en plan, eller läraren kommer tillbaka till sidan (vidAndradePlaner).
vidNyttDygn((ny) => { idag = ny; ritaAllt(); raknaPagaende(planerI('stodundervisning'), idag); }, idag);
vidAndradePlaner(ritaAllt);
// I appen står varför planerna ska laddas ner (APPENS_PLANER), en gång, under det sista paret knappar med planer att ladda
// ner, så att en sida med två listor inte säger det två gånger.
if (iAppen()) {
  const rad = [...document.querySelectorAll<HTMLElement>('[data-alla-appen]')].filter((r) => { const b = r.closest<HTMLElement>('.pl-insatser, [data-alla-planer]'); return !!b && !b.hidden && !!b.querySelector('[data-alla-ner]:not([hidden])'); }).pop();
  if (rad) { rad.textContent = APPENS_PLANER; rad.hidden = false; }
}
/**
 * Knapparna Ladda ner planer och Öppna planer i blocket (PlanernasKnappar.astro), för alla planer i båda samlingarna: Ladda
 * ner planer ger en zip med varje plans fil och syns när det finns planer, och Öppna planer tar en zip eller flera filer och
 * lägger varje plan i sin samling, med samma rot som Öppna en nedladdad plan i metoden (Niclas 2026-10-28). Beskedet efter
 * Öppna planer står kvar efter omladdningen.
 */
function knapparna(block: HTMLElement) {
  const ner = block.querySelector<HTMLElement>('[data-alla-ner]');
  if (!ner) return;
  const samling = null;
  const nyckel = 'pl-alla-besked:alla';
  const besked = block.querySelector<HTMLElement>('[data-alla-besked]');
  const b = besked ? lamnatBesked(nyckel) : '';
  // Planerna som filerna bytte ut går att lägga tillbaka med Ångra efter beskedet (ersattaPlaner; Fable, slutrundan P2).
  const ersatta = besked ? ersattaPlaner(nyckel) : null;
  // En nyare version har sparat planerna: appen säger det direkt, före en fil (Fable 2026-12-03, slutrundan P3).
  if (!b && besked && lagringenArNyare()) { besked.textContent = NYARE_VERSION; besked.hidden = false; }
  if (b && besked) {
    besked.textContent = b; besked.hidden = false;
    if (ersatta?.planer.length) {
      const angra = document.createElement('button');
      angra.type = 'button'; angra.className = 'pl-textknapp'; angra.textContent = 'Ångra';
      angra.addEventListener('click', () => { if (!ersatta.angra()) besked.textContent = PLANEN_SOM_FIL.gickInte; });
      besked.append(' ', angra);
    }
  }
  // Beskedet säger "och under sin metod" bara när metoden har en sida med planen, efter listan i samlingen (harSida; Fable i
  // slutrundan inför 1.0, P3: en plan för en metod som inte finns sades stå under sin metod).
  const harSidan = (p: SparadPlan) => { const l = document.querySelector<HTMLElement>(`.pl-insatser[data-samling="${samlingen(p)}"]`); return !l || harSida(l, p); };
  block.querySelector('[data-alla-oppna]')?.addEventListener('change', (e) => { const filer = valdaFiler(e); if (filer.length) void oppnaPlanerna(filer, nyckel, samling, (text) => { if (besked) { besked.textContent = text; besked.hidden = false; } }, harSidan); });
  ner.addEventListener('click', () => {
    const fil = allaPlanerna(PLANERA.version, idag, samling);
    if (!fil) return;
    laddaNer(fil.blob, fil.namn);
    if (besked) { besked.textContent = 'Alla planer är nedladdade i en zip. Lägg den bland skolans filer. Den har elevernas namn, så dela den inte.'; besked.hidden = false; }
  });
}
/** Ladda ner planer syns när det finns planer att ladda ner, och läget läses om varje gång listorna ritas (ritaAllt). */
function knapparnasLage(block: HTMLElement) {
  const ner = block.querySelector<HTMLElement>('[data-alla-ner]');
  if (ner) ner.hidden = !lasPlaner().planer.length;
}
function vidTryckIListan(e: Event) {
  const knapp = (e.target as Element).closest<HTMLButtonElement>('[data-ta-bort], [data-angra]');
  if (!knapp) return;
  if (knapp.dataset.angra) {
    const p = borttagna.get(knapp.dataset.angra);
    if (p && laggTillbaka(p)) borttagna.delete(p.id);
    ritaAllt();
    return;
  }
  const p = lasPlaner().planer.find((x) => x.id === knapp.dataset.taBort);
  if (!p) return;
  fragaForst(knapp, taBortFragan(infort(p.foljd ?? {}, { veckor: [] }).nagot, p.kopia, p.andrad), 'Ta bort planen', () => { if (taBortPlanen(p.id)) borttagna.set(p.id, p); ritaAllt(); });
}
function ritaListan(lista: HTMLElement) {
  const samling = samlingAv(lista);
  const planer = planerI(samling);
  const listansOrd = SAMLINGENS_ORD[samling];
  // Trycket på en plan räknas där listan står, metodbanken eller appens sida (insatser:metodbanken och insatser:app).
  const var_ = lista.dataset.plats === 'app' ? 'app' : 'metodbanken';
  const tom = lista.querySelector<HTMLElement>('[data-tom]'), iEnFil = lista.querySelector<HTMLElement>('[data-tom-bank]');
  const fall = lista.querySelector<HTMLElement>('.pl-avslutade');
  const angrade = [...borttagna.values()].filter((p) => samlingen(p) === samling);
  // Utan planer syns listan på appens sida med raden om var planerna görs, och på en bank som raden om planer i en fil med
  // Öppna planer, utan rubriken, men inte i en webbläsare som inte sparar. Hela läget sätts varje gång, så att en lista som
  // har blivit tom inte har kvar raderna, och en lista som har fått planer inte har kvar raden för den tomma.
  const utan = !planer.length && !angrade.length;
  // Det som är sparat men inte går att läsa säger det, med vägen vidare, i stället för att listan är tom; på appens sida står
  // det en gång (K-851; användbarhetsprovet inför 1.0: /app sa Inga insatser än).
  const las = lasPlaner(), olasbar = las.olasbar;
  for (const tomrad of [tom, iEnFil]) {
    if (!tomrad) continue;
    if (!tomRadensText.has(tomrad)) tomRadensText.set(tomrad, tomrad.innerHTML);
    tomrad.hidden = !utan;
    if (olasbar) tomrad.textContent = OLASBARA_PLANER; else tomrad.innerHTML = tomRadensText.get(tomrad)!;
  }
  lista.classList.toggle('pl-insatser-tom', utan && !!iEnFil);
  if (utan) {
    lista.querySelector('ul')!.innerHTML = '';
    if (fall) { fall.hidden = true; fall.innerHTML = ''; }
    lista.hidden = !(tom || iEnFil) || (!las.ok && !olasbar) || (olasbar && lista.dataset.plats === 'app' && samling === 'metoder');
    return;
  }
  // Den som har nästa pass först. En avslutad plan står hopfälld sist, så att listan inte växer med gamla grupper.
  const rad = (p: SparadPlan) => {
    const lage = lageAv(p, idag);
    const gjorda = p.folj ? p.bockade ?? 0 : 0;
    const om = [lage.text, gjorda ? `${gjorda} pass bockade` : ''].filter(Boolean).join(' · ');
    const farg = `style="--omr:${FARG[p.omrade ?? ''] ?? 'var(--farg-accent)'}"`, vem = `<span class="pl-metod">${esc(p.titel)} · ${esc(namnen.get(p.id) ?? planensNamn(p))}</span>`;
    if (!harSida(lista, p)) return `<li ${farg}><div class="pl-utan-sida">${vem}<span class="pl-om">${esc(`${UTAN_SIDA} ${LISTANS_KNAPPAR.laddaNer}.`)}</span><button type="button" class="pl-textknapp" data-ta-bort="${esc(p.id)}">Ta bort planen</button></div></li>`;
    return `<li ${farg}><a href="${esc(planensAdress(p, lage.vecka))}" data-goatcounter-click="insatser:${var_}" data-goatcounter-title="${esc(var_ === 'app' ? `Appen ${APPEN.namn}: en plan under ${listansOrd.listan}` : listansOrd.lista)}">${vem}<span class="pl-om">${marke(p)}${esc(om)}</span><span class="pl-pil" aria-hidden="true">${samlingen(p) === 'metoder' ? 'Planen ›' : statusAv(p, idag) === 'avslutad' || nastaPassAv(p, idag) === INGET_PASS ? 'Efter ›' : 'Veckan ›'}</span></a></li>`;
  };
  const ordnade = [...planer].sort(iTurOrdning(idag));
  // Två planer med samma namn för samma metod skiljs åt med ett nummer, ur roten planernasNamn.
  const namnen = new Map<string, string>();
  for (const m of new Set(ordnade.map((p) => p.metod))) for (const [id, n] of planernasNamn(ordnade.filter((p) => p.metod === m))) namnen.set(id, n);
  // Pågående och kommande står öppna, i tur och ordning; de avslutade fälls ihop sist, så att listan håller också med
  // tjugo insatser och fler (Niclas 2026-10-25: "att avslutade läggs under en lista som kan tryckas ut").
  const pagar = samling === 'metoder' ? ordnade : ordnade.filter((p) => statusAv(p, idag) !== 'avslutad');
  // I Metoder, en plan per metod, står en avslutad plan kvar bland de andra och fälls inte ihop (den kalla läsaren 2026-10-30).
  const slut = samling === 'metoder' ? [] : ordnade.filter((p) => statusAv(p, idag) === 'avslutad');
  // En plan som togs bort här under besöket står sist, med Ångra.
  const angrad = (p: SparadPlan) => `<li style="--omr:${FARG[p.omrade ?? ''] ?? 'var(--farg-accent)'}"><div class="pl-utan-sida"><span class="pl-metod">${esc(p.titel)} · ${esc(planensNamn(p))}</span><span class="pl-om">${esc(PLANEN_SOM_FIL.borttagen)}</span><button type="button" class="pl-textknapp" data-angra="${esc(p.id)}">Ångra</button></div></li>`;
  lista.querySelector('ul')!.innerHTML = `${pagar.map(rad).join('')}${angrade.map(angrad).join('')}`;
  if (fall) {
    fall.hidden = !slut.length;
    fall.innerHTML = slut.length ? `<details><summary>${listansOrd.avslutade(slut.length)}</summary><ul>${slut.map(rad).join('')}</ul></details>` : '';
  }
  lista.hidden = false;
}
