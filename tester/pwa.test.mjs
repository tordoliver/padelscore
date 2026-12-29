import test from 'node:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { assert } from './hjelp.mjs';
import { versjoner } from '../verktoy/versjon.mjs';

const rot = new URL('../', import.meta.url);

test('alle filer siden bruker, er med i cachen', () => {
  const { filer } = versjoner();
  for (const f of filer) assert.ok(existsSync(new URL(f, rot)), `${f} finnes ikke`);
  for (const mappe of ['js', 'css', 'fonter', 'ikoner']) {
    for (const f of readdirSync(new URL(mappe, rot)).filter((x) => x !== 'OFL.txt')) assert.ok(filer.includes(`${mappe}/${f}`), `${mappe}/${f} mangler i sw.js`);
  }
});

test('versjonen i sw.js er oppdatert (kjør «node verktoy/versjon.mjs»)', () => {
  const { naa, riktig } = versjoner();
  assert.equal(naa, riktig);
});

test('ingen absolutte stier eller eksterne adresser', () => {
  for (const f of versjoner().filer.filter((x) => /\.(html|css|js|webmanifest)$/.test(x))) {
    const tekst = readFileSync(new URL(f, rot), 'utf8');
    assert.doesNotMatch(tekst, /https?:\/\/(?!www\.w3\.org)/, f);
    assert.doesNotMatch(tekst, /(src|href)="\/|url\(['"]?\/|from '\/|"(start_url|scope)": "\//, f);
  }
});
