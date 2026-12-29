// Turneringslogikk for Americano og Mexicano. Ingen kobling til skjermen, så alt kan testes i Node.
// Spillere er alltid tall: plassen de har i turneringens spillerliste.

export const MIN_SPILLERE = 4;
export const MAKS_SPILLERE = 24;
export const MAKS_BANER = 6;
export const MAKS_RUNDER = 500;
export const MAKS_POENG = 99;
export const MAKS_NAVN = 24;
const MAKS_TITTEL = 40;

const heltall = (x, min, maks) => Number.isInteger(x) && x >= min && x <= maks;

function stokk(liste, rng) {
  const ut = [...liste];
  for (let i = ut.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [ut[i], ut[j]] = [ut[j], ut[i]];
  }
  return ut;
}

// ---------- Oppsett ----------

export function tilpassBaner(antallSpillere, onsket) {
  const plassTil = Math.max(1, Math.floor(antallSpillere / 4));
  const baner = Math.min(onsket, plassTil);
  return { baner, justert: baner < onsket };
}

const storsteFellesDeler = (a, b) => (b ? storsteFellesDeler(b, a % b) : a);

// Én omgang i Americano. Når det går opp, er alle makkere med alle nøyaktig én gang (komplett).
// Ellers er det færrest mulig runder som gir alle like mange kamper og like mange pauser.
export function omgang(antallSpillere, baner) {
  const plasser = baner * 4;
  const alleMakkere = (antallSpillere * (antallSpillere - 1)) / plasser;
  if (Number.isInteger(alleMakkere)) return { runder: alleMakkere, komplett: true };
  return { runder: antallSpillere / storsteFellesDeler(antallSpillere, plasser), komplett: false };
}

// Hva et antall runder betyr for spillerne. Alt her er garantert av måten oppsettet lages på.
export function rundefordeling(antallSpillere, baner, antallRunder) {
  const { runder, komplett } = omgang(antallSpillere, baner);
  const omganger = antallRunder / runder;
  const kamper = (antallRunder * baner * 4) / antallSpillere;
  return {
    omganger: Number.isInteger(omganger) ? omganger : null,
    makkere: komplett && Number.isInteger(omganger) ? omganger : null,
    // Færrest og flest kamper en spiller får. Like tall betyr at alle får like mange.
    kamper: [Math.floor(kamper), Math.ceil(kamper)],
    pauser: [antallRunder - Math.ceil(kamper), antallRunder - Math.floor(kamper)],
    // Det finnes ikke nok lagplasser til at alle kan ha vært makkere.
    ikkeAlleMakkere: antallRunder * baner * 4 < antallSpillere * (antallSpillere - 1),
  };
}

export function sjekkOppsett({ spillere, baner, antallRunder, poeng }) {
  const feil = [];
  if (spillere.length < MIN_SPILLERE) feil.push(`Du trenger minst ${MIN_SPILLERE} spillere.`);
  if (spillere.length > MAKS_SPILLERE) feil.push(`Det er plass til høyst ${MAKS_SPILLERE} spillere.`);
  if (spillere.some((s) => !s.trim())) feil.push('Alle spillere må ha et navn.');
  if (new Set(spillere.map((s) => s.trim().toLocaleLowerCase('nb'))).size !== spillere.length) {
    feil.push('To spillere kan ikke ha samme navn.');
  }
  if (!heltall(baner, 1, MAKS_BANER)) feil.push(`Antall baner må være 1–${MAKS_BANER}.`);
  if (!heltall(antallRunder, 1, MAKS_RUNDER)) feil.push(`Antall runder må være 1–${MAKS_RUNDER}.`);
  if (!heltall(poeng, 1, MAKS_POENG)) feil.push(`Poeng per kamp må være 1–${MAKS_POENG}.`);
  return feil;
}

export function nyTurnering({ id, type, navn, spillere, baner, antallRunder, poeng }, rng = Math.random, naa = Date.now()) {
  const feil = sjekkOppsett({ spillere, baner, antallRunder, poeng });
  if (feil.length) throw new Error(feil.join(' '));
  const t = {
    id, type, navn: navn.trim().slice(0, MAKS_TITTEL),
    spillere: spillere.map((s) => s.trim().slice(0, MAKS_NAVN)),
    baner: tilpassBaner(spillere.length, baner).baner,
    antallRunder, poeng, status: 'aktiv', opprettet: naa, endret: naa, runder: [],
  };
  if (type === 'americano') t.runder = lagAmericano(t.spillere.length, t.baner, antallRunder, rng);
  else t.runder.push(lagMexicanoRunde(t, rng));
  return t;
}

// ---------- Pauser ----------

// Færrest pauser går først. Ved likhet: den som har spilt lengst siden forrige pause, så loddtrekning.
export function velgPauser(antallSpillere, antallPauser, tidligere, rng) {
  const antall = Array(antallSpillere).fill(0);
  const sist = Array(antallSpillere).fill(-1);
  tidligere.forEach((pauser, r) => pauser.forEach((s) => { antall[s]++; sist[s] = r; }));
  return stokk(antall.keys(), rng)
    .sort((a, b) => antall[a] - antall[b] || sist[a] - sist[b])
    .slice(0, antallPauser);
}

// ---------- Americano ----------

const MAKKERVEKT = 10;
const PAUSEVEKT = 4; // for pauser to runder på rad

// Ett oppsett er en liste med runder. Hver runde er alle spillerne på rad:
// fire og fire på hver bane (to makkere, så to motstandere), og til slutt de som har pause.
class Oppsett {
  constructor(n, baner, runder) {
    this.n = n;
    this.iSpill = baner * 4;
    this.runder = runder;
    this.makker = new Int16Array(n * n);
    this.motstander = new Int16Array(n * n);
    this.kostnad = 0;
    this.pause = new Uint8Array(n * runder.length);
    runder.forEach((r, i) => r.slice(this.iSpill).forEach((s) => { this.pause[i * n + s] = 1; }));
    for (const r of runder) for (let k = 0; k < this.iSpill; k += 4) this.tell(r, k, 1);
    if (this.iSpill < n) for (let s = 0; s < n; s++) this.kostnad += PAUSEVEKT * this.pauserPaaRad(s);
  }

  par(tabell, a, b, d, vekt) {
    const i = a < b ? a * this.n + b : b * this.n + a;
    const c = tabell[i];
    this.kostnad += vekt * ((c + d) * (c + d) - c * c);
    tabell[i] = c + d;
  }

  tell(r, k, d) {
    const a = r[k], b = r[k + 1], c = r[k + 2], e = r[k + 3];
    this.par(this.makker, a, b, d, MAKKERVEKT);
    this.par(this.makker, c, e, d, MAKKERVEKT);
    this.par(this.motstander, a, c, d, 1);
    this.par(this.motstander, a, e, d, 1);
    this.par(this.motstander, b, c, d, 1);
    this.par(this.motstander, b, e, d, 1);
  }

  // Bytter spillerne på plass i og j i samme runde.
  bytt(r, i, j) {
    const ki = i < this.iSpill ? i - (i % 4) : -1;
    const kj = j < this.iSpill ? j - (j % 4) : -1;
    if (ki >= 0) this.tell(r, ki, -1);
    if (kj >= 0 && kj !== ki) this.tell(r, kj, -1);
    [r[i], r[j]] = [r[j], r[i]];
    if (ki >= 0) this.tell(r, ki, 1);
    if (kj >= 0 && kj !== ki) this.tell(r, kj, 1);
  }

  harPause(r, spiller) { return this.pause[r * this.n + spiller] === 1; }

  pauserPaaRad(spiller) {
    let antall = 0;
    for (let r = 1; r < this.runder.length; r++) {
      if (this.harPause(r, spiller) && this.harPause(r - 1, spiller)) antall++;
    }
    return antall;
  }

  // Etter hver runde må alle ha like mange pauser, eller høyst én fra hverandre.
  pauserErRettferdige(spiller) {
    const perRunde = this.n - this.iSpill;
    let antall = 0;
    for (let r = 0; r < this.runder.length; r++) {
      if (this.harPause(r, spiller)) antall++;
      const snitt = (perRunde * (r + 1)) / this.n;
      if (antall < Math.floor(snitt) || antall > Math.ceil(snitt)) return false;
    }
    return true;
  }
}

// Ferdig utregnede grunnrunder. Når alle legger til 1 (modulo) for hver runde, får alle hver makker
// nøyaktig én gang og hver motstander nøyaktig to ganger. For 9 spillere finnes ikke en slik runde.
const GRUNNRUNDER = {
  5: [1, 3, 4, 0, 2],
  8: [6, 4, 0, 7, 5, 1, 2, 3],
  12: [8, 7, 10, 1, 0, 3, 4, 9, 2, 6, 5, 11],
  13: [1, 2, 0, 6, 4, 9, 7, 10, 5, 3, 12, 8, 11],
  16: [11, 7, 2, 8, 14, 13, 6, 9, 1, 3, 0, 5, 4, 12, 15, 10],
  17: [16, 9, 7, 4, 14, 3, 11, 10, 1, 13, 2, 0, 8, 12, 15, 6, 5],
  20: [8, 19, 2, 4, 5, 12, 0, 3, 9, 10, 14, 1, 6, 15, 18, 7, 17, 13, 11, 16],
  21: [12, 3, 14, 15, 7, 4, 20, 1, 16, 9, 0, 5, 10, 18, 11, 17, 2, 6, 8, 19, 13],
  24: [21, 5, 10, 12, 23, 1, 20, 2, 6, 19, 4, 16, 22, 13, 0, 8, 9, 15, 3, 7, 17, 18, 11, 14],
};

// Rundkjøringsmetoden: gir hver makker nøyaktig én gang når alle, eller alle unntatt én, spiller.
function rundkjoring(n, antallRunder) {
  const oddetall = n % 2 === 1;
  const m = oddetall ? n : n - 1;
  const grunn = GRUNNRUNDER[n];
  return Array.from({ length: antallRunder }, (_, nr) => {
    const r = nr % m;
    if (grunn) return grunn.map((s) => (!oddetall && s === n - 1 ? s : (s + r) % m));
    const rad = oddetall ? [] : [n - 1, r];
    for (let i = 1; i <= (m - 1) / 2; i++) rad.push((r + i) % m, (r - i + m) % m);
    if (oddetall) rad.push(r);
    return rad;
  });
}

function tilfeldigStart(n, baner, antallRunder, rng) {
  const pauser = [];
  return Array.from({ length: antallRunder }, () => {
    const p = velgPauser(n, n - baner * 4, pauser, rng);
    pauser.push(p);
    const spiller = [...Array(n).keys()].filter((s) => !p.includes(s));
    return [...stokk(spiller, rng), ...p];
  });
}

// Prøver mange små bytter. Forverringer godtas av og til i starten, så søket ikke låser seg.
function forbedre(o, forsok, startTemp, rng) {
  const { runder, iSpill, n } = o;
  const tall = (maks) => Math.floor(rng() * maks);
  let best = o.kostnad;
  let besteRunder = runder.map((r) => [...r]);
  const sluttTemp = 0.3;
  for (let f = 0; f < forsok; f++) {
    const temp = startTemp * (sluttTemp / startTemp) ** (f / forsok);
    const for_ = o.kostnad;
    const r1 = tall(runder.length);
    const rad = runder[r1];
    const valg = rng();
    let angre;
    if (valg < 0.2 && iSpill < n && runder.length > 1) {
      // Bytt pause mellom to spillere i to ulike runder.
      const r2 = tall(runder.length);
      if (r1 === r2) continue;
      const rad2 = runder[r2];
      const ia = iSpill + tall(n - iSpill), jb = iSpill + tall(n - iSpill);
      const a = rad[ia], b = rad2[jb];
      const ib = rad.indexOf(b), ja = rad2.indexOf(a);
      if (a === b || ib >= iSpill || ja >= iSpill) continue;
      const paaRad = o.pauserPaaRad(a) + o.pauserPaaRad(b);
      const bytt = () => {
        o.bytt(rad, ia, ib);
        o.bytt(rad2, ja, jb);
        for (const i of [r1 * n + a, r1 * n + b, r2 * n + a, r2 * n + b]) o.pause[i] ^= 1;
      };
      bytt();
      if (!o.pauserErRettferdige(a) || !o.pauserErRettferdige(b)) { bytt(); continue; }
      const ekstra = PAUSEVEKT * (o.pauserPaaRad(a) + o.pauserPaaRad(b) - paaRad);
      o.kostnad += ekstra;
      angre = () => { bytt(); o.kostnad -= ekstra; };
    } else if (valg < 0.6 && iSpill > 4) {
      // Bytt hele lag mellom to baner. Makkerne beholdes, motstanderne endres.
      const i = tall(iSpill / 2) * 2, j = tall(iSpill / 2) * 2;
      if (i >> 2 === j >> 2) continue;
      angre = () => { o.bytt(rad, i, j); o.bytt(rad, i + 1, j + 1); };
      angre();
    } else {
      const i = tall(iSpill), j = tall(iSpill);
      if (i >> 1 === j >> 1) continue;
      angre = () => o.bytt(rad, i, j);
      angre();
    }
    const endring = o.kostnad - for_;
    if (endring > 0 && rng() >= Math.exp(-endring / temp)) angre();
    else if (o.kostnad < best) {
      best = o.kostnad;
      besteRunder = runder.map((r) => [...r]);
    }
  }
  return { kostnad: best, runder: besteRunder };
}

// ---------- Komplette omganger ----------
// Oppsettet er en lang liste med lag. Lagene spilles i rekkefølge, 2 × baner lag i hver runde.
// Lag i samme gruppe kan bytte plass uten at pausene blir urettferdige: i en gruppe spiller ingen to ganger.

const GJENTAKSVEKT = 12; // for at samme kamp spilles flere ganger

const delerSpiller = (a, b) => a.some((s) => b.includes(s));

// Deler alle mulige lag i grupper der alle har spilt like mye etter hver bolk.
function lagBolker(n, rng) {
  if (n % 2 === 0) return rundkjoring(n, n - 1).map((rad) => [parvis(rad)]);
  // Oddetall: alle lag deles i ringer gjennom alle spillerne (Waleckis metode). To ganger rundt ringen,
  // annethvert lag, gir hver spiller to kamper, og ingen spiller sin andre før alle har spilt sin første.
  const m = n - 1;
  return Array.from({ length: m / 2 }, (_, i) => {
    const ring = [m, i];
    for (let k = 1; k <= m / 2; k++) {
      ring.push((i + k) % m);
      if (k < m / 2) ring.push((i - k + m) % m);
    }
    const start = Math.floor(rng() * n);
    const r = [...ring.slice(start), ...ring.slice(0, start)];
    if (rng() < 0.5) r.reverse();
    return [parvis(r.slice(0, n - 1)), [[r[n - 1], r[0]]], parvis(r.slice(1))];
  });
}

const parvis = (rad) => Array.from({ length: rad.length >> 1 }, (_, i) => [rad[i * 2], rad[i * 2 + 1]]);

// Én omgang: alle mulige lag nøyaktig én gang. Gir liste av { lag, gruppe }.
function lagOmgang(n, baner, rng) {
  const lagPerRunde = baner * 2;
  if (n - baner * 4 <= 1) {
    return rundkjoring(n, omgang(n, baner).runder).flatMap((rad, r) => parvis(rad.slice(0, baner * 4)).map((lag) => ({ lag, gruppe: r })));
  }
  while (true) {
    const liste = [];
    const sist = Array(n).fill(-1);
    let gruppe = 0;
    const igjen = stokk(lagBolker(n, rng), rng);
    let forsok = 0;
    while (igjen.length && forsok < 400) {
      // En runde kan begynne i én bolk og slutte i neste. Da må de to delene ha ulike spillere.
      const hale = liste.length % lagPerRunde ? liste.slice(-(liste.length % lagPerRunde)).flatMap((x) => x.lag) : [];
      const nr = Math.floor(rng() * igjen.length);
      let bolk = igjen[nr];
      if (n % 2 === 0) {
        // De som har ventet lengst, spiller først.
        const ventet = (lag) => (delerSpiller(lag, hale) ? n * n : 0) + sist[lag[0]] + sist[lag[1]];
        bolk = [stokk(bolk[0], rng).sort((a, b) => ventet(a) - ventet(b))];
      } else if (hale.length) {
        const ny = bolk.flat().flat().slice(0, n);
        const start = Math.floor(rng() * n);
        const r = [...ny.slice(start), ...ny.slice(0, start)];
        bolk = [parvis(r.slice(0, n - 1)), [[r[n - 1], r[0]]], parvis(r.slice(1))];
      }
      const forste = bolk.flat().slice(0, hale.length ? lagPerRunde - hale.length / 2 : 0);
      if (forste.some((lag) => delerSpiller(lag, hale))) { forsok++; continue; }
      forsok = 0;
      igjen.splice(nr, 1);
      for (const g of bolk) {
        for (const lag of g) {
          lag.forEach((s) => { sist[s] = Math.floor(liste.length / lagPerRunde); });
          liste.push({ lag, gruppe });
        }
        gruppe++;
      }
    }
    if (!igjen.length) return liste;
  }
}

// Samme tall for samme kamp, uansett rekkefølge på lagene og spillerne.
function kampnokkel(a, b) {
  const [x, y] = [a, b].map(([p, q]) => (p < q ? p * 32 + q : q * 32 + p));
  return x < y ? x * 1024 + y : y * 1024 + x;
}

// Setter sammen flere omganger. Hver ny omgang får spillerne stokket slik at motstanderne varierer mest mulig.
function lagKompletteOmganger(n, baner, antallRunder, rng) {
  const lagPerRunde = baner * 2;
  const antallLag = antallRunder * lagPerRunde;
  const teller = new Int16Array(n * n);
  const brukt = new Set();
  const liste = [];
  const motstandere = (a, b) => a.flatMap((x) => b.map((y) => (x < y ? x * n + y : y * n + x)));
  while (liste.length < antallLag) {
    const rest = antallLag - liste.length;
    let best = null;
    for (let f = 0; f < (liste.length ? 80 : 1); f++) {
      if (f % 20 === 0) best = { ...best, omgang: lagOmgang(n, baner, rng).slice(0, rest) };
      const hvem = stokk(Array(n).keys(), rng);
      const ny = best.omgang.map(({ lag, gruppe }) => ({ lag: lag.map((s) => hvem[s]), gruppe }));
      const lagt = new Map();
      let pris = 0;
      for (let i = 0; i < ny.length; i += 2) {
        if (brukt.has(kampnokkel(ny[i].lag, ny[i + 1].lag))) pris += 1000;
        for (const k of motstandere(ny[i].lag, ny[i + 1].lag)) {
          const c = teller[k] + (lagt.get(k) ?? 0);
          pris += 2 * c + 1;
          lagt.set(k, (lagt.get(k) ?? 0) + 1);
        }
      }
      if (best.pris === undefined || pris < best.pris) best = { ...best, pris, ny };
    }
    const forste = liste.length ? liste.at(-1).gruppe + 1 : 0;
    for (let i = 0; i < best.ny.length; i += 2) {
      const [a, b] = [best.ny[i], best.ny[i + 1]];
      brukt.add(kampnokkel(a.lag, b.lag));
      motstandere(a.lag, b.lag).forEach((k) => { teller[k]++; });
      liste.push({ lag: a.lag, gruppe: forste + a.gruppe }, { lag: b.lag, gruppe: forste + b.gruppe });
    }
  }
  jevnMotstandere(liste, teller, motstandere, lagPerRunde, rng);
  return Array.from({ length: antallRunder }, (_, r) => liste.slice(r * lagPerRunde, (r + 1) * lagPerRunde).map((x) => x.lag));
}

// Bytter plass på lag i samme gruppe for å jevne ut motstanderne. Makkere og pauseregler berøres ikke.
function jevnMotstandere(liste, teller, motstandere, lagPerRunde, rng) {
  const grupper = Map.groupBy ? Map.groupBy(liste.keys(), (i) => liste[i].gruppe) : new Map();
  if (!grupper.size) liste.forEach((x, i) => grupper.set(x.gruppe, [...(grupper.get(x.gruppe) ?? []), i]));
  let kostnad = 0;
  const kamper = new Map();
  for (let i = 0; i < liste.length; i += 2) {
    const k = kampnokkel(liste[i].lag, liste[i + 1].lag);
    kamper.set(k, (kamper.get(k) ?? 0) + 1);
  }
  const tell = (kamp, d) => {
    const [a, b] = [liste[kamp * 2].lag, liste[kamp * 2 + 1].lag];
    const nokkel = kampnokkel(a, b);
    const antall = kamper.get(nokkel) ?? 0;
    kostnad += GJENTAKSVEKT * (2 * d * antall + 1);
    kamper.set(nokkel, antall + d);
    for (const k of motstandere(a, b)) {
      kostnad += 2 * d * teller[k] + 1;
      teller[k] += d;
    }
  };
  const bytt = (p, q) => {
    tell(p >> 1, -1);
    tell(q >> 1, -1);
    [liste[p], liste[q]] = [liste[q], liste[p]];
    tell(p >> 1, 1);
    tell(q >> 1, 1);
  };
  const passer = (p, inn, ut) => {
    const start = p - (p % lagPerRunde);
    for (let i = start; i < start + lagPerRunde; i++) if (i !== p && i !== ut && delerSpiller(liste[i].lag, inn.lag)) return false;
    return true;
  };
  const forsok = 20000 + 120 * liste.length;
  let best = 0;
  let besteListe = [...liste];
  for (let f = 0; f < forsok; f++) {
    const p = Math.floor(rng() * liste.length);
    const gruppe = grupper.get(liste[p].gruppe);
    const q = gruppe[Math.floor(rng() * gruppe.length)];
    if (p >> 1 === q >> 1 || !passer(p, liste[q], q) || !passer(q, liste[p], p)) continue;
    const foer = kostnad;
    bytt(p, q);
    const endring = kostnad - foer;
    if (endring > 0 && rng() >= Math.exp(-endring / (4 * 0.08 ** (f / forsok)))) bytt(p, q);
    else if (kostnad < best) { best = kostnad; besteListe = [...liste]; }
  }
  liste.splice(0, liste.length, ...besteListe);
}

export function lagAmericano(n, baner, antallRunder, rng = Math.random) {
  if (omgang(n, baner).komplett) {
    return lagKompletteOmganger(n, baner, antallRunder, rng).map((lag) => {
      const spiller = new Set(lag.flat());
      return {
        kamper: stokk(Array.from({ length: baner }, (_, k) => nyKamp(lag[k * 2], lag[k * 2 + 1])), rng),
        pause: [...Array(n).keys()].filter((s) => !spiller.has(s)),
      };
    });
  }
  const forsok = Math.min(200000, 30000 + 250 * baner * 4 * antallRunder);
  const kandidater = Array.from({ length: 2 }, () => forbedre(
    new Oppsett(n, baner, tilfeldigStart(n, baner, antallRunder, rng)), forsok, 12, rng,
  ));
  const beste = kandidater.reduce((a, b) => (b.kostnad < a.kostnad ? b : a));
  return beste.runder.map((s) => ({
    kamper: stokk(Array.from({ length: baner }, (_, k) => nyKamp(s.slice(k * 4, k * 4 + 2), s.slice(k * 4 + 2, k * 4 + 4))), rng),
    pause: s.slice(baner * 4).sort((a, b) => a - b),
  }));
}

const nyKamp = (lagA, lagB) => ({ lag: [lagA, lagB], res: null });

// ---------- Mexicano ----------

function lagMexicanoRunde(t, rng) {
  const n = t.spillere.length;
  const pause = velgPauser(n, n - t.baner * 4, t.runder.map((r) => r.pause), rng);
  const rekke = t.runder.length ? tabell(t).map((rad) => rad.spiller) : stokk(Array(n).keys(), rng);
  const med = rekke.filter((s) => !pause.includes(s));
  const kamper = [];
  for (let k = 0; k < med.length; k += 4) {
    const [en, to, tre, fire] = med.slice(k, k + 4);
    kamper.push(nyKamp([en, fire], [to, tre]));
  }
  return { kamper, pause: pause.sort((a, b) => a - b) };
}

export function manglendeResultater(t) {
  return t.runder.reduce((sum, r) => sum + r.kamper.filter((k) => !k.res).length, 0);
}

export function kanLageNesteRunde(t) {
  return t.type === 'mexicano' && t.status === 'aktiv'
    && t.runder.length < t.antallRunder && manglendeResultater(t) === 0;
}

export function lagNesteRunde(t, rng = Math.random) {
  if (!kanLageNesteRunde(t)) throw new Error('Neste runde kan ikke lages ennå.');
  t.runder.push(lagMexicanoRunde(t, rng));
}

// ---------- Resultater og tabell ----------

export function settResultat(t, runde, kamp, lag, poeng) {
  if (!heltall(poeng, 0, t.poeng)) throw new Error('Ugyldig poengsum.');
  t.runder[runde].kamper[kamp].res = lag === 0 ? [poeng, t.poeng - poeng] : [t.poeng - poeng, poeng];
}

export function fjernResultat(t, runde, kamp) {
  t.runder[runde].kamper[kamp].res = null;
}

export const rundeErFerdig = (runde) => runde.kamper.every((k) => k.res);

export function ulikeKamper(rader) {
  return rader.some((r) => r.kamper !== rader[0].kamper);
}

export function tabell(t) {
  const rader = t.spillere.map((navn, spiller) => ({
    spiller, navn, kamper: 0, seire: 0, poeng: 0, mot: 0, diff: 0, snitt: 0, plass: 0,
  }));
  for (const runde of t.runder) {
    for (const { lag, res } of runde.kamper) {
      if (!res) continue;
      lag.forEach((spillere, l) => spillere.forEach((s) => {
        rader[s].kamper++;
        rader[s].poeng += res[l];
        rader[s].mot += res[1 - l];
        if (res[l] > res[1 - l]) rader[s].seire++;
      }));
    }
  }
  for (const r of rader) {
    r.diff = r.poeng - r.mot;
    r.snitt = r.kamper ? r.poeng / r.kamper : 0;
  }
  const hoved = ulikeKamper(rader) ? 'snitt' : 'poeng';
  const sammenlign = (a, b) => b[hoved] - a[hoved] || b.diff - a.diff || b.seire - a.seire;
  rader.sort((a, b) => sammenlign(a, b) || a.spiller - b.spiller);
  rader.forEach((r, i) => { r.plass = i && sammenlign(rader[i - 1], r) === 0 ? rader[i - 1].plass : i + 1; });
  return rader;
}

// ---------- Kontroll av data utenfra (import og delelenker) ----------

export const gyldigId = (id) => typeof id === 'string' && /^[\w-]{1,40}$/.test(id);

// Bygger turneringen på nytt av kjente felter. Gir null hvis noe ikke stemmer.
export function rensTurnering(d) {
  try {
    if (!gyldigId(d.id) || !['americano', 'mexicano'].includes(d.type) || typeof d.navn !== 'string') return null;
    if (!Array.isArray(d.spillere) || !d.spillere.every((s) => typeof s === 'string' && s.length <= MAKS_NAVN)) return null;
    if (sjekkOppsett(d).length || d.baner * 4 > d.spillere.length) return null;
    if (!Array.isArray(d.runder) || !d.runder.length || d.runder.length > d.antallRunder) return null;
    const alle = [...d.spillere.keys()];
    const runder = d.runder.map((r) => {
      const brukt = new Set();
      if (r.kamper.length !== d.baner) throw new Error('baner');
      const kamper = r.kamper.map((k) => {
        const lag = [0, 1].map((l) => [0, 1].map((p) => {
          const s = k.lag[l][p];
          if (!heltall(s, 0, alle.length - 1) || brukt.has(s)) throw new Error('spiller');
          brukt.add(s);
          return s;
        }));
        if (!k.res) return { lag, res: null };
        const [a, b] = k.res;
        if (!heltall(a, 0, d.poeng) || a + b !== d.poeng) throw new Error('resultat');
        return { lag, res: [a, b] };
      });
      return { kamper, pause: alle.filter((s) => !brukt.has(s)) };
    });
    const tid = (x) => (Number.isFinite(x) ? x : 0);
    return {
      id: d.id, type: d.type, navn: d.navn.slice(0, MAKS_TITTEL), spillere: d.spillere.map((s) => s.trim()),
      baner: d.baner, antallRunder: d.antallRunder, poeng: d.poeng,
      status: d.status === 'ferdig' ? 'ferdig' : 'aktiv',
      opprettet: tid(d.opprettet), endret: tid(d.endret), runder,
    };
  } catch {
    return null;
  }
}
