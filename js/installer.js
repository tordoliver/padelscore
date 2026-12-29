// Når veiledningen for hjemskjermen skal vises, og hvilke steg som passer. Ingen kobling til skjermen.
// Navnene på knappene er hentet fra Apples og Googles norske brukerveiledninger (desember 2026).

export const UTSETT_MS = 14 * 24 * 60 * 60 * 1000;

const I_APP = /FBAN|FBAV|FB_IAB|FBIOS|Messenger|Instagram|Snapchat|TikTok|musical_ly|Bytedance|LinkedInApp|Twitter|Pinterest|WhatsApp|Discord|\bLine\//i;
const ANDRE_IOS = /FxiOS|EdgiOS|OPiOS|OPT\/|OPX\/|GSA\/|DuckDuckGo|Ddg\/|YaBrowser|Focus\/|Klar\//;

// Gir én av: installert, iphone, ipad, ios-chrome, ios-annen, ios-app, android-chrome, android-annen, android-app, pc
export function finnVariant({ ua, platform = '', maxTouchPoints = 0, standalone = false }) {
  if (standalone) return 'installert';
  // iPad utgir seg for å være en Mac, men har berøringsskjerm.
  const ipad = /iPad/.test(ua) || (/Mac/.test(platform || ua) && !/iPhone|iPod/.test(ua) && maxTouchPoints > 1);
  if (ipad || /iPhone|iPod/.test(ua)) {
    if (I_APP.test(ua)) return 'ios-app';
    if (/CriOS/.test(ua)) return 'ios-chrome';
    if (ANDRE_IOS.test(ua)) return 'ios-annen';
    // Nettsider som åpnes inne i en app, mangler «Safari» i navnet sitt.
    if (!/Safari\//.test(ua)) return 'ios-app';
    return ipad ? 'ipad' : 'iphone';
  }
  if (/Android/.test(ua)) {
    if (I_APP.test(ua) || /; wv\)/.test(ua)) return 'android-app';
    return /Chrome\//.test(ua) && !/SamsungBrowser|OPR\/|EdgA|YaBrowser|DuckDuckGo|Ddg\//.test(ua) ? 'android-chrome' : 'android-annen';
  }
  return 'pc';
}

export const erIos = (variant) => variant === 'ipad' || variant === 'iphone' || variant.startsWith('ios');

// valg: { til, aldri }, slik det er lagret i nettleseren.
export function skalVises({ variant, forside, aktivtSpill, valg, naa }) {
  if (variant === 'installert' || variant === 'pc') return false;
  if (!forside || aktivtSpill || valg.aldri) return false;
  return !(valg.til > naa);
}

export function lesValg(raa) {
  try {
    const d = JSON.parse(raa);
    return { til: Number.isFinite(d?.til) ? d.til : 0, aldri: d?.aldri === true };
  } catch {
    return { til: 0, aldri: false };
  }
}

const leggTil = { ikon: 'nyRute', tekst: 'Velg «Legg til på Hjem-skjermen».', detalj: 'Rull ned i listen. Mangler valget, ligger det under «Rediger handlinger».' };
const bekreft = { ikon: 'hake', tekst: 'Trykk «Legg til».', detalj: 'La «Åpne som nettapp» være slått på.' };

export function steg(variant) {
  switch (variant) {
    case 'iphone': return [
      { ikon: 'del', tekst: 'Trykk på Del-knappen.', detalj: 'Ser du den ikke, trykker du på de tre prikkene ved adressefeltet og så «Del».', ekstraikon: 'prikker' },
      leggTil, bekreft];
    case 'ipad': return [{ ikon: 'del', tekst: 'Trykk på Del-knappen øverst.' }, leggTil, bekreft];
    case 'ios-chrome': return [
      { ikon: 'del', tekst: 'Trykk på Del-knappen til høyre for adressefeltet.' },
      { ikon: 'nyRute', tekst: 'Velg «Legg til på startskjermen».', detalj: 'Rull ned i listen hvis du ikke ser valget.' },
      { ikon: 'hake', tekst: 'Trykk «Legg til».' }];
    case 'ios-annen': return [
      { ikon: 'kopi', tekst: 'Kopier lenken.' },
      { ikon: 'kompass', tekst: 'Åpne Safari og lim den inn i adressefeltet.' },
      { ikon: 'del', tekst: 'Følg stegene som vises der.' }];
    case 'ios-app':
    case 'android-app': {
      const nettleser = variant === 'ios-app' ? 'Safari' : 'Chrome';
      return [
        { ikon: 'kopi', tekst: 'Kopier lenken.' },
        { ikon: 'kompass', tekst: `Åpne ${nettleser} og lim den inn i adressefeltet.`, detalj: 'I noen apper kan du i stedet åpne siden i nettleseren fra menyen med tre prikker.' },
        { ikon: 'nyRute', tekst: 'Følg stegene som vises der.' }];
    }
    case 'android-chrome': return [
      { ikon: 'prikkerNed', tekst: 'Trykk på de tre prikkene til høyre for adressefeltet.' },
      { ikon: 'nyRute', tekst: 'Velg «Installer og opprett snarvei».' },
      { ikon: 'hake', tekst: 'Trykk «Installer».' }];
    case 'android-annen': return [
      { ikon: 'prikkerNed', tekst: 'Åpne menyen i nettleseren.' },
      { ikon: 'nyRute', tekst: 'Velg «Installer» eller «Legg til på startskjermen».', detalj: 'Navnet varierer. Finner du det ikke, kan du åpne siden i Chrome.' },
      { ikon: 'hake', tekst: 'Bekreft.' }];
    default: return [];
  }
}

export const maaKopiere = (variant) => steg(variant).some((s) => s.ikon === 'kopi');
