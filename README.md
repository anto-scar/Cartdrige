# Cartridge

Your library for games outside Steam: add a game, Cartridge fetches cover art and metadata online, and you just tell it how to launch it.

- **No API keys or accounts required**: metadata comes from the Steam Store and Wikipedia/Wikidata, while console covers are fetched from libretro and GameTDB.
- **PC games**: `.exe`, `.bat`, `.lnk`/`.url` shortcuts, or URIs for other launchers (`steam://…`, Epic, etc.).
- **Emulators**: Dolphin ready out of the box (Wii and GameCube); templates included for PCSX2, DuckStation, PPSSPP, RPCS3, and RetroArch. Games are organized by console.
- **Multiple launch buttons** per game (e.g., "Campaign" and "Multiplayer").
- **Playtime tracking** and last played date.
- **What to play?**: picks 3 random games with filters (story, multiplayer, co-op, competitive online), letting you lock the ones you like and reroll the rest.
- **Bulk ROM folder import** in one click, with automatic Wii/GameCube detection from disc files.
- **Backup** for your library and cover art.

## How to get the executable

### Option A: Build on your PC
1. Install **Node.js LTS** from <https://nodejs.org> (one-time setup).
2. Download this repository (on GitHub: **Code → Download ZIP**) and extract it.
3. Double-click **`build.bat`**.
4. Once finished, the `dist` folder will open containing:
   - `Cartridge-portable.exe`: runs with a double-click, no installation required;
   - `Cartridge-setup.exe`: installs the app and adds a Start Menu shortcut.

The first build takes a few minutes and requires an internet connection. If Windows shows a "SmartScreen" warning because the app isn't signed, click **More info → Run anyway**.

### Option B: Build via GitHub Actions
On GitHub, open **Actions → Build Cartridge (Windows) → Run workflow**. Once complete, download `Cartridge-Windows` from the **Artifacts** section of the workflow run.

## First-time setup
1. **Emulators → Dolphin → Add**: point it to your `Dolphin.exe` file.
2. **Emulators → Import games from folder**: select your ROMs folder. Covers and metadata are fetched automatically (about one second per game).
3. For a PC game: click **Add game** at the bottom left, type the title (even abbreviated, e.g., `cod mw1`), pick the right match, and select the game's executable path.

Data is stored in `%APPDATA%\Cartridge` (accessible via **Settings → Open data folder**).

## Notes
- **Tags (story, multiplayer…)**: automatically suggested from online data. Edit them with a click on the game's page; any tags you manually adjust won't be overwritten.
- **Playtime with external launchers** (Steam, Epic…): under **Edit → Launch → Advanced options**, specify the game's actual process name (e.g., `iw3mp.exe`), otherwise playtime won't be tracked.
- **Emulator arguments**: Dolphin is the most battle-tested; for other emulators, verify the command-line templates against your version and tweak them under **Emulators → Edit**.
- Online metadata relies on unofficial endpoints (the Steam Store has no documented public API): if they ever stop responding, your games remain safely in your library and can be updated later.

## Development
```
npm install
npm test      # run automated tests
npm start     # start the app
npm run dist  # build executables in dist/
```