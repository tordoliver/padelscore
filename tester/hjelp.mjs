import assert from 'node:assert/strict';

export { assert };

// Fast tilfeldighet, så en feil kan gjenskapes.
export function fro(tall) {
  let a = tall >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const navn = (n) => Array.from({ length: n }, (_, i) => `Spiller ${i + 1}`);

const nokkel = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);

export function tellPar(runder) {
  const makker = new Map(), motstander = new Map();
  const opp = (m, a, b) => m.set(nokkel(a, b), (m.get(nokkel(a, b)) ?? 0) + 1);
  for (const { kamper } of runder) for (const { lag: [x, y] } of kamper) {
    opp(makker, ...x);
    opp(makker, ...y);
    for (const a of x) for (const b of y) opp(motstander, a, b);
  }
  return { makker, motstander };
}

export function sjekkRunder(runder, n, baner, hva) {
  const pauser = Array(n).fill(0);
  runder.forEach((r, i) => {
    assert.equal(r.kamper.length, baner, `${hva}: antall baner i runde ${i + 1}`);
    const paaBane = r.kamper.flatMap((k) => k.lag.flat());
    assert.equal(new Set(paaBane).size, baner * 4, `${hva}: noen står på to baner i runde ${i + 1}`);
    assert.deepEqual([...paaBane, ...r.pause].sort((a, b) => a - b), [...Array(n).keys()], `${hva}: alle skal være med én gang`);
    r.pause.forEach((s) => pauser[s]++);
    // Gjelder etter hver eneste runde: ingen får pause nummer to før alle har hatt én, og så videre.
    assert.ok(Math.max(...pauser) - Math.min(...pauser) <= 1, `${hva}: urettferdige pauser etter runde ${i + 1}: ${pauser}`);
  });
}

export function sjekkPoeng(t, rader, hva) {
  const fort = t.runder.flatMap((r) => r.kamper).filter((k) => k.res);
  for (const k of fort) assert.equal(k.res[0] + k.res[1], t.poeng, `${hva}: summen i kampen`);
  assert.equal(rader.reduce((s, r) => s + r.poeng, 0), fort.length * t.poeng * 2, `${hva}: poeng i tabellen`);
  assert.equal(rader.reduce((s, r) => s + r.kamper, 0), fort.length * 4, `${hva}: kamper i tabellen`);
  assert.equal(rader.reduce((s, r) => s + r.diff, 0), 0, `${hva}: poengforskjellene skal gå opp i null`);
}
