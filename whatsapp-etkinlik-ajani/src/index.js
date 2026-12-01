// WhatsApp etkinlik ajanı: kulüp gruplarındaki duyuruları toplar,
// "Kendine mesaj" sohbetinde sorduğunda katılıp katılmayacağını sorar ve program çıkarır.

import 'dotenv/config';
import { readFileSync, existsSync, watchFile } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import wwebjs from 'whatsapp-web.js';
import qrcode from 'qrcode-terminal';

import { Depo } from './depo.js';
import { dersProgramiYukle } from './dersProgrami.js';
import { adayMi, etkinlikleriAyikla, anahtarHatasiMi } from './ayikla.js';
import { komutIsle, BOT_ONEKI } from './komutlar.js';
import { icsYaz } from './takvim.js';

const { Client, LocalAuth } = wwebjs;

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const YOL = {
  ayar: join(KOK, 'config.json'),
  ders: join(KOK, 'ders-programi.txt'),
  depo: join(KOK, 'data', 'etkinlikler.json'),
  takvim: join(KOK, 'data', 'program.ics'),
  oturum: join(KOK, 'data', 'whatsapp-oturum'),
};
const ACILISTA_BAKILACAK_MESAJ = 50; // agent kapalıyken gelen mesajları yakalamak için

if (!process.env.ANTHROPIC_API_KEY) {
  console.error('ANTHROPIC_API_KEY bulunamadı. .env.example dosyasını .env olarak kopyalayıp anahtarını yaz.');
  process.exit(1);
}

const ayar = existsSync(YOL.ayar) ? JSON.parse(readFileSync(YOL.ayar, 'utf8')) : {};
const kulupGruplari = (ayar.kulupGruplari ?? []).map((g) => g.toLocaleLowerCase('tr-TR'));

let ders = dersProgramiYukle(YOL.ders);
const depo = new Depo(YOL.depo);
console.log(`Ders programı: ${ders.dersler.length} ders okundu.`);
if (ders.hatalar.length) console.warn('Okunamayan ders satırları:', ders.hatalar);

// Ders programı dosyası değişince yeniden oku (agent'ı yeniden başlatmaya gerek yok).
watchFile(YOL.ders, { interval: 5000 }, () => {
  ders = dersProgramiYukle(YOL.ders);
  depo.dersleriYenidenUygula(ders.dersler);
  depo.kaydet();
  console.log(`Ders programı yeniden okundu: ${ders.dersler.length} ders.`);
});

function kulupGrubuMu(ad) {
  if (!kulupGruplari.length) return true; // liste boşsa tüm gruplar
  const kucuk = (ad ?? '').toLocaleLowerCase('tr-TR');
  return kulupGruplari.some((g) => kucuk.includes(g));
}

function kaydetVeTakvimiGuncelle() {
  depo.kaydet();
  icsYaz(YOL.takvim, depo.program(undefined, { belkiDahil: false }));
}

const istemci = new Client({
  authStrategy: new LocalAuth({ dataPath: YOL.oturum }),
  puppeteer: { headless: true, args: ['--no-sandbox'] },
});

let kendiId = null;
let anahtarUyarisiGonderildi = false;

async function kendineYaz(metin) {
  if (kendiId) await istemci.sendMessage(kendiId, metin);
}

async function grupMesajiIsle(mesaj, sohbet) {
  if (depo.mesajIslendiMi(mesaj.id._serialized)) return;
  depo.mesajIslendi(mesaj.id._serialized);
  if (!adayMi(mesaj.body)) {
    depo.kaydet();
    return;
  }
  try {
    const bulunan = await etkinlikleriAyikla(mesaj.body, { grup: sohbet.name, zaman: new Date(mesaj.timestamp * 1000) });
    for (const e of bulunan) {
      const kayit = depo.etkinlikEkle(e, ders.dersler);
      if (kayit) {
        const not = kayit.durum === 'ders-cakisiyor' ? ` (ders saatine denk geliyor: ${kayit.cakisanDers}, sorulmayacak)` : '';
        console.log(`Yeni etkinlik: ${kayit.baslik} – ${kayit.tarih} ${kayit.baslangic ?? ''}${not}`);
      }
    }
  } catch (hata) {
    if (anahtarHatasiMi(hata)) {
      console.error('Claude API anahtarı geçersiz ya da süresi dolmuş. Console\'dan yeni anahtar oluşturup .env dosyasına yaz.');
      if (!anahtarUyarisiGonderildi) {
        anahtarUyarisiGonderildi = true;
        await kendineYaz(`${BOT_ONEKI} ⚠️ Claude API anahtarı çalışmıyor (geçersiz ya da süresi dolmuş). Yeni anahtarı .env dosyasına yazıp agent'ı yeniden başlat.`);
      }
    } else {
      console.error('Mesaj işlenemedi:', hata?.message ?? hata);
    }
    // Başarısız mesaj bir dahaki açılışta tekrar denensin.
    depo.veri.islenenMesajlar = depo.veri.islenenMesajlar.filter((id) => id !== mesaj.id._serialized);
  }
  kaydetVeTakvimiGuncelle();
}

istemci.on('qr', (qr) => {
  console.log('WhatsApp > Bağlı cihazlar > Cihaz bağla ile bu QR kodu okut:');
  qrcode.generate(qr, { small: true });
});

istemci.on('auth_failure', (m) => console.error('WhatsApp girişi başarısız:', m));
istemci.on('disconnected', (neden) => {
  console.error('WhatsApp bağlantısı koptu:', neden);
  process.exit(1); // pm2 gibi bir araçla çalışıyorsa yeniden başlatılır
});

istemci.on('ready', async () => {
  kendiId = istemci.info.wid._serialized;
  console.log('WhatsApp\'a bağlandı. "Kendine mesaj" sohbetine *yardım* yazarak başlayabilirsin.');

  // Agent kapalıyken gelen kulüp mesajlarını yakala.
  const sohbetler = (await istemci.getChats()).filter((s) => s.isGroup && kulupGrubuMu(s.name));
  console.log(`${sohbetler.length} kulüp grubu izleniyor${kulupGruplari.length ? '' : ' (config.json boş: tüm gruplar)'}.`);
  for (const sohbet of sohbetler) {
    const mesajlar = await sohbet.fetchMessages({ limit: ACILISTA_BAKILACAK_MESAJ });
    for (const m of mesajlar) if (!m.fromMe) await grupMesajiIsle(m, sohbet);
  }
});

istemci.on('message_create', async (mesaj) => {
  try {
    // 1) Kendine yazdığın sohbet: komutlar
    if (mesaj.fromMe && (mesaj.to === kendiId || mesaj.to === mesaj.from)) {
      if (mesaj.body.startsWith(BOT_ONEKI)) return; // kendi cevaplarımız
      const cevap = komutIsle(mesaj.body, { depo, ders });
      if (cevap) {
        kaydetVeTakvimiGuncelle();
        await mesaj.reply(cevap);
      }
      return;
    }
    // 2) Kulüp gruplarından gelen mesajlar: sessizce etkinlik topla
    if (mesaj.fromMe) return;
    const sohbet = await mesaj.getChat();
    if (sohbet.isGroup && kulupGrubuMu(sohbet.name)) await grupMesajiIsle(mesaj, sohbet);
  } catch (hata) {
    console.error('Beklenmeyen hata:', hata);
  }
});

console.log('WhatsApp\'a bağlanılıyor...');
istemci.initialize();
