import { INITIAL_HEROES } from '../data/heroes.js';
import { getDiscoveredCombatSkills } from '../data/catalog.js';
import { HERO_ADVICE_DATA } from '../data/adviceCards.js';
import { getRelicById } from '../data/relics.js';
import { START_ZONES, getRoamingNpcAt, canMoveTo, isNodeRevealed, getVisionRange,isNodeRerollable,getRestEffects,getLateJoinPreview, } from '../engine/mapEngine.js';
import { calcEncounterChance } from '../data/encounters.js';
import { hasDejavu } from '../state/saveStore.js';
import { NODE_META, TIER_BADGE, renderPartyCards, renderRelicBar } from './components.js';
import { renderFallenSprite,
         renderMiniPortrait,
} from './sprites.js';


function renderFogLayer(grid, isRevealedFn) {
  const puffs = grid.flat().map((node) => {
    if (node.sealed || isRevealedFn(node)) return '';
    const variant = (node.r * 7 + node.c * 13) % 4;
    const leftPct = ((node.c / 13) * 100).toFixed(4);
    const topPct = ((node.r / 13) * 100).toFixed(4);
    return `<div class="fog-puff v${variant}" data-r="${node.r}" data-c="${node.c}" style="left:${leftPct}%; top:${topPct}%;"></div>`;
  }).join('');
  return `<div class="fog-layer">${puffs}</div>`;
}




export function renderNpcMeetScene(run) {
  const npc = run.meetingNpc;
  const heroInfo = INITIAL_HEROES.find((h) => h.id === npc.heroId);
  const isInherited = Boolean(run.inheritedHeroes && run.inheritedHeroes[npc.heroId]);
  const isFull = run.heroes.length >= 4;
  const joinPreview = !npc.savedHero ? getLateJoinPreview(run, npc.heroId) : null;
  const joinStateHtml = joinPreview
    ? `<br><span style="color:#cbd5e1;">🩹 전장 생존 상태 (${run.dayTurn}턴 경과): <b>HP ${joinPreview.hp}/${joinPreview.maxHp}</b> · <b>정신 ${joinPreview.san}/${joinPreview.effMaxSan}</b> · <b>침식 ${joinPreview.erosion}</b> · <b style="color:#fde68a;">각성 ${joinPreview.alreadyAwakened ? '완료 ✨' : `${joinPreview.fidesProgress}/${joinPreview.fidesGoal}`}</b></span>`
    : npc.savedHero
    ? `<br><span style="color:#7dd3fc;">🔄 별동대 교대 상태 그대로 재합류합니다. (HP ${npc.savedHero.hp}/${npc.savedHero.maxHp} · 침식 ${npc.savedHero.erosion})</span>`
    : '';

  let actionHtml = '';
  if (!isFull) {
    actionHtml = `
      <button class="btn btn-green btn-full" data-action="recruit-npc">🤝 ${npc.name} 결사대에 합류시키기 (${run.heroes.length} → ${run.heroes.length + 1}/4)</button>
      <button class="btn btn-dark btn-full" data-action="decline-npc" data-id="supply">🎁 보급만 받고 헤어지기 (전원 HP+8 · 정신+10)</button>
    `;
  } else {
    const swapBtns = run.heroes.map((h) => `
      <button class="choice-btn" data-action="swap-npc" data-id="${h.id}">
        <div class="choice-head">
          <span class="inline-portrait-label">
            ${renderMiniPortrait(h.id, { size: 'sm', alt: h.name })}
            <span>🔄 ${h.name} 대신 ${npc.name} 합류</span>
          </span>
          <span>HP ${h.hp}/${h.maxHp}</span>
        </div>
        <div class="choice-sub">${h.name}은(는) 별동대로 전환되어 수도 맵을 계속 탐색합니다.</div>
      </button>
    `).join('');
    actionHtml = `
      <div class="section-label"><span>파티가 가득 찼습니다 (4/4) — 교대하거나 보급을 받으세요</span></div>
      ${swapBtns}
      <button class="btn btn-gold btn-full" data-action="decline-npc" data-id="supply">🎁 보급 지원 받고 헤어지기 (전원 HP+8 · 정신+10)</button>
    `;
  }

  return `
    <div class="panel-box">
      <div class="meet-hero-head">
        ${renderMiniPortrait(npc.heroId, { size: 'lg', alt: npc.name })}
        <div class="meet-hero-info">
          <div class="panel-title" style="margin-bottom:3px;">동료 조우 : ${npc.name} ${isInherited ? '✨(회귀 계승자)' : ''}</div>
          <div style="font-size:0.75rem; color:#93c5fd;">
            <b>${heroInfo ? heroInfo.title : npc.title}</b> · HP ${heroInfo ? heroInfo.maxHp : 40}
          </div>
        </div>
      </div>
          <div class="panel-desc">
        ★ 패시브: ${heroInfo ? heroInfo.passiveDesc : ''}<br>
        🌟 피데스: ${heroInfo ? `${heroInfo.fides.name} — ${heroInfo.fides.desc}` : ''}
        ${isInherited ? `<br><b style="color:#fde68a">✨ 회귀 계승자입니다! 합류 시 피데스·조언·스티그마${run.difficulty.startTrauma ? '·기초카드 1장 딥 트라우마' : ''}가 활성화됩니다.</b>` : ''}
        ${joinStateHtml}
      </div>
      ${actionHtml}
    </div>
    <div class="party-grid">${renderPartyCards(run, null, 'inspect-hero', false)}</div>
  `;
}

export function renderEchoMeetScene(run) {
  const echo = run.activeEchoNpc;
  if (!echo) return '';

  return `
    <div class="panel-box" style="border-color:#a855f7;">
      <div class="meet-hero-head">
        ${renderMiniPortrait(echo.heroId, { size: 'lg', corrupted: true, alt: echo.name })}
        <div class="meet-hero-info">
          <div class="panel-title" style="color:#e9d5ff; margin-bottom:3px;">🟣 방황하는 잔향 조우 : ${echo.name}</div>
          <div style="font-size:0.75rem; color:#d8b4fe;">침식 변이체 · ${echo.title}</div>
        </div>
      </div>
      <div class="panel-desc">
        침식을 견디지 못한 <b>${echo.name} (${echo.title})</b>이(가) 뒤틀린 잔향으로 변이해 결사대를 추격해 왔습니다.<br><br>
        <span style="color:#6ee7b7"><b>✨ 해방 승리 보상:</b> 유물 2택1 + 고유 스킬 3택1 + 생존 전원 침식 -10(임계점 무시) & 정신 +15</span>
      </div>
      <button class="btn btn-full" data-action="echo-fight">⚔️ 맞서 싸워 잔향을 해방한다</button>
      <button class="btn btn-dark btn-full" data-action="echo-evade">💨 정신력 -10을 감수하고 회피한다</button>
    </div>
    <div class="party-grid">${renderPartyCards(run, null, 'inspect-hero', false)}</div>
  `;
}

function getStartZoneIcon(zone) {
  if (!zone) return (NODE_META.start && NODE_META.start.icon) || '⛺';
  const meta = NODE_META[`start_${zone.id}`];
  return (meta && meta.icon) || zone.icon;
}

export function renderStartSelectScene(run) {
  const isStartRevealed = (node) => ['start', 'palace', 'wall', 'gate_north', 'gate_south', 'gimmick_west', 'gimmick_east'].includes(node.type);
  
  const tilesHtml = run.grid.flat().map((node) => {
    const zone = START_ZONES.find((z) => z.r === node.r && z.c === node.c);
    if (zone) {
      const hasInherited = zone.starterIds.some((id) => Boolean(run.inheritedHeroes && run.inheritedHeroes[id]));
      return `
        <div class="map-tile start-pick revealed" data-action="pick-start-zone" data-id="${zone.id}">
          <div class="tile-inner">
            <div class="tile-icon">${getStartZoneIcon(zone)}</div>
            <div class="tile-label"><b>${zone.id.toUpperCase()} 출발</b></div>
          </div>
          ${hasInherited ? '<div class="npc-pill inherit">✨계승</div>' : ''}
        </div>
      `;
    }
    
    if (['palace', 'wall', 'gate_north', 'gate_south', 'gimmick_west', 'gimmick_east'].includes(node.type)) {
      const meta = NODE_META[node.type] || { icon: '', label: '' };
      const tileCls =
        node.type === 'gate_north' || node.type === 'gate_south' ?
        'gate' :
        node.type === 'gimmick_west' || node.type === 'gimmick_east' ?
        'gimmick' :
        node.type;
      const shortLabel =
        tileCls === 'gate' ? '중간보스' : tileCls === 'gimmick' ? '기믹' : meta.label;
      return `
        <div class="map-tile ${tileCls} revealed">
          <div class="tile-inner">
            <div class="tile-icon">${meta.icon}</div>
            <div class="tile-label">${shortLabel}</div>
          </div>
        </div>
      `;
    }
    
    return `<div class="map-tile ring-${node.ring} fog"><div class="tile-inner"><div class="tile-icon"></div><div class="tile-label"></div></div></div>`;
  }).join('');
  
  const zoneBtns = START_ZONES.map((z) => {
    const hasInherited = z.starterIds.some((id) => Boolean(run.inheritedHeroes && run.inheritedHeroes[id]));
    return `
      <button class="choice-btn" data-action="pick-start-zone" data-id="${z.id}">
        <div class="choice-head">
          <span>${getStartZoneIcon(z)} ${z.name}</span>
          <span class="chance-tag">${hasInherited ? '✨회귀 계승자 포함' : '2인 출발'}</span>
        </div>
        <div class="choice-sub">시작 동료: <b>${z.desc}</b></div>
      </button>
    `;
  }).join('');
  
  return `
    <div class="top-bar">
      <div class="resources"><span>⛺ 시작 거점 선택 [${run.difficulty.name}]</span></div>
      <button class="btn btn-dark" data-action="go-hub">허브</button>
    </div>
    <div class="panel-box">
      <div class="panel-title">🗺️ 수도 13×13 — 출발할 거점을 터치하세요</div>
      <div class="panel-desc">네 귀퉁이 거점 중 한 곳을 누르면 해당 세력 동료 2명으로 출발합니다. 나머지 6명의 동료는 맵에서 <b>1노드 이동 → 1턴 잔류</b>하며 활동합니다.</div>
      <div class="map-scroll-box" style="max-height:36vh">
        <div class="map-stage">
          <div class="map-grid">${tilesHtml}</div>
          ${renderFogLayer(run.grid, isStartRevealed)}
        </div>
      </div>
      ${zoneBtns}
    </div>
  `;
}

export function renderMapScene(run, timeline, devMode = false) {
  const nextDday = run.ddayMarks[run.ddayStage] || run.ddayMarks[2];
  const remain = Math.max(0, nextDday - run.dayTurn);
  const regLeft = timeline ? timeline.regressionsLeft : 0;
  const visionRange = getVisionRange(run);
  
  const sealedMeta = NODE_META.sealed || { icon: '⬛', label: '봉쇄' };
  const wallMeta = NODE_META.wall || { icon: '🧱', label: '성벽' };
  const gateOpenMeta = NODE_META.gate_open || { icon: '🔓', label: '개방됨' };
  const gimmickDoneMeta = NODE_META.gimmick_done || { icon: '✅', label: '가동됨' };
  const clearedMeta = NODE_META.cleared || { icon: '✓', label: '통과' };
  
  let mapBodyHtml = '';
  if (run.mapMode === 'gauntlet') {
    const stepsHtml = run.gauntletNodes.map((step, i) => `
      <div class="gauntlet-step ${i < run.gauntletIndex ? 'done' : i === run.gauntletIndex ? 'active' : ''}">${step.label}</div>
    `).join('');
    mapBodyHtml = `<div class="gauntlet-box"><div class="panel-title">🔥 3차 D-DAY : 황궁 강행돌파</div>${stepsHtml}<button class="btn btn-full" data-action="gauntlet-next">다음 구간 돌파 ▶</button></div>`;
  } else {
    const tilesHtml = run.grid.flat().map((node) => {
      const isCur = node.r === run.playerPos.r && node.c === run.playerPos.c;
      const dist = Math.abs(node.r - run.playerPos.r) + Math.abs(node.c - run.playerPos.c);
      const movable = canMoveTo(run, node.r, node.c);
      const revealed = isNodeRevealed(run, node.r, node.c);
      const npc = node.sealed ? null : getRoamingNpcAt(run, node.r, node.c);
      const meta = NODE_META[node.type] || { icon: '❓', label: '구역' };
      
      let cls = `map-tile ring-${node.ring}`,
        tileIcon = '',
        label = '';
      if (node.sealed) {
        cls += ' sealed';
        tileIcon = sealedMeta.icon;
        label = sealedMeta.label;
      } else if (node.type === 'wall') {
        cls += ' wall revealed';
        tileIcon = wallMeta.icon;
        label = wallMeta.label;
      } else if (node.type === 'palace') {
        cls += movable ? ' palace revealed movable' : ' palace revealed';
        tileIcon = meta.icon;
        label = meta.label;
      } else if (node.type === 'gate_north' || node.type === 'gate_south') {
        cls += node.cleared ?
          (movable ? ' visited revealed movable' : ' visited revealed') :
          (movable ? ' gate revealed movable' : ' gate revealed');
        tileIcon = node.cleared ? gateOpenMeta.icon : meta.icon;
        label = node.cleared ? gateOpenMeta.label : meta.label;
      } else if (node.type === 'gimmick_west' || node.type === 'gimmick_east') {
        const done = node.type === 'gimmick_west' ? run.gimmicks.west : run.gimmicks.east;
        cls += done ?
          (movable ? ' gimmick-done revealed movable' : ' gimmick-done revealed') :
          (movable ? ' gimmick revealed movable' : ' gimmick revealed');
        tileIcon = done ? gimmickDoneMeta.icon : meta.icon;
        label = done ? gimmickDoneMeta.label : meta.label;
      } else if (node.visited) {
        cls += movable ? ' visited revealed movable' : ' visited revealed';
        if (node.type === 'start') {
          const zone = START_ZONES.find((z) => z.r === node.r && z.c === node.c);
          tileIcon = getStartZoneIcon(zone);
          label = meta.label;
        } else {
          tileIcon = clearedMeta.icon;
          label = node.clearedBy ? '정리됨' : clearedMeta.label;
        }
      } else if (revealed) {
        cls += ' revealed';
        if (movable) cls += ' movable';
        else if (dist > 1 && dist <= visionRange) cls += ' vision-far';
        tileIcon = node.cleared ? clearedMeta.icon : meta.icon;
        label = node.cleared ? (node.clearedBy ? '정리됨' : clearedMeta.label) : meta.label;
      } else {
        cls += ' fog';
      }
      
      if (isCur) cls += ' current';
      if (npc) cls += npc.status === 'echo' ? ' has-echo' : ' has-npc';
      if (run.insightRerollMode && isNodeRerollable(run, node)) cls += ' reroll-target';
      
            const isNpcInherit = npc && Boolean(run.inheritedHeroes && run.inheritedHeroes[npc.heroId]);
      const npcBadge = npc
        ? npc.status === 'echo'
          ? `<div class="npc-pill echo">${renderMiniPortrait(npc.heroId, { size: 'xs', corrupted: true, alt: npc.name })}<span>${npc.name.slice(0, 2)}${npc.staying ? '⏸' : '➡'}</span></div>`
          : `<div class="npc-pill ${isNpcInherit ? 'inherit' : ''}">${renderMiniPortrait(npc.heroId, { size: 'xs', alt: npc.name })}<span>${isNpcInherit ? '✨' : ''}${npc.name.slice(0, 2)}${npc.staying ? '⏸' : '➡'}</span></div>`
        : '';
      
      return `
        <div class="${cls}" data-action="${movable ? 'move-node' : ''}" data-r="${node.r}" data-c="${node.c}">
          <div class="tile-inner">
            <div class="tile-icon">${tileIcon}</div>
            <div class="tile-label">${label}</div>
          </div>
          ${npcBadge}
        </div>
      `;
    }).join('');
    
    const fogHtml = renderFogLayer(run.grid, (node) => isNodeRevealed(run, node.r, node.c));
    const tokenLeft = ((run.playerPos.c / 13) * 100).toFixed(4);
    const tokenTop = ((run.playerPos.r / 13) * 100).toFixed(4);
    const tokenHtml = `
      <div class="player-token" style="left:${tokenLeft}%; top:${tokenTop}%;">
        <div class="token-aura"></div>
        <div class="token-core">🕯️</div>
      </div>
    `;
    
    const roamingList = run.roamingNpcs
      .filter((n) => n.status === 'roaming' || n.status === 'echo' || n.status === 'missing')
      .map((n) => {
        if (n.status === 'echo') {
          return `<span class="tracker-chip is-echo">${renderMiniPortrait(n.heroId, { size: 'xs', corrupted: true, alt: n.name })}<span>잔향:${n.name}(${n.r + 1},${n.c + 1} ${n.staying ? '⏸' : '➡추격'})</span></span>`;
        }
        if (n.status === 'missing') {
          return `<span class="tracker-chip is-missing">${renderMiniPortrait(n.heroId, { size: 'xs', alt: n.name })}<span>❓${n.name}(실종)</span></span>`;
        }
        const isInh = Boolean(run.inheritedHeroes && run.inheritedHeroes[n.heroId]);
        return `<span class="tracker-chip ${isInh ? 'is-inherit' : ''}">${renderMiniPortrait(n.heroId, { size: 'xs', alt: n.name })}<span>${isInh ? '✨' : ''}${n.name}(${n.r + 1},${n.c + 1} ${n.staying ? '⏸잔류' : '➡이동'})</span></span>`;
      })
      .join('');
    
    const gimmickStatus = `🔮결계차단:${run.gimmicks && run.gimmicks.west ? '✅' : '미가동'} · 🗼정화첨탑:${run.gimmicks && run.gimmicks.east ? '✅' : '미가동'}`;
    const visionTag = visionRange > 1 ? ` · 👁️시야${visionRange}` : '';
    
    mapBodyHtml = `
      <div class="section-label">
        <span>🗺️ 수도 13×13 (결사대 ${run.heroes.length}/4${visionTag})</span>
        <span>${run.insightRerollMode ? '🔄 교체할 노드 터치!' : gimmickStatus}</span>
      </div>
      <div class="map-scroll-box">
        <div class="map-stage">
          <div class="map-grid">${tilesHtml}</div>
          ${fogHtml}
          ${tokenHtml}
        </div>
      </div>
     ${roamingList ? `<div class="npc-tracker"><span class="tracker-label">📡 동료 동향</span><div class="tracker-list">${roamingList}</div></div>` : ''}

    `;
  }
  
  const toolBtns = [];
  if (devMode) {
    toolBtns.push(
      '<button class="btn" data-action="test-solomon">👑 솔로몬 3페이즈</button>',
      '<button class="btn btn-dark" data-action="test-despair">🔥 절망사건</button>',
      '<button class="btn btn-dark" data-action="test-annihilation">☠️ 전멸사건</button>',
      '<button class="btn btn-dark" data-action="test-regress">🕯️ 회귀 테스트</button>',
      '<button class="btn btn-dark" data-action="test-relic">🏺 유물 +1</button>',
      '<button class="btn btn-dark" data-action="test-echo">🟣 잔향 변이</button>'
    );
  }
  if (run.insightT3Left > 0 && run.mapMode === 'grid') {
    toolBtns.push(`<button class="btn btn-gold" data-action="toggle-node-reroll">👁️ 노드교체(${run.insightT3Left})</button>`);
  }
  if (run.memoryT3Left > 0) {
    toolBtns.push(`<button class="btn btn-blue" data-action="use-memory-t3">🕸️ 트라우마 즉해금(${run.memoryT3Left})</button>`);
  }
  const toolsHtml = toolBtns.length > 0 ? `<div class="map-tools">${toolBtns.join('')}</div>` : '';
  
  return `
    <div class="top-bar">
      <div class="resources">
        <span>[${run.difficulty.name}] ${run.dayTurn}턴</span>
        <span class="dday">🚨 ${run.ddayStage < 3 ? `D-${remain}` : '강행돌파'}</span>
        <span class="hope">회귀 ${regLeft}</span>
      </div>
      <button class="btn btn-dark" data-action="go-hub">허브</button>
    </div>

    ${toolsHtml}
    ${renderRelicBar(run)}
    ${mapBodyHtml}
    <div class="log-box">${run.mapLogs.join('<br>')}</div>
    <div class="section-label"><span>🛡️ 출정 결사대 — 영웅을 터치해 보유 카드·패시브 확인</span></div>
    <div class="party-grid">${renderPartyCards(run, null, 'inspect-hero', false)}</div>
  `;
}


// 백분위 성공률을 진짜 1d20 목표치(DC 이상 성공)로 환산
export function getEncounterD20Target(chance) {
  const raw = Number(chance) || 0;
  if (raw >= 100) return { dc: 1, pct: 100 };
  const clamped = Math.max(5, Math.min(95, raw));
  const successFaces = Math.max(1, Math.min(19, Math.round(clamped / 5)));
  return {
    dc: 21 - successFaces,
    pct: successFaces * 5,
  };
}

export function renderEventScene(run, account, timeline) {
  const ev = run.activeEvent;
  const hero = run.heroes.find((h) => h.id === run.eventSelectedHeroId && h.alive);
  const dejavuOpen = Boolean(ev.dejavuChoice && hasDejavu(account, timeline, ev.id));

  let bodyHtml = '';
  if (run.eventResult) {
    let nextBtnHtml = `<button class="btn btn-blue btn-full" data-action="back-to-map">수도 맵으로</button>`;
    if (run.pendingEventCombat) {
      nextBtnHtml = `<button class="btn btn-full" data-action="start-event-combat">⚔️ 교전 돌입 ▶</button>`;
    } else if (run.pendingEventRemove) {
      nextBtnHtml = `<button class="btn btn-gold btn-full" data-action="start-event-remove">✂️ 카드 1장 무료 제거 ▶</button>`;
    }
    bodyHtml = `<div class="panel-title">${run.eventResult.title}</div><div class="panel-desc">${run.eventResult.text}</div>${nextBtnHtml}`;
  } else if (run.eventPendingFail) {
    const pf = run.eventPendingFail;
    const isNat1 = pf.critType === 'nat1';
    const rollInfo = pf.roll != null ? `🎲 ${pf.roll} / 목표 ${pf.dc}+ (${pf.pct}%)` : `${pf.chance}%`;
    bodyHtml = `
      <div class="panel-title">${isNat1 ? '💀 대실패! (NAT 1)' : '⚠️ 판정 실패!'} (${rollInfo})</div>
      <div class="panel-desc">[통찰 T2-B] 1d20 주사위를 1회 다시 굴릴 수 있습니다!${isNat1 ? ' (수락 시 대실패 페널티가 적용됩니다)' : ''}</div>
      <button class="btn btn-gold btn-full" data-action="event-reroll">🎲 1d20 다시 굴리기</button>
      <button class="btn btn-dark btn-full" data-action="event-accept-fail">${isNat1 ? '대실패 수락' : '실패 수락'}</button>
    `;
  } else {
    const allChoices = dejavuOpen && ev.dejavuChoice ? [ev.dejavuChoice, ...ev.choices] : ev.choices;
    const choiceBtns = allChoices.map((ch) => {
      const chance = calcEncounterChance(hero, ch, run.arachne);
      const { dc, pct } = getEncounterD20Target(chance);
      const locked = ch.requiresFides && (!hero || !hero.fidesAwakened);
      return `
        <button class="choice-btn ${ch.isDejavu ? 'dejavu' : ''} ${locked ? 'locked-choice' : ''}" data-action="pick-choice" data-id="${ch.id}">
          <div class="choice-head">
            <span>${ch.label}</span>
            <span class="chance-tag">${locked ? '🔒각성 필요' : ch.safe ? '확정' : `🎲 ${dc}+ (${pct}%)`}</span>
          </div>
          <div class="choice-sub">
            ${locked ? '피데스 각성 영웅을 지정하세요.' : ch.safe ? '판정 없음' : `1d20 목표 ${dc} 이상 · 보정 ${ch.mod}% | ${ch.aptitudeLabel}`}
          </div>
        </button>
      `;
    }).join('');
    bodyHtml = `<div class="section-label"><span>👇 영웅 지정: ${hero ? hero.name : '-'} ${dejavuOpen ? '· ✨데자뷰!' : ''}</span></div>${choiceBtns}`;
  }

  return `
    <div class="panel-box">
      <div class="panel-title">${TIER_BADGE[ev.tier]} ${ev.title}</div>
      <div class="panel-desc">${ev.desc}</div>
      ${bodyHtml}
    </div>
    <div class="party-grid">${renderPartyCards(run, run.eventSelectedHeroId, 'select-event-hero', false)}</div>
  `;
}

export function renderRewardScene(run) {
  const selectedHero = run.heroes.find((h) => h.id === run.rewardSelectedHeroId && h.alive)
    || run.heroes.find((h) => h.alive);
  const selName = selectedHero ? selectedHero.name : '-';

  const relicChoices = run.rewardRelicChoices || [];
  let relicBoxHtml = '';
  if (relicChoices.length > 0) {
    if (run.rewardRelicPicked) {
      const got = getRelicById(run.rewardRelicPicked);
      relicBoxHtml = `<div class="draft-done-box">🏺 유물 획득 완료: <b>${got ? `${got.icon} ${got.name}` : ''}</b></div>`;
    } else {
      const rCards = relicChoices.map((rid) => {
        const r = getRelicById(rid);
        if (!r) return '';
        return `
          <button class="draft-card common" data-action="claim-relic" data-id="${r.id}">
            <div class="card-title">${r.icon} ${r.name}</div>
            <div class="card-desc">${r.desc}</div>
          </button>
        `;
      }).join('');
      relicBoxHtml = `
        <div class="section-label"><span>🏺 정예·중간보스·잔향 보상 — 유물 2택 1</span></div>
        <div class="draft-grid">${rCards}</div>
      `;
    }
  }

  const tabsHtml = `
    <div class="reward-tabs">
      <button class="reward-tab ${run.rewardTab === 'draft' ? 'active' : ''}" data-action="reward-tab" data-id="draft">
        ✨ 스킬 3택1 (${run.rewardDraftPicked ? '완료' : '선택 가능'})
      </button>
      <button class="reward-tab ${run.rewardTab === 'remove' ? 'active' : ''}" data-action="reward-tab" data-id="remove">
        ✂️ 카드 제거 (남은 ${run.rewardRemovalsLeft}장)
      </button>
    </div>
  `;

  let tabBodyHtml = '';
  if (run.rewardTab === 'draft') {
    if (run.rewardDraftPicked) {
      tabBodyHtml = `
        <div class="draft-done-box">
          ✅ <b>${run.rewardDraftPicked.heroName}</b>의 개인 덱에 <b>[${run.rewardDraftPicked.cardName}]</b> 추가 완료!
        </div>
        ${run.rewardRemovalsLeft > 0
          ? `<button class="btn btn-gold btn-full" data-action="reward-tab" data-id="remove">✂️ 카드 제거 탭으로 이동 (남은 ${run.rewardRemovalsLeft}장)</button>`
          : ''}
      `;
    } else {
      const cardsHtml = run.rewardDraftChoices.map((c) => {
        const ownerTag = c.isCommon ? `🌐 공용 → ${selName}` : `★ ${c.targetHeroName} 고유`;
        return `
          <button class="draft-card ${c.isCommon ? 'common' : 'unique'}" data-action="claim-draft" data-id="${c.draftUid}">
            <div class="card-top">
              <span class="card-cost">${c.cost}</span>
              <span class="draft-tag">${ownerTag}</span>
            </div>
            <div class="card-title">${c.name}</div>
            <div class="card-desc">${c.desc}</div>
          </button>
        `;
      }).join('');

      tabBodyHtml = `
        <div class="panel-desc">
          3장 중 1장을 골라 덱을 강화하세요! 고유 스킬은 해당 영웅에게 자동 귀속되며, 공용 스킬은 아래에서 선택한 영웅(<b>${selName}</b>) 덱에 추가됩니다.
        </div>
        <div class="draft-grid">${cardsHtml}</div>
      `;
    }
  } else {
    if (run.rewardRemovalsLeft <= 0) {
      tabBodyHtml = `<div class="draft-done-box">✂️ 이번 전투의 카드 제거 횟수를 모두 사용했습니다.</div>`;
    } else {
      const deckHtml = selectedHero
  ? selectedHero.deck.map((c) => {
      const locked = !c.isStigma && Boolean(c.unremovable || c.isAdvice || c.isDeepTrauma);
      return `
        <button class="remove-card-btn ${locked ? 'locked' : ''}" data-action="reward-remove" data-id="${c.uid}">
          <b>[${c.cost}] ${c.name} ${locked ? '🔒' : ''}</b><br>${c.desc}
        </button>
      `;
    }).join('')
        : '';
      tabBodyHtml = `
        <div class="panel-desc">아래에서 영웅을 고른 뒤 제거할 카드를 터치하세요. (현재: <b>${selName}</b> / 조언·딥 트라우마 🔒 제거 불가)</div>
        <div class="deck-list">${deckHtml}</div>
      `;
    }
  }

  return `
    <div class="panel-box">
      <div class="panel-title">🎁 전투 승리 보상</div>
      ${relicBoxHtml}
      ${tabsHtml}
      ${tabBodyHtml}
            <button class="btn ${run.pendingEnhancedRest ? 'btn-gold' : 'btn-blue'} btn-full" data-action="back-to-map">
        ${run.pendingEnhancedRest ? '보상 완료 · 🔥 황궁 앞 강화 휴식으로 ▶' : '보상 완료 · 수도 맵으로 ▶'}
      </button>
    </div>
    <div class="section-label"><span>👇 공용 스킬 지급 / 카드 제거 대상 영웅 선택 (현재: ${selName})</span></div>
    <div class="party-grid">${renderPartyCards(run, run.rewardSelectedHeroId, 'select-reward-hero', false)}</div>
  `;
}

export function renderCodexCardPicker(account, selectedHeroId, filter, clickAction) {
  const eligible = getDiscoveredCombatSkills(account).filter(
    (c) => c.catalogOwnerId === selectedHeroId || c.catalogOwnerId === 'common'
  );
  const heroCount = eligible.filter((c) => c.catalogOwnerId === selectedHeroId).length;
  const commonCount = eligible.filter((c) => c.catalogOwnerId === 'common').length;

  const filtered = eligible.filter((c) => {
    if (filter === 'hero') return c.catalogOwnerId === selectedHeroId;
    if (filter === 'common') return c.catalogOwnerId === 'common';
    return true;
  });

  const filterBar = `
    <div class="jeolpil-filter-row">
      <button class="hero-tab ${filter === 'all' ? 'active' : ''}" data-action="jeolpil-filter" data-id="all">전용+공용 (${eligible.length})</button>
      <button class="hero-tab ${filter === 'hero' ? 'active' : ''}" data-action="jeolpil-filter" data-id="hero">영웅 전용 (${heroCount})</button>
      <button class="hero-tab ${filter === 'common' ? 'active' : ''}" data-action="jeolpil-filter" data-id="common">공용 (${commonCount})</button>
    </div>
  `;

  const listHtml = filtered.length > 0
    ? `<div class="jeolpil-card-grid">${filtered.map((c) => `
        <button class="jeolpil-card-btn" data-action="${clickAction}" data-id="${c.id}">
          <div class="card-top">
            <span class="card-cost">${c.cost + 1}</span>
            <span class="card-owner">${c.ownerLabel}</span>
          </div>
          <div class="card-title">🌑 ${c.name}</div>
          <div class="card-desc">${c.desc}</div>
        </button>
      `).join('')}</div>`
    : `<div class="modal-empty">이 영웅에게 각인할 수 있는 발견된 도감 카드가 없습니다.</div>`;

  return `${filterBar}${listHtml}`;
}

function renderCampfireStage(isDone = false, isCompact = false, isJeolpil = false) {
  const stateCls = isDone ? 'is-extinguishing' : 'is-burning';
  const compactCls = isCompact ? 'is-compact' : '';
  const jeolpilCls = isJeolpil ? 'is-jeolpil' : '';

  const captionText = isJeolpil
    ? (isDone ? '다시 나아가야할 시간이다.' : '칠흑의 불꽃이 어둠을 태웁니다.')
    : (isDone ? '모닥불의 불씨가 사그라들었습니다...' : '따뜻한 온기가 느껴집니다.');

  const groundStart = isJeolpil ? '#ffffff' : '#fb923c';
  const groundMid   = isJeolpil ? '#94a3b8' : '#ea580c';
  const logStart    = isJeolpil ? '#333645' : '#5c3824';
  const logMid      = isJeolpil ? '#1e202b' : '#3b2316';
  const logEnd      = isJeolpil ? '#0d0e14' : '#1e120c';
  const emberGlow   = isJeolpil ? '#cbd5e1' : '#ea580c';
  const emberDotA   = isJeolpil ? '#ffffff' : '#fb923c';
  const emberDotB   = isJeolpil ? '#e2e8f0' : '#fde047';
  const emberDotC   = isJeolpil ? '#94a3b8' : '#f97316';
  const sideFill    = isJeolpil ? '#06060b' : '#ea580c';
  const sideStroke  = isJeolpil ? 'stroke="#e2e8f0" stroke-width="1.6"' : '';
  const outerStroke = isJeolpil ? 'stroke="#ffffff" stroke-width="2.2"' : '';

  return `
    <div class="campfire-stage ${stateCls} ${compactCls} ${jeolpilCls}" aria-hidden="true">
      <div class="campfire-glow"></div>
      <div class="campfire-sparks">
        <span class="cf-spark s1"></span>
        <span class="cf-spark s2"></span>
        <span class="cf-spark s3"></span>
        <span class="cf-spark s4"></span>
        <span class="cf-spark s5"></span>
        <span class="cf-spark s6"></span>
      </div>
      <div class="campfire-smoke sm1"></div>
      <div class="campfire-smoke sm2"></div>
      <div class="campfire-smoke sm3"></div>

      <svg class="campfire-svg" viewBox="0 0 220 140" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="cfGroundLight" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="${groundStart}" stop-opacity="${isJeolpil ? '0.32' : '0.48'}"/>
            <stop offset="55%" stop-color="${groundMid}" stop-opacity="${isJeolpil ? '0.14' : '0.16'}"/>
            <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="cfLogDark" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${logStart}"/>
            <stop offset="60%" stop-color="${logMid}"/>
            <stop offset="100%" stop-color="${logEnd}"/>
          </linearGradient>
          <linearGradient id="cfFlameOuter" x1="110" y1="24" x2="110" y2="108" gradientUnits="userSpaceOnUse">
            ${isJeolpil
              ? `<stop offset="0%" stop-color="#181822"/>
                 <stop offset="45%" stop-color="#07070c"/>
                 <stop offset="100%" stop-color="#020205"/>`
              : `<stop offset="0%" stop-color="#fde047"/>
                 <stop offset="35%" stop-color="#f97316"/>
                 <stop offset="80%" stop-color="#dc2626"/>
                 <stop offset="100%" stop-color="#7f1d1d"/>`}
          </linearGradient>
          <linearGradient id="cfFlameInner" x1="110" y1="54" x2="110" y2="106" gradientUnits="userSpaceOnUse">
            ${isJeolpil
              ? `<stop offset="0%" stop-color="#ffffff"/>
                 <stop offset="60%" stop-color="#cbd5e1"/>
                 <stop offset="100%" stop-color="#475569"/>`
              : `<stop offset="0%" stop-color="#ffffff"/>
                 <stop offset="45%" stop-color="#fef08a"/>
                 <stop offset="100%" stop-color="#f59e0b"/>`}
          </linearGradient>
          <filter id="cfFlameBlur" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="3.6" result="blur"/>
            <feMerge>
              <feMergeNode in="blur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        </defs>

        <!-- 바닥 빛 번짐 & 잿더미 -->
        <ellipse class="cf-ground-glow" cx="110" cy="112" rx="86" ry="20" fill="url(#cfGroundLight)"/>
        <ellipse cx="110" cy="111" rx="52" ry="13" fill="#14131c"/>

        <!-- 뒤쪽 화덕 돌 -->
        <ellipse cx="76" cy="105" rx="13" ry="7" fill="#2c3040" stroke="#475569" stroke-width="1"/>
        <ellipse cx="144" cy="105" rx="13" ry="7" fill="#2c3040" stroke="#475569" stroke-width="1"/>
        <ellipse cx="110" cy="100" rx="16" ry="6.5" fill="#252938" stroke="#3f465c" stroke-width="1"/>

        <!-- 교차 장작 3개 -->
        <g stroke="#1b100a" stroke-width="1.2">
          <rect x="64" y="96" width="88" height="12" rx="5" transform="rotate(-14 108 102)" fill="url(#cfLogDark)"/>
          <rect x="68" y="96" width="88" height="12" rx="5" transform="rotate(15 112 102)" fill="url(#cfLogDark)"/>
          <rect x="78" y="102" width="64" height="11" rx="4.5" fill="${isJeolpil ? '#15161f' : '#2c1910'}"/>
        </g>

        <!-- 불씨 · 숯 잔열 -->
        <g class="campfire-embers">
          <ellipse cx="110" cy="104" rx="26" ry="7" fill="${emberGlow}" opacity="${isJeolpil ? '0.32' : '0.55'}"/>
          <circle cx="98" cy="104" r="3" fill="${emberDotA}"/>
          <circle cx="111" cy="106" r="3.6" fill="${emberDotB}"/>
          <circle cx="122" cy="103" r="2.8" fill="${emberDotC}"/>
          <circle cx="105" cy="101" r="2.2" fill="${emberDotB}"/>
          <circle cx="117" cy="105" r="2.2" fill="${emberDotA}"/>
        </g>

        <!-- 타오르는 불꽃 그룹 -->
        <g class="campfire-flame-group" filter="url(#cfFlameBlur)">
          <g class="cf-flame-outer-sway">
            <path d="M88 99 C76 86, 78 68, 90 58 C88 71, 93 78, 98 84 Z" fill="${sideFill}" ${sideStroke} opacity="0.95"/>
            <path d="M132 99 C144 85, 141 67, 129 56 C131 69, 126 78, 121 84 Z" fill="${sideFill}" ${sideStroke} opacity="0.95"/>
            <path d="M110 26 C125 48, 138 68, 132 90 C128 102, 120 107, 110 107 C100 107, 92 102, 88 90 C82 68, 95 48, 110 26 Z" fill="url(#cfFlameOuter)" ${outerStroke}/>
          </g>
          <g class="cf-flame-inner-sway">
            <path d="M110 52 C120 68, 125 81, 121 94 C118 102, 114 105, 110 105 C106 105, 102 102, 99 94 C95 81, 100 68, 110 52 Z" fill="url(#cfFlameInner)"/>
            <ellipse cx="110" cy="92" rx="7" ry="10" fill="#ffffff" opacity="0.86"/>
          </g>
        </g>

        <!-- 앞쪽 화덕 돌 -->
        <ellipse cx="64" cy="112" rx="14" ry="7.5" fill="#33394c" stroke="#64748b" stroke-width="1"/>
        <ellipse cx="89" cy="119" rx="16" ry="8" fill="#3a4156" stroke="#64748b" stroke-width="1"/>
        <ellipse cx="116" cy="120" rx="15" ry="7.8" fill="#32384b" stroke="#64748b" stroke-width="1"/>
        <ellipse cx="142" cy="117" rx="15" ry="7.5" fill="#383f54" stroke="#64748b" stroke-width="1"/>
        <ellipse cx="158" cy="110" rx="12" ry="6.8" fill="#2d3345" stroke="#475569" stroke-width="1"/>
      </svg>

      <div class="campfire-caption">${captionText}</div>
    </div>
  `;
}

export function renderRestScene(run, account) {
  const isJeolpil = Boolean(run.difficulty && run.difficulty.id === 'jeolpil');
  const isEnhanced = Boolean(run.restEnhanced);
  const used = (run.restUsed && typeof run.restUsed === 'object') ? run.restUsed : {};
  const selHero = run.heroes.find((h) => h.id === run.restSelectedHeroId && h.alive) || run.heroes.find((h) => h.alive);
  const isDone = run.restMode === 'done';
  const isCompact = run.restMode === 'remove' || run.restMode === 'add_card';
  const restFx = getRestEffects(run);
  const exitAction = isEnhanced ? 'finish-enhanced-rest' : 'back-to-map';
  const exitLabel = isEnhanced ? '👑 정비 완료 · 황궁 봉쇄 진입 ▶' : '확인 · 수도 맵으로 ▶';
  let bodyHtml = '';

  if (isDone) {
    bodyHtml = `
      <div class="rest-done-box">
        <div class="rest-done-msg">${run.restMessage}</div>
        <button class="btn ${isEnhanced ? 'btn-gold' : 'btn-blue'} btn-full rest-confirm-btn" data-action="${exitAction}">${exitLabel}</button>
      </div>
    `;
  } else if (run.restMode === 'remove') {
    const deckHtml = selHero
      ? selHero.deck.map((c) => {
          const locked = !c.isStigma && Boolean(c.unremovable || c.isAdvice || c.isDeepTrauma);
          return `
            <button class="remove-card-btn ${locked ? 'locked' : ''}" data-action="rest-remove-card" data-id="${c.uid}">
              <b>[${c.cost}] ${c.name} ${locked ? '🔒' : ''}</b><br>${c.desc}
            </button>
          `;
        }).join('')
      : '';
    bodyHtml = `<div class="panel-desc">영웅 선택 후 제거할 카드를 터치하세요. (현재: <b>${selHero ? selHero.name : '-'}</b>)</div><div class="deck-list">${deckHtml}</div><button class="btn btn-dark btn-full" data-action="rest-back">← 메뉴로</button>`;
  } else if (run.restMode === 'add_card' && isJeolpil) {
    bodyHtml = `
      <div class="panel-desc">
        대상 영웅: <b>${selHero ? selHero.name : '-'}</b> — 아래 도감 전투 카드를 터치하면 <b>딥 트라우마 상태(비용+1)</b>로 추가되며 <b>스티그마 1장</b>이 함께 들어갑니다.
      </div>
      ${renderCodexCardPicker(account, selHero ? selHero.id : null, run.jeolpilFilter || 'all', 'rest-add-card')}
      <button class="btn btn-dark btn-full" data-action="rest-back" style="margin-top:8px;">← 메뉴로</button>
    `;
  } else {
    const noticeHtml = isEnhanced && run.restMessage
      ? `<div class="draft-done-box" style="margin-bottom:8px; font-size:0.76rem;">${run.restMessage}</div>`
      : '';

    const renderOpt = (key, action, title, rightText, subText = '', extraStyle = '') => {
      const doneOne = isEnhanced && Boolean(used[key]);
      return `
        <button class="choice-btn ${doneOne ? 'locked-choice' : ''}" ${doneOne ? 'disabled' : `data-action="${action}"`} style="${extraStyle}${doneOne ? ' opacity:0.48;' : ''}">
          <div class="choice-head"><span>${title}</span><span>${doneOne ? '✅ 사용 완료' : rightText}</span></div>
          ${subText ? `<div class="choice-sub">${subText}</div>` : ''}
        </button>
      `;
    };

    bodyHtml = `
      ${noticeHtml}
      ${renderOpt('heal', 'rest-heal', '🩹 응급 치료', `HP +${restFx.healPct}%`)}
      ${renderOpt('purify', 'rest-purify', '🕯️ 명상과 정화', `정신 +${restFx.sanGain} / 침식 -${restFx.eroRemove}`)}
      ${renderOpt(
        'bond',
        'rest-bond',
        `💬 동료 교류 (${selHero ? selHero.name : '-'})`,
        '조언·트라우마 해금 +1',
        '아래에서 영웅을 고른 뒤 교류해 고유 조언·딥 트라우마 해금을 앞당깁니다.'
      )}
      ${renderOpt('remove', 'rest-open-remove', '✂️ 덱 정비 (카드 제거)', '1장 삭제')}
      ${isJeolpil
        ? renderOpt(
            'add_card',
            'rest-open-add',
            '🌑 도감 카드 각인 (절필 전용)',
            '딥 트라우마 + 스티그마',
            '도감 내 전투 카드 1장을 딥 트라우마 상태로 부여하고 스티그마 1장을 함께 추가합니다.',
            'border-color:#e2e8f0;'
          )
        : ''}
      ${isEnhanced
        ? `<button class="btn btn-gold btn-full" data-action="finish-enhanced-rest" style="margin-top:8px;">${exitLabel}</button>
           <div class="panel-desc" style="margin-top:6px; margin-bottom:0; font-size:0.72rem; color:#fda4af;">※ 정비를 마치면 황궁과 성채 경계(1링)를 제외한 수도 전역이 봉쇄됩니다.</div>`
        : ''}
    `;
  }

  const titleText = isEnhanced
    ? (isDone ? '🪵 황궁 앞 강화 휴식 (정비 완료)' : '🔥 황궁 앞 강화 휴식 (모든 기능 1회 가능)')
    : isDone
    ? '🪵 안전 가옥 (정비 완료)'
    : isJeolpil
    ? '🖤 안전 가옥 (절필 · 정비 노드)'
    : '🔥 안전 가옥 (정비 노드)';

  return `
    <div class="panel-box rest-panel ${isDone ? 'is-done' : ''} ${isJeolpil ? 'is-jeolpil' : ''}">
      <div class="panel-title">${titleText}</div>
      ${renderCampfireStage(isDone, isCompact, isJeolpil)}
      ${bodyHtml}
    </div>
    <div class="party-grid">${renderPartyCards(run, isDone ? null : run.restSelectedHeroId, isDone ? 'inspect-hero' : 'select-rest-hero', false)}</div>
  `;
}


export function renderGimmickScene(run) {
  const isWest = run.activeGimmick === 'west';
  const already = isWest ? run.gimmicks.west : run.gimmicks.east;

  const title = isWest ? '🔮 서쪽 성채 기믹 : 결계 차단 장치' : '🗼 동쪽 성채 기믹 : 정화의 첨탑';
  const desc = isWest
    ? '황궁의 방어 결계에 마력을 공급하는 핵심 장치입니다. 과부하를 걸어 차단하면 <b>북·남문 중간보스와 솔로몬의 보호막이 50% 감소하고 공격 피해가 20% 약화</b>됩니다.'
    : '고대 황실의 정화 장치입니다. 가동하면 <b>전원 침식 -20(임계점 무시) & 정신 +15</b>가 발동되며, <b>솔로몬 2페이즈 제단 영창이 5→6으로 늘어나고 3페이즈 피해 파훼 목표가 60→45로 완화</b>됩니다.';
  const costText = isWest ? '대가: 생존 전원 정신력 -10' : '대가: 생존 전원 체력 -6';

  return `
    <div class="panel-box">
      <div class="panel-title">${title}</div>
      <div class="panel-desc">${desc}</div>
      ${already
        ? `<div class="draft-done-box">✅ 이미 가동 완료된 기믹입니다.</div>
           <button class="btn btn-blue btn-full" data-action="gimmick-skip">수도 맵으로 돌아가기</button>`
        : `<button class="btn btn-gold btn-full" data-action="gimmick-activate">⚡ 장치 가동하기 (${costText})</button>
           <button class="btn btn-dark btn-full" data-action="gimmick-skip">보류하고 물러나기 (나중에 다시 가동 가능)</button>`}
    </div>
    <div class="party-grid">${renderPartyCards(run, null, 'inspect-hero', false)}</div>
  `;
}

export function renderRegressDetail(run, hero) {
  if (!hero) return '';
  const adv = HERO_ADVICE_DATA[hero.id];
  const alreadyInherited = Boolean(run.inheritedHeroes && run.inheritedHeroes[hero.id]);
  const unlocked = hero.deck.some((c) => c.isAdvice && c.adviceUnlocked);

  return `
    <div class="regress-detail-card">
      <div class="regress-detail-head">
        <span>🕯️ ${hero.name} ${alreadyInherited ? '<span class="mini-tag">누적 계승 중 ✨</span>' : ''}</span>
        <span style="color:${hero.fidesAwakened ? '#fde047' : '#94a3b8'}; font-size:0.74rem;">
          ${hero.fidesAwakened ? '✨ 피데스 유지' : '피데스 미각성'}
        </span>
      </div>
      <div class="regress-detail-body">
        귀속 조언: <b>${adv ? (unlocked ? adv.unlockedName : adv.lockedName) : '-'}</b> (${adv ? adv.condText : ''})<br>
        ${run.difficulty.startTrauma
          ? '+ 기초 카드 1장 무작위 딥 트라우마 · 스티그마 누적 계승 (기존 계승 영웅 유지)'
          : '+ 스티그마 누적 계승 · 이 난이도는 딥 트라우마 없음 (기존 계승 영웅 유지)'}
      </div>
      <button class="btn btn-gold btn-full" data-action="confirm-regress" data-id="${hero.id}" style="margin-top:8px;">
        🕯️ ${hero.name}에게 기억을 계승하고 회귀하기 ▶
      </button>
    </div>
  `;
}

export function renderRegressScene(run, timeline) {
  const heroes = run.heroes || [];
  const selHero = heroes.find((h) => h.id === run.regressSelectedHeroId) || heroes[0];
  const selIdx = Math.max(0, heroes.findIndex((h) => h.id === (selHero && selHero.id)));
  const count = Math.max(1, heroes.length);
  const spotLeft = (((selIdx + 0.5) / count) * 100).toFixed(4);

  const stageSlots = heroes.map((h) => {
    const isLit = selHero && h.id === selHero.id;
    const isInherited = Boolean(run.inheritedHeroes && run.inheritedHeroes[h.id]);
    return `
      <div class="fallen-slot ${isLit ? 'lit' : ''}" data-action="select-regress-hero" data-id="${h.id}">
        ${renderFallenSprite(h)}
        <div class="fallen-name">${isInherited ? '✨' : ''}${h.name}</div>
      </div>
    `;
  }).join('');

  const heroTabs = heroes.map((h) => `
    <button class="regress-hero-tab ${selHero && h.id === selHero.id ? 'active' : ''}"
            data-action="select-regress-hero" data-id="${h.id}">
      ${h.name}${h.fidesAwakened ? ' ✨' : ''}
    </button>
  `).join('');

  return `
    <div class="panel-box regress-panel">
      <div class="panel-title">🕯️ 길잡이의 회귀 (잔여 ${timeline.regressionsLeft} → ${timeline.regressionsLeft - 1}회)</div>
      <div class="panel-desc">어둠 속에 쓰러진 동료 중 기억과 신념을 넘길 영웅을 비추어 선택하세요.</div>

      <div class="regress-stage">
        <div class="regress-spotlight" style="left:${spotLeft}%;"></div>
        <div class="regress-spotlight-floor" style="left:${spotLeft}%;"></div>
        <div class="fallen-row">${stageSlots}</div>
      </div>

      <div class="regress-tab-row">${heroTabs}</div>
      <div class="regress-detail-wrap">${renderRegressDetail(run, selHero)}</div>
    </div>
  `;
}

export function renderEndScene(run, isVictory) {
  const m = (run && run.memoir) || {
    isVictory,
    diffId: run && run.difficulty ? run.difficulty.id : 'jippil',
    diffName: run && run.difficulty ? run.difficulty.name : '집필',
    isJeolpil: Boolean(run && run.difficulty && run.difficulty.id === 'jeolpil'),
    nodesMoved: 0,
    totalMapTurns: (run && run.dayTurn) || 0,
    totalKills: 0,
    topEnemy: null,
    deaths: [],
    corruptions: [],
    roamingCorruptionsCount: 0,
    regressCount: (run && run.regressCount) || 0,
    joinedHeroes: (run && run.heroes ? run.heroes : []).map((h) => ({
      id: h.id, name: h.name, turns: 0, combats: 0, alive: h.alive, corrupted: h.corrupted, fidesAwakened: h.fidesAwakened,
    })),
    topCompanion: null,
    relicIds: (run && run.relics) || [],
    gimmicks: (run && run.gimmicks) || { west: false, east: false },
    peakSingleDamage: 0,
    combatsWon: 0,
    eventsCleared: 0,
  };

  const lanternSvg = `
    <svg class="lantern-svg" viewBox="0 0 120 150" aria-hidden="true">
      <path d="M44 20 C44 10, 76 10, 76 20" fill="none" stroke="#94a3b8" stroke-width="4" stroke-linecap="round"/>
      <rect x="40" y="22" width="40" height="8" rx="4" fill="#475569"/>
      <path d="M32 30 L88 30 L82 40 L38 40 Z" fill="#334155" stroke="#64748b" stroke-width="1.5"/>
      <rect x="38" y="40" width="44" height="68" rx="6" fill="rgba(15,23,42,0.75)" stroke="#64748b" stroke-width="2.5"/>
      <line x1="60" y1="40" x2="60" y2="108" stroke="rgba(100,116,139,0.45)" stroke-width="2"/>
      <g class="lantern-flame-group">
        <ellipse cx="60" cy="76" rx="14" ry="20" fill="${m.isJeolpil ? 'rgba(226,232,240,0.28)' : 'rgba(250,204,21,0.32)'}"/>
        <path class="lantern-flame-outer" d="M60 52 C70 66, 71 84, 60 92 C49 84, 50 66, 60 52 Z" fill="${m.isJeolpil ? '#09090f' : '#f59e0b'}" ${m.isJeolpil ? 'stroke="#f8fafc" stroke-width="2"' : ''}/>
        <path class="lantern-flame-inner" d="M60 62 C65 71, 66 82, 60 88 C54 82, 55 71, 60 62 Z" fill="${m.isJeolpil ? '#e2e8f0' : '#fef08a'}"/>
      </g>
      <circle class="lantern-ember" cx="60" cy="91" r="2.6" fill="#fb923c"/>
      <path d="M34 108 L86 108 L90 120 L30 120 Z" fill="#334155" stroke="#64748b" stroke-width="1.5"/>
      <rect x="36" y="120" width="48" height="6" rx="3" fill="#1e293b"/>
    </svg>
  `;

  const heroesHtml = (m.joinedHeroes || []).map((h) => {
    const isTop = m.topCompanion && m.topCompanion.id === h.id;
    const statusBadge = !h.alive
      ? (h.corrupted ? '🟣침식' : '💀사망')
      : h.fidesAwakened
      ? '✨각성'
      : '생존';
    return `
      <div class="msum-hero-card ${isTop ? 'is-top' : ''} ${!h.alive ? 'is-fallen' : ''}">
        ${renderMiniPortrait(h.id, { size: 'sm', corrupted: h.corrupted, alt: h.name })}
        <div class="msum-hero-meta">
          <div class="msum-hero-name">${h.name} ${isTop ? '<span class="msum-star">★최다동행</span>' : ''}</div>
          <div class="msum-hero-sub">${h.turns}턴 · 전투 ${h.combats}회 · ${statusBadge}</div>
        </div>
      </div>
    `;
  }).join('');

  const relicHtml = (m.relicIds || []).length > 0
    ? m.relicIds.map((id) => {
        const r = getRelicById(id);
        return r ? `<span class="relic-chip">${r.icon} ${r.name}</span>` : '';
      }).join('')
    : '<span class="msum-empty">획득한 유물 없음</span>';

  const fallenListHtml = ((m.deaths || []).length + (m.corruptions || []).length) > 0
    ? [
        ...(m.deaths || []).map((d) => `<span class="memoir-fallen-pill is-dead">💀 ${d.name} (${d.cycle}회차)</span>`),
        ...(m.corruptions || []).map((c) => `<span class="memoir-fallen-pill is-corrupt">🟣 ${c.name}${c.source === 'roaming' ? '·별동대' : ''} (${c.cycle}회차)</span>`),
      ].join('')
    : '<span class="msum-flawless">✨ 사망·침식 0명 — 완벽한 귀환</span>';

  const summaryHtml = `
    <div class="memoir-summary-wrap">
      <div class="msum-grid">
        <div class="msum-tile">
          <span class="msum-k">👣 이동 · 소모 턴</span>
          <b class="msum-v">${m.nodesMoved}노드 / ${m.totalMapTurns}턴</b>
        </div>
        <div class="msum-tile">
          <span class="msum-k">⚔️ 총 처치 수</span>
          <b class="msum-v">${m.totalKills}체</b>
          <span class="msum-s">${m.topEnemy ? `최다: ${m.topEnemy.name} (${m.topEnemy.count})` : '-'}</span>
        </div>
        <div class="msum-tile">
          <span class="msum-k">⏳ 총 회귀</span>
          <b class="msum-v">${m.isJeolpil ? '깨진 시계 (0회)' : `${m.regressCount}회`}</b>
          <span class="msum-s">난이도: ${m.diffName}</span>
        </div>
        <div class="msum-tile">
          <span class="msum-k">💀 사망 · 🟣 침식</span>
          <b class="msum-v">${(m.deaths || []).length} / ${(m.corruptions || []).length}</b>
          <span class="msum-s">${m.roamingCorruptionsCount > 0 ? `별동대 변이 ${m.roamingCorruptionsCount} 포함` : '별동대 변이 없음'}</span>
        </div>
      </div>

      <div class="msum-section">
        <div class="msum-sec-head">🔥 함께한 결사대 (${(m.joinedHeroes || []).length}명)</div>
        <div class="msum-hero-grid">${heroesHtml}</div>
      </div>

      <div class="msum-section">
        <div class="msum-sec-head">🥀 추모 · 침식 기록</div>
        <div class="memoir-fallen-list" style="justify-content:flex-start;">${fallenListHtml}</div>
      </div>

      <div class="msum-section">
        <div class="msum-sec-head">🏺 원정 기록 & 유물 (${(m.relicIds || []).length}개)</div>
        <div class="msum-tactical-row">
          <span>🔮 결계 차단: <b>${m.gimmicks && m.gimmicks.west ? '가동' : '미가동'}</b></span>
          <span>🗼 정화 첨탑: <b>${m.gimmicks && m.gimmicks.east ? '가동' : '미가동'}</b></span>
          <span>💥 최고 일격: <b>${m.peakSingleDamage || 0}</b></span>
        </div>
        <div class="relic-chip-list" style="margin-top:6px;">${relicHtml}</div>
      </div>
    </div>
  `;

  return `
    <div class="panel-box end-scene ${isVictory ? 'is-victory' : 'is-gameover'} ${m.isJeolpil ? 'is-jeolpil-end' : ''}">
      <div class="lantern-stage is-compact-end ${isVictory ? 'is-victory' : 'is-extinguish'}">
        <div class="lantern-glow"></div>
        ${!isVictory ? '<div class="lantern-smoke s1"></div><div class="lantern-smoke s2"></div><div class="lantern-smoke s3"></div>' : ''}
        ${lanternSvg}
      </div>
      <div class="end-title">${isVictory ? '👑 명계의 문을 봉인했습니다' : '💀 등불이 꺼졌습니다'}</div>
      <div class="panel-desc" style="margin-bottom:10px;">
        ${isVictory
          ? `[${m.diffName}] 심판자 솔로몬 격퇴 — 타임라인 전체 여정의 회고록`
          : `[${m.diffName}] 마력이 범람하여 제국을 집어삼켰습니다 — 마지막 타임라인 기록`}
      </div>
      ${summaryHtml}
      <div class="msum-actions">
        <button class="btn btn-dark btn-full" data-action="replay-memoir">🎬 회고록 연출 다시 보기</button>
        <button class="btn ${isVictory ? 'btn-gold' : 'btn-blue'} btn-full" data-action="go-hub">타이틀 허브로 돌아가기</button>
      </div>
    </div>
  `;
}



// 절필 전용: 시작 영웅 도감 전투 카드 임의 부여 화면
export function renderJeolpilPrepScene(run, account) {
  const selHero = run.heroes.find((h) => h.id === run.jeolpilHeroId && h.alive) || run.heroes[0];
  return `
    <div class="top-bar">
      <div class="resources"><span>🌑 [절필] 시작 카드 각인</span></div>
      <button class="btn btn-gold" data-action="finish-jeolpil-prep">출정 시작 ▶</button>
    </div>
    <div class="panel-box" style="border-color:#818cf8;">
      <div class="panel-title">🌑 도감 전투 카드 부여 (현재 대상: ${selHero ? selHero.name : '-'})</div>
      <div class="panel-desc">
        ${run.jeolpilNotice || '도감에 기록된 전투 카드를 시작 영웅들에게 임의로 부여할 수 있습니다.'}<br>
        <span style="color:#fda4af">※ 부여한 카드는 모두 <b>딥 트라우마 상태(비용+1 · 제거 불가)</b>로 들어가며, 추가할 때마다 <b>스티그마 1장</b>이 함께 추가됩니다.</span>
      </div>
      <div class="section-label"><span>👇 카드를 받을 시작 영웅을 선택하세요 (현재: ${selHero ? `${selHero.name} · 덱 ${selHero.deck.length}장` : '-'})</span></div>
      <div class="party-grid" style="margin-bottom:10px;">${renderPartyCards(run, selHero ? selHero.id : null, 'select-jeolpil-hero', false)}</div>
      <button class="btn btn-blue btn-full" data-action="finish-jeolpil-prep" style="margin-bottom:10px;">⚔️ 각인 완료 · 수도 13×13 출정 ▶</button>
      ${renderCodexCardPicker(account, selHero ? selHero.id : null, run.jeolpilFilter || 'all', 'jeolpil-add-card')}
    </div>
  `;
}
