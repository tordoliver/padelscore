import test from 'node:test';
import { assert } from './hjelp.mjs';
import { nyKampdata, stilling, poengtekst, giPoeng, angrePoeng, erGullpoeng, rensKamp } from '../js/kamp.js';

const ny = (gullpoeng = false) => nyKampdata({ id: 'k', lag: [['A', 'B'], ['C', 'D']], gullpoeng });
const spill = (k, rekke) => { for (const x of rekke) giPoeng(k, Number(x)); return stilling(k); };
const game = (lag, antall = 1) => String(lag).repeat(4 * antall);
const seksSeks = '00001111'.repeat(6);

test('0, 15, 30, 40 og game', () => {
  const k = ny();
  const sett = ['0'];
  for (let i = 0; i < 3; i++) { giPoeng(k, 0); sett.push(poengtekst(stilling(k))[0]); }
  assert.deepEqual(sett, ['0', '15', '30', '40']);
  giPoeng(k, 0);
  assert.deepEqual(stilling(k).sett, [[1, 0]]);
  assert.deepEqual(stilling(k).poeng, [0, 0]);
});

test('fordel: må vinne med to', () => {
  const k = ny();
  assert.deepEqual(poengtekst(spill(k, '000111')), ['40', '40']);
  assert.deepEqual(poengtekst(spill(k, '1')), ['40', 'Fordel']);
  assert.deepEqual(poengtekst(spill(k, '0')), ['40', '40']);
  assert.deepEqual(spill(k, '00').sett, [[1, 0]]);
});

test('golden point: neste poeng avgjør ved 40–40', () => {
  const k = ny(true);
  const s = spill(k, '000111');
  assert.ok(erGullpoeng(k, s));
  assert.deepEqual(spill(k, '1').sett, [[0, 1]]);
});

test('sett: 6–4, og 7–5 etter 5–5', () => {
  assert.deepEqual(spill(ny(), game(1, 4) + game(0, 6)).sett, [[6, 4], [0, 0]]);
  const k = ny();
  assert.deepEqual(spill(k, game(0, 5) + game(1, 5) + game(0)).sett, [[6, 5]]);
  assert.deepEqual(spill(k, game(0)).sett, [[7, 5], [0, 0]]);
});

test('tiebreak til 7 med to poengs margin, også med golden point', () => {
  for (const gull of [false, true]) {
    const k = ny(gull);
    assert.equal(spill(k, seksSeks).tiebreak, true);
    let s = spill(k, '010101010101');
    assert.deepEqual(poengtekst(s), ['6', '6']);
    s = spill(k, '0');
    assert.equal(s.tiebreak, true, '7–6 er ikke nok');
    s = spill(k, '0');
    assert.deepEqual(s.sett, [[7, 6], [0, 0]]);
    assert.equal(s.tiebreak, false);
    assert.deepEqual(s.settVunnet, [1, 0]);
  }
});

test('best av 3, og ingen flere poeng etter at kampen er vunnet', () => {
  const k = ny();
  let s = spill(k, game(0, 6) + game(1, 6));
  assert.equal(s.vinner, null);
  s = spill(k, game(1, 6));
  assert.equal(s.vinner, 1);
  assert.deepEqual(s.sett, [[6, 0], [0, 6], [0, 6]]);
  assert.equal(k.status, 'ferdig');
  const antall = k.poeng.length;
  giPoeng(k, 0);
  assert.equal(k.poeng.length, antall);
});

test('angre går tilbake over game, sett og kampslutt', () => {
  const k = ny();
  const foer = [];
  for (const x of game(0, 12)) { foer.push(stilling(k)); giPoeng(k, Number(x)); }
  assert.equal(k.status, 'ferdig');
  while (foer.length) { angrePoeng(k); assert.deepEqual(stilling(k), foer.pop()); }
  assert.equal(k.status, 'aktiv');
  angrePoeng(k);
  assert.equal(k.poeng.length, 0);
});

test('rensKamp avviser ødelagte data', () => {
  const k = ny();
  spill(k, '0101');
  assert.deepEqual(rensKamp(structuredClone(k)), k);
  assert.equal(rensKamp({ ...k, poeng: [0, 2] }), null);
  assert.equal(rensKamp({ ...k, lag: [['A'], ['C', 'D']] }), null);
  assert.equal(rensKamp(undefined), null);
});
