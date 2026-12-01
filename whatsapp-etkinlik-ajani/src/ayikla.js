// Bir WhatsApp mesajından etkinlik bilgilerini Claude ile çıkarır.

import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import { okunurTarih, yerelTarih, yerelSaat } from './zaman.js';

export const MODEL = 'claude-haiku-5-5';
const EN_KISA_MESAJ = 25; // bundan kısa mesajlar ("tamam", "görüşürüz") hiç gönderilmez

const EtkinlikSemasi = z.object({
  etkinlikler: z.array(
    z.object({
      baslik: z.string().describe('Etkinliğin kısa adı, ör. "Doğaçlama Atölyesi"'),
      kulup: z.string().nullable().describe('Düzenleyen kulüp; mesajda yoksa null'),
      tarih: z.string().describe('YYYY-MM-DD biçiminde tarih'),
      baslangic: z.string().nullable().describe('HH:MM (24 saat); belirtilmemişse null'),
      bitis: z.string().nullable().describe('HH:MM (24 saat); belirtilmemişse null'),
      yer: z.string().nullable().describe('Yer; belirtilmemişse null'),
    }),
  ),
});

const SISTEM = `Bir üniversite öğrencisinin üye olduğu kulüp WhatsApp gruplarından gelen mesajları okuyorsun.
Görevin: mesaj bir ETKİNLİK DUYURUSU ise (toplantı, atölye, gezi, söyleşi, turnuva, parti, seminer, gösterim vb.) etkinlik bilgilerini çıkarmak.

Kurallar:
- Mesaj etkinlik duyurusu değilse (sohbet, soru, teşekkür, aidat hatırlatması, tarihi olmayan genel bilgi) boş liste döndür.
- Bir mesajda birden fazla etkinlik olabilir; her birini ayrı yaz.
- "Yarın", "bu cuma", "haftaya salı", "akşam 7" gibi ifadeleri sana verilen mesaj tarihine göre gerçek tarihe ve 24 saatlik saate çevir. "Akşam 7" = 19:00, "öğlen 1" = 13:00.
- Tarih çıkaramıyorsan o etkinliği yazma. Saat yoksa baslangic null olsun.
- Uydurma bilgi ekleme; mesajda olmayan alanlar null.`;

let istemci = null;
function claude() {
  istemci ??= new Anthropic();
  return istemci;
}

/** Mesajın Claude'a gönderilmeye değer olup olmadığı (masraf tasarrufu için kaba ön eleme). */
export function adayMi(metin) {
  if (!metin || metin.trim().length < EN_KISA_MESAJ) return false;
  // Bir rakam ya da gün/zaman ifadesi yoksa etkinlik duyurusu olması çok olası değil.
  return /\d|yarın|bugün|pazartesi|salı|çarşamba|perşembe|cuma|cumartesi|pazar|akşam|öğle|sabah|hafta/i.test(metin);
}

/**
 * @param {string} metin      Mesaj metni
 * @param {object} bilgi      { grup: grup adı, zaman: mesajın Date nesnesi }
 * @returns {Promise<Array>}  Etkinlik listesi (boş olabilir)
 */
export async function etkinlikleriAyikla(metin, { grup, zaman }) {
  const tarih = yerelTarih(zaman);
  const istek = [
    `Mesajın gönderildiği an: ${okunurTarih(tarih)} ${tarih}, saat ${yerelSaat(zaman)}`,
    `Grup: ${grup}`,
    '',
    'Mesaj:',
    '"""',
    metin,
    '"""',
  ].join('\n');

  const cevap = await claude().messages.parse({
    model: MODEL,
    max_tokens: 4000,
    system: SISTEM,
    output_config: { effort: 'low', format: zodOutputFormat(EtkinlikSemasi) },
    messages: [{ role: 'user', content: istek }],
  });

  if (cevap.stop_reason === 'refusal' || !cevap.parsed_output) return [];
  return cevap.parsed_output.etkinlikler
    .filter((e) => /^\d{4}-\d{2}-\d{2}$/.test(e.tarih))
    .map((e) => ({ ...e, grup }));
}

export function anahtarHatasiMi(hata) {
  return hata instanceof Anthropic.AuthenticationError || hata instanceof Anthropic.PermissionDeniedError;
}
