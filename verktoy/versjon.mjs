// Kjør «node verktoy/versjon.mjs» før publisering. Gir sw.js et nytt versjonsnummer når en fil er endret.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const rot = new URL('../', import.meta.url);

export function versjoner() {
  const sw = readFileSync(new URL('sw.js', rot), 'utf8').replaceAll('\r\n', '\n');
  const filer = [...sw.match(/const FILER = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const hash = createHash('sha256').update(sw.replace(/const VERSJON = '.*';/, ''));
  for (const f of filer) {
    const innhold = readFileSync(new URL(f, rot));
    hash.update(f).update(/\.(png|woff2)$/.test(f) ? innhold : innhold.toString('utf8').replaceAll('\r\n', '\n'));
  }
  return { sw, filer, naa: sw.match(/const VERSJON = '(.*)';/)[1], riktig: hash.digest('hex').slice(0, 10) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { sw, naa, riktig } = versjoner();
  writeFileSync(new URL('sw.js', rot), sw.replace(/const VERSJON = '.*';/, `const VERSJON = '${riktig}';`));
  console.log(naa === riktig ? `Uendret: ${riktig}` : `Ny versjon: ${riktig}`);
}
