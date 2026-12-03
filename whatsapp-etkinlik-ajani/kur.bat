@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo === WhatsApp Etkinlik Ajani kurulumu ===
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js bulunamadi. Acilan sayfadan LTS surumunu kur, sonra bu dosyaya tekrar cift tikla.
  start https://nodejs.org
  pause
  exit /b 1
)
echo Gerekli parcalar yukleniyor, birkac dakika surebilir...
call npm install
if errorlevel 1 (
  echo Yukleme basarisiz oldu. Bu pencerenin fotografini Claude a gonder.
  pause
  exit /b 1
)
if not exist .env copy .env.example .env >nul
if not exist ders-programi.txt copy ders-programi.example.txt ders-programi.txt >nul
if not exist config.json copy config.example.json config.json >nul
echo.
echo 1/3: Acilan Not Defteri nde "buraya-anahtarini-yaz" yerine API anahtarini yapistir, Ctrl+S ile kaydet ve kapat.
notepad .env
echo 2/3: Ders programini kontrol et ya da duzenle, kaydet ve kapat.
notepad ders-programi.txt
echo 3/3: Kulup grubu adlarini kontrol et ya da duzenle, kaydet ve kapat.
notepad config.json
echo.
echo Kurulum bitti. Ajan baslatiliyor. QR kodu telefonundan okut.
echo Sonraki seferlerde sadece baslat.bat dosyasina cift tiklaman yeterli.
call npm start
pause
