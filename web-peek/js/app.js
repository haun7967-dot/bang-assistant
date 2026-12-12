import {
  ROLES,
  ROLE_ORDER,
  getRecommendedPreset,
  shuffleCrypto,
  generateGameCode,
  formatCountsSummary
} from './roles.js';
import {
  buildPeekUrl,
  decodePeekToken,
  extractPeekTokenFromHash,
  isLocalOrFileEnvironment
} from './crypto.js';
import { renderQrSvg } from './qrcode.js';
import {
  loadSavedSetup,
  saveSetup,
  loadActiveGame,
  saveActiveGame
} from './state.js';
import {
  EMOJI_PINS,
  escapeHtml,
  showToast,
  openModal,
  closeModal,
  renderHiddenStageHtml,
  bindHoldToReveal,
  copyToClipboard
} from './ui-helpers.js';

const appEl = document.getElementById('app');

let setup = loadSavedSetup();
let activeGame = loadActiveGame();
let currentScreen = 'home'; // 'recipient' | 'home' | 'setup' | 'distribute-pass' | 'distribute-qr' | 'sheriff-reveal' | 'ingame' | 'recap'
let recipientData = null;

// Transient UI state for pass-and-play & QR screens
let passStepState = {
  phase: 'curtain', // 'curtain' | 'peek'
  hasPeeked: false,
  selectedPin: null
};
let activeCleanup = null;

function setCleanup(fn) {
  if (typeof activeCleanup === 'function') {
    activeCleanup();
  }
  activeCleanup = fn || null;
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

function checkHashRecipient() {
  const token = extractPeekTokenFromHash();
  if (!token) {
    recipientData = null;
    return false;
  }
  const decoded = decodePeekToken(token);
  if (decoded) {
    recipientData = decoded;
    currentScreen = 'recipient';
    return true;
  }
  recipientData = { invalid: true };
  currentScreen = 'recipient';
  return true;
}

function totalRoleCount(counts) {
  return ROLE_ORDER.reduce((sum, key) => sum + (Number(counts[key]) || 0), 0);
}

function setPlayerCount(newCount) {
  const clamped = Math.max(4, Math.min(16, newCount));
  setup.playerCount = clamped;
  const preset = getRecommendedPreset(clamped);
  setup.counts = {
    sheriff: preset.sheriff,
    deputy: preset.deputy,
    outlaw: preset.outlaw,
    renegade: preset.renegade
  };
  const nextNames = setup.names.slice(0, clamped);
  while (nextNames.length < clamped) {
    nextNames.push(`${nextNames.length + 1}번`);
  }
  setup.names = nextNames;
  saveSetup(setup);
  render();
}

function startNewGame() {
  const sum = totalRoleCount(setup.counts);
  if (sum !== setup.playerCount) {
    showToast(`역할 총합(${sum}명)을 참가 인원(${setup.playerCount}명)에 맞춰주세요.`);
    return;
  }
  if (setup.counts.sheriff < 1) {
    showToast('보안관은 최소 1명 이상이어야 합니다.');
    return;
  }

  const deck = [];
  for (const roleId of ROLE_ORDER) {
    for (let i = 0; i < setup.counts[roleId]; i++) {
      deck.push(roleId);
    }
  }
  const shuffledRoles = shuffleCrypto(deck);
  const gameCode = generateGameCode();

  const players = setup.names.slice(0, setup.playerCount).map((rawName, idx) => {
    const cleanName = rawName.trim() || `${idx + 1}번`;
    const roleId = shuffledRoles[idx];
    const peekUrl = buildPeekUrl({
      roleId,
      playerName: cleanName,
      gameCode,
      counts: setup.counts,
      showGuide: setup.options.showGuide
    });
    return {
      id: idx,
      name: cleanName,
      roleId,
      pin: null,
      seen: false,
      peekUrl
    };
  });

  activeGame = {
    code: gameCode,
    mode: setup.mode,
    createdAt: Date.now(),
    counts: { ...setup.counts },
    options: { ...setup.options },
    players,
    currentIndex: 0,
    stage: 'distributing' // 'distributing' | 'sheriff' | 'ingame' | 'recap'
  };
  saveSetup(setup);
  saveActiveGame(activeGame);

  passStepState = { phase: 'curtain', hasPeeked: false, selectedPin: null };
  currentScreen = setup.mode === 'qr' ? 'distribute-qr' : 'distribute-pass';
  render();
}

function finishDistribution() {
  if (!activeGame) return;
  if (activeGame.options.autoRevealSheriff) {
    activeGame.stage = 'sheriff';
    currentScreen = 'sheriff-reveal';
  } else {
    activeGame.stage = 'ingame';
    currentScreen = 'ingame';
  }
  saveActiveGame(activeGame);
  render();
}

function resumeActiveGame() {
  if (!activeGame) return;
  if (activeGame.stage === 'distributing') {
    passStepState = { phase: 'curtain', hasPeeked: false, selectedPin: null };
    currentScreen = activeGame.mode === 'qr' ? 'distribute-qr' : 'distribute-pass';
  } else if (activeGame.stage === 'sheriff') {
    currentScreen = 'sheriff-reveal';
  } else if (activeGame.stage === 'recap') {
    currentScreen = 'recap';
  } else {
    currentScreen = 'ingame';
  }
  render();
}

function render() {
  setCleanup(null);
  switch (currentScreen) {
    case 'recipient':
      renderRecipientScreen();
      break;
    case 'setup':
      renderSetupScreen();
      break;
    case 'distribute-pass':
      renderPassDistributeScreen();
      break;
    case 'distribute-qr':
      renderQrDistributeScreen();
      break;
    case 'sheriff-reveal':
      renderSheriffRevealScreen();
      break;
    case 'ingame':
      renderInGameScreen();
      break;
    case 'recap':
      renderRecapScreen();
      break;
    case 'home':
    default:
      renderHomeScreen();
      break;
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
}

/* =========================
   1. RECIPIENT PEEK SCREEN (#p=...)
   ========================= */
function renderRecipientScreen() {
  if (!recipientData || recipientData.invalid) {
    appEl.innerHTML = `
      <div class="hero">
        <div class="hero-emblem">${ROLES.sheriff.svg}</div>
        <div class="hero-kicker">Bang! Assistant</div>
        <h1 class="hero-title">유효하지 않은 링크</h1>
        <p class="hero-subtitle">역할 QR 코드가 손상되었거나 잘못된 주소입니다. 방장 화면의 QR을 다시 스캔해주세요.</p>
      </div>
      <div class="card" style="text-align:center;">
        <button class="btn btn-primary btn-full" id="btn-go-home">메인 화면으로 이동</button>
      </div>
    `;
    document.getElementById('btn-go-home')?.addEventListener('click', () => {
      history.replaceState(null, '', window.location.pathname + window.location.search);
      recipientData = null;
      currentScreen = 'home';
      render();
    });
    return;
  }

  const role = ROLES[recipientData.roleId];
  const countsText = recipientData.counts ? formatCountsSummary(recipientData.counts) : '';

  appEl.innerHTML = `
    <header class="topbar">
      <div class="topbar-title">🤠 Bang! 내 역할 카드</div>
      <span class="topbar-badge">방 #${escapeHtml(recipientData.gameCode || 'BANG')}</span>
    </header>

    <div class="card">
      <div class="section-label">
        <span>개인 비밀 카드</span>
        <span class="pill pill-gold">이 탭을 유지하면 언제든 재확인 가능</span>
      </div>

      <div id="recipient-stage" class="role-stage">
        ${renderHiddenStageHtml(recipientData.playerName)}
      </div>

      <button id="recipient-hold-btn" class="hold-btn" type="button">
        <div class="hold-fill"></div>
        <span>👆 꾹 눌러서 내 역할 확인</span>
      </button>

      ${countsText ? `
        <div class="info-callout" style="margin-top: 14px;">
          <strong>이번 판 전체 구성</strong><br/>
          ${escapeHtml(countsText)}
        </div>
      ` : ''}
    </div>

    <div style="margin-top: 14px; text-align:center;">
      <button class="icon-btn" id="btn-recipient-home">새 게임 직접 만들기</button>
    </div>

    <p class="footer-note">서버 없이 내 브라우저에서만 복호화되어 안전하게 표시됩니다.</p>
  `;

  const cleanup = bindHoldToReveal({
    buttonEl: document.getElementById('recipient-hold-btn'),
    stageEl: document.getElementById('recipient-stage'),
    playerName: recipientData.playerName,
    role,
    showGuide: recipientData.showGuide
  });
  setCleanup(cleanup);

  document.getElementById('btn-recipient-home')?.addEventListener('click', () => {
    history.replaceState(null, '', window.location.pathname + window.location.search);
    recipientData = null;
    currentScreen = 'home';
    render();
  });
}

/* =========================
   2. HOME SCREEN
   ========================= */
function renderHomeScreen() {
  const resumeHtml = activeGame
    ? `
      <div class="resume-banner">
        <div class="resume-info">
          <strong>진행 중인 게임 (#${escapeHtml(activeGame.code)})</strong>
          <span>${activeGame.players.length}명 · ${activeGame.mode === 'qr' ? '개인 QR 모드' : '폰 1대 돌리기'}</span>
        </div>
        <button class="btn btn-primary btn-sm" id="btn-resume">이어하기</button>
      </div>
    `
    : '';

  appEl.innerHTML = `
    <div class="hero">
      <div class="hero-emblem">${ROLES.sheriff.svg}</div>
      <div class="hero-kicker">Wild West Role Dealer</div>
      <h1 class="hero-title">BANG! Assistant</h1>
      <p class="hero-subtitle">8명 넘는 대인원 뱅 모임에서도 빠르고 안전하게 역할을 뽑아보세요.</p>
    </div>

    ${resumeHtml}

    <div class="section-label" style="padding: 0 4px;">
      <span>역할 분배 방식 선택</span>
      <span class="pill pill-muted">4~16명 지원</span>
    </div>

    <div class="mode-list">
      <button class="mode-card featured" id="pick-mode-qr" type="button">
        <div class="mode-card-head">
          <div class="mode-title">📱 개인별 암호화 QR 스캔</div>
          <span class="pill pill-gold">대인원 추천</span>
        </div>
        <p class="mode-desc">
          방장 폰에 플레이어별 QR을 띄우면 각자 카메라로 찍어 <strong>자기 폰에서</strong> 역할을 확인합니다.
        </p>
        <div class="mode-meta">
          <span class="mode-tag">⚡ 폰 돌리기 불필요</span>
          <span class="mode-tag">🔒 훔쳐보기 원천 차단</span>
          <span class="mode-tag">👀 게임 중 언제든 재확인</span>
        </div>
      </button>

      <button class="mode-card" id="pick-mode-pass" type="button">
        <div class="mode-card-head">
          <div class="mode-title">🤝 폰 1대 돌려보기</div>
          <span class="pill pill-muted">완전 오프라인</span>
        </div>
        <p class="mode-desc">
          인터넷이 없거나 폰을 꺼내기 번거로울 때, 폰 1대를 돌리며 <strong>꾹 눌러서 확인</strong>합니다.
        </p>
        <div class="mode-meta">
          <span class="mode-tag">✋ 손 떼면 즉시 가림</span>
          <span class="mode-tag">🤠 이모지 PIN 재확인</span>
          <span class="mode-tag">📶 오프라인 작동</span>
        </div>
      </button>
    </div>

    <p class="footer-note">서버·로그인 불필요 · 모든 역할 배정은 기기 내 암호화 난수로 처리됩니다.</p>
  `;

  document.getElementById('btn-resume')?.addEventListener('click', resumeActiveGame);

  document.getElementById('pick-mode-qr')?.addEventListener('click', () => {
    setup.mode = 'qr';
    saveSetup(setup);
    currentScreen = 'setup';
    render();
  });

  document.getElementById('pick-mode-pass')?.addEventListener('click', () => {
    setup.mode = 'pass';
    saveSetup(setup);
    currentScreen = 'setup';
    render();
  });
}

/* =========================
   3. SETUP SCREEN
   ========================= */
function renderSetupScreen() {
  const preset = getRecommendedPreset(setup.playerCount);
  const sum = totalRoleCount(setup.counts);
  const diff = setup.playerCount - sum;
  const isValid = diff === 0 && setup.counts.sheriff >= 1;

  const quickCounts = [7, 8, 9, 10, 11, 12];

  const roleRowsHtml = ROLE_ORDER.map((roleId) => {
    const r = ROLES[roleId];
    const val = setup.counts[roleId];
    const minVal = roleId === 'sheriff' ? 1 : 0;
    return `
      <div class="role-balance-row">
        <div class="role-label-group">
          <span class="role-dot" style="background:${r.color};"></span>
          <div>
            <strong>${r.name}</strong>
            <small>${r.team}</small>
          </div>
        </div>
        <div class="mini-stepper">
          <button class="mini-btn" type="button" data-role-dec="${roleId}" ${val <= minVal ? 'disabled' : ''}>−</button>
          <span class="mini-val">${val}</span>
          <button class="mini-btn" type="button" data-role-inc="${roleId}" ${val >= 12 ? 'disabled' : ''}>+</button>
        </div>
      </div>
    `;
  }).join('');

  const namesHtml = setup.names.slice(0, setup.playerCount).map((name, idx) => `
    <div class="name-input-wrap">
      <span class="name-index">${idx + 1}</span>
      <input
        class="name-input"
        type="text"
        maxlength="16"
        data-player-name="${idx}"
        value="${escapeHtml(name)}"
        placeholder="${idx + 1}번"
      />
    </div>
  `).join('');

  appEl.innerHTML = `
    <header class="topbar">
      <button class="icon-btn" id="btn-setup-back" type="button">← 홈</button>
      <div class="topbar-title">게임 세팅</div>
      <span class="topbar-badge">${setup.playerCount}명</span>
    </header>

    <div class="segmented" role="tablist">
      <button class="seg-btn ${setup.mode === 'qr' ? 'active' : ''}" id="seg-qr" type="button">📱 개인별 QR 스캔</button>
      <button class="seg-btn ${setup.mode === 'pass' ? 'active' : ''}" id="seg-pass" type="button">🤝 폰 1대 돌리기</button>
    </div>

    <!-- Player Count -->
    <div class="card">
      <div class="section-label">
        <span>참가 인원</span>
        <span class="pill ${preset.official ? 'pill-muted' : 'pill-gold'}">${escapeHtml(preset.label)}</span>
      </div>

      <div class="count-hero">
        <button class="stepper-btn" id="btn-count-dec" type="button" ${setup.playerCount <= 4 ? 'disabled' : ''}>−</button>
        <div class="count-display">
          <strong>${setup.playerCount}명</strong>
          <span>4명 ~ 16명까지 지원</span>
        </div>
        <button class="stepper-btn" id="btn-count-inc" type="button" ${setup.playerCount >= 16 ? 'disabled' : ''}>+</button>
      </div>

      <div class="quick-chips">
        ${quickCounts.map((c) => `
          <button class="chip-btn ${setup.playerCount === c ? 'active' : ''}" type="button" data-quick-count="${c}">${c}인</button>
        `).join('')}
      </div>
    </div>

    <!-- Role Balance -->
    <div class="card">
      <div class="section-label">
        <span>역할 구성</span>
        <button class="icon-btn btn-sm" id="btn-reset-preset" type="button" style="min-height:30px; padding:4px 10px; font-size:0.76rem;">추천 밸런스 복원</button>
      </div>

      <div class="role-balance-list">
        ${roleRowsHtml}
      </div>

      <div class="balance-status ${isValid ? 'ok' : 'warn'}">
        <span>
          ${isValid
            ? `✓ 역할 합계 ${sum}명 (준비 완료)`
            : diff > 0
              ? `역할을 ${diff}명 더 추가해주세요 (${sum}/${setup.playerCount})`
              : `역할이 ${Math.abs(diff)}명 초과되었습니다 (${sum}/${setup.playerCount})`
          }
        </span>
        <strong>${sum} / ${setup.playerCount}</strong>
      </div>
    </div>

    <!-- Player Names -->
    <div class="card">
      <div class="section-label">
        <span>플레이어 이름</span>
        <div style="display:flex; gap:6px;">
          <button class="icon-btn btn-sm" id="btn-bulk-names" type="button" style="min-height:30px; padding:4px 10px; font-size:0.76rem;">📋 명단 붙여넣기</button>
          <button class="icon-btn btn-sm" id="btn-reset-names" type="button" style="min-height:30px; padding:4px 10px; font-size:0.76rem;">초기화</button>
        </div>
      </div>

      <div class="names-grid">
        ${namesHtml}
      </div>
      <p class="helper-text">카톡 참석자 명단을 그대로 붙여넣으면 인원수와 이름이 자동 입력됩니다.</p>
    </div>

    <!-- Options -->
    <div class="card">
      <div class="section-label"><span>진행 옵션</span></div>
      <div class="option-list">
        <label class="option-row">
          <div>
            <strong>초보자 가이드 표시</strong>
            <small>역할 카드에 승리 조건과 한 줄 전략 팁을 함께 표시합니다.</small>
          </div>
          <span class="toggle">
            <input type="checkbox" id="opt-guide" ${setup.options.showGuide ? 'checked' : ''} />
            <span class="toggle-slider"></span>
          </span>
        </label>

        <label class="option-row">
          <div>
            <strong>분배 완료 후 보안관 자동 공개</strong>
            <small>전원 확인이 끝나면 보안관 이름과 체력 +1 안내를 띄웁니다.</small>
          </div>
          <span class="toggle">
            <input type="checkbox" id="opt-sheriff" ${setup.options.autoRevealSheriff ? 'checked' : ''} />
            <span class="toggle-slider"></span>
          </span>
        </label>

        ${setup.mode === 'pass' ? `
          <label class="option-row">
            <div>
              <strong>간편 이모지 PIN 설정</strong>
              <small>역할 확인 시 이모지 1개를 골라두면 게임 중 내 역할만 안전하게 재확인합니다.</small>
            </div>
            <span class="toggle">
              <input type="checkbox" id="opt-pin" ${setup.options.enablePin ? 'checked' : ''} />
              <span class="toggle-slider"></span>
            </span>
          </label>
        ` : ''}
      </div>
    </div>

    <div style="margin-top: 16px;">
      <button class="btn btn-primary btn-full" id="btn-start-deal" type="button" ${isValid ? '' : 'disabled'}>
        🃏 ${setup.playerCount}명 역할 뽑기 시작
      </button>
    </div>
  `;

  document.getElementById('btn-setup-back')?.addEventListener('click', () => {
    currentScreen = 'home';
    render();
  });

  document.getElementById('seg-qr')?.addEventListener('click', () => {
    setup.mode = 'qr';
    saveSetup(setup);
    render();
  });
  document.getElementById('seg-pass')?.addEventListener('click', () => {
    setup.mode = 'pass';
    saveSetup(setup);
    render();
  });

  document.getElementById('btn-count-dec')?.addEventListener('click', () => setPlayerCount(setup.playerCount - 1));
  document.getElementById('btn-count-inc')?.addEventListener('click', () => setPlayerCount(setup.playerCount + 1));

  appEl.querySelectorAll('[data-quick-count]').forEach((btn) => {
    btn.addEventListener('click', () => setPlayerCount(Number(btn.dataset.quickCount)));
  });

  appEl.querySelectorAll('[data-role-dec]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.roleDec;
      const min = id === 'sheriff' ? 1 : 0;
      setup.counts[id] = Math.max(min, setup.counts[id] - 1);
      saveSetup(setup);
      render();
    });
  });

  appEl.querySelectorAll('[data-role-inc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.roleInc;
      setup.counts[id] = Math.min(12, setup.counts[id] + 1);
      saveSetup(setup);
      render();
    });
  });

  document.getElementById('btn-reset-preset')?.addEventListener('click', () => {
    const p = getRecommendedPreset(setup.playerCount);
    setup.counts = { sheriff: p.sheriff, deputy: p.deputy, outlaw: p.outlaw, renegade: p.renegade };
    saveSetup(setup);
    showToast(`${setup.playerCount}인 추천 밸런스로 복원했습니다.`);
    render();
  });

  appEl.querySelectorAll('[data-player-name]').forEach((input) => {
    input.addEventListener('input', (e) => {
      const idx = Number(input.dataset.playerName);
      setup.names[idx] = e.target.value;
      saveSetup(setup);
    });
  });

  document.getElementById('btn-reset-names')?.addEventListener('click', () => {
    setup.names = Array.from({ length: setup.playerCount }, (_, i) => `${i + 1}번`);
    saveSetup(setup);
    render();
  });

  document.getElementById('btn-bulk-names')?.addEventListener('click', openBulkNamesModal);

  document.getElementById('opt-guide')?.addEventListener('change', (e) => {
    setup.options.showGuide = e.target.checked;
    saveSetup(setup);
  });
  document.getElementById('opt-sheriff')?.addEventListener('change', (e) => {
    setup.options.autoRevealSheriff = e.target.checked;
    saveSetup(setup);
  });
  document.getElementById('opt-pin')?.addEventListener('change', (e) => {
    setup.options.enablePin = e.target.checked;
    saveSetup(setup);
  });

  document.getElementById('btn-start-deal')?.addEventListener('click', startNewGame);
}

function openBulkNamesModal() {
  const existing = setup.names.slice(0, setup.playerCount).join('\n');
  const modal = openModal(`
    <div class="modal-head">
      <h3>📋 플레이어 명단 붙여넣기</h3>
      <button class="icon-btn btn-sm" data-modal-close type="button">닫기</button>
    </div>
    <p class="helper-text" style="margin-bottom: 10px;">
      줄바꿈 또는 쉼표(,)로 구분해 입력하세요. 4~16명 입력 시 인원수와 추천 밸런스도 자동 맞춰집니다.
    </p>
    <textarea id="bulk-names-textarea" rows="8" style="width:100%; border-radius:12px; border:1px solid var(--border); background:rgba(0,0,0,0.35); color:var(--text); padding:12px; font-family:inherit; font-size:0.92rem; resize:vertical;">${escapeHtml(existing)}</textarea>
    <div class="btn-row" style="margin-top: 12px;">
      <button class="btn btn-secondary" data-modal-close type="button">취소</button>
      <button class="btn btn-primary" id="btn-apply-bulk" type="button">적용하기</button>
    </div>
  `);

  modal?.root.querySelector('#btn-apply-bulk')?.addEventListener('click', () => {
    const raw = modal.root.querySelector('#bulk-names-textarea')?.value || '';
    const parsed = raw
      .split(/[\n,]+/)
      .map((s) => s.replace(/^\d+[.)]\s*/, '').trim())
      .filter(Boolean)
      .slice(0, 16);

    if (parsed.length < 4) {
      showToast('최소 4명 이상의 이름을 입력해주세요.');
      return;
    }

    setup.playerCount = parsed.length;
    setup.names = parsed;
    const p = getRecommendedPreset(parsed.length);
    setup.counts = { sheriff: p.sheriff, deputy: p.deputy, outlaw: p.outlaw, renegade: p.renegade };
    saveSetup(setup);
    closeModal();
    showToast(`${parsed.length}명 명단을 적용했습니다.`);
    render();
  });
}

/* =========================
   4. PASS-AND-PLAY DISTRIBUTION
   ========================= */
function renderPassDistributeScreen() {
  if (!activeGame) {
    currentScreen = 'home';
    render();
    return;
  }

  const total = activeGame.players.length;
  const idx = activeGame.currentIndex;
  const player = activeGame.players[idx];
  const role = ROLES[player.roleId];
  const progressPct = Math.round(((idx) / total) * 100);

  if (passStepState.phase === 'curtain') {
    appEl.innerHTML = `
      <header class="topbar">
        <button class="icon-btn" id="btn-abort-deal" type="button">← 설정</button>
        <div class="topbar-title">폰 1대 돌리기</div>
        <span class="topbar-badge">${idx + 1} / ${total}</span>
      </header>

      <div class="progress-wrap">
        <div class="progress-meta">
          <span>역할 분배 진행률</span>
          <span>${idx} / ${total}명 완료</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width:${progressPct}%"></div>
        </div>
      </div>

      <div class="card curtain-box">
        <div class="curtain-turn">${idx + 1}번째 차례</div>
        <h2 class="curtain-name">${escapeHtml(player.name)}</h2>
        <p class="curtain-note">
          다른 사람이 화면을 보지 못하게 한 뒤<br/>
          <strong>${escapeHtml(player.name)}</strong>님께 폰을 넘겨주세요.
        </p>
        <button class="btn btn-primary btn-full" id="btn-open-turn" type="button">
          본인 맞습니다 · 역할 확인하기
        </button>
      </div>
    `;

    document.getElementById('btn-abort-deal')?.addEventListener('click', confirmBackToSetup);
    document.getElementById('btn-open-turn')?.addEventListener('click', () => {
      passStepState = { phase: 'peek', hasPeeked: false, selectedPin: player.pin || null };
      render();
    });
    return;
  }

  const needPin = activeGame.options.enablePin;
  const canProceed = passStepState.hasPeeked && (!needPin || Boolean(passStepState.selectedPin));
  const isLast = idx === total - 1;

  appEl.innerHTML = `
    <header class="topbar">
      <button class="icon-btn" id="btn-back-curtain" type="button">← 가리기</button>
      <div class="topbar-title">${escapeHtml(player.name)}</div>
      <span class="topbar-badge">${idx + 1} / ${total}</span>
    </header>

    <div class="card">
      <div id="pass-stage" class="role-stage">
        ${renderHiddenStageHtml(player.name)}
      </div>

      <button id="pass-hold-btn" class="hold-btn" type="button">
        <div class="hold-fill"></div>
        <span>👆 꾹 눌러서 역할 확인</span>
      </button>

      ${needPin ? `
        <div class="pin-box">
          <div class="pin-box-label">
            <span>내 재확인용 이모지 PIN 선택 (1개)</span>
            <strong>${passStepState.selectedPin ? `선택됨: ${passStepState.selectedPin}` : '미선택'}</strong>
          </div>
          <div class="emoji-pin-grid">
            ${EMOJI_PINS.map((em) => `
              <button
                type="button"
                class="emoji-btn ${passStepState.selectedPin === em ? 'selected' : ''}"
                data-pick-pin="${em}"
                aria-label="이모지 ${em}"
              >${em}</button>
            `).join('')}
          </div>
        </div>
      ` : ''}

      <div style="margin-top: 14px;">
        <button class="btn btn-primary btn-full" id="btn-next-player" type="button" ${canProceed ? '' : 'disabled'}>
          ${isLast
            ? '✅ 마지막 확인 완료 · 게임 시작'
            : `다음 사람(${escapeHtml(activeGame.players[idx + 1].name)})에게 넘기기 →`
          }
        </button>
        ${!canProceed ? `
          <p class="helper-text" style="text-align:center;">
            ${!passStepState.hasPeeked
              ? '역할을 한 번 이상 꾹 눌러 확인해야 다음으로 넘어갈 수 있습니다.'
              : '게임 중 재확인을 위한 나만의 이모지를 1개 선택해주세요.'
            }
          </p>
        ` : ''}
      </div>
    </div>
  `;

  const syncNextButton = () => {
    const nextBtn = document.getElementById('btn-next-player');
    const ready = passStepState.hasPeeked && (!needPin || Boolean(passStepState.selectedPin));
    if (nextBtn) nextBtn.disabled = !ready;
  };

  const cleanup = bindHoldToReveal({
    buttonEl: document.getElementById('pass-hold-btn'),
    stageEl: document.getElementById('pass-stage'),
    playerName: player.name,
    role,
    showGuide: activeGame.options.showGuide,
    onFirstReveal: () => {
      passStepState.hasPeeked = true;
      syncNextButton();
      // Update helper hint gently without tearing down active hold
      const hint = appEl.querySelector('.card .helper-text');
      if (hint) {
        hint.textContent = needPin && !passStepState.selectedPin
          ? '게임 중 재확인을 위한 나만의 이모지를 1개 선택해주세요.'
          : '';
      }
    }
  });
  setCleanup(cleanup);

  document.getElementById('btn-back-curtain')?.addEventListener('click', () => {
    passStepState.phase = 'curtain';
    render();
  });

  appEl.querySelectorAll('[data-pick-pin]').forEach((btn) => {
    btn.addEventListener('click', () => {
      passStepState.selectedPin = btn.dataset.pickPin;
      appEl.querySelectorAll('[data-pick-pin]').forEach((b) => {
        b.classList.toggle('selected', b.dataset.pickPin === passStepState.selectedPin);
      });
      const labelStrong = appEl.querySelector('.pin-box-label strong');
      if (labelStrong) labelStrong.textContent = `선택됨: ${passStepState.selectedPin}`;
      syncNextButton();
    });
  });

  document.getElementById('btn-next-player')?.addEventListener('click', () => {
    player.seen = true;
    player.pin = needPin ? passStepState.selectedPin : null;
    if (isLast) {
      finishDistribution();
    } else {
      activeGame.currentIndex += 1;
      saveActiveGame(activeGame);
      passStepState = { phase: 'curtain', hasPeeked: false, selectedPin: null };
      render();
    }
  });
}

/* =========================
   5. SERVERLESS PERSONAL QR DISTRIBUTION
   ========================= */
function renderQrDistributeScreen() {
  if (!activeGame) {
    currentScreen = 'home';
    render();
    return;
  }

  const total = activeGame.players.length;
  const idx = activeGame.currentIndex;
  const player = activeGame.players[idx];
  const seenCount = activeGame.players.filter((p) => p.seen).length;
  const allSeen = seenCount === total;
  const qrSvg = renderQrSvg(player.peekUrl);
  const isLocal = isLocalOrFileEnvironment();

  appEl.innerHTML = `
    <header class="topbar">
      <button class="icon-btn" id="btn-abort-qr" type="button">← 설정</button>
      <div class="topbar-title">개인별 암호화 QR</div>
      <span class="topbar-badge">${seenCount} / ${total} 완료</span>
    </header>

    <div class="player-tabs" role="tablist">
      ${activeGame.players.map((p, i) => `
        <button
          type="button"
          class="player-tab ${i === idx ? 'active' : ''} ${p.seen ? 'done' : ''}"
          data-qr-tab="${i}"
        >
          ${p.seen ? '✓ ' : `${i + 1}. `}${escapeHtml(p.name)}
        </button>
      `).join('')}
    </div>

    <div class="card" style="text-align:center;">
      <div class="section-label" style="justify-content:center; margin-bottom:4px;">
        <span>${idx + 1}번째 플레이어 전용 QR</span>
      </div>
      <h2 style="margin: 0; font-size: 1.65rem; color: var(--gold-bright);">${escapeHtml(player.name)}</h2>
      <p class="helper-text" style="margin-top:4px;">
        <strong>${escapeHtml(player.name)}</strong>님만 본인 폰 카메라로 스캔하세요.<br/>
        방장 화면에는 역할이 노출되지 않습니다.
      </p>

      <div class="qr-frame">
        ${qrSvg}
      </div>

      <div class="btn-row" style="margin-bottom: 10px;">
        <button class="btn btn-secondary btn-sm" id="btn-copy-link" type="button">🔗 링크 복사</button>
        <button class="btn btn-secondary btn-sm" id="btn-preview-scan" type="button">👁️ 스캔 화면 미리보기</button>
      </div>

      <button class="btn btn-primary btn-full" id="btn-qr-mark-next" type="button">
        ${idx < total - 1
          ? `✅ 스캔 완료 · 다음 (${escapeHtml(activeGame.players[idx + 1].name)}) →`
          : '✅ 마지막 스캔 완료 · 게임 시작'
        }
      </button>

      ${allSeen ? `
        <button class="btn btn-secondary btn-full" id="btn-qr-finish-now" type="button" style="margin-top: 8px;">
          🚀 전원 확인 완료 — 게임 화면으로 이동
        </button>
      ` : ''}

      ${isLocal ? `
        <div class="info-callout">
          <strong>로컬 테스트 안내</strong><br/>
          현재 로컬 주소(<code>localhost</code>/파일)에서 실행 중입니다. 실제 모임에서 다른 사람 폰으로 스캔하려면 이 폴더를 GitHub Pages·Netlify·Vercel 등에 무료 배포해 열어주세요. 지금 바로 동작을 보려면 위 <strong>[스캔 화면 미리보기]</strong>를 눌러보세요!
        </div>
      ` : ''}
    </div>
  `;

  document.getElementById('btn-abort-qr')?.addEventListener('click', confirmBackToSetup);

  appEl.querySelectorAll('[data-qr-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeGame.currentIndex = Number(btn.dataset.qrTab);
      saveActiveGame(activeGame);
      render();
    });
  });

  document.getElementById('btn-copy-link')?.addEventListener('click', async () => {
    const ok = await copyToClipboard(player.peekUrl);
    showToast(ok ? `${player.name}님의 암호화 역할 링크를 복사했습니다.` : '복사에 실패했습니다.');
  });

  document.getElementById('btn-preview-scan')?.addEventListener('click', () => {
    openRecipientPreviewModal(player);
  });

  document.getElementById('btn-qr-mark-next')?.addEventListener('click', () => {
    player.seen = true;
    saveActiveGame(activeGame);
    if (idx < total - 1) {
      activeGame.currentIndex += 1;
      saveActiveGame(activeGame);
      render();
    } else {
      const firstUnseen = activeGame.players.findIndex((p) => !p.seen);
      if (firstUnseen !== -1) {
        activeGame.currentIndex = firstUnseen;
        saveActiveGame(activeGame);
        showToast(`아직 확인하지 않은 ${activeGame.players[firstUnseen].name}님 차례로 이동합니다.`);
        render();
      } else {
        finishDistribution();
      }
    }
  });

  document.getElementById('btn-qr-finish-now')?.addEventListener('click', finishDistribution);
}

function openRecipientPreviewModal(player) {
  const role = ROLES[player.roleId];
  const modal = openModal(`
    <div class="modal-head">
      <h3>📱 ${escapeHtml(player.name)}님이 스캔했을 때 화면</h3>
      <button class="icon-btn btn-sm" data-modal-close type="button">닫기</button>
    </div>
    <p class="helper-text" style="margin-bottom: 10px;">
      실제 폰 카메라로 QR을 찍으면 아래 화면이 상대방 브라우저에 단독으로 열립니다.
    </p>
    <div id="preview-stage" class="role-stage" style="min-height: 240px;">
      ${renderHiddenStageHtml(player.name)}
    </div>
    <button id="preview-hold-btn" class="hold-btn" type="button">
      <div class="hold-fill"></div>
      <span>👆 꾹 눌러서 역할 확인 (미리보기)</span>
    </button>
  `);

  if (!modal) return;
  bindHoldToReveal({
    buttonEl: modal.root.querySelector('#preview-hold-btn'),
    stageEl: modal.root.querySelector('#preview-stage'),
    playerName: player.name,
    role,
    showGuide: activeGame.options.showGuide
  });
}

/* =========================
   6. SHERIFF REVEAL SCREEN
   ========================= */
function renderSheriffRevealScreen() {
  if (!activeGame) {
    currentScreen = 'home';
    render();
    return;
  }

  const sheriffs = activeGame.players.filter((p) => p.roleId === 'sheriff');
  const sheriffNames = sheriffs.map((p) => p.name).join(', ');

  appEl.innerHTML = `
    <header class="topbar">
      <div class="topbar-title">⭐ 보안관 공개</div>
      <span class="topbar-badge">방 #${escapeHtml(activeGame.code)}</span>
    </header>

    <div class="card sheriff-spotlight">
      <div class="sheriff-star">${ROLES.sheriff.svg}</div>
      <div class="hero-kicker">THE SHERIFF OF THIS TOWN</div>
      <h2 class="sheriff-name">${escapeHtml(sheriffNames)}</h2>
      <p style="margin: 0 auto 14px; max-width: 300px; font-size: 0.94rem; color: var(--text-muted);">
        보안관은 정체를 공개하고 <strong>생명력(총알) +1</strong>을 받은 상태로 첫 번째 턴을 시작합니다!
      </p>

      <div class="summary-bar">
        ${ROLE_ORDER.map((id) => `
          <div class="summary-pill">
            <span>${ROLES[id].name}</span>
            <strong style="color:${ROLES[id].color};">${activeGame.counts[id]}</strong>
          </div>
        `).join('')}
      </div>
    </div>

    <div style="margin-top: 16px;">
      <button class="btn btn-primary btn-full" id="btn-enter-ingame" type="button">
        🎮 게임 진행 대시보드로 이동
      </button>
    </div>
  `;

  document.getElementById('btn-enter-ingame')?.addEventListener('click', () => {
    activeGame.stage = 'ingame';
    saveActiveGame(activeGame);
    currentScreen = 'ingame';
    render();
  });
}

/* =========================
   7. IN-GAME DASHBOARD (RE-PEEK & END GAME)
   ========================= */
function renderInGameScreen() {
  if (!activeGame) {
    currentScreen = 'home';
    render();
    return;
  }

  const sheriffs = activeGame.players.filter((p) => p.roleId === 'sheriff');
  const sheriffNames = sheriffs.map((p) => p.name).join(', ');

  appEl.innerHTML = `
    <header class="topbar">
      <button class="icon-btn" id="btn-ingame-home" type="button">← 홈</button>
      <div class="topbar-title">🎮 게임 진행 중</div>
      <span class="topbar-badge">#${escapeHtml(activeGame.code)}</span>
    </header>

    <div class="card">
      <div class="section-label">
        <span>이번 판 정보 (${activeGame.players.length}인)</span>
        <span class="pill pill-gold">보안관: ${escapeHtml(sheriffNames)}</span>
      </div>

      <div class="summary-bar" style="margin-top: 4px;">
        ${ROLE_ORDER.map((id) => `
          <div class="summary-pill">
            <span>${ROLES[id].name}</span>
            <strong style="color:${ROLES[id].color};">${activeGame.counts[id]}</strong>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="card">
      <div class="section-label">
        <span>역할 깜빡했나요? 다시 확인</span>
        <span class="pill pill-muted">${activeGame.mode === 'qr' ? 'QR 재스캔' : activeGame.options.enablePin ? '이모지 PIN 보호' : '꾹 눌러 확인'}</span>
      </div>
      <p class="helper-text" style="margin-top: 0; margin-bottom: 12px;">
        ${activeGame.mode === 'qr'
          ? '본인 이름을 눌러 개인 QR을 다시 띄워 스캔할 수 있습니다.'
          : '본인 이름을 눌러 다른 사람 몰래 역할을 다시 확인할 수 있습니다.'
        }
      </p>

      <div class="repeek-grid">
        ${activeGame.players.map((p) => `
          <button class="repeek-btn" type="button" data-repeek-id="${p.id}">
            <span>${escapeHtml(p.name)}</span>
            ${p.roleId === 'sheriff' && activeGame.options.autoRevealSheriff
              ? '<span class="tag-sheriff">⭐ 보안관</span>'
              : '<span style="color:var(--text-dim); font-size:0.78rem;">확인 →</span>'
            }
          </button>
        `).join('')}
      </div>
    </div>

    <div class="card" style="text-align:center;">
      <p class="helper-text" style="margin-top: 0; margin-bottom: 12px;">
        게임이 끝났다면 모든 플레이어의 정체를 한 번에 공개하고 다음 판을 준비하세요.
      </p>
      <button class="btn btn-danger btn-full" id="btn-end-game" type="button">
        🏁 게임 종료 · 전체 역할 공개
      </button>
    </div>
  `;

  document.getElementById('btn-ingame-home')?.addEventListener('click', () => {
    currentScreen = 'home';
    render();
  });

  appEl.querySelectorAll('[data-repeek-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const player = activeGame.players.find((p) => p.id === Number(btn.dataset.repeekId));
      if (!player) return;
      if (activeGame.mode === 'qr') {
        openRepeekQrModal(player);
      } else {
        openRepeekPassModal(player);
      }
    });
  });

  document.getElementById('btn-end-game')?.addEventListener('click', () => {
    const modal = openModal(`
      <div class="modal-head">
        <h3>🏁 정말 게임을 종료할까요?</h3>
        <button class="icon-btn btn-sm" data-modal-close type="button">닫기</button>
      </div>
      <p class="helper-text" style="margin-bottom: 16px; font-size: 0.9rem;">
        확인을 누르면 <strong>모든 플레이어(${activeGame.players.length}명)의 역할이 화면에 즉시 공개</strong>됩니다. 아직 게임 중이라면 취소를 눌러주세요!
      </p>
      <div class="btn-row">
        <button class="btn btn-secondary" data-modal-close type="button">취소</button>
        <button class="btn btn-danger" id="btn-confirm-end" type="button">전체 역할 공개</button>
      </div>
    `);

    modal?.root.querySelector('#btn-confirm-end')?.addEventListener('click', () => {
      closeModal();
      activeGame.stage = 'recap';
      saveActiveGame(activeGame);
      currentScreen = 'recap';
      render();
    });
  });
}

function openRepeekQrModal(player) {
  const qrSvg = renderQrSvg(player.peekUrl);
  const modal = openModal(`
    <div class="modal-head">
      <h3>📱 ${escapeHtml(player.name)}님 개인 QR</h3>
      <button class="icon-btn btn-sm" data-modal-close type="button">닫기</button>
    </div>
    <p class="helper-text" style="text-align:center;">카메라로 다시 스캔하거나 링크를 복사하세요.</p>
    <div class="qr-frame">${qrSvg}</div>
    <div class="btn-row">
      <button class="btn btn-secondary btn-sm" id="btn-modal-copy" type="button">🔗 링크 복사</button>
      <button class="btn btn-primary btn-sm" id="btn-modal-preview" type="button">👁️ 여기서 꾹 눌러 보기</button>
    </div>
  `);

  modal?.root.querySelector('#btn-modal-copy')?.addEventListener('click', async () => {
    const ok = await copyToClipboard(player.peekUrl);
    showToast(ok ? '암호화 링크를 복사했습니다.' : '복사에 실패했습니다.');
  });
  modal?.root.querySelector('#btn-modal-preview')?.addEventListener('click', () => {
    closeModal();
    openRecipientPreviewModal(player);
  });
}

function openRepeekPassModal(player) {
  const role = ROLES[player.roleId];

  const openHoldModal = () => {
    const modal = openModal(`
      <div class="modal-head">
        <h3>🔒 ${escapeHtml(player.name)}님 역할 재확인</h3>
        <button class="icon-btn btn-sm" data-modal-close type="button">닫기</button>
      </div>
      <div id="repeek-stage" class="role-stage" style="min-height: 240px;">
        ${renderHiddenStageHtml(player.name)}
      </div>
      <button id="repeek-hold-btn" class="hold-btn" type="button">
        <div class="hold-fill"></div>
        <span>👆 꾹 눌러서 역할 확인</span>
      </button>
    `);
    if (!modal) return;
    bindHoldToReveal({
      buttonEl: modal.root.querySelector('#repeek-hold-btn'),
      stageEl: modal.root.querySelector('#repeek-stage'),
      playerName: player.name,
      role,
      showGuide: activeGame.options.showGuide
    });
  };

  if (!player.pin) {
    openHoldModal();
    return;
  }

  const pinModal = openModal(`
    <div class="modal-head">
      <h3>🔐 ${escapeHtml(player.name)}님 본인 확인</h3>
      <button class="icon-btn btn-sm" data-modal-close type="button">닫기</button>
    </div>
    <p class="helper-text" style="margin-bottom: 12px;">
      역할을 뽑을 때 선택했던 <strong>내 이모지 PIN</strong>을 눌러주세요.
    </p>
    <div class="emoji-pin-grid">
      ${EMOJI_PINS.map((em) => `
        <button type="button" class="emoji-btn" data-verify-pin="${em}">${em}</button>
      `).join('')}
    </div>
  `);

  pinModal?.root.querySelectorAll('[data-verify-pin]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.verifyPin === player.pin) {
        closeModal();
        openHoldModal();
      } else {
        showToast('이모지 PIN이 일치하지 않습니다.');
      }
    });
  });
}

/* =========================
   8. END-GAME RECAP SCREEN
   ========================= */
function renderRecapScreen() {
  if (!activeGame) {
    currentScreen = 'home';
    render();
    return;
  }

  const groups = [
    {
      title: '⭐ 법 집행 진영 (보안관 & 부관)',
      color: 'var(--sheriff)',
      players: activeGame.players.filter((p) => p.roleId === 'sheriff' || p.roleId === 'deputy')
    },
    {
      title: '🔥 무법자 진영',
      color: 'var(--outlaw)',
      players: activeGame.players.filter((p) => p.roleId === 'outlaw')
    },
    {
      title: '🃏 배신자 (단독 승리)',
      color: 'var(--renegade)',
      players: activeGame.players.filter((p) => p.roleId === 'renegade')
    }
  ].filter((g) => g.players.length > 0);

  appEl.innerHTML = `
    <header class="topbar">
      <button class="icon-btn" id="btn-recap-home" type="button">← 홈</button>
      <div class="topbar-title">🏆 전체 역할 공개</div>
      <span class="topbar-badge">${activeGame.players.length}명</span>
    </header>

    <div class="card">
      <div class="section-label" style="margin-bottom: 4px;">
        <span>게임 결과 리캡 (#${escapeHtml(activeGame.code)})</span>
        <span class="pill pill-success">종료됨</span>
      </div>
      <p class="helper-text" style="margin-top:0;">
        ${escapeHtml(formatCountsSummary(activeGame.counts))}
      </p>

      ${groups.map((g) => `
        <div class="team-group">
          <div class="team-group-title" style="color:${g.color};">
            <span>${g.title}</span>
            <span>${g.players.length}명</span>
          </div>
          <div class="recap-list">
            ${g.players.map((p) => {
              const role = ROLES[p.roleId];
              return `
                <div class="recap-item" style="--role-color:${role.color};">
                  <strong>${escapeHtml(p.name)}</strong>
                  <span class="recap-role-tag">${role.name}</span>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `).join('')}
    </div>

    <div style="margin-top: 16px; display:grid; gap: 10px;">
      <button class="btn btn-primary btn-full" id="btn-rematch" type="button">
        🔄 같은 멤버로 바로 다시 뽑기
      </button>
      <button class="btn btn-secondary btn-full" id="btn-edit-setup" type="button">
        ⚙️ 인원 · 설정 바꾸기
      </button>
    </div>
  `;

  document.getElementById('btn-recap-home')?.addEventListener('click', () => {
    saveActiveGame(null);
    activeGame = null;
    currentScreen = 'home';
    render();
  });

  document.getElementById('btn-rematch')?.addEventListener('click', () => {
    setup.playerCount = activeGame.players.length;
    setup.names = activeGame.players.map((p) => p.name);
    setup.counts = { ...activeGame.counts };
    setup.mode = activeGame.mode;
    setup.options = { ...activeGame.options };
    startNewGame();
    showToast('새로운 역할을 무작위로 배정했습니다!');
  });

  document.getElementById('btn-edit-setup')?.addEventListener('click', () => {
    saveActiveGame(null);
    activeGame = null;
    currentScreen = 'setup';
    render();
  });
}

function confirmBackToSetup() {
  const modal = openModal(`
    <div class="modal-head">
      <h3>설정 화면으로 돌아갈까요?</h3>
      <button class="icon-btn btn-sm" data-modal-close type="button">닫기</button>
    </div>
    <p class="helper-text" style="margin-bottom: 14px;">
      현재 진행 중인 역할 분배가 초기화됩니다.
    </p>
    <div class="btn-row">
      <button class="btn btn-secondary" data-modal-close type="button">계속 진행</button>
      <button class="btn btn-danger" id="btn-confirm-abort" type="button">설정으로 이동</button>
    </div>
  `);
  modal?.root.querySelector('#btn-confirm-abort')?.addEventListener('click', () => {
    closeModal();
    saveActiveGame(null);
    activeGame = null;
    currentScreen = 'setup';
    render();
  });
}

/* =========================
   BOOTSTRAP
   ========================= */
window.addEventListener('hashchange', () => {
  if (checkHashRecipient()) {
    render();
  }
});

registerServiceWorker();
checkHashRecipient();
render();
