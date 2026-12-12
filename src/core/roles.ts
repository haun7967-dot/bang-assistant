import * as Crypto from 'expo-crypto';

export type RoleId = 'sheriff' | 'deputy' | 'outlaw' | 'renegade';
export type RoleShort = 'S' | 'D' | 'O' | 'R';

export interface RoleCounts {
  sheriff: number;
  deputy: number;
  outlaw: number;
  renegade: number;
}

export interface RolePreset extends RoleCounts {
  official: boolean;
  label: string;
}

export interface RoleMeta {
  id: RoleId;
  name: string;
  enName: string;
  team: string;
  teamKey: 'law' | 'outlaw' | 'renegade';
  color: string;
  goal: string;
  tip: string;
  badge: string;
}

export const ROLE_ORDER: RoleId[] = ['sheriff', 'deputy', 'outlaw', 'renegade'];

export const ROLE_SHORT_MAP: Record<RoleId, RoleShort> = {
  sheriff: 'S',
  deputy: 'D',
  outlaw: 'O',
  renegade: 'R'
};

export const SHORT_ROLE_MAP: Record<RoleShort, RoleId> = {
  S: 'sheriff',
  D: 'deputy',
  O: 'outlaw',
  R: 'renegade'
};

export const ROLES: Record<RoleId, RoleMeta> = {
  sheriff: {
    id: 'sheriff',
    name: '보안관',
    enName: 'SHERIFF',
    team: '법 집행 진영',
    teamKey: 'law',
    color: '#e3ad3f',
    goal: '모든 무법자와 배신자를 제거하면 승리합니다.',
    tip: '게임 시작 시 정체를 공개하고 생명력(총알) +1을 받습니다. 부관을 실수로 제거하면 손패와 장착 카드를 모두 잃으니 신중하세요!',
    badge: '⭐ 정체 공개 · 생명력 +1'
  },
  deputy: {
    id: 'deputy',
    name: '부관',
    enName: 'DEPUTY',
    team: '법 집행 진영',
    teamKey: 'law',
    color: '#58a2e5',
    goal: '보안관을 보호하고 모든 무법자와 배신자를 제거하면 승리합니다.',
    tip: '정체는 숨기되, 보안관에게 아군이라는 신뢰를 주는 것이 중요합니다. 자신이 죽더라도 보안관이 최종 승리하면 함께 승리합니다.',
    badge: '🛡️ 비밀 역할 · 보안관 수호'
  },
  outlaw: {
    id: 'outlaw',
    name: '무법자',
    enName: 'OUTLAW',
    team: '무법자 진영',
    teamKey: 'outlaw',
    color: '#e35d55',
    goal: '보안관을 제거하면 즉시 승리합니다.',
    tip: '보안관에게 화력을 집중하세요! 무법자 동료를 제거해도 현상금(카드 3장)을 얻을 수 있으니, 위장 플레이나 킬 타이밍을 노려보세요.',
    badge: '🔥 비밀 역할 · 보안관 제거'
  },
  renegade: {
    id: 'renegade',
    name: '배신자',
    enName: 'RENEGADE',
    team: '단독 승리',
    teamKey: 'renegade',
    color: '#b577ed',
    goal: '최후의 1인으로 살아남으면 단독 승리합니다.',
    tip: '초반에는 부관인 척 보안관을 도우며 양 진영의 균형을 맞추세요. 보안관이 일찍 죽으면 무법자가 승리하니 보안관을 마지막까지 지켜야 합니다.',
    badge: '🃏 비밀 역할 · 최후의 1인'
  }
};

const PRESET_TABLE: Record<number, RolePreset> = {
  4: { sheriff: 1, deputy: 0, outlaw: 2, renegade: 1, official: true, label: '공식 4인 룰' },
  5: { sheriff: 1, deputy: 1, outlaw: 2, renegade: 1, official: true, label: '공식 5인 룰' },
  6: { sheriff: 1, deputy: 1, outlaw: 3, renegade: 1, official: true, label: '공식 6인 룰' },
  7: { sheriff: 1, deputy: 2, outlaw: 3, renegade: 1, official: true, label: '공식 7인 룰' },
  8: { sheriff: 1, deputy: 2, outlaw: 3, renegade: 2, official: true, label: '공식 8인 룰 (닷지시티)' },
  9: { sheriff: 1, deputy: 2, outlaw: 4, renegade: 2, official: false, label: '대인원 9인 추천 밸런스' },
  10: { sheriff: 1, deputy: 3, outlaw: 4, renegade: 2, official: false, label: '대인원 10인 추천 밸런스' },
  11: { sheriff: 1, deputy: 3, outlaw: 5, renegade: 2, official: false, label: '대인원 11인 추천 밸런스' },
  12: { sheriff: 1, deputy: 3, outlaw: 5, renegade: 3, official: false, label: '대인원 12인 추천 밸런스' },
  13: { sheriff: 1, deputy: 4, outlaw: 5, renegade: 3, official: false, label: '대인원 13인 추천 밸런스' },
  14: { sheriff: 1, deputy: 4, outlaw: 6, renegade: 3, official: false, label: '대인원 14인 추천 밸런스' },
  15: { sheriff: 1, deputy: 4, outlaw: 7, renegade: 3, official: false, label: '대인원 15인 추천 밸런스' },
  16: { sheriff: 1, deputy: 5, outlaw: 7, renegade: 3, official: false, label: '대인원 16인 추천 밸런스' }
};

export function getRecommendedPreset(playerCount: number): RolePreset {
  const n = Math.max(4, Math.min(16, Math.round(playerCount) || 8));
  return { ...PRESET_TABLE[n] };
}

export function totalRoleCount(counts: RoleCounts): number {
  return counts.sheriff + counts.deputy + counts.outlaw + counts.renegade;
}

export function randomUint32(): number {
  const bytes = Crypto.getRandomBytes(4);
  return (
    ((bytes[0] << 24) >>> 0) +
    ((bytes[1] << 16) >>> 0) +
    ((bytes[2] << 8) >>> 0) +
    (bytes[3] >>> 0)
  );
}

export function randomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  const maxUint32 = 0xffffffff;
  const limit = maxUint32 - (maxUint32 % maxExclusive);
  let val = 0;
  do {
    val = randomUint32();
  } while (val >= limit);
  return val % maxExclusive;
}

export function shuffleCrypto<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function generateGameCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += alphabet[randomInt(alphabet.length)];
  }
  return code;
}

export function formatCountsSummary(counts: RoleCounts): string {
  return `보안관 ${counts.sheriff} · 부관 ${counts.deputy} · 무법자 ${counts.outlaw} · 배신자 ${counts.renegade}`;
}

export function encodeCountsCompact(counts: RoleCounts): string {
  return `${counts.sheriff}-${counts.deputy}-${counts.outlaw}-${counts.renegade}`;
}
