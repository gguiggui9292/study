import { INITIAL_HEROES } from '../data/heroes.js';
import {
  DIFFICULTIES,
  ARACHNE_TREES,
  ALL_ARACHNE_NODES,
  ARACHNE_EDGES,
  ARACHNE_STAGE_SIZE,
  ARACHNE_CENTER,
  MAX_ARACHNE_POINTS,
  isArachneNodeReachable,
} from '../data/arachneWeb.js';
import { ALL_GLORIA_CARDS } from '../data/gloriaCards.js';
import { ENCOUNTERS } from '../data/encounters.js';
import { ALL_RELICS } from '../data/relics.js';
import {
  getAllEnemyCatalog,
  getAllSkillCatalog,
  getCodexProgress,
  getDifficultyLockStatus,
} from '../data/catalog.js';
import { START_ZONES } from '../engine/mapEngine.js';
import { getUsedArachnePoints } from '../state/saveStore.js';
import { TIER_BADGE } from './components.js';
import { icon } from './icons.js';
import { renderArachneIcon } from './sprites.js';


export const DIFFICULTY_QUOTES = {
  gusang: '“머릿속에서는 어떠한 이야기라도 웅장하길 마련입니다.”',
  chogo: '“추상적이던 이야기의 전말이 조금씩 구체화되어갑니다.”',
  jippil: '“전말이 드러나고 위기가 수면 위로 떠오릅니다.”',
  toego: '“모든 오류와 적들을 지워낼 시간입니다.”',
  jeolpil: '“그 모든 일의 한가운데에는 당신이 있었습니다.”',
};

// 메인 허브 등불 터치 대사 (기본 풀)
export const HUB_LANTERN_LINES = [
  '“돌아오셨군요.”',
  '“어둠이 짙을수록 빛은 선명해질거라 믿고 있어요.”',
  '”포기하지 않는다면 다음 기회가 있겠죠.”',
  '“...”',
  '“이 등불은 어둠을 태우는 등불...라고 하더군요.”',
  '“조금 더 휴식이 필요하신가요?”',
];

// 절필 클리어 시 추가로 합류하는 흑염 전용 대사
export const HUB_LANTERN_JEOLPIL_LINES = [
  '“...감사합니다.”',
  '“내일은 또 다른 태양이 떠오르겠죠.”',
  '“질서 위에 새로운 질서가 세워지기 마련이겠죠...”',
  '“앞으로의 일... 그건 잘 모르겠네요.”',
  '"Thanks for playing!"',
  '“딜찍...누? 가 뭔가요..?”',
];

let lanternTypeTimer = null;
let lanternHideTimer = null;
let lanternState = { typing: false, fullText: '', isJeolpilLine: false, lastIndex: -1 };

export function stopHubLanternSpeech() {
  if (lanternTypeTimer) {
    clearTimeout(lanternTypeTimer);
    lanternTypeTimer = null;
  }
  if (lanternHideTimer) {
    clearTimeout(lanternHideTimer);
    lanternHideTimer = null;
  }
  lanternState.typing = false;
}

// 등불 클릭 시 타이핑 대사 출력 (반환값: 'start' | 'finish' | 'none')
export function triggerHubLanternSpeech(account, rootEl = null) {
  const root = rootEl || document.getElementById('app');
  if (!root) return 'none';
  const sanctuary = root.querySelector('.hub-sanctuary');
  if (!sanctuary || sanctuary.classList.contains('is-diff-mode')) return 'none';

  const speechBox = sanctuary.querySelector('[data-lantern-speech="1"]');
  const textEl = speechBox && speechBox.querySelector('.lantern-speech-text');
  const rigEl = sanctuary.querySelector('.hub-lantern-rig');
  if (!speechBox || !textEl) return 'none';

  // 등불 터치 반짝임 피드백
  if (rigEl) {
    rigEl.classList.remove('is-tapped');
    void rigEl.offsetWidth;
    rigEl.classList.add('is-tapped');
  }

  const scheduleAutoHide = () => {
    if (lanternHideTimer) clearTimeout(lanternHideTimer);
    lanternHideTimer = setTimeout(() => {
      if (speechBox.isConnected) {
        speechBox.classList.remove('is-visible', 'is-typing');
      }
      lanternHideTimer = null;
    }, 6000);
  };

  // 타이핑 중 재터치 → 현재 문장 즉시 완성
  if (lanternState.typing) {
    stopHubLanternSpeech();
    textEl.textContent = lanternState.fullText;
    speechBox.classList.add('is-visible');
    speechBox.classList.remove('is-typing');
    scheduleAutoHide();
    return 'finish';
  }

  stopHubLanternSpeech();

  const hasJeolpilClear = Boolean(account && account.clears && account.clears.jeolpil > 0);
  const pool = HUB_LANTERN_LINES.map((text) => ({ text, jeolpil: false }));
  if (hasJeolpilClear) {
    HUB_LANTERN_JEOLPIL_LINES.forEach((text) => pool.push({ text, jeolpil: true }));
  }
  if (pool.length === 0) return 'none';

  let idx = Math.floor(Math.random() * pool.length);
  if (pool.length > 1 && idx === lanternState.lastIndex) {
    idx = (idx + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
  }
  lanternState.lastIndex = idx;

  const picked = pool[idx];
  lanternState.fullText = picked.text;
  lanternState.isJeolpilLine = picked.jeolpil;
  lanternState.typing = true;

  textEl.textContent = '';
  speechBox.classList.toggle('is-jeolpil-line', picked.jeolpil);
  speechBox.classList.add('is-visible', 'is-typing');

  let pos = 0;
  const step = () => {
    if (!textEl.isConnected) {
      stopHubLanternSpeech();
      return;
    }
    pos += 1;
    const ch = picked.text.slice(0, pos);
    textEl.textContent = ch;

    if (pos >= picked.text.length) {
      lanternState.typing = false;
      lanternTypeTimer = null;
      speechBox.classList.remove('is-typing');
      scheduleAutoHide();
      return;
    }

    const lastChar = picked.text[pos - 1];
    const delay = lastChar === '…' || lastChar === '.' || lastChar === ',' || lastChar === '?' || lastChar === '!' ? 115 : 36;
    lanternTypeTimer = setTimeout(step, delay);
  };

  lanternTypeTimer = setTimeout(step, 40);
  return 'start';
}

function renderHubLanternSvg() {
  return `
    <div class="hub-lantern-viewport" aria-hidden="true">
      <div class="hub-lantern-aura"></div>
      <div class="hub-lantern-sparks">
        <span class="hub-spark sp1"></span>
        <span class="hub-spark sp2"></span>
        <span class="hub-spark sp3"></span>
        <span class="hub-spark sp4"></span>
        <span class="hub-spark sp5"></span>
        <span class="hub-spark sp6"></span>
        <span class="hub-spark sp7"></span>
        <span class="hub-spark sp8"></span>
      </div>
<div class="hub-lantern-rig is-interactive" data-action="tap-hub-lantern" role="button" tabindex="0" aria-label="등불의 속삭임 듣기">
        <svg class="hub-lantern-svg" viewBox="0 0 180 220" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="hubIronGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#475569"/>
              <stop offset="48%" stop-color="#1e2436"/>
              <stop offset="100%" stop-color="#0b0d15"/>
            </linearGradient>
            <linearGradient id="hubGlassGrad" x1="90" y1="68" x2="90" y2="178" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#ffffff" stop-opacity="0.16"/>
              <stop offset="55%" stop-color="#cbd5e1" stop-opacity="0.05"/>
              <stop offset="100%" stop-color="#020617" stop-opacity="0.4"/>
            </linearGradient>
            <linearGradient id="hubWarmOuter" x1="90" y1="84" x2="90" y2="160" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#fffbeb"/>
              <stop offset="32%" stop-color="#fde047"/>
              <stop offset="72%" stop-color="#f97316"/>
              <stop offset="100%" stop-color="#b91c1c"/>
            </linearGradient>
            <linearGradient id="hubWarmCore" x1="90" y1="108" x2="90" y2="156" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="65%" stop-color="#fef08a"/>
              <stop offset="100%" stop-color="#f59e0b"/>
            </linearGradient>
            <filter id="hubWarmGlow" x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="5" result="blur"/>
              <feMerge>
                <feMergeNode in="blur"/>
                <feMergeNode in="SourceGraphic"/>
              </feMerge>
            </filter>
            <filter id="hubBlackGlow" x="-70%" y="-70%" width="240%" height="240%">
              <feDropShadow dx="0" dy="0" stdDeviation="6.5" flood-color="#ffffff" flood-opacity="0.95"/>
              <feDropShadow dx="0" dy="0" stdDeviation="2.2" flood-color="#ffffff" flood-opacity="1"/>
            </filter>
          </defs>

          <!-- 상단 고리 · 사슬 -->
          <line x1="90" y1="0" x2="90" y2="18" stroke="#475569" stroke-width="2.5" stroke-dasharray="4 3"/>
          <circle cx="90" cy="24" r="7" stroke="#94a3b8" stroke-width="2.6" fill="#0f172a"/>

          <!-- 갓 (상단 지붕) -->
          <path d="M58 56 C62 36, 76 30, 90 30 C104 30, 118 36, 122 56 Z" fill="url(#hubIronGrad)" stroke="#64748b" stroke-width="1.5"/>
          <rect x="44" y="55" width="92" height="10" rx="4" fill="url(#hubIronGrad)" stroke="#64748b" stroke-width="1.4"/>
          <path d="M52 65 L128 65 L124 72 L56 72 Z" fill="#151926" stroke="#475569" stroke-width="1"/>

          <!-- 유리 몸체 배경 -->
          <path d="M56 72 L124 72 L117 174 L63 174 Z" fill="url(#hubGlassGrad)" stroke="#475569" stroke-width="1.2"/>
          <rect class="hub-chamber-glow" x="58" y="74" width="64" height="98" rx="18"/>

          <!-- 심지 받침 -->
          <rect x="81" y="162" width="18" height="10" rx="2.5" fill="#1e293b" stroke="#64748b" stroke-width="1.2"/>
          <rect x="88" y="154" width="4" height="9" rx="1.5" fill="#475569"/>

          <!-- 일반 불꽃 (구상 ~ 퇴고) -->
          <g class="hub-flame-warm-wrap">
            <g class="hub-flame-warm-flicker" filter="url(#hubWarmGlow)">
              <path d="M90 92 C104 112, 112 128, 108 144 C105 154, 98 159, 90 159 C82 159, 75 154, 72 144 C68 128, 76 112, 90 92 Z" fill="url(#hubWarmOuter)"/>
              <path d="M90 112 C99 125, 102 137, 99 147 C97 154, 94 157, 90 157 C86 157, 83 154, 81 147 C78 137, 81 125, 90 112 Z" fill="url(#hubWarmCore)"/>
              <ellipse cx="90" cy="144" rx="5.5" ry="9" fill="#ffffff" opacity="0.88"/>
            </g>
          </g>

          <!-- 절필 전용 흑염 (검은 불꽃 + 순백 광휘 테두리) -->
          <g class="hub-flame-black-wrap">
            <g class="hub-flame-black-flicker" filter="url(#hubBlackGlow)">
              <!-- 외곽 백색 광염 -->
              <path d="M90 76 C106 98, 119 116, 114 140 C110 154, 101 160, 90 160 C79 160, 70 154, 66 140 C61 116, 74 98, 90 76 Z" fill="#ffffff" opacity="0.92"/>
              <!-- 좌우 솟구치는 흑염 갈래 -->
              <path d="M72 132 C61 118, 63 103, 73 95 C69 109, 74 118, 79 126 Z" fill="#050509" stroke="#ffffff" stroke-width="1.6"/>
              <path d="M108 132 C119 118, 117 103, 107 95 C111 109, 106 118, 101 126 Z" fill="#050509" stroke="#ffffff" stroke-width="1.6"/>
              <!-- 중심 칠흑 본체 -->
              <path d="M90 83 C103 103, 113 120, 109 141 C106 153, 98 158, 90 158 C82 158, 74 153, 71 141 C67 120, 77 103, 90 83 Z" fill="#05050a" stroke="#ffffff" stroke-width="2.2"/>
              <!-- 내부 순백 균열 코어 -->
              <path d="M90 114 C95 126, 97 137, 94 147 C92.5 152, 91.5 154, 90 154 C88.5 154, 87.5 152, 86 147 C83 137, 85 126, 90 114 Z" fill="#ffffff" opacity="0.92"/>
              <path d="M90 124 C92.5 132, 93 140, 91.5 147 C91 149, 89 149, 88.5 147 C87 140, 87.5 132, 90 124 Z" fill="#05050a"/>
            </g>
          </g>

          <!-- 유리 전면 창살 프레임 -->
          <line x1="56" y1="72" x2="63" y2="174" stroke="#64748b" stroke-width="3.2" stroke-linecap="round"/>
          <line x1="124" y1="72" x2="117" y2="174" stroke="#64748b" stroke-width="3.2" stroke-linecap="round"/>
          <line x1="90" y1="72" x2="90" y2="174" stroke="#334155" stroke-width="1.8" opacity="0.55"/>
          <line x1="59" y1="112" x2="121" y2="112" stroke="#334155" stroke-width="1.3" opacity="0.45"/>

          <!-- 유리 광택 반사 -->
          <line x1="65" y1="82" x2="69" y2="156" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity="0.22"/>

          <!-- 하단 받침 -->
          <path d="M56 174 L124 174 L130 183 L50 183 Z" fill="url(#hubIronGrad)" stroke="#64748b" stroke-width="1.4"/>
          <rect x="58" y="183" width="64" height="8" rx="3" fill="#0f172a" stroke="#475569" stroke-width="1.2"/>
          <path d="M84 191 L96 191 L90 202 Z" fill="#334155"/>
        </svg>
      </div>
    </div>
  `;
}

function buildHubDiffDetailHtml({ account, timeline, selectedDiffId }) {
  const diff = DIFFICULTIES[selectedDiffId] || DIFFICULTIES.jippil;
  const lockInfo = getDifficultyLockStatus(account, diff.id);
  const jeolpilLock = getDifficultyLockStatus(account, 'jeolpil');
  const quote = DIFFICULTY_QUOTES[diff.id] || '';
  const isJeolpil = diff.id === 'jeolpil';

  const jeolpilExtra = isJeolpil
    ? '<div class="hub-diff-extra">🌑 절필 특전: 시작 영웅 & 안전 가옥에서 도감 전투 카드 부여 가능 (딥 트라우마 상태 + 스티그마 1장 동반)</div>'
    : '';

  const timelineWarn = timeline && lockInfo.unlocked
    ? `<div class="hub-diff-warn">⚠️ 새 출정 시 진행 중인 타임라인(${(DIFFICULTIES[timeline.difficultyId] || DIFFICULTIES.jippil).name})이 초기화됩니다.</div>`
    : '';

  return `
    <div class="hub-diff-detail-inner ${isJeolpil ? 'is-jeolpil' : ''}">
      <div class="hub-diff-quote">${quote}</div>
      <div class="hub-diff-meta">
        <div class="hub-diff-meta-title">[${diff.name}]</div>
        <div class="hub-diff-meta-desc">${diff.desc}</div>
        ${jeolpilExtra}
        <div class="hub-diff-meta-sub">
          ${lockInfo.unlocked
            ? `중간보스·잔향 격파 시 <b>아라크네 +1pt</b>, 황궁 솔로몬 격파 시 <b>+2pt</b> (누적 공적: ${account.metaHonors || 0})`
            : `<span class="hub-lock-reason">🔒 잠김 — ${lockInfo.reason}</span>`}
        </div>
      </div>
      ${timelineWarn}
      <div class="hub-diff-actions">
        ${lockInfo.unlocked
          ? `<button class="btn ${isJeolpil ? 'hub-btn-jeolpil' : 'btn-blue'} btn-full" data-action="start-new-timeline">🔥 [${diff.name}] 출정하기 (시작 거점 선택 ▶)</button>`
          : `<button class="btn btn-dark btn-full" disabled style="opacity:0.55;">🔒 해금 조건 미달 — ${lockInfo.reason}</button>`}
        ${account.devMode && !jeolpilLock.unlocked
          ? `<button class="btn btn-dark btn-full" data-action="dev-unlock-difficulties">🧪 [테스트] 퇴고·절필 해금 조건 즉시 충족 (클리어+도감50%)</button>`
          : ''}
        <button class="btn btn-dark btn-full hub-back-btn" data-action="close-hub-diff">← 등불에서 물러나기</button>
      </div>
    </div>
  `;
}

// 등불 클로즈업·난이도 전환 시 전체 재렌더 없이 부드럽게 CSS 애니메이션을 유지하는 부분 갱신 헬퍼
// 등불 클로즈업·난이도 전환 시 전체 재렌더 없이 부드럽게 CSS 애니메이션을 유지하는 부분 갱신 헬퍼
export function isHubJeolpilThemeActive(account) {
  return Boolean(account && account.clears && account.clears.jeolpil > 0 && !account.hubLanternWarm);
}

export function syncHubSceneUi({ account, timeline, selectedDiffId, hubDiffOpen = false }, rootEl = null) {
  const root = rootEl || document.getElementById('app');
  if (!root) return false;
  const sanctuary = root.querySelector('.hub-sanctuary');
  if (!sanctuary) return false;

  const diff = DIFFICULTIES[selectedDiffId] || DIFFICULTIES.jippil;
  sanctuary.dataset.hubDiff = diff.id;
  sanctuary.classList.toggle('is-diff-mode', Boolean(hubDiffOpen));
  sanctuary.classList.toggle('has-jeolpil-clear', isHubJeolpilThemeActive(account));

  sanctuary.querySelectorAll('.hub-diff-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.id === diff.id);
  });

  const detailHost = sanctuary.querySelector('[data-hub-diff-detail="1"]');
  if (detailHost) {
    detailHost.innerHTML = buildHubDiffDetailHtml({ account, timeline, selectedDiffId: diff.id });
  }
  return true;
}


export function renderHubScene({
  account,
  timeline,
  selectedDiffId,
  soundMuted,
  confirmReset = false,
  hubNotice = '',
  hubDiffOpen = false,
}) {
  const jeolpilClearCls = isHubJeolpilThemeActive(account) ? 'has-jeolpil-clear' : '';
  const diff = DIFFICULTIES[selectedDiffId] || DIFFICULTIES.jippil;
  const usedPt = getUsedArachnePoints(account.selectedNodes);
  const capPt = Math.min(MAX_ARACHNE_POINTS, account.arachnePoints);
  const codex = getCodexProgress(account);

  const diffTabs = Object.values(DIFFICULTIES).map((d) => {
    const st = getDifficultyLockStatus(account, d.id);
    return `
      <button class="hub-diff-tab ${d.id === diff.id ? 'active' : ''} ${st.unlocked ? '' : 'locked'} ${d.id === 'jeolpil' ? 'is-jeolpil' : ''}"
              data-action="select-diff" data-id="${d.id}">
        ${st.unlocked ? '' : '🔒'}${d.name}
      </button>
    `;
  }).join('');

  const contDiffName = timeline
    ? (DIFFICULTIES[timeline.difficultyId] || DIFFICULTIES.jippil).name
    : '';

  return `
    <div class="hub-sanctuary ${hubDiffOpen ? 'is-diff-mode' : ''} ${jeolpilClearCls}" data-hub-diff="${diff.id}">
      <div class="hub-util-bar">
        <button class="hub-gear-btn ${account.devMode ? 'has-dev' : ''}" data-action="open-hub-settings" title="설정" aria-label="설정">
          <svg class="hub-gear-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="3.2"/>
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
          </svg>
        </button>
      </div>

      ${hubNotice ? `<div class="draft-done-box" style="margin-bottom:8px;">${hubNotice}</div>` : ''}

      <div class="hub-lantern-stage">
        <div class="hub-title-block">
          <div class="hub-title-crest">✦ LANTERN OF THE GUIDE ✦</div>
          <h1 class="hub-title">길잡이의 등불</h1>
          <p class="hub-subtitle">𝕾𝖎𝖈 𝖙𝖗𝖆𝖓𝖘𝖎𝖙 𝖌𝖑𝖔𝖗𝖎𝖆 𝖒𝖚𝖓𝖉𝖎</p>
        </div>
        ${renderHubLanternSvg()}
        <div class="hub-lantern-speech" data-lantern-speech="1" aria-live="polite">
          <span class="lantern-speech-text"></span><span class="lantern-speech-cursor" aria-hidden="true"></span>
        </div>
      </div>

      <div class="hub-main-panel">
        <div class="hub-cta-stack">
          ${timeline
            ? `
              <button class="hub-cta-btn is-continue" data-action="continue-timeline">
                <span class="hub-cta-main">🕯️ 이어하기</span>
                <span class="hub-cta-sub">${contDiffName} · 남은 회귀 ${timeline.regressionsLeft}회</span>
              </button>
              <button class="hub-cta-btn is-start-sub" data-action="open-hub-diff">
                <span class="hub-cta-main">🔥 새로 시작하기</span>
                <span class="hub-cta-sub">등불을 들여다보고 난이도 선택</span>
              </button>
            `
            : `
              <button class="hub-cta-btn is-start" data-action="open-hub-diff">
                <span class="hub-cta-main">🕯️ 시작하기</span>
                <span class="hub-cta-sub">등불의 불꽃을 깨우고 난이도를 선택합니다</span>
              </button>
            `}
        </div>

        <div class="hub-nav-grid">
          <button class="hub-nav-tile" data-action="open-roster">
            <span class="hub-nav-icon">🛡️</span>
            <b>결사대원 8인</b>
            <small>특성 · 시작 거점</small>
          </button>
          <button class="hub-nav-tile" data-action="open-gloria">
            <span class="hub-nav-icon">🕯️</span>
            <b>글로리아 슬롯</b>
            <small>장착 ${account.equippedGloria.length}/4</small>
          </button>
          <button class="hub-nav-tile" data-action="open-arachne">
            <span class="hub-nav-icon">🕸️</span>
            <b>아라크네 거미줄</b>
            <small>${usedPt}/${capPt}pt (최대 ${MAX_ARACHNE_POINTS})</small>
          </button>
          <button class="hub-nav-tile" data-action="open-codex">
            <span class="hub-nav-icon">📖</span>
            <b>영구 도감</b>
            <small>${codex.found}/${codex.total} (${codex.percent}%)</small>
          </button>
        </div>
      </div>

      <div class="hub-diff-panel">
        <div class="hub-diff-heading">📜 원고의 단계 선택</div>
        <div class="hub-diff-tabs">${diffTabs}</div>
        <div class="hub-diff-detail" data-hub-diff-detail="1">
          ${buildHubDiffDetailHtml({ account, timeline, selectedDiffId: diff.id })}
        </div>
      </div>
    </div>
  `;
}

export function renderHubSettingsModal({
  account,
  soundMuted,
  bgmVolume = 0.45,
  sfxVolume = 0.65,
  confirmReset = false,
}) {
  const bgmPct = Math.round(bgmVolume * 100);
  const sfxPct = Math.round(sfxVolume * 100);
  const hasJeolpilClear = Boolean(account && account.clears && account.clears.jeolpil > 0);
  const useJeolpilTheme = isHubJeolpilThemeActive(account);
  
  const lanternThemeRow = hasJeolpilClear ?
    `
      <div class="settings-row">
        <div class="settings-info">
          <b>로비 등불 & 배경음</b>
          <span>절필 흑염 테마와 기본 노란 등불 전환 (클리어 대사 유지)</span>
        </div>
        <button class="settings-toggle-btn ${useJeolpilTheme ? 'is-on' : ''}" data-action="toggle-hub-lantern-theme">
          ${useJeolpilTheme ? '🖤 흑염 등불' : '🕯️ 노란 등불'}
        </button>
      </div>
    ` :
    '';
  
  return `
    <div class="modal-backdrop" data-action="close-hub-settings">
      <div class="modal-box hub-settings-modal" data-action="modal-stay">
        <div class="modal-header">
          <span>⚙️ 설정</span>
          <button class="btn btn-dark" data-action="close-hub-settings">닫기</button>
        </div>

        <div class="settings-list">
          <div class="settings-sound-box">
            <div class="settings-sound-head">
              <div class="settings-info">
                <b>사운드</b>
                <span>전체 음소거 및 개별 볼륨 조절</span>
              </div>
              <button class="settings-toggle-btn ${soundMuted ? '' : 'is-on'}" data-action="toggle-mute">
                ${soundMuted ? `${icon('sound_off')} 꺼짐` : `${icon('sound_on')} 켜짐`}
              </button>
            </div>

            <div class="volume-slider-group ${soundMuted ? 'is-muted' : ''}">
              <label class="volume-row">
                <div class="volume-row-head">
                  <span>🎵 배경음 (BGM)</span>
                  <b data-volume-label="bgm">${bgmPct}%</b>
                </div>
                <input
                  type="range"
                  class="volume-range"
                  min="0"
                  max="100"
                  step="1"
                  value="${bgmPct}"
                  style="--val:${bgmPct}%;"
                  data-volume-type="bgm"
                />
              </label>

              <label class="volume-row">
                <div class="volume-row-head">
                  <span>🔔 효과음 (SFX)</span>
                  <b data-volume-label="sfx">${sfxPct}%</b>
                </div>
                <input
                  type="range"
                  class="volume-range"
                  min="0"
                  max="100"
                  step="1"
                  value="${sfxPct}"
                  style="--val:${sfxPct}%;"
                  data-volume-type="sfx"
                />
              </label>
            </div>
          </div>

          ${lanternThemeRow}

          <div class="settings-row">
            <div class="settings-info">
              <b>개발자 모드</b>
              <span>맵·전투·난이도 해금 테스트 버튼 표시</span>
            </div>
            <button class="settings-toggle-btn ${account.devMode ? 'is-on' : ''}" data-action="toggle-dev-mode">
              🛠️ ${account.devMode ? 'ON' : 'OFF'}
            </button>
          </div>

          <div class="settings-danger-box">
            <div class="settings-info">
              <b style="color:#fda4af;">데이터 초기화</b>
              <span>영구 도감, 아라크네 포인트, 진행 중인 타임라인이 전부 삭제됩니다.</span>
            </div>
            <button class="btn btn-full settings-reset-btn ${confirmReset ? 'is-confirm' : ''}" data-action="reset-all-saves">
              ${confirmReset ? '⚠️ 정말 전부 초기화할까요? (한 번 더 터치)' : '🗑️ 전체 세이브 초기화'}
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderRosterInfoScene() {
  const cardsHtml = INITIAL_HEROES.map((h) => {
    const zone = START_ZONES.find((z) => z.starterIds.includes(h.id));
    return `
      <div class="web-node">
        <b>${h.name} (HP ${h.maxHp})</b>
        ${h.title}<br>
        <span style="color:#7dd3fc">거점: ${zone ? zone.name : '-'}</span><br>
        <span style="color:#fde68a">★ ${h.passiveDesc}</span>
      </div>
    `;
  }).join('');

  return `
    <div class="top-bar">
      <div class="resources"><span>🛡️ 결사대원 8인 정보</span></div>
      <button class="btn btn-blue" data-action="go-hub">돌아가기</button>
    </div>
    <div class="web-row">${cardsHtml}</div>
  `;
}

export function renderGloriaEditScene({ account, gloriaNotice }) {
  const cardsHtml = ALL_GLORIA_CARDS.map((c) => {
    const equipped = account.equippedGloria.includes(c.id);
    const limitTxt = c.limitType === 'turn' ? `턴당 ${c.limitMax}회` : c.limitType === 'combat' ? `전투당 ${c.limitMax}회` : '제한 없음';
    return `
      <button class="web-node ${equipped ? 'active' : ''}" data-action="toggle-gloria" data-id="${c.id}">
        <b>${equipped ? '✅ ' : ''}🔥${c.cost} ${c.name} (${limitTxt})</b>${c.desc}
      </button>
    `;
  }).join('');

  return `
    <div class="top-bar">
      <div class="resources"><span>🕯️ 글로리아 희망 슬롯</span><span class="hope">${account.equippedGloria.length}/4</span></div>
      <button class="btn btn-blue" data-action="go-hub">완료</button>
    </div>
    <div class="log-box">${gloriaNotice}</div>
    <div class="web-row">${cardsHtml}</div>
  `;
}

export function renderArachneScene({ account, webNotice, selectedWebNodeId = null }) {
  const usedPt = getUsedArachnePoints(account.selectedNodes);
  const cap = Math.min(MAX_ARACHNE_POINTS, account.arachnePoints);
  const remainPt = Math.max(0, cap - usedPt);
  const activeSet = new Set(account.selectedNodes);
  activeSet.add('root');

  const nodeMap = new Map(ALL_ARACHNE_NODES.map((n) => [n.id, n]));
  const getPos = (id) => (id === 'root' ? ARACHNE_CENTER : nodeMap.get(id));

  // 배경 동심원 거미줄 & 방사형 보조선
  const rings = [110, 194, 276, 326];
  const bgRingsSvg = rings.map((r) => `
    <circle cx="${ARACHNE_CENTER.x}" cy="${ARACHNE_CENTER.y}" r="${r}" class="web-silk-ring"/>
  `).join('');

  const edgesSvg = ARACHNE_EDGES.map(([aId, bId]) => {
    const a = getPos(aId);
    const b = getPos(bId);
    if (!a || !b) return '';
    const aOn = activeSet.has(aId);
    const bOn = activeSet.has(bId);
    const nodeColor = (bId !== 'root' && nodeMap.get(bId)?.color) || (aId !== 'root' && nodeMap.get(aId)?.color) || '#facc15';
    const cls = aOn && bOn ? 'edge-active' : (aOn || bOn) ? 'edge-avail' : 'edge-locked';
    return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="web-edge ${cls}" style="--edge-color:${nodeColor};"/>`;
  }).join('');

  const focusNode = nodeMap.get(selectedWebNodeId) || ALL_ARACHNE_NODES[0];

  const nodesHtml = ALL_ARACHNE_NODES.map((n) => {
    const isActive = account.selectedNodes.includes(n.id);
    const isAvail = !isActive && isArachneNodeReachable(account.selectedNodes, n.id);
    const canAfford = isAvail && remainPt >= n.cost;
    const isFocused = focusNode && focusNode.id === n.id;

    const cls = [
      'web-orb',
      n.isKeystone ? 'is-keystone' : '',
      isActive ? 'is-active' : canAfford ? 'is-avail' : isAvail ? 'is-short' : 'is-locked',
      isFocused ? 'is-focused' : '',
    ].join(' ');

    return `
         <button class="${cls}" style="left:${n.x}px; top:${n.y}px; --node-color:${n.color};"
              data-action="focus-web-node" data-id="${n.id}" title="${n.label}">
        ${renderArachneIcon(n.id, n.icon, n.isKeystone ? 'keystone' : 'orb')}
        <span class="orb-cost">${isActive ? '✓' : n.cost}</span>
      </button>
    `;
  }).join('');

  // 방향 라벨 (4방위 + 4대각선)
    const dirLabelsHtml = `
    <div class="web-dir-tag" style="left:340px; top:14px; color:#fb7185;">⚔️ 투지</div>
    <div class="web-dir-tag" style="left:618px; top:290px; color:#facc15;">💙 의지</div>
    <div class="web-dir-tag" style="left:340px; top:666px; color:#38bdf8;">👁️ 통찰</div>
    <div class="web-dir-tag" style="left:62px;  top:290px; color:#c084fc;">🕸️ 기억</div>
    <div class="web-dir-tag diag" style="left:618px; top:56px;  color:#fb923c;">🔥 맹세</div>
    <div class="web-dir-tag diag" style="left:618px; top:626px; color:#2dd4bf;">💠 예지</div>
    <div class="web-dir-tag diag" style="left:62px;  top:626px; color:#818cf8;">🧭 탐색</div>
    <div class="web-dir-tag diag" style="left:62px;  top:56px;  color:#e879f9;">🩸 집념</div>
  `;


  // 하단 선택 노드 상세 인스펙터
  const fActive = focusNode && account.selectedNodes.includes(focusNode.id);
  const fReach = focusNode && isArachneNodeReachable(account.selectedNodes, focusNode.id);
  const fCanBuy = focusNode && !fActive && fReach && remainPt >= focusNode.cost;

  let inspectorBtn = '';
  if (focusNode) {
    if (fActive) {
      inspectorBtn = `<button class="btn btn-dark" data-action="toggle-web" data-id="${focusNode.id}" style="border:1px solid #fb7185; color:#fda4af;">✕ 해제 (+${focusNode.cost}pt 반환)</button>`;
    } else if (fCanBuy) {
      inspectorBtn = `<button class="btn btn-gold" data-action="toggle-web" data-id="${focusNode.id}">✨ 활성화 (-${focusNode.cost}pt)</button>`;
    } else if (!fReach) {
      inspectorBtn = `<button class="btn btn-dark" disabled style="opacity:0.55;">🔒 인접 노드 필요</button>`;
    } else {
      inspectorBtn = `<button class="btn btn-dark" disabled style="opacity:0.55;">포인트 부족 (${focusNode.cost}pt 필요)</button>`;
    }
  }

  return `
        <div class="top-bar web-top-bar">
      <div class="resources web-resources">
        <span>🕸️ 아라크네의 거미줄</span>
        <span class="hope">잔여 ${remainPt}pt (${usedPt}/${cap}pt · 최대 ${MAX_ARACHNE_POINTS}pt)</span>
      </div>
      <div class="web-top-actions">
        <button class="btn btn-dark" data-action="reset-web">초기화</button>
        <button class="btn btn-blue" data-action="go-hub">완료</button>
      </div>
    </div>

    ${account.devMode ? `
      <div class="map-tools" style="margin-bottom:6px;">
        <button class="btn btn-dark" data-action="dev-add-arachne" data-id="10">🧪 포인트 +10pt</button>
        <button class="btn btn-dark" data-action="dev-add-arachne" data-id="max">🧪 전체 오픈 포인트 (${MAX_ARACHNE_POINTS}pt)</button>
      </div>
    ` : ''}

    <div class="log-box" style="margin-bottom:6px;">
      ${webNotice} (활성 ${account.selectedNodes.length}/${ALL_ARACHNE_NODES.length}노드 · 드래그로 8방향 탐색 / 노드 재터치로 즉시 토글)
    </div>

    <div class="web-viewport">
      <div class="web-canvas" style="width:${ARACHNE_STAGE_SIZE}px; height:${ARACHNE_STAGE_SIZE}px;">
        <svg class="web-svg" viewBox="0 0 ${ARACHNE_STAGE_SIZE} ${ARACHNE_STAGE_SIZE}" aria-hidden="true">
          ${bgRingsSvg}
          ${edgesSvg}
        </svg>
        ${dirLabelsHtml}
                <div class="web-core" style="left:${ARACHNE_CENTER.x}px; top:${ARACHNE_CENTER.y}px;">
          ${renderArachneIcon('root', '🕯️', 'core')}
        </div>
        ${nodesHtml}
      </div>
    </div>

        ${focusNode ? `
      <div class="web-inspector" style="border-color:${focusNode.color};">
        <div class="web-inspector-head">
          <div class="web-inspector-title">
            <span class="web-tree-pill" style="color:${focusNode.color}; border-color:${focusNode.color};">${focusNode.treeName}</span>
            ${renderArachneIcon(focusNode.id, focusNode.icon, 'inline')}
            <b>${focusNode.label}</b>
            ${focusNode.isKeystone ? '<span class="mini-tag">핵심</span>' : ''}
          </div>
          <span class="hope" style="flex-shrink:0; white-space:nowrap;">${focusNode.cost}pt</span>
        </div>
        <div class="web-inspector-desc">${focusNode.desc}</div>
        <div class="web-inspector-actions">
          <span style="font-size:0.7rem; color:${fActive ? '#6ee7b7' : fReach ? '#fde68a' : '#94a3b8'};">
            ${fActive ? '✅ 활성화됨' : fReach ? '🔓 활성화 가능' : '🔒 중앙과 연결 필요'}
          </span>
          ${inspectorBtn}
        </div>
      </div>
    ` : ''}
  `;
}

export function renderCodexScene({ account, codexTab = 'events' }) {
  const enc = account.encyclopedia;
  const allEnemies = getAllEnemyCatalog();
  const allSkills = getAllSkillCatalog();
  const codex = getCodexProgress(account);

    const evCount = ENCOUNTERS.filter((ev) => Boolean(enc.events[ev.id])).length;
  const enCount = allEnemies.filter((e) => Boolean(enc.enemies[e.id])).length;
  const skCount = allSkills.filter((c) => Boolean(enc.skills[c.id])).length;
  const rlCount = ALL_RELICS.filter((r) => Boolean(enc.relics[r.id])).length;

  const tabsHtml = `
    <div class="codex-tabs">
      <button class="codex-tab ${codexTab === 'events' ? 'active' : ''}" data-action="codex-tab" data-id="events">📜 사건 (${evCount}/${ENCOUNTERS.length})</button>
      <button class="codex-tab ${codexTab === 'enemies' ? 'active' : ''}" data-action="codex-tab" data-id="enemies">👹 적 (${enCount}/${allEnemies.length})</button>
      <button class="codex-tab ${codexTab === 'skills' ? 'active' : ''}" data-action="codex-tab" data-id="skills">🃏 스킬 (${skCount}/${allSkills.length})</button>
      <button class="codex-tab ${codexTab === 'relics' ? 'active' : ''}" data-action="codex-tab" data-id="relics">🏺 유물 (${rlCount}/${ALL_RELICS.length})</button>
    </div>
  `;

  let bodyHtml = '';
  if (codexTab === 'events') {
    bodyHtml = ENCOUNTERS.map((ev) => {
      const rec = enc.events[ev.id];
      return `
        <div class="panel-box">
          <div class="panel-title">${TIER_BADGE[ev.tier]} ${rec ? `✅ ${ev.title}` : '❓ 미발견 사건'}</div>
          <div class="panel-desc">${rec ? `조우 ${rec.seenCount}회 · 최근 결과: ${rec.lastResult}` : '사건 노드에서 탐색하면 기록됩니다.'}</div>
        </div>
      `;
    }).join('');
  } else if (codexTab === 'enemies') {
    bodyHtml = `<div class="codex-grid">${allEnemies.map((e) => {
      const found = Boolean(enc.enemies[e.id]);
      const skillNames = Array.isArray(e.skills) && e.skills.length > 0
        ? e.skills.map((s) => s.name).join(' · ')
        : (e.intent ? e.intent.name : '-');
      const passiveNames = Array.isArray(e.passives) && e.passives.length > 0
        ? `<div style="color:#fde68a; margin-top:2px;">★ ${e.passives.map((p) => p.name).join(', ')}</div>`
        : '';
      return `
        <div class="codex-item ${found ? '' : 'locked'}">
          <b>${found ? e.name : '❓ 미조우 적'}</b>
          <div>${found ? `기본 HP ${e.maxHp} · 패턴: ${skillNames}` : '전투에서 조우하면 기록됩니다.'}</div>
          ${found ? passiveNames : ''}
        </div>
      `;
    }).join('')}</div>`;
  } else if (codexTab === 'skills') {
    bodyHtml = `<div class="codex-grid">${allSkills.map((c) => {
      const found = Boolean(enc.skills[c.id]);
      return `
        <div class="codex-item ${found ? '' : 'locked'}">
          <b>${found ? `[${c.cost}] ${c.name}` : '❓ 미획득 스킬'}</b>
          <div style="color:#93c5fd">${c.ownerLabel}</div>
          <div>${found ? c.desc : '출정 또는 전투 보상으로 획득 시 기록됩니다.'}</div>
        </div>
      `;
    }).join('')}</div>`;
  } else if (codexTab === 'relics') {
    bodyHtml = `<div class="codex-grid">${ALL_RELICS.map((r) => {
      const found = Boolean(enc.relics[r.id]);
      return `
        <div class="codex-item ${found ? '' : 'locked'}">
          <b>${found ? `${r.icon} ${r.name}` : '❓ 미발견 유물'}</b>
          <div>${found ? r.desc : '정예·중간보스·잔향 보상으로 획득 시 기록됩니다.'}</div>
        </div>
      `;
    }).join('')}</div>`;
  }

  return `
    <div class="top-bar">
      <div class="resources"><span>📖 영구 도감 (${codex.percent}%)</span></div>
      <button class="btn btn-blue" data-action="go-hub">돌아가기</button>
    </div>
    ${tabsHtml}
    ${bodyHtml}
  `;
}