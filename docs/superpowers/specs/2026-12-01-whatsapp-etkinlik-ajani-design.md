# WhatsApp Etkinlik Ajanı – Tasarım

## Amaç
Kullanıcı, ders programı dışında kalan zamanlarda kulüp etkinliklerine katılmak istiyor. Duyurular kulüplerin WhatsApp gruplarına geliyor ve takip etmesi zor. Agent duyuruları toplayıp yalnızca boş saatlere uyanları soracak ve cevaplara göre bir program hazırlayacak.

## Hedefler
- Arka planda sürekli çalışıp kulüp gruplarındaki duyuruları sessizce toplamak.
- Yalnızca kullanıcı istediğinde (kendine yazdığı WhatsApp sohbetinde komutla) sormak.
- Ders saatine denk gelen etkinlikleri hiç sormamak.
- Kabul edilen etkinliklerden program (metin + .ics takvim dosyası) üretmek, birbiriyle çakışan kabulleri işaretlemek.

## Hedef dışı
- Gruplara mesaj yazmak, etkinliklere otomatik kayıt olmak.
- Bulutta çalışmak: agent kullanıcının bilgisayarında çalışır.

## Yaklaşımlar
- **A) WhatsApp Web bağlantısı + Claude Haiku 5.5 (seçilen).** Serbest yazılmış Türkçe duyuruları anlar. Maliyeti ayda birkaç sent, resmî API kredisi gerekir.
- B) WhatsApp Web bağlantısı + kural tabanlı ayrıştırma. Ücretsiz ama "cuma akşamı" gibi ifadeleri kaçırır.
- Yerel model: güçlü donanım ister, Türkçede zayıf. Elendi.

Okuma yöntemi olarak canlı bağlantı seçildi (kullanıcının tercihi). Dışa aktarılan sohbet dosyası yöntemi elendi.

## Kararlar
- Node.js + `whatsapp-web.js` (LocalAuth ile oturum `data/` altında). *Benim kararım:* WhatsApp bağlantısı için en olgun kütüphane.
- Etkinlik çıkarma: `claude-haiku-5-5`, efor `low`, yapılandırılmış çıktı (Zod şeması). Kısa ya da tarih/gün ifadesi içermeyen mesajlar API'ye hiç gönderilmez.
- Komutlar "Kendine mesaj" sohbetinde. Agent'ın cevapları 🤖 ile başlar, böylece kendi cevaplarını komut sanmaz.
- Ders programı düz metin dosyası (`Pazartesi 09:00-12:00 Matematik`). Dosya değişince otomatik yeniden okunur.
- Bitiş saati olmayan etkinlik 90 dakika sayılır. *Benim kararım.*
- Veriler `data/etkinlikler.json`. Aynı başlık + tarih + saat tekrar eklenmez.
- Açılışta her kulüp grubunun son 50 mesajı taranır (agent kapalıyken gelenler için).
