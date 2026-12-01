// Tarih ve saat yardımcıları. Tüm tarihler "YYYY-MM-DD", saatler "HH:MM" metni olarak tutulur.

export const SAAT_DILIMI = 'Europe/Istanbul';
export const VARSAYILAN_SURE_DK = 90; // bitiş saati yazılmamış etkinlikler için

export const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

/** Türkçe gün adını (büyük/küçük harf ve şapka farkı gözetmeden) 0-6 sayısına çevirir. */
export function gunNumarasi(ad) {
  const sade = (s) =>
    s.toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o');
  const aranan = sade(ad.trim());
  const i = GUNLER.findIndex((g) => sade(g) === aranan);
  return i === -1 ? null : i;
}

/** "18:30" -> 1110 */
export function dakika(saat) {
  const m = /^(\d{1,2})[:.](\d{2})$/.exec(String(saat).trim());
  if (!m) return null;
  const s = Number(m[1]);
  const d = Number(m[2]);
  if (s > 24 || d > 59) return null;
  return s * 60 + d;
}

/** "2026-12-04" -> 0-6 (Pazar=0) */
export function haftaninGunu(tarih) {
  return new Date(`${tarih}T12:00:00Z`).getUTCDay();
}

/** Verilen anın Türkiye saatine göre tarihini "YYYY-MM-DD" olarak döndürür. */
export function yerelTarih(an = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: SAAT_DILIMI, year: 'numeric', month: '2-digit', day: '2-digit' }).format(an);
}

/** Verilen anın Türkiye saatine göre saatini "HH:MM" olarak döndürür. */
export function yerelSaat(an = new Date()) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: SAAT_DILIMI, hour: '2-digit', minute: '2-digit', hour12: false }).format(an);
}

/** "2026-12-04" -> "Perşembe 4 Aralık" */
export function okunurTarih(tarih) {
  const [, ay, gun] = tarih.split('-').map(Number);
  return `${GUNLER[haftaninGunu(tarih)]} ${gun} ${AYLAR[ay - 1]}`;
}

/** Bir etkinliğin [başlangıç, bitiş] dakika aralığı; saat yoksa null. */
export function etkinlikAraligi(e) {
  const bas = dakika(e.baslangic);
  if (bas === null) return null;
  let bit = e.bitis ? dakika(e.bitis) : null;
  if (bit === null || bit <= bas) bit = bas + VARSAYILAN_SURE_DK;
  return [bas, bit];
}

export function cakisiyorMu([a1, a2], [b1, b2]) {
  return a1 < b2 && b1 < a2;
}

/** tarih'e n gün ekler. */
export function gunEkle(tarih, n) {
  const d = new Date(`${tarih}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
