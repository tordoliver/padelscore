import test from 'node:test';
import { assert, fro, navn, tellPar, sjekkRunder, sjekkPoeng } from './hjelp.mjs';
import { nyTurnering, settResultat, tabell } from '../js/turnering.js';

for (let n = 4; n <= 24; n++) {
  test(`americano med ${n} spillere, alle baneantall`, () => {
    for (let baner = 1; baner <= Math.floor(n / 4); baner++) {
      for (const antallRunder of [1, 7, n - 1, 30]) {
        const hva = `${n} spillere, ${baner} baner, ${antallRunder} runder`;
        const rng = fro(n * 1000 + baner * 100 + antallRunder);
        const poeng = [16, 21, 24, 32][(n + baner) % 4];
        const t = nyTurnering({ id: 'x', type: 'americano', navn: 'T', spillere: navn(n), baner, antallRunder, poeng }, rng);
        assert.equal(t.runder.length, antallRunder);
        sjekkRunder(t.runder, n, baner, hva);
        if (antallRunder <= n - 1) {
          assert.equal(Math.max(...tellPar(t.runder).makker.values()), 1, `${hva}: ingen skal ha samme makker to ganger`);
        }
        t.runder.forEach((r, i) => r.kamper.forEach((_, k) => settResultat(t, i, k, k % 2, Math.floor(rng() * (poeng + 1)))));
        sjekkPoeng(t, tabell(t), hva);
      }
    }
  });
}

test('8 spillere, 2 baner, 7 runder: hver makker én gang og hver motstander to ganger', () => {
  for (let i = 0; i < 40; i++) {
    const t = nyTurnering({ id: 'x', type: 'americano', navn: 'T', spillere: navn(8), baner: 2, antallRunder: 7, poeng: 24 }, fro(i));
    const { makker, motstander } = tellPar(t.runder);
    assert.equal(makker.size, 28);
    assert.ok([...makker.values()].every((x) => x === 1));
    assert.equal(motstander.size, 28);
    assert.ok([...motstander.values()].every((x) => x === 2));
  }
});

test('motstanderne fordeles jevnt', () => {
  for (const [n, baner] of [[5, 1], [9, 2], [10, 2], [12, 3], [16, 4], [24, 6]]) {
    const t = nyTurnering({ id: 'x', type: 'americano', navn: 'T', spillere: navn(n), baner, antallRunder: n % 4 === 0 ? n - 1 : n, poeng: 24 }, fro(n));
    assert.ok(Math.max(...tellPar(t.runder).motstander.values()) <= 3, `${n} spillere`);
  }
});
