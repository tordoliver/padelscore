import test from 'node:test';
import { assert, fro, tellPar, sjekkRunder } from './hjelp.mjs';
import { lagAmericano, omgang, rundefordeling, MAKS_RUNDER } from '../js/turnering.js';

const nokkel = ({ lag }) => lag.map((l) => [...l].sort((a, b) => a - b).join('-')).sort().join('/');
const spenn = (tall) => [Math.min(...tall), Math.max(...tall)];

test('antall runder i en omgang', () => {
  const fasit = [[4, 1, 3], [5, 1, 5], [8, 2, 7], [9, 2, 9], [8, 1, 14], [16, 3, 20], [24, 6, 23], [24, 1, 138]];
  for (const [n, baner, runder] of fasit) assert.deepEqual(omgang(n, baner), { runder, komplett: true }, `${n} på ${baner}`);
  for (const [n, baner, runder] of [[6, 1, 3], [7, 1, 7], [10, 2, 5], [12, 2, 3], [14, 3, 7]]) {
    assert.deepEqual(omgang(n, baner), { runder, komplett: false }, `${n} på ${baner}`);
  }
});

test('når det ikke går opp, finnes ingen kortere omgang', () => {
  for (let n = 4; n <= 24; n++) for (let baner = 1; baner <= n >> 2; baner++) {
    const { runder, komplett } = omgang(n, baner);
    if (komplett) assert.equal(runder * baner * 4, n * (n - 1));
    else for (let r = 1; r <= runder; r++) assert.equal((r * baner * 4) % n === 0, r === runder, `${n} på ${baner}, ${r} runder`);
  }
});

for (let n = 4; n <= 24; n++) {
  test(`1–3 omganger med ${n} spillere, alle baneantall`, () => {
    for (let baner = 1; baner <= n >> 2; baner++) for (let antall = 1; antall <= 3; antall++) {
      const { runder: per, komplett } = omgang(n, baner);
      const hva = `${n} spillere, ${baner} baner, ${antall} omganger`;
      const runder = lagAmericano(n, baner, per * antall, fro(n * 100 + baner * 10 + antall));
      assert.equal(runder.length, per * antall);
      assert.ok(runder.length <= MAKS_RUNDER);
      sjekkRunder(runder, n, baner, hva);

      // Beskrivelsen i appen skal stemme med det faktiske oppsettet.
      const f = rundefordeling(n, baner, runder.length);
      assert.equal(f.omganger, antall);
      const telle = (rr) => {
        const kamper = Array(n).fill(0), pauser = Array(n).fill(0);
        for (const r of rr) {
          r.kamper.forEach((k) => k.lag.flat().forEach((s) => kamper[s]++));
          r.pause.forEach((s) => pauser[s]++);
        }
        return { kamper: spenn(kamper), pauser: spenn(pauser) };
      };
      assert.deepEqual(telle(runder), { kamper: f.kamper, pauser: f.pauser }, hva);
      assert.equal(f.kamper[0], f.kamper[1]);

      // Hver omgang er komplett for seg.
      for (let o = 0; o < antall; o++) {
        const del = runder.slice(o * per, (o + 1) * per);
        const t = telle(del);
        assert.equal(t.kamper[0], t.kamper[1], `${hva}: like mange kamper i omgang ${o + 1}`);
        assert.equal(t.pauser[0], t.pauser[1], `${hva}: like mange pauser i omgang ${o + 1}`);
        if (komplett) {
          const { makker } = tellPar(del);
          assert.equal(makker.size, (n * (n - 1)) / 2, `${hva}: alle er makkere i omgang ${o + 1}`);
          assert.ok([...makker.values()].every((x) => x === 1), `${hva}: nøyaktig én gang i omgang ${o + 1}`);
        }
      }
      assert.equal(f.makkere, komplett ? antall : null);
      if (f.ikkeAlleMakkere) assert.ok(tellPar(runder).makker.size < (n * (n - 1)) / 2, hva);

      // Samme kamp skal ikke gjentas så lenge det finnes andre. Fire spillere har bare tre mulige kamper.
      // Med fem spillere deler to omganger alltid minst én kamp, så der er 9 og 12 ulike det beste som finnes.
      if (n === 5) assert.ok(new Set(runder.flatMap((r) => r.kamper.map(nokkel))).size >= [5, 9, 12][antall - 1], hva);
      else if (n > 4 && komplett) assert.equal(new Set(runder.flatMap((r) => r.kamper.map(nokkel))).size, runder.length * baner, `${hva}: like kamper`);
    }
  });
}

test('selvvalgt antall runder: beskrivelsen stemmer også når det blir ujevnt', () => {
  for (const [n, baner] of [[5, 1], [6, 1], [8, 1], [8, 2], [9, 1], [9, 2], [10, 2], [13, 2], [16, 3], [21, 3]]) {
    for (const antall of [1, 2, 4, 8, 11, 25]) {
      const runder = lagAmericano(n, baner, antall, fro(n + antall));
      const hva = `${n} spillere, ${baner} baner, ${antall} runder`;
      sjekkRunder(runder, n, baner, hva);
      const kamper = Array(n).fill(0);
      runder.forEach((r) => r.kamper.forEach((k) => k.lag.flat().forEach((s) => kamper[s]++)));
      const f = rundefordeling(n, baner, antall);
      assert.deepEqual(spenn(kamper), f.kamper, hva);
      assert.deepEqual(f.pauser, [antall - f.kamper[1], antall - f.kamper[0]]);
    }
  }
});
