// Vanlig kamp: 15/30/40, game og sett, best av 3. Ingen kobling til skjermen.
// Kampen lagres som en liste over hvem som vant hvert poeng. Stillingen regnes ut fra listen,
// så angring er bare å fjerne det siste poenget.
import { gyldigId, MAKS_NAVN } from './turnering.js';

export function nyKampdata({ id, lag, gullpoeng }, naa = Date.now()) {
  return { id, lag, gullpoeng: !!gullpoeng, poeng: [], status: 'aktiv', opprettet: naa, endret: naa };
}

const toForan = (a, b, minst) => a >= minst && a - b >= 2;

export function stilling(kamp) {
  const s = { sett: [[0, 0]], poeng: [0, 0], tiebreak: false, settVunnet: [0, 0], vinner: null };
  for (const v of kamp.poeng) {
    if (s.vinner !== null) break;
    const t = 1 - v;
    s.poeng[v]++;
    const vantGame = s.tiebreak
      ? toForan(s.poeng[v], s.poeng[t], 7)
      : toForan(s.poeng[v], s.poeng[t], 4) || (kamp.gullpoeng && s.poeng[v] === 4 && s.poeng[t] === 3);
    if (!vantGame) continue;
    const sett = s.sett.at(-1);
    sett[v]++;
    s.poeng = [0, 0];
    if (s.tiebreak || toForan(sett[v], sett[t], 6)) {
      s.tiebreak = false;
      s.settVunnet[v]++;
      if (s.settVunnet[v] === 2) s.vinner = v;
      else s.sett.push([0, 0]);
    } else if (sett[0] === 6 && sett[1] === 6) s.tiebreak = true;
  }
  return s;
}

// Det som vises på tavla, for eksempel ['40', '15'] eller ['Fordel', '40'].
export function poengtekst(s) {
  if (s.tiebreak) return s.poeng.map(String);
  const [a, b] = s.poeng;
  if (a >= 3 && b >= 3) {
    if (a === b) return ['40', '40'];
    return a > b ? ['Fordel', '40'] : ['40', 'Fordel'];
  }
  return [a, b].map((p) => ['0', '15', '30', '40'][p]);
}

export const erGullpoeng = (kamp, s) => kamp.gullpoeng && !s.tiebreak && s.poeng[0] === 3 && s.poeng[1] === 3;

export function giPoeng(kamp, lag) {
  if (kamp.status === 'ferdig' || stilling(kamp).vinner !== null) return;
  kamp.poeng.push(lag);
  if (stilling(kamp).vinner !== null) kamp.status = 'ferdig';
}

export function angrePoeng(kamp) {
  if (!kamp.poeng.length) return;
  kamp.poeng.pop();
  kamp.status = 'aktiv';
}

export function rensKamp(d) {
  try {
    if (!gyldigId(d.id) || d.lag.length !== 2) return null;
    const lag = d.lag.map((l) => {
      if (l.length !== 2 || !l.every((n) => typeof n === 'string' && n.trim() && n.length <= MAKS_NAVN)) throw new Error('navn');
      return [...l];
    });
    if (!Array.isArray(d.poeng) || d.poeng.length > 5000 || !d.poeng.every((p) => p === 0 || p === 1)) return null;
    const tid = (x) => (Number.isFinite(x) ? x : 0);
    const kamp = {
      id: d.id, lag, gullpoeng: !!d.gullpoeng, poeng: [...d.poeng], status: 'aktiv',
      opprettet: tid(d.opprettet), endret: tid(d.endret),
    };
    if (d.status === 'ferdig' || stilling(kamp).vinner !== null) kamp.status = 'ferdig';
    return kamp;
  } catch {
    return null;
  }
}
