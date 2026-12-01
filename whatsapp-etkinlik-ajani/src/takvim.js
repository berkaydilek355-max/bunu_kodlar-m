import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { etkinlikAraligi } from './zaman.js';

function icsMetin(s) {
  return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

function icsZaman(tarih, dk) {
  const s = String(Math.floor(dk / 60)).padStart(2, '0');
  const d = String(dk % 60).padStart(2, '0');
  return `${tarih.replace(/-/g, '')}T${s}${d}00`;
}

/** "evet" denen etkinliklerden telefona aktarılabilecek bir .ics takvim metni üretir. */
export function icsUret(etkinlikler) {
  const satirlar = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//whatsapp-etkinlik-ajani//TR', 'CALSCALE:GREGORIAN'];
  const damga = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  for (const e of etkinlikler) {
    satirlar.push('BEGIN:VEVENT', `UID:${e.id}@whatsapp-etkinlik-ajani`, `DTSTAMP:${damga}`);
    const aralik = etkinlikAraligi(e);
    if (aralik) {
      satirlar.push(`DTSTART;TZID=Europe/Istanbul:${icsZaman(e.tarih, aralik[0])}`);
      satirlar.push(`DTEND;TZID=Europe/Istanbul:${icsZaman(e.tarih, Math.min(aralik[1], 24 * 60 - 1))}`);
    } else {
      satirlar.push(`DTSTART;VALUE=DATE:${e.tarih.replace(/-/g, '')}`);
    }
    const kim = e.kulup || e.grup;
    satirlar.push(`SUMMARY:${icsMetin(kim ? `${e.baslik} (${kim})` : e.baslik)}`);
    if (e.yer) satirlar.push(`LOCATION:${icsMetin(e.yer)}`);
    satirlar.push('END:VEVENT');
  }
  satirlar.push('END:VCALENDAR');
  return satirlar.join('\r\n') + '\r\n';
}

export function icsYaz(yol, etkinlikler) {
  mkdirSync(dirname(yol), { recursive: true });
  writeFileSync(yol, icsUret(etkinlikler));
}
