'use strict';

// Piattaforme disponibili. "libretro" è il nome della cartella copertine su thumbnails.libretro.com.
const PLATFORMS = [
  { id: 'pc', label: 'PC', match: ['windows', 'microsoft windows', 'ms-dos', 'dos', 'pc'] },
  { id: 'wii', label: 'Wii', libretro: 'Nintendo - Wii', match: ['wii'] },
  { id: 'gamecube', label: 'GameCube', libretro: 'Nintendo - GameCube', match: ['gamecube', 'nintendo gamecube'] },
  { id: 'wiiu', label: 'Wii U', libretro: 'Nintendo - Wii U', match: ['wii u'] },
  { id: 'n64', label: 'Nintendo 64', libretro: 'Nintendo - Nintendo 64', match: ['nintendo 64'] },
  { id: 'snes', label: 'Super Nintendo', libretro: 'Nintendo - Super Nintendo Entertainment System', match: ['super nintendo entertainment system', 'super nintendo', 'snes', 'super famicom'] },
  { id: 'nes', label: 'NES', libretro: 'Nintendo - Nintendo Entertainment System', match: ['nintendo entertainment system', 'nes', 'family computer'] },
  { id: 'gba', label: 'Game Boy Advance', libretro: 'Nintendo - Game Boy Advance', match: ['game boy advance'] },
  { id: 'nds', label: 'Nintendo DS', libretro: 'Nintendo - Nintendo DS', match: ['nintendo ds'] },
  { id: '3ds', label: 'Nintendo 3DS', libretro: 'Nintendo - Nintendo 3DS', match: ['nintendo 3ds'] },
  { id: 'ps1', label: 'PlayStation', libretro: 'Sony - PlayStation', match: ['playstation', 'playstation 1'] },
  { id: 'ps2', label: 'PlayStation 2', libretro: 'Sony - PlayStation 2', match: ['playstation 2'] },
  { id: 'ps3', label: 'PlayStation 3', libretro: 'Sony - PlayStation 3', match: ['playstation 3'] },
  { id: 'psp', label: 'PSP', libretro: 'Sony - PlayStation Portable', match: ['playstation portable'] },
  { id: 'megadrive', label: 'Mega Drive', libretro: 'Sega - Mega Drive - Genesis', match: ['mega drive', 'sega genesis', 'sega mega drive'] },
  { id: 'arcade', label: 'Arcade', libretro: 'MAME', match: ['arcade', 'arcade video game machine'] },
  { id: 'other', label: 'Altro', match: [] }
];

const TAGS = [
  { id: 'story', label: 'Storia' },
  { id: 'single', label: 'Giocatore singolo' },
  { id: 'multi', label: 'Multigiocatore' },
  { id: 'coop', label: 'Co-op' },
  { id: 'competitive', label: 'Online competitivo' }
];

// Modelli di emulatore. Si possono modificare tutti dalla schermata "Emulatori".
const EMULATOR_PRESETS = [
  { preset: 'dolphin', name: 'Dolphin', args: '-b -e "{rom}"', platforms: ['wii', 'gamecube'], extensions: ['iso', 'rvz', 'wbfs', 'gcm', 'ciso', 'gcz', 'wia', 'wad', 'dol', 'elf'], exeHint: 'Dolphin.exe' },
  { preset: 'pcsx2', name: 'PCSX2', args: '-batch -fullscreen -- "{rom}"', platforms: ['ps2'], extensions: ['iso', 'chd', 'cso', 'gz', 'cue'], exeHint: 'pcsx2-qt.exe' },
  { preset: 'duckstation', name: 'DuckStation', args: '-batch -fullscreen -- "{rom}"', platforms: ['ps1'], extensions: ['cue', 'chd', 'iso', 'pbp', 'm3u'], exeHint: 'duckstation-qt-x64-ReleaseLTCG.exe' },
  { preset: 'ppsspp', name: 'PPSSPP', args: '--fullscreen "{rom}"', platforms: ['psp'], extensions: ['iso', 'cso', 'pbp', 'chd'], exeHint: 'PPSSPPWindows64.exe' },
  { preset: 'rpcs3', name: 'RPCS3', args: '--no-gui "{rom}"', platforms: ['ps3'], extensions: ['bin', 'iso'], exeHint: 'rpcs3.exe' },
  { preset: 'retroarch', name: 'RetroArch', args: '-f -L "C:\\RetroArch\\cores\\NOME_CORE.dll" "{rom}"', platforms: ['snes', 'nes', 'gba', 'n64', 'megadrive'], extensions: ['sfc', 'smc', 'nes', 'gba', 'z64', 'n64', 'v64', 'md', 'gen', 'zip'], exeHint: 'retroarch.exe' },
  { preset: 'custom', name: 'Emulatore personalizzato', args: '"{rom}"', platforms: ['other'], extensions: ['iso'], exeHint: '' }
];

module.exports = { PLATFORMS, TAGS, EMULATOR_PRESETS };
