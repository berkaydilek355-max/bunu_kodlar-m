import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { dersProgramiCoz, dersCakismasi } from '../src/dersProgrami.js';
import { Depo } from '../src/depo.js';
import { komutIsle, cevaplariCoz } from '../src/komutlar.js';
import { okunurTarih, gunNumarasi } from '../src/zaman.js';
import { icsUret } from '../src/takvim.js';
import { adayMi } from '../src/ayikla.js';

const BUGUN = '2026-12-01'; // Salı
const ders = dersProgramiCoz(`
# Güz dönemi
Salı 09:00-12:00 Matematik
Persembe 13:00-15:30 Fizik
Çarşamba 10:00 Kimya
`);

function yeniDepo() {
  return new Depo(join(mkdtempSync(join(tmpdir(), 'ajan-')), 'etkinlikler.json'));
}

test('ders programı okunur, bozuk satır raporlanır', () => {
  assert.equal(ders.dersler.length, 2);
  assert.deepEqual(ders.hatalar, ['Çarşamba 10:00 Kimya']);
  assert.equal(gunNumarasi('PERŞEMBE'), 4);
});

test('derse denk gelen etkinlik çakışma sayılır', () => {
  // 3 Aralık 2026 Perşembe, Fizik 13:00-15:30
  assert.equal(dersCakismasi({ tarih: '2026-12-03', baslangic: '15:00', bitis: null }, ders.dersler).ad, 'Fizik');
  assert.equal(dersCakismasi({ tarih: '2026-12-03', baslangic: '15:30', bitis: '17:00' }, ders.dersler), null);
  assert.equal(dersCakismasi({ tarih: '2026-12-03', baslangic: null }, ders.dersler), null);
});

test('etkinlik ekleme: geçmiş ve tekrar atlanır, ders çakışması işaretlenir', () => {
  const depo = yeniDepo();
  assert.equal(depo.etkinlikEkle({ baslik: 'Eski', tarih: '2026-11-30', baslangic: '18:00' }, ders.dersler, BUGUN), null);
  const a = depo.etkinlikEkle({ baslik: 'Doğaçlama', tarih: '2026-12-03', baslangic: '18:00' }, ders.dersler, BUGUN);
  assert.equal(a.durum, 'bekliyor');
  assert.equal(depo.etkinlikEkle({ baslik: 'doğaçlama ', tarih: '2026-12-03', baslangic: '18:00' }, ders.dersler, BUGUN), null);
  const b = depo.etkinlikEkle({ baslik: 'Söyleşi', tarih: '2026-12-01', baslangic: '10:00' }, ders.dersler, BUGUN);
  assert.equal(b.durum, 'ders-cakisiyor');
  assert.equal(depo.bekleyenler(BUGUN).length, 1);
});

test('cevap çözümleme', () => {
  assert.deepEqual(cevaplariCoz('1e 2 h, 3B'), { tekTek: [[1, 'evet'], [2, 'hayir'], [3, 'belki']] });
  assert.deepEqual(cevaplariCoz('Hepsi e'), { hepsi: 'evet' });
  assert.equal(cevaplariCoz('yarın 2e gidelim'), null);
  assert.equal(cevaplariCoz('market alışverişi'), null);
});

test('uçtan uca komut akışı: listele, cevapla, programı gör', () => {
  const depo = yeniDepo();
  depo.etkinlikEkle({ baslik: 'Doğaçlama', kulup: 'Tiyatro', tarih: '2026-12-03', baslangic: '18:00', bitis: '20:00', yer: 'B Blok' }, ders.dersler, BUGUN);
  depo.etkinlikEkle({ baslik: 'Gece Çekimi', kulup: 'Fotoğraf', tarih: '2026-12-03', baslangic: '19:00' }, ders.dersler, BUGUN);
  depo.etkinlikEkle({ baslik: 'Satranç', tarih: '2026-12-05', baslangic: null }, ders.dersler, BUGUN);

  const liste = komutIsle('etkinlikler', { depo, ders, bugun: BUGUN });
  assert.match(liste, /3 etkinlik/);
  assert.match(liste, /Perşembe 3 Aralık, 18:00–20:00 · B Blok/);
  assert.match(liste, /saat belirtilmemiş/);

  const cevap = komutIsle('1e 2e 3h', { depo, ders, bugun: BUGUN });
  assert.match(cevap, /Katılıyorsun: Doğaçlama/);
  assert.match(cevap, /"Doğaçlama" ile aynı saatte/);
  assert.match(cevap, /Hepsini cevapladın/);

  const program = komutIsle('program', { depo, ders, bugun: BUGUN });
  assert.match(program, /\*Perşembe 3 Aralık\*/);
  assert.match(program, /18:00–20:00 Doğaçlama \(Tiyatro\) · B Blok ⚠️ çakışma/);
  assert.doesNotMatch(program, /Satranç/);

  assert.equal(komutIsle('süt almayı unutma', { depo, ders, bugun: BUGUN }), null);
  assert.equal(komutIsle('🤖 Kaydettim', { depo, ders, bugun: BUGUN }), null);
});

test('ders programı değişince bekleyenler yeniden değerlendirilir', () => {
  const depo = yeniDepo();
  const e = depo.etkinlikEkle({ baslik: 'Atölye', tarih: '2026-12-07', baslangic: '10:00' }, ders.dersler, BUGUN);
  assert.equal(e.durum, 'bekliyor');
  depo.dersleriYenidenUygula(dersProgramiCoz('Pazartesi 09:00-11:00 Tarih').dersler);
  assert.equal(e.durum, 'ders-cakisiyor');
});

test('takvim dosyası ve yardımcılar', () => {
  const ics = icsUret([{ id: 'x', baslik: 'Doğaçlama, atölye', kulup: 'Tiyatro', tarih: '2026-12-03', baslangic: '18:00', bitis: null, yer: 'B Blok' }]);
  assert.match(ics, /DTSTART;TZID=Europe\/Istanbul:20261203T180000/);
  assert.match(ics, /DTEND;TZID=Europe\/Istanbul:20261203T193000/);
  assert.match(ics, /SUMMARY:Doğaçlama\\, atölye \(Tiyatro\)/);
  assert.equal(okunurTarih('2026-12-04'), 'Cuma 4 Aralık');
  assert.equal(adayMi('tamam'), false);
  assert.equal(adayMi('Arkadaşlar yarın akşam 7de amfide toplantımız var'), true);
});
