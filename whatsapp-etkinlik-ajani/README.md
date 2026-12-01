# WhatsApp Etkinlik Ajanı

Kulüp WhatsApp gruplarına gelen etkinlik duyurularını arka planda toplar. Ders saatlerine denk gelenleri eler. Sen istediğinde, kendine yazdığın sohbette boş saatlerine uyan etkinlikleri sorar ve "evet" dediklerinden bir program çıkarır.

## Nasıl çalışır

1. Bilgisayarında çalışır ve WhatsApp Web gibi hesabına bağlanır (bir kere QR okutursun).
2. Kulüp gruplarına gelen her mesajı Claude Haiku 5.5'e sorar: "Bu bir etkinlik duyurusu mu? Tarihi, saati, yeri ne?"
   "Yarın akşam 7'de" gibi ifadeler gerçek tarihe çevrilir. Kısa ve tarih içermeyen mesajlar hiç gönderilmez (masraf ayda birkaç sent).
3. Ders saatine denk gelen ve geçmiş etkinlikler atlanır, aynı duyurunun tekrarları birleştirilir.
4. WhatsApp'ta **kendine yazdığın sohbete** komut yazarsın, agent cevabı oraya yazar.

## Komutlar (kendi sohbetine yaz)

| Komut | Ne yapar |
|---|---|
| `etkinlikler` | Sorulmayı bekleyen etkinlikleri numaralı listeler |
| `1e 2h 3b` | Numaraya göre cevap: e = evet, h = hayır, b = belki |
| `hepsi e` | Listedekilerin hepsine aynı cevap |
| `program` | Önümüzdeki 14 günün programı |
| `program tümü` | Tüm program |
| `ders` | Agent'ın okuduğu ders programı |
| `yardım` | Komut listesi |

"Evet" dediğin etkinlikler `data/program.ics` dosyasına da yazılır. Bu dosyayı telefonunun takvimine aktarabilirsin.

## Kurulum

### Windows'ta en kolay yol

1. [Node.js](https://nodejs.org) LTS sürümünü kur.
2. Bu klasördeki **kur.bat** dosyasına çift tıkla. Gerekli parçaları yükler, sırayla API anahtarını, ders programını ve kulüp gruplarını yazman için Not Defteri'ni açar, sonra agent'ı başlatır.
3. Sonraki seferlerde sadece **baslat.bat** dosyasına çift tıkla.

### Elle kurulum

Gerekenler: [Node.js](https://nodejs.org) 20 veya üstü, Google Chrome'un çalışabildiği bir bilgisayar.

```bash
cd whatsapp-etkinlik-ajani
npm install
cp .env.example .env                       # içine API anahtarını yaz
cp ders-programi.example.txt ders-programi.txt   # kendi derslerinle düzenle
cp config.example.json config.json         # kulüp gruplarının adlarını yaz
npm start
```

- Terminalde çıkan QR kodu telefondan **WhatsApp > Bağlı cihazlar > Cihaz bağla** ile okut. Oturum `data/` klasöründe saklanır, bir daha sorulmaz.
- `config.json` içindeki `kulupGruplari`, grup adlarında aranan kelimelerdir (ör. `"Tiyatro"`, "ODTÜ Tiyatro Kulübü 2026" grubunu yakalar). Liste boşsa **tüm gruplar** izlenir.
- `ders-programi.txt` dosyasını değiştirirsen agent birkaç saniye içinde yeniden okur.
- Agent kapalıyken gelen mesajlar, açılışta her kulüp grubunun son 50 mesajına bakılarak yakalanır.

### Arka planda sürekli çalıştırmak

```bash
npm install -g pm2
pm2 start src/index.js --name etkinlik-ajani
pm2 save && pm2 startup    # bilgisayar açılınca otomatik başlasın
pm2 logs etkinlik-ajani    # kayıtları görmek için
```

## Güvenlik ve dikkat edilecekler

- `.env` (API anahtarı), `data/` (WhatsApp oturumu, etkinlikler) ve kişisel dosyalar `.gitignore` içinde, GitHub'a gönderilmez. `data/whatsapp-oturum` klasörünü kimseyle paylaşma, WhatsApp hesabına erişim sağlar.
- WhatsApp Web bağlantısı resmî olmayan bir yöntemdir. Hesabın kısıtlanma riski düşük ama sıfır değil. Agent gruplara hiçbir şey yazmaz, sadece okur ve yalnızca senin kendi sohbetine yazar.
- API anahtarı geçersiz olursa ya da süresi dolarsa agent kendi sohbetine uyarı gönderir. Yeni anahtarı `.env` dosyasına yazıp yeniden başlatman yeterli.

## Test

```bash
npm test
```
