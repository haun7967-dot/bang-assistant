const ROLE_ORDER = ['sheriff', 'deputy', 'outlaw', 'renegade'];
const ROLES = {
  sheriff: {
    name: '보안관',
    enName: 'SHERIFF',
    color: '#e3ad3f',
    badge: '⭐ 정체 공개 · 생명력 +1',
    goal: '모든 무법자와 배신자를 제거하면 승리합니다.',
    tip: '게임 시작 시 정체를 공개하고 생명력(총알) +1을 받습니다. 부관을 실수로 제거하면 손패와 장착 카드를 모두 잃으니 신중하세요!',
    svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><polygon points="32,6 38.5,22.5 56,22.5 42,33 47.5,50 32,39.5 16.5,50 22,33 8,22.5 25.5,22.5" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><circle cx="32" cy="30" r="6" fill="currentColor"/></svg>`
  },
  deputy: {
    name: '부관',
    enName: 'DEPUTY',
    color: '#58a2e5',
    badge: '🛡️ 비밀 역할 · 보안관 수호',
    goal: '보안관을 보호하고 모든 무법자와 배신자를 제거하면 승리합니다.',
    tip: '정체는 숨기되 보안관에게 아군이라는 신뢰를 주는 것이 중요합니다. 자신이 죽더라도 보안관이 최종 승리하면 함께 승리합니다.',
    svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M32 8L52 16V31C52 44 43.2 53.2 32 57C20.8 53.2 12 44 12 31V16L32 8Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><polygon points="32,20 35,27 42.5,27 36.5,31.5 38.8,39 32,34.5 25.2,39 27.5,31.5 21.5,27 29,27" fill="currentColor"/></svg>`
  },
  outlaw: {
    name: '무법자',
    enName: 'OUTLAW',
    color: '#e35d55',
    badge: '🔥 비밀 역할 · 보안관 제거',
    goal: '보안관을 제거하면 즉시 승리합니다.',
    tip: '보안관에게 화력을 집중하세요! 무법자 동료를 제거해도 현상금(카드 3장)을 얻을 수 있으니 킬 타이밍을 노려보세요.',
    svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="32" cy="32" r="20" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="3"/><circle cx="32" cy="32" r="8" stroke="currentColor" stroke-width="3"/><path d="M32 6V16M32 48V58M6 32H16M48 32H58" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`
  },
  renegade: {
    name: '배신자',
    enName: 'RENEGADE',
    color: '#b577ed',
    badge: '🃏 비밀 역할 · 최후의 1인',
    goal: '최후의 1인으로 살아남으면 단독 승리합니다.',
    tip: '초반에는 부관인 척 보안관을 도우며 양 진영 균형을 맞추세요. 보안관이 일찍 죽으면 무법자가 승리합니다.',
    svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 22C18 14 27 14 32 22C37 14 46 14 52 22C54 34 45 48 32 54C19 48 10 34 12 22Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><circle cx="24" cy="31" r="3.5" fill="currentColor"/><circle cx="40" cy="31" r="3.5" fill="currentColor"/><path d="M24 41C27 44 37 44 40 41" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`
  }
};

const appEl = document.getElementById('app');
const SESSION_KEY = 'bang_guest_session_v1';
const NAME_KEY = 'bang_guest_name_v1';

let ws = null;
let connected = false;
let roomState = null;
let lastStage = null;
let errorMsg = '';
let joining = false;
let reconnectTimer = null;
let pingTimer = null;
let holdCleanup = null;

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  root.innerHTML = `<div class="toast">${escapeHtml(msg)}</div>`;
  setTimeout(() => { root.innerHTML = ''; }, 2400);
}

function getRoomCodeFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const q = params.get('room');
  if (q) return q.trim().toUpperCase();
  const m = window.location.pathname.match(/\/room\/([A-Za-z0-9]+)/i);
  if (m) return m[1].toUpperCase();
  return '';
}

function loadSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
  } catch {
    return null;
  }
}

function saveSession(session) {
  try {
    if (!session) localStorage.removeItem(SESSION_KEY);
    else localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {}
}

function getWsUrl() {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

function connectAndJoin({ roomCode, name, playerToken = null }) {
  clearTimeout(reconnectTimer);
  clearInterval(pingTimer);
  if (ws) {
    try { ws.close(); } catch {}
    ws = null;
  }

  errorMsg = '';
  joining = true;
  render();

  const socket = new WebSocket(getWsUrl());
  ws = socket;

  socket.onopen = () => {
    connected = true;
    socket.send(JSON.stringify({
      type: 'guest_join',
      roomCode: roomCode.trim().toUpperCase(),
      name: name.trim(),
      playerToken
    }));
    pingTimer = setInterval(() => {
      if (socket.readyState === 1) socket.send(JSON.stringify({ type: 'ping' }));
    }, 20000);
  };

  socket.onmessage = (event) => {
    let msg;
    try { msg = JSON.parse(event.data); } catch { return; }

    if (msg.type === 'joined') {
      joining = false;
      localStorage.setItem(NAME_KEY, msg.name);
      saveSession({
        roomCode: msg.roomCode,
        playerId: msg.playerId,
        playerToken: msg.playerToken,
        name: msg.name
      });
      return;
    }

    if (msg.type === 'state') {
      joining = false;
      if (lastStage === 'lobby' && msg.stage === 'dealt') {
        try { navigator.vibrate?.([40, 60, 40]); } catch {}
        showToast('역할이 도착했습니다! 꾹 눌러 확인하세요.');
      } else if (lastStage === 'dealt' && msg.stage === 'sheriff') {
        try { navigator.vibrate?.(50); } catch {}
      }
      lastStage = msg.stage;
      roomState = msg;
      render();
      return;
    }

    if (msg.type === 'kicked') {
      saveSession(null);
      roomState = null;
      lastStage = null;
      joining = false;
      errorMsg = msg.message || '방에서 제외되었습니다.';
      try { socket.close(); } catch {}
      render();
      return;
    }

    if (msg.type === 'error') {
      joining = false;
      errorMsg = msg.message || '입장에 실패했습니다.';
      if (msg.code === 'ROOM_NOT_FOUND') {
        saveSession(null);
        roomState = null;
      }
      render();
    }
  };

  socket.onclose = () => {
    connected = false;
    clearInterval(pingTimer);
    if (roomState) {
      render();
      const saved = loadSession();
      if (saved) {
        reconnectTimer = setTimeout(() => {
          connectAndJoin(saved);
        }, 2500);
      }
    } else if (joining) {
      joining = false;
      errorMsg = '서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.';
      render();
    }
  };

  socket.onerror = () => {
    // Handled by onclose
  };
}

function sendAck() {
  if (ws && ws.readyState === 1) {
    ws.send(JSON.stringify({ type: 'player_ack' }));
  }
}

function renderHiddenCard(name) {
  return `
    <div class="lock-ring">🔒</div>
    <strong style="font-size:1.08rem; margin-bottom:6px;">${escapeHtml(name)}님의 비밀 역할</strong>
    <p class="helper" style="max-width:260px;">
      주변 사람이 보지 않을 때 아래 버튼을 <strong>꾹 누르고</strong> 확인하세요.<br/>
      손을 떼면 즉시 가려집니다.
    </p>
  `;
}

function renderRevealedCard(role, showGuide) {
  return `
    <div class="role-emblem">${role.svg}</div>
    <div class="role-en">${role.enName}</div>
    <h2 class="role-name">${role.name}</h2>
    <div class="role-badge">${role.badge}</div>
    <p class="role-goal">${role.goal}</p>
    ${showGuide ? `<div class="role-tip">💡 ${role.tip}</div>` : ''}
  `;
}

function bindHold({ btn, stage, name, role, showGuide }) {
  let timer = null;
  let revealed = false;

  const hide = () => {
    clearTimeout(timer);
    timer = null;
    btn.classList.remove('holding');
    if (revealed) {
      revealed = false;
      stage.classList.remove('revealed');
      stage.style.removeProperty('--role-color');
      stage.innerHTML = renderHiddenCard(name);
    }
  };

  const reveal = () => {
    revealed = true;
    stage.style.setProperty('--role-color', role.color);
    stage.classList.add('revealed');
    stage.innerHTML = renderRevealedCard(role, showGuide);
    try { navigator.vibrate?.(18); } catch {}
    sendAck();
  };

  const start = (e) => {
    if (e.type === 'pointerdown' && e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    if (timer || revealed) return;
    btn.classList.add('holding');
    timer = setTimeout(() => {
      timer = null;
      reveal();
    }, 180);
  };

  const noCtx = (e) => e.preventDefault();
  for (const el of [btn, stage]) {
    el.addEventListener('pointerdown', start);
    el.addEventListener('pointerup', hide);
    el.addEventListener('pointercancel', hide);
    el.addEventListener('contextmenu', noCtx);
  }
  window.addEventListener('blur', hide);

  return () => {
    clearTimeout(timer);
    window.removeEventListener('blur', hide);
  };
}

function render() {
  if (holdCleanup) {
    holdCleanup();
    holdCleanup = null;
  }

  // 1. Not in a room yet -> Join form
  if (!roomState) {
    const urlCode = getRoomCodeFromUrl();
    const savedName = localStorage.getItem(NAME_KEY) || '';

    appEl.innerHTML = `
      <div class="hero">
        <div class="hero-kicker">BANG! REALTIME ROOM</div>
        <h1 class="hero-title">🤠 실시간 역할 받기</h1>
        <p class="hero-sub">앱 설치 없이 닉네임만 입력하면 내 폰으로 비밀 역할이 바로 도착합니다.</p>
      </div>

      <div class="card">
        ${errorMsg ? `<div class="error-box">${escapeHtml(errorMsg)}</div>` : ''}
        <form id="join-form">
          <label class="label" for="room-code">방 코드</label>
          <input id="room-code" class="input code-input" maxlength="6" placeholder="예: A7K2" value="${escapeHtml(urlCode)}" required />

          <label class="label" for="player-name">내 닉네임</label>
          <input id="player-name" class="input" maxlength="16" placeholder="예: 민수" value="${escapeHtml(savedName)}" autocomplete="off" required />

          <button class="btn btn-primary" type="submit" ${joining ? 'disabled' : ''}>
            ${joining ? '입장 중...' : '🤠 방 입장하기'}
          </button>
        </form>
      </div>

      <p class="footer">내 역할은 내 브라우저로만 개별 전송되며 다른 사람은 절대 볼 수 없습니다.</p>
    `;

    document.getElementById('join-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const code = document.getElementById('room-code').value.trim().toUpperCase();
      const name = document.getElementById('player-name').value.trim();
      if (!code || !name) return;
      connectAndJoin({ roomCode: code, name });
    });
    return;
  }

  const { roomCode, stage, players, counts, options, you } = roomState;
  const headerHtml = `
    <header class="topbar">
      <div class="brand">🤠 Bang! 방 #${escapeHtml(roomCode)}</div>
      <span class="status-pill ${connected ? 'live' : 'warn'}">${connected ? '● 실시간 연결됨' : '재연결 중...'}</span>
    </header>
  `;

  // 2. Lobby waiting screen
  if (stage === 'lobby') {
    appEl.innerHTML = `
      ${headerHtml}
      <div class="card">
        <div style="font-size:0.86rem; font-weight:800; color:var(--gold-bright);">
          <span class="pulse-dot"></span>입장 완료! 대기 중 (${players.length}명)
        </div>
        <p class="helper">
          방장이 인원을 확인하고 <strong>[역할 분배]</strong>를 누르면 이 화면에 바로 내 역할 카드가 도착합니다. 화면을 켜두고 잠시 기다려주세요!
        </p>

        <div class="player-chips">
          ${players.map((p) => `
            <span class="player-chip ${you && p.id === you.id ? 'me' : ''} ${p.connected ? '' : 'offline'}">
              ${p.isHost ? '👑 ' : ''}${escapeHtml(p.name)}${you && p.id === you.id ? ' (나)' : ''}
            </span>
          `).join('')}
        </div>
      </div>

      <div style="margin-top:14px;">
        <button class="btn btn-secondary" id="btn-leave" type="button">다른 방 / 이름 변경</button>
      </div>
    `;

    document.getElementById('btn-leave')?.addEventListener('click', () => {
      saveSession(null);
      roomState = null;
      lastStage = null;
      try { ws?.close(); } catch {}
      render();
    });
    return;
  }

  // 3. Dealt or Sheriff Revealed -> Hold-to-Reveal my secret card!
  if ((stage === 'dealt' || stage === 'sheriff') && you && you.roleId) {
    const role = ROLES[you.roleId];
    const sheriffs = players.filter((p) => p.roleId === 'sheriff');
    const sheriffNames = sheriffs.map((p) => p.name).join(', ');
    const ackCount = players.filter((p) => p.acknowledged).length;

    appEl.innerHTML = `
      ${headerHtml}

      ${stage === 'sheriff' && sheriffNames ? `
        <div class="sheriff-banner">
          <small>⭐ 이번 판 보안관 공개 (생명력 +1)</small>
          <strong>${escapeHtml(sheriffNames)}</strong>
        </div>
      ` : ''}

      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <span style="font-size:0.84rem; font-weight:800; color:var(--gold-bright);">내 비밀 역할 카드</span>
          <span class="status-pill ${you.acknowledged ? 'live' : ''}">
            ${you.acknowledged ? '✓ 확인 완료' : `확인 현황 ${ackCount}/${players.length}`}
          </span>
        </div>

        <div id="guest-stage" class="role-stage">
          ${renderHiddenCard(you.name)}
        </div>

        <button id="guest-hold-btn" class="hold-btn" type="button">
          <div class="fill"></div>
          <span>👆 꾹 눌러서 내 역할 확인</span>
        </button>

        <div class="summary-bar">
          ${ROLE_ORDER.map((id) => `
            <div class="summary-pill">
              <span>${ROLES[id].name}</span>
              <strong style="color:${ROLES[id].color};">${counts[id]}</strong>
            </div>
          `).join('')}
        </div>
      </div>

      <p class="footer">이 탭을 유지하면 게임 중 언제든 내 역할을 다시 확인할 수 있습니다.</p>
    `;

    holdCleanup = bindHold({
      btn: document.getElementById('guest-hold-btn'),
      stage: document.getElementById('guest-stage'),
      name: you.name,
      role,
      showGuide: options.showGuide
    });
    return;
  }

  // 4. End-Game Recap (all roles revealed!)
  if (stage === 'recap') {
    const groups = [
      {
        title: '⭐ 법 집행 진영 (보안관 & 부관)',
        color: '#e3ad3f',
        list: players.filter((p) => p.roleId === 'sheriff' || p.roleId === 'deputy')
      },
      {
        title: '🔥 무법자 진영',
        color: '#e35d55',
        list: players.filter((p) => p.roleId === 'outlaw')
      },
      {
        title: '🃏 배신자 (단독 승리)',
        color: '#b577ed',
        list: players.filter((p) => p.roleId === 'renegade')
      }
    ].filter((g) => g.list.length > 0);

    appEl.innerHTML = `
      ${headerHtml}
      <div class="card">
        <div style="font-size:0.95rem; font-weight:900; color:var(--gold-bright); margin-bottom:4px;">
          🏆 게임 종료 · 전체 역할 공개
        </div>
        <p class="helper" style="margin-top:0;">방장이 다음 판을 시작하면 자동으로 대기실로 돌아갑니다.</p>

        ${groups.map((g) => `
          <div class="team-group">
            <div class="team-head" style="color:${g.color};">
              <span>${g.title}</span>
              <span>${g.list.length}명</span>
            </div>
            ${g.list.map((p) => {
              const r = ROLES[p.roleId];
              return `
                <div class="recap-row" style="--role-color:${r.color};">
                  <strong>${escapeHtml(p.name)}${you && p.id === you.id ? ' (나)' : ''}</strong>
                  <span class="recap-tag">${r.name}</span>
                </div>
              `;
            }).join('')}
          </div>
        `).join('')}
      </div>
    `;
    return;
  }
}

// Auto-reconnect on reload if URL matches saved room
const urlCode = getRoomCodeFromUrl();
const saved = loadSession();
if (saved && (!urlCode || saved.roomCode === urlCode)) {
  connectAndJoin(saved);
} else {
  render();
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && roomState && (!ws || ws.readyState !== 1)) {
    const s = loadSession();
    if (s) connectAndJoin(s);
  }
});
