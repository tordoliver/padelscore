// Lokal server for å prøve siden: «node verktoy/server.mjs», åpne http://localhost:8080/padelscore/
// Legg til --nett for å åpne den fra telefonen på samme trådløse nett.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const rot = resolve(fileURLToPath(new URL('../', import.meta.url)));
const port = Number(process.env.PORT) || 8080;
const paaNett = process.argv.includes('--nett');
const TYPER = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2',
};

createServer(async (req, res) => {
  try {
    const sti = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (!sti.startsWith('/padelscore/')) {
      res.writeHead(302, { location: '/padelscore/' }).end();
      return;
    }
    const fil = resolve(rot, sti.slice('/padelscore/'.length) || 'index.html');
    if (!fil.startsWith(rot + sep) || !TYPER[extname(fil)]) throw new Error('ikke tillatt');
    const innhold = await readFile(fil);
    res.writeHead(200, { 'content-type': TYPER[extname(fil)], 'cache-control': 'no-cache' }).end(innhold);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Finnes ikke');
  }
}).listen(port, paaNett ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`På denne PC-en: http://localhost:${port}/padelscore/`);
  if (paaNett) {
    for (const a of Object.values(networkInterfaces()).flat()) {
      if (a.family === 'IPv4' && !a.internal) console.log(`På telefonen:   http://${a.address}:${port}/padelscore/`);
    }
  }
});
