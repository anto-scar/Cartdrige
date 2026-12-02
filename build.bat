@echo off
chcp 65001 >nul
title Compilazione di Ludoteca
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js non e' installato.
  echo Scaricalo da https://nodejs.org ^(versione LTS^), installalo e rilancia questo file.
  pause
  exit /b 1
)

for /f "tokens=1 delims=." %%v in ('node -p "process.versions.node"') do set NODEMAJOR=%%v
if %NODEMAJOR% LSS 22 (
  echo Hai Node.js %NODEMAJOR%: serve la versione 22 o piu' recente.
  echo Scarica la versione LTS da https://nodejs.org e rilancia questo file.
  pause
  exit /b 1
)

echo [1/3] Installo le dipendenze ^(la prima volta richiede qualche minuto^)...
call npm install
if errorlevel 1 goto errore

echo [2/3] Verifico che tutto funzioni...
call npm test
if errorlevel 1 goto errore

echo [3/3] Creo l'eseguibile...
call npm run dist
if errorlevel 1 goto errore

echo.
echo Fatto! Trovi i file nella cartella "dist":
echo   Ludoteca-portatile.exe       ^(si avvia con un doppio clic, senza installare^)
echo   Ludoteca-installazione.exe   ^(installa l'app con collegamento nel menu Start^)
explorer dist
pause
exit /b 0

:errore
echo.
echo Qualcosa e' andato storto. Copia il messaggio qui sopra e mandalo a Claude.
echo Se leggi "Cannot create symbolic link": attiva la Modalita' sviluppatore
echo ^(Impostazioni - Sistema - Per sviluppatori^) oppure tasto destro su build.bat - Esegui come amministratore, poi riprova.
pause
exit /b 1
