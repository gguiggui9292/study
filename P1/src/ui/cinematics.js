import { playBgm, playSfx } from '../engine/soundManager.js';
import {
  preloadCombatSprites,
  applySpritePose,
  renderMiniPortrait,
  renderSolomonIntroArt,
} from './sprites.js';

const LOADING_TIPS = [
  { tag: '전투 팁', text: '💨 [회피]는 단일 공격을 완전히 피하고 광역 피해는 절반으로 줄이지만, 새 턴이 시작되면 사라집니다.' },
  { tag: '전투 팁', text: '🔰 [절대방어]는 턴이 지나도 유지되며, 광역 공격까지 포함해 다음 공격 1회를 완전히 무효화합니다.' },
  { tag: '전투 팁', text: '📌 [보존] 카드는 턴 종료 시 버려지지 않습니다. ⏳ [축적] 카드는 손패에 묵혀둘수록 위력이 강해집니다.' },
  { tag: '전투 팁', text: '💫 기절한 적은 아군이 행동할 때 카운트 대신 기절 수치가 줄어듭니다. 단, 솔로몬은 기절에 완전 면역입니다.' },
  { tag: '전투 팁', text: '🕶️ [맹목] 상태에서는 패의 카드 내용과 비용이 가려지지만, 스티그마·패닉·기절 카드는 그대로 드러납니다.' },
  { tag: '전투 팁', text: '적의 연타 공격은 타수마다 회피와 절대방어를 따로 소모합니다. 전 타수를 막아내면 침식과 상태이상도 차단됩니다.' },
  { tag: '전투 팁', text: '보호막으로 체력 피해를 0으로 막아내면 [완전 방어]가 되어 받는 침식이 절반으로 줄어듭니다.' },
  { tag: '정신력', text: '침식이 50에 도달하면 임계점이 잠겨 일반 정화로 50 아래로 낮출 수 없습니다. 피데스 각성이나 이끄는 빛으로 돌파하세요.' },
  { tag: '정신력', text: '체력이 0이 되어도 [빈사] 상태에서는 현재 정신력 수치(%)만큼 생존 확률이 남습니다.' },
  { tag: '피데스', text: '피데스 각성 진행도는 시련 달성·빈사 생존·고유 조언 해금·안전 가옥 교류로 쌓이며, 회귀 시 선택한 1인의 기록만 계승됩니다.' },
  { tag: '탐험 팁', text: 'D-DAY가 지나기 전 수도 곳곳을 배회하는 동료를 합류시키세요. 구출하지 못한 동료는 침식된 [잔향]으로 변합니다.' },
  { tag: '탐험 팁', text: '황궁 성채 좌우의 [결계장치]와 [정화첨탑]을 가동하면 중간보스와 솔로몬 최종전의 압박을 크게 줄일 수 있습니다.' },
  { tag: '황궁 공략', text: '솔로몬 3페이즈 시작 시 검은 사슬이 글로리아 슬롯을 봉인합니다. 전멸기 [심판의 날]을 파훼하면 3턴간 봉인이 풀립니다.' },
  { tag: '메타 성장', text: '중간보스·잔향·솔로몬을 격파하면 아라크네 포인트를 얻어 다음 출정에서 더 깊은 거미줄 노드를 열 수 있습니다.' },
  { tag: '기록', text: '“불꽃이 꺼지지 않는 한, 지워진 문장도 다시 써 내려갈 수 있다.”' },
  { tag: '기록', text: '“회귀는 구원이 아니다. 다만 잊지 않기 위해 찢어진 페이지를 다시 꿰매는 일일 뿐.”' },
  { tag: '기록', text: '“수도 중앙의 황궁에는 72악마의 결계와 심판자의 시선이 머물고 있다.”' },
  { tag: '기록', text: '“어둠이 짙을수록 등불의 빛은 선명해진다. 설령 그 불꽃이 검게 타오를지라도.”' },
];

let lastLoadingTipIdx = -1;

// main.js에서 주입받는 런타임 훅 (순환 참조 방지)
const hooks = {
  render: () => {},
  setBusy: () => {},
  isWipePending: () => false,
  isPartyWiped: () => false,
  onErosionWipe: () => {},
  flushDdayBanner: () => {},
  setPendingBannerDelay: () => {},
  consumePendingBannerDelay: () => 0,
  clearCombatBannerFx: () => {},
};

export function configureCinematics(nextHooks = {}) {
  Object.assign(hooks, nextHooks);
}

function pickRandomLoadingTip() {
  if (LOADING_TIPS.length === 0) return { tag: 'TIP', text: '등불을 밝히는 중...' };
  let idx = Math.floor(Math.random() * LOADING_TIPS.length);
  if (LOADING_TIPS.length > 1 && idx === lastLoadingTipIdx) {
    idx = (idx + 1 + Math.floor(Math.random() * (LOADING_TIPS.length - 1))) % LOADING_TIPS.length;
  }
  lastLoadingTipIdx = idx;
  return LOADING_TIPS[idx];
}

function buildSolomonEmbersHtml(count = 28) {
  const kinds = ['is-ember', 'is-orange', 'is-gold', 'is-ember', 'is-hot'];
  let html = '';
  for (let i = 0; i < count; i++) {
    const x = ((i * 37 + 5) % 96) + 2;
    const drift = ((i % 7) - 3) * 14;
    const size = (2 + (i % 4) * 0.85).toFixed(2);
    const dur = (3.4 + (i % 6) * 0.75).toFixed(2);
    const delay = (-((i * 0.63) % 5.2)).toFixed(2);
    const kind = kinds[i % kinds.length];
    html += `<span class="sol-ember ${kind}" style="--x:${x}%;--drift:${drift}px;--size:${size}px;--dur:${dur}s;--delay:${delay}s;"></span>`;
  }
  return html;
}

// 1. 솔로몬 전투 중 상시 불티 상승 & 어두운 배경 분위기 관리
export function syncSolomonAmbientMist(active) {
  let mistEl = document.getElementById('solomon-ambient-mist');

  if (active) {
    if (!mistEl) {
      mistEl = document.createElement('div');
      mistEl.id = 'solomon-ambient-mist';
      mistEl.className = 'solomon-ambient-mist';
      mistEl.setAttribute('aria-hidden', 'true');
      mistEl.innerHTML = `
        <div class="sol-mist-bg"></div>
        <div class="sol-mist-edges">
          <div class="sol-vignette-frame"></div>
          <div class="sol-ember-field">${buildSolomonEmbersHtml(30)}</div>
        </div>
      `;
      document.body.appendChild(mistEl);
      requestAnimationFrame(() => mistEl.classList.add('is-active'));
    } else {
      mistEl.classList.remove('is-exiting');
      mistEl.classList.add('is-active');
    }
  } else if (mistEl && !mistEl.classList.contains('is-exiting')) {
    mistEl.classList.remove('is-active');
    mistEl.classList.add('is-exiting');
    setTimeout(() => {
      if (mistEl.isConnected && mistEl.classList.contains('is-exiting')) {
        mistEl.remove();
      }
    }, 520);
  }
}

// 2. 솔로몬 조우 특수 연출: 완전 암전 → (스탠딩 있으면 하강) → 보스 배너 → 불티 & UI 페이드인
export function playSolomonIntroCinematic(onEnterCombat, onAfterReveal = null) {
  hooks.setBusy(true);
  document.querySelectorAll('.solomon-intro-overlay, .screen-fade-curtain, .turn-banner-overlay').forEach((n) => n.remove());

  const artHtml = renderSolomonIntroArt();
  const hasArt = Boolean(artHtml);

  const overlay = document.createElement('div');
  overlay.className = `solomon-intro-overlay ${hasArt ? 'has-art' : 'no-art'}`;
  overlay.innerHTML = `
    <div class="sol-intro-backdrop"></div>
    <div class="sol-intro-embers" aria-hidden="true">${buildSolomonEmbersHtml(36)}</div>
    <div class="sol-intro-stage">
      <div class="sol-intro-halo" aria-hidden="true"></div>
      ${hasArt ? `<div class="sol-intro-art-wrap">${artHtml}</div>` : ''}
      <div class="sol-intro-banner">
        <div class="sol-intro-line"></div>
        <div class="sol-intro-kicker">✦ THE SOVEREIGN OF ORDER ✦</div>
        <div class="sol-intro-title">심판자 솔로몬</div>
        <div class="sol-intro-sub">황궁 최종 결전 · 72악마의 주인</div>
        <div class="sol-intro-line"></div>
      </div>
      <div class="sol-intro-skip">화면을 터치하면 건너뜁니다</div>
    </div>
  `;
  document.body.appendChild(overlay);

  const timers = [];
  let stage = 'intro'; // intro | reveal | done

  const schedule = (fn, ms) => {
    const id = setTimeout(fn, ms);
    timers.push(id);
    return id;
  };

  const triggerReveal = (isSkip = false) => {
    if (stage !== 'intro') return;
    stage = 'reveal';
    timers.forEach((id) => clearTimeout(id));
    timers.length = 0;

    overlay.classList.add('is-closing-stage');

    const renderDelay = isSkip ? 140 : 280;
    const revealDelay = isSkip ? 220 : 380;
    const endDelay = isSkip ? 560 : 940;

    schedule(() => {
      if (onEnterCombat) onEnterCombat();
      hooks.clearCombatBannerFx();
      hooks.render();
    }, renderDelay);

    schedule(() => {
      overlay.classList.add('is-revealing');
    }, revealDelay);

    schedule(() => {
      stage = 'done';
      overlay.remove();
      if (!hooks.isWipePending()) hooks.setBusy(false);
      if (onAfterReveal) onAfterReveal();
    }, endDelay);
  };

  requestAnimationFrame(() => {
    overlay.classList.add('is-blackout');
  });

    schedule(() => {
    playBgm('solomon');
    playSfx('flame');
    overlay.classList.add('is-descending');
  }, 320);

  schedule(() => {
    overlay.classList.add('is-banner');
    playSfx('crit');
  }, hasArt ? 1080 : 480);

  schedule(() => {
    triggerReveal(false);
  }, hasArt ? 2420 : 1850);

  overlay.addEventListener('click', () => {
    if (stage === 'intro') triggerReveal(true);
  });
}

// 3. 중앙 턴 / 페이즈 / D-DAY 배너
export function showTurnBanner(title, subtitle = '', kind = 'turn', delayMs = 0) {
  const duration = kind.startsWith('dday') ? 1750 : 1250;
  setTimeout(() => {
    document.querySelectorAll('.turn-banner-overlay').forEach((n) => n.remove());
    const overlay = document.createElement('div');
    overlay.className = `turn-banner-overlay kind-${kind}`;
    overlay.innerHTML = `
      <div class="turn-banner-bar">
        <div class="turn-banner-title">${title}</div>
        ${subtitle ? `<div class="turn-banner-sub">${subtitle}</div>` : ''}
      </div>
    `;
    document.body.appendChild(overlay);
    setTimeout(() => overlay.remove(), duration);
  }, delayMs);
}

// 4. 침식 파도 강제 후퇴 시 좌측에서 검은 안개가 밀려와 덮었다가 걷히는 연출
export function playErosionWaveCinematic(waveInfo, onMidpoint, onAfterClear = null) {
  hooks.setBusy(true);
  document.querySelectorAll('.erosion-wave-overlay').forEach((n) => n.remove());

  const overlay = document.createElement('div');
  overlay.className = 'erosion-wave-overlay';
  overlay.innerHTML = `
    <div class="erosion-fog-stage" aria-hidden="true">
      <div class="erosion-fog-sheet layer-base">
        <span class="fog-billow b-lead-1"></span>
        <span class="fog-billow b-lead-2"></span>
        <span class="fog-billow b-lead-3"></span>
        <span class="fog-billow b-trail-1"></span>
        <span class="fog-billow b-trail-2"></span>
      </div>
      <div class="erosion-fog-sheet layer-mist">
        <span class="fog-billow b-mist-1"></span>
        <span class="fog-billow b-mist-2"></span>
        <span class="fog-billow b-mist-3"></span>
      </div>
    </div>
    <div class="erosion-wave-text">
      <div class="erosion-wave-title">${waveInfo.title || '침식 파도'}</div>
      <div class="erosion-wave-sub">${waveInfo.subtitle || '검은 안개가 외곽을 집어삼킵니다...'}</div>
    </div>
  `;
  document.body.appendChild(overlay);

  requestAnimationFrame(() => {
    overlay.classList.add('is-engulfing');
    playSfx('erosion_wave');
  });

  setTimeout(() => {
    if (onMidpoint) onMidpoint();

    if (hooks.isPartyWiped()) {
      setTimeout(() => {
        overlay.classList.add('is-clearing');
        setTimeout(() => overlay.remove(), 520);
        hooks.onErosionWipe();
      }, 540);
      return;
    }

    setTimeout(() => {
      overlay.classList.add('is-clearing');
      setTimeout(() => {
        overlay.remove();
        if (!hooks.isWipePending()) hooks.setBusy(false);
        if (onAfterClear) onAfterClear();
        else hooks.flushDdayBanner(100);
      }, 720);
    }, 780);
  }, 620);
}

// 5. 전투 중 FX 큐 재생 (사슬 봉인/해제 · 사망 유예 · 피해 팝업 · 포즈 · 배너)
// fxQueue 팝업 묶음에서 가장 우선순위 높은 전투 효과음 1개 선택
function pickCombatFxSfx(floats) {
  if (!Array.isArray(floats) || floats.length === 0) return null;
  const isNullifyPop = (fx) => fx.kind === 'awaken' && String(fx.text || '').includes('절대방어');

  if (floats.some((fx) => fx.kind === 'awaken' && !isNullifyPop(fx))) return 'awaken';
  if (floats.some((fx) => fx.kind === 'crit')) return 'crit';
  if (floats.some((fx) => fx.kind === 'dmg')) return 'hit';
  if (floats.some((fx) => fx.kind === 'san-dmg')) return 'fail';
  if (floats.some((fx) => fx.kind === 'heal' || fx.kind === 'san')) return 'heal';
  if (floats.some((fx) => fx.kind === 'shield' || isNullifyPop(fx))) return 'shield';
  return null;
}

export function playCombatFx(rootEl, combat) {
  if (!combat) return;
  preloadCombatSprites(combat);
  if (!Array.isArray(combat.fxQueue) || combat.fxQueue.length === 0) return;

  const queue = combat.fxQueue.splice(0, combat.fxQueue.length);
  const floats = queue.filter((fx) => !fx.type || fx.type === 'float');
  const poses = queue.filter((fx) => fx.type === 'pose');
  const banners = queue.filter((fx) => fx.type === 'banner');
  const deaths = queue.filter((fx) => fx.type === 'death');
  const gloriaChains = queue.filter((fx) => fx.type === 'gloriaChain');

  gloriaChains.forEach((fx) => {
    const wrap = rootEl.querySelector('[data-gloria-wrap="1"]');
    if (!wrap) return;

    if (fx.action === 'seal') {
      wrap.classList.remove('fx-chain-sealing');
      void wrap.offsetWidth;
      wrap.classList.add('fx-chain-sealing');
      playSfx('chain_seal');
      setTimeout(() => {
        if (wrap.isConnected) wrap.classList.remove('fx-chain-sealing');
      }, 760);
    } else if (fx.action === 'break') {
      wrap.querySelectorAll('.gloria-chain-break-fx').forEach((n) => n.remove());
      const breakEl = document.createElement('div');
      breakEl.className = 'gloria-chain-break-fx';
      breakEl.setAttribute('aria-hidden', 'true');
      breakEl.innerHTML = `
        <div class="chain-light-flash"></div>
        <div class="chain-light-rays"></div>
        <svg class="chain-break-svg" viewBox="0 0 420 130" preserveAspectRatio="none">
          <g class="chain-half-left">
            <line x1="-10" y1="10" x2="205" y2="63" stroke="#090a10" stroke-width="11" stroke-dasharray="14 7" stroke-linecap="round"/>
            <line x1="-10" y1="10" x2="205" y2="63" stroke="#475569" stroke-width="6" stroke-dasharray="14 7" stroke-linecap="round"/>
            <line x1="-10" y1="120" x2="205" y2="67" stroke="#090a10" stroke-width="11" stroke-dasharray="14 7" stroke-linecap="round"/>
            <line x1="-10" y1="120" x2="205" y2="67" stroke="#475569" stroke-width="6" stroke-dasharray="14 7" stroke-linecap="round"/>
          </g>
          <g class="chain-half-right">
            <line x1="215" y1="63" x2="430" y2="10" stroke="#090a10" stroke-width="11" stroke-dasharray="14 7" stroke-linecap="round"/>
            <line x1="215" y1="63" x2="430" y2="10" stroke="#475569" stroke-width="6" stroke-dasharray="14 7" stroke-linecap="round"/>
            <line x1="215" y1="67" x2="430" y2="120" stroke="#090a10" stroke-width="11" stroke-dasharray="14 7" stroke-linecap="round"/>
            <line x1="215" y1="67" x2="430" y2="120" stroke="#475569" stroke-width="6" stroke-dasharray="14 7" stroke-linecap="round"/>
          </g>
        </svg>
        <div class="chain-break-label">✨ 봉인 해제!</div>
      `;
      wrap.appendChild(breakEl);
      playSfx('chain_break');
      setTimeout(() => {
        if (breakEl.isConnected) breakEl.remove();
      }, 950);
    }
  });

  deaths.forEach((fx) => {
    const key = `${fx.targetType}_${fx.id}`;
    const el = rootEl.querySelector(`[data-entity-id="${key}"]`);
    if (!el) return;

    el.classList.remove('dead');
    el.classList.add('fx-dying');
    if (fx.reason === 'corrupted') el.classList.add('fx-corrupting');

    setTimeout(() => {
      if (!el.isConnected) return;
      el.classList.remove('fx-dying', 'fx-corrupting');
      el.classList.add('fx-death-fade', 'dead');
    }, 540);
  });

  const perTargetCount = {};
  floats.forEach((fx) => {
    const key = `${fx.targetType}_${fx.id}`;
    const el = rootEl.querySelector(`[data-entity-id="${key}"]`);
    if (!el) return;

    const seq = perTargetCount[key] || 0;
    perTargetCount[key] = seq + 1;

    if (fx.shake && seq === 0) {
      const cls = fx.kind === 'awaken' ? 'fx-awaken-flash' : 'fx-shake';
      el.classList.add(cls);
      setTimeout(() => el.classList.remove(cls), 500);
    }

    const pop = document.createElement('div');
    pop.className = `fx-float fx-${fx.kind}`;
    pop.textContent = fx.text;
    pop.style.top = `${16 - seq * 10}%`;
    pop.style.animationDelay = `${seq * 95}ms`;
    el.appendChild(pop);
    setTimeout(() => pop.remove(), 950 + seq * 95);
  });

  if (gloriaChains.length === 0) {
    const combatSfx = pickCombatFxSfx(floats);
    if (combatSfx) setTimeout(() => playSfx(combatSfx), 70);
  }

  const poseStepByEntity = {};
  poses.forEach((fx) => {
    const key = `${fx.targetType}_${fx.id}`;
    const el = rootEl.querySelector(`[data-entity-id="${key}"]`);
    if (!el) return;

    const step = poseStepByEntity[key] || 0;
    poseStepByEntity[key] = step + 1;
    const delay = step * 240;

    if (delay === 0) applySpritePose(el, fx.pose, 380);
    else setTimeout(() => applySpritePose(el, fx.pose, 380), delay);
  });

  if (banners.length > 0) {
    const latest = banners[banners.length - 1];
    const hasActionFx = floats.length > 0 || poses.length > 0;
    let bannerDelay = 60;
    if (latest.kind === 'victory') bannerDelay = deaths.length > 0 ? 520 : hasActionFx ? 260 : 80;
    else if (latest.kind === 'turn' && latest.title !== 'TURN 1' && hasActionFx) bannerDelay = 360;
    bannerDelay += hooks.consumePendingBannerDelay();
    showTurnBanner(latest.title, latest.subtitle, latest.kind, bannerDelay);
  }
}

// 6. 전멸 유리 파쇄 시네마틱
export function playWipeCinematic({ subtitle, logs, heroes = [], regressionsLeft = 0, onSwapScene, onFinish }) {
  document.querySelectorAll('.wipe-cinematic-overlay').forEach((n) => n.remove());

  const hasRegress = regressionsLeft > 0;
  const btnLabel = hasRegress
    ? `🕯️ 확인 — 회귀 선택으로 (잔여 ${regressionsLeft}회) ▶`
    : '💀 확인 — 등불의 최후 보기 ▶';

  const heroFateHtml = heroes.map((h) => `
    <span class="wipe-hero-pill ${h.corrupted ? 'is-corrupt' : 'is-dead'}">
      ${h.corrupted ? '🟣' : '💀'} ${h.name} (${h.corrupted ? '완전 침식' : '사망'})
    </span>
  `).join('');

  const logsHtml = logs.length > 0
    ? logs.map((line) => `<div class="wipe-log-line">${line}</div>`).join('')
    : '<div class="wipe-log-line">마지막 결사대원의 신호가 끊겼습니다.</div>';

  const shards = [
    { clip: 'polygon(50% 50%, 0% 0%, 42% 0%)',      tx: '-46px', ty: '-54px', rot: '-26deg', d: '0ms' },
    { clip: 'polygon(50% 50%, 42% 0%, 78% 0%)',     tx: '18px',  ty: '-62px', rot: '18deg',  d: '20ms' },
    { clip: 'polygon(50% 50%, 78% 0%, 100% 24%)',   tx: '64px',  ty: '-36px', rot: '32deg',  d: '10ms' },
    { clip: 'polygon(50% 50%, 100% 24%, 100% 62%)', tx: '72px',  ty: '12px',  rot: '24deg',  d: '35ms' },
    { clip: 'polygon(50% 50%, 100% 62%, 82% 100%)', tx: '58px',  ty: '66px',  rot: '34deg',  d: '15ms' },
    { clip: 'polygon(50% 50%, 82% 100%, 44% 100%)', tx: '12px',  ty: '78px',  rot: '-14deg', d: '30ms' },
    { clip: 'polygon(50% 50%, 44% 100%, 10% 100%)', tx: '-34px', ty: '74px',  rot: '-28deg', d: '25ms' },
    { clip: 'polygon(50% 50%, 10% 100%, 0% 68%)',   tx: '-68px', ty: '48px',  rot: '-36deg', d: '5ms' },
    { clip: 'polygon(50% 50%, 0% 68%, 0% 30%)',     tx: '-74px', ty: '-4px',  rot: '-22deg', d: '40ms' },
    { clip: 'polygon(50% 50%, 0% 30%, 0% 0%)',      tx: '-60px', ty: '-44px', rot: '-18deg', d: '15ms' },
  ];

  const shardsHtml = shards.map((s) => `
    <div class="glass-shard"
         style="clip-path:${s.clip}; --tx:${s.tx}; --ty:${s.ty}; --rot:${s.rot}; --delay:${s.d};">
    </div>
  `).join('');

  const overlay = document.createElement('div');
  overlay.className = 'wipe-cinematic-overlay';
  overlay.innerHTML = `
    <div class="wipe-glass-stage" aria-hidden="true">
      <div class="wipe-impact-flash"></div>
      <div class="glass-shards-wrap">${shardsHtml}</div>
      <svg class="glass-crack-svg" viewBox="0 0 400 700" preserveAspectRatio="none">
        <g class="crack-main" fill="none" stroke="rgba(241,245,249,0.92)" stroke-linecap="round">
          <path d="M200 350 L152 260 L118 168 L62 60" stroke-width="2.6"/>
          <path d="M200 350 L248 256 L296 174 L352 46" stroke-width="2.4"/>
          <path d="M200 350 L282 326 L362 288 L400 250" stroke-width="2.2"/>
          <path d="M200 350 L276 418 L342 520 L396 640" stroke-width="2.6"/>
          <path d="M200 350 L182 456 L196 564 L164 694" stroke-width="2.2"/>
          <path d="M200 350 L122 414 L64 510 L10 628" stroke-width="2.5"/>
          <path d="M200 350 L104 332 L38 308 L0 264" stroke-width="2.1"/>
        </g>
        <g class="crack-web" fill="none" stroke="rgba(226,232,240,0.62)" stroke-width="1.3">
          <path d="M152 260 L204 242 L248 256 L282 326 L276 418 L182 456 L122 414 L104 332 Z"/>
          <path d="M118 168 L210 156 L296 174 L362 288 L342 520 L196 564 L64 510 L38 308 Z"/>
        </g>
      </svg>
    </div>

    <div class="wipe-card">
      <div class="wipe-badge">WIPE OUT</div>
      <div class="wipe-title">💀 전멸했습니다</div>
      <div class="wipe-sub">${subtitle}</div>
      ${heroFateHtml ? `<div class="wipe-hero-row">${heroFateHtml}</div>` : ''}
      <div class="wipe-log-panel">
        <div class="wipe-log-head">마지막 생존자 사망 기록</div>
        ${logsHtml}
      </div>
      <button class="btn btn-gold btn-full wipe-confirm-btn" type="button">${btnLabel}</button>
    </div>
  `;
  document.body.appendChild(overlay);

  requestAnimationFrame(() => overlay.classList.add('is-blackout'));

   setTimeout(() => {
    overlay.classList.add('is-cracking');
    playSfx('glass_shatter');
  }, 300);

  setTimeout(() => {
    overlay.classList.add('is-shattered');
  }, 620);

  setTimeout(() => {
    overlay.classList.add('is-ready');
  }, 820);

  const confirmBtn = overlay.querySelector('.wipe-confirm-btn');
  confirmBtn.addEventListener('click', () => {
    playSfx('click');
    confirmBtn.disabled = true;
    overlay.classList.add('is-closing-to-black');

    setTimeout(() => {
      overlay.classList.add('is-scene-swapped');
      if (onSwapScene) onSwapScene();

      setTimeout(() => {
        overlay.classList.add('is-revealing');
        setTimeout(() => {
          overlay.remove();
          if (onFinish) onFinish();
        }, 460);
      }, 70);
    }, 280);
  }, { once: true });
}

// 7. 인카운터 1d20 주사위 굴림 연출
export function playD20RollCinematic({ hero, choice, dc, pct, roll, ok, critType, isReroll = false }, onResolve) {
  hooks.setBusy(true);
  document.querySelectorAll('.d20-overlay').forEach((n) => n.remove());

  const verdictText = critType === 'nat20'
    ? '✨ NAT 20 · 대성공!'
    : critType === 'nat1'
    ? '💀 NAT 1 · 대실패!'
    : ok
    ? '✅ 판정 성공!'
    : '❌ 판정 실패';

  const resultCls = critType === 'nat20'
    ? 'is-nat20'
    : critType === 'nat1'
    ? 'is-nat1'
    : ok
    ? 'is-success'
    : 'is-fail';

  const overlay = document.createElement('div');
  overlay.className = 'd20-overlay';
  overlay.innerHTML = `
    <div class="d20-modal">
      <div class="d20-kicker">${isReroll ? '✨ FATE REROLL · 1D20' : '✦ ENCOUNTER CHECK · 1D20'}</div>
      <div class="d20-choice-name">${choice.label}</div>
      <div class="d20-meta-row">
        <span class="d20-pill is-hero">
          ${hero ? renderMiniPortrait(hero.id, { size: 'sm', alt: hero.name }) : '👤'}
          <span>${hero ? hero.name : '-'}</span>
        </span>
        <span class="d20-pill is-dc">🎯 목표 ${dc} 이상 (${pct}%)</span>
      </div>

      <div class="d20-stage">
        <div class="d20-aura"></div>
        <div class="d20-rays"></div>
        <div class="d20-die-rig is-rolling">
          <svg class="d20-svg" viewBox="0 0 200 200" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id="d20CenterGrad" x1="100" y1="48" x2="100" y2="126" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#2c314d"/>
                <stop offset="100%" stop-color="#141728"/>
              </linearGradient>
              <linearGradient id="d20EdgeGrad" x1="20" y1="12" x2="180" y2="188" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#fef08a"/>
                <stop offset="50%" stop-color="#eab308"/>
                <stop offset="100%" stop-color="#a16207"/>
              </linearGradient>
            </defs>
            <polygon points="100,12 100,48 24,56" fill="#282d46"/>
            <polygon points="100,12 176,56 100,48" fill="#323856"/>
            <polygon points="24,56 100,48 55,126" fill="#20243a"/>
            <polygon points="100,48 176,56 145,126" fill="#242942"/>
            <polygon points="176,56 176,144 145,126" fill="#181c30"/>
            <polygon points="24,56 55,126 24,144" fill="#1b1f34"/>
            <polygon points="55,126 145,126 100,188" fill="#16192b"/>
            <polygon points="145,126 176,144 100,188" fill="#111423"/>
            <polygon points="24,144 55,126 100,188" fill="#131626"/>
            <polygon class="d20-center-face" points="100,48 145,126 55,126" fill="url(#d20CenterGrad)"/>
            <g class="d20-wire" stroke="url(#d20EdgeGrad)" stroke-linejoin="round" stroke-linecap="round">
              <polygon points="100,12 176,56 176,144 100,188 24,144 24,56" stroke-width="3.2"/>
              <polygon points="100,48 145,126 55,126" stroke-width="2.4"/>
              <line x1="100" y1="12" x2="100" y2="48" stroke-width="1.8"/>
              <line x1="176" y1="56" x2="100" y2="48" stroke-width="1.8"/>
              <line x1="176" y1="56" x2="145" y2="126" stroke-width="1.8"/>
              <line x1="176" y1="144" x2="145" y2="126" stroke-width="1.8"/>
              <line x1="100" y1="188" x2="145" y2="126" stroke-width="1.8"/>
              <line x1="100" y1="188" x2="55" y2="126" stroke-width="1.8"/>
              <line x1="24" y1="144" x2="55" y2="126" stroke-width="1.8"/>
              <line x1="24" y1="56" x2="55" y2="126" stroke-width="1.8"/>
              <line x1="24" y1="56" x2="100" y2="48" stroke-width="1.8"/>
            </g>
            <text class="d20-num" x="100" y="106" text-anchor="middle" dominant-baseline="middle">?</text>
          </svg>
        </div>
      </div>

      <div class="d20-verdict">주사위를 굴리는 중...</div>
      <div class="d20-hint">화면을 터치하면 빠르게 확인합니다</div>
    </div>
  `;
  document.body.appendChild(overlay);

  const rigEl = overlay.querySelector('.d20-die-rig');
  const numEl = overlay.querySelector('.d20-num');
  const verdictEl = overlay.querySelector('.d20-verdict');
  const hintEl = overlay.querySelector('.d20-hint');

  requestAnimationFrame(() => overlay.classList.add('is-visible'));
  playSfx('dice_roll');

  let phase = 'rolling'; // rolling | landed | closing
  let rollTickTimer = null;
  let landTimer = null;
  let autoCloseTimer = null;

  let tickDelay = 52;
  const spinDigits = () => {
    if (phase !== 'rolling') return;
    if (numEl) numEl.textContent = String(Math.floor(Math.random() * 20) + 1);
    tickDelay = Math.min(130, Math.round(tickDelay * 1.12));
    rollTickTimer = setTimeout(spinDigits, tickDelay);
  };
  spinDigits();

  const closeAndResolve = () => {
    if (phase === 'closing') return;
    phase = 'closing';
    clearTimeout(rollTickTimer);
    clearTimeout(landTimer);
    clearTimeout(autoCloseTimer);

    overlay.classList.add('is-closing');
    setTimeout(() => {
      overlay.remove();
      hooks.setBusy(false);
      if (onResolve) onResolve();
    }, 220);
  };

  const landRoll = (fast = false) => {
    if (phase !== 'rolling') return;
    phase = 'landed';
    clearTimeout(rollTickTimer);
    clearTimeout(landTimer);

    if (numEl) numEl.textContent = String(roll);
    if (rigEl) {
      rigEl.classList.remove('is-rolling');
      rigEl.classList.add('is-landed');
    }
    overlay.classList.add('is-landed', resultCls);
    if (verdictEl) verdictEl.textContent = verdictText;
    if (hintEl) hintEl.textContent = '터치하여 결과 보기';

    if (critType === 'nat20') playSfx('victory');
    else if (!ok) playSfx('fail');
    else playSfx('click');

    autoCloseTimer = setTimeout(closeAndResolve, fast ? 680 : 1050);
  };

  landTimer = setTimeout(() => landRoll(false), 960);

  overlay.addEventListener('click', () => {
    if (phase === 'rolling') landRoll(true);
    else if (phase === 'landed') closeAndResolve();
  });
}

// 8. 일반 화면 블랙 페이드 전환
export function transitionWithBlackFade(
  onSwitch,
  { fadeOutMs = 230, fadeInMs = 270, delayBanner = false, onComplete = null } = {}
) {
  hooks.setBusy(true);
  document.querySelectorAll('.screen-fade-curtain').forEach((n) => n.remove());

  const curtain = document.createElement('div');
  curtain.className = 'screen-fade-curtain';
  curtain.style.setProperty('--fade-out-ms', `${fadeOutMs}ms`);
  curtain.style.setProperty('--fade-in-ms', `${fadeInMs}ms`);
  document.body.appendChild(curtain);

  requestAnimationFrame(() => {
    curtain.classList.add('is-dark');
  });

  setTimeout(() => {
    if (delayBanner) hooks.setPendingBannerDelay(Math.max(120, Math.round(fadeInMs * 0.7)));
    onSwitch();
    hooks.render();

    requestAnimationFrame(() => {
      curtain.classList.add('is-fading-in');
      curtain.classList.remove('is-dark');
    });

    setTimeout(() => {
      curtain.remove();
      if (!hooks.isWipePending()) hooks.setBusy(false);
      if (onComplete) onComplete();
    }, fadeInMs + 40);
  }, fadeOutMs + 25);
}

// 9. 이어하기 / 새 시작 전용 가짜 로딩창 → 암전 → 씬 전환 → 페이드 인
export function transitionWithFakeLoading(
  onSwitch,
  {
    kicker = 'LANTERN OF THE GUIDE',
    title = '등불을 밝히는 중...',
    isJeolpil = false,
    delayBanner = false,
    onComplete = null,
  } = {}
) {
  hooks.setBusy(true);
  document.querySelectorAll('.fake-loading-overlay, .screen-fade-curtain').forEach((n) => n.remove());

  const tip = pickRandomLoadingTip();
  const overlay = document.createElement('div');
  overlay.className = `fake-loading-overlay ${isJeolpil ? 'is-jeolpil' : ''}`;
  overlay.innerHTML = `
    <div class="loading-content">
      <div class="loading-lantern-wrap" aria-hidden="true">
        <div class="loading-lantern-glow"></div>
        <svg class="loading-lantern-svg" viewBox="0 0 80 104" fill="none">
          <circle cx="40" cy="11" r="4.5" stroke="#94a3b8" stroke-width="2" fill="#0f172a"/>
          <path d="M22 28 C25 18, 32 16, 40 16 C48 16, 55 18, 58 28 Z" fill="#1e293b" stroke="#64748b" stroke-width="1.4"/>
          <rect x="17" y="27" width="46" height="6" rx="3" fill="#334155" stroke="#64748b" stroke-width="1.2"/>
          <path d="M22 33 L58 33 L54 81 L26 81 Z" fill="rgba(15, 23, 42, 0.78)" stroke="#64748b" stroke-width="1.6"/>
          <path class="loading-flame-outer" d="M40 43 C48 54, 51 64, 48 72 C46 76, 43 78, 40 78 C37 78, 34 76, 32 72 C29 64, 32 54, 40 43 Z"/>
          <path class="loading-flame-inner" d="M40 55 C44 62, 45 69, 43 74 C42 76, 41 77, 40 77 C39 77, 38 76, 37 74 C35 69, 36 62, 40 55 Z"/>
          <rect x="20" y="81" width="40" height="6" rx="2.5" fill="#1e293b" stroke="#64748b" stroke-width="1.2"/>
        </svg>
      </div>

      <div class="loading-kicker">${kicker}</div>
      <div class="loading-title">${title}</div>

      <div class="loading-progress-wrap">
        <div class="loading-bar-track">
          <div class="loading-bar-fill" style="width:0%"></div>
        </div>
        <div class="loading-pct">0%</div>
      </div>

      <div class="loading-tip-box">
        <span class="loading-tip-tag">${tip.tag}</span>
        <p class="loading-tip-text">${tip.text}</p>
      </div>

      <div class="loading-skip-hint">화면을 터치하면 빠르게 넘어갑니다</div>
    </div>
  `;
  document.body.appendChild(overlay);
  playSfx('regress_rewind');

  const barFill = overlay.querySelector('.loading-bar-fill');
  const pctEl = overlay.querySelector('.loading-pct');
  const timers = [];
  let finished = false;

  const setProgress = (val) => {
    if (barFill) barFill.style.width = `${val}%`;
    if (pctEl) pctEl.textContent = `${val}%`;
  };

  const completeLoading = (isSkip = false) => {
    if (finished) return;
    finished = true;
    timers.forEach((t) => clearTimeout(t));
    setProgress(100);

    const holdMs = isSkip ? 80 : 180;
    const contentOutMs = isSkip ? 180 : 280;
    const revealMs = isSkip ? 300 : 440;
    overlay.style.setProperty('--load-out-ms', `${contentOutMs}ms`);
    overlay.style.setProperty('--load-reveal-ms', `${revealMs}ms`);

    setTimeout(() => {
      overlay.classList.add('is-content-out');

      setTimeout(() => {
        if (delayBanner) hooks.setPendingBannerDelay(Math.max(140, Math.round(revealMs * 0.7)));
        onSwitch();
        hooks.render();

        setTimeout(() => {
          overlay.classList.add('is-revealing');
          setTimeout(() => {
            overlay.remove();
            if (!hooks.isWipePending()) hooks.setBusy(false);
            if (onComplete) onComplete();
          }, revealMs + 40);
        }, 60);
      }, contentOutMs + 20);
    }, holdMs);
  };

  requestAnimationFrame(() => {
    overlay.classList.add('is-visible');
  });

  const steps = [
    { delay: 140, val: 24 },
    { delay: 440, val: 58 },
    { delay: 860, val: 84 },
    { delay: 1220, val: 96 },
    { delay: 1450, val: 100 },
  ];
  steps.forEach((s) => {
    const t = setTimeout(() => {
      if (finished) return;
      setProgress(s.val);
      if (s.val >= 100) completeLoading(false);
    }, s.delay);
    timers.push(t);
  });

  overlay.addEventListener('click', () => completeLoading(true), { once: true });
}

// 10. 회귀 등불 진자 + 회중시계 역회전 → 순백 화이트아웃 → 페이드인
export function playRegressionSequence({ heroName = '', nextCycle = 2, onApply }) {
  hooks.setBusy(true);
  const heroLabel = heroName ? `${heroName}의 기억을 안고 ` : '';

  const overlay = document.createElement('div');
  overlay.className = 'regress-cinematic-overlay';
  overlay.innerHTML = `
    <div class="regress-pendulum-wrap">
      <div class="regress-pendulum-chain"></div>
      <svg class="regress-mini-lantern" viewBox="0 0 80 100" aria-hidden="true">
        <rect x="26" y="10" width="28" height="6" rx="3" fill="#64748b"/>
        <path d="M20 16 L60 16 L55 24 L25 24 Z" fill="#334155" stroke="#94a3b8" stroke-width="1.5"/>
        <rect x="24" y="24" width="32" height="46" rx="5" fill="rgba(15,23,42,0.8)" stroke="#94a3b8" stroke-width="2"/>
        <ellipse cx="40" cy="48" rx="11" ry="16" fill="rgba(250,204,21,0.38)"/>
        <path class="regress-lantern-flame" d="M40 32 C47 42, 48 54, 40 60 C32 54, 33 42, 40 32 Z" fill="#facc15"/>
        <path d="M22 70 L58 70 L61 78 L19 78 Z" fill="#334155" stroke="#94a3b8" stroke-width="1.5"/>
      </svg>
    </div>

    <div class="pocketwatch-stage">
      <div class="pocketwatch-ring-outer"></div>
      <div class="pocketwatch-ring-inner"></div>
      <svg class="pocketwatch-svg" viewBox="0 0 180 205" aria-hidden="true">
        <circle cx="90" cy="18" r="11" fill="none" stroke="#eab308" stroke-width="4"/>
        <rect x="82" y="27" width="16" height="10" rx="3" fill="#ca8a04" stroke="#fef08a" stroke-width="1.2"/>
        <circle cx="90" cy="112" r="74" fill="#181628" stroke="#eab308" stroke-width="5"/>
        <circle cx="90" cy="112" r="65" fill="radial-gradient(#24203c, #0f0e1c)" stroke="#a16207" stroke-width="2"/>
        <g stroke="#fde68a" stroke-linecap="round">
          <line x1="90" y1="52" x2="90" y2="62" stroke-width="3"/>
          <line x1="90" y1="162" x2="90" y2="172" stroke-width="3"/>
          <line x1="30" y1="112" x2="40" y2="112" stroke-width="3"/>
          <line x1="140" y1="112" x2="150" y2="112" stroke-width="3"/>
          <line x1="120" y1="60" x2="116" y2="67" stroke-width="2"/>
          <line x1="142" y1="82" x2="135" y2="86" stroke-width="2"/>
          <line x1="142" y1="142" x2="135" y2="138" stroke-width="2"/>
          <line x1="120" y1="164" x2="116" y2="157" stroke-width="2"/>
          <line x1="60" y1="164" x2="64" y2="157" stroke-width="2"/>
          <line x1="38" y1="142" x2="45" y2="138" stroke-width="2"/>
          <line x1="38" y1="82" x2="45" y2="86" stroke-width="2"/>
          <line x1="60" y1="60" x2="64" y2="67" stroke-width="2"/>
        </g>
        <g class="watch-hand-hour">
          <line x1="90" y1="112" x2="90" y2="76" stroke="#fde047" stroke-width="4.5" stroke-linecap="round"/>
        </g>
        <g class="watch-hand-minute">
          <line x1="90" y1="112" x2="90" y2="58" stroke="#fef9c3" stroke-width="3" stroke-linecap="round"/>
        </g>
        <g class="watch-hand-second">
          <line x1="90" y1="122" x2="90" y2="55" stroke="#fb7185" stroke-width="1.6" stroke-linecap="round"/>
        </g>
        <circle cx="90" cy="112" r="5.5" fill="#fef08a" stroke="#92400e" stroke-width="2"/>
      </svg>
    </div>

    <div class="regress-cinematic-title">✦ REGRESSION ✦</div>
    <div class="regress-cinematic-sub">${heroLabel}${nextCycle}회차로 시간을 되감는 중...</div>
    <div class="regress-cinematic-skip">화면을 터치하면 건너뜁니다</div>
  `;
  document.body.appendChild(overlay);

  let applied = false;
  const finishRegression = (isSkip = false) => {
    if (applied) return;
    applied = true;
    clearTimeout(autoTimer);

    const whiteInMs = isSkip ? 220 : 500;
    const holdMs = isSkip ? 60 : 150;
    const whiteOutMs = isSkip ? 420 : 720;

    document.querySelectorAll('.screen-white-curtain').forEach((n) => n.remove());
    const whiteCurtain = document.createElement('div');
    whiteCurtain.className = 'screen-white-curtain';
    whiteCurtain.style.setProperty('--white-in-ms', `${whiteInMs}ms`);
    whiteCurtain.style.setProperty('--white-out-ms', `${whiteOutMs}ms`);
    document.body.appendChild(whiteCurtain);

    overlay.classList.add('is-whiteout-bloom');
    requestAnimationFrame(() => {
      whiteCurtain.classList.add('is-white');
    });

    setTimeout(() => {
      overlay.remove();
      if (onApply) onApply();
      hooks.render();

      setTimeout(() => {
        whiteCurtain.classList.add('is-fading-in');
        whiteCurtain.classList.remove('is-white');

        setTimeout(() => {
          whiteCurtain.remove();
          hooks.setBusy(false);
        }, whiteOutMs + 40);
      }, holdMs);
    }, whiteInMs + 30);
  };

  overlay.addEventListener('click', () => finishRegression(true), { once: true });
  const autoTimer = setTimeout(() => finishRegression(false), 1600);
}
// 11. 최종 클리어 / 게임오버 6단계 회고록 시네마틱 → 7단계 최종 요약 창
export function playMemoirCinematic(memoir, onComplete = null) {
  if (!memoir) {
    if (onComplete) onComplete();
    return;
  }

  hooks.setBusy(true);
  document.querySelectorAll('.memoir-overlay').forEach((n) => n.remove());

  const isVictory = Boolean(memoir.isVictory);
  const isJeolpil = Boolean(memoir.isJeolpil);

  // 각 단계 HTML 생성
  const buildStep1Footsteps = () => `
    <div class="memoir-scene-inner scene-footsteps">
      <div class="memoir-visual footsteps-stage" aria-hidden="true">
        <svg class="footsteps-svg" viewBox="0 0 260 150" fill="none">
          <g class="fp-step s1" transform="translate(46,124) rotate(67)">
            <ellipse cx="0" cy="-6" rx="6.2" ry="9.2" fill="#e2e8f0"/>
            <ellipse cx="-0.6" cy="8.5" rx="4.4" ry="5.2" fill="#cbd5e1"/>
          </g>
          <g class="fp-step s2" transform="translate(74,93) rotate(60)">
            <ellipse cx="0" cy="-6" rx="6.2" ry="9.2" fill="#e2e8f0"/>
            <ellipse cx="0.6" cy="8.5" rx="4.4" ry="5.2" fill="#cbd5e1"/>
          </g>
          <g class="fp-step s3" transform="translate(118,88) rotate(67)">
            <ellipse cx="0" cy="-6" rx="6.2" ry="9.2" fill="#e2e8f0"/>
            <ellipse cx="-0.6" cy="8.5" rx="4.4" ry="5.2" fill="#cbd5e1"/>
          </g>
          <g class="fp-step s4" transform="translate(146,57) rotate(60)">
            <ellipse cx="0" cy="-6" rx="6.2" ry="9.2" fill="#fde68a"/>
            <ellipse cx="0.6" cy="8.5" rx="4.4" ry="5.2" fill="#f59e0b"/>
          </g>
          <g class="fp-step s5" transform="translate(190,52) rotate(67)">
            <ellipse cx="0" cy="-6" rx="6.2" ry="9.2" fill="#fde68a"/>
            <ellipse cx="-0.6" cy="8.5" rx="4.4" ry="5.2" fill="#f59e0b"/>
          </g>
          <g class="fp-step s6" transform="translate(218,22) rotate(60)">
            <ellipse cx="0" cy="-6" rx="6.6" ry="9.6" fill="#fef9c3"/>
            <ellipse cx="0.6" cy="8.8" rx="4.6" ry="5.4" fill="#fde047"/>
          </g>
        </svg>
      </div>
      <div class="memoir-kicker">CHAPTER I · THE FOOTSTEPS</div>
      <div class="memoir-headline">어둠 속을 걸어온 발자취</div>
      <div class="memoir-stat-row">
        <div class="memoir-stat-box">
          <span class="ms-label">이동한 구역</span>
          <b class="ms-val">${memoir.nodesMoved}<span>노드</span></b>
        </div>
        <div class="memoir-stat-box">
          <span class="ms-label">총 소모 시간</span>
          <b class="ms-val">${memoir.totalMapTurns}<span>맵 턴</span></b>
        </div>
      </div>
      <div class="memoir-caption">안개가 덮친 수도에서 결사대가 새긴 족적입니다.</div>
    </div>
  `;

  const buildStep2Sword = () => {
    const topTxt = memoir.topEnemy
      ? `가장 많이 쓰러뜨린 적 · <b>${memoir.topEnemy.name}</b> (${memoir.topEnemy.count}체)`
      : '아직 쓰러뜨린 적이 기록되지 않았습니다.';
    return `
      <div class="memoir-scene-inner scene-sword">
        <div class="memoir-visual sword-stage" aria-hidden="true">
          <div class="sword-impact-ring"></div>
          <div class="sword-ground-crack"></div>
          <svg class="sword-svg" viewBox="0 0 140 180" fill="none">
            <rect x="64" y="14" width="12" height="28" rx="3" fill="#78350f" stroke="#fbbf24" stroke-width="1.5"/>
            <circle cx="70" cy="12" r="6" fill="#f59e0b" stroke="#fef08a" stroke-width="1.5"/>
            <path d="M40 42 L100 42 L94 50 L46 50 Z" fill="#cbd5e1" stroke="#f8fafc" stroke-width="1.4"/>
            <path d="M62 50 L78 50 L75 144 L70 162 L65 144 Z" fill="url(#memoirBladeGrad)" stroke="#e2e8f0" stroke-width="1.2"/>
            <line x1="70" y1="54" x2="70" y2="146" stroke="#94a3b8" stroke-width="1.4"/>
            <defs>
              <linearGradient id="memoirBladeGrad" x1="70" y1="50" x2="70" y2="162" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#f8fafc"/>
                <stop offset="55%" stop-color="#cbd5e1"/>
                <stop offset="100%" stop-color="#64748b"/>
              </linearGradient>
            </defs>
          </svg>
          <span class="sword-spark sp1"></span>
          <span class="sword-spark sp2"></span>
          <span class="sword-spark sp3"></span>
          <span class="sword-spark sp4"></span>
        </div>
        <div class="memoir-kicker">CHAPTER II · THE BLADE</div>
        <div class="memoir-headline">총 <em>${memoir.totalKills}</em>체의 적을 베어 넘겼습니다</div>
        <div class="memoir-subline">${topTxt}</div>
        ${memoir.peakSingleDamage > 0 ? `<div class="memoir-caption">최고 단일 일격 ${memoir.peakSingleDamage} 피해 · 전투 승리 ${memoir.combatsWon}회</div>` : ''}
      </div>
    `;
  };

  const buildStep3Grave = () => {
    const deathCount = (memoir.deaths || []).length;
    const corruptCount = (memoir.corruptions || []).length;
    const roamingCorrupt = memoir.roamingCorruptionsCount || 0;
    const noLoss = deathCount === 0 && corruptCount === 0;

    const fallenPills = [
      ...(memoir.deaths || []).map((d) => `<span class="memoir-fallen-pill is-dead">💀 ${d.name}${d.cycle > 1 ? `(${d.cycle}회차)` : ''}</span>`),
      ...(memoir.corruptions || []).map((c) => `<span class="memoir-fallen-pill is-corrupt">🟣 ${c.name}${c.source === 'roaming' ? '·별동대' : ''}</span>`),
    ].slice(0, 8).join('');

    return `
      <div class="memoir-scene-inner scene-grave ${noLoss ? 'is-flawless' : ''}">
        <div class="memoir-visual grave-stage" aria-hidden="true">
          <svg class="grave-svg" viewBox="0 0 200 165" fill="none">
            <ellipse cx="100" cy="146" rx="74" ry="12" fill="rgba(15,23,42,0.85)"/>
            ${noLoss ? '' : `
              <path d="M68 144 L68 62 C68 42, 82 32, 100 32 C118 32, 132 42, 132 62 L132 144 Z" fill="#1e293b" stroke="#64748b" stroke-width="2.2"/>
              <path d="M78 144 L78 66 C78 51, 88 43, 100 43 C112 43, 122 51, 122 66 L122 144" stroke="#334155" stroke-width="1.2"/>
              <line x1="100" y1="58" x2="100" y2="94" stroke="#94a3b8" stroke-width="2.6" stroke-linecap="round"/>
              <line x1="88" y1="70" x2="112" y2="70" stroke="#94a3b8" stroke-width="2.6" stroke-linecap="round"/>
            `}
            <g class="falling-flower">
              <path d="M100 132 C98 122, 92 115, 86 112" stroke="#4ade80" stroke-width="2.2" stroke-linecap="round"/>
              <ellipse cx="94" cy="126" rx="5" ry="2.5" transform="rotate(-28 94 126)" fill="#22c55e"/>
              <circle cx="84" cy="108" r="4.8" fill="#f8fafc"/>
              <circle cx="89" cy="105" r="4.4" fill="#e2e8f0"/>
              <circle cx="81" cy="113" r="4.4" fill="#e2e8f0"/>
              <circle cx="88" cy="113" r="4.4" fill="#cbd5e1"/>
              <circle cx="85" cy="110" r="3" fill="#fde047"/>
            </g>
            <circle class="petal p1" cx="72" cy="36" r="3" fill="#f1f5f9"/>
            <circle class="petal p2" cx="126" cy="28" r="2.6" fill="#fda4af"/>
            <circle class="petal p3" cx="110" cy="46" r="2.8" fill="#f8fafc"/>
          </svg>
        </div>
        <div class="memoir-kicker">CHAPTER III · THE FALLEN</div>
        ${noLoss
          ? `<div class="memoir-headline">그 누구도 어둠에 내어주지 않았습니다</div>
             <div class="memoir-subline">사망 0명 · 침식 변이 0명 — 전원 생존의 기적</div>`
          : `<div class="memoir-headline">어둠 속에 남겨진 이름들</div>
             <div class="memoir-stat-row">
               <div class="memoir-stat-box is-danger">
                 <span class="ms-label">💀 사망</span>
                 <b class="ms-val">${deathCount}<span>회</span></b>
               </div>
               <div class="memoir-stat-box is-corrupt">
                 <span class="ms-label">🟣 침식 (별동대 포함)</span>
                 <b class="ms-val">${corruptCount}<span>회</span></b>
               </div>
             </div>
             ${roamingCorrupt > 0 ? `<div class="memoir-caption">미합류 별동대 침식 변이 ${roamingCorrupt}회 포함</div>` : ''}
             ${fallenPills ? `<div class="memoir-fallen-list">${fallenPills}</div>` : ''}`}
      </div>
    `;
  };

  const buildStep4Clock = () => {
    const reg = memoir.regressCount || 0;
    const headline = isJeolpil
      ? '깨져버린 시계 — 되돌릴 수 없던 여정'
      : reg === 0
      ? '단 한 번의 회귀 없이 끝까지 도달했습니다'
      : `총 <em>${reg}</em>번 시간을 되돌렸습니다`;
    const sub = isJeolpil
      ? '[절필] 회귀가 봉인된 단 하나의 원고'
      : reg === 0
      ? '첫 번째 시간선에서 써 내려간 기록'
      : `${reg + 1}번째 시간선 끝에 마침표를 찍었습니다`;

    return `
      <div class="memoir-scene-inner scene-clock ${isJeolpil ? 'is-broken-clock' : ''}">
        <div class="memoir-visual clock-stage" aria-hidden="true">
          <svg class="memoir-watch-svg" viewBox="0 0 180 200" fill="none">
            <circle cx="90" cy="18" r="11" stroke="${isJeolpil ? '#94a3b8' : '#eab308'}" stroke-width="4"/>
            <rect x="82" y="27" width="16" height="10" rx="3" fill="${isJeolpil ? '#475569' : '#ca8a04'}"/>
            <circle cx="90" cy="110" r="70" fill="#12111d" stroke="${isJeolpil ? '#64748b' : '#eab308'}" stroke-width="4.5"/>
            <circle cx="90" cy="110" r="60" fill="#090910" stroke="${isJeolpil ? '#334155' : '#a16207'}" stroke-width="1.8"/>
            <g stroke="${isJeolpil ? '#64748b' : '#fde68a'}" stroke-linecap="round">
              <line x1="90" y1="54" x2="90" y2="63" stroke-width="2.6"/>
              <line x1="90" y1="157" x2="90" y2="166" stroke-width="2.6"/>
              <line x1="34" y1="110" x2="43" y2="110" stroke-width="2.6"/>
              <line x1="137" y1="110" x2="146" y2="110" stroke-width="2.6"/>
            </g>
            <g class="memoir-hand-hour">
              <line x1="90" y1="110" x2="90" y2="78" stroke="${isJeolpil ? '#cbd5e1' : '#fde047'}" stroke-width="4" stroke-linecap="round"/>
            </g>
            <g class="memoir-hand-min">
              <line x1="90" y1="110" x2="90" y2="60" stroke="${isJeolpil ? '#94a3b8' : '#fef9c3'}" stroke-width="2.6" stroke-linecap="round"/>
            </g>
            <circle cx="90" cy="110" r="4.8" fill="${isJeolpil ? '#e2e8f0' : '#fef08a'}"/>
            ${isJeolpil ? `
              <g class="clock-crack-lines" stroke="#f8fafc" stroke-linecap="round">
                <path d="M52 62 L84 102 L128 84" stroke-width="2.4"/>
                <path d="M84 102 L66 154" stroke-width="2"/>
                <path d="M84 102 L134 138" stroke-width="2.2"/>
                <path d="M40 118 L84 102" stroke-width="1.6"/>
                <polygon points="104,54 128,84 146,72" fill="#050509" opacity="0.88"/>
              </g>
            ` : ''}
          </svg>
        </div>
        <div class="memoir-kicker">CHAPTER IV · THE TIMEPIECE</div>
        <div class="memoir-headline">${headline}</div>
        <div class="memoir-subline">${sub}</div>
      </div>
    `;
  };

  const buildStep5Campfire = () => {
    const heroes = memoir.joinedHeroes || [];
    const top = memoir.topCompanion;
    const portraitsHtml = heroes.map((h) => {
      const isTop = top && top.id === h.id;
      return `
        <div class="memoir-hero-chip ${isTop ? 'is-top' : ''} ${!h.alive ? 'is-fallen' : ''}">
          ${renderMiniPortrait(h.id, { size: 'sm', corrupted: h.corrupted, alt: h.name })}
          <span>${h.name}</span>
          ${isTop ? '<b>★</b>' : ''}
        </div>
      `;
    }).join('');

    const flameOuter = isJeolpil ? '#09090f' : '#f97316';
    const flameStroke = isJeolpil ? 'stroke="#f8fafc" stroke-width="2"' : '';
    const flameInner = isJeolpil ? '#e2e8f0' : '#fef08a';

    return `
      <div class="memoir-scene-inner scene-campfire ${isJeolpil ? 'is-jeolpil' : ''}">
        <div class="memoir-visual memoir-fire-stage" aria-hidden="true">
          <div class="memoir-fire-glow"></div>
          <svg class="memoir-fire-svg" viewBox="0 0 180 120" fill="none">
            <ellipse cx="90" cy="98" rx="64" ry="14" fill="rgba(15,23,42,0.85)"/>
            <rect x="52" y="84" width="76" height="10" rx="4" transform="rotate(-13 90 89)" fill="#3b2316"/>
            <rect x="52" y="84" width="76" height="10" rx="4" transform="rotate(14 90 89)" fill="#2c1910"/>
            <g class="memoir-flame-sway">
              <path d="M90 22 C104 42, 114 62, 108 82 C104 92, 98 96, 90 96 C82 96, 76 92, 72 82 C66 62, 76 42, 90 22 Z" fill="${flameOuter}" ${flameStroke}/>
              <path d="M90 48 C98 62, 102 74, 98 86 C95 92, 93 94, 90 94 C87 94, 85 92, 82 86 C78 74, 82 62, 90 48 Z" fill="${flameInner}"/>
            </g>
          </svg>
        </div>
        <div class="memoir-kicker">CHAPTER V · THE FELLOWSHIP</div>
        <div class="memoir-headline">불꽃 곁을 지킨 ${heroes.length}명의 동료</div>
        ${top ? `<div class="memoir-subline">가장 오래 함께한 동료 · <b>${top.name}</b> (${top.turns}턴 · 전투 ${top.combats}회)</div>` : ''}
        <div class="memoir-hero-roster">${portraitsHtml}</div>
      </div>
    `;
  };

  const buildStep6Gate = () => `
    <div class="memoir-scene-inner scene-gate ${isVictory ? 'is-victory-gate' : 'is-fail-gate'}">
      <div class="memoir-visual gate-stage" aria-hidden="true">
        <div class="gate-abyss-light"></div>
        <div class="gate-magic-flood"></div>
        <div class="gate-frame">
          <div class="gate-arch-crown">
            <span>✦</span><span>VII · II</span><span>✦</span>
          </div>
          <div class="gate-aperture">
            <div class="gate-void-core"></div>
            <div class="gate-door door-left">
              <div class="door-relief r1"></div>
              <div class="door-relief r2"></div>
              <div class="door-relief r3"></div>
            </div>
            <div class="gate-door door-right">
              <div class="door-relief r1"></div>
              <div class="door-relief r2"></div>
              <div class="door-relief r3"></div>
            </div>
            <div class="gate-seal-sigil">✦</div>
          </div>
          <div class="gate-base-steps"></div>
        </div>
      </div>
      <div class="memoir-kicker">${isVictory ? 'FINALE · THE SEALED GATE' : 'FINALE · THE ABYSS UNLEASHED'}</div>
      <div class="memoir-headline gate-verdict">
        ${isVictory ? '명계의 문을 봉인했습니다.' : '마력이 범람하여 제국을 집어삼켰습니다.'}
      </div>
      <div class="memoir-caption">
        ${isVictory ? `[${memoir.diffName}] 길잡이의 등불이 끝내 어둠을 잠재웠습니다.` : `[${memoir.diffName}] 꺼져간 등불 너머로 72악마의 물결이 넘쳐흐릅니다.`}
      </div>
    </div>
  `;

  const steps = [
    { id: 'footsteps', html: buildStep1Footsteps(), holdMs: 3800, transition: 'fog', sfx: 'click' },
    { id: 'sword',     html: buildStep2Sword(),     holdMs: 3800, transition: 'fade', sfx: 'crit' },
    { id: 'grave',     html: buildStep3Grave(),     holdMs: 4100, transition: 'glass', sfx: 'fail' },
    { id: 'clock',     html: buildStep4Clock(),     holdMs: 3600, transition: 'fade', sfx: isJeolpil ? 'glass_shatter' : 'regress_rewind' },
    { id: 'campfire',  html: buildStep5Campfire(),  holdMs: 4000, transition: 'fade', sfx: 'flame' },
    { id: 'gate',      html: buildStep6Gate(),      holdMs: 4600, transition: 'end',  sfx: isVictory ? 'chain_seal' : 'erosion_wave' },
  ];

  const glassShardsHtml = [
    { clip: 'polygon(50% 50%, 0% 0%, 42% 0%)',      tx: '-46px', ty: '-54px', rot: '-26deg', d: '0ms' },
    { clip: 'polygon(50% 50%, 42% 0%, 78% 0%)',     tx: '18px',  ty: '-62px', rot: '18deg',  d: '20ms' },
    { clip: 'polygon(50% 50%, 78% 0%, 100% 24%)',   tx: '64px',  ty: '-36px', rot: '32deg',  d: '10ms' },
    { clip: 'polygon(50% 50%, 100% 24%, 100% 62%)', tx: '72px',  ty: '12px',  rot: '24deg',  d: '35ms' },
    { clip: 'polygon(50% 50%, 100% 62%, 82% 100%)', tx: '58px',  ty: '66px',  rot: '34deg',  d: '15ms' },
    { clip: 'polygon(50% 50%, 82% 100%, 44% 100%)', tx: '12px',  ty: '78px',  rot: '-14deg', d: '30ms' },
    { clip: 'polygon(50% 50%, 44% 100%, 10% 100%)', tx: '-34px', ty: '74px',  rot: '-28deg', d: '25ms' },
    { clip: 'polygon(50% 50%, 10% 100%, 0% 68%)',   tx: '-68px', ty: '48px',  rot: '-36deg', d: '5ms' },
    { clip: 'polygon(50% 50%, 0% 68%, 0% 30%)',     tx: '-74px', ty: '-4px',  rot: '-22deg', d: '40ms' },
    { clip: 'polygon(50% 50%, 0% 30%, 0% 0%)',      tx: '-60px', ty: '-44px', rot: '-18deg', d: '15ms' },
  ].map((s) => `<div class="glass-shard" style="clip-path:${s.clip};--tx:${s.tx};--ty:${s.ty};--rot:${s.rot};--delay:${s.d};"></div>`).join('');

  const overlay = document.createElement('div');
  overlay.className = `memoir-overlay ${isVictory ? 'is-victory' : 'is-gameover'} ${isJeolpil ? 'is-jeolpil' : ''}`;
  overlay.innerHTML = `
    <div class="memoir-top-bar">
      <div class="memoir-step-dots">
        ${steps.map((_, i) => `<span class="memoir-dot" data-dot="${i}"></span>`).join('')}
      </div>
      <button class="memoir-skip-btn" type="button">요약으로 건너뛰기 ⏭</button>
    </div>

    <div class="memoir-stage-host"></div>

    <div class="memoir-trans-layer" aria-hidden="true">
      <div class="memoir-trans-fog">
        <div class="erosion-fog-sheet layer-base">
          <span class="fog-billow b-lead-1"></span>
          <span class="fog-billow b-lead-2"></span>
          <span class="fog-billow b-lead-3"></span>
          <span class="fog-billow b-trail-1"></span>
          <span class="fog-billow b-trail-2"></span>
        </div>
        <div class="erosion-fog-sheet layer-mist">
          <span class="fog-billow b-mist-1"></span>
          <span class="fog-billow b-mist-2"></span>
          <span class="fog-billow b-mist-3"></span>
        </div>
      </div>

            <div class="memoir-trans-glass">
        <div class="memoir-glass-flash"></div>
        <div class="memoir-shards-wrap">${glassShardsHtml}</div>
        <svg class="memoir-crack-svg" viewBox="0 0 400 700" preserveAspectRatio="none">
          <g class="crack-main" fill="none" stroke="rgba(248,250,252,0.95)" stroke-linecap="round">
            <path d="M200 350 L152 260 L118 168 L62 60" stroke-width="2.8"/>
            <path d="M200 350 L248 256 L296 174 L352 46" stroke-width="2.6"/>
            <path d="M200 350 L282 326 L362 288 L400 250" stroke-width="2.4"/>
            <path d="M200 350 L276 418 L342 520 L396 640" stroke-width="2.8"/>
            <path d="M200 350 L182 456 L196 564 L164 694" stroke-width="2.4"/>
            <path d="M200 350 L122 414 L64 510 L10 628" stroke-width="2.6"/>
            <path d="M200 350 L104 332 L38 308 L0 264" stroke-width="2.2"/>
          </g>
          <g class="crack-web" fill="none" stroke="rgba(226,232,240,0.72)" stroke-width="1.4">
            <path d="M152 260 L204 242 L248 256 L282 326 L276 418 L182 456 L122 414 L104 332 Z"/>
            <path d="M118 168 L210 156 L296 174 L362 288 L342 520 L196 564 L64 510 L38 308 Z"/>
          </g>
        </svg>
      </div>

      <div class="memoir-trans-fade"></div>
    </div>

    <div class="memoir-tap-hint">화면을 터치하면 다음 기록으로 넘어갑니다</div>
  `;
  document.body.appendChild(overlay);

  const hostEl = overlay.querySelector('.memoir-stage-host');
  const fogEl = overlay.querySelector('.memoir-trans-fog');
  const glassEl = overlay.querySelector('.memoir-trans-glass');
  const fadeEl = overlay.querySelector('.memoir-trans-fade');
  const skipBtn = overlay.querySelector('.memoir-skip-btn');

  let curIdx = 0;
  let isTransitioning = false;
  let finished = false;
  const timers = [];

  const schedule = (fn, ms) => {
    const id = setTimeout(fn, ms);
    timers.push(id);
    return id;
  };
  const clearAllTimers = () => {
    timers.forEach((id) => clearTimeout(id));
    timers.length = 0;
  };

  const closeMemoir = () => {
    if (finished) return;
    finished = true;
    clearAllTimers();
    overlay.classList.add('is-closing');
    setTimeout(() => {
      overlay.remove();
      hooks.setBusy(false);
      if (onComplete) onComplete();
    }, 360);
  };

  const updateDots = (idx) => {
    overlay.querySelectorAll('.memoir-dot').forEach((dot, i) => {
      dot.classList.toggle('is-active', i === idx);
      dot.classList.toggle('is-done', i < idx);
    });
  };

  const renderStep = (idx) => {
    if (finished) return;
    curIdx = idx;
    updateDots(idx);
    const step = steps[idx];
    hostEl.innerHTML = step.html;
    requestAnimationFrame(() => {
      const inner = hostEl.querySelector('.memoir-scene-inner');
      if (inner) inner.classList.add('is-entered');
    });

    if (step.id === 'sword') {
      schedule(() => playSfx('hit'), 380);
    } else if (step.id === 'gate') {
      schedule(() => {
        const inner = hostEl.querySelector('.scene-gate');
        if (inner) inner.classList.add('is-acting');
        playSfx(isVictory ? 'chain_seal' : 'erosion_wave');
      }, 950);
    } else if (step.sfx) {
      schedule(() => playSfx(step.sfx), 260);
    }

    schedule(() => advanceToNext(), step.holdMs);
  };

  const advanceToNext = () => {
    if (finished || isTransitioning) return;
    clearAllTimers();

    const step = steps[curIdx];
    const nextIdx = curIdx + 1;
    if (nextIdx >= steps.length) {
      closeMemoir();
      return;
    }

    isTransitioning = true;

    if (step.transition === 'fog') {
      fogEl.classList.remove('is-engulfing', 'is-clearing');
      void fogEl.offsetWidth;
      fogEl.classList.add('is-engulfing');
      playSfx('erosion_wave');

      schedule(() => {
        renderStep(nextIdx);
        fogEl.classList.add('is-clearing');
        schedule(() => {
          fogEl.classList.remove('is-engulfing', 'is-clearing');
          isTransitioning = false;
        }, 620);
      }, 560);
        } else if (step.transition === 'glass') {
      glassEl.classList.remove('is-cracking', 'is-shattered');
      overlay.classList.remove('is-glass-shake');
      void glassEl.offsetWidth;
      glassEl.classList.add('is-cracking');
      overlay.classList.add('is-glass-shake');
      playSfx('glass_shatter');

      schedule(() => {
        overlay.classList.remove('is-glass-shake');
        renderStep(nextIdx);
        glassEl.classList.add('is-shattered');
        schedule(() => {
          glassEl.classList.remove('is-cracking', 'is-shattered');
          isTransitioning = false;
        }, 760);
      }, 380);
    } else {
      fadeEl.classList.add('is-dark');
      schedule(() => {
        renderStep(nextIdx);
        fadeEl.classList.remove('is-dark');
        schedule(() => {
          isTransitioning = false;
        }, 340);
      }, 340);
    }
  };

  skipBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    playSfx('click');
    closeMemoir();
  });

  overlay.addEventListener('click', () => {
    if (!isTransitioning) {
      playSfx('click');
      advanceToNext();
    }
  });

  requestAnimationFrame(() => {
    overlay.classList.add('is-visible');
    renderStep(0);
  });
}
