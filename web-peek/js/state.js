import { getRecommendedPreset } from './roles.js';

const GAME_STORAGE_KEY = 'bang_assistant_active_game_v1';
const SETUP_STORAGE_KEY = 'bang_assistant_setup_v1';

export function createDefaultSetup() {
  const count = 9;
  const preset = getRecommendedPreset(count);
  return {
    mode: 'qr', // 'qr' | 'pass'
    playerCount: count,
    counts: {
      sheriff: preset.sheriff,
      deputy: preset.deputy,
      outlaw: preset.outlaw,
      renegade: preset.renegade
    },
    names: Array.from({ length: count }, (_, i) => `${i + 1}번`),
    options: {
      showGuide: true,
      enablePin: true,
      autoRevealSheriff: true
    }
  };
}

export function loadSavedSetup() {
  try {
    const raw = localStorage.getItem(SETUP_STORAGE_KEY);
    if (!raw) return createDefaultSetup();
    const parsed = JSON.parse(raw);
    const fallback = createDefaultSetup();
    const count = Math.max(4, Math.min(16, Number(parsed.playerCount) || fallback.playerCount));
    const names = Array.isArray(parsed.names) ? parsed.names.slice(0, count) : [];
    while (names.length < count) names.push(`${names.length + 1}번`);
    return {
      mode: parsed.mode === 'pass' ? 'pass' : 'qr',
      playerCount: count,
      counts: parsed.counts || getRecommendedPreset(count),
      names,
      options: {
        showGuide: parsed.options?.showGuide ?? true,
        enablePin: parsed.options?.enablePin ?? true,
        autoRevealSheriff: parsed.options?.autoRevealSheriff ?? true
      }
    };
  } catch {
    return createDefaultSetup();
  }
}

export function saveSetup(setup) {
  try {
    localStorage.setItem(SETUP_STORAGE_KEY, JSON.stringify(setup));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadActiveGame() {
  try {
    const raw = localStorage.getItem(GAME_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.players) || parsed.players.length < 4) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveActiveGame(game) {
  try {
    if (!game) {
      localStorage.removeItem(GAME_STORAGE_KEY);
    } else {
      localStorage.setItem(GAME_STORAGE_KEY, JSON.stringify(game));
    }
  } catch {
    // Ignore storage quota errors
  }
}
