import * as Crypto from 'expo-crypto';
import {
  RoleCounts,
  RoleId,
  ROLE_SHORT_MAP,
  encodeCountsCompact
} from './roles';

const APP_PEPPER = 0x5b3a91e7;
const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function utf8Encode(str: string): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < str.length; i++) {
    let code = str.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
      const low = str.charCodeAt(++i);
      code = ((code - 0xd800) << 10) + (low - 0xdc00) + 0x10000;
    }
    if (code < 0x80) {
      out.push(code);
    } else if (code < 0x800) {
      out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code < 0x10000) {
      out.push(
        0xe0 | (code >> 12),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f)
      );
    } else {
      out.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f)
      );
    }
  }
  return new Uint8Array(out);
}

function toBase64Url(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const has1 = i + 1 < bytes.length;
    const has2 = i + 2 < bytes.length;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;

    out += B64_CHARS[b0 >> 2];
    out += B64_CHARS[((b0 & 3) << 4) | (b1 >> 4)];
    if (has1) out += B64_CHARS[((b1 & 15) << 2) | (b2 >> 6)];
    if (has2) out += B64_CHARS[b2 & 63];
  }
  return out;
}

function nextKeystreamByte(state: { v: number }): number {
  let x = state.v | 0;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  state.v = x >>> 0;
  return state.v & 0xff;
}

function checksumByte(bytes: Uint8Array): number {
  let acc = 0x9d;
  for (let i = 0; i < bytes.length; i++) {
    acc = ((acc * 31) ^ bytes[i]) & 0xff;
  }
  return acc;
}

export interface PeekTokenPayload {
  roleId: RoleId;
  playerName: string;
  gameCode: string;
  counts: RoleCounts;
  showGuide: boolean;
}

/**
 * Generates an encrypted token byte-for-byte compatible with web-peek/js/crypto.js.
 */
export function encodePeekToken({
  roleId,
  playerName,
  gameCode,
  counts,
  showGuide
}: PeekTokenPayload): string {
  const roleShort = ROLE_SHORT_MAP[roleId];
  const compactPayload = JSON.stringify([
    1,
    roleShort,
    String(playerName || '').slice(0, 24),
    String(gameCode || 'BANG').slice(0, 8),
    encodeCountsCompact(counts),
    showGuide ? 1 : 0
  ]);

  const plainBytes = utf8Encode(compactPayload);
  const salt = Crypto.getRandomBytes(2);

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

export function normalizeWebPeekBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/#.*$/, '');
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function buildPeekUrl(baseUrl: string, payload: PeekTokenPayload): string {
  const token = encodePeekToken(payload);
  const cleanBase = normalizeWebPeekBaseUrl(baseUrl) || 'https://example.com/bang-peek/';
  return `${cleanBase}#p=${token}`;
}
