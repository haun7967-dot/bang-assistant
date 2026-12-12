import {
  ROLE_SHORT_MAP,
  SHORT_ROLE_MAP,
  encodeCountsCompact,
  decodeCountsCompact
} from './roles.js';

const APP_PEPPER = 0x5b3a91e7;

function nextKeystreamByte(state) {
  // xorshift32 PRNG keyed by per-token salt + app pepper
  let x = state.v | 0;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  state.v = x >>> 0;
  return state.v & 0xff;
}

function checksumByte(bytes) {
  let acc = 0x9d;
  for (let i = 0; i < bytes.length; i++) {
    acc = ((acc * 31) ^ bytes[i]) & 0xff;
  }
  return acc;
}

function toBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str) {
  const normalized = str.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLen);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

/**
 * Encodes a player's secret role card into a compact, opaque URL-safe token.
 * Format (UTF-8 JSON array before encryption):
 *   [1, roleShort, playerName, gameCode, countsCompact, guideFlag]
 */
export function encodePeekToken({ roleId, playerName, gameCode, counts, showGuide }) {
  const roleShort = ROLE_SHORT_MAP[roleId];
  if (!roleShort) throw new Error('Unknown roleId');

  const compactPayload = JSON.stringify([
    1,
    roleShort,
    String(playerName || '').slice(0, 24),
    String(gameCode || 'BANG').slice(0, 8),
    encodeCountsCompact(counts),
    showGuide ? 1 : 0
  ]);

  const plainBytes = new TextEncoder().encode(compactPayload);
  const salt = new Uint8Array(2);
  crypto.getRandomValues(salt);

  const seed = (((salt[0] << 8) | salt[1]) * 2654435761) ^ APP_PEPPER;
  const ks = { v: (seed >>> 0) || 0x12345678 };

  const out = new Uint8Array(2 + plainBytes.length + 1);
  out[0] = salt[0];
  out[1] = salt[1];

  for (let i = 0; i < plainBytes.length; i++) {
    out[2 + i] = plainBytes[i] ^ nextKeystreamByte(ks);
  }
  out[out.length - 1] = checksumByte(plainBytes) ^ nextKeystreamByte(ks);

  return toBase64Url(out);
}

export function decodePeekToken(token) {
  try {
    if (!token || typeof token !== 'string' || token.length < 8) return null;
    const raw = fromBase64Url(token.trim());
    if (raw.length < 5) return null;

    const salt0 = raw[0];
    const salt1 = raw[1];
    const seed = (((salt0 << 8) | salt1) * 2654435761) ^ APP_PEPPER;
    const ks = { v: (seed >>> 0) || 0x12345678 };

    const plainLen = raw.length - 3;
    const plainBytes = new Uint8Array(plainLen);
    for (let i = 0; i < plainLen; i++) {
      plainBytes[i] = raw[2 + i] ^ nextKeystreamByte(ks);
    }
    const check = raw[raw.length - 1] ^ nextKeystreamByte(ks);
    if (check !== checksumByte(plainBytes)) {
      return null;
    }

    const decoded = JSON.parse(new TextDecoder().decode(plainBytes));
    if (!Array.isArray(decoded) || decoded[0] !== 1) return null;

    const roleId = SHORT_ROLE_MAP[decoded[1]];
    if (!roleId) return null;

    const counts = decodeCountsCompact(decoded[4]);
    return {
      roleId,
      playerName: String(decoded[2] || '플레이어'),
      gameCode: String(decoded[3] || ''),
      counts,
      showGuide: Boolean(decoded[5])
    };
  } catch {
    return null;
  }
}

export function buildPeekUrl(payload) {
  const token = encodePeekToken(payload);
  const base =
    window.location.protocol === 'file:'
      ? window.location.href.split('#')[0]
      : `${window.location.origin}${window.location.pathname}`;
  return `${base}#p=${token}`;
}

export function extractPeekTokenFromHash(hash = window.location.hash) {
  if (!hash) return null;
  const match = hash.match(/^#p=([A-Za-z0-9_-]+)$/);
  return match ? match[1] : null;
}

export function isLocalOrFileEnvironment() {
  const { protocol, hostname } = window.location;
  if (protocol === 'file:') return true;
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1') return true;
  return false;
}
