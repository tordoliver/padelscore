import test from 'node:test';
import { assert } from './hjelp.mjs';
import { rettForbokstaver, nyttNavnefelt } from '../js/navn.js';

// «<» er slettetasten.
function skriv(taster, felt = nyttNavnefelt()) {
  for (const t of taster) felt = rettForbokstaver(felt, t === '<' ? felt.verdi.slice(0, -1) : felt.verdi + t);
  return felt;
}

test('stor forbokstav i hvert ord', () => {
  assert.equal(skriv('kari n').verdi, 'Kari N');
  assert.equal(skriv('anne-grete ås').verdi, 'Anne-Grete Ås');
  assert.equal(skriv('Kari McDonald').verdi, 'Kari McDonald');
  assert.equal(rettForbokstaver(nyttNavnefelt(), 'limt inn navn').verdi, 'Limt Inn Navn');
});

test('kan overstyres ved å slette bokstaven og skrive den på nytt', () => {
  assert.equal(skriv('jan v<van berg').verdi, 'Jan van Berg');
  assert.equal(skriv('k<kari').verdi, 'kari');
});

test('kan overstyres ved å bytte ut bokstaven', () => {
  let f = skriv('jan van');
  f = rettForbokstaver(f, 'Jan van');
  assert.equal(f.verdi, 'Jan van');
  assert.equal(skriv(' berg', f).verdi, 'Jan van Berg');
});

test('å viske ut et helt navn påvirker ikke det neste', () => {
  assert.equal(skriv('nora<<<<kari').verdi, 'Kari');
});

test('mellomrom, tall og emojier ødelegger ikke', () => {
  assert.equal(skriv('ola 2').verdi, 'Ola 2');
  assert.equal(rettForbokstaver(nyttNavnefelt(), '🎾 ola').verdi, '🎾 ola');
  assert.equal(rettForbokstaver(nyttNavnefelt('A'), '').verdi, '');
});
