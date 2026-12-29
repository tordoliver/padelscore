import test from 'node:test';
import { assert } from './hjelp.mjs';
import { finnVariant, skalVises, lesValg, steg, maaKopiere, erIos, UTSETT_MS } from '../js/installer.js';

const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';
const DROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko)';
const WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';

test('kjenner igjen telefon og nettleser', () => {
  const fasit = [
    [`${IOS} Version/26.0 Mobile/15E148 Safari/604.1`, 'iphone'],
    [`${IOS} CriOS/143.0.0.0 Mobile/15E148 Safari/604.1`, 'ios-chrome'],
    [`${IOS} FxiOS/145.0 Mobile/15E148 Safari/605.1.15`, 'ios-annen'],
    [`${IOS} Version/18.0 EdgiOS/143.0 Mobile/15E148 Safari/605.1.15`, 'ios-annen'],
    [`${IOS} GSA/390.0 Mobile/15E148 Safari/604.1`, 'ios-annen'],
    [`${IOS} Mobile/15E148 [FBAN/MessengerForiOS;FBAV/500.0]`, 'ios-app'],
    [`${IOS} Mobile/15E148 Instagram 400.0 (iPhone17,1; iOS 18_7)`, 'ios-app'],
    [`${IOS} Mobile/15E148 Snapchat/13.0 (like Safari/8621)`, 'ios-app'],
    [`${IOS} Mobile/15E148`, 'ios-app'],
    [`${DROID} Chrome/143.0.0.0 Mobile Safari/537.36`, 'android-chrome'],
    [`${DROID} SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36`, 'android-annen'],
    ['Mozilla/5.0 (Android 15; Mobile; rv:145.0) Gecko/145.0 Firefox/145.0', 'android-annen'],
    ['Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36', 'android-app'],
    [`${DROID} Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36 Instagram 400.0 Android`, 'android-app'],
    [WIN, 'pc'],
  ];
  for (const [ua, variant] of fasit) assert.equal(finnVariant({ ua, platform: '' }), variant, ua);
});

test('iPad skilles fra Mac på berøringsskjermen', () => {
  assert.equal(finnVariant({ ua: MAC, platform: 'MacIntel', maxTouchPoints: 5 }), 'ipad');
  assert.equal(finnVariant({ ua: MAC, platform: 'MacIntel', maxTouchPoints: 0 }), 'pc');
  assert.equal(finnVariant({ ua: WIN, platform: 'Win32', maxTouchPoints: 10 }), 'pc');
});

test('åpnet fra hjemskjermen gjelder foran alt annet', () => {
  for (const ua of [`${IOS} Mobile/15E148`, `${DROID} Chrome/143.0.0.0 Mobile Safari/537.36`, WIN]) {
    assert.equal(finnVariant({ ua, standalone: true }), 'installert');
  }
});

const naa = 2e12;
const grunn = { variant: 'iphone', forside: true, aktivtSpill: false, valg: lesValg(null), naa };

test('vises første gang på forsiden, på alle mobilvarianter', () => {
  for (const variant of ['iphone', 'ipad', 'ios-chrome', 'ios-annen', 'ios-app', 'android-chrome', 'android-annen', 'android-app']) {
    assert.equal(skalVises({ ...grunn, variant }), true, variant);
    assert.equal(steg(variant).length, 3, variant);
  }
});

test('vises aldri som app, på PC, utenfor forsiden eller midt i et spill', () => {
  assert.equal(skalVises({ ...grunn, variant: 'installert' }), false);
  assert.equal(skalVises({ ...grunn, variant: 'pc' }), false);
  assert.equal(skalVises({ ...grunn, forside: false }), false);
  assert.equal(skalVises({ ...grunn, aktivtSpill: true }), false);
});

test('«Ikke nå» gjelder i 14 dager, «Ikke vis igjen» for godt', () => {
  const dag = 24 * 60 * 60 * 1000;
  const utsatt = lesValg(JSON.stringify({ til: naa + UTSETT_MS }));
  assert.equal(skalVises({ ...grunn, valg: utsatt }), false);
  assert.equal(skalVises({ ...grunn, valg: utsatt, naa: naa + 14 * dag - 1 }), false);
  assert.equal(skalVises({ ...grunn, valg: utsatt, naa: naa + 14 * dag }), true);
  assert.equal(skalVises({ ...grunn, valg: lesValg('{"aldri":true}'), naa: naa + 5000 * dag }), false);
});

test('ødelagt lagring behandles som første gang', () => {
  for (const raa of [null, '', '{', 'null', '{"til":"x"}', '[]']) assert.deepEqual(lesValg(raa), { til: 0, aldri: false });
});

test('kopiknapp der siden må åpnes et annet sted, og riktig nettleser i teksten', () => {
  assert.deepEqual(['iphone', 'ios-chrome', 'ios-annen', 'ios-app', 'android-chrome', 'android-app'].filter(maaKopiere), ['ios-annen', 'ios-app', 'android-app']);
  assert.match(steg('ios-app')[1].tekst, /Safari/);
  assert.match(steg('android-app')[1].tekst, /Chrome/);
  assert.ok(erIos('ios-app') && erIos('ipad') && !erIos('android-app') && !erIos('installert'));
});
