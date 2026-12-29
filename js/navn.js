// Stor forbokstav i spillernavn mens man skriver, uten å tvinge den på den som vil ha liten.

const erOrdstart = (tekst, i) => i === 0 || /[\s-]/.test(tekst[i - 1]);

// tidligere: { verdi, frie, sist } fra forrige kall. Gir samme form tilbake.
// frie = plasser der brukeren selv har valgt liten bokstav. sist = bokstaven som nettopp ble gjort stor.
export function rettForbokstaver(tidligere, ny) {
  const { verdi: foer, sist } = tidligere;
  let felles = 0;
  while (felles < Math.min(foer.length, ny.length) && foer[felles] === ny[felles]) felles++;
  const frie = new Set([...tidligere.frie].filter((i) => i <= felles));
  // Slettet rett etter at den ble stor: neste bokstav der får stå som den skrives.
  if (sist !== null && ny.length === foer.length - 1 && felles === sist) frie.add(sist);
  // Merket den store bokstaven og skrev en liten i stedet.
  if (ny.length === foer.length && foer[felles] !== ny[felles] && foer[felles]?.toLocaleLowerCase('nb') === ny[felles]) frie.add(felles);
  let gjortStor = null;
  const verdi = [...ny].length === ny.length ? ny.replace(/\p{Ll}/gu, (b, i) => {
    if (!erOrdstart(ny, i) || frie.has(i)) return b;
    const stor = b.toLocaleUpperCase('nb');
    if (stor.length !== 1) return b;
    if (i === ny.length - 1) gjortStor = i;
    return stor;
  }) : ny;
  // Sletting av siste bokstav i et langt navn skal ikke gi liten bokstav i det neste.
  return { verdi, frie, sist: ny.length > foer.length ? gjortStor : null };
}

export const nyttNavnefelt = (verdi = '') => ({ verdi, frie: new Set(), sist: null });
