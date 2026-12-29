import test from 'node:test';
import { assert, fro, navn, sjekkRunder, sjekkPoeng } from './hjelp.mjs';
import {
  nyTurnering, settResultat, fjernResultat, tabell, tilpassBaner, sjekkOppsett,
  kanLageNesteRunde, lagNesteRunde, manglendeResultater, rensTurnering,
} from '../js/turnering.js';

const mexicano = (n, baner, antallRunder, poeng, rng) => nyTurnering(
  { id: 'x', type: 'mexicano', navn: 'M', spillere: navn(n), baner, antallRunder, poeng }, rng,
);

test('mexicano med 4–24 spillere og alle baneantall', () => {
  for (let n = 4; n <= 24; n++) for (let baner = 1; baner <= n >> 2; baner++) {
    const hva = `mexicano, ${n} spillere, ${baner} baner`;
    const rng = fro(n * 100 + baner);
    const t = mexicano(n, baner, 12, 24, rng);
    while (true) {
      const i = t.runder.length - 1;
      t.runder[i].kamper.forEach((_, k) => settResultat(t, i, k, 0, Math.floor(rng() * 25)));
      const rader = tabell(t);
      sjekkPoeng(t, rader, hva);
      if (!kanLageNesteRunde(t)) break;
      lagNesteRunde(t, rng);
      const { kamper, pause } = t.runder.at(-1);
      const rekke = rader.map((r) => r.spiller).filter((s) => !pause.includes(s));
      kamper.forEach((k, b) => {
        const [en, to, tre, fire] = rekke.slice(b * 4, b * 4 + 4);
        assert.deepEqual(k.lag, [[en, fire], [to, tre]], `${hva}: 1+4 mot 2+3 på bane ${b + 1}`);
      });
    }
    assert.equal(t.runder.length, 12);
    sjekkRunder(t.runder, n, baner, hva);
  }
});

test('mexicano: neste runde krever at alle resultater er ført', () => {
  const t = mexicano(8, 2, 3, 24, fro(1));
  settResultat(t, 0, 0, 0, 15);
  assert.equal(manglendeResultater(t), 1);
  assert.equal(kanLageNesteRunde(t), false);
  assert.throws(() => lagNesteRunde(t));
  settResultat(t, 0, 1, 0, 10);
  lagNesteRunde(t);
  assert.equal(t.runder.length, 2);
});

test('mexicano: retting stokker ikke om runder, men endrer tabellen', () => {
  const t = mexicano(8, 2, 3, 24, fro(2));
  settResultat(t, 0, 0, 0, 24);
  settResultat(t, 0, 1, 0, 13);
  lagNesteRunde(t);
  const runde2 = structuredClone(t.runder[1]);
  const foer = tabell(t).map((r) => r.spiller);
  settResultat(t, 0, 0, 0, 0);
  assert.deepEqual(t.runder[1], runde2);
  assert.notDeepEqual(tabell(t).map((r) => r.spiller), foer);
});

test('det andre laget får resten av poengene', () => {
  const t = mexicano(4, 1, 1, 24, fro(3));
  settResultat(t, 0, 0, 0, 15);
  assert.deepEqual(t.runder[0].kamper[0].res, [15, 9]);
  settResultat(t, 0, 0, 1, 20);
  assert.deepEqual(t.runder[0].kamper[0].res, [4, 20]);
  for (const x of [-1, 25, 1.5, NaN]) assert.throws(() => settResultat(t, 0, 0, 0, x));
  fjernResultat(t, 0, 0);
  assert.equal(tabell(t)[0].kamper, 0);
});

// Bygger en turnering for hånd for å prøve sorteringen.
const medKamper = (n, poeng, kamper) => ({
  spillere: navn(n), poeng, runder: kamper.map(([a, b, c, d, res]) => ({ kamper: [{ lag: [[a, b], [c, d]], res: [res, poeng - res] }], pause: [] })),
});

test('tabell: totalpoeng ved like mange kamper', () => {
  const rader = tabell(medKamper(4, 24, [[0, 1, 2, 3, 15], [0, 2, 1, 3, 14]]));
  assert.deepEqual(rader.map((r) => [r.spiller, r.poeng, r.diff, r.seire, r.plass]),
    [[0, 29, 10, 2, 1], [1, 25, 2, 1, 2], [2, 23, -2, 1, 3], [3, 19, -10, 0, 4]]);
});

test('tabell: snitt ved ulikt antall kamper', () => {
  // Spiller 1 og 2 har flest poeng totalt, men spiller 5 og 6 har best snitt.
  const rader = tabell(medKamper(6, 24, [[0, 1, 2, 3, 13], [0, 1, 4, 5, 4]]));
  assert.deepEqual(rader.slice(0, 2).map((r) => r.spiller), [4, 5]);
  assert.deepEqual(rader.map((r) => r.plass), [1, 1, 3, 3, 5, 5]);
});

test('tabell: likt snitt avgjøres på poengforskjell', () => {
  // Alle i to kamper mot samme sum: snitt 14 over én kamp mot snitt 14 over to.
  const rader = tabell(medKamper(8, 24, [[0, 1, 2, 3, 14], [0, 1, 2, 3, 14], [4, 5, 6, 7, 14]]));
  assert.deepEqual(rader.slice(0, 4).map((r) => [r.spiller, r.snitt, r.diff]), [[0, 14, 8], [1, 14, 8], [4, 14, 4], [5, 14, 4]]);
});

test('tabell: likt på alt annet avgjøres på seire', () => {
  const t = medKamper(8, 24, [
    [0, 1, 2, 3, 16], [0, 1, 2, 3, 10], [0, 1, 2, 3, 10],
    [4, 5, 6, 7, 13], [4, 5, 6, 7, 13], [4, 5, 6, 7, 10],
  ]);
  const rader = tabell(t);
  assert.ok(rader.every((r) => r.poeng === 36 && r.diff === 0));
  assert.deepEqual(rader.map((r) => r.seire), [2, 2, 2, 2, 1, 1, 1, 1]);
});

test('uavgjort gir ingen seier', () => {
  assert.ok(tabell(medKamper(4, 24, [[0, 1, 2, 3, 12]])).every((r) => r.seire === 0 && r.plass === 1));
});

test('antall baner settes ned når det er for få spillere', () => {
  assert.deepEqual(tilpassBaner(8, 3), { baner: 2, justert: true });
  assert.deepEqual(tilpassBaner(11, 2), { baner: 2, justert: false });
  assert.equal(mexicano(7, 3, 2, 24, fro(1)).baner, 1);
});

test('ugyldig oppsett avvises', () => {
  const ok = { spillere: navn(8), baner: 2, antallRunder: 7, poeng: 24 };
  assert.deepEqual(sjekkOppsett(ok), []);
  assert.equal(sjekkOppsett({ ...ok, spillere: navn(3) }).length, 1);
  assert.equal(sjekkOppsett({ ...ok, spillere: navn(25) }).length, 1);
  assert.equal(sjekkOppsett({ ...ok, spillere: ['Kari', 'kari ', 'Ola', 'Per'] }).length, 1);
  assert.equal(sjekkOppsett({ ...ok, poeng: 0 }).length, 1);
  assert.equal(sjekkOppsett({ ...ok, antallRunder: NaN }).length, 1);
});

test('rensTurnering godtar gyldige data og avviser ødelagte', () => {
  const t = mexicano(9, 2, 3, 24, fro(5));
  settResultat(t, 0, 0, 0, 15);
  assert.deepEqual(rensTurnering(structuredClone(t)), t);
  const feil = [
    (x) => { x.runder[0].kamper[0].res = [20, 20]; },
    (x) => { x.runder[0].kamper[0].lag[0][0] = x.runder[0].kamper[1].lag[0][0]; },
    (x) => { x.runder[0].kamper[0].lag[0][0] = 99; },
    (x) => { x.id = '"><script>'; },
    (x) => { x.baner = 3; },
    (x) => { x.runder = []; },
    (x) => { x.spillere[0] = 5; },
  ];
  for (const f of feil) {
    const x = structuredClone(t);
    f(x);
    assert.equal(rensTurnering(x), null, f.toString());
  }
  assert.equal(rensTurnering(null), null);
});
