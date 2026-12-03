import { readFileSync, existsSync } from 'node:fs';
import { gunNumarasi, dakika, haftaninGunu, etkinlikAraligi, cakisiyorMu } from './zaman.js';

/**
 * Ders programı metnini okur. Her satır:
 *   Pazartesi 09:00-12:00 Matematik
 * Boş satırlar ve # ile başlayan satırlar atlanır.
 * Döndürür: { dersler: [{gun, bas, bit, ad}], hatalar: [satır metni] }
 */
export function dersProgramiCoz(metin) {
  const dersler = [];
  const hatalar = [];
  for (const hamSatir of metin.split(/\r?\n/)) {
    const satir = hamSatir.trim();
    if (!satir || satir.startsWith('#')) continue;
    const m = /^(\S+)\s+(\d{1,2}[:.]\d{2})\s*-\s*(\d{1,2}[:.]\d{2})\s*(.*)$/.exec(satir);
    const gun = m ? gunNumarasi(m[1]) : null;
    const bas = m ? dakika(m[2]) : null;
    const bit = m ? dakika(m[3]) : null;
    if (gun === null || bas === null || bit === null || bit <= bas) {
      hatalar.push(satir);
      continue;
    }
    dersler.push({ gun, bas, bit, ad: m[4].trim() || 'Ders' });
  }
  return { dersler, hatalar };
}

export function dersProgramiYukle(yol) {
  if (!existsSync(yol)) return { dersler: [], hatalar: [] };
  return dersProgramiCoz(readFileSync(yol, 'utf8'));
}

/** Etkinlikle çakışan ilk dersi döndürür, yoksa null. */
export function dersCakismasi(etkinlik, dersler) {
  const aralik = etkinlikAraligi(etkinlik);
  if (!aralik) return null;
  const gun = haftaninGunu(etkinlik.tarih);
  return dersler.find((d) => d.gun === gun && cakisiyorMu(aralik, [d.bas, d.bit])) ?? null;
}
