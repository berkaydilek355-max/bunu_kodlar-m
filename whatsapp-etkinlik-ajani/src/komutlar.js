// Kendine yazdığın WhatsApp sohbetinden gelen komutları işler.
// Bu dosya WhatsApp'tan bağımsızdır: metin alır, cevap metni döndürür.

import { okunurTarih, GUNLER, yerelTarih, gunEkle } from './zaman.js';

export const BOT_ONEKI = '🤖';

const CEVAPLAR = { e: 'evet', h: 'hayir', b: 'belki' };
const CEVAP_ETIKET = { evet: '✅ Katılıyorsun', hayir: '❌ Katılmıyorsun', belki: '🤔 Belki' };

const YARDIM = [
  `${BOT_ONEKI} *Komutlar*`,
  '• *etkinlikler* – sorulmayı bekleyen etkinlikleri listeler',
  '• *1e 2h 3b* – listedeki numaraya göre cevap ver (e = evet, h = hayır, b = belki)',
  '• *hepsi e* / *hepsi h* – listedekilerin hepsine aynı cevap',
  '• *program* – katılacağın etkinlikler (önümüzdeki 14 gün)',
  '• *program tümü* – katılacağın tüm etkinlikler',
  '• *ders* – okunan ders programın',
  '• *yardım* – bu mesaj',
].join('\n');

function saatMetni(e) {
  if (!e.baslangic) return 'saat belirtilmemiş';
  return e.bitis ? `${e.baslangic}–${e.bitis}` : e.baslangic;
}

export function etkinlikSatiri(e) {
  const kim = e.kulup || e.grup;
  const bas = kim ? `${kim} – ${e.baslik}` : e.baslik;
  const yer = e.yer ? ` · ${e.yer}` : '';
  return `${bas}\n   📅 ${okunurTarih(e.tarih)}, ${saatMetni(e)}${yer}`;
}

/** Cevap mesajını çözer. "1e 2 h, 3b" -> [[1,'evet'],[2,'hayir'],[3,'belki']]; uymazsa null. */
export function cevaplariCoz(metin) {
  const sade = metin.trim().toLocaleLowerCase('tr-TR');
  const hepsi = /^hepsi\s*([ehb])$/.exec(sade);
  if (hepsi) return { hepsi: CEVAPLAR[hepsi[1]] };
  if (!/^(\d+\s*[ehb][\s,;]*)+$/.test(sade)) return null;
  const sonuc = [];
  for (const m of sade.matchAll(/(\d+)\s*([ehb])/g)) sonuc.push([Number(m[1]), CEVAPLAR[m[2]]]);
  return { tekTek: sonuc };
}

function listeMesaji(depo, bugun) {
  const bekleyen = depo.bekleyenler(bugun);
  depo.veri.sonListe = bekleyen.map((e) => e.id);
  if (bekleyen.length === 0) {
    return `${BOT_ONEKI} Sorulacak yeni etkinlik yok. Ders saatlerine denk gelenleri zaten atladım.`;
  }
  const satirlar = bekleyen.map((e, i) => {
    let s = `*${i + 1})* ${etkinlikSatiri(e)}`;
    const cakisan = depo.programCakismalari(e);
    if (cakisan.length) s += `\n   ⚠️ Aynı saatte "${cakisan[0].baslik}" etkinliğine evet demiştin`;
    return s;
  });
  return [
    `${BOT_ONEKI} *${bekleyen.length} etkinlik* boş saatlerine denk geliyor:`,
    '',
    ...satirlar,
    '',
    'Katılacak mısın? Örnek cevap: *1e 2h 3b* (e = evet, h = hayır, b = belki)',
  ].join('\n');
}

function cevapla(depo, cozum, bugun) {
  const liste = depo.veri.sonListe;
  if (!liste.length) return `${BOT_ONEKI} Önce *etkinlikler* yazıp listeyi açman lazım.`;
  const ciftler = cozum.hepsi ? liste.map((_, i) => [i + 1, cozum.hepsi]) : cozum.tekTek;
  const satirlar = [];
  for (const [no, durum] of ciftler) {
    const e = depo.bul(liste[no - 1]);
    if (!e) {
      satirlar.push(`${no}) böyle bir numara yok`);
      continue;
    }
    e.durum = durum;
    let s = `${no}) ${CEVAP_ETIKET[durum]}: ${e.baslik}`;
    if (durum === 'evet') {
      const cakisan = depo.programCakismalari(e);
      if (cakisan.length) s += ` ⚠️ "${cakisan[0].baslik}" ile aynı saatte`;
    }
    satirlar.push(s);
  }
  const kalan = depo.bekleyenler(bugun).length;
  const son = kalan ? `\nHâlâ ${kalan} etkinlik cevap bekliyor.` : '\nHepsini cevapladın. *program* yazarak programını görebilirsin.';
  return `${BOT_ONEKI} Kaydettim:\n${satirlar.join('\n')}${son}`;
}

function programMesaji(depo, bugun, tumu) {
  let liste = depo.program(bugun);
  if (!tumu) {
    const sinir = gunEkle(bugun, 14);
    liste = liste.filter((e) => e.tarih <= sinir);
  }
  if (liste.length === 0) {
    return `${BOT_ONEKI} Programında ${tumu ? '' : 'önümüzdeki 14 gün için '}etkinlik yok.`;
  }
  const satirlar = [`${BOT_ONEKI} *Etkinlik programın*`];
  let oncekiTarih = null;
  for (const e of liste) {
    if (e.tarih !== oncekiTarih) {
      satirlar.push('', `*${okunurTarih(e.tarih)}*`);
      oncekiTarih = e.tarih;
    }
    const kim = e.kulup || e.grup;
    const belki = e.durum === 'belki' ? ' (belki)' : '';
    const yer = e.yer ? ` · ${e.yer}` : '';
    const cakisma = e.durum === 'evet' && depo.programCakismalari(e).length ? ' ⚠️ çakışma' : '';
    satirlar.push(`• ${saatMetni(e)} ${e.baslik}${kim ? ` (${kim})` : ''}${yer}${belki}${cakisma}`);
  }
  return satirlar.join('\n');
}

function dersMesaji(ders) {
  if (!ders.dersler.length) {
    return `${BOT_ONEKI} Ders programı bulunamadı. *ders-programi.txt* dosyasına her satıra bir ders yaz:\nPazartesi 09:00-12:00 Matematik`;
  }
  const satirlar = [...ders.dersler]
    .sort((a, b) => ((a.gun + 6) % 7) - ((b.gun + 6) % 7) || a.bas - b.bas)
    .map((d) => `• ${GUNLER[d.gun]} ${saat(d.bas)}–${saat(d.bit)} ${d.ad}`);
  let m = `${BOT_ONEKI} *Ders programın*\n${satirlar.join('\n')}`;
  if (ders.hatalar.length) m += `\n\n⚠️ Okuyamadığım satırlar:\n${ders.hatalar.join('\n')}`;
  return m;
}

function saat(dk) {
  return `${String(Math.floor(dk / 60)).padStart(2, '0')}:${String(dk % 60).padStart(2, '0')}`;
}

/**
 * Komut metnini işler ve cevabı döndürür. Komut değilse null döner
 * (kendine yazdığın sıradan notlara agent karışmaz).
 */
export function komutIsle(metin, { depo, ders, bugun = yerelTarih() }) {
  const sade = metin.trim().toLocaleLowerCase('tr-TR');
  if (sade.startsWith(BOT_ONEKI)) return null;
  if (sade === 'etkinlikler' || sade === 'etkinlik') return listeMesaji(depo, bugun);
  if (sade === 'program') return programMesaji(depo, bugun, false);
  if (sade === 'program tümü' || sade === 'program tumu') return programMesaji(depo, bugun, true);
  if (sade === 'ders' || sade === 'dersler') return dersMesaji(ders);
  if (sade === 'yardım' || sade === 'yardim') return YARDIM;
  const cozum = cevaplariCoz(sade);
  if (cozum) return cevapla(depo, cozum, bugun);
  return null;
}
