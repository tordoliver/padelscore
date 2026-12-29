import test from 'node:test';
import { assert, fro, navn } from './hjelp.mjs';
import { nyTurnering, settResultat, tabell } from '../js/turnering.js';
import { nyKampdata, giPoeng, stilling } from '../js/kamp.js';
import { tomTilstand, les, lagre, eksporter, importer, huskSpillere, NOKKEL } from '../js/lager.js';
import { kodTurnering, kodKamp, dekod } from '../js/deling.js';

const lagerkopi = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
};
const turnering = (id = 't1', n = 9) => {
  const t = nyTurnering({ id, type: 'americano', navn: 'Øvelse på Ås 🎾', spillere: ['Bjørn', 'Åse', ...navn(n - 2)], baner: n >> 2, antallRunder: 9, poeng: 21 }, fro(1));
  settResultat(t, 0, 0, 0, 0);
  settResultat(t, 0, 1, 1, 15);
  return t;
};
const kamp = () => {
  const k = nyKampdata({ id: 'k1', lag: [['Bjørn', 'Åse'], ['Ola', 'Kari']], gullpoeng: true });
  for (const x of '00010111') giPoeng(k, Number(x));
  return k;
};
const full = () => ({ ...tomTilstand(), turneringer: [turnering()], kamper: [kamp()], spillere: ['Bjørn', 'Åse'] });

test('lagring og lesing gir det samme tilbake', () => {
  const l = lagerkopi();
  assert.deepEqual(les(l), tomTilstand());
  lagre(l, full());
  assert.deepEqual(les(l), JSON.parse(l.getItem(NOKKEL)));
});

test('uleselige data tas vare på', () => {
  const l = lagerkopi();
  l.setItem(NOKKEL, '{ødelagt');
  assert.deepEqual(les(l), tomTilstand());
  assert.equal(l.getItem(`${NOKKEL}.uleselig`), '{ødelagt');
});

test('eksport og import', () => {
  const t = full();
  const fil = eksporter(t);
  const inn = importer(tomTilstand(), fil);
  assert.deepEqual(inn.tilstand, t);
  assert.equal(inn.hentet, 2);
  assert.equal(importer(t, fil).hentet, 0, 'samme fil to ganger gir ingen kopier');
});

test('import sletter ikke, og beholder den nyeste', () => {
  const her = { ...tomTilstand(), turneringer: [turnering('a'), turnering('b')], spillere: ['Åse'] };
  const der = structuredClone(her);
  der.turneringer = [der.turneringer[0]];
  der.turneringer[0].navn = 'Nyere';
  der.turneringer[0].endret += 1000;
  der.spillere = ['åse', 'Per'];
  const { tilstand } = importer(her, eksporter(der));
  assert.deepEqual(tilstand.turneringer.map((t) => t.navn), ['Nyere', 'Øvelse på Ås 🎾']);
  assert.deepEqual(tilstand.spillere, ['Åse', 'Per']);
  const { tilstand: igjen } = importer(tilstand, eksporter(her));
  assert.equal(igjen.turneringer[0].navn, 'Nyere');
});

test('feil fil gir forståelig feil', () => {
  assert.throws(() => importer(tomTilstand(), 'hei'), /gyldig JSON/);
  assert.throws(() => importer(tomTilstand(), '{"a":1}'), /sikkerhetskopi/);
});

test('spillere huskes uten dubletter, sist brukte først', () => {
  const t = { ...tomTilstand(), spillere: ['Ola', 'Kari'] };
  huskSpillere(t, ['kari', 'Per']);
  assert.deepEqual(t.spillere, ['kari', 'Per', 'Ola']);
});

test('delelenke for turnering bevarer alt', () => {
  const t = turnering();
  const kode = kodTurnering(t, 1234567890123);
  assert.match(kode, /^[\w-]+$/);
  const d = dekod(kode);
  assert.equal(d.delt, 1234567890123);
  assert.deepEqual(d.turnering.runder, t.runder);
  assert.deepEqual(tabell(d.turnering), tabell(t));
  assert.equal(d.turnering.navn, t.navn);
});

test('delelenke for kamp bevarer stillingen', () => {
  const k = kamp();
  const d = dekod(kodKamp(k));
  assert.deepEqual(stilling(d.kamp), stilling(k));
  assert.deepEqual(d.kamp.lag, k.lag);
});

test('største turnering gir en lenke som kan sendes', () => {
  assert.ok(kodTurnering(turnering('x', 24)).length < 4000);
});

test('ødelagte lenker gir null', () => {
  const kode = kodTurnering(turnering());
  for (const x of ['', 'abc', '%%%', kode.slice(0, -20), kode.slice(5)]) assert.equal(dekod(x), null);
});
