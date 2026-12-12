import AsyncStorage from '@react-native-async-storage/async-storage';
import { RoleCounts, RoleId, getRecommendedPreset } from '../core/roles';

export type DistributeMode = 'qr' | 'pass';
export type GameStage = 'distributing' | 'sheriff' | 'ingame' | 'recap';

export interface GameOptions {
  showGuide: boolean;
  enablePin: boolean;
  autoRevealSheriff: boolean;
}

export interface SetupState {
  mode: DistributeMode;
  playerCount: number;
  counts: RoleCounts;
  names: string[];
  options: GameOptions;
  webPeekBaseUrl: string;
  realtimeServerUrl: string;
  realtimeHostName: string;
  realtimeHostPlaying: boolean;
}

export interface PlayerRecord {
  id: number;
  name: string;
  roleId: RoleId;
  pin: string | null;
  seen: boolean;
  peekUrl: string;
}

export interface ActiveGame {
  code: string;
  mode: DistributeMode;
  createdAt: number;
  counts: RoleCounts;
  options: GameOptions;
  webPeekBaseUrl: string;
  players: PlayerRecord[];
  currentIndex: number;
  stage: GameStage;
}

const SETUP_KEY = 'bang_native_setup_v1';
const GAME_KEY = 'bang_native_game_v1';
export const DEFAULT_REALTIME_SERVER_URL = 'https://bang-assistant-realtime.onrender.com';
export const DEFAULT_WEB_PEEK_BASE_URL = 'https://haun7967-dot.github.io/bang-assistant/';

export function createDefaultSetup(): SetupState {
  const count = 9;
  const preset = getRecommendedPreset(count);
  return {
    mode: 'qr',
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
    },
    webPeekBaseUrl: DEFAULT_WEB_PEEK_BASE_URL,
    realtimeServerUrl: DEFAULT_REALTIME_SERVER_URL,
    realtimeHostName: '방장',
    realtimeHostPlaying: true
  };
}

export async function loadSetup(): Promise<SetupState> {
  try {
    const raw = await AsyncStorage.getItem(SETUP_KEY);
    if (!raw) return createDefaultSetup();
    const parsed = JSON.parse(raw);
    const fallback = createDefaultSetup();
    const count = Math.max(4, Math.min(16, Number(parsed.playerCount) || fallback.playerCount));
    const names: string[] = Array.isArray(parsed.names) ? parsed.names.slice(0, count) : [];
    while (names.length < count) names.push(`${names.length + 1}번`);
    const preset = getRecommendedPreset(count);

    const savedWebPeek = typeof parsed.webPeekBaseUrl === 'string' ? parsed.webPeekBaseUrl.trim() : '';
    const savedRealtime = typeof parsed.realtimeServerUrl === 'string' ? parsed.realtimeServerUrl.trim() : '';
    const isOldLocalRealtime = /^http:\/\/192\.168\.0\.244(?::\d+)?\/?$/i.test(savedRealtime);

    return {
      mode: parsed.mode === 'pass' ? 'pass' : 'qr',
      playerCount: count,
      counts: parsed.counts || {
        sheriff: preset.sheriff,
        deputy: preset.deputy,
        outlaw: preset.outlaw,
        renegade: preset.renegade
      },
      names,
      options: {
        showGuide: parsed.options?.showGuide ?? true,
        enablePin: parsed.options?.enablePin ?? true,
        autoRevealSheriff: parsed.options?.autoRevealSheriff ?? true
      },
      webPeekBaseUrl: savedWebPeek || DEFAULT_WEB_PEEK_BASE_URL,
      realtimeServerUrl:
        savedRealtime && !isOldLocalRealtime ? savedRealtime : DEFAULT_REALTIME_SERVER_URL,
      realtimeHostName:
        typeof parsed.realtimeHostName === 'string' && parsed.realtimeHostName.trim()
          ? parsed.realtimeHostName
          : '방장',
      realtimeHostPlaying: parsed.realtimeHostPlaying ?? true
    };
  } catch {
    return createDefaultSetup();
  }
}

export async function saveSetup(setup: SetupState): Promise<void> {
  try {
    await AsyncStorage.setItem(SETUP_KEY, JSON.stringify(setup));
  } catch {
    // Ignore storage errors
  }
}

export async function loadActiveGame(): Promise<ActiveGame | null> {
  try {
    const raw = await AsyncStorage.getItem(GAME_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.players) || parsed.players.length < 4) return null;
    return parsed as ActiveGame;
  } catch {
    return null;
  }
}

export async function saveActiveGame(game: ActiveGame | null): Promise<void> {
  try {
    if (!game) {
      await AsyncStorage.removeItem(GAME_KEY);
    } else {
      await AsyncStorage.setItem(GAME_KEY, JSON.stringify(game));
    }
  } catch {
    // Ignore storage errors
  }
}
