import { STATUS_META, renderStatusBadges } from '../data/statuses.js';
import { getRelicById } from '../data/relics.js';
import { icon } from './icons.js';
import { renderEntitySprite, renderDialoguePortrait, renderStandingIllustration } from './sprites.js';
import { SOLOMON_P3_INTENTS, getSolomonPhase3BreakGoal } from '../engine/combatEngine.js';

export const NODE_META = {
  start: { icon: icon('start'), label: '거점' },
  combat: { icon: icon('combat'), label: '전투' },
  elite: { icon: icon('elite'), label: '정예' },
  event: { icon: icon('event'), label: '사건' },
  rest: { icon: icon('rest'), label: '정비' },
  wall: { icon: icon('wall'), label: '성벽' },
  gate_north: { icon: icon('gate'), label: '북문보스' },
  gate_south: { icon: icon('gate'), label: '남문보스' },
  gimmick_west: { icon: icon('gimmick_west'), label: '결계장치' },
  gimmick_east: { icon: icon('gimmick_east'), label: '정화첨탑' },
  palace: { icon: icon('palace'), label: '황궁' },
};

export const TIER_BADGE = {
  normal: '<span class="tier-tag normal">일반</span>',
  despair: '<span class="tier-tag despair">절망</span>',
  annihilation: '<span class="tier-tag annihilation">전멸</span>',
};

export function renderRelicBar(run) {
  const ids = (run && run.relics) || [];
  if (ids.length === 0) return '';
  const items = ids.map((id) => {
    const r = getRelicById(id);
    return r ? `<span class="relic-chip" title="${r.name}: ${r.desc}">${r.icon} ${r.name}</span>` : '';
  }).join('');
  return `
    <div class="relic-bar" data-action="open-relics">
      <span class="relic-bar-label">${icon('relic')} 유물(${ids.length})</span>
      <div class="relic-chip-list">${items}</div>
    </div>
  `;
}

export function renderPartyCards(run, selectedHeroId, clickAction, showFides = false) {
  return run.heroes.map((h) => {
    const isSel = h.id === selectedHeroId;
    const effMax = Math.max(0, h.baseMaxSan - h.erosion);
    const hpPct = (h.hp / h.maxHp) * 100;
    const sanPct = (h.san / h.baseMaxSan) * 100;
    const eroPct = (h.erosion / h.baseMaxSan) * 100;
    const thresholdPos = (50 / h.baseMaxSan) * 100;
    const lock = h.erosion >= 50 && !h.fidesAwakened;

    let badge = '';
    if (!h.alive) badge = h.corrupted ? '🟣변이' : '💀사망';
    else if (h.isPanicked) badge = '😱패닉';
    else if (h.isNearDeath) badge = '⚠️빈사';

    let fidesHtml = '';
    if (showFides && run.combat) {
      const cost = run.arachne.includes('will_3') ? 0 : h.fides.sanCost;
      const can = h.alive && h.fidesAwakened && h.fidesCd === 0 && h.san >= cost && run.combat.status === 'playing';
      fidesHtml = h.fidesAwakened
        ? `<button class="fides-btn ${can ? '' : 'disabled'}" data-action="use-fides" data-id="${h.id}">
             🌟 ${h.fides.name} (정신${cost}${h.fidesCd > 0 ? `/쿨${h.fidesCd}` : ''})
           </button>`
        : `<div class="fides-btn disabled">각성 시련 ${h.fidesProgress || 0}/${h.fidesGoal || 50} (${h.fidesCond || ''})</div>`;
    } else if (!h.fidesAwakened) {
      fidesHtml = `<div class="fides-mini">✨ 각성 시련 ${h.fidesProgress || 0}/${h.fidesGoal || 50} (${h.fidesCond || ''})</div>`;
    }

    const statusHtml = showFides ? renderStatusBadges(h) : '';
    const spriteHtml = renderEntitySprite('hero', h.id, showFides ? '' : 'mini');

    return `
      <div class="hero-card ${isSel ? 'selected' : ''} ${h.isPanicked ? 'panicked' : ''} ${!h.alive ? 'dead' : ''}"
           data-entity-id="hero_${h.id}" data-action="${clickAction}" data-id="${h.id}">
        <div class="unit-head">
          ${spriteHtml}
          <div class="unit-meta">
            <div class="hero-name">
              <span>${h.name} ${h.shield > 0 ? `${icon('shield')}${h.shield}` : ''} ${badge}</span>
              ${showFides ? `<button class="hero-info-btn" data-action="inspect-hero" data-id="${h.id}" title="패시브·보유 덱 확인">🔍</button>` : ''}
            </div>
            <div class="stat-label"><span>HP</span><span>${h.hp}/${h.maxHp} (덱${h.deck.length})</span></div>
            <div class="bar-wrap"><div class="hp-fill" style="width:${hpPct}%"></div></div>
          </div>
        </div>
        <div class="stat-label">
          <span>정신 ${lock ? '🔒' : ''}${h.fidesAwakened ? '✨' : ''}</span>
          <span>${h.san}/${effMax} (침식${h.erosion})</span>
        </div>
        <div class="bar-wrap">
          <div class="san-fill" style="width:${sanPct}%"></div>
          <div class="erosion-fill" style="width:${eroPct}%"></div>
          <div class="threshold-line" style="right:${thresholdPos}%"></div>
        </div>
        ${statusHtml}
        ${fidesHtml}
      </div>
    `;
  }).join('');
}

function renderModalCardItem(c, combatState = null) {
  const owner = combatState ? combatState.heroes.find((h) => h.id === c.ownerHeroId) : null;
  const isPanicked = Boolean(owner && owner.alive && owner.isPanicked && !c.isStigma && !c.isAdvice);

  let cls = 'modal-card';
  if (isPanicked) cls += ' panic-card';
  else if (c.isStigma) cls += ' stigma-card';
  else if (c.isDeepTrauma) cls += ' trauma-card';
  else if (c.isAdvice) cls += c.adviceUnlocked ? ' advice-card unlocked' : ' advice-card';

  const lockMark = c.unremovable ? ' 🔒' : '';
  const extraLine = c.isAdvice
    ? `<div class="advice-prog">${c.adviceUnlocked ? '✨ 각성 완료' : `🔓 ${c.adviceProgress}/${c.adviceGoal} · ${c.condText}`}</div>`
    : c.isDeepTrauma && !c.traumaUnlocked
    ? `<div class="advice-prog">🌑 해금 진행 ${c.traumaProgress || 0}/${c.traumaGoal || 2}</div>`
    : '';

  return `
    <div class="${cls}">
      <div class="card-top">
        <span class="card-cost">${isPanicked ? 0 : c.cost}</span>
        <span class="card-owner">${c.ownerName || ''}${lockMark}</span>
      </div>
      <div class="card-title">${isPanicked ? `😱 패닉 (${c.name})` : c.name}</div>
      <div class="card-desc">${isPanicked ? '소유자 패닉 중 — 사용 시 회복 판정' : c.desc}</div>
      ${extraLine}
    </div>
  `;
}

function formatSkillDetail(s, baseCount, baseChant) {
  const effects = [];
  if (s.applyBlind > 0) effects.push(`🕶️맹목 ${s.applyBlind}턴`);
  if (s.aoe) effects.push('🌐광역');
  if (s.targetHighestShield) effects.push('🎯최고보호막 우선');
  if (s.shieldBreakRatio > 0) effects.push(`방벽 ${Math.round(s.shieldBreakRatio * 100)}% 파쇄`);
  if (s.damage > 0) effects.push(s.hits > 1 ? `피해 ${s.damage}×${s.hits}` : `피해 ${s.damage}`);
  if (s.sanDamage > 0) effects.push(`정신 피해 ${s.sanDamage}`);
  if (s.erosion > 0) effects.push(`침식 +${s.erosion}`);
  if (s.isInquisition) effects.push('패의 낙인 1장당 힘+1·전원 침식+4');
  if (s.drainHope > 0) effects.push(`글로리아 희망 -${s.drainHope}`);
  if (s.applyStatus && STATUS_META[s.applyStatus.id]) {
    effects.push(`아군 [${STATUS_META[s.applyStatus.id].name} ${s.applyStatus.stacks}]`);
  }
  if (s.injectSolomonStigma > 0) effects.push(`[보존] 심판의 낙인 ${s.injectSolomonStigma}장 각인`);
  if (s.injectStigma > 0) effects.push(`스티그마 ${s.injectStigma}장 주입`);
  if (s.selfShield > 0) effects.push(`자신 보호막 +${s.selfShield}`);
  if (s.healSelf > 0) effects.push(`자신 체력 +${s.healSelf}`);
  if (s.selfStatus && STATUS_META[s.selfStatus.id]) {
    effects.push(`자신 [${STATUS_META[s.selfStatus.id].name} +${s.selfStatus.stacks}]`);
  }
  if (s.allyShield > 0) effects.push(`아군 보호막 +${s.allyShield}`);
  if (s.allyStatus && STATUS_META[s.allyStatus.id]) {
    effects.push(`아군 [${STATUS_META[s.allyStatus.id].name} +${s.allyStatus.stacks}]`);
  }
  if (s.allyHaste > 0) effects.push(`아군 행동 가속 -${s.allyHaste}`);

  const isChant = typeof s.isChant === 'boolean' ? s.isChant : baseChant;
  const cnt = s.count || baseCount || 3;
  const timing = isChant ? `🔮영창 ${cnt}` : `⏳카운트 ${cnt}`;
  return `${timing} · ${effects.join(' · ') || '특수 행동'}`;
}

export function renderModal(run, modal) {
  if (!run || !modal) return '';

  // 1. 전투 덱 확인 모달
  // 1. 전투 덱 확인 모달 (남은 덱 · 버린 덱 · 소멸 더미)
  if (modal.type === 'pile' && run.combat) {
    const s = run.combat;
    const exhaustList = s.exhaustPile || [];
    const pileKind = modal.pile === 'exhaust' ? 'exhaust' : modal.pile === 'discard' ? 'discard' : 'draw';
    const list = pileKind === 'draw'
      ? [...s.drawPile].sort((a, b) => (a.ownerName || '').localeCompare(b.ownerName || '') || a.cost - b.cost || a.name.localeCompare(b.name))
      : pileKind === 'exhaust'
      ? [...exhaustList].reverse()
      : [...s.discardPile].reverse();

    const headerTitle = pileKind === 'draw'
      ? `📚 남은 덱 (${s.drawPile.length}장)`
      : pileKind === 'exhaust'
      ? `🔥 소멸 더미 (${exhaustList.length}장)`
      : `🗑️ 버린 덱 (${s.discardPile.length}장)`;

    const noteText = pileKind === 'draw'
      ? '※ 드로우 순서 보호를 위해 영웅·비용순으로 정렬해 표시됩니다.'
      : pileKind === 'exhaust'
      ? '※ 이번 전투에서 소멸된 카드입니다. 다음 전투에 자동으로 복구됩니다.'
      : '※ 최근에 버려진 카드가 위쪽에 표시됩니다.';

    const bodyHtml = list.length > 0
      ? `<div class="modal-card-grid">${list.map((c) => renderModalCardItem(c, s)).join('')}</div>`
      : `<div class="modal-empty">현재 이 더미에 카드가 없습니다.</div>`;

    return `
      <div class="modal-backdrop" data-action="close-modal">
        <div class="modal-box" data-action="modal-stay">
          <div class="modal-header">
            <span>${headerTitle}</span>
            <button class="btn btn-dark" data-action="close-modal">닫기 ✕</button>
          </div>
          <div class="reward-tabs">
            <button class="reward-tab ${pileKind === 'draw' ? 'active' : ''}" data-action="open-pile" data-id="draw">📚 남은 (${s.drawPile.length})</button>
            <button class="reward-tab ${pileKind === 'discard' ? 'active' : ''}" data-action="open-pile" data-id="discard">🗑️ 버린 (${s.discardPile.length})</button>
            <button class="reward-tab ${pileKind === 'exhaust' ? 'active' : ''}" data-action="open-pile" data-id="exhaust">🔥 소멸 (${exhaustList.length})</button>
          </div>
          <div class="modal-note">${noteText}</div>
          <div class="modal-scroll">${bodyHtml}</div>
        </div>
      </div>
    `;
  }

  // 2. 영웅 상세 모달
  if (modal.type === 'hero') {
    const hero = run.heroes.find((h) => h.id === modal.heroId) || run.heroes[0];
    if (!hero) return '';

    const effMax = Math.max(0, hero.baseMaxSan - hero.erosion);
    const eroGoal = run.difficulty && run.difficulty.id === 'jeolpil' ? 35 : 50;
    const fidesCost = run.arachne.includes('will_3') ? 0 : hero.fides.sanCost;
    const heroTabs = run.heroes.map((h) => `
      <button class="hero-tab ${h.id === hero.id ? 'active' : ''}" data-action="inspect-hero" data-id="${h.id}">
        ${h.name} (${h.deck.length})
      </button>
    `).join('');

    const deckHtml = hero.deck.length > 0
      ? `<div class="modal-card-grid">${hero.deck.map((c) => renderModalCardItem(c, null)).join('')}</div>`
      : `<div class="modal-empty">보유 중인 카드가 없습니다.</div>`;

    return `
      <div class="modal-backdrop" data-action="close-modal">
        <div class="modal-box" data-action="modal-stay">
          <div class="modal-header">
            <span>🔍 ${hero.name} 상세 정보</span>
            <button class="btn btn-dark" data-action="close-modal">닫기 ✕</button>
          </div>
          <div class="hero-tab-row">${heroTabs}</div>
          <div class="modal-scroll">
            <div class="modal-info-card">
              <div class="hero-name">${hero.name} · <span style="color:#a0a0b8; font-weight:normal; font-size:0.76rem">${hero.title}</span></div>
              <div class="modal-stats">HP ${hero.hp}/${hero.maxHp} · 정신 ${hero.san}/${effMax} (기본최대 ${hero.baseMaxSan}) · 침식 ${hero.erosion}</div>
              <div class="modal-trait"><b>★ 고유 패시브:</b> ${hero.passiveDesc || '-'}</div>
              <div class="modal-trait">
                <b>🌟 피데스 [${hero.fides.name}]</b> (정신 ${fidesCost} / 쿨 ${hero.fides.maxCd}턴)<br>
                ${hero.fides.desc}
              </div>
              <div class="modal-trait" style="color:${hero.fidesAwakened ? '#fde047' : '#94a3b8'}">
                ${hero.fidesAwakened
                  ? '✨ 피데스 각성 완료 (패닉 면역 & 임계점 50 해제)'
                  : `🔒 미각성 — 각성 진행 ${hero.fidesProgress || 0}/${hero.fidesGoal || 50} (시련 +2 / 휴식교류 +5 / 침식${eroGoal}+승리 +6 / 빈사생존 +7 / 조언해금 +8)`}
              </div>
            </div>
            <div class="section-label"><span>🃏 개인 보유 카드 (${hero.deck.length}장)</span></div>
            ${deckHtml}
          </div>
        </div>
      </div>
    `;
  }

  // 3. 전투 중 적 상세 모달 (패시브 · 상태이상 · 가중치 스킬 확률표)
  if (modal.type === 'enemy' && run.combat) {
    const enemies = run.combat.enemies;
    const enemy = enemies.find((e) => e.uid === modal.enemyUid) || enemies.find((e) => e.hp > 0) || enemies[0];
    if (!enemy) return '';

    const enemyTabs = enemies.map((e) => `
      <button class="hero-tab ${e.uid === enemy.uid ? 'active' : ''}" style="${e.hp <= 0 ? 'opacity:0.45;' : ''}" data-action="inspect-enemy" data-id="${e.uid}">
        ${e.name.replace(/ \(.+\)/, '')} ${e.hp <= 0 ? '💀' : `(${e.hp})`}
      </button>
    `).join('');

    const passivesHtml = Array.isArray(enemy.passives) && enemy.passives.length > 0
      ? enemy.passives.map((p) => `
          <div class="modal-trait"><b>★ ${p.name}:</b> ${p.desc}</div>
        `).join('')
      : `<div class="modal-trait" style="color:#94a3b8;">보유 중인 고유 패시브가 없습니다.</div>`;

        let skillsHtml = '';
    if (Array.isArray(enemy.skills) && enemy.skills.length > 0) {
      const totalW = enemy.skills.reduce((sum, s) => sum + (s.weight > 0 ? s.weight : 1), 0);
      skillsHtml = enemy.skills.map((s) => {
        const w = s.weight > 0 ? s.weight : 1;
        const pct = Math.round((w / totalW) * 100);
        const isCurrent = enemy.intent && (enemy.intent.id ? enemy.intent.id === s.id : enemy.intent.name === s.name);
        return `
          <div class="skill-pool-item ${isCurrent ? 'current-intent' : ''}">
            <div class="skill-pool-head">
              <span>${isCurrent ? '▶ ' : ''}${s.name} ${s.noRepeat ? '<span class="mini-tag">연속불가</span>' : ''}</span>
              <span class="weight-badge">${pct}% (가중치 ${w})</span>
            </div>
            <div class="skill-pool-desc">${formatSkillDetail(s, enemy.baseMaxCount, enemy.baseIsChant)}</div>
          </div>
        `;
      }).join('');
    } else if (enemy.id === 'solomon' && enemy.phase === 3) {
      const dmgGoal = getSolomonPhase3BreakGoal(run, enemy.annihBreaks || 0);
      const eastCleared = Boolean(run && run.gimmicks && run.gimmicks.east);
      const p3Mark = SOLOMON_P3_INTENTS.mark;
      const p3Inq = SOLOMON_P3_INTENTS.inquisition;
      const p3Judg = SOLOMON_P3_INTENTS.judgment;
      const curStep = (enemy.p3Cycle || 0) % 3;
      skillsHtml = `
        <div class="skill-pool-item ${curStep === 0 ? 'current-intent' : ''}">
          <div class="skill-pool-head"><span>1주기: ${p3Mark.name}</span><span class="weight-badge">고정 순환</span></div>
          <div class="skill-pool-desc">${formatSkillDetail(p3Mark, p3Mark.count, p3Mark.isChant)}</div>
        </div>
        <div class="skill-pool-item ${curStep === 1 ? 'current-intent' : ''}">
          <div class="skill-pool-head"><span>2주기: ${p3Inq.name}</span><span class="weight-badge">고정 순환</span></div>
          <div class="skill-pool-desc">${formatSkillDetail(p3Inq, p3Inq.count, p3Inq.isChant)}</div>
        </div>
        <div class="skill-pool-item ${curStep === 2 ? 'current-intent' : ''}">
          <div class="skill-pool-head"><span>3주기: ${p3Judg.name}</span><span class="weight-badge">고정 순환</span></div>
          <div class="skill-pool-desc">${formatSkillDetail(p3Judg, p3Judg.count, p3Judg.isChant)} (결계 보호막 ${eastCleared ? 20 : 35}·절대방어 ${eastCleared ? 1 : 2} 파괴 + 체력 피해 ${dmgGoal} 달성 시 파훼)</div>
        </div>
      `;
    } else if (enemy.intent) {
      skillsHtml = `
        <div class="skill-pool-item current-intent">
          <div class="skill-pool-head"><span>▶ ${enemy.intent.name}</span><span class="weight-badge">고정</span></div>
          <div class="skill-pool-desc">${formatSkillDetail(enemy.intent, enemy.maxCount, enemy.isChant)}</div>
        </div>
      `;
    }

    let subSkillsSectionHtml = '';
    if (Array.isArray(enemy.subSkills) && enemy.subSkills.length > 0) {
      const subTotalW = enemy.subSkills.reduce((sum, s) => sum + (s.weight > 0 ? s.weight : 1), 0);
      const subItems = enemy.subSkills.map((s) => {
        const w = s.weight > 0 ? s.weight : 1;
        const pct = Math.round((w / subTotalW) * 100);
        const isCurrent = enemy.subIntent && enemy.subIntent.id === s.id;
        return `
          <div class="skill-pool-item ${isCurrent ? 'current-intent' : ''}">
            <div class="skill-pool-head">
              <span>${isCurrent ? '▶ ' : ''}${s.name} ${s.noRepeat ? '<span class="mini-tag">연속불가</span>' : ''}</span>
              <span class="weight-badge">${pct}% (가중치 ${w})</span>
            </div>
            <div class="skill-pool-desc">${formatSkillDetail(s, s.count || 2, false)}</div>
          </div>
        `;
      }).join('');
      subSkillsSectionHtml = `
        <div class="section-label"><span>👑 권능 (턴당 추가 행동 스킬 풀)</span></div>
        <div class="skill-pool-list">${subItems}</div>
      `;
    }

    return `
      <div class="modal-backdrop" data-action="close-modal">
        <div class="modal-box" data-action="modal-stay">
          <div class="modal-header">
            <span>👹 적 상세 정보</span>
            <button class="btn btn-dark" data-action="close-modal">닫기 ✕</button>
          </div>
          <div class="hero-tab-row">${enemyTabs}</div>
          <div class="modal-scroll">
            <div class="modal-info-card">
              <div class="hero-name">${enemy.name}</div>
              <div class="modal-stats">
                HP ${enemy.hp}/${enemy.maxHp} · 보호막 ${enemy.shield || 0} · ${enemy.immune ? '🛡️완전 면역' : enemy.isChant ? `🔮영창 ${enemy.count}` : `⏳카운트 ${enemy.count}`}
              </div>
              ${renderStatusBadges(enemy)}
              <div style="margin-top:6px;">${passivesHtml}</div>
            </div>
            <div class="section-label"><span>🎲 주 행동 스킬 풀 (가중치 · 발동 확률)</span></div>
            <div class="skill-pool-list">${skillsHtml}</div>
            ${subSkillsSectionHtml}
          </div>
        </div>
      </div>
    `;
  }

  // 4. 보유 유물 상세 모달
  if (modal.type === 'relics') {
    const list = (run.relics || []).map((id) => getRelicById(id)).filter(Boolean);
    const bodyHtml = list.length > 0
      ? list.map((r) => `
          <div class="modal-info-card">
            <div class="hero-name">${r.icon} ${r.name} <span class="tier-tag normal">${r.rarity}</span></div>
            <div class="modal-trait">${r.desc}</div>
          </div>
        `).join('')
      : `<div class="modal-empty">아직 보유한 유물이 없습니다. 정예·중간보스·잔향 전투에서 획득할 수 있습니다.</div>`;

    return `
      <div class="modal-backdrop" data-action="close-modal">
        <div class="modal-box" data-action="modal-stay">
          <div class="modal-header">
            <span>🏺 보유 유물 (${list.length}개)</span>
            <button class="btn btn-dark" data-action="close-modal">닫기 ✕</button>
          </div>
          <div class="modal-scroll">${bodyHtml}</div>
        </div>
      </div>
    `;
  }

  return '';
}

export function renderDialogueOverlay(dialogue) {
  if (!dialogue || !dialogue.lines || !dialogue.lines[dialogue.index]) return '';
  const line = dialogue.lines[dialogue.index];
  const isLast = dialogue.index >= dialogue.lines.length - 1;
  const isAwaken = dialogue.category === 'fides_awaken' && Boolean(dialogue.key);
  const enterCls = dialogue.index === 0 ? 'animate-enter' : '';

  if (isAwaken) {
    return `
      <div class="dialogue-backdrop is-awaken" data-action="dialogue-next">
        <div class="awaken-scene ${enterCls}" data-action="dialogue-next">
          <div class="awaken-crest">✦ FIDES AWAKENING ✦</div>
          <div class="awaken-rays"></div>
          ${renderStandingIllustration(dialogue.key)}
        </div>
        <div class="dialogue-box is-awaken-box" data-action="dialogue-next">
          <div class="dialogue-head">
            <span class="dialogue-speaker">🌟 ${line.speaker}</span>
            <span class="dialogue-step">${dialogue.index + 1} / ${dialogue.lines.length}</span>
          </div>
          <div class="dialogue-text">${line.text}</div>
          <div class="dialogue-actions">
            <button class="btn btn-dark" data-action="dialogue-skip">건너뛰기</button>
            <button class="btn btn-gold" data-action="dialogue-next">${isLast ? '각성 완료 ▶' : '다음 ▶'}</button>
          </div>
        </div>
      </div>
    `;
  }

  return `
    <div class="dialogue-backdrop" data-action="dialogue-next">
      <div class="dialogue-box" data-action="dialogue-next">
        <div class="dialogue-layout">
          ${renderDialoguePortrait(line, dialogue)}
          <div class="dialogue-body">
            <div class="dialogue-head">
              <span class="dialogue-speaker">${line.speaker}</span>
              <span class="dialogue-step">${dialogue.index + 1} / ${dialogue.lines.length}</span>
            </div>
            <div class="dialogue-text">${line.text}</div>
          </div>
        </div>
        <div class="dialogue-actions">
          <button class="btn btn-dark" data-action="dialogue-skip">건너뛰기</button>
          <button class="btn btn-gold" data-action="dialogue-next">${isLast ? '확인 ▶' : '다음 ▶'}</button>
        </div>
      </div>
    </div>
  `;
}
