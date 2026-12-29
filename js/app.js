// Skjermene i Padelboka. All spillogikk ligger i turnering.js og kamp.js.
import * as T from './turnering.js';
import * as K from './kamp.js';
import * as L from './lager.js';
import * as D from './deling.js';
import * as I from './installer.js';
import { rettForbokstaver, nyttNavnefelt } from './navn.js';

const app = document.getElementById('app');
const dialog = document.getElementById('dialog');
const melding = document.getElementById('melding');

let tilstand = tomLesing();
let forrigeRute = '';
let sistePoengtrykk = 0;

function tomLesing() {
  try { return L.les(localStorage); } catch { return L.tomTilstand(); }
}

function lagre(objekt) {
  if (objekt) objekt.endret = Date.now();
  try {
    L.lagre(localStorage, tilstand);
  } catch {
    visMelding('Klarte ikke å lagre. Er nettleseren i privat modus, eller er lageret fullt?', 8000);
  }
}

// ---------- Småting ----------

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// Barlow Condensed har for mye luft etter Ø. Brukes for all brukertekst i den smale skriften.
const smal = (s) => esc(s).replaceAll('Ø', '<i class="oe">Ø</i>');
const nyId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const dato = (ms) => new Date(ms).toLocaleDateString('nb-NO', { day: 'numeric', month: 'long', year: 'numeric' });
const datoOgTid = (ms) => `${dato(ms)} kl. ${new Date(ms).toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' })}`;
const fortegn = (x) => (x > 0 ? `+${x}` : x < 0 ? `−${-x}` : '0');
const snitt = (x) => x.toFixed(2).replace('.', ',');
const flertall = (n, en, flere) => `${n} ${n === 1 ? en : flere}`;
const formnavn = { americano: 'Americano', mexicano: 'Mexicano', kamp: 'Vanlig kamp' };
const finnTurnering = (id) => tilstand.turneringer.find((t) => t.id === id);
const finnKamp = (id) => tilstand.kamper.find((k) => k.id === id);
const gaaTil = (hash, erstatt) => (erstatt ? location.replace(hash) : (location.hash = hash));

const IKON = {
  tilbake: '<path d="M15 5l-7 7 7 7"/>',
  frem: '<path d="M9 5l7 7-7 7"/>',
  del: '<path d="M12 15V4M8 7.5l4-4 4 4M6 11H5v9h14v-9h-1"/>',
  innstillinger: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/>',
  nyRute: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8.5v7M8.5 12h7"/>',
  hake: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  prikker: '<circle cx="12" cy="12" r="9"/><path d="M7.9 12h.2M11.9 12h.2M15.9 12h.2" stroke-linecap="round"/>',
  prikkerNed: '<path d="M12 5.5v.1M12 12v.1M12 18.5v.1" stroke-linecap="round" stroke-width="3.5"/>',
  kopi: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5v-4h-11v11h4"/>',
  kompass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  lukk: '<path d="M6 6l12 12M18 6L6 18"/>',
};
const ikon = (navn) => `<svg class="ikon" viewBox="0 0 24 24" aria-hidden="true">${IKON[navn]}</svg>`;

let meldingstid;
function visMelding(tekst, ms = 3500) {
  melding.textContent = tekst;
  melding.classList.add('synlig');
  clearTimeout(meldingstid);
  meldingstid = setTimeout(() => melding.classList.remove('synlig'), ms);
}

function bekreft({ tittel, tekst, ja, farlig }) {
  return new Promise((svar) => {
    dialog.className = 'boks';
    dialog.innerHTML = `<h2>${esc(tittel)}</h2><p>${esc(tekst)}</p>
      <div class="valgrad"><button type="button" class="knapp svak" data-svar="nei">Avbryt</button>
      <button type="button" class="knapp ${farlig ? 'farlig' : ''}" data-svar="ja">${esc(ja)}</button></div>`;
    dialog.onclick = (e) => {
      const s = e.target.closest('[data-svar]')?.dataset.svar;
      if (s) dialog.close(s);
    };
    dialog.onclose = () => svar(dialog.returnValue === 'ja');
    dialog.returnValue = '';
    dialog.showModal();
  });
}

const topp = (tittel, { tilbake = '#/', hoyre = '', under = '' } = {}) => `<header class="topp">
  <a class="rund" href="${tilbake}" aria-label="Tilbake">${ikon('tilbake')}</a>
  <div class="topptekst"><h1>${smal(tittel)}</h1>${under ? `<p>${under}</p>` : ''}</div>${hoyre || '<span class="rund tom"></span>'}</header>`;

const delknapp = `<button type="button" class="rund" data-h="del" aria-label="Del stillingen">${ikon('del')}</button>`;

const valg = (navn, valgt, muligheter) => `<div class="valg" role="group">${muligheter.map(([verdi, tekst]) =>
  `<button type="button" data-h="${navn}" data-verdi="${verdi}" aria-pressed="${String(verdi) === String(valgt)}">${tekst}</button>`).join('')}</div>`;

// Hele banen sett ovenfra i riktig målestokk, 20 × 10 meter: servelinjer 6,95 m fra nettet, og midtlinje mellom dem.
const LINJER = `<svg class="linjer" viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true">
  <path d="M30.5 0V100M169.5 0V100M28.5 50H171.5"/><path class="nett" d="M100 0V100"/></svg>`;

const lagnavn = (navn) => `<span class="lagnavn">${navn.map((n) => `<span${n.length > 12 ? ' class="lang"' : ''}>${smal(n)}</span>`).join('')}</span>`;

// ---------- Bevegelse: bare poengtall som endres, og tabellrader som bytter plass ----------

const rolig = matchMedia('(prefers-reduced-motion: reduce)');
const sistRekkefolge = new Map();

function tegnInn(rot, html) {
  const foer = new Map([...rot.querySelectorAll('[data-n]')].map((e) => [e.dataset.n, e.textContent]));
  rot.innerHTML = html;
  if (rolig.matches) return;
  for (const e of rot.querySelectorAll('[data-n]')) {
    if (e.textContent && foer.has(e.dataset.n) && foer.get(e.dataset.n) !== e.textContent) {
      e.animate([{ transform: 'scale(1.22)' }, { transform: 'none' }], { duration: 220, easing: 'ease-out' });
    }
  }
}

// Radene glir fra plassen de hadde sist tabellen var synlig.
function glidRader() {
  const tabell = app.querySelector('[data-tabell]');
  if (!tabell?.offsetParent) return;
  const rader = [...tabell.tBodies[0].rows];
  const foer = sistRekkefolge.get(tabell.dataset.tabell);
  sistRekkefolge.set(tabell.dataset.tabell, rader.map((r) => r.dataset.spiller));
  if (!foer || rolig.matches) return;
  const topper = rader.map((r) => r.offsetTop);
  rader.forEach((r, i) => {
    const flytt = topper[foer.indexOf(r.dataset.spiller)] - topper[i];
    if (flytt) r.animate([{ transform: `translateY(${flytt}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2, .8, .2, 1)' });
  });
}

// ---------- Forside og historikk ----------

const kampnavn = (k) => k.lag.map((l) => l.join(' og ')).join(' – ');

function settstilling(k) {
  const s = K.stilling(k);
  const sett = s.vinner === null ? s.sett : s.sett.filter(([a, b]) => a + b > 0);
  return sett.map((x) => x.join('–')).join(', ');
}

const alleSpill = (status) => [
  ...tilstand.turneringer.map((t) => ({ t, tid: t.opprettet })),
  ...tilstand.kamper.map((k) => ({ k, tid: k.opprettet })),
].filter((x) => (x.t ?? x.k).status === status).sort((a, b) => b.tid - a.tid);

// Stillingen i korte trekk: de tre beste i en turnering, eller sett og poeng i en kamp.
function kortStilling({ t, k }) {
  let rader;
  let overskrift = '';
  if (t) {
    const tabell = T.tabell(t);
    const paaSnitt = T.ulikeKamper(tabell);
    rader = tabell.filter((r) => r.kamper).slice(0, 3).map((r) => [r.plass, r.navn, paaSnitt ? snitt(r.snitt) : r.poeng]);
    if (!rader.length) return '<p>Ingen resultater er ført ennå.</p>';
    if (paaSnitt) overskrift = '<thead><tr><td></td><th></th><th scope="col">Snitt per kamp</th></tr></thead>';
  } else {
    const s = K.stilling(k);
    const poeng = K.poengtekst(s);
    rader = [0, 1].map((l) => ['', k.lag[l].join(' og '), ...s.sett.map((x) => x[l]), poeng[l]]);
  }
  return `<table class="stilling">${overskrift}<tbody>${rader.map(([forst, navn, ...tall]) => `<tr>${t ? `<td>${forst}</td>` : ''}<th scope="row">${esc(navn)}</th>${tall.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

function visForside() {
  const [siste, ...andre] = alleSpill('aktiv');
  const antall = alleSpill('ferdig').length;
  const lenke = ({ t, k }) => (t ? `#/t/${t.id}` : `#/k/${k.id}`);
  const navn = ({ t, k }, vis = esc) => vis(t ? t.navn : kampnavn(k));
  const form = ({ t }) => (t ? t.type : 'kamp');
  const fremdrift = ({ t, k }) => (t ? `Runde ${aktuellRunde(t)} av ${t.antallRunder}` : `Sett ${K.stilling(k).sett.length}`);
  const bane = (hash, id, tittel, tekst, knapp = '') => `<a class="start" data-form="${id}" href="${hash}"><span class="felt-ovenfra">${LINJER}</span>
    <span class="tekst"><span><strong>${tittel}</strong><small>${tekst}</small></span>${knapp}</span></a>`;
  return `<header class="forsidetopp"><h1>Padelboka</h1>
    <a class="rund" href="#/innstillinger" aria-label="Innstillinger">${ikon('innstillinger')}</a></header>
    <main class="forside">
    ${siste ? `<section class="fortsett" data-form="${form(siste)}"><div><h2>${navn(siste, smal)}</h2><p><b>${formnavn[form(siste)]}</b>, ${fremdrift(siste).toLowerCase()}</p></div>
      ${kortStilling(siste)}<a class="knapp hovedknapp" href="${lenke(siste)}">Fortsett</a></section>` : ''}
    ${andre.length ? `<div class="flere">${andre.map((x) => `<a class="lenkerad" href="${lenke(x)}"><span><strong>${navn(x)}</strong><small>${formnavn[form(x)]}, ${fremdrift(x).toLowerCase()}</small></span><span class="handling">Fortsett</span></a>`).join('')}</div>` : ''}
    <nav class="baner-valg" aria-label="Start nytt spill">
      ${bane('#/ny/americano', 'americano', 'Americano', 'Ny makker hver runde', siste ? '' : '<span class="knapp hovedknapp">Start</span>')}
      ${bane('#/ny/mexicano', 'mexicano', 'Mexicano', 'Tabellen setter lagene')}
      ${bane('#/ny-kamp', 'kamp', 'Vanlig kamp', 'Game og sett, best av 3')}
    </nav>
    <a class="lenkerad historikk" href="#/historikk"><span><strong>Historikk</strong></span><small>${antall ? flertall(antall, 'ferdig spill', 'ferdige spill') : 'Tom'}</small>${ikon('frem')}</a>
    </main>`;
}

function visHistorikk() {
  const ferdige = alleSpill('ferdig');
  const rad = (href, form, tittel, ekstra, tid, type, id) => `<div class="rad" data-form="${form}"><a href="${href}"><strong>${smal(tittel)}</strong>
      ${ekstra ? `<span>${esc(ekstra)}</span>` : ''}<small><b>${formnavn[form]}</b>, ${dato(tid)}</small></a>
      <button type="button" class="rund" data-h="slett" data-type="${type}" data-id="${id}" aria-label="Slett ${esc(tittel)}">${ikon('lukk')}</button></div>`;
  return `${topp('Historikk')}<main>${ferdige.length ? `<div class="liste">${ferdige.map(({ t, k }) => {
    if (t) {
      const best = T.tabell(t).filter((r) => r.plass === 1 && r.kamper).map((r) => r.navn);
      return rad(`#/t/${t.id}/resultat`, t.type, t.navn, best.length ? `${best.join(', ')} vant` : 'Ingen resultater', t.opprettet, 't', t.id);
    }
    const v = K.stilling(k).vinner;
    return rad(`#/k/${k.id}`, 'kamp', kampnavn(k), v === null ? `Avsluttet på ${settstilling(k)}` : `${k.lag[v].join(' og ')} vant ${settstilling(k)}`, k.opprettet, 'k', k.id);
  }).join('')}</div>` : '<p class="tomt">Turneringer og kamper havner her når du avslutter dem.</p>'}</main>`;
}

// ---------- Ny turnering ----------

const STANDARDPOENG = [16, 21, 24, 32];

function utkast(type) {
  const u = tilstand.utkast;
  // Utkastet kan komme fra en eldre versjon, så alle felter kontrolleres.
  const tall = (x) => (Number.isInteger(x) && x > 0 ? x : null);
  tilstand.utkast = {
    type,
    navn: typeof u?.navn === 'string' ? u.navn : '',
    spillere: Array.isArray(u?.spillere) ? u.spillere.filter((s) => typeof s === 'string') : [],
    baner: tall(u?.baner),
    omganger: tall(u?.omganger) ?? 1,
    // Eget antall runder. Uten det følger Americano omgangene.
    runder: u?.type === type ? tall(u?.runder) : null,
    poeng: tall(u?.poeng) ?? 24,
    egetPoeng: !!u?.egetPoeng,
  };
  return tilstand.utkast;
}

// Verdier brukeren ikke har rørt, folger spillertallet.
function oppsett(u) {
  const n = u.spillere.length;
  const onsket = u.baner ?? Math.max(1, Math.floor(n / 4));
  const { baner, justert } = T.tilpassBaner(n, onsket);
  const per = u.type === 'americano' ? T.omgang(Math.max(n, T.MIN_SPILLERE), baner).runder : 1;
  const omganger = Math.max(1, Math.min(u.omganger, Math.floor(T.MAKS_RUNDER / per)));
  const antallRunder = u.runder ?? (u.type === 'americano' ? omganger * per : 7);
  return { onsket, baner, justert, per, antallRunder };
}

// Nytt spillertall eller baneantall: gå tilbake til hele omganger, og behold hvor mange det var.
function folgOmganger(u) {
  if (u.type !== 'americano' || u.runder === null) return;
  const { per } = oppsett(u);
  u.omganger = Math.max(1, Math.round(u.runder / per));
  u.runder = null;
}

function velgRunder(u, antall) {
  const { per } = oppsett(u);
  if (u.type === 'americano' && antall % per === 0) {
    u.omganger = antall / per;
    u.runder = null;
  } else u.runder = antall;
}

// Forrige og neste hele omgang. I Mexicano er steget én runde.
function rundesteg({ per, antallRunder }) {
  const ned = (Math.ceil(antallRunder / per) - 1) * per;
  const opp = (Math.floor(antallRunder / per) + 1) * per;
  return { ned: ned >= 1 ? ned : null, opp: opp <= T.MAKS_RUNDER ? opp : null };
}

const ganger = (n) => `${['', 'én', 'to', 'tre', 'fire', 'fem', 'seks', 'sju', 'åtte', 'ni', 'ti', 'elleve', 'tolv'][n] ?? n} ${n === 1 ? 'gang' : 'ganger'}`;

function rundetekst(u) {
  const n = u.spillere.length;
  if (n < T.MIN_SPILLERE) return '';
  const o = oppsett(u);
  const pauser = n - o.baner * 4;
  if (u.type === 'mexicano') {
    return pauser ? `<p class="hjelp">${flertall(pauser, 'spiller', 'spillere')} har pause hver runde. Pausene går på omgang.</p>` : '';
  }
  const f = T.rundefordeling(n, o.baner, o.antallRunder);
  const pause = f.pauser[0] ? `har pause ${ganger(f.pauser[0])}` : '';
  if (f.makkere) {
    return `<p class="hjelp"><b>${flertall(f.omganger, 'omgang', 'omganger')}.</b> Alle er makkere ${ganger(f.makkere)}${pause ? ` og ${pause}.` : '. Ingen har pause.'}</p>`;
  }
  if (f.omganger) {
    return `<p class="hjelp"><b>${flertall(f.omganger, 'omgang', 'omganger')}.</b> Alle spiller ${flertall(f.kamper[0], 'kamp', 'kamper')} og ${pause}.${f.ikkeAlleMakkere ? ' Ikke alle rekker å være makkere.' : ''}</p>`;
  }
  return `<p class="varsel">Ikke en hel omgang. ${f.kamper[0] === f.kamper[1] ? 'Alle spiller like mange kamper, men ikke alle er makkere like ofte.'
    : `Noen spiller ${flertall(f.kamper[1], 'kamp', 'kamper')}, andre ${f.kamper[0]}.`}</p>`;
}

const standardnavn = (type) => `${formnavn[type]} ${new Date().toLocaleDateString('nb-NO', { day: 'numeric', month: 'long' })}`;

const teller = (felt, verdi, min, maks, enhet) => `<div class="teller">
  <button type="button" data-h="teller" data-felt="${felt}" data-d="-1" ${verdi <= min ? 'disabled' : ''} aria-label="Færre ${enhet}">−</button>
  <output>${verdi}</output>
  <button type="button" data-h="teller" data-felt="${felt}" data-d="1" ${verdi >= maks ? 'disabled' : ''} aria-label="Flere ${enhet}">+</button></div>`;

function tidligere(valgte, handling) {
  const brukt = valgte.map((s) => s.toLocaleLowerCase('nb'));
  const ledige = tilstand.spillere.filter((s) => !brukt.includes(s.toLocaleLowerCase('nb')));
  return ledige.length ? `<h3>Tidligere spillere</h3><div class="brikker">${ledige.map((s) =>
    `<button type="button" class="brikke" data-h="${handling}" data-navn="${esc(s)}">${esc(s)}</button>`).join('')}</div>` : '';
}

function visNy(type) {
  const u = utkast(type);
  const o = oppsett(u);
  const n = u.spillere.length;
  const steg = rundesteg(o);
  const ok = n >= T.MIN_SPILLERE;
  return `${topp(`Ny ${formnavn[type]}`)}<main class="skjema oppsett">
    <div class="kolonne"><label class="felt"><span>Navn på turneringen</span>
      <input id="turneringsnavn" data-i="navn" maxlength="40" autocomplete="off" placeholder="${esc(standardnavn(type))}" value="${esc(u.navn)}"></label>
    <section><h2>Spillere <span class="antall">${n}</span></h2>
      <form class="leggtil" data-s="spiller"><input id="spillernavn" maxlength="${T.MAKS_NAVN}" autocomplete="off" autocapitalize="words" enterkeyhint="done" data-i="spiller" placeholder="Skriv et navn" aria-label="Navn på spiller"><button class="knapp">Legg til</button></form>
      ${n ? `<div class="brikker">${u.spillere.map((s, i) => `<button type="button" class="brikke valgt" data-h="fjernSpiller" data-i="${i}" aria-label="Fjern ${esc(s)}">${esc(s)}${ikon('lukk')}</button>`).join('')}</div>`
    : '<p class="hjelp">Legg til 4–24 spillere. Vil du ha liten forbokstav, sletter du den store og skriver på nytt.</p>'}
      ${tidligere(u.spillere, 'velgSpiller')}</section></div>
    <div class="kolonne"><section class="innstilling">
      <div class="tallrad"><h2>Baner</h2>${teller('baner', o.onsket, 1, T.MAKS_BANER, 'baner')}</div>
      ${ok && o.justert ? `<p class="varsel">${n} spillere fyller bare ${flertall(o.baner, 'bane', 'baner')}. Turneringen settes opp med ${flertall(o.baner, 'bane', 'baner')}.</p>` : ''}</section>
    <section class="innstilling"><div class="tallrad"><h2>Runder</h2><div class="teller">
      <button type="button" data-h="teller" data-felt="runder" data-d="-1" id="runder-ned" ${ok && steg.ned ? '' : 'disabled'} aria-label="${type === 'americano' ? 'Én omgang mindre' : 'Færre runder'}">−</button>
      <input id="antallrunder" data-i="runder" type="number" inputmode="numeric" min="1" max="${T.MAKS_RUNDER}" value="${ok || type === 'mexicano' ? o.antallRunder : ''}" placeholder="–" ${ok || type === 'mexicano' ? '' : 'disabled'} aria-label="Antall runder" aria-describedby="rundeinfo">
      <button type="button" data-h="teller" data-felt="runder" data-d="1" id="runder-opp" ${ok && steg.opp ? '' : 'disabled'} aria-label="${type === 'americano' ? 'Én omgang til' : 'Flere runder'}">+</button></div></div>
      <div id="rundeinfo" aria-live="polite">${rundetekst(u)}</div></section>
    <section><h2>Poeng per kamp</h2>
      ${valg('poeng', u.egetPoeng ? 'eget' : u.poeng, [...STANDARDPOENG.map((p) => [p, p]), ['eget', 'Eget']])}
      ${u.egetPoeng ? `<label class="felt eget"><span>Eget tall (1–${T.MAKS_POENG})</span><input id="egetpoeng" data-i="eget" type="number" inputmode="numeric" min="1" max="${T.MAKS_POENG}" value="${u.poeng || ''}"></label>` : ''}
    </section></div>
    </main><footer class="bunn"><button type="button" class="knapp stor" data-h="start" ${n < 4 ? 'disabled' : ''}>${n < 4 ? `Mangler ${flertall(4 - n, 'spiller', 'spillere')}` : 'Start turneringen'}</button></footer>`;
}

function leggTilSpiller(raatt) {
  const u = tilstand.utkast;
  const navn = raatt.trim().replace(/\s+/g, ' ');
  if (!navn) return;
  if (u.spillere.some((s) => s.toLocaleLowerCase('nb') === navn.toLocaleLowerCase('nb'))) visMelding(`${navn} er allerede med.`);
  else if (u.spillere.length >= T.MAKS_SPILLERE) visMelding(`Det er plass til høyst ${T.MAKS_SPILLERE} spillere.`);
  else { folgOmganger(u); u.spillere.push(navn); }
}

function startTurnering() {
  const u = tilstand.utkast;
  const o = oppsett(u);
  const data = {
    id: nyId(), type: u.type, navn: u.navn.trim() || standardnavn(u.type), spillere: u.spillere,
    baner: o.baner, antallRunder: o.antallRunder, poeng: u.poeng,
  };
  const feil = T.sjekkOppsett(data);
  if (feil.length) return visMelding(feil[0]);
  const t = T.nyTurnering(data);
  tilstand.turneringer.push(t);
  L.huskSpillere(tilstand, t.spillere);
  tilstand.utkast = null;
  lagre();
  if (o.justert) visMelding(`Antall baner er satt ned fra ${o.onsket} til ${o.baner}, siden dere er ${t.spillere.length} spillere.`, 6000);
  gaaTil(`#/t/${t.id}`, true);
}

// ---------- Turnering ----------

const navnPaa = (t, lag) => lagnavn(lag.map((s) => t.spillere[s]));

function banekort(t, r, k, laast) {
  const { lag, res } = t.runder[r].kamper[k];
  const halvdel = (l) => {
    const innhold = `${navnPaa(t, lag[l])}<span class="tall" data-n="${t.id}-${r}-${k}-${l}">${res ? res[l] : ''}</span>`;
    if (laast) return `<div class="halvdel">${innhold}</div>`;
    const navn = esc(lag[l].map((s) => t.spillere[s]).join(' og '));
    return `<button type="button" class="halvdel" data-h="score" data-r="${r}" data-k="${k}" data-lag="${l}" aria-label="${navn}: ${res ? `${res[l]} poeng. Rett resultatet` : 'før poeng'}">${innhold}</button>`;
  };
  const status = res ? '<span>Ført</span>' : `<span class="mangler">${laast ? 'Ikke ført' : 'Mangler resultat'}</span>`;
  return `<section class="kamp"><h3>Bane ${k + 1}${status}</h3>
    <div class="bane">${LINJER}${halvdel(0)}${halvdel(1)}${res || laast ? '' : '<span class="for-poeng" aria-hidden="true">Før poeng</span>'}</div></section>`;
}

const pauselinje = (t, runde) => (runde.pause.length
  ? `<p class="pause"><strong>Pause</strong> ${runde.pause.map((s) => esc(t.spillere[s])).join(', ')}</p>` : '');

function tabellHtml(t) {
  const rader = T.tabell(t);
  const paaSnitt = T.ulikeKamper(rader);
  const spilt = rader.some((r) => r.kamper);
  const sortert = (paa) => (paa ? ' class="sortert"' : '');
  return `<table class="tabell" data-tabell="${t.id}"><thead><tr><th scope="col"><abbr title="Plassering">Nr.</abbr></th><th scope="col" class="navn">Navn</th>
    <th scope="col"><abbr title="Kamper">K</abbr></th><th scope="col"><abbr title="Seire">S</abbr></th>
    <th scope="col"><abbr title="Poengforskjell">+/−</abbr></th><th scope="col"${sortert(paaSnitt)}>Snitt</th>
    <th scope="col"${sortert(!paaSnitt)}>Poeng</th></tr></thead><tbody>
    ${rader.map((r) => `<tr data-spiller="${r.spiller}"${spilt && r.plass === 1 ? ' class="leder"' : ''}><td>${r.plass}</td><th scope="row" class="navn">${esc(r.navn)}</th><td>${r.kamper}</td><td>${r.seire}</td>
      <td>${fortegn(r.diff)}</td><td>${snitt(r.snitt)}</td><td class="poengtall">${r.poeng}</td></tr>`).join('')}
    </tbody></table>
    <p class="hjelp">${paaSnitt ? 'Spillerne har ulikt antall kamper, så tabellen er sortert etter snittpoeng per kamp.' : 'Sortert etter totalpoeng.'} Ved likhet teller poengforskjell, deretter seire. K = kamper, S = seire.</p>`;
}

function pallHtml(t) {
  const rader = T.tabell(t);
  const paaSnitt = T.ulikeKamper(rader);
  const topp3 = rader.filter((r) => r.kamper).slice(0, 3);
  if (!topp3.length) return '<p class="tomt">Ingen resultater ble ført.</p>';
  return `<ol class="pall">${topp3.map((r, i) => `<li class="trinn${i + 1}"><strong>${smal(r.navn)}</strong><span>${paaSnitt ? `${snitt(r.snitt)} i snitt` : `${r.poeng} poeng`}</span><b>${r.plass}</b></li>`).join('')}</ol>`;
}

// Første runde som mangler resultater, ellers den siste.
function aktuellRunde(t) {
  const forste = t.runder.findIndex((r) => !T.rundeErFerdig(r));
  return forste < 0 ? t.runder.length : forste + 1;
}

function visRunde(t, nr) {
  const r = nr - 1;
  const runde = t.runder[r];
  const base = `#/t/${t.id}/runde/`;
  const laast = t.status === 'ferdig';
  const pil = (til, navn, tekst, finnes) => (finnes ? `<a class="rund" data-erstatt href="${base}${til}" aria-label="${tekst}">${ikon(navn)}</a>` : `<span class="rund tom">${ikon(navn)}</span>`);
  const mangler = runde.kamper.filter((k) => !k.res).length;
  let neste = '';
  if (!laast) {
    if (r < t.runder.length - 1) neste = `<a class="knapp stor ${mangler ? 'svak' : ''}" data-erstatt href="${base}${r + 2}">Til runde ${r + 2}</a>`;
    else if (t.runder.length < t.antallRunder) {
      const alt = T.manglendeResultater(t);
      neste = `<button type="button" class="knapp stor" data-h="nesteRunde" ${alt ? 'disabled' : ''}>Lag runde ${r + 2}</button>
        ${alt ? `<p class="hjelp midt">Før alle resultater først. ${flertall(alt, 'kamp', 'kamper')} mangler.</p>` : ''}`;
    } else neste = `<button type="button" class="knapp stor ${mangler ? 'svak' : ''}" data-h="avslutt">Avslutt turneringen</button>`;
  }
  const fort = runde.kamper.length - mangler;
  return `<div class="runde"><div class="rundetopp"><div><h2>Runde ${r + 1} <span>av ${t.antallRunder}</span></h2>
      <p>${mangler ? `${fort} av ${flertall(runde.kamper.length, 'kamp', 'kamper')} er ført` : 'Alle resultater er ført'}</p></div>
      ${pil(r, 'tilbake', 'Forrige runde', r > 0)}${pil(r + 2, 'frem', 'Neste runde', r < t.runder.length - 1)}</div>
    <div class="kamper${runde.kamper.length > 2 ? ' mange' : ''}">${runde.kamper.map((_, k) => banekort(t, r, k, laast)).join('')}</div>${pauselinje(t, runde)}<div class="neste">${neste}</div></div>`;
}

function visTurnering(t, side, nr) {
  const ferdig = t.status === 'ferdig';
  if (!side) side = ferdig ? 'resultat' : 'runde';
  if (side === 'resultat' && !ferdig) side = 'tabell';
  let innhold;
  if (side === 'resultat') {
    innhold = `<main class="resultat"><div>${pallHtml(t)}<div class="neste"><button type="button" class="knapp stor" data-h="del">Del resultatet</button>
      <button type="button" class="knapp svak" data-h="gjenapne">Åpne igjen for å rette</button></div></div><div class="tabelldel">${tabellHtml(t)}</div></main>`;
  } else {
    // Begge delene tegnes alltid. På store skjermer står de side om side, ellers vises den valgte.
    innhold = `<main class="todelt vis-${side}">${visRunde(t, nr >= 1 && nr <= t.runder.length ? nr : aktuellRunde(t))}
      <div class="tabelldel">${tabellHtml(t)}${ferdig ? '' : '<div class="neste"><button type="button" class="knapp svak" data-h="avslutt">Avslutt turneringen</button></div>'}</div></main>`;
  }
  const faner = [['runde', 'Runder'], ferdig ? ['resultat', 'Resultat'] : ['tabell', 'Tabell']];
  return `${topp(t.navn, { tilbake: ferdig ? '#/historikk' : '#/', hoyre: delknapp, under: `<b>${formnavn[t.type]}</b>, ${t.poeng} poeng per kamp` })}
    ${innhold}<nav class="faner ${t.status}" aria-label="Visning">${faner.map(([id, tekst]) =>
    `<a data-erstatt href="#/t/${t.id}/${id}" ${side === id ? 'aria-current="page"' : ''}>${tekst}</a>`).join('')}</nav>`;
}

// Poengvelgeren. Hvert trykk lagres med en gang.
function aapnePoeng(t, r, k, lag) {
  const kamp = t.runder[r].kamper[k];
  const tegn = () => {
    const { res } = kamp;
    tegnInn(dialog, `<div class="arktopp"><h2>Runde ${r + 1}, bane ${k + 1}</h2>
      <button type="button" class="rund" data-p="lukk" aria-label="Lukk">${ikon('lukk')}</button></div>
      <div class="bane velger">${LINJER}${[0, 1].map((l) => `<button type="button" class="halvdel${l === lag ? ' aktiv' : ''}" data-p="lag" data-lag="${l}" aria-pressed="${l === lag}">
        ${navnPaa(t, kamp.lag[l])}<span class="tall" data-n="velger-${l}">${res ? res[l] : '–'}</span></button>`).join('')}</div>
      <p class="hjelp midt">Velg poengene til ${esc(kamp.lag[lag].map((s) => t.spillere[s]).join(' og '))}. Det andre laget får resten.</p>
      <div class="talltavle" style="--kolonner: ${(t.poeng + 1) % 5 === 0 ? 5 : 6}">${Array.from({ length: t.poeng + 1 }, (_, p) =>
    `<button type="button" data-p="tall" data-tall="${p}" aria-pressed="${res?.[lag] === p}">${p}</button>`).join('')}</div>
      <div class="valgrad">${res ? '<button type="button" class="knapp svak" data-p="fjern">Fjern</button>' : ''}<button type="button" class="knapp hovedknapp" data-p="lukk">Ferdig</button></div>`);
  };
  dialog.className = 'ark';
  tegn();
  dialog.onclick = (e) => {
    if (e.target === dialog) return dialog.close();
    const b = e.target.closest('[data-p]');
    if (!b) return;
    const rull = dialog.querySelector('.talltavle').scrollTop;
    if (b.dataset.p === 'lukk') return dialog.close();
    if (b.dataset.p === 'lag') lag = Number(b.dataset.lag);
    if (b.dataset.p === 'tall') { T.settResultat(t, r, k, lag, Number(b.dataset.tall)); lagre(t); }
    if (b.dataset.p === 'fjern') { T.fjernResultat(t, r, k); lagre(t); }
    const velger = b.dataset.p === 'fjern' ? '[data-p="lukk"]' : Object.entries(b.dataset).map(([n, v]) => `[data-${n}="${v}"]`).join('');
    tegn();
    dialog.querySelector('.talltavle').scrollTop = rull;
    dialog.querySelector(velger)?.focus({ preventScroll: true });
  };
  dialog.onclose = tegnSkjerm;
  dialog.tabIndex = -1;
  dialog.showModal();
  dialog.focus();
}

// ---------- Vanlig kamp ----------

let kamputkast = { navn: ['', '', '', ''], gullpoeng: true };

function visNyKamp() {
  const felt = (i) => `<input id="kampnavn${i}" data-i="kampnavn" data-nr="${i}" maxlength="${T.MAKS_NAVN}" autocomplete="off" autocapitalize="words" placeholder="Spiller ${i + 1}" aria-label="Spiller ${i + 1}" value="${esc(kamputkast.navn[i])}">`;
  return `${topp('Ny vanlig kamp')}<main class="skjema nykamp">
    <section><h2>Lag 1</h2><div class="tofelt">${felt(0)}${felt(1)}</div></section>
    <section><h2>Lag 2</h2><div class="tofelt">${felt(2)}${felt(3)}</div></section>
    <section class="tett">${tidligere(kamputkast.navn, 'velgKampspiller')}</section>
    <section><h2>Ved 40–40</h2>${valg('gullpoeng', kamputkast.gullpoeng, [[true, 'Golden point'], [false, 'Fordel']])}
    <p class="hjelp">${kamputkast.gullpoeng ? 'Neste poeng avgjør gamet.' : 'Et lag må vinne to poeng på rad.'} Kampen er best av 3 sett, med tiebreak til 7 ved 6–6.</p></section>
    </main><footer class="bunn"><button type="button" class="knapp stor" data-h="startKamp">Start kampen</button></footer>`;
}

function startKamp() {
  const skrevet = kamputkast.navn.map((n) => n.trim());
  const navn = skrevet.map((n, i) => n || `Spiller ${i + 1}`);
  if (new Set(navn.map((n) => n.toLocaleLowerCase('nb'))).size < 4) return visMelding('To spillere kan ikke ha samme navn.');
  const k = K.nyKampdata({ id: nyId(), lag: [navn.slice(0, 2), navn.slice(2)], gullpoeng: kamputkast.gullpoeng });
  tilstand.kamper.push(k);
  L.huskSpillere(tilstand, skrevet.filter(Boolean));
  lagre();
  kamputkast = { navn: ['', '', '', ''], gullpoeng: k.gullpoeng };
  gaaTil(`#/k/${k.id}`, true);
}

function kampinnhold(k, laast) {
  const s = K.stilling(k);
  const tekst = K.poengtekst(s);
  const over = laast || k.status === 'ferdig';
  const sett = s.vinner === null ? s.sett : s.sett.filter(([a, b]) => a + b > 0);
  const status = s.vinner !== null ? `${k.lag[s.vinner].join(' og ')} vant` : k.status === 'ferdig' ? 'Kampen ble avsluttet før den var ferdig'
    : s.tiebreak ? 'Tiebreak til 7' : K.erGullpoeng(k, s) ? 'Golden point' : `Sett ${s.sett.length}`;
  const halvdel = (l) => {
    const innhold = `${lagnavn(k.lag[l])}<span data-n="${k.id}-${l}" class="tall${tekst[l].length > 2 ? ' ord' : ''}">${s.vinner !== null ? s.settVunnet[l] : tekst[l]}</span>`;
    const klasse = `halvdel${s.vinner === l ? ' vant' : ''}`;
    return over ? `<div class="${klasse}">${innhold}</div>`
      : `<button type="button" class="${klasse}" data-h="poengTil" data-lag="${l}" aria-label="Poeng til ${esc(k.lag[l].join(' og '))}. Står på ${tekst[l]}">${innhold}</button>`;
  };
  return `<div class="settdel"><h2>${smal(status)}</h2><table class="sett"><tbody>${[0, 1].map((l) => `<tr><th scope="row">${esc(k.lag[l].join(' og '))}</th>
    ${sett.map((x) => `<td class="${x[l] > x[1 - l] ? 'hoved' : ''}">${x[l]}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <div class="bane live${over ? ' over' : ''}">${LINJER}${halvdel(0)}${halvdel(1)}</div>`;
}

function visKamp(k) {
  const ferdig = k.status === 'ferdig';
  return `${topp('Vanlig kamp', { tilbake: ferdig ? '#/historikk' : '#/', hoyre: delknapp, under: k.gullpoeng ? 'Golden point ved 40–40' : 'Fordel ved 40–40' })}
    <main class="kampside">${kampinnhold(k)}
    <div class="kampknapper">${ferdig ? '' : '<p class="hjelp midt">Trykk på laget som vant poenget.</p>'}
    <div class="valgrad"><button type="button" class="knapp svak" data-h="angre" ${k.poeng.length ? '' : 'disabled'}>Angre poeng</button>
    ${ferdig ? '<a class="knapp hovedknapp" href="#/">Til forsiden</a>' : '<button type="button" class="knapp svak" data-h="avsluttKamp">Avslutt</button>'}</div></div></main>`;
}

// ---------- Deling ----------

function visDelt(kode) {
  const d = D.dekod(kode);
  if (!d) {
    return `${topp('Delt stilling')}<main><p class="varsel">Lenken er ødelagt eller ikke komplett. Be om å få den tilsendt på nytt.</p></main>`;
  }
  const banner = `<div class="oyeblikk"><strong>${smal(`Øyeblikksbilde fra ${datoOgTid(d.delt)}`)}</strong><p>Denne siden oppdateres ikke. Be om en ny lenke for å se siste stilling.</p></div>`;
  const { turnering: t, kamp: k } = d;
  const slutt = '<p class="midt"><a class="litenlenke" href="#/">Lag din egen turnering</a></p>';
  if (k) return `${topp('Vanlig kamp', { under: 'Delt stilling, kun visning' })}<main class="kampside">${banner}${kampinnhold(k, true)}${slutt}</main>`;
  return `${topp(t.navn, { under: `<b>${formnavn[t.type]}</b>, delt stilling, kun visning` })}<main class="delt">${banner}<div class="tabelldel">
    ${t.status === 'ferdig' ? pallHtml(t) : `<p class="hjelp">${t.runder.filter(T.rundeErFerdig).length} av ${t.antallRunder} runder er ferdig spilt.</p>`}${tabellHtml(t)}</div>
    <div class="runder"><h2>Rundene</h2>${t.runder.map((r, i) => `<details><summary>Runde ${i + 1}</summary>${r.kamper.map((_, j) => banekort(t, i, j, true)).join('')}${pauselinje(t, r)}</details>`).join('')}</div>${slutt}</main>`;
}

async function del(tittel, kode) {
  const url = `${location.origin}${location.pathname}#del=${kode}`;
  if (navigator.share) {
    try { await navigator.share({ title: tittel, text: `${tittel} (stillingen ${datoOgTid(Date.now())})`, url }); return; } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  await kopier(url, 'Lenken er kopiert. Den viser stillingen akkurat nå, og oppdateres ikke.', 'Den viser stillingen akkurat nå, og oppdateres ikke.');
}

async function kopier(url, beskjed, forklaring) {
  try {
    await navigator.clipboard.writeText(url);
    if (beskjed) visMelding(beskjed, 5000);
    return true;
  } catch {
    // Nettlesere inne i andre apper slipper ikke alltid til. Da kan lenken kopieres for hånd.
    dialog.className = 'boks';
    dialog.innerHTML = `<h2>Kopier lenken</h2><p>${esc(forklaring)}</p><textarea readonly rows="4">${esc(url)}</textarea>
      <form method="dialog" class="valgrad"><button class="knapp">Lukk</button></form>`;
    dialog.onclick = null;
    dialog.onclose = null;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector('textarea').select();
    return false;
  }
}

// ---------- Legg til på hjemskjermen ----------

const VALGNOKKEL = 'padelboka.installer';
const panel = document.getElementById('installer');
const somApp = matchMedia('(display-mode: standalone)');
let installerbar = null; // hendelsen fra Android og PC som lar oss vise en egen installer-knapp
let ventetFerdig = false;

const variant = () => I.finnVariant({
  ua: navigator.userAgent, platform: navigator.platform, maxTouchPoints: navigator.maxTouchPoints,
  standalone: somApp.matches || navigator.standalone === true,
});

function lagreValg(valg) {
  try { localStorage.setItem(VALGNOKKEL, JSON.stringify(valg)); } catch { /* da vises panelet igjen neste gang */ }
}
const utsettPanel = () => lagreValg({ til: Date.now() + I.UTSETT_MS });

const KOPIKNAPP = '<button type="button" class="knapp full" data-inst="kopier">Kopier lenken</button>';

function veiledning(v) {
  if (v === 'installert') return '<p>Du bruker allerede Padelboka som app.</p>';
  const deler = [];
  if (installerbar) deler.push('<button type="button" class="knapp full" data-inst="installer">Installer appen</button>');
  else if (v === 'pc') deler.push('<p>I Chrome og Edge ligger installering til høyre i adressefeltet. Vil du ha Padelboka på telefonen, åpner du siden der.</p>');
  else {
    if (v.endsWith('-app')) deler.push('<p class="viktig">Du ser siden inne i en annen app. Åpne den i nettleseren først.</p>');
    deler.push(`<ol class="steg">${I.steg(v).map((s) => `<li>${ikon(s.ikon)}<div>${s.ikon === 'kopi' ? KOPIKNAPP : `<strong>${s.tekst}</strong>`}${s.detalj ? `<small>${s.ekstraikon ? ikon(s.ekstraikon) : ''}${s.detalj}</small>` : ''}</div></li>`).join('')}</ol>`);
  }
  if (v === 'pc' && !installerbar) deler.push(KOPIKNAPP);
  if (I.erIos(v) && !v.endsWith('-app') && (tilstand.turneringer.length || tilstand.kamper.length)) {
    deler.push('<div class="flytt"><p>Spillene dine her følger ikke nødvendigvis med. Eksporter dem, og importer filen i appen.</p><button type="button" class="knapp svak" data-inst="eksporter">Eksporter</button></div>');
  }
  return deler.join('');
}

const veiledningstopp = `<div class="installertopp"><img src="ikoner/ikon.svg" alt="" width="48" height="48"><div><h2>Legg til på hjemskjermen</h2>
  <p>Åpnes i fullskjerm og virker uten nett.</p></div><button type="button" class="rund" data-inst="lukk" aria-label="Lukk">${ikon('lukk')}</button></div>`;

function tegnPanel(forside) {
  const v = variant();
  let valg = {};
  try { valg = I.lesValg(localStorage.getItem(VALGNOKKEL)); } catch { /* ingen lagring */ }
  // Går brukeren videre uten å svare, regnes det som «Ikke nå».
  if (!panel.hidden && !forside) utsettPanel();
  const vis = I.skalVises({ variant: v, forside, aktivtSpill: alleSpill('aktiv').length > 0, valg, naa: Date.now() })
    // Android trenger et øyeblikk på å melde fra om at appen kan installeres direkte.
    && (!v.startsWith('android') || v === 'android-app' || installerbar || ventetFerdig);
  panel.hidden = !vis;
  if (vis) {
    panel.innerHTML = `${veiledningstopp}${veiledning(v)}<div class="valgrad"><button type="button" class="knapp svak" data-inst="ikkeNaa">Ikke nå</button>
      <button type="button" class="knapp svak" data-inst="aldri">Ikke vis igjen</button></div>`;
  }
  app.style.paddingBottom = vis ? `${panel.offsetHeight}px` : '';
}

function aapneVeiledning() {
  dialog.className = 'ark installer';
  dialog.innerHTML = `${veiledningstopp}${veiledning(variant())}`;
  dialog.onclose = null;
  dialog.onclick = (e) => { if (e.target === dialog) dialog.close(); else installervalg(e); };
  dialog.tabIndex = -1;
  dialog.showModal();
  dialog.focus();
}

async function installervalg(e) {
  const knapp = e.target.closest('[data-inst]');
  if (!knapp) return;
  const hva = knapp.dataset.inst;
  if (hva === 'eksporter') { eksporter(); return; }
  if (hva === 'kopier') {
    // Bekreftes i knappen, for en vanlig beskjed ville havnet bak dialogen.
    if (await kopier(location.origin + location.pathname, '', 'Lim den inn i nettleseren.')) knapp.textContent = 'Lenken er kopiert';
    return;
  }
  if (hva === 'installer') {
    const hendelse = installerbar;
    installerbar = null; // kan bare brukes én gang
    hendelse.prompt();
    const { outcome } = await hendelse.userChoice;
    if (outcome === 'accepted') lagreValg({ aldri: true });
    else utsettPanel();
  } else if (hva === 'aldri') lagreValg({ aldri: true });
  else if (!dialog.open) utsettPanel();
  if (dialog.open) dialog.close();
  tegnPanel(erForside());
}

panel.addEventListener('click', installervalg);
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installerbar = e;
  tegnPanel(erForside());
});
addEventListener('appinstalled', () => {
  installerbar = null;
  lagreValg({ aldri: true });
  tegnPanel(erForside());
});
setTimeout(() => { ventetFerdig = true; tegnPanel(erForside()); }, 2000);

// ---------- Innstillinger ----------

const tema = () => document.documentElement.dataset.tema || 'auto';

function brukTema() {
  const moerkt = tema() === 'morkt' || (tema() === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name="theme-color"]').content = moerkt ? '#131415' : '#e8ebee';
}

function visInnstillinger() {
  return `${topp('Innstillinger')}<main class="skjema">
    <section><h2>Tema</h2>${valg('tema', tema(), [['auto', 'Automatisk'], ['lyst', 'Lyst'], ['morkt', 'Mørkt']])}</section>
    <section><h2>Sikkerhetskopi</h2><p class="hjelp">Alt lagres bare i denne nettleseren. Ta en kopi hvis du bytter telefon, eller vil flytte data fra Safari til appen på hjemskjermen.</p>
      <div class="valgrad"><button type="button" class="knapp" data-h="eksporter">Eksporter</button><button type="button" class="knapp svak" data-h="velgFil">Importer</button></div>
      <input type="file" id="fil" accept=".json,application/json" hidden>
      <p class="hjelp">Import legger til det som mangler. Ingenting slettes.</p></section>
    <section><button type="button" class="lenkerad" data-h="veiledning"><span><strong>Legg til på hjemskjermen</strong><small>Åpnes i fullskjerm og virker uten nett.</small></span>${ikon('frem')}</button></section>
    <section><h2>Huskede spillere</h2>${tilstand.spillere.length ? `<div class="brikker">${tilstand.spillere.map((s) =>
    `<button type="button" class="brikke" data-h="glemSpiller" data-navn="${esc(s)}" aria-label="Glem ${esc(s)}">${esc(s)}${ikon('lukk')}</button>`).join('')}</div>` : '<p class="hjelp">Navn du bruker, dukker opp her.</p>'}</section></main>`;
}

async function eksporter() {
  const navn = `padelboka-${new Date().toLocaleDateString('sv-SE')}.json`;
  const fil = new File([L.eksporter(tilstand)], navn, { type: 'application/json' });
  // På telefon er delearket den sikreste måten å få lagret en fil fra hjemskjerm-appen.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [fil] })) {
    try { await navigator.share({ files: [fil] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(fil);
  a.download = navn;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

async function importerFil(fil) {
  try {
    const inn = L.importer(tilstand, await fil.text());
    tilstand = inn.tilstand;
    lagre();
    tegnSkjerm();
    visMelding((inn.hentet ? `Hentet ${flertall(inn.hentet, 'spill', 'spill')}.` : 'Alt i filen var her fra før.')
      + (inn.hoppetOver ? ` ${inn.hoppetOver} kunne ikke leses.` : ''), 5000);
  } catch (e) {
    visMelding(e.message, 6000);
  }
}

// ---------- Ruter og tegning ----------

function rute() {
  const h = location.hash;
  if (h.startsWith('#del=')) return { navn: 'del', kode: h.slice(5) };
  const [navn = '', id, side, nr] = h.replace(/^#\/?/, '').split('/');
  return { navn, id, side, nr: Number(nr) };
}

// Styrer banefargen på hele siden.
function spillform(r, t, k) {
  if (r.navn === 'del') {
    const d = D.dekod(r.kode);
    return d?.turnering?.type ?? (d?.kamp ? 'kamp' : 'americano');
  }
  if (t) return t.type;
  return k || r.navn === 'ny-kamp' ? 'kamp' : r.navn === 'ny' && r.id === 'mexicano' ? 'mexicano' : 'americano';
}

function erForside() {
  const r = rute();
  return !['del', 'ny', 'ny-kamp', 'historikk', 'innstillinger'].includes(r.navn)
    && !(r.navn === 't' && finnTurnering(r.id)) && !(r.navn === 'k' && finnKamp(r.id));
}

function tegnSkjerm() {
  const r = rute();
  const t = r.navn === 't' && finnTurnering(r.id);
  if (t && (r.side === 'runde' || (!r.side && t.status === 'aktiv')) && !(r.nr >= 1 && r.nr <= t.runder.length)) {
    // Rundenummeret låses i adressen, så skjermen ikke hopper videre når siste resultat føres.
    r.side = 'runde';
    r.nr = aktuellRunde(t);
    history.replaceState(null, '', `#/t/${t.id}/runde/${r.nr}`);
  }
  const k = r.navn === 'k' && finnKamp(r.id);
  let html;
  if (r.navn === 'del') html = visDelt(r.kode);
  else if (r.navn === 'ny') html = visNy(r.id === 'mexicano' ? 'mexicano' : 'americano');
  else if (r.navn === 'ny-kamp') html = visNyKamp();
  else if (r.navn === 'historikk') html = visHistorikk();
  else if (r.navn === 'innstillinger') html = visInnstillinger();
  else if (t) html = visTurnering(t, r.side, r.nr);
  else if (k) html = visKamp(k);
  else html = visForside();
  const sammeSide = location.hash === forrigeRute;
  const rull = sammeSide ? scrollY : 0;
  const fokus = sammeSide && document.activeElement?.id;
  document.documentElement.dataset.form = spillform(r, t, k);
  app.className = !['ny-kamp', 'historikk', 'innstillinger'].includes(r.navn) ? 'bred' : '';
  tegnInn(app, html);
  glidRader();
  tegnPanel(erForside());
  scrollTo(0, rull);
  if (fokus) document.getElementById(fokus)?.focus({ preventScroll: true });
  forrigeRute = location.hash;
  const tittel = app.querySelector('h1').textContent;
  document.title = tittel === 'Padelboka' ? tittel : `${tittel} – Padelboka`;
  holdVaaken((t || k) && (t || k).status === 'aktiv');
}

// ---------- Hendelser ----------

const handlinger = {
  slett: async ({ type, id }) => {
    const x = type === 't' ? finnTurnering(id) : finnKamp(id);
    if (!await bekreft({ tittel: 'Slette for godt?', tekst: `«${type === 't' ? x.navn : kampnavn(x)}» forsvinner fra historikken. Det kan ikke angres.`, ja: 'Slett', farlig: true })) return;
    const felt = type === 't' ? 'turneringer' : 'kamper';
    tilstand[felt] = tilstand[felt].filter((y) => y.id !== id);
    lagre();
  },
  fjernSpiller: ({ i }) => { folgOmganger(tilstand.utkast); tilstand.utkast.spillere.splice(Number(i), 1); lagre(); },
  velgSpiller: ({ navn }) => { leggTilSpiller(navn); lagre(); },
  teller: ({ felt, d }) => {
    const u = tilstand.utkast, o = oppsett(u);
    if (felt === 'baner') { folgOmganger(u); u.baner = o.onsket + Number(d); }
    else velgRunder(u, d === '1' ? rundesteg(o).opp : rundesteg(o).ned);
    lagre();
  },
  poeng: ({ verdi }) => {
    tilstand.utkast.egetPoeng = verdi === 'eget';
    if (verdi !== 'eget') tilstand.utkast.poeng = Number(verdi);
    lagre();
  },
  start: startTurnering,
  score: ({ r, k, lag }, m) => aapnePoeng(m.t, Number(r), Number(k), Number(lag)),
  nesteRunde: (_, { t }) => {
    T.lagNesteRunde(t);
    lagre(t);
    gaaTil(`#/t/${t.id}/runde/${t.runder.length}`, true);
  },
  avslutt: async (_, { t }) => {
    const mangler = T.manglendeResultater(t) + (t.antallRunder - t.runder.length) * t.baner;
    if (!await bekreft({
      tittel: 'Avslutte turneringen?', ja: 'Avslutt',
      tekst: mangler ? `${flertall(mangler, 'kamp', 'kamper')} mangler resultat og teller ikke med.` : 'Alle resultater er ført. Du kan åpne den igjen hvis noe må rettes.',
    })) return;
    t.status = 'ferdig';
    lagre(t);
    gaaTil(`#/t/${t.id}/resultat`, true);
  },
  gjenapne: (_, { t }) => { t.status = 'aktiv'; lagre(t); gaaTil(`#/t/${t.id}/runde`, true); },
  del: (_, { t, k }) => (t ? del(t.navn, D.kodTurnering(t)) : del(kampnavn(k), D.kodKamp(k))),
  velgKampspiller: ({ navn }) => {
    const ledig = kamputkast.navn.findIndex((n) => !n.trim());
    if (ledig < 0) visMelding('Alle fire plassene er fylt.');
    else kamputkast.navn[ledig] = navn;
  },
  gullpoeng: ({ verdi }) => { kamputkast.gullpoeng = verdi === 'true'; },
  startKamp,
  poengTil: ({ lag }, { k }) => {
    // Hindrer at et dobbelttrykk gir to poeng.
    if (Date.now() - sistePoengtrykk < 400) return;
    sistePoengtrykk = Date.now();
    K.giPoeng(k, Number(lag));
    lagre(k);
    navigator.vibrate?.(30);
  },
  angre: (_, { k }) => { K.angrePoeng(k); lagre(k); },
  avsluttKamp: async (_, { k }) => {
    if (!await bekreft({ tittel: 'Avslutte kampen?', tekst: 'Kampen er ikke ferdigspilt. Den lagres i historikken med stillingen slik den er nå.', ja: 'Avslutt' })) return;
    k.status = 'ferdig';
    lagre(k);
  },
  tema: ({ verdi }) => {
    document.documentElement.dataset.tema = verdi;
    try { localStorage.setItem('padelboka.tema', verdi); } catch { /* temaet gjelder til siden lukkes */ }
    brukTema();
  },
  eksporter,
  veiledning: aapneVeiledning,
  velgFil: () => document.getElementById('fil').click(),
  glemSpiller: async ({ navn }) => {
    if (!await bekreft({ tittel: `Glemme ${navn}?`, tekst: 'Navnet foreslås ikke lenger. Turneringer og kamper beholdes.', ja: 'Glem', farlig: true })) return;
    tilstand.spillere = tilstand.spillere.filter((s) => s !== navn);
    lagre();
  },
};
const UTEN_TEGNING = new Set(['score', 'del', 'eksporter', 'veiledning', 'velgFil', 'start', 'startKamp']);

app.addEventListener('click', async (e) => {
  const lenke = e.target.closest('a[data-erstatt]');
  if (lenke) {
    // Blaing mellom runder og faner skal ikke fylle opp tilbake-knappen.
    e.preventDefault();
    gaaTil(lenke.getAttribute('href'), true);
    return;
  }
  const b = e.target.closest('[data-h]');
  if (!b || b.disabled) return;
  const r = rute();
  await handlinger[b.dataset.h](b.dataset, { t: finnTurnering(r.id), k: finnKamp(r.id) });
  if (!UTEN_TEGNING.has(b.dataset.h)) tegnSkjerm();
});

app.addEventListener('submit', (e) => {
  e.preventDefault();
  const felt = document.getElementById('spillernavn');
  leggTilSpiller(felt.value);
  lagre();
  felt.focus();
  tegnSkjerm();
});

// Husker for hvert navnefelt hvor brukeren selv har valgt liten forbokstav.
const navnefelt = new WeakMap();

function storForbokstav(felt) {
  const ny = rettForbokstaver(navnefelt.get(felt) ?? nyttNavnefelt(felt.defaultValue), felt.value);
  navnefelt.set(felt, ny);
  if (ny.verdi === felt.value) return;
  const markoer = felt.selectionStart;
  felt.value = ny.verdi;
  felt.setSelectionRange(markoer, markoer);
}

// Bare teksten og knappene oppdateres, så feltet beholder fokus og et trykk på «Start» ikke går tapt.
function skrivRunder(felt) {
  const antall = Number(felt.value);
  if (!Number.isInteger(antall) || antall < 1 || antall > T.MAKS_RUNDER) return;
  const u = tilstand.utkast;
  velgRunder(u, antall);
  const steg = rundesteg(oppsett(u));
  document.getElementById('runder-ned').disabled = !steg.ned;
  document.getElementById('runder-opp').disabled = !steg.opp;
  document.getElementById('rundeinfo').innerHTML = rundetekst(u);
}

app.addEventListener('focusin', ({ target }) => { if (target.id === 'antallrunder') target.select(); });

// Tastaturer som foreslår ord, er ferdige med ordet først her.
app.addEventListener('compositionend', ({ target }) => {
  if (!['spiller', 'kampnavn'].includes(target.dataset.i)) return;
  storForbokstav(target);
  if (target.dataset.i === 'kampnavn') kamputkast.navn[target.dataset.nr] = target.value;
});

app.addEventListener('input', ({ target, isComposing }) => {
  const { i, nr } = target.dataset;
  if ((i === 'spiller' || i === 'kampnavn') && !isComposing) storForbokstav(target);
  if (i === 'runder') skrivRunder(target);
  else if (i === 'navn') tilstand.utkast.navn = target.value;
  else if (i === 'eget') tilstand.utkast.poeng = Number.parseInt(target.value, 10) || 0;
  else if (i === 'kampnavn') { kamputkast.navn[nr] = target.value; return; }
  else return;
  lagre();
});

app.addEventListener('change', ({ target }) => {
  if (target.id === 'antallrunder' && tilstand.utkast) target.value = oppsett(tilstand.utkast).antallRunder;
  if (target.id !== 'fil' || !target.files.length) return;
  importerFil(target.files[0]);
  target.value = '';
});

addEventListener('hashchange', () => { if (dialog.open) dialog.close(); tegnSkjerm(); });

// Er siden åpen i to faner, folger de samme data.
addEventListener('storage', (e) => {
  if (e.key !== L.NOKKEL) return;
  if (dialog.open) dialog.close();
  tilstand = tomLesing();
  tegnSkjerm();
});

// ---------- Våken skjerm ----------

let vaakenlaas = null;
let vilVaereVaaken = false;

async function holdVaaken(paa) {
  vilVaereVaaken = !!paa;
  if (!vilVaereVaaken) { vaakenlaas?.release(); vaakenlaas = null; return; }
  if (vaakenlaas || !navigator.wakeLock || document.visibilityState !== 'visible') return;
  try {
    const laas = await navigator.wakeLock.request('screen');
    if (!vilVaereVaaken || vaakenlaas) { laas.release(); return; }
    vaakenlaas = laas;
    laas.addEventListener('release', () => { if (vaakenlaas === laas) vaakenlaas = null; });
  } catch { /* for eksempel strømsparing */ }
}

// ---------- Uten nett og nye versjoner ----------

async function startServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const linje = document.getElementById('oppdatering');
  const knapp = document.getElementById('oppdater-knapp');
  let lastPaaNytt = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (lastPaaNytt) location.reload(); });
  try {
    const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    knapp.addEventListener('click', () => {
      if (!reg.waiting) { location.reload(); return; }
      lastPaaNytt = true;
      knapp.disabled = true;
      knapp.textContent = 'Oppdaterer …';
      reg.waiting.postMessage('oppdater');
    });
    if (reg.waiting && navigator.serviceWorker.controller) {
      // En ny versjon lå klar ved oppstart og tas i bruk med en gang. Nettleseren kan bruke lang tid på byttet.
      // Da viser vi heller knappen, så siden ikke lastes på nytt midt i en kamp.
      lastPaaNytt = true;
      reg.waiting.postMessage('oppdater');
      setTimeout(() => { lastPaaNytt = false; linje.hidden = false; }, 1500);
    }
    const folg = (sw) => sw?.addEventListener('statechange', () => {
      if (sw.state === 'installed' && navigator.serviceWorker.controller) linje.hidden = false;
    });
    folg(reg.installing);
    reg.addEventListener('updatefound', () => folg(reg.installing));
    const sjekk = () => reg.update().catch(() => { /* uten nett */ });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sjekk(); });
    setInterval(sjekk, 60 * 60 * 1000);
  } catch { /* siden virker også uten */ }
}

document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') holdVaaken(vilVaereVaaken); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', brukTema);
brukTema();
tegnSkjerm();
startServiceWorker();
