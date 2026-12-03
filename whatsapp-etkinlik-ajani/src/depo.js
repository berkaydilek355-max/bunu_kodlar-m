import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { dersCakismasi } from './dersProgrami.js';
import { etkinlikAraligi, cakisiyorMu, yerelTarih } from './zaman.js';

const ISLENEN_MESAJ_SINIRI = 2000;

/**
 * Etkinlikleri ve agent durumunu bir JSON dosyasında tutar.
 * durum: "bekliyor" | "evet" | "hayir" | "belki" | "ders-cakisiyor"
 */
export class Depo {
  constructor(yol) {
    this.yol = yol;
    this.veri = { etkinlikler: [], sonListe: [], islenenMesajlar: [] };
    if (existsSync(yol)) {
      this.veri = { ...this.veri, ...JSON.parse(readFileSync(yol, 'utf8')) };
    }
  }

  kaydet() {
    mkdirSync(dirname(this.yol), { recursive: true });
    const gecici = `${this.yol}.tmp`;
    writeFileSync(gecici, JSON.stringify(this.veri, null, 2));
    renameSync(gecici, this.yol);
  }

  mesajIslendiMi(id) {
    return this.veri.islenenMesajlar.includes(id);
  }

  mesajIslendi(id) {
    this.veri.islenenMesajlar.push(id);
    if (this.veri.islenenMesajlar.length > ISLENEN_MESAJ_SINIRI) {
      this.veri.islenenMesajlar = this.veri.islenenMesajlar.slice(-ISLENEN_MESAJ_SINIRI);
    }
  }

  /** Aynı başlık + tarih + saatte bir etkinlik zaten var mı? */
  ayniEtkinlik(e) {
    const anahtar = (x) => `${x.baslik.toLocaleLowerCase('tr-TR').trim()}|${x.tarih}|${x.baslangic ?? ''}`;
    return this.veri.etkinlikler.find((x) => anahtar(x) === anahtar(e)) ?? null;
  }

  /**
   * Yeni bir etkinlik ekler. Geçmişte kalanları ve tekrarları atlar,
   * ders saatine denk gelenleri "ders-cakisiyor" olarak işaretler (bunlar sorulmaz).
   * Eklenen kaydı ya da atlandıysa null döndürür.
   */
  etkinlikEkle(e, dersler, bugun = yerelTarih()) {
    if (!e.tarih || e.tarih < bugun) return null;
    if (this.ayniEtkinlik(e)) return null;
    const ders = dersCakismasi(e, dersler);
    const kayit = {
      id: randomUUID(),
      baslik: e.baslik,
      kulup: e.kulup ?? null,
      grup: e.grup ?? null,
      tarih: e.tarih,
      baslangic: e.baslangic ?? null,
      bitis: e.bitis ?? null,
      yer: e.yer ?? null,
      durum: ders ? 'ders-cakisiyor' : 'bekliyor',
      cakisanDers: ders ? ders.ad : null,
      eklenme: new Date().toISOString(),
    };
    this.veri.etkinlikler.push(kayit);
    return kayit;
  }

  /** Ders programı değişince bekleyen/çakışan etkinlikleri yeniden değerlendirir. */
  dersleriYenidenUygula(dersler) {
    for (const e of this.veri.etkinlikler) {
      if (e.durum !== 'bekliyor' && e.durum !== 'ders-cakisiyor') continue;
      const ders = dersCakismasi(e, dersler);
      e.durum = ders ? 'ders-cakisiyor' : 'bekliyor';
      e.cakisanDers = ders ? ders.ad : null;
    }
  }

  /** Sorulacak etkinlikler: bekleyen ve geçmemiş, tarihe göre sıralı. */
  bekleyenler(bugun = yerelTarih()) {
    return siralaTarih(this.veri.etkinlikler.filter((e) => e.durum === 'bekliyor' && e.tarih >= bugun));
  }

  /** "evet" (ve istenirse "belki") denen, geçmemiş etkinlikler. */
  program(bugun = yerelTarih(), { belkiDahil = true } = {}) {
    const durumlar = belkiDahil ? ['evet', 'belki'] : ['evet'];
    return siralaTarih(this.veri.etkinlikler.filter((e) => durumlar.includes(e.durum) && e.tarih >= bugun));
  }

  /** Bu etkinlikle aynı anda olan, "evet" denmiş başka etkinlikler. */
  programCakismalari(e) {
    const aralik = etkinlikAraligi(e);
    if (!aralik) return [];
    return this.veri.etkinlikler.filter((x) => {
      if (x.id === e.id || x.durum !== 'evet' || x.tarih !== e.tarih) return false;
      const a = etkinlikAraligi(x);
      return a && cakisiyorMu(aralik, a);
    });
  }

  bul(id) {
    return this.veri.etkinlikler.find((e) => e.id === id) ?? null;
  }
}

function siralaTarih(liste) {
  return [...liste].sort((a, b) => `${a.tarih} ${a.baslangic ?? '99:99'}`.localeCompare(`${b.tarih} ${b.baslangic ?? '99:99'}`));
}
