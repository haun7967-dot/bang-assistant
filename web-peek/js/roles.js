export const ROLE_ORDER = ['sheriff', 'deputy', 'outlaw', 'renegade'];

export const ROLE_SHORT_MAP = {
  sheriff: 'S',
  deputy: 'D',
  outlaw: 'O',
  renegade: 'R'
};

export const SHORT_ROLE_MAP = {
  S: 'sheriff',
  D: 'deputy',
  O: 'outlaw',
  R: 'renegade'
};

export const ROLES = {
  sheriff: {
    id: 'sheriff',
    name: '보안관',
    enName: 'SHERIFF',
    team: '법 집행 진영',
    teamKey: 'law',
    color: '#d8a53d',
    goal: '모든 무법자와 배신자를 제거하면 승리합니다.',
    tip: '게임 시작 시 정체를 공개하고 생명력(총알) +1을 받습니다. 부관을 실수로 제거하면 손패와 장착 카드를 모두 잃으니 신중하세요!',
    badge: '⭐ 정체 공개 · 생명력 +1',
    svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <polygon points="32,6 38.5,22.5 56,22.5 42,33 47.5,50 32,39.5 16.5,50 22,33 8,22.5 25.5,22.5" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="32" cy="30" r="6" fill="currentColor"/>
    </svg>`
  },
  deputy: {
    id: 'deputy',
    name: '부관',
    enName: 'DEPUTY',
    team: '법 집행 진영',
    teamKey: 'law',
    color: '#4e96d8',
    goal: '보안관을 보호하고 모든 무법자와 배신자를 제거하면 승리합니다.',
    tip: '정체는 숨기되, 보안관에게 아군이라는 신뢰를 주는 것이 중요합니다. 자신이 죽더라도 보안관이 최종 승리하면 함께 승리합니다.',
    badge: '🛡️ 비밀 역할 · 보안관 수호',
    svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M32 8L52 16V31C52 44 43.2 53.2 32 57C20.8 53.2 12 44 12 31V16L32 8Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>
      <polygon points="32,20 35,27 42.5,27 36.5,31.5 38.8,39 32,34.5 25.2,39 27.5,31.5 21.5,27 29,27" fill="currentColor"/>
    </svg>`
  },
  outlaw: {
    id: 'outlaw',
    name: '무법자',
    enName: 'OUTLAW',
    team: '무법자 진영',
    teamKey: 'outlaw',
    color: '#d9534f',
    goal: '보안관을 제거하면 즉시 승리합니다.',
    tip: '보안관에게 화력을 집중하세요! 무법자 동료를 제거해도 현상금(카드 3장)을 얻을 수 있으니, 위장 플레이나 킬 타이밍을 노려보세요.',
    badge: '🔥 비밀 역할 · 보안관 제거',
    svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="32" cy="32" r="20" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="3"/>
      <circle cx="32" cy="32" r="8" stroke="currentColor" stroke-width="3"/>
      <path d="M32 6V16M32 48V58M6 32H16M48 32H58" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
    </svg>`
  },
  renegade: {
    id: 'renegade',
    name: '배신자',
    enName: 'RENEGADE',
    team: '단독 승리',
    teamKey: 'renegade',
    color: '#a86be0',
    goal: '최후의 1인으로 살아남으면 단독 승리합니다.',
    tip: '초반에는 부관인 척 보안관을 도우며 양 진영의 균형을 맞추세요. 보안관이 일찍 죽으면 무법자가 승리하니 보안관을 마지막까지 지켜야 합니다.',
    badge: '🃏 비밀 역할 · 최후의 1인',
    svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M12 22C18 14 27 14 32 22C37 14 46 14 52 22C54 34 45 48 32 54C19 48 10 34 12 22Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="24" cy="31" r="3.5" fill="currentColor"/>
      <circle cx="40" cy="31" r="3.5" fill="currentColor"/>
      <path d="M24 41C27 44 37 44 40 41" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
    </svg>`
  }
};

export function getRecommendedPreset(playerCount) {
  const n = Math.max(4, Math.min(16, Number(playerCount) || 8));
  const table = {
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
  return { ...table[n] };
}

export function randomInt(maxExclusive) {
  if (maxExclusive <= 1) return 0;
  const maxUint32 = 0xffffffff;
  const limit = maxUint32 - (maxUint32 % maxExclusive);
  const buf = new Uint32Array(1);
  let val;
  do {
    crypto.getRandomValues(buf);
    val = buf[0];
  } while (val >= limit);
  return val % maxExclusive;
}

export function shuffleCrypto(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function generateGameCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += alphabet[randomInt(alphabet.length)];
  }
  return code;
}

export function formatCountsSummary(counts) {
  return `보안관 ${counts.sheriff} · 부관 ${counts.deputy} · 무법자 ${counts.outlaw} · 배신자 ${counts.renegade}`;
}

export function encodeCountsCompact(counts) {
  return `${counts.sheriff}-${counts.deputy}-${counts.outlaw}-${counts.renegade}`;
}

export function decodeCountsCompact(str) {
  const parts = String(str || '').split('-').map((x) => Number(x));
  if (parts.length !== 4 || parts.some((x) => Number.isNaN(x) || x < 0)) {
    return null;
  }
  return {
    sheriff: parts[0],
    deputy: parts[1],
    outlaw: parts[2],
    renegade: parts[3]
  };
}
