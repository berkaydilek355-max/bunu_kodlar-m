@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo WhatsApp Etkinlik Ajani calisiyor. Bu pencere acik kaldikca calismaya devam eder.
call npm start
pause
