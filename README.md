# Ludoteca

La tua libreria per i giochi che non sono su Steam: aggiungi un gioco, Ludoteca cerca copertina e informazioni online, tu indichi solo come avviarlo.

- **Nessuna chiave o account**: le informazioni arrivano da Steam Store e Wikipedia/Wikidata, le copertine delle console da libretro e GameTDB.
- **Giochi per PC**: `.exe`, `.bat`, collegamenti `.lnk`/`.url`, oppure indirizzi di altri launcher (`steam://…`, Epic, ecc.).
- **Emulatori**: Dolphin pronto all'uso (Wii e GameCube); modelli per PCSX2, DuckStation, PPSSPP, RPCS3, RetroArch. I giochi sono divisi per console.
- **Più pulsanti di avvio** per gioco (es. "Campagna" e "Multiplayer").
- **Ore di gioco** e ultimo avvio.
- **Cosa gioco?**: estrae 3 giochi a caso con filtri (storia, multigiocatore, co-op, online competitivo), blocco dei giochi che ti piacciono e ritiro degli altri.
- **Importazione di una cartella di ROM** in un colpo solo, con riconoscimento automatico di Wii/GameCube dal file del disco.
- **Backup** della libreria e delle copertine.

## Come ottenere l'eseguibile

### Opzione A: sul tuo PC
1. Installa **Node.js LTS** da <https://nodejs.org> (una volta sola).
2. Scarica questa cartella (da GitHub: **Code → Download ZIP**) e scompattala.
3. Fai doppio clic su **`build.bat`**.
4. A fine lavoro si apre la cartella `dist` con:
   - `Ludoteca-portatile.exe`: si avvia con un doppio clic, senza installare;
   - `Ludoteca-installazione.exe`: installa l'app con il collegamento nel menu Start.

La prima volta servono alcuni minuti e una connessione a internet. Se Windows mostra "SmartScreen" perché l'app non è firmata, scegli **Ulteriori informazioni → Esegui comunque**.

### Opzione B: lo compila GitHub
Su GitHub apri **Actions → Compila Ludoteca (Windows) → Run workflow**. Al termine scarichi `Ludoteca-Windows` dalla sezione **Artifacts** della corsa.

## Primo utilizzo
1. **Emulatori → Dolphin → Aggiungi**: indica dove si trova `Dolphin.exe`.
2. **Emulatori → Importa giochi da una cartella**: scegli la cartella delle ROM. Copertine e informazioni vengono cercate in automatico (circa un secondo a gioco).
3. Per un gioco PC: **Aggiungi un gioco** in basso a sinistra, scrivi il nome (anche abbreviato, es. `cod mw1`), scegli il risultato giusto e indica il percorso del gioco.

I dati stanno in `%APPDATA%\Ludoteca` (apribile da **Impostazioni → Apri la cartella dei dati**).

## Note
- **Etichette (storia, multigiocatore…)**: sono una proposta ricavata dai dati online. Correggile con un clic nella pagina del gioco; quelle che correggi non vengono più sovrascritte.
- **Ore di gioco con launcher esterni** (Steam, Epic…): in "Modifica → Avvio → Opzioni avanzate" indica il nome del processo del gioco (es. `iw3mp.exe`), altrimenti il tempo non si conta.
- **Argomenti degli emulatori**: Dolphin è il più collaudato; per gli altri i modelli vanno verificati con la tua versione e si modificano in **Emulatori → Modifica**.
- Le informazioni online dipendono da servizi non ufficiali (lo Steam Store non ha un'API pubblica documentata): se un giorno smettono di rispondere, il gioco resta in libreria e puoi aggiornarlo più tardi.

## Sviluppo
```
npm install
npm test      # test automatici
npm start     # avvia l'app
npm run dist  # crea gli eseguibili in dist/
```
