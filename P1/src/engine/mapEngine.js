import { INITIAL_HEROES } from '../data/heroes.js';
import { HERO_STARTER_DECKS, HERO_REWARD_SKILLS, COMMON_REWARD_CARDS } from '../data/cards.js';
import { ENCOUNTERS, pickEncounterForDifficulty } from '../data/encounters.js';
import {
  DIFFICULTIES,
  COMMON_CARDS,
  createStigmaCard,
  wrapCardAsDeepTrauma,
  unlockDeepTraumaCardData,
} from '../data/arachneWeb.js';
import { createAdviceCard, unlockAdviceCardData } from '../data/adviceCards.js';
import { pickRelicChoices, getRelicById, hasRelic } from '../data/relics.js';
import { normalizeTimelineStats } from '../state/saveStore.js';


export const MAP_SIZE = 13;
export const CENTER = 6;

function heroLabel(id) {
  const h = INITIAL_HEROES.find((x) => x.id === id);
  return h ? `${h.name}(${h.title})` : id;
}

export const START_ZONES = [
  { id: 'nw', r: 0, c: 0, icon: '🏹', name: '북서 · 숲지기 경계', starterIds: ['laila', 'kain'], desc: `${heroLabel('laila')} + ${heroLabel('kain')}` },
  { id: 'ne', r: 0, c: 12, icon: '🛡️', name: '북동 · 제국 기사단 지부', starterIds: ['joel', 'seraphina'], desc: `${heroLabel('joel')} + ${heroLabel('seraphina')}` },
  { id: 'sw', r: 12, c: 0, icon: '⚙️', name: '남서 · 뷜란트 공방 지구', starterIds: ['ella', 'garen'], desc: `${heroLabel('ella')} + ${heroLabel('garen')}` },
  { id: 'se', r: 12, c: 12, icon: '⚗️', name: '남동 · 탐구 학자단 구역', starterIds: ['daniel', 'ria'], desc: `${heroLabel('daniel')} + ${heroLabel('ria')}` },
];

const CITADEL_TYPES = ['palace', 'wall', 'gate_north', 'gate_south', 'gimmick_west', 'gimmick_east'];

function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getRing(r, c) {
  return Math.max(Math.abs(r - CENTER), Math.abs(c - CENTER));
}

function generateCapitalGrid() {
  const grid = [];
  for (let r = 0; r < MAP_SIZE; r++) {
    const row = [];
    for (let c = 0; c < MAP_SIZE; c++) {
      const ring = getRing(r, c);
      const isCorner = (r === 0 || r === MAP_SIZE - 1) && (c === 0 || c === MAP_SIZE - 1);
      let type = 'combat';

      if (isCorner) type = 'start';
      else if (r === CENTER && c === CENTER) type = 'palace';
      else if (r === CENTER - 1 && c === CENTER) type = 'gate_north';
      else if (r === CENTER + 1 && c === CENTER) type = 'gate_south';
      else if (r === CENTER && c === CENTER - 1) type = 'gimmick_west';
      else if (r === CENTER && c === CENTER + 1) type = 'gimmick_east';
      else if (Math.abs(r - CENTER) === 1 && Math.abs(c - CENTER) === 1) type = 'wall';
      else {
        const roll = Math.random();
        if (ring <= 2) {
          if (roll < 0.30) type = 'elite';
          else if (roll < 0.65) type = 'combat';
          else if (roll < 0.85) type = 'event';
          else type = 'rest';
        } else if (ring <= 4) {
          if (roll < 0.18) type = 'elite';
          else if (roll < 0.58) type = 'combat';
          else if (roll < 0.83) type = 'event';
          else type = 'rest';
        } else {
          if (roll < 0.08) type = 'elite';
          else if (roll < 0.50) type = 'combat';
          else if (roll < 0.80) type = 'event';
          else type = 'rest';
        }
      }

      row.push({ r, c, ring, type, visited: false, cleared: false, sealed: false, clearedBy: null });
    }
    grid.push(row);
  }
  return grid;
}

function createHeroInstance(run, heroId, isLead = false) {
  const base = INITIAL_HEROES.find((h) => h.id === heroId);
  if (!base) return null;

  const hero = {
    ...base,
    fides: { ...base.fides },
    fidesAwakened: false,
    alive: true,
    corrupted: false,
    isNearDeath: false,
    isPanicked: false,
    panicFails: 0,
    fidesCd: 0,
    fidesProgress: 0,
    fidesGoal: run.difficulty.id === 'jeolpil' ? 24 : 50,
    statuses: {},
    deck: (HERO_STARTER_DECKS[base.id] || []).map((card) => ({
      ...card,
      uid: `deck_${run.nextCardUid++}`,
      ownerHeroId: base.id,
      ownerName: base.name,
    })),
  };

  const starterCount = hero.deck.length;

  // 대각선 노드: 불굴의 체력(diag_ne_1) · 맑은 정신(diag_se_1)
  if (run.arachne.includes('diag_ne_1')) {
    hero.maxHp += 6;
    hero.hp += 6;
  }
  if (run.arachne.includes('diag_se_1')) {
    hero.baseMaxSan += 10;
    hero.san += 10;
  }

  // 기억 T1 효과를 트라우마 변질보다 먼저 적용 (트라우마 카드 복제 방지)
  if (isLead) {
    if (run.arachne.includes('memory_1A')) {
      const pick = COMMON_CARDS[Math.floor(Math.random() * COMMON_CARDS.length)];
      hero.deck.push({ ...pick, uid: `deck_${run.nextCardUid++}`, ownerHeroId: hero.id, ownerName: hero.name });
      addMapLog(run, `🕸️ [기억] ${hero.name}에게 공용 카드 [${pick.name}] 지급!`);
    }
    if (run.arachne.includes('memory_1B') && starterCount > 0) {
      hero.deck.push({ ...hero.deck[0], uid: `deck_${run.nextCardUid++}` });
      addMapLog(run, `🕸️ [기억] ${hero.name} 기본 카드 [${hero.deck[0].name}] 복제!`);
    }
  }

  // 누적 계승 영웅 처리 (피데스 · 조언 · 스티그마)
  const inherit = run.inheritedHeroes && run.inheritedHeroes[hero.id];
  if (inherit) {
    if (inherit.fides) hero.fidesAwakened = true;
    hero.fidesProgress = Math.min(hero.fidesGoal, inherit.fidesProgress || 0);
    if (hero.fidesProgress >= hero.fidesGoal) hero.fidesAwakened = true;
    hero.deck.push(createAdviceCard(hero, `deck_${run.nextCardUid++}`, Boolean(inherit.adviceUnlocked)));
    hero.deck.push(createStigmaCard(hero, `deck_${run.nextCardUid++}`, run.arachne.includes('memory_2A')));
  }

  // 집필 이상(startTrauma: true) + 회귀 계승 시 기초 카드 중 무작위 1장을 딥 트라우마로 변질
  if (run.difficulty.startTrauma && inherit && starterCount > 0) {
    const randIdx = Math.floor(Math.random() * starterCount);
    const targetCard = hero.deck[randIdx];
    hero.deck[randIdx] = wrapCardAsDeepTrauma(targetCard, hero, targetCard.uid);
    addMapLog(run, `🌑 [회귀 트라우마] ${hero.name}의 기초 카드 [${targetCard.name}]이(가) 딥 트라우마로 변질!`);
  }

  if (run.arachne.includes('will_3') && hero.fidesAwakened) {
    hero.erosion = 0;
  }

  return hero;
}

export function createRunState(account, timeline) {
  const diff = DIFFICULTIES[timeline.difficultyId] || DIFFICULTIES.jippil;
  const arachne = [...account.selectedNodes];
  const inheritedCopy = {};
  if (timeline.inheritedHeroes && typeof timeline.inheritedHeroes === 'object') {
    Object.keys(timeline.inheritedHeroes).forEach((hid) => {
      inheritedCopy[hid] = { ...timeline.inheritedHeroes[hid] };
    });
  }

  return {
    scene: 'start_select',
    difficulty: diff,
    arachne,
    equippedGloria: [...account.equippedGloria],
    inheritedHeroes: inheritedCopy,
    regressCount: timeline.regressCount || 0,
    newlyUnlockedAdvices: [],
    announcedFides: [],
    gimmicks: { west: false, east: false },
    activeGimmick: null,
    relics: [],
    rewardRelicChoices: [],
    rewardRelicPicked: null,
    bonusMaxMana: 0,
    demonBetrayal: false,
    nextCardUid: 1,
    startZoneId: null,
    mapMode: 'grid',
    dayTurn: 0,
    ddayStage: 0,
    ddayMarks: [...diff.ddayMarks],
    grid: generateCapitalGrid(),
    playerPos: { r: 0, c: 0 },
    visionRange: arachne.includes('insight_1B') ? 2 : 1,
    fightT3Cd: 0,
    insightT3Left: arachne.includes('insight_3') ? 2 : 0,
    insightRerollMode: false,
    memoryT3Left: arachne.includes('memory_3') ? 1 : 0,
    gauntletIndex: 0,
    gauntletNodes: [
      { type: 'elite', label: '강행돌파 ① 외곽 포위망 (특수 정예)' },
      { type: 'gate_north', label: '강행돌파 ② 황궁 성문 수문장 (중간보스)' },
      { type: 'rest', label: '강행돌파 ③ 황궁 앞 최종 정비' },
      { type: 'palace', label: '최종 결전 : 황궁 (심판자 솔로몬)' },
    ],
    heroes: [],
    roamingNpcs: [],
    meetingNpc: null,
    activeEchoNpc: null,
    pendingAction: null,
    combat: null,
    rewardTab: 'draft',
    rewardDraftChoices: [],
    rewardDraftPicked: null,
    rewardRemovalsLeft: 0,
    rewardSelectedHeroId: null,
    activeEvent: null,
    eventSelectedHeroId: null,
    eventPendingFail: null,
    eventRerolled: false,
    eventResult: null,
    eventFlags: {},
    queuedEventId: null,
    seenEventIdsInRun: [],
    pendingEventCombat: null,
    pendingEventRemove: null,
    restMode: 'menu',
    restSelectedHeroId: null,
    restMessage: '',
        restEnhanced: false,
    restUsed: {},
    pendingEnhancedRest: false,
    jeolpilHeroId: null,
    jeolpilFilter: 'all',
    jeolpilNotice: '',
    pendingDdayBanner: null,
    pendingErosionWave: null,
        stats: normalizeTimelineStats(timeline && timeline.stats),
    memoir: null,
    mapLogs: [],
  };
}

export function chooseStartZone(run, zoneId) {
  const zone = START_ZONES.find((z) => z.id === zoneId) || START_ZONES[0];
  run.startZoneId = zone.id;
  run.playerPos = { r: zone.r, c: zone.c };

  const startTile = run.grid[zone.r][zone.c];
  startTile.visited = true;
  startTile.cleared = true;

  run.heroes = zone.starterIds.map((hid, idx) => createHeroInstance(run, hid, idx === 0)).filter(Boolean);
  run.heroes.forEach((h) => recordJoinedHero(run, h.id));

  run.roamingNpcs = [];
  START_ZONES.forEach((otherZone) => {
    if (otherZone.id === zone.id) return;
    otherZone.starterIds.forEach((hid, idx) => {
      const base = INITIAL_HEROES.find((h) => h.id === hid);
      if (!base) return;
      const r = idx === 0 ? otherZone.r : otherZone.r + Math.sign(CENTER - otherZone.r) * 2;
      const c = otherZone.c;
      run.roamingNpcs.push({
        heroId: base.id,
        name: base.name,
        title: base.title,
        r,
        c,
        staying: idx === 1,
        status: 'roaming', // roaming | missing | echo | recruited | purified
      });
    });
  });

  if (run.difficulty.id === 'jeolpil') {
    run.scene = 'jeolpil_prep';
    run.jeolpilHeroId = run.heroes[0] ? run.heroes[0].id : null;
    run.jeolpilFilter = 'all';
    run.jeolpilNotice = '도감에 등록된 전투 카드를 시작 영웅에게 자유롭게 부여하세요. (딥 트라우마 상태 + 스티그마 1장 동반)';
    return;
  }

  run.scene = 'map';
  addMapLog(run, `⛺ [${zone.name}] 출정! D-DAY 전에 동료들을 합류시키지 않으면 침식 변이됩니다.`);
}

export function setupCombatRewards(run, tier = 'normal') {
  const aliveHeroes = run.heroes.filter((h) => h.alive);
  run.rewardRemovalsLeft = 1;
  if (run.arachne.includes('diag_sw_3')) run.rewardRemovalsLeft += 1;
  run.rewardSelectedHeroId = aliveHeroes[0] ? aliveHeroes[0].id : null;
  run.rewardTab = 'draft';
  run.rewardDraftPicked = null;

  const heroSkillPool = [];
  aliveHeroes.forEach((h) => {
    (HERO_REWARD_SKILLS[h.id] || []).forEach((skill) => {
      heroSkillPool.push({ ...skill, isCommon: false, targetHeroId: h.id, targetHeroName: h.name });
    });
  });

  const commonPool = COMMON_REWARD_CARDS.map((skill) => ({
    ...skill,
    isCommon: true,
    targetHeroId: null,
    targetHeroName: '공용',
  }));

  const shuffledHero = shuffle(heroSkillPool);
  const shuffledCommon = shuffle(commonPool);
  const isHighTier = ['elite', 'gate_north', 'gate_south', 'echo'].includes(tier);
  const picks = shuffledHero.slice(0, isHighTier ? 3 : 2);
  while (picks.length < 3 && shuffledCommon.length > 0) picks.push(shuffledCommon.shift());

  run.rewardDraftChoices = picks.map((card, idx) => ({ ...card, draftUid: `draft_${Date.now()}_${idx}` }));
  run.rewardRelicPicked = null;
  run.rewardRelicChoices = isHighTier ? pickRelicChoices(run.relics || [], 2) : [];
  run.scene = 'reward';
}

export function claimDraftCard(run, draftUid) {
  if (run.rewardDraftPicked) return null;
  const pick = run.rewardDraftChoices.find((c) => c.draftUid === draftUid);
  if (!pick) return null;

  const targetHero = pick.isCommon
    ? (run.heroes.find((h) => h.id === run.rewardSelectedHeroId && h.alive) || run.heroes.find((h) => h.alive))
    : run.heroes.find((h) => h.id === pick.targetHeroId && h.alive);
  if (!targetHero) return null;

  const { draftUid: _d, isCommon, targetHeroId: _tid, targetHeroName: _tn, ...cardData } = pick;
  targetHero.deck.push({
    ...cardData,
    uid: `deck_${run.nextCardUid++}`,
    ownerHeroId: targetHero.id,
    ownerName: targetHero.name,
  });

  run.rewardDraftPicked = { cardName: pick.name, heroName: targetHero.name, isCommon };
  addMapLog(run, `✨ 신규 스킬 획득: ${targetHero.name} 덱에 [${pick.name}] 추가!`);
  return run.rewardDraftPicked;
}

export function claimRewardRelic(run, relicId) {
  if (run.rewardRelicPicked) return null;
  if (!run.relics) run.relics = [];
  if (run.relics.includes(relicId)) return null;
  const relic = getRelicById(relicId);
  if (!relic) return null;

  run.relics.push(relic.id);
  run.rewardRelicPicked = relic.id;
  addMapLog(run, `🏺 유물 획득: [${relic.icon} ${relic.name}] — ${relic.desc}`);
  return relic;
}

function grantSpecificRelic(run, relicId, logPrefix) {
  if (!run.relics) run.relics = [];
  if (run.relics.includes(relicId)) return null;
  const relic = getRelicById(relicId);
  if (!relic) return null;
  run.relics.push(relic.id);
  addMapLog(run, `${logPrefix} 유물 [${relic.icon} ${relic.name}] 획득! — ${relic.desc}`);
  return relic;
}

export function grantRandomRelic(run) {
  if (!run.relics) run.relics = [];
  const [pick] = pickRelicChoices(run.relics, 1, null);
  if (!pick) {
    addMapLog(run, '🏺 모든 유물을 이미 보유 중입니다!');
    return null;
  }
  const relic = getRelicById(pick);
  run.relics.push(relic.id);
  addMapLog(run, `🧪 [테스트 유물] ${relic.icon} ${relic.name} 획득! (${relic.desc})`);
  return relic;
}

export function activateGimmick(run, side, execute = true) {
  const tile = side === 'west' ? run.grid[CENTER][CENTER - 1] : run.grid[CENTER][CENTER + 1];
  if (!execute) {
    tile.cleared = false;
    run.activeGimmick = null;
    run.pendingAction = null;
    run.scene = 'map';
    addMapLog(run, `${side === 'west' ? '🔮 서쪽 기믹' : '🗼 동쪽 기믹'} 가동을 보류하고 물러났습니다.`);
    return;
  }

  if (side === 'west' && !run.gimmicks.west) {
    run.gimmicks.west = true;
    tile.cleared = true;
    run.heroes.forEach((h) => {
      if (h.alive) applyMapHeroMental(run, h, { sanDmg: 10, sourceName: '서쪽 기믹: 결계 차단' });
    });
    addMapLog(run, '🔮 [서쪽 기믹: 결계 차단 완료!] 중간보스·솔로몬 보호막 -50% & 공격 피해 -20% 약화!');
  } else if (side === 'east' && !run.gimmicks.east) {
    run.gimmicks.east = true;
    tile.cleared = true;
    run.heroes.forEach((h) => {
      if (!h.alive) return;
      applyMapHeroDamage(run, h, 6, '동쪽 기믹: 정화의 첨탑');
      if (!h.alive) return;
      h.erosion = Math.max(0, h.erosion - 20);
      h.san = Math.min(Math.max(0, h.baseMaxSan - h.erosion), h.san + 15);
      if (h.san > 0) {
        h.isPanicked = false;
        h.panicFails = 0;
      }
      evaluateMapMentalState(run, h, '동쪽 기믹: 정화의 첨탑');
    });
    addMapLog(run, '🗼 [동쪽 기믹: 정화의 첨탑 가동!] 전원 침식 -20(임계무시) & 솔로몬 2~3페이즈 기믹 완화!');
  }

  // 서·동 기믹 모두 가동 시 성채 결계핵 지급
  if (run.gimmicks.west && run.gimmicks.east) {
    grantSpecificRelic(run, 'citadel_core', '💠 [기믹 완전 가동 보상]');
  }

  run.activeGimmick = null;
  run.pendingAction = null;
  run.scene = 'map';
}



function corruptRoamingNpcs(run, stage) {
  const isInherited = (npc) => Boolean(run.inheritedHeroes && run.inheritedHeroes[npc.heroId]);

  if (stage === 1) {
    const candidates = run.roamingNpcs
      .filter((n) => n.status === 'roaming')
      .sort((a, b) => Number(isInherited(a)) - Number(isInherited(b)) || getRing(b.r, b.c) - getRing(a.r, a.c));

    if (candidates[0]) {
      candidates[0].status = 'echo';
      candidates[0].staying = true;
      addMapLog(run, `🟣 [침식 변이!] 미합류 동료 [${candidates[0].name}]이(가) [방황하는 잔향]으로 변이했습니다!`);
      recordHeroFallen(run, candidates[0].heroId, candidates[0].name, 'corrupted', 'roaming');
    }
    if (candidates[1]) {
      candidates[1].status = 'missing';
      addMapLog(run, `❓ [연락 두절] 동료 [${candidates[1].name}]이(가) 침식 안개 속에서 실종되었습니다...`);
    }
  } else if (stage === 2) {
    const newlyCorrupted = [];
    run.roamingNpcs.forEach((n) => {
      if (n.status === 'missing') {
        n.status = 'echo';
        n.staying = true;
        newlyCorrupted.push(n.name);
        recordHeroFallen(run, n.heroId, n.name, 'corrupted', 'roaming');
      }
    });

    const extra = run.roamingNpcs
      .filter((n) => n.status === 'roaming')
      .sort((a, b) => Number(isInherited(a)) - Number(isInherited(b)) || getRing(b.r, b.c) - getRing(a.r, a.c))[0];
    if (extra) {
      extra.status = 'echo';
      extra.staying = true;
      newlyCorrupted.push(extra.name);
      recordHeroFallen(run, extra.heroId, extra.name, 'corrupted', 'roaming');
    }

    if (newlyCorrupted.length > 0) {
      addMapLog(run, `🟣 [2차 침식 변이!] ${newlyCorrupted.join(', ')}이(가) [방황하는 잔향]이 되어 결사대를 추격합니다!`);
    }
  }
}

function stepRoamingNpcs(run, skipHeroId = null) {
  if (run.mapMode !== 'grid') return;
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  run.roamingNpcs.forEach((npc) => {
    if ((npc.status !== 'roaming' && npc.status !== 'echo') || npc.heroId === skipHeroId) return;
    if (npc.staying) {
      npc.staying = false;
      return;
    }

    const isEcho = npc.status === 'echo';
    const targetR = isEcho ? run.playerPos.r : CENTER;
    const targetC = isEcho ? run.playerPos.c : CENTER;

    const candidates = [];
    dirs.forEach(([dr, dc]) => {
      const nr = npc.r + dr;
      const nc = npc.c + dc;
      if (nr < 0 || nr >= MAP_SIZE || nc < 0 || nc >= MAP_SIZE) return;
      const tile = run.grid[nr][nc];
      if (tile.sealed || CITADEL_TYPES.includes(tile.type)) return;
      const occupied = run.roamingNpcs.some(
        (o) => (o.status === 'roaming' || o.status === 'echo') && o.heroId !== npc.heroId && o.r === nr && o.c === nc
      );
      if (!occupied) candidates.push({ r: nr, c: nc, dist: Math.abs(nr - targetR) + Math.abs(nc - targetC) });
    });

    if (candidates.length === 0) {
      npc.staying = true;
      return;
    }

    candidates.sort((a, b) => a.dist - b.dist);
    const pick = Math.random() < 0.7 ? candidates[0] : candidates[Math.floor(Math.random() * candidates.length)];
    npc.r = pick.r;
    npc.c = pick.c;
    npc.staying = true;

    const dest = run.grid[npc.r][npc.c];
    if (!isEcho && !dest.cleared && dest.type === 'combat' && !(npc.r === run.playerPos.r && npc.c === run.playerPos.c)) {
      dest.cleared = true;
      dest.clearedBy = npc.name;
      addMapLog(run, `⚔️ 동료 [${npc.name}]이(가) (${npc.r + 1},${npc.c + 1}) 전투 선클리어 후 1턴 잔류!`);
    }
  });
}

function pushNpcsInward(run, maxAllowedRing) {
  run.roamingNpcs.forEach((npc) => {
    if (npc.status !== 'roaming' && npc.status !== 'echo' && npc.status !== 'missing') return;
    let moved = false;
    while (getRing(npc.r, npc.c) > maxAllowedRing) {
      if (Math.abs(npc.r - CENTER) > maxAllowedRing) npc.r += Math.sign(CENTER - npc.r);
      if (Math.abs(npc.c - CENTER) > maxAllowedRing) npc.c += Math.sign(CENTER - npc.c);
      moved = true;
    }
    if (moved) npc.staying = true;
  });
}

export function getRoamingNpcAt(run, r, c) {
  return run.roamingNpcs.find((n) => (n.status === 'roaming' || n.status === 'echo') && n.r === r && n.c === c) || null;
}

// 후반 합류 동료 상태 계산 (최초 합류 전용 · 난이도별 전체 일수 비례)
export function getLateJoinPreview(run, heroId) {
  if (!run || !(run.dayTurn > 0)) return null;
  const base = INITIAL_HEROES.find((h) => h.id === heroId);
  if (!base) return null;

  const maxDays = (run.ddayMarks && run.ddayMarks[2]) || 28;
  const progress = Math.max(0, Math.min(1, run.dayTurn / maxDays));
  const maxHp = base.maxHp + (run.arachne.includes('diag_ne_1') ? 6 : 0);
  const baseMaxSan = base.baseMaxSan + (run.arachne.includes('diag_se_1') ? 10 : 0);
  const fidesGoal = run.difficulty && run.difficulty.id === 'jeolpil' ? 24 : 50;

  const inherit = run.inheritedHeroes && run.inheritedHeroes[heroId];
  const alreadyAwakened = Boolean(inherit && (inherit.fides || (inherit.fidesProgress || 0) >= fidesGoal));

  const erosion = alreadyAwakened && run.arachne.includes('will_3')
    ? 0
    : Math.round(progress * 35);
  const effMaxSan = Math.max(0, baseMaxSan - erosion);

  const hpRatio = Math.max(0.55, 1 - progress * 0.42);
  const hp = Math.max(Math.ceil(maxHp * 0.45), Math.round(maxHp * hpRatio));
  const sanLoss = Math.round(progress * 60);
  const san = Math.min(effMaxSan, Math.max(40, baseMaxSan - sanLoss));

  const fidesCap = Math.floor(fidesGoal * 0.7);
  const baseProg = (inherit && inherit.fidesProgress) || 0;
  const fidesProgress = alreadyAwakened
    ? fidesGoal
    : Math.max(baseProg, Math.min(fidesCap, Math.floor(run.dayTurn * 2)));

  return { hp, maxHp, san, effMaxSan, erosion, fidesProgress, fidesGoal, alreadyAwakened };
}

function applyLateJoinAdjustment(run, hero) {
  if (!run || !hero || !(run.dayTurn > 0)) return null;
  const maxDays = (run.ddayMarks && run.ddayMarks[2]) || 28;
  const progress = Math.max(0, Math.min(1, run.dayTurn / maxDays));

  if (!(hero.fidesAwakened && run.arachne.includes('will_3'))) {
    hero.erosion = Math.min(hero.baseMaxSan, Math.round(progress * 35));
  }
  const effMaxSan = Math.max(0, hero.baseMaxSan - hero.erosion);

  const hpRatio = Math.max(0.55, 1 - progress * 0.42);
  hero.hp = Math.min(hero.maxHp, Math.max(Math.ceil(hero.maxHp * 0.45), Math.round(hero.maxHp * hpRatio)));

  const sanLoss = Math.round(progress * 60);
  hero.san = Math.min(effMaxSan, Math.max(40, hero.baseMaxSan - sanLoss));

  if (!hero.fidesAwakened) {
    const goal = hero.fidesGoal || (run.difficulty.id === 'jeolpil' ? 24 : 50);
    const cap = Math.floor(goal * 0.7);
    const joinFides = Math.min(cap, Math.floor(run.dayTurn * 2));
    hero.fidesProgress = Math.max(hero.fidesProgress || 0, joinFides);
  }
  return { hp: hero.hp, san: hero.san, erosion: hero.erosion, fidesProgress: hero.fidesProgress };
}


export function recruitMeetingNpc(run, swapOutHeroId = null) {
  const npc = run.meetingNpc;
  if (!npc) return;

  if (run.heroes.length >= 4 && swapOutHeroId) {
    const outIdx = run.heroes.findIndex((h) => h.id === swapOutHeroId);
    if (outIdx !== -1) {
      const [outHero] = run.heroes.splice(outIdx, 1);
      const savedHero = {
        ...outHero,
        shield: 0,
        statuses: {},
        fidesCd: 0,
        fides: { ...outHero.fides },
        deck: outHero.deck.map((c) => ({ ...c })),
      };
      run.roamingNpcs.push({
        heroId: outHero.id,
        name: outHero.name,
        title: outHero.title,
        r: run.playerPos.r,
        c: run.playerPos.c,
        staying: true,
        status: 'roaming',
        savedHero,
      });
      addMapLog(run, `🔄 ${outHero.name}이(가) 성장 상태를 유지한 채 별동대로 전환되었습니다.`);
    }
  }

  const newHero = npc.savedHero
    ? {
        ...npc.savedHero,
        shield: 0,
        statuses: {},
        fidesCd: 0,
        fides: { ...npc.savedHero.fides },
        deck: npc.savedHero.deck.map((c) => ({ ...c })),
      }
    : createHeroInstance(run, npc.heroId, false);

    if (newHero) {
    if (!npc.savedHero && run.dayTurn > 0) {
      const adj = applyLateJoinAdjustment(run, newHero);
      addMapLog(
        run,
        `🤝 [${newHero.name}] 합류! (HP ${adj.hp}/${newHero.maxHp} · 정신 ${adj.san} · 침식 ${adj.erosion} · 각성 ${adj.fidesProgress}/${newHero.fidesGoal})`
      );
    } else {
      addMapLog(run, `🤝 [${newHero.name}] 결사대 ${npc.savedHero ? '재합류' : '합류'}! (${run.heroes.length}/4인)`);
    }
    run.heroes.push(newHero);
    recordJoinedHero(run, newHero.id);
    npc.status = 'recruited';
  }
  run.meetingNpc = null;
  completeCurrentTile(run);
  run.scene = 'map';
}

export function declineMeetingNpc(run, takeSupply = false) {
  const npc = run.meetingNpc;
  if (!npc) return;
  if (takeSupply) {
    run.heroes.forEach((h) => {
      if (!h.alive) return;
      h.hp = Math.min(h.maxHp, h.hp + 8);
      if (h.hp > 0) h.isNearDeath = false;
      h.san = Math.min(Math.max(0, h.baseMaxSan - h.erosion), h.san + 10);
      if (h.san > 0) {
        h.isPanicked = false;
        h.panicFails = 0;
      }
    });
    addMapLog(run, `🎁 [${npc.name}]에게 보급을 받았습니다! (전원 HP+8, 정신+10)`);
  }
  npc.staying = false;
  run.meetingNpc = null;
  completeCurrentTile(run);
  run.scene = 'map';
}

export function engageEchoCombat(run, startCombatFn) {
  if (!run.activeEchoNpc) return;
  run.pendingAction = { type: 'combat', tier: 'echo', ring: 2, echoHeroId: run.activeEchoNpc.heroId };
  startCombatFn(run, 'echo', 2);
}

export function evadeEchoEncounter(run) {
  const echo = run.activeEchoNpc;
  if (!echo) {
    run.pendingAction = null;
    run.scene = 'map';
    return;
  }

  run.heroes.forEach((h) => {
    if (h.alive) applyMapHeroMental(run, h, { sanDmg: 10, sourceName: `잔향 도주: ${echo.name}` });
  });

  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dr, dc] of dirs) {
    const nr = echo.r + dr;
    const nc = echo.c + dc;
    if (nr < 0 || nr >= MAP_SIZE || nc < 0 || nc >= MAP_SIZE) continue;
    const tile = run.grid[nr][nc];
    if (tile.sealed || CITADEL_TYPES.includes(tile.type)) continue;
    if (!getRoamingNpcAt(run, nr, nc)) {
      echo.r = nr;
      echo.c = nc;
      break;
    }
  }
  echo.staying = true;
  addMapLog(run, `💨 [잔향: ${echo.name}]에게서 간신히 벗어났습니다. (생존 전원 정신력 -10)`);
  run.activeEchoNpc = null;
  completeCurrentTile(run);
  run.scene = 'map';
}

export function resolveEchoVictory(run) {
  const echo = run.activeEchoNpc;
  if (echo) {
    ensureRunStats(run).echoesPurified += 1;
    echo.status = 'purified';
    run.heroes.forEach((h) => {
      if (!h.alive) return;
      h.erosion = Math.max(0, h.erosion - 10);
      h.san = Math.min(Math.max(0, h.baseMaxSan - h.erosion), h.san + 15);
      if (h.san > 0) {
        h.isPanicked = false;
        h.panicFails = 0;
      }
    });
    addMapLog(run, `✨ [잔향 해방!] ${echo.name}의 안식 — 전원 침식 -10(임계무시) & 정신 +15!`);
  }
  grantSpecificRelic(run, 'echo_tear', '💧 [잔향 해방 보상]');
  run.activeEchoNpc = null;
  completeCurrentTile(run);
  setupCombatRewards(run, 'echo');
}


export function triggerTestEcho(run) {
  const target = run.roamingNpcs.find((n) => n.status === 'roaming' || n.status === 'missing');
  if (!target) {
    addMapLog(run, '🟣 변이시킬 미합류 동료가 남아있지 않습니다.');
    return;
  }
  target.status = 'echo';
  target.staying = true;

  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  let placed = false;
  for (const [dr, dc] of dirs) {
    const nr = run.playerPos.r + dr;
    const nc = run.playerPos.c + dc;
    if (nr < 0 || nr >= MAP_SIZE || nc < 0 || nc >= MAP_SIZE) continue;
    const tile = run.grid[nr][nc];
    if (tile.sealed || CITADEL_TYPES.includes(tile.type)) continue;
    if (!getRoamingNpcAt(run, nr, nc)) {
      target.r = nr;
      target.c = nc;
      placed = true;
      break;
    }
  }

  if (placed) {
    addMapLog(run, `🧪 [테스트 잔향] ${target.name} 변이 → 인접 (${target.r + 1},${target.c + 1}) 출현!`);
  } else {
    run.activeEchoNpc = target;
    run.pendingAction = { type: 'echo_meet', echoHeroId: target.heroId };
    run.scene = 'echo_meet';
  }
}

export function addPermanentStigma(run, hero) {
  if (!hero) return;
  hero.deck.push(createStigmaCard(hero, `deck_${run.nextCardUid++}`, run.arachne.includes('memory_2A')));
}

export function addMapLog(run, msg) {
  run.mapLogs.unshift(msg);
  if (run.mapLogs.length > 3) run.mapLogs.pop();
}

export function canMoveTo(run, r, c) {
  if (run.mapMode !== 'grid') return false;
  const dist = Math.abs(r - run.playerPos.r) + Math.abs(c - run.playerPos.c);
  if (dist !== 1) return false;
  const node = run.grid[r][c];
  if (node.sealed || node.type === 'wall') return false;
  if (node.type === 'palace') {
    return run.playerPos.c === CENTER && (run.playerPos.r === CENTER - 1 || run.playerPos.r === CENTER + 1);
  }
  return true;
}

export function getVisionRange(run) {
  if (!run) return 1;
  return Array.isArray(run.arachne) && run.arachne.includes('insight_1B') ? 2 : 1;
}

export function isNodeRevealed(run, r, c) {
  const node = run.grid[r][c];
  if (CITADEL_TYPES.includes(node.type) || node.visited || node.sealed || node.revealed) return true;
  const dist = Math.abs(r - run.playerPos.r) + Math.abs(c - run.playerPos.c);
  return dist <= getVisionRange(run);
}

export function isNodeRerollable(run, node) {
  if (!run || !node) return false;
  return (
    canMoveTo(run, node.r, node.c) &&
    !CITADEL_TYPES.includes(node.type) &&
    node.type !== 'start' &&
    !node.cleared
  );
}

export function rerollAdjacentNode(run, r, c) {
  if (run.insightT3Left <= 0 || !canMoveTo(run, r, c)) return false;
  const node = run.grid[r][c];
  if (CITADEL_TYPES.includes(node.type) || node.cleared) {
    addMapLog(run, '황궁 성채 구역이나 통과한 노드는 교체할 수 없습니다.');
    return false;
  }
  const pool = ['combat', 'elite', 'event', 'rest'].filter((t) => t !== node.type);
  node.type = pool[Math.floor(Math.random() * pool.length)];
  run.insightT3Left -= 1;
  run.insightRerollMode = false;
  addMapLog(run, `👁️ [통찰 T3] 노드 교체 완료! (남은 ${run.insightT3Left}회)`);
  return true;
}

export function triggerMemoryT3(run) {
  if (run.memoryT3Left <= 0) return;
  for (const hero of run.heroes) {
    if (!hero.alive) continue;
    const trauma = hero.deck.find((c) => c.isDeepTrauma && !c.traumaUnlocked);
    if (trauma) {
      unlockDeepTraumaCardData(trauma);
      hero.baseMaxSan += 30;
      hero.san = Math.min(Math.max(0, hero.baseMaxSan - hero.erosion), hero.san + 30);
      if (hero.san > 0) {
        hero.isPanicked = false;
        hero.panicFails = 0;
      }
      run.memoryT3Left -= 1;
      addMapLog(run, `🕸️ [기억 T3] ${hero.name} [${trauma.name}] 즉시 극복! 최대 정신력 +30!`);
      return;
    }
  }
  addMapLog(run, '해금할 미완성 딥 트라우마 카드가 없습니다.');
}

function pushPlayerInward(run, maxAllowedRing, stage = 1) {
  const fromPos = { ...run.playerPos };
  let pushed = false;
  while (getRing(run.playerPos.r, run.playerPos.c) > maxAllowedRing) {
    if (Math.abs(run.playerPos.r - CENTER) > maxAllowedRing) run.playerPos.r += Math.sign(CENTER - run.playerPos.r);
    if (Math.abs(run.playerPos.c - CENTER) > maxAllowedRing) run.playerPos.c += Math.sign(CENTER - run.playerPos.c);
    pushed = true;
  }
  if (pushed) {
    run.grid[run.playerPos.r][run.playerPos.c].visited = true;
    addMapLog(run, '⚠️ 침식 파도에 밀려 안쪽으로 후퇴! (전원 침식 +6)');
    run.heroes.forEach((h) => {
      if (h.alive) applyMapHeroMental(run, h, { erosionAdd: 6, sourceName: '침식 파도' });
    });
    run.pendingErosionWave = {
      stage,
      pushed: true,
      fromPos,
      toPos: { ...run.playerPos },
      title: `안개에 휩쓸렸습니다.`,
      subtitle: `외곽 봉쇄 — (${run.playerPos.r + 1},${run.playerPos.c + 1}) 안쪽으로 강제 후퇴! (전원 침식 +6)`,
    };
  }
  return pushed;
}

export function advanceDayTurn(run, steps = 1, skipNpcHeroId = null) {
  const prevStage = run.ddayStage;
  const prevMark = run.ddayMarks[prevStage] || run.ddayMarks[2];
  const prevRemain = prevStage >= 3 ? 0 : Math.max(0, prevMark - run.dayTurn);

  let stageChanged = false;
  let triggeredStage = 0;
  let pushedByWave = false;

  for (let s = 0; s < steps; s++) {
    run.dayTurn += 1;
        ensureRunStats(run).totalMapTurns += 1;
    recordCompanionTurn(run);
    if (run.fightT3Cd > 0) run.fightT3Cd = Math.max(0, run.fightT3Cd - 1);

    if (run.ddayStage < 1 && run.dayTurn >= run.ddayMarks[0]) {
      run.ddayStage = 1;
      stageChanged = true;
      triggeredStage = 1;
      run.grid.flat().forEach((n) => { if (n.ring >= 5) n.sealed = true; });
      addMapLog(run, '🚨 [1차 D-DAY] 수도 외곽(5~6링) 봉쇄!');
      corruptRoamingNpcs(run, 1);
      if (pushPlayerInward(run, 4, 1)) pushedByWave = true;
      pushNpcsInward(run, 4);
    }
    if (run.ddayStage < 2 && run.dayTurn >= run.ddayMarks[1]) {
      run.ddayStage = 2;
      stageChanged = true;
      triggeredStage = 2;
      run.grid.flat().forEach((n) => { if (n.ring >= 3) n.sealed = true; });
      addMapLog(run, '🚨 [2차 D-DAY] 중곽(3~4링) 봉쇄! 황궁 주변 내곽만 남았습니다.');
      corruptRoamingNpcs(run, 2);
      if (pushPlayerInward(run, 2, 2)) pushedByWave = true;
      pushNpcsInward(run, 2);
    }
    if (run.ddayStage < 3 && run.dayTurn >= run.ddayMarks[2]) {
      run.ddayStage = 3;
      stageChanged = true;
      triggeredStage = 3;
      run.mapMode = 'gauntlet';
      addMapLog(run, '🔥 [3차 D-DAY] 황궁 일직선 [강행돌파] 돌입!');
      run.pendingErosionWave = {
        stage: 3,
        pushed: true,
        title: '🔥 3차 침식 파도',
        subtitle: '수도 전역 봉쇄 — 황궁 강행돌파 돌입!',
      };
      break;
    }

    stepRoamingNpcs(run, skipNpcHeroId);
  }

  const nextMark = run.ddayMarks[run.ddayStage] || run.ddayMarks[2];
  const nextRemain = run.ddayStage >= 3 ? 0 : Math.max(0, nextMark - run.dayTurn);
  const existing = run.pendingDdayBanner;

  run.pendingDdayBanner = {
    prevRemain: existing ? existing.prevRemain : prevRemain,
    remain: nextRemain,
    dayTurn: run.dayTurn,
    stage: run.ddayStage,
    stageChanged: Boolean((existing && existing.stageChanged) || stageChanged),
    triggeredStage: triggeredStage || (existing ? existing.triggeredStage : 0),
  };

  return { stageChanged, triggeredStage, pushedByWave };
}

// 현재 칸 완료 처리 (실제 승리·사건 완료·휴식 완료 시에만 호출 — F5 스킵 방지)
export function completeCurrentTile(run) {
  if (!run) return;
  run.pendingAction = null;
  if (run.mapMode === 'grid' && run.grid && run.playerPos) {
    const tile = run.grid[run.playerPos.r] && run.grid[run.playerPos.r][run.playerPos.c];
    if (tile && tile.type !== 'gimmick_west' && tile.type !== 'gimmick_east') {
      tile.visited = true;
      tile.cleared = true;
    }
  }
}

// 새로고침 후 미완료 전투·사건·조우 복원
export function resumePendingAction(run, startCombatFn) {
  if (!run || !run.pendingAction) return false;
  const pa = run.pendingAction;

  if (pa.type === 'combat') {
    if (pa.tier === 'echo') {
      const echo = (run.roamingNpcs || []).find((n) => n.heroId === pa.echoHeroId && n.status === 'echo');
      if (!echo) {
        run.pendingAction = null;
        run.activeEchoNpc = null;
        return false;
      }
      run.activeEchoNpc = echo;
    }
    startCombatFn(run, pa.tier, pa.ring ?? 6, {
      formationId: pa.formationId || null,
      bonusRelicId: pa.bonusRelicId || null,
      startPenalty: pa.startPenalty || null,
    });
    return true;
  }

  if (pa.type === 'echo_meet') {
    const echo = (run.roamingNpcs || []).find((n) => n.heroId === pa.echoHeroId && n.status === 'echo');
    if (!echo) {
      run.pendingAction = null;
      run.activeEchoNpc = null;
      return false;
    }
    run.activeEchoNpc = echo;
    run.scene = 'echo_meet';
    return true;
  }

  if (pa.type === 'npc_meet') {
    const npc = (run.roamingNpcs || []).find((n) => n.heroId === pa.npcHeroId && n.status === 'roaming');
    if (!npc) {
      run.pendingAction = null;
      run.meetingNpc = null;
      return false;
    }
    run.meetingNpc = npc;
    run.scene = 'npc_meet';
    return true;
  }

  if (pa.type === 'event') {
    openEncounterScene(run, null, pa.eventId);
    return true;
  }

    if (pa.type === 'rest') {
    run.scene = 'rest';
    return true;
  }

  if (pa.type === 'enhanced_rest') {
    if (!run.restEnhanced) openEnhancedRestScene(run);
    else run.scene = 'rest';
    return true;
  }

  return false;
}

export function openEncounterScene(run, forceTier = null, forceEventId = null) {
  let picked = null;
  if (forceEventId) {
    picked = ENCOUNTERS.find((e) => e.id === forceEventId) || null;
  } else if (!forceTier && run.queuedEventId) {
    picked = ENCOUNTERS.find((e) => e.id === run.queuedEventId) || null;
    run.queuedEventId = null;
  }
  if (!picked) {
    picked = pickEncounterForDifficulty(run.difficulty.id, forceTier, run.seenEventIdsInRun || []);
  }

  run.activeEvent = picked;
  if (picked) {
    if (!Array.isArray(run.seenEventIdsInRun)) run.seenEventIdsInRun = [];
    if (!run.seenEventIdsInRun.includes(picked.id)) run.seenEventIdsInRun.push(picked.id);
  }
  const alive = run.heroes.find((h) => h.alive);
  run.eventSelectedHeroId = alive ? alive.id : null;
  run.eventPendingFail = null;
  run.eventRerolled = false;
  run.eventResult = null;
  run.pendingEventCombat = null;
  run.pendingEventRemove = null;
  run.pendingAction = run.activeEvent ? { type: 'event', eventId: run.activeEvent.id } : null;
  run.scene = 'event';
}

export function enterNodeType(run, type, startCombatFn, ring = 6) {
  if (type === 'combat') {
    run.pendingAction = { type: 'combat', tier: 'normal', ring };
    startCombatFn(run, 'normal', ring);
  } else if (type === 'elite') {
    run.pendingAction = { type: 'combat', tier: 'elite', ring };
    startCombatFn(run, 'elite', ring);
  } else if (type === 'gate_north') {
    run.pendingAction = { type: 'combat', tier: 'gate_north', ring: 1 };
    startCombatFn(run, 'gate_north', 1);
  } else if (type === 'gate_south') {
    run.pendingAction = { type: 'combat', tier: 'gate_south', ring: 1 };
    startCombatFn(run, 'gate_south', 1);
  } else if (type === 'palace') {
    run.pendingAction = { type: 'combat', tier: 'palace', ring: 0 };
    startCombatFn(run, 'palace', 0);
  } else if (type === 'gimmick_west') {
    run.pendingAction = null;
    run.activeGimmick = 'west';
    run.scene = 'gimmick';
  } else if (type === 'gimmick_east') {
    run.pendingAction = null;
    run.activeGimmick = 'east';
    run.scene = 'gimmick';
  } else if (type === 'event') {
    openEncounterScene(run);
  } else if (type === 'rest') {
    run.restEnhanced = false;
    run.restUsed = {};
    run.restMode = 'menu';
    const alive = run.heroes.find((h) => h.alive);
    run.restSelectedHeroId = alive ? alive.id : null;
    run.restMessage = '';
    run.pendingAction = { type: 'rest' };
    run.scene = 'rest';
  }
}

export function moveToNode(run, r, c, startCombatFn) {
  if (run.insightRerollMode) {
    rerollAdjacentNode(run, r, c);
    return;
  }
  if (!canMoveTo(run, r, c)) return;

  const targetNode = run.grid[r][c];
  run.playerPos = { r, c };
  ensureRunStats(run).nodesMoved += 1;
  const wasCleared = targetNode.cleared;
  targetNode.visited = true;

  if (targetNode.type === 'palace') {
    run.dayTurn += 1;
    ensureRunStats(run).totalMapTurns += 1; 
    recordCompanionTurn(run);
    enterNodeType(run, 'palace', startCombatFn, 0);
    return;
  }

  const alreadyHereNpc = getRoamingNpcAt(run, r, c);
    const turnRes = advanceDayTurn(run, 1, alreadyHereNpc ? alreadyHereNpc.heroId : null);

  // 침식 파도 등으로 전원 사망·완전 침식 시 씬 진입 중단
  if (run.heroes.length > 0 && run.heroes.every((h) => !h.alive)) return;
  if (run.mapMode === 'gauntlet') return;

  // 침식 파도에 휩쓸려 강제 후퇴한 경우, 방금 봉쇄된 외곽 칸에 진입하지 않고 지도 화면으로 복귀
  if (turnRes && turnRes.pushedByWave) {
    run.pendingAction = null;
    return;
  }

  const metNpc = alreadyHereNpc || getRoamingNpcAt(run, run.playerPos.r, run.playerPos.c);
  if (metNpc) {
    if (metNpc.status === 'echo') {
      run.activeEchoNpc = metNpc;
      run.pendingAction = { type: 'echo_meet', echoHeroId: metNpc.heroId };
      run.scene = 'echo_meet';
    } else {
      run.meetingNpc = metNpc;
      run.pendingAction = { type: 'npc_meet', npcHeroId: metNpc.heroId };
      run.scene = 'npc_meet';
    }
    return;
  }

  if (!wasCleared) {
    enterNodeType(run, targetNode.type, startCombatFn, targetNode.ring);
  } else {
    run.pendingAction = null;
    addMapLog(run, targetNode.clearedBy ? `✓ [${targetNode.clearedBy}]이(가) 정리해둔 구역을 통과했습니다.` : `통과한 구역 (${r + 1},${c + 1}) 이동.`);
  }
}

export function proceedGauntlet(run, startCombatFn) {
  const step = run.gauntletNodes[run.gauntletIndex];
  if (step) { ensureRunStats(run).nodesMoved += 1; enterNodeType(run, step.type, startCombatFn, 1); }
}

export function getRestEffects(run) {
  const hasBonus = Boolean(run && Array.isArray(run.arachne) && run.arachne.includes('diag_sw_1'));
  if (run && run.restEnhanced) {
    return {
      healRate: hasBonus ? 0.35 : 0.25,
      healPct: hasBonus ? 35 : 25,
      sanGain: hasBonus ? 24 : 18,
      eroRemove: hasBonus ? 12 : 8,
      bondSan: 10,
    };
  }
  return {
    healRate: hasBonus ? 0.55 : 0.4,
    healPct: hasBonus ? 55 : 40,
    sanGain: hasBonus ? 35 : 25,
    eroRemove: hasBonus ? 17 : 12,
    bondSan: 15,
  };
}

export function openEnhancedRestScene(run) {
  if (!run) return;
  const alive = run.heroes.find((h) => h.alive);
  run.pendingEnhancedRest = false;
  run.restEnhanced = true;
  run.restUsed = { heal: false, purify: false, bond: false, remove: false, add_card: false };
  run.restMode = 'menu';
  run.restSelectedHeroId = alive ? alive.id : null;
  run.restMessage = '🔥 중간보스 격파! 황궁 진격 전 모든 정비 기능을 1회씩 사용할 수 있습니다. (회복 수치 소폭 감소)';
  run.pendingAction = { type: 'enhanced_rest' };
  run.scene = 'rest';
}

export function markEnhancedRestUsed(run, actionKey) {
  if (!run || !run.restEnhanced) return false;
  if (!run.restUsed || typeof run.restUsed !== 'object') run.restUsed = {};
  run.restUsed[actionKey] = true;

  const isJeolpil = Boolean(run.difficulty && run.difficulty.id === 'jeolpil');
  const keys = isJeolpil
    ? ['heal', 'purify', 'bond', 'remove', 'add_card']
    : ['heal', 'purify', 'bond', 'remove'];
  const allDone = keys.every((k) => Boolean(run.restUsed[k]));
  run.restMode = allDone ? 'done' : 'menu';
  return allDone;
}

export function sealOuterCapitalAfterGate(run) {
  if (!run || run.mapMode !== 'grid' || !run.grid) return 0;
  let sealedCount = 0;
  run.grid.flat().forEach((n) => {
    if (n.ring >= 2 && !n.sealed) {
      n.sealed = true;
      sealedCount += 1;
    }
  });
  if (sealedCount > 0) {
    addMapLog(run, '🔒 [황궁 봉쇄] 황궁과 성채 경계(1링)를 제외한 수도 전역이 이동 불가 상태로 봉쇄되었습니다!');
  }
  return sealedCount;
}

export function finishEnhancedRest(run) {
  if (!run) return;
  run.restEnhanced = false;
  run.restUsed = {};
  run.pendingEnhancedRest = false;
  completeCurrentTile(run);
  sealOuterCapitalAfterGate(run);
  run.scene = 'map';
}

export function performRestHeal(run) {
  if (run.restEnhanced && run.restUsed && run.restUsed.heal) return;
  const { healRate, healPct } = getRestEffects(run);
  run.heroes.forEach((h) => {
    if (!h.alive) return;
    h.hp = Math.min(h.maxHp, h.hp + Math.round(h.maxHp * healRate));
    if (h.hp > 0) h.isNearDeath = false;
  });
  run.restMessage = `🩹 응급 치료 완료! 체력 ${healPct}% 회복 (빈사 해제).`;
  if (run.restEnhanced) {
    markEnhancedRestUsed(run, 'heal');
  } else {
    run.restMode = 'done';
    completeCurrentTile(run);
  }
}

export function performRestPurify(run) {
  if (run.restEnhanced && run.restUsed && run.restUsed.purify) return;
  const { sanGain, eroRemove: rawEroRemove } = getRestEffects(run);
  const eroRemove = hasRelic(run.relics, 'abyss_chalice') ? Math.max(1, rawEroRemove - 2) : rawEroRemove;
  run.heroes.forEach((h) => {
    if (!h.alive) return;
    const floor = h.erosion >= 50 && !h.fidesAwakened ? 50 : 0;
    h.erosion = Math.max(floor, h.erosion - eroRemove);
    h.san = Math.min(Math.max(0, h.baseMaxSan - h.erosion), h.san + sanGain);
    if (h.san > 0) {
      h.isPanicked = false;
      h.panicFails = 0;
    }
  });
  run.restMessage = `🕯️ 명상과 정화 완료! 정신력 +${sanGain}, 침식 -${eroRemove} (임계점 50 준수).`;
  if (run.restEnhanced) {
    markEnhancedRestUsed(run, 'purify');
  } else {
    run.restMode = 'done';
    completeCurrentTile(run);
  }
}

export function performRestBond(run, heroId) {
  if (run.restEnhanced && run.restUsed && run.restUsed.bond) return;
  const hero = run.heroes.find((h) => h.id === heroId && h.alive) || run.heroes.find((h) => h.alive);
  if (!hero) return;

  const finishBond = () => {
    if (run.restEnhanced) markEnhancedRestUsed(run, 'bond');
    else {
      run.restMode = 'done';
      completeCurrentTile(run);
    }
  };

  const advice = hero.deck.find((c) => c.isAdvice && !c.adviceUnlocked);
  if (advice) {
    advice.adviceProgress = (advice.adviceProgress || 0) + 1;
    if (advice.adviceProgress >= advice.adviceGoal) {
      unlockAdviceCardData(advice);
      const progNote = addMapFidesProgress(run, hero, 8, '고유 조언 해금');
      if (!run.newlyUnlockedAdvices.includes(hero.id)) run.newlyUnlockedAdvices.push(hero.id);
      run.restMessage = `🌟 [${hero.name} 동료 교류] 고유 조언 [${advice.name}] 해금!${progNote}`;
    } else {
      run.restMessage = `💬 [${hero.name} 동료 교류] 조언 해금 진행 (${advice.adviceProgress}/${advice.adviceGoal})!`;
    }
    finishBond();
    return;
  }

  const trauma = hero.deck.find((c) => c.isDeepTrauma && !c.traumaUnlocked);
  if (trauma) {
    trauma.traumaProgress = (trauma.traumaProgress || 0) + 1;
    const goal = trauma.traumaGoal || 2;
    if (trauma.traumaProgress >= goal) {
      unlockDeepTraumaCardData(trauma);
      hero.baseMaxSan += 30;
      hero.san = Math.min(Math.max(0, hero.baseMaxSan - hero.erosion), hero.san + 30);
      if (hero.san > 0) {
        hero.isPanicked = false;
        hero.panicFails = 0;
      }
      run.restMessage = `🌟 [${hero.name} 동료 교류] [${trauma.name}] 극복 완료! 최대 정신력 +30!`;
    } else {
      run.restMessage = `💬 [${hero.name} 동료 교류] 딥 트라우마 진행 (${trauma.traumaProgress}/${goal})!`;
    }
    finishBond();
    return;
  }

  const { bondSan } = getRestEffects(run);
  hero.san = Math.min(Math.max(0, hero.baseMaxSan - hero.erosion), hero.san + bondSan);
  if (hero.san > 0) {
    hero.isPanicked = false;
    hero.panicFails = 0;
  }
  const progNote = addMapFidesProgress(run, hero, 5, '동료 교류');
  run.restMessage = `💬 [${hero.name} 동료 교류] 정신력 +${bondSan} 회복${progNote}!`;
  finishBond();
}



// 절필 전용: 선택 영웅 전용 + 공용 도감 카드만 딥 트라우마로 부여 + 스티그마 1장 동반
export function addJeolpilTraumaCard(run, heroId, cardTemplate) {
  const hero = run.heroes.find((h) => h.id === heroId && h.alive);
  if (!hero || !cardTemplate) return null;
  if (cardTemplate.catalogOwnerId && cardTemplate.catalogOwnerId !== hero.id && cardTemplate.catalogOwnerId !== 'common') {
    return null;
  }
  const traumaCard = wrapCardAsDeepTrauma(cardTemplate, hero, `deck_${run.nextCardUid++}`);
  const stigmaCard = createStigmaCard(hero, `deck_${run.nextCardUid++}`, run.arachne.includes('memory_2A'));
  hero.deck.push(traumaCard, stigmaCard);
  addMapLog(run, `🌑 [절필 각인] ${hero.name} 덱에 [${cardTemplate.name}](딥 트라우마) + 스티그마 1장 추가!`);
  return { hero, traumaCard, stigmaCard };
}

export function performRestAddTraumaCard(run, heroId, cardTemplate) {
  if (run.restEnhanced && run.restUsed && run.restUsed.add_card) return;
  const res = addJeolpilTraumaCard(run, heroId, cardTemplate);
  if (!res) return;
  run.restMessage = `🌑 [절필 각인 완료] ${res.hero.name} 덱에 [${cardTemplate.name}](딥 트라우마) + 스티그마 1장이 추가되었습니다!`;
  if (run.restEnhanced) {
    markEnhancedRestUsed(run, 'add_card');
  } else {
    run.restMode = 'done';
    completeCurrentTile(run);
  }
}

export function removeCardFromHero(run, heroId, cardUid) {
  const hero = run.heroes.find((h) => h.id === heroId && h.alive);
  if (!hero) return null;
  const idx = hero.deck.findIndex((c) => c.uid === cardUid);
  if (idx === -1) return null;
  const target = hero.deck[idx];
  const isBound = !target.isStigma && Boolean(target.unremovable || target.isAdvice || target.isDeepTrauma);
  if (isBound) return { blocked: true, hero, card: target };
  const [removed] = hero.deck.splice(idx, 1);
  return { blocked: false, hero, card: removed };
}

export function addMapFidesProgress(run, hero, amount, reason = '시련') {
  if (!hero || !hero.alive || hero.fidesAwakened || amount <= 0) return '';
  const goal = hero.fidesGoal || (run.difficulty && run.difficulty.id === 'jeolpil' ? 24 : 50);
  hero.fidesGoal = goal;
  hero.fidesProgress = Math.min(goal, (hero.fidesProgress || 0) + amount);
  if (hero.fidesProgress >= goal) {
    hero.fidesAwakened = true;
    hero.isPanicked = false;
    hero.panicFails = 0;
    if (run.arachne.includes('will_3')) hero.erosion = 0;
    return ` · 🌟 피데스 각성! (${goal}/${goal})`;
  }
  return ` · ✨각성 +${amount} (${hero.fidesProgress}/${goal})`;
}

export function applyMapHeroDamage(run, hero, amount, sourceName = '사건 피해') {
  if (!run || !hero || !hero.alive || amount <= 0) return { outcome: 'none', note: '' };

  // 투지 T3 (불굴의 투지): 빈사/치명타 1회 무효 & 체력 50% 회복
  const wouldHitZero = hero.isNearDeath || hero.hp - amount <= 0;
  if (wouldHitZero && run.arachne.includes('fight_3') && run.fightT3Cd === 0) {
    run.fightT3Cd = 5;
    hero.isNearDeath = false;
    hero.hp = Math.max(hero.hp, Math.round(hero.maxHp * 0.5));
    const note = `🔥 [투지 T3] ${hero.name} [${sourceName}] 치명타 무효 & 체력 50% 회복!`;
    addMapLog(run, note);
    return { outcome: 'saved_t3', note };
  }

  // 이미 빈사 상태(HP 0)에서 추가 체력 피해 → 정신력(%) 기반 빈사 생존 판정
  if (hero.isNearDeath || hero.hp <= 0) {
    hero.hp = 0;
    hero.isNearDeath = true;
    const chance = Math.max(0, Math.min(100, hero.san));
    if (Math.random() * 100 < chance) {
      hero.san = Math.max(0, hero.san - 30);
      const awakenMsg = addMapFidesProgress(run, hero, 7, '빈사 극한 생존');
      const note = `⚡ ${hero.name} 빈사 생존! (${chance}%) 정신 -30${awakenMsg}`;
      addMapLog(run, note);
      return { outcome: 'survived', chance, note };
    }

    hero.alive = false;
    recordHeroFallen(run, hero.id, hero.name, 'dead', 'party');
    hero.hp = 0;
    hero.isNearDeath = false;
    hero.isPanicked = false;
    const note = `💀 ${hero.name} 빈사 생존 실패 (${chance}%) → 사망!`;
    addMapLog(run, note);
    return { outcome: 'dead', chance, note };
  }

  // 일반 체력 피해 → 0 도달 시 빈사 돌입 (체력 1로 올리지 않음)
  hero.hp = Math.max(0, hero.hp - amount);
  if (hero.hp === 0) {
    hero.isNearDeath = true;
    const note = `⚠️ ${hero.name} [${sourceName}] 피해(-${amount})로 [빈사] 돌입!`;
    addMapLog(run, note);
    return { outcome: 'near_death', note };
  }

  addMapLog(run, `🩸 ${hero.name} [${sourceName}] HP -${amount} (${hero.hp}/${hero.maxHp})`);
  return { outcome: 'damaged', note: '' };
}


// 비율 체력 감소 (예: 체력 절반 감소) — HP 0(빈사)이면 1로 올리지 않고 빈사 생존 판정
export function applyMapHeroHpPercentDamage(run, hero, ratio = 0.5, sourceName = '사건 피해') {
  if (!run || !hero || !hero.alive || ratio <= 0) return { outcome: 'none', note: '' };
  if (hero.isNearDeath || hero.hp <= 0) {
    return applyMapHeroDamage(run, hero, 1, sourceName);
  }
  const loss = Math.max(1, Math.floor(hero.hp * ratio));
  return applyMapHeroDamage(run, hero, loss, sourceName);
}

// 지정 체력으로 추락 (예: 체력 5로 추락) — 이미 5 이하(빈사 0 포함)면 올리지 않고 현재 체력 유지
export function dropMapHeroHpTo(run, hero, targetHp = 5, sourceName = '사건 피해') {
  if (!run || !hero || !hero.alive) return { outcome: 'none', note: '' };
  const cap = Math.max(0, targetHp);
  if (hero.isNearDeath || hero.hp <= cap) {
    return { outcome: 'kept', note: '' };
  }
  hero.hp = cap;
  if (hero.hp === 0) {
    hero.isNearDeath = true;
    const note = `⚠️ ${hero.name} [${sourceName}]으로 [빈사] 돌입!`;
    addMapLog(run, note);
    return { outcome: 'near_death', note };
  }
  addMapLog(run, `🩸 ${hero.name} [${sourceName}] 체력이 ${cap}/${hero.maxHp}까지 추락!`);
  return { outcome: 'dropped', note: '' };
}

// 맵(사건·기믹·도주·탐험) 전용 정신력·침식 상태 판정 (패닉 즉시 돌입 & 침식 한계 시 즉시 완전 침식 이탈)
export function evaluateMapMentalState(run, hero, sourceName = '사건') {
  if (!run || !hero || !hero.alive) return { outcome: 'none', note: '' };

  const effMax = Math.max(0, hero.baseMaxSan - hero.erosion);
  if (effMax <= 0) {
    hero.alive = false;
    hero.corrupted = true;
    recordHeroFallen(run, hero.id, hero.name, 'corrupted', 'party');
    hero.hp = 0;
    hero.san = 0;
    hero.isNearDeath = false;
    hero.isPanicked = false;
    const note = `🟣 ${hero.name} [${sourceName}] 침식 한계 돌파! 완전 침식으로 결사대 이탈!`;
    addMapLog(run, note);
    return { outcome: 'corrupted', note };
  }

  hero.san = Math.max(0, Math.min(effMax, hero.san));
  if (hero.san === 0 && !hero.isPanicked) {
    if (hero.fidesAwakened) {
      const note = `✨ ${hero.name} 피데스 각성으로 패닉 면역!`;
      addMapLog(run, note);
      return { outcome: 'panic_immune', note };
    }
    hero.isPanicked = true;
    hero.panicFails = 0;
    const note = `😱 ${hero.name} [${sourceName}] 정신력 고갈 → [패닉] 돌입!`;
    addMapLog(run, note);
    return { outcome: 'panicked', note };
  }

  return { outcome: 'ok', note: '' };
}

// 맵 전용 정신력 피해 + 침식 증가 통합 적용
export function applyMapHeroMental(run, hero, { sanDmg = 0, erosionAdd = 0, sourceName = '사건' } = {}) {
  if (!run || !hero || !hero.alive) return { outcome: 'none', note: '' };
  if (erosionAdd > 0) {
    hero.erosion = Math.min(hero.baseMaxSan, hero.erosion + erosionAdd);
  }
  if (sanDmg > 0) {
    hero.san = Math.max(0, hero.san - sanDmg);
  }
  return evaluateMapMentalState(run, hero, sourceName);
}
// === 3단계 추가: 연쇄·유물·맵 변이·시간 역행·동료 소환·무료 제거 헬퍼 ===
export function rewindDayTurn(run, amount = 1) {
  if (!run || amount <= 0) return 0;
  const before = run.dayTurn || 0;
  run.dayTurn = Math.max(0, before - amount);
  const actual = before - run.dayTurn;
  if (actual > 0) {
    addMapLog(run, `⏳ [시간 역행] D-DAY 경과 턴 -${actual} (${before}턴 → ${run.dayTurn}턴)!`);
  }
  return actual;
}

export function grantEventRelic(run, preferredId = null, fallbackSource = 'event') {
  if (!run) return '';
  if (!Array.isArray(run.relics)) run.relics = [];

  let relic = null;
  let substituted = false;

  if (preferredId && !run.relics.includes(preferredId)) {
    relic = getRelicById(preferredId);
  } else {
    const [altEvent] = pickRelicChoices(run.relics, 1, fallbackSource);
    const [altCombat] = altEvent ? [altEvent] : pickRelicChoices(run.relics, 1, 'combat');
    if (altCombat) {
      relic = getRelicById(altCombat);
      substituted = Boolean(preferredId);
    }
  }

  if (relic) {
    run.relics.push(relic.id);
    addMapLog(run, `🏺 유물 획득: [${relic.icon} ${relic.name}] — ${relic.desc}`);
    if (substituted) return `(이미 보유 중 → 대체 유물 [${relic.icon} ${relic.name}] 획득!)`;
    if (!preferredId) return `(유물 [${relic.icon} ${relic.name}] 획득!)`;
    return '';
  }

  run.heroes.forEach((h) => {
    if (!h.alive) return;
    h.hp = Math.min(h.maxHp, h.hp + 12);
    if (h.hp > 0) h.isNearDeath = false;
    h.san = Math.min(Math.max(0, h.baseMaxSan - h.erosion), h.san + 15);
    if (h.san > 0) {
      h.isPanicked = false;
      h.panicFails = 0;
    }
  });
  addMapLog(run, '🏺 모든 유물을 보유 중이어서 대체 보급(전원 HP+12 · 정신+15)을 받았습니다.');
  return '(모든 유물 보유 중 → 전원 체력 +12 · 정신 +15 대체 보상)';
}

export function grantRandomCommonCard(run, hero = null) {
  if (!run) return '';
  const target = (hero && hero.alive ? hero : null) || run.heroes.find((h) => h.alive);
  if (!target || !Array.isArray(COMMON_REWARD_CARDS) || COMMON_REWARD_CARDS.length === 0) return '';

  const pick = COMMON_REWARD_CARDS[Math.floor(Math.random() * COMMON_REWARD_CARDS.length)];
  target.deck.push({
    ...pick,
    uid: `deck_${run.nextCardUid++}`,
    ownerHeroId: target.id,
    ownerName: target.name,
  });
  addMapLog(run, `🃏 [사건 카드 획득] ${target.name} 덱에 공용 카드 [${pick.name}] 추가!`);
  return `(공용 카드 [${pick.name}] → ${target.name} 덱 추가)`;
}

export function revealNearbyNodes(run, radius = 2) {
  if (!run || !run.grid || !run.playerPos) return 0;
  let count = 0;
  run.grid.flat().forEach((node) => {
    if (node.sealed || node.revealed || node.visited) return;
    const dist = Math.abs(node.r - run.playerPos.r) + Math.abs(node.c - run.playerPos.c);
    if (dist <= radius) {
      node.revealed = true;
      count += 1;
    }
  });
  if (count > 0) addMapLog(run, `👁️ [시야 개방] 주변 반경 ${radius}칸 구역(${count}곳)이 밝혀졌습니다!`);
  return count;
}

export function mutateNearbyNodes(run, { radius = 2, fromTypes = ['combat'], toType = 'elite', maxCount = 99 } = {}) {
  if (!run || !run.grid || !run.playerPos) return 0;
  const candidates = run.grid.flat().filter((node) => {
    if (node.sealed || node.visited || node.cleared) return false;
    if (CITADEL_TYPES.includes(node.type) || node.type === 'start') return false;
    if (node.r === run.playerPos.r && node.c === run.playerPos.c) return false;
    const dist = Math.abs(node.r - run.playerPos.r) + Math.abs(node.c - run.playerPos.c);
    return dist <= radius && fromTypes.includes(node.type);
  });

  const picked = shuffle(candidates).slice(0, maxCount);
  picked.forEach((node) => {
    node.type = toType;
    node.revealed = true;
  });

  if (picked.length > 0) {
    const label = toType === 'elite' ? '정예' : toType === 'rest' ? '안전 가옥' : toType;
    addMapLog(run, `🗺️ [지형 변이] 주변 ${picked.length}개 구역이 [${label}](으)로 변이했습니다!`);
  } else if (toType === 'rest') {
    run.heroes.forEach((h) => {
      if (!h.alive) return;
      h.san = Math.min(Math.max(0, h.baseMaxSan - h.erosion), h.san + 10);
      if (h.san > 0) {
        h.isPanicked = false;
        h.panicFails = 0;
      }
    });
  }
  return picked.length;
}

export function summonNearestNpc(run) {
  if (!run || !Array.isArray(run.roamingNpcs) || !run.playerPos) return null;
  const pr = run.playerPos.r;
  const pc = run.playerPos.c;
  const roaming = run.roamingNpcs
    .filter((n) => n.status === 'roaming')
    .sort((a, b) => (Math.abs(a.r - pr) + Math.abs(a.c - pc)) - (Math.abs(b.r - pr) + Math.abs(b.c - pc)));

  const npc = roaming[0];
  if (!npc) return null;

  const findSpot = (maxDist) => {
    const spots = [];
    for (let nr = 0; nr < MAP_SIZE; nr++) {
      for (let nc = 0; nc < MAP_SIZE; nc++) {
        const dist = Math.abs(nr - pr) + Math.abs(nc - pc);
        if (dist < 1 || dist > maxDist) continue;
        const tile = run.grid[nr][nc];
        if (tile.sealed || CITADEL_TYPES.includes(tile.type)) continue;
        if (getRoamingNpcAt(run, nr, nc)) continue;
        spots.push({ r: nr, c: nc, dist });
      }
    }
    spots.sort((a, b) => a.dist - b.dist);
    return spots[0] || null;
  };

  const dest = findSpot(1) || findSpot(2);
  if (dest) {
    npc.r = dest.r;
    npc.c = dest.c;
    npc.staying = true;
    run.grid[dest.r][dest.c].revealed = true;
    addMapLog(run, `🔔 [동료 응답] [${npc.name}]이(가) 인접 구역 (${dest.r + 1},${dest.c + 1})에 도착했습니다!`);
  }
  return npc.name;
}

export function openFreeRemoveReward(run, heroId = null) {
  if (!run) return;
  const target = (heroId && run.heroes.find((h) => h.id === heroId && h.alive))
    || run.heroes.find((h) => h.alive);
  run.rewardTab = 'remove';
  run.rewardDraftChoices = [];
  run.rewardDraftPicked = { cardName: '사건 무료 제거', heroName: target ? target.name : '-', isCommon: false };
  run.rewardRelicChoices = [];
  run.rewardRelicPicked = null;
  run.rewardRemovalsLeft = 1;
  run.rewardSelectedHeroId = target ? target.id : null;
  run.scene = 'reward';
}
// === 타임라인 전체 누적 통계 & 회고록 스냅샷 ===
export function ensureRunStats(run) {
  if (!run) return normalizeTimelineStats(null);
  if (!run.stats) run.stats = normalizeTimelineStats(null);
  return run.stats;
}

export function recordJoinedHero(run, heroId) {
  if (!run || !heroId) return;
  const st = ensureRunStats(run);
  if (!st.joinedHeroIds.includes(heroId)) st.joinedHeroIds.push(heroId);
}

export function recordCompanionTurn(run) {
  if (!run || !Array.isArray(run.heroes)) return;
  const st = ensureRunStats(run);
  run.heroes.forEach((h) => {
    if (!h.alive) return;
    recordJoinedHero(run, h.id);
    st.companionTurns[h.id] = (st.companionTurns[h.id] || 0) + 1;
  });
}

export function recordHeroFallen(run, heroId, heroName, kind = 'dead', source = 'party') {
  if (!run || !heroId) return;
  const st = ensureRunStats(run);
  const cycle = (run.regressCount || 0) + 1;
  const list = kind === 'corrupted' ? st.corruptions : st.deaths;
  const dup = list.some((x) => x.cycle === cycle && x.heroId === heroId && x.source === source);
  if (dup) return;
  const base = INITIAL_HEROES.find((h) => h.id === heroId);
  list.push({
    heroId,
    name: heroName || (base ? base.name : heroId),
    cycle,
    source, // 'party' | 'roaming'
  });
}

export function recordEnemyKill(run, enemy) {
  if (!run || !enemy) return;
  const st = ensureRunStats(run);
  st.totalKills += 1;
  const key = enemy.id === 'solomon' ? 'solomon' : (enemy.codexId || enemy.id || 'unknown');
  const rawName = enemy.id === 'solomon'
    ? '👑 심판자 솔로몬'
    : (enemy.codexId ? enemy.name.replace(/ [A-Z]$/, '') : enemy.name);
  const cleanName = String(rawName || key).replace(/ \(.+?\)/g, '').trim();
  if (!st.killsByEnemy[key]) st.killsByEnemy[key] = { name: cleanName, count: 0 };
  st.killsByEnemy[key].count += 1;
}

export function buildMemoirSnapshot(run, timeline, isVictory) {
  const st = normalizeTimelineStats(run && run.stats);
  const diff = (run && run.difficulty) || { id: 'jippil', name: '집필' };
  const regressCount = Math.max(
    (timeline && timeline.regressCount) || 0,
    (run && run.regressCount) || 0
  );

  // 가장 많이 처치한 적
  const enemyEntries = Object.entries(st.killsByEnemy || {})
    .map(([id, info]) => ({ id, name: info.name, count: info.count }))
    .sort((a, b) => b.count - a.count);
  const topEnemy = enemyEntries[0] || null;

  // 합류 동료 목록 & 가장 많이 함께한 동료
  const finalHeroMap = new Map((run && run.heroes ? run.heroes : []).map((h) => [h.id, h]));
  const joinedIds = [...new Set([
    ...st.joinedHeroIds,
    ...((run && run.heroes) || []).map((h) => h.id),
  ])];

  const joinedHeroes = joinedIds.map((hid) => {
    const base = INITIAL_HEROES.find((h) => h.id === hid);
    const live = finalHeroMap.get(hid);
    return {
      id: hid,
      name: (live && live.name) || (base && base.name) || hid,
      title: (base && base.title) || '',
      turns: st.companionTurns[hid] || 0,
      combats: st.companionCombats[hid] || 0,
      inFinalParty: Boolean(live),
      alive: live ? Boolean(live.alive) : true,
      corrupted: live ? Boolean(live.corrupted) : false,
      fidesAwakened: live ? Boolean(live.fidesAwakened) : false,
    };
  });

  const sortedCompanions = [...joinedHeroes].sort(
    (a, b) => (b.turns - a.turns) || (b.combats - a.combats)
  );
  const topCompanion = sortedCompanions[0] || null;

  const partyCorruptions = st.corruptions.filter((c) => c.source !== 'roaming');
  const roamingCorruptions = st.corruptions.filter((c) => c.source === 'roaming');

  return {
    isVictory: Boolean(isVictory),
    diffId: diff.id,
    diffName: diff.name,
    isJeolpil: diff.id === 'jeolpil',
    nodesMoved: st.nodesMoved,
    totalMapTurns: st.totalMapTurns,
    lastRunDayTurn: (run && run.dayTurn) || 0,
    totalKills: st.totalKills,
    topEnemy,
    deaths: st.deaths,
    corruptions: st.corruptions,
    partyCorruptionsCount: partyCorruptions.length,
    roamingCorruptionsCount: roamingCorruptions.length,
    totalFallenCount: st.deaths.length + st.corruptions.length,
    regressCount,
    joinedHeroes,
    topCompanion,
    relicIds: [...((run && run.relics) || [])],
    gimmicks: { west: Boolean(run && run.gimmicks && run.gimmicks.west), east: Boolean(run && run.gimmicks && run.gimmicks.east) },
    peakSingleDamage: st.peakSingleDamage,
    combatsWon: st.combatsWon,
    eventsCleared: st.eventsCleared,
    echoesPurified: st.echoesPurified,
  };
}
