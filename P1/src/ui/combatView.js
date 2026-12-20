import {
  isCardStunned,
  isCardPanicked,
  isCardBlinded,
  getCardEffectiveStats,
  calcExpectedEnemyDamage,
} from '../engine/combatEngine.js';
import { STATUS_META, getStatus, renderStatusBadges } from '../data/statuses.js';
import { renderPartyCards, renderRelicBar } from './components.js';
import { renderEntitySprite } from './sprites.js';



function formatEnemyIntent(state, e, targetHero, intentOverride = null) {
  if (e.immune && !intentOverride) return '제단 3기를 동시에 파괴해야 면역 해제!';
  const it = intentOverride || e.intent || {};
  const parts = [];

  // 인과율의 천칭: 도발이 없으면 실시간 최고 보호막 아군을 조준 대상으로 표시
  let effTarget = targetHero;
  let highShieldMode = false;
  if (it.targetHighestShield && !e.tauntedBy) {
    const alive = state.heroes.filter((h) => h.alive);
    effTarget = [...alive].sort((a, b) => (b.shield - a.shield) || (b.hp - a.hp))[0] || targetHero;
    highShieldMode = true;
  }

  if (it.shieldBreakRatio > 0) parts.push('방벽50%파쇄');
  if (it.damage > 0) {
    const hits = it.hits || 1;
    const targetForCalc = it.aoe ? null : effTarget;
    const hit1 = calcExpectedEnemyDamage(state, e, targetForCalc, it, 0);
    const hit2 = hits > 1 ? calcExpectedEnemyDamage(state, e, targetForCalc, it, 1) : hit1;
    const dmgCls = hit1 > it.damage ? 'dmg-up' : hit1 < it.damage ? 'dmg-down' : '';
    const rawStr = hits > 1
      ? (hit1 === hit2 ? `피해${hit1}×${hits}` : `피해${hit1}+${hit2}${hits > 2 ? `×${hits - 1}` : ''}`)
      : `피해${hit1}`;
    const baseStr = dmgCls ? `<span class="${dmgCls}">${rawStr}</span>` : rawStr;

    if (it.aoe) {
      const anyVuln = state.heroes.some((h) => h.alive && getStatus(h, 'vulnerable') > 0);
      const vHit1 = Math.round(hit1 * 1.35);
      const vHit2 = Math.round(hit2 * 1.35);
      const vStr = hits > 1
        ? (vHit1 === vHit2 ? `${vHit1}×${hits}` : `${vHit1}+${vHit2}${hits > 2 ? `×${hits - 1}` : ''}`)
        : `${vHit1}`;
      parts.push(anyVuln ? `${baseStr}(취약<span class="dmg-up">${vStr}</span>)` : baseStr);
    } else {
      parts.push(baseStr);
    }
  }
  if (it.sanDamage > 0) parts.push(`정신${it.sanDamage}`);
  if (it.erosion > 0) {
    const effEro = Math.floor(it.erosion * (state.erosionMult || 1));
    parts.push(`침식${effEro}`);
  }
  if (it.isInquisition) {
    const handStigmas = state.hand.filter((c) => c.isStigma).length;
    parts.push(`패낙인${handStigmas}장→힘+${handStigmas}`);
  }
  if (it.drainHope > 0) parts.push(`희망-${it.drainHope}`);
  if (it.applyStatus && STATUS_META[it.applyStatus.id]) {
    parts.push(`${STATUS_META[it.applyStatus.id].name}${it.applyStatus.stacks}`);
  }
  if (it.applyBlind > 0) parts.push(`🕶️맹목${it.applyBlind}`);
  if (it.injectSolomonStigma > 0) parts.push(`보존낙인+${it.injectSolomonStigma}`);
  if (it.injectStigma > 0) parts.push(`스티그마+${it.injectStigma}`);
  if (it.selfShield > 0) parts.push(`보호막+${it.selfShield}`);
  if (it.healSelf > 0) parts.push(`회복+${it.healSelf}`);
  if (it.selfStatus && STATUS_META[it.selfStatus.id]) {
    parts.push(`자신 ${STATUS_META[it.selfStatus.id].name}+${it.selfStatus.stacks}`);
  }
  if (it.allyShield > 0) parts.push(`아군보호막+${it.allyShield}`);
  if (it.allyStatus && STATUS_META[it.allyStatus.id]) {
    parts.push(`아군 ${STATUS_META[it.allyStatus.id].name}+${it.allyStatus.stacks}`);
  }
  if (it.allyHaste > 0) parts.push(`아군가속-${it.allyHaste}`);

  const hasOffense = (it.damage || 0) > 0 || (it.sanDamage || 0) > 0 || (it.erosion || 0) > 0 || Boolean(it.applyStatus);
  const hasAllySupport = (it.allyShield || 0) > 0 || Boolean(it.allyStatus) || (it.allyHaste || 0) > 0;
  const targetPrefix = !hasOffense && !(it.applyBlind > 0)
    ? (hasAllySupport ? '📣아군지원' : '🛡️자신')
    : (it.aoe || (!hasOffense && it.applyBlind > 0))
    ? '🌐전원'
    : highShieldMode
    ? `🎯🛡️${effTarget ? effTarget.name : '-'}(최고보호막)`
    : `🎯${effTarget ? effTarget.name : '-'}`;
  const stunPrefix = !intentOverride && getStatus(e, 'stun') > 0 ? `💫[기절 ${getStatus(e, 'stun')}] ` : '';
  return `${stunPrefix}${targetPrefix} → ${it.name || '대기'} (${parts.join('/') || '특수'})`;
}

function renderSolomonBossStage(s, e) {
  const targetHero = s.heroes.find((h) => h.id === e.targetHeroId);
  const subTargetHero = s.heroes.find((h) => h.id === (e.tauntedBy || e.subTargetHeroId));
  const phase = e.phase || 1;
  const hpPct = e.maxHp > 0 ? Math.max(0, Math.min(100, (e.hp / e.maxHp) * 100)) : 0;
  const shieldPct = e.maxHp > 0 && e.shield > 0 ? Math.min(100, (e.shield / e.maxHp) * 100) : 0;
  const aliveAltars = s.enemies.filter((x) => x.isAltar && x.hp > 0).length;
    const capPassive = e.hp > 0 && !e.immune
    ? (e.passives || []).find((p) => p.type === 'turnHpCap' || (p.type === 'absoluteBody' && p.hpCapRatio > 0))
    : null;
  let capBadge = '';
  if (capPassive) {
    const capLimit = Math.max(1, Math.floor(e.maxHp * (capPassive.ratio || capPassive.hpCapRatio)));
    const capRemain = Math.max(0, capLimit - (e.hpLostThisTurn || 0));
    capBadge = `<span class="sol-stat-chip" style="background:rgba(15,23,42,0.75); border:1px solid ${capRemain <= 0 ? '#fb7185' : '#7dd3fc'}; color:${capRemain <= 0 ? '#fda4af' : '#bae6fd'};">🔒 한도 ${capRemain}/${capLimit}</span>`;
  }


  const phaseTitles = {
    1: 'PHASE I · 질서의 단죄',
    2: 'PHASE II · 72악마의 결계',
    3: 'PHASE III · 최후의 심판',
  };

  const phaseDots = [1, 2, 3].map((p) => {
    const cls = p < phase ? 'is-cleared' : p === phase ? 'is-current' : '';
    const roman = p === 1 ? 'I' : p === 2 ? 'II' : 'III';
    return `<span class="sol-phase-pip ${cls}">${roman}</span>`;
  }).join('');

  const cls = [
    'solomon-boss-panel',
    `phase-${phase}`,
    e.uid === s.selectedEnemyUid ? 'selected' : '',
    e.hp <= 0 ? 'dead' : '',
    e.immune ? 'immune' : '',
    e.isChant ? 'chant' : '',
    e.isAnnihilation ? 'is-annihilation' : '',
  ].filter(Boolean).join(' ');

  const mainCountBadge = e.immune
    ? `<span class="sol-count-badge is-immune">⛩️ 결계 면역 (${aliveAltars}/3)</span>`
    : e.isAnnihilation
    ? `<span class="sol-count-badge is-annih">☠️ 영창 ${e.count}</span>`
    : e.isChant
    ? `<span class="sol-count-badge is-chant">🔮 영창 ${e.count}</span>`
    : e.actedThisTurn
    ? `<span class="sol-count-badge is-done">주 행동 완료</span>`
    : `<span class="sol-count-badge">⚔️ 주 ⏳${e.count}</span>`;

  const subCountBadge = !e.immune && e.subIntent
    ? (e.subActedThisTurn
      ? `<span class="sol-count-badge is-done">권능 완료</span>`
      : `<span class="sol-count-badge is-sub">👑 권능 ⏳${e.subCount}</span>`)
    : '';

  const subIntentRow = !e.immune && e.subIntent
    ? `
      <div class="intent-box sol-intent-box is-sub-intent ${e.subActedThisTurn ? 'is-done' : ''}">
        <span class="sol-intent-tag">👑권능</span> ${e.subActedThisTurn ? '이번 턴 권능 발동 완료' : formatEnemyIntent(s, e, subTargetHero, e.subIntent)}
      </div>
    `
    : '';

  let breakHtml = '';
  if (e.isAnnihilation) {
    const shieldStart = Math.max(1, e.breakShieldStart || 35);
    const shieldBrokenPct = e.shield <= 0 ? 100 : Math.max(0, Math.min(99, Math.round(((shieldStart - e.shield) / shieldStart) * 100)));
    const hpGoal = e.breakHpGoal || 40;
    const hpTaken = e.breakHpTaken || 0;
    const hpDmgPct = Math.min(100, Math.round((hpTaken / hpGoal) * 100));
    const nullifyLeft = getStatus(e, 'nullify');

    breakHtml = `
      <div class="sol-break-panel">
        <div class="sol-break-head">
          <span>⚠️ 전멸기 [심판의 날] 복합 파훼 (둘 다 달성 시 경직 & 봉인 해제)</span>
          <span>⏳ 지연·여명으로 영창 시간 확보</span>
        </div>
        <div class="sol-break-bars">
          <div class="sol-break-item">
            <div class="sol-break-label">
              <span>🛡️ 결계 파괴 ${nullifyLeft > 0 ? `(🔰${nullifyLeft})` : ''}</span>
              <b>${e.shield <= 0 ? '✅ 파괴 완료' : `잔여 🛡️${e.shield}`}</b>
            </div>
            <div class="sol-break-track"><div class="sol-break-fill is-shield" style="width:${shieldBrokenPct}%"></div></div>
          </div>
          <div class="sol-break-item">
            <div class="sol-break-label">
              <span>⚔️ 체력 피해</span>
              <b>${hpTaken} / ${hpGoal}</b>
            </div>
            <div class="sol-break-track"><div class="sol-break-fill is-dmg" style="width:${hpDmgPct}%"></div></div>
          </div>
        </div>
      </div>
    `;
  }

  return `
    <div class="${cls}" data-entity-id="enemy_${e.uid}" data-action="select-enemy" data-id="${e.uid}">
      <div class="sol-boss-top">
        <div class="sol-boss-crest">
          <span class="sol-boss-tag">✦ EMPEROR OF ORDER ✦</span>
          <span class="sol-phase-subtitle">${phaseTitles[phase] || 'FINAL BOSS'}</span>
        </div>
        <div class="sol-boss-controls">
          <div class="sol-phase-pips" aria-label="솔로몬 페이즈 ${phase}/3">${phaseDots}</div>
          <button class="hero-info-btn sol-inspect-btn" data-action="inspect-enemy" data-id="${e.uid}" title="솔로몬 패시브·패턴 확인">🔍</button>
        </div>
      </div>

      <div class="sol-hp-section">
        <div class="sol-hp-header">
                   <div class="sol-boss-name">
            <span>👑 심판자 솔로몬</span>
            ${e.shield > 0 ? `<span class="sol-stat-chip is-shield">🛡️ ${e.shield}</span>` : ''}
            ${e.markedBonus > 0 ? `<span class="sol-stat-chip is-mark">🎯 표식 +${e.markedBonus}</span>` : ''}
            ${capBadge}
          </div>
          <div class="sol-hp-numbers">
            ${e.immune ? '⛩️ IMMUNE' : `HP <b>${e.hp}</b> / ${e.maxHp}`}
          </div>
        </div>
        <div class="sol-hp-bar-outer ${e.immune ? 'is-immune' : ''}">
          <div class="sol-hp-bar-fill" style="width:${e.immune ? 100 : hpPct}%"></div>
          ${!e.immune && shieldPct > 0 ? `<div class="sol-hp-shield-overlay" style="width:${shieldPct}%"></div>` : ''}
          <div class="sol-hp-ticks" aria-hidden="true"><span></span><span></span><span></span></div>
          <div class="sol-hp-bar-label">
            ${e.immune
              ? `⛩️ 72악마의 결계 — 남은 제단 ${aliveAltars}기 동시 파괴 시 면역 해제`
              : `${Math.ceil(hpPct)}%`}
          </div>
        </div>
      </div>

      <div class="sol-boss-body">
        <div class="sol-sprite-frame">
          <div class="sol-sprite-halo" aria-hidden="true"></div>
          ${renderEntitySprite('enemy', e.id, 'sol-boss-sprite')}
        </div>
        <div class="sol-boss-intel">
          <div class="sol-intel-row">
            <div class="sol-badge-pair">${mainCountBadge}${subCountBadge}</div>
            <span class="sol-passive-link">★ 권능 ${(e.passives || []).length}개 · 🔍</span>
          </div>
          <div class="sol-intent-stack">
            <div class="intent-box sol-intent-box ${e.actedThisTurn && !e.isChant && !e.immune ? 'is-done' : ''}">
              ${!e.immune ? '<span class="sol-intent-tag is-main">⚔️주</span> ' : ''}${formatEnemyIntent(s, e, targetHero)}
            </div>
            ${subIntentRow}
          </div>
          ${renderStatusBadges(e)}
        </div>
      </div>

      ${breakHtml}
    </div>
  `;
}

function renderStandardEnemyCard(s, e) {
  const targetHero = s.heroes.find((h) => h.id === e.targetHeroId);
  const stunStacks = getStatus(e, 'stun');
  const isRevivingAltar = Boolean(e.isAltar && e.hp <= 0 && e.reviveCountdown > 0);

  const cls = [
    e.uid === s.selectedEnemyUid ? 'selected' : '',
    e.hp <= 0 && !isRevivingAltar ? 'dead' : '',
    isRevivingAltar ? 'is-reviving' : '',
    e.immune ? 'immune' : e.isChant ? 'chant' : '',
    e.isAltar ? 'is-altar-card' : '',
  ].filter(Boolean).join(' ');

  const countLabel = isRevivingAltar
    ? `<span class="altar-revive-tag">⏳ ${e.reviveCountdown}턴 후 재구축</span>`
    : e.immune
    ? '🛡️완전 면역'
    : stunStacks > 0
    ? `<span class="stun-tag">💫기절 ${stunStacks}</span> (${e.isChant ? `🔮${e.count}` : `⏳${e.count}`})`
    : e.isChant
    ? `<span class="chant-tag">🔮영창 ${e.count}</span>`
    : e.actedThisTurn
    ? '완료'
    : `⏳${e.count}`;

  const capPassive = e.hp > 0 && !e.immune && Array.isArray(e.passives)
    ? e.passives.find((p) => p.type === 'turnHpCap')
    : null;
  let capHint = '';
  if (capPassive) {
    const capLimit = Math.max(1, Math.floor(e.maxHp * capPassive.ratio));
    const capRemain = Math.max(0, capLimit - (e.hpLostThisTurn || 0));
    capHint = `<div class="enemy-passive-hint" style="color:${capRemain <= 0 ? '#fb7185' : '#7dd3fc'};">🔒 경화 잔여 한도: ${capRemain}/${capLimit} (도트 관통)</div>`;
  }

  const swiftPassive = e.hp > 0 && Array.isArray(e.passives)
    ? e.passives.find((p) => p.type === 'swiftPunish')
    : null;
  let swiftHint = '';
  if (swiftPassive) {
    const th = swiftPassive.threshold || 2;
    const cur = (s.swiftUsedThisTurn || 0) % th;
    swiftHint = `<div class="enemy-passive-hint" style="color:${cur === th - 1 ? '#fb7185' : '#fcd34d'};">⚡ 신속 감시: ${cur}/${th} (${th}회마다 발동)</div>`;
  }

  const passiveHint = !isRevivingAltar && Array.isArray(e.passives) && e.passives.length > 0
    ? `<div class="enemy-passive-hint">★ 패시브 ${e.passives.length}개 · 🔍 터치로 패턴/확률 확인</div>`
    : '';

  const intentArea = isRevivingAltar
    ? `<div class="altar-revive-box">⛩️ 파괴됨 — <b>${e.reviveCountdown}턴 후</b> 체력 55%로 재구축! 다른 제단을 빠르게 파괴하세요.</div>`
    : `<div class="intent-box">${formatEnemyIntent(s, e, targetHero)}</div>`;

  return `
    <div class="enemy-card ${cls}" data-entity-id="enemy_${e.uid}" data-action="select-enemy" data-id="${e.uid}">
      <div class="unit-head">
        ${renderEntitySprite('enemy', e.id)}
        <div class="unit-meta">
          <div class="hero-name">
            <span>${e.name} ${e.shield > 0 ? `🛡️${e.shield}` : ''} ${e.markedBonus > 0 ? `🎯+${e.markedBonus}` : ''}</span>
            <button class="hero-info-btn" data-action="inspect-enemy" data-id="${e.uid}" title="적 패시브·스킬 확률 확인">🔍</button>
          </div>
          <div class="stat-label"><span>HP ${e.hp}/${e.maxHp}</span><span>${countLabel}</span></div>
          <div class="bar-wrap"><div class="hp-fill" style="width:${(e.hp / e.maxHp) * 100}%"></div></div>
        </div>
      </div>
      ${intentArea}
      ${isRevivingAltar ? '' : renderStatusBadges(e)}
      ${capHint}
      ${swiftHint}
      ${passiveHint}
    </div>
  `;
}

export function renderCombatScene(run, devMode = false) {
  const s = run.combat;

  const solomonBoss = s.enemies.find((e) => e.id === 'solomon');
  const otherEnemies = solomonBoss ? s.enemies.filter((e) => e !== solomonBoss) : s.enemies;

  const solomonStageHtml = solomonBoss ? renderSolomonBossStage(s, solomonBoss) : '';
  const enemiesGridHtml = otherEnemies.length > 0
    ? `<div class="enemy-grid ${solomonBoss ? 'is-solomon-adds' : ''}">${otherEnemies.map((e) => renderStandardEnemyCard(s, e)).join('')}</div>`
    : '';

  const selectedHero = s.heroes.find((h) => h.id === s.selectedHeroId && h.alive);
  const gloriaHtml = s.gloriaCards.map((c) => {
    const used = c.limitType === 'turn'
      ? (s.gloriaUsedTurn[c.id] || 0)
      : c.limitType === 'combat'
      ? (s.gloriaUsedCombat[c.id] || 0)
      : 0;
    const limText = c.limitType === 'none' ? '무제한' : `${used}/${c.limitMax}`;
    const burnUnavailable =
      c.id === 'burn' &&
      !s.hand.some((hc) => hc.isStigma) &&
      !(s.blindTurns > 0) &&
      !(selectedHero && getStatus(selectedHero, 'stun') > 0);
    const dis = Boolean(s.gloriaSealed) || s.hope < c.cost || used >= c.limitMax || s.status !== 'playing' || burnUnavailable;
    return `
      <div class="gloria-card ${dis ? 'disabled' : ''}" data-action="play-gloria" data-id="${c.id}">
        <div class="gloria-top"><span>🔥${c.cost} ${c.name}</span><span>${limText}</span></div>
        <div class="gloria-desc">${c.desc}</div>
      </div>
    `;
  }).join('');

  const handHtml = s.hand.map((c) => {
    // 1. 기절 카드 (맹목에 가려지지 않음)
    if (isCardStunned(s, c)) {
      const owner = s.heroes.find((h) => h.id === c.ownerHeroId);
      const stacks = getStatus(owner, 'stun');
      return `
        <div class="skill-card stun-card" data-action="play-card" data-id="${c.uid}">
          <div>
            <div class="card-top"><span class="card-cost">0</span><span class="card-owner">${c.ownerName}</span></div>
            <div class="card-title">💫 기절</div>
          </div>
          <div class="card-desc">사용 시 기절 -1 (남은 ${stacks}) · 비신속 · 턴 종료 -1</div>
        </div>
      `;
    }

    // 2. 패닉 카드 (맹목에 가려지지 않음)
    if (isCardPanicked(s, c)) {
      const owner = s.heroes.find((h) => h.id === c.ownerHeroId);
      const base = run.arachne.includes('will_1A') ? 30 : 15;
      const chance = Math.min(100, base + (owner ? owner.panicFails * 20 + (owner.panicBoost || 0) : 0));
      return `
        <div class="skill-card panic-card" data-action="play-card" data-id="${c.uid}">
          <div>
            <div class="card-top"><span class="card-cost">0</span><span class="card-owner">${c.ownerName}</span></div>
            <div class="card-title">😱 패닉</div>
          </div>
          <div class="card-desc">${chance}% 회복 (정신 35 복구)</div>
        </div>
      `;
    }

    // 3. 맹목 필드 효과로 은폐된 카드 (스티그마는 제외)
    if (isCardBlinded(s, c)) {
      return `
        <div class="skill-card blind-card ${s.status !== 'playing' ? 'cant-afford' : ''}" data-action="play-card" data-id="${c.uid}">
          <div>
            <div class="card-top"><span class="card-cost">?</span><span class="card-owner">???</span></div>
            <div class="card-title">🕶️ ???</div>
          </div>
          <div class="card-desc">맹목 상태 — 카드 내용과 비용이 가려졌습니다.</div>
        </div>
      `;
    }

    const eff = getCardEffectiveStats(c);
    const cls = [
      c.isStigma
        ? 'stigma-card'
        : c.isDeepTrauma
        ? 'trauma-card'
        : c.isAdvice
        ? (c.adviceUnlocked ? 'advice-card unlocked' : 'advice-card')
        : '',
      c.retain ? 'retain-card' : '',
    ].join(' ');
    const dispCost = s.decreeActive && !c.isStigma ? Math.max(0, c.cost - 2) : c.cost;
    const cant = s.mana < dispCost || s.status !== 'playing';

    const extraTags = [];
    if (c.chargeMax > 0) {
      const bonusTxt = c.chargeDmg
        ? `피해 ${eff.damage}`
        : c.chargeShield
        ? `보호막 ${eff.shield}`
        : `+${eff.held}`;
      const critMark = c.chargeCritAt && eff.held >= c.chargeCritAt ? ' 💥확정치명' : '';
      extraTags.push(`<div class="charge-prog">⏳ 축적 ${eff.held}/${c.chargeMax} (현재 ${bonusTxt}${critMark})</div>`);
    } else if (c.retain) {
      extraTags.push('<div class="retain-prog">📌 보존 (턴 종료 유지)</div>');
    }
    if (c.exhaust) {
      extraTags.push('<div class="retain-prog" style="color:#fda4af;">🔥 소멸 (사용 시 이번 전투 제외)</div>');
    }

    if (c.isAdvice) {
      extraTags.push(`<div class="advice-prog">${c.adviceUnlocked ? '✨ 각성 완료' : `🔓 ${c.adviceProgress}/${c.adviceGoal} · ${c.condText}`}</div>`);
    } else if (c.isDeepTrauma && !c.traumaUnlocked) {
      extraTags.push(`<div class="advice-prog">🌑 극복 ${c.traumaProgress || 0}/${c.traumaGoal || 2}</div>`);
    }

    return `
      <div class="skill-card ${cls} ${cant ? 'cant-afford' : ''}" data-action="play-card" data-id="${c.uid}">
        <div>
          <div class="card-top">
            <span class="card-cost">${dispCost}${s.decreeActive && !c.isStigma ? '⚡' : ''}</span>
            <span class="card-owner">${c.ownerName}</span>
          </div>
          <div class="card-title">${c.name}</div>
        </div>
        <div>
          <div class="card-desc">${c.desc}</div>
          ${extraTags.join('')}
        </div>
      </div>
    `;
  }).join('');

  const turnBuffs = [];
  if (s.nextAttackBonus > 0) turnBuffs.push(`⚔️ 다음 공격 피해 +${s.nextAttackBonus}`);
  if (s.turnCritBonus > 0) turnBuffs.push(`💥 이번 턴 치명타 +${s.turnCritBonus}%`);
  if (s.markDoubleThisTurn) turnBuffs.push('🎯 이번 턴 표식 부여량 2배');
  if (s.swiftPunishBlocked) turnBuffs.push('🤫 이번 턴 적 [신속 감시] 무효화');

  let actionBtn = `<button class="btn" data-action="end-turn">턴 종료</button>`;
  if (s.status === 'victory') actionBtn = `<button class="btn btn-green" data-action="combat-victory">승리! 보상 ▶</button>`;
  else if (s.status === 'defeat') actionBtn = `<button class="btn btn-gold" data-action="handle-defeat">전멸 결과 ▶</button>`;

  const gloriaSealOverlay = s.gloriaSealed
    ? `
      <div class="gloria-chain-overlay" aria-hidden="true">
        <svg class="gloria-chain-svg" viewBox="0 0 420 130" preserveAspectRatio="none">
          <defs>
            <filter id="chainShadow" x="-10%" y="-10%" width="120%" height="120%">
              <feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="#000000" flood-opacity="0.9"/>
            </filter>
          </defs>
          <g class="chain-strand strand-a" filter="url(#chainShadow)">
            <line x1="-15" y1="8" x2="435" y2="122" stroke="#090a10" stroke-width="11" stroke-dasharray="15 7" stroke-linecap="round"/>
            <line x1="-15" y1="8" x2="435" y2="122" stroke="#334155" stroke-width="6.5" stroke-dasharray="15 7" stroke-linecap="round"/>
            <line x1="-15" y1="8" x2="435" y2="122" stroke="#94a3b8" stroke-width="1.6" stroke-dasharray="5 17" stroke-linecap="round"/>
          </g>
          <g class="chain-strand strand-b" filter="url(#chainShadow)">
            <line x1="435" y1="8" x2="-15" y2="122" stroke="#090a10" stroke-width="11" stroke-dasharray="15 7" stroke-linecap="round"/>
            <line x1="435" y1="8" x2="-15" y2="122" stroke="#334155" stroke-width="6.5" stroke-dasharray="15 7" stroke-linecap="round"/>
            <line x1="435" y1="8" x2="-15" y2="122" stroke="#94a3b8" stroke-width="1.6" stroke-dasharray="5 17" stroke-linecap="round"/>
          </g>
          <g class="chain-strand strand-c" filter="url(#chainShadow)">
            <line x1="-10" y1="65" x2="430" y2="65" stroke="#090a10" stroke-width="9.5" stroke-dasharray="13 7" stroke-linecap="round"/>
            <line x1="-10" y1="65" x2="430" y2="65" stroke="#1e293b" stroke-width="5.5" stroke-dasharray="13 7" stroke-linecap="round"/>
            <line x1="-10" y1="65" x2="430" y2="65" stroke="#64748b" stroke-width="1.4" stroke-dasharray="4 16" stroke-linecap="round"/>
          </g>
        </svg>
        <div class="gloria-seal-lock">
          <span class="seal-lock-title">⛓️ 희망의 족쇄 · 봉인됨</span>
          <span class="seal-lock-sub">솔로몬 3페이즈 전멸기 파훼 시 해제</span>
        </div>
      </div>
    `
    : '';

  return `
    <div class="top-bar">
      <div class="resources">
        <span>${s.turn}턴</span>
        <span class="mana">💎${s.mana}/${s.maxMana}</span>
        <span class="hope">🔥${s.hope}/${s.maxHope}</span>
      </div>
      <div>
        ${devMode && s.status === 'playing' ? `<button class="btn btn-dark" data-action="debug-nuke">🧪100피해</button>` : ''}
        ${actionBtn}
      </div>
    </div>
    ${renderRelicBar(run)}
    ${solomonStageHtml}
    ${enemiesGridHtml}
    <div class="log-box">${s.logs.join('<br>')}</div>
    <div class="party-grid">${renderPartyCards(run, s.selectedHeroId, 'select-hero', true)}</div>
    ${s.blindTurns > 0 ? `<div class="blind-banner">🕶️ 필드 효과 [맹목 ${s.blindTurns}턴] — 패의 일반 카드 내용·비용 은폐 중 (스티그마·패닉·기절 제외)</div>` : ''}
    ${turnBuffs.length > 0 ? `<div class="buff-banner">${turnBuffs.join(' · ')}</div>` : ''}
    ${s.decreeActive ? `<div class="decree-banner">📜 황녀의 칙령 활성 중! 다음 스킬 비용 -2 · [신속] · 피해/보호막 +25%</div>` : ''}
    ${s.allSwiftThisTurn ? `<div class="decree-banner">🤫 침묵의 지휘 활성 중! 이번 턴 모든 패 [신속]</div>` : ''}
    <div class="section-label" style="align-items:center;">
      <span>🕯️ 글로리아 지휘 슬롯</span>
      ${s.gloriaSealed
        ? `<span class="gloria-seal-badge is-sealed">⛓️ 봉인 중 (전멸기 파훼로 해제)</span>`
        : s.gloriaResealTurns > 0
        ? `<span class="gloria-seal-badge is-unlocked">✨ 봉인 해제 중 (재봉인까지 ${s.gloriaResealTurns}턴)</span>`
        : ''}
    </div>
    <div class="gloria-slot-wrap ${s.gloriaSealed ? 'is-sealed' : ''}" data-gloria-wrap="1">
      <div class="gloria-grid">${gloriaHtml}</div>
      ${gloriaSealOverlay}
    </div>
    <div class="section-label" style="align-items:center;">
      <span>손패 (${s.hand.length})</span>
      <div class="pile-btn-group">
        <button class="pile-btn" data-action="open-pile" data-id="draw">📚 남은 덱 (${s.drawPile.length})</button>
        <button class="pile-btn" data-action="open-pile" data-id="discard">🗑️ 버린 덱 (${s.discardPile.length})</button>
        ${(s.exhaustPile && s.exhaustPile.length > 0)
          ? `<button class="pile-btn" data-action="open-pile" data-id="exhaust" style="border-color:#fb7185; color:#fda4af;">🔥 소멸 (${s.exhaustPile.length})</button>`
          : ''}
      </div>
    </div>
    <div class="hand-row">${handHtml}</div>
  `;
}
