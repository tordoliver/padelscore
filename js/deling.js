// Koder en turnering eller kamp som tekst i en lenke, og leser den tilbake.
// Teksten ligger etter # i adressen og sendes derfor aldri til en server.
import { rensTurnering } from './turnering.js';
import { rensKamp } from './kamp.js';

function tilBase64(tekst) {
  let bin = '';
  for (const b of new TextEncoder().encode(tekst)) bin += String.fromCharCode(b);
  return btoa(bin).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

function fraBase64(kode) {
  const bin = atob(kode.replaceAll('-', '+').replaceAll('_', '/'));
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function kodTurnering(t, naa = Date.now()) {
  const runder = t.runder.map((r) => r.kamper.map(({ lag, res }) => [...lag[0], ...lag[1], ...(res ? [res[0]] : [])]));
  return tilBase64(JSON.stringify([1, t.type === 'americano' ? 'a' : 'm', naa, t.navn, t.spillere,
    t.baner, t.antallRunder, t.poeng, t.status === 'ferdig' ? 1 : 0, t.opprettet, runder]));
}

export function kodKamp(k, naa = Date.now()) {
  return tilBase64(JSON.stringify([1, 'k', naa, k.lag, k.gullpoeng ? 1 : 0, k.poeng.join(''), k.status === 'ferdig' ? 1 : 0, k.opprettet]));
}

// Gir { delt, turnering } eller { delt, kamp }, eller null hvis lenken er ødelagt.
export function dekod(kode) {
  try {
    const d = JSON.parse(fraBase64(kode));
    const [versjon, type, delt] = d;
    if (versjon !== 1 || !Number.isFinite(delt) || Number.isNaN(new Date(delt).getTime())) return null;
    if (type === 'k') {
      const [, , , lag, gullpoeng, poeng, ferdig, opprettet] = d;
      const kamp = rensKamp({
        id: 'delt', lag, gullpoeng, poeng: [...poeng].map(Number), status: ferdig ? 'ferdig' : 'aktiv', opprettet, endret: delt,
      });
      return kamp && { delt, kamp };
    }
    if (type !== 'a' && type !== 'm') return null;
    const [, , , navn, spillere, baner, antallRunder, poeng, ferdig, opprettet, runder] = d;
    const turnering = rensTurnering({
      id: 'delt', type: type === 'a' ? 'americano' : 'mexicano', navn, spillere, baner, antallRunder, poeng,
      status: ferdig ? 'ferdig' : 'aktiv', opprettet, endret: delt,
      runder: runder.map((r) => ({
        kamper: r.map(([a, b, c, e, res]) => ({ lag: [[a, b], [c, e]], res: res === undefined ? null : [res, poeng - res] })),
      })),
    });
    return turnering && { delt, turnering };
  } catch {
    return null;
  }
}
