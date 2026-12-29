// Lagring i nettleseren, og sammenslåing ved import av sikkerhetskopi.
import { rensTurnering, MAKS_NAVN } from './turnering.js';
import { rensKamp } from './kamp.js';

export const NOKKEL = 'padelboka.v1';
const MERKE = 'padelboka';

export const tomTilstand = () => ({ turneringer: [], kamper: [], spillere: [], utkast: null });

const liste = (x) => (Array.isArray(x) ? x : []);
const lik = (a, b) => a.toLocaleLowerCase('nb') === b.toLocaleLowerCase('nb');

export function rensTilstand(d) {
  const navn = [];
  for (const n of liste(d?.spillere)) {
    if (typeof n === 'string' && n.trim() && n.length <= MAKS_NAVN && !navn.some((x) => lik(x, n))) navn.push(n.trim());
  }
  return {
    turneringer: liste(d?.turneringer).map(rensTurnering).filter(Boolean),
    kamper: liste(d?.kamper).map(rensKamp).filter(Boolean),
    spillere: navn,
    utkast: d?.utkast && typeof d.utkast === 'object' ? d.utkast : null,
  };
}

export function les(lager) {
  const raa = lager.getItem(NOKKEL);
  if (!raa) return tomTilstand();
  try {
    const d = JSON.parse(raa);
    const ren = rensTilstand(d);
    // Ta vare på originalen hvis noe ikke lot seg lese, så ingenting forsvinner i stillhet.
    if (ren.turneringer.length !== liste(d.turneringer).length || ren.kamper.length !== liste(d.kamper).length) {
      lager.setItem(`${NOKKEL}.uleselig`, raa);
    }
    return ren;
  } catch {
    try { lager.setItem(`${NOKKEL}.uleselig`, raa); } catch { /* fullt lager */ }
    return tomTilstand();
  }
}

export const lagre = (lager, tilstand) => lager.setItem(NOKKEL, JSON.stringify(tilstand));

// Sist brukte navn først.
export function huskSpillere(tilstand, navn) {
  tilstand.spillere = [...navn, ...tilstand.spillere.filter((g) => !navn.some((n) => lik(n, g)))];
}

export function eksporter(tilstand, naa = new Date()) {
  const { turneringer, kamper, spillere } = tilstand;
  return JSON.stringify({ app: MERKE, versjon: 1, eksportert: naa.toISOString(), turneringer, kamper, spillere }, null, 2);
}

// Slår sammen filen med det som finnes. Ingenting slettes. Finnes noe begge steder, beholdes den nyeste.
export function importer(tilstand, tekst) {
  let d;
  try { d = JSON.parse(tekst); } catch { throw new Error('Filen er ikke en gyldig JSON-fil.'); }
  if (d?.app !== MERKE) throw new Error('Filen er ikke en sikkerhetskopi fra Padelboka.');
  if (d.versjon !== 1) throw new Error('Filen er laget med en nyere versjon av Padelboka.');
  const ny = rensTilstand(d);
  const hoppetOver = liste(d.turneringer).length - ny.turneringer.length + liste(d.kamper).length - ny.kamper.length;
  let hentet = 0;
  const flett = (gamle, nye) => {
    const kart = new Map(gamle.map((x) => [x.id, x]));
    for (const x of nye) {
      const g = kart.get(x.id);
      if (!g || x.endret > g.endret) { kart.set(x.id, x); hentet++; }
    }
    return [...kart.values()];
  };
  const resultat = {
    turneringer: flett(tilstand.turneringer, ny.turneringer),
    kamper: flett(tilstand.kamper, ny.kamper),
    spillere: rensTilstand({ spillere: [...tilstand.spillere, ...ny.spillere] }).spillere,
    utkast: tilstand.utkast,
  };
  return { tilstand: resultat, hentet, hoppetOver };
}
