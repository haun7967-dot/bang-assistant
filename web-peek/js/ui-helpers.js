export const EMOJI_PINS = [
  '🤠', '🐎', '🌵', '⭐', '🔫', '🥃',
  '🦅', '🐺', '🐍', '💰', '🎲', '🔥'
];

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

let toastTimer = null;
export function showToast(message) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  root.innerHTML = `<div class="toast">${escapeHtml(message)}</div>`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    root.innerHTML = '';
  }, 2400);
}

export function openModal(contentHtml, { onClose } = {}) {
  const root = document.getElementById('modal-root');
  if (!root) return;
  root.innerHTML = `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal-sheet" role="dialog" aria-modal="true">
        ${contentHtml}
      </div>
    </div>
  `;

  const backdrop = root.querySelector('[data-modal-backdrop]');
  const close = () => {
    root.innerHTML = '';
    if (onClose) onClose();
  };

  backdrop?.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  root.querySelectorAll('[data-modal-close]').forEach((el) => {
    el.addEventListener('click', close);
  });

  return { root, close };
}

export function closeModal() {
  const root = document.getElementById('modal-root');
  if (root) root.innerHTML = '';
}

export function renderHiddenStageHtml(playerName) {
  return `
    <div class="role-hidden-icon" aria-hidden="true">🔒</div>
    <strong style="font-size: 1.06rem; margin-bottom: 6px;">${escapeHtml(playerName)}님의 비밀 역할</strong>
    <p class="helper-text" style="max-width: 260px;">
      주변 사람이 보지 않을 때 아래 버튼을 <strong>꾹 누르고</strong> 있으면 역할이 표시됩니다.<br/>
      손을 떼면 즉시 가려집니다.
    </p>
  `;
}

export function renderRevealedStageHtml(role, showGuide) {
  return `
    <div class="role-emblem">${role.svg}</div>
    <div class="role-en">${escapeHtml(role.enName)}</div>
    <h2 class="role-name">${escapeHtml(role.name)}</h2>
    <div class="role-badge-pill">${escapeHtml(role.badge)}</div>
    <p class="role-goal">${escapeHtml(role.goal)}</p>
    ${showGuide ? `<div class="role-tip">💡 ${escapeHtml(role.tip)}</div>` : ''}
  `;
}

/**
 * Binds press-and-hold reveal behavior to prevent accidental peeking.
 * Releases immediately on pointerup/leave/cancel/blur.
 */
export function bindHoldToReveal({
  buttonEl,
  stageEl,
  playerName,
  role,
  showGuide,
  holdDurationMs = 240,
  onFirstReveal
}) {
  if (!buttonEl || !stageEl) return () => {};

  let holdTimer = null;
  let isRevealed = false;
  let hasRevealedOnce = false;

  const hide = () => {
    clearTimeout(holdTimer);
    holdTimer = null;
    buttonEl.classList.remove('holding');
    if (isRevealed) {
      isRevealed = false;
      stageEl.classList.remove('revealed');
      stageEl.style.removeProperty('--role-color');
      stageEl.innerHTML = renderHiddenStageHtml(playerName);
    }
  };

  const reveal = () => {
    isRevealed = true;
    stageEl.style.setProperty('--role-color', role.color);
    stageEl.classList.add('revealed');
    stageEl.innerHTML = renderRevealedStageHtml(role, showGuide);
    if (navigator.vibrate) {
      try { navigator.vibrate(18); } catch {}
    }
    if (!hasRevealedOnce) {
      hasRevealedOnce = true;
      onFirstReveal?.();
    }
  };

  const startHold = (e) => {
    if (e.type === 'pointerdown' && e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    if (holdTimer || isRevealed) return;
    buttonEl.classList.add('holding');
    holdTimer = setTimeout(() => {
      holdTimer = null;
      reveal();
    }, 180);
  };

  const preventContext = (e) => e.preventDefault();

  const onKeyDown = (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      startHold(e);
    }
  };
  const onKeyUp = (e) => {
    if (e.key === ' ' || e.key === 'Enter') hide();
  };

  for (const el of [buttonEl, stageEl]) {
    el.addEventListener('pointerdown', startHold);
    el.addEventListener('pointerup', hide);
    el.addEventListener('pointercancel', hide);
    el.addEventListener('contextmenu', preventContext);
  }
  buttonEl.addEventListener('keydown', onKeyDown);
  buttonEl.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', hide);

  return () => {
    clearTimeout(holdTimer);
    window.removeEventListener('blur', hide);
  };
}

export async function copyToClipboard(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(ta);
  return ok;
}
