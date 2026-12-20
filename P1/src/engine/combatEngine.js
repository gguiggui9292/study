import { pickEnemyFormation, createSolomonAltars, createEchoEncounter } from '../data/enemies.js';
import { getEquippedGloriaCards, DEFAULT_GLORIA_IDS } from '../data/gloriaCards.js';
import { unlockAdviceCardData, executeAdviceCard } from '../data/adviceCards.js';
import { unlockDeepTraumaCardData } from '../data/arachneWeb.js';
import { STATUS_META, addStatus, getStatus, cleanseDebuffs, tickEntityStatuses } from '../data/statuses.js';
import {
  hasRelic,
  getRelicCritBonus,
  getRelicMarkCritBonus,
  getRelicHealMult,
  getRelicMaxManaBonus,
  triggerRelicHook,
} from '../data/relics.js';
import { recordEnemyKill, recordHeroFallen } from './mapEngine.js';

const MAX_ENEMY_STUN = 4;
const MAX_ENEMY_MARK = 28;
const KAIN_PASSIVE_MARK_CAP = 12;

export const SOLOMON_P3_INTENTS = {
  mark: {
    id: 'sol_p3_mark',
    name: '낙인 선고 (광역·보존낙인2)',
    count: 3,
    isChant: false,
    aoe: true,
    damage: 10,
    sanDamage: 10,
    erosion: 8,
    injectSolomonStigma: 2,
  },
  inquisition: {
    id: 'sol_p3_inquisition',
    name: '질서의 심문 (광역·낙인응징·절대방어)',
    count: 3,
    isChant: false,
    isInquisition: true,
    aoe: true,
    damage: 8,
    sanDamage: 8,
    erosion: 6,
    selfStatus: { id: 'nullify', stacks: 1 },
  },
  judgment: {
    id: 'sol_p3_judgment',
    name: '☠️ 심판의 날 (전멸기)',
    count: 5,
    isChant: true,
    isAnnihilation: true,
    aoe: true,
    damage: 38,
    sanDamage: 24,
    erosion: 24,
  },
};

export const SOLOMON_P3_SUB_SKILLS = [
  {
    id: 'demon_shackle',
    name: '72악마의 족쇄 (희망-1·약화1)',
    weight: 55,
    count: 2,
    damage: 6,
    sanDamage: 6,
    erosion: 4,
    drainHope: 1,
    applyStatus: { id: 'weak', stacks: 1 },
  },
  {
    id: 'sovereign_seal',
    name: '황제의 결계 (절대방어1·보존낙인)',
    weight: 45,
    count: 3,
    noRepeat: true,
    damage: 0,
    sanDamage: 6,
    erosion: 4,
    selfStatus: { id: 'nullify', stacks: 1 },
    injectSolomonStigma: 1,
  },
];

export function getSolomonPhase3BreakGoal(_run, breaksCount = 0) {
  return 40 + (breaksCount || 0) * 15;
}

function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function addTempTurnPower(hero, amount) {
  if (!hero || !hero.alive || amount <= 0) return;
  addStatus(hero, 'power', amount);
  hero.tempTurnPower = (hero.tempTurnPower || 0) + amount;
}

function clearTempTurnPowers(heroes) {
  heroes.forEach((h) => {
    if (h.tempTurnPower > 0) {
      addStatus(h, 'power', -h.tempTurnPower);
      h.tempTurnPower = 0;
    }
  });
}

function getRelicApi() {
  return {
    addLog,
    addStatus,
    addHeroShield,
    addTempTurnPower,
    addHeroFidesProgress,
    healHeroHp,
    healHeroSan,
    drawCards,
    damageEnemy,
    delayEnemy,
    evaluateMentalState,
    injectTempStigma,
  };
}

function isEnemyStunImmune(enemy) {
  return Boolean(enemy && Array.isArray(enemy.passives) && enemy.passives.some((p) => p.type === 'stunImmune'));
}

function triggerEllaImpairPassive(state) {
  const ella = state.heroes.find((h) => h.id === 'ella' && h.alive);
  
  if (!ella)
    return;

  const alive = state.heroes.filter((h) => h.alive);
  if (alive.length === 0) return;

  const lucky = alive[Math.floor(Math.random() * alive.length)];
  addHeroShield(state, lucky, 4);
  
  let hopeMsg = '';
  if (!state.ellaHopeUsedThisTurn) {
    state.ellaHopeUsedThisTurn = true;
    state.hope = Math.min(state.maxHope, state.hope + 1);
    hopeMsg = ' & 희망 +1';
  }

  addLog(state, `⚙️ [엘라 태엽 공명] ${lucky.name} 보호막 +4${hopeMsg}!`);
}

function applyEnemyStun(state, enemy, amount) {
  console.log("applyEnemyStun");
  if (!enemy || enemy.hp <= 0 || enemy.immune || amount <= 0) return { added: 0, immune: false };
  if (isEnemyStunImmune(enemy)) return { added: 0, immune: true };
  const cur = getStatus(enemy, 'stun');
  const added = Math.min(amount, Math.max(0, MAX_ENEMY_STUN - cur));
  if (added > 0) {
    addStatus(enemy, 'stun', added);
    triggerEllaImpairPassive(state);
    if (!state.phaseTransitioned) {
      triggerRelicHook(state, 'onEnemyImpaired', getRelicApi(), { enemy, reason: 'stun' });
    }
  }
  return { added, immune: false };
}

function addEnemyMark(state, enemy, rawAmount, options = {}) {
  if (!enemy || enemy.hp <= 0 || enemy.immune || rawAmount <= 0) return 0;
  const mult = state.markDoubleThisTurn ? 2 : 1;
  let gain = Math.round(rawAmount * mult);

  if (options.isKainPassive) {
    const remainCap = Math.max(0, KAIN_PASSIVE_MARK_CAP - (enemy.kainPassiveMarkThisTurn || 0));
    gain = Math.min(gain, remainCap);
    if (gain <= 0) return 0;
    enemy.kainPassiveMarkThisTurn = (enemy.kainPassiveMarkThisTurn || 0) + gain;
  }

  const before = enemy.markedBonus || 0;
  enemy.markedBonus = Math.min(MAX_ENEMY_MARK, before + gain);
  const actual = enemy.markedBonus - before;
  if (actual > 0) {
    pushFx(state, 'enemy', enemy.uid, `🎯표식+${actual}`, 'awaken');
  }
  return actual;
}

function triggerKainMultiMark(state, enemy) {
  if (!enemy || enemy.hp <= 0 || enemy.immune) return 0;
  const added = addEnemyMark(state, enemy, 3, { isKainPassive: true });
  if (added > 0) {
    addLog(state, `🎯 [잿빛 표적] 카인 3연타 적중! ${enemy.name} 표식 +${added} (현재 +${enemy.markedBonus})`);
  }
  return added;
}

// 축적(예열) 카드의 실시간 강화 수치 계산
export function getCardEffectiveStats(card) {
  const held = (card && card.heldTurns) || 0;
  return {
    held,
    damage: (card.damage || 0) + held * (card.chargeDmg || 0),
    shield: (card.shield || 0) + held * (card.chargeShield || 0),
    breakShield: (card.breakShield || 0) + held * (card.chargeBreak || 0),
    executeCrit: Boolean(card.executeCrit || (card.chargeCritAt && held >= card.chargeCritAt)),
  };
}

// 적 예고 피해량·실제 피해량 공용 계산 (연타 2타~ 힘 50% · 약화 · 취약 · 서쪽 기믹 반영)
export function calcExpectedEnemyDamage(state, enemy, targetHero = null, intentOverride = null, hitIndex = 0) {
  const intent = intentOverride || (enemy && enemy.intent);
  if (!intent || !(intent.damage > 0)) return 0;
  const hits = intent.hits || 1;
  const rawPower = getStatus(enemy, 'power');
  const powerBonus = (hits >= 2 && hitIndex > 0) ? Math.floor(rawPower * 0.5) : rawPower;
  const rawDmg = intent.damage + powerBonus;
  let dmg = Math.round(rawDmg * ((state && state.bossDmgMult) || 1));
  if (dmg > 0 && getStatus(enemy, 'weak') > 0) dmg = Math.max(1, Math.round(dmg * 0.75));
  if (dmg > 0 && targetHero && getStatus(targetHero, 'vulnerable') > 0) dmg = Math.round(dmg * 1.35);
  return dmg;
}

function pickWeightedIntent(enemy) {
  if (!enemy || !Array.isArray(enemy.skills) || enemy.skills.length === 0) return;

  let candidates = enemy.skills.filter((s) => !(s.noRepeat && enemy.skills.length > 1 && s.id === enemy.lastSkillId));
  if (candidates.length === 0) candidates = enemy.skills;

  const totalWeight = candidates.reduce((sum, s) => sum + (s.weight > 0 ? s.weight : 1), 0);
  let roll = Math.random() * totalWeight;
  let picked = candidates[candidates.length - 1];

  for (const s of candidates) {
    roll -= (s.weight > 0 ? s.weight : 1);
    if (roll <= 0) {
      picked = s;
      break;
    }
  }

  enemy.intent = { ...picked };
  enemy.lastSkillId = picked.id || picked.name;
  enemy.isChant = typeof picked.isChant === 'boolean' ? picked.isChant : Boolean(enemy.baseIsChant);
  enemy.maxCount = picked.count || enemy.baseMaxCount || 3;
  enemy.count = enemy.maxCount;
}

function pickWeightedSubIntent(enemy) {
  if (!enemy || !Array.isArray(enemy.subSkills) || enemy.subSkills.length === 0) {
    enemy.subIntent = null;
    enemy.subActedThisTurn = true;
    enemy.subCount = 0;
    return;
  }

  let candidates = enemy.subSkills.filter((s) => !(s.noRepeat && enemy.subSkills.length > 1 && s.id === enemy.subLastSkillId));
  if (candidates.length === 0) candidates = enemy.subSkills;

  const totalWeight = candidates.reduce((sum, s) => sum + (s.weight > 0 ? s.weight : 1), 0);
  let roll = Math.random() * totalWeight;
  let picked = candidates[candidates.length - 1];

  for (const s of candidates) {
    roll -= (s.weight > 0 ? s.weight : 1);
    if (roll <= 0) {
      picked = s;
      break;
    }
  }

  enemy.subIntent = { ...picked };
  enemy.subLastSkillId = picked.id || picked.name;
  enemy.subMaxCount = picked.count || 2;
  enemy.subCount = enemy.subMaxCount;
  enemy.subActedThisTurn = false;
}

export function startCombat(run, tier = 'normal', ring = 6, options = {}) {
  const { formationId = null, bonusRelicId = null, startPenalty = null } = options || {};
  let formationName = '';
  let pool;
  if (tier === 'echo' && run.activeEchoNpc) {
    pool = createEchoEncounter(run.activeEchoNpc.heroId);
  } else {
    const formation = pickEnemyFormation(tier, ring, run.lastFormationId, formationId);
    pool = formation.enemies;
    if (tier === 'normal' || tier === 'elite') {
      run.lastFormationId = formation.id;
      formationName = formation.name;
    }
  }

  const isBossOrGate = ['palace', 'gate_north', 'gate_south', 'echo'].includes(tier);
  const westActive = Boolean(run.gimmicks && run.gimmicks.west && isBossOrGate);

  const hpMult = isBossOrGate ? 1 : ring <= 2 ? 1.45 : ring <= 4 ? 1.2 : 1.0;
  const dmgAdd = isBossOrGate ? 0 : ring <= 2 ? 4 : ring <= 4 ? 2 : 0;
  const eroAdd = isBossOrGate ? 0 : ring <= 2 ? 3 : ring <= 4 ? 1 : 0;

  const enemies = pool.map((e, idx) => {
    const scaledHp = Math.round(e.maxHp * hpMult);
    const baseShield = westActive ? Math.floor((e.shield || 0) * 0.5) : (e.shield || 0);
    const baseTurnShield = westActive ? Math.floor((e.turnShield || 0) * 0.5) : (e.turnShield || 0);
    const scaledSkills = Array.isArray(e.skills)
      ? e.skills.map((s) => {
          const hits = s.hits || 1;
          const perHitAdd = dmgAdd > 0 ? (hits > 1 ? Math.max(1, Math.floor(dmgAdd / hits)) : dmgAdd) : 0;
          return {
            ...s,
            damage: (s.damage || 0) > 0 ? s.damage + perHitAdd : 0,
            erosion: (s.erosion || 0) > 0 ? s.erosion + eroAdd : 0,
          };
        })
      : null;

    const enemy = {
      ...e,
      maxHp: scaledHp,
      hp: scaledHp,
      hpLostThisTurn: 0,
      kainPassiveMarkThisTurn: 0,
      annihBreaks: 0,
      shield: baseShield,
      turnShield: baseTurnShield,
      baseMaxCount: e.maxCount || 3,
      baseIsChant: Boolean(e.isChant),
      passives: Array.isArray(e.passives) ? e.passives.map((p) => ({ ...p, usedThisTurn: false })) : [],
      skills: scaledSkills,
      subSkills: Array.isArray(e.subSkills) ? e.subSkills.map((s) => ({ ...s })) : null,
      statuses: {},
      intent: e.intent
        ? {
            ...e.intent,
            damage: (e.intent.damage || 0) > 0 ? e.intent.damage + dmgAdd : 0,
            erosion: (e.intent.erosion || 0) > 0 ? e.intent.erosion + eroAdd : 0,
          }
        : null,
      subIntent: null,
      subCount: 0,
      subMaxCount: 0,
      subActedThisTurn: true,
      subLastSkillId: null,
      subTargetHeroId: null,
      lastSkillId: null,
      uid: e.id === 'solomon' ? 'solomon' : `${e.id}_${idx}`,
      actedThisTurn: false,
      targetHeroId: null,
      tauntedBy: null,
      markedBonus: 0,
      lastHitBy: null,
    };

    if (e.initialStatuses && typeof e.initialStatuses === 'object') {
      Object.entries(e.initialStatuses).forEach(([stId, stacks]) => {
        if (stacks > 0) addStatus(enemy, stId, stacks);
      });
    }

    pickWeightedIntent(enemy);
    pickWeightedSubIntent(enemy);
    return enemy;
  });

  const fullDeck = [];
  run.heroes.forEach((hero) => {
    hero.shield = 0;
    hero.statuses = {};
    hero.tempTurnPower = 0;
    hero.fidesCd = 0;
    hero.emberBuff = false;
    hero.fidesErosionHalf = false;
    hero.lanternErosionHalf = false;
    hero.erosionImmune = false;
    hero.counterDmg = 0;
    hero.panicBoost = 0;
    hero.garenSpirit = 0;
    hero.retributionCount = 0;
    if (hero.alive) hero.deck.forEach((card) => fullDeck.push({ ...card, heldTurns: 0 }));
  });

  const firstAlive = run.heroes.find((h) => h.alive);
  const relicManaBonus = getRelicMaxManaBonus(run.relics || []);
  const maxMana = 4 + (run.bonusMaxMana || 0) + relicManaBonus + (run.arachne.includes('diag_nw_3') ? 1 : 0);
  const state = {
    run,
    fxQueue: [],
    phaseTransitioned: false,
    bossDmgMult: westActive ? 0.8 : 1.0,
    arachne: run.arachne,
    erosionMult: run.difficulty.erosionMult || 1,
    diffId: run.difficulty.id,
    tier,
    formationName,
    bonusRelicId: bonusRelicId || null,
    turn: 1,
    mana: maxMana,
    maxMana,
    hope: 0,
    maxHope: run.arachne.includes('diag_se_3') ? 12 : 10,
    blindTurns: 0,
    swiftUsedThisTurn: 0,
    swiftPunishBlocked: false,
    markDoubleThisTurn: false,
    riaSwiftCountThisTurn: 0,
    ellaHopeUsedThisTurn: false,
    joelPassiveCountThisTurn: 0,
    gloriaSealed: false,
    gloriaResealTurns: 0,
    decreeActive: false,
    allSwiftThisTurn: false,
    turnCritBonus: 0,
    nextAttackBonus: 0,
    lailaCritDelayUsed: false,
    tempCardSeq: 1,
    heroes: run.heroes,
    enemies,
    gloriaCards: getEquippedGloriaCards(run.equippedGloria || DEFAULT_GLORIA_IDS),
    gloriaUsedTurn: {},
    gloriaUsedCombat: {},
    drawPile: shuffle(fullDeck),
    hand: [],
    discardPile: [],
    exhaustPile: [],
    selectedEnemyUid: enemies[0].uid,
    selectedHeroId: firstAlive ? firstAlive.id : null,
    logs: [
      tier === 'palace'
        ? '👑 [1페이즈] 심판자 솔로몬 등장! 매 턴 주 행동과 권능 2가지를 동시 구사합니다.'
        : tier === 'echo' && run.activeEchoNpc
        ? `🟣 [방황하는 잔향] 침식된 동료 ${run.activeEchoNpc.name}이(가) 결사대를 가로막습니다!`
        : formationName
        ? (tier === 'elite' ? `⚠️ [정예 · ${formationName}] 강적이 결사대의 앞을 가로막습니다!` : `⚔️ [${formationName}] 전투 시작!`)
        : '⚔️ 전투 시작!',
    ],
    status: 'playing',
  };

  assignEnemyTargets(state);
  drawCards(state, 5);
  if (state.arachne.includes('diag_se_3')) drawCards(state, 1);
  if (state.arachne.includes('diag_nw_1')) state.turnCritBonus += 15;   
  if (state.arachne.includes('diag_ne_2')) {
    state.heroes.forEach((h) => { if (h.alive) h.shield += 5; });
    state.hope = Math.min(state.maxHope, state.hope + 1);
  }
  if (state.arachne.includes('diag_ne_3')) {
    state.mana += 1;
    state.heroes.forEach((h) => { if (h.alive && h.fidesAwakened) addStatus(h, 'power', 1); });
  }
  if (state.arachne.includes('diag_sw_2')) {
    state.enemies.forEach((e) => { if (e.hp > 0 && !e.immune) addStatus(e, 'vulnerable', 1); });
  }
  triggerRelicHook(state, 'onCombatStart', getRelicApi());

  if (startPenalty) {
    if (startPenalty.blindTurns > 0) {
      state.blindTurns = Math.min(4, (state.blindTurns || 0) + startPenalty.blindTurns);
      addLog(state, `🕶️ [기습 페널티] 필드 효과 [맹목 ${startPenalty.blindTurns}턴] 상태로 교전 돌입!`);
    }
    if (startPenalty.partyStatus && STATUS_META[startPenalty.partyStatus.id]) {
      const st = startPenalty.partyStatus;
      state.heroes.forEach((h) => { if (h.alive) addStatus(h, st.id, st.stacks); });
      addLog(state, `⚠️ [기습 페널티] 아군 전원 [${STATUS_META[st.id].name} ${st.stacks}] 상태로 교전 돌입!`);
    }
  }

  const startSub = tier === 'palace'
    ? '👑 황궁 최종 결전 · 1페이즈'
    : tier === 'gate_north' || tier === 'gate_south'
    ? '🚪 황궁 성문 수문장'
    : tier === 'echo'
    ? '🟣 방황하는 잔향'
    : formationName
    ? (tier === 'elite' ? `⚠️ 정예 · ${formationName}` : `⚔️ ${formationName}`)
    : '전투 개시';
  pushBanner(state, 'TURN 1', startSub, 'turn');

  run.combat = state;
  run.scene = 'combat';
}

export function addLog(state, message) {
  state.logs.unshift(message);
  if (state.logs.length > 5) state.logs.pop();
}

function pushFx(state, targetType, id, text, kind = 'dmg', shake = false) {
  if (!state.fxQueue) state.fxQueue = [];
  state.fxQueue.push({ type: 'float', targetType, id, text, kind, shake });
}

function pushPose(state, targetType, id, pose = 'attack') {
  if (!state.fxQueue || !id) return;
  state.fxQueue.push({ type: 'pose', targetType, id, pose });
}

function pushBanner(state, title, subtitle = '', kind = 'turn') {
  if (!state.fxQueue) state.fxQueue = [];
  state.fxQueue.push({ type: 'banner', title, subtitle, kind });
}

function pushDeath(state, targetType, id, reason = 'dead') {
  if (!state.fxQueue || !id) return;
  state.fxQueue.push({ type: 'death', targetType, id, reason });
}

function pushGloriaChainFx(state, action = 'seal') {
  if (!state.fxQueue) state.fxQueue = [];
  state.fxQueue.push({ type: 'gloriaChain', action });
}

export function isCardStunned(state, card) {
  if (card.isStigma || card.isAdvice) return false;
  const owner = state.heroes.find((h) => h.id === card.ownerHeroId);
  return Boolean(owner && owner.alive && getStatus(owner, 'stun') > 0);
}

export function isCardPanicked(state, card) {
  if (card.isStigma || card.isAdvice) return false;
  const owner = state.heroes.find((h) => h.id === card.ownerHeroId);
  return Boolean(owner && owner.alive && owner.isPanicked);
}

// 맹목 필드 효과: 스티그마 · 패닉 · 기절 카드는 가리지 않음
export function isCardBlinded(state, card) {
  if (!state || !(state.blindTurns > 0)) return false;
  if (card.isStigma) return false;
  if (isCardStunned(state, card) || isCardPanicked(state, card)) return false;
  return true;
}

function awakenHeroFides(state, hero, reasonText) {
  if (!hero || !hero.alive || hero.fidesAwakened) return;
  hero.fidesAwakened = true;
  hero.fidesProgress = hero.fidesGoal || (state.diffId === 'jeolpil' ? 24 : 50);
  hero.isPanicked = false;
  hero.panicFails = 0;
  if (state.arachne.includes('will_3')) hero.erosion = 0;
  addLog(state, `🌟 [피데스 각성!] ${hero.name} — ${reasonText}`);
  pushFx(state, 'hero', hero.id, '🌟 피데스 각성!', 'awaken', true);
}


function addHeroFidesProgress(state, hero, amount, reasonText) {
  if (!hero || !hero.alive || hero.fidesAwakened || amount <= 0) return;
  const goal = hero.fidesGoal || (state.diffId === 'jeolpil' ? 24 : 50);
  hero.fidesGoal = goal;
  hero.fidesProgress = Math.min(goal, (hero.fidesProgress || 0) + amount);
  if (hero.fidesProgress >= goal) {
    awakenHeroFides(state, hero, `${reasonText} (${goal}/${goal} 달성!)`);
  } else {
    
    addLog(state, `✨ [${hero.name} 각성 +${amount}] ${reasonText} (${hero.fidesProgress}/${goal})`);
    if (amount >= 5) pushFx(state, 'hero', hero.id, `✨각성+${amount}`, 'awaken');
  }
}

function advanceAdviceProgress(state, heroId, triggerType) {
  const hero = state.heroes.find((h) => h.id === heroId && h.alive);
  if (!hero) return;

  if (!hero.fidesAwakened && triggerType !== 'useAdvice' && hero.fidesTrigger === triggerType) {
    addHeroFidesProgress(state, hero, 2, hero.fidesCond || '각성 시련');
  }

  const perm = hero.deck.find((c) => c.isAdvice && !c.adviceUnlocked);
  if (!perm) return;
  if (triggerType !== 'useAdvice' && perm.triggerType !== triggerType) return;

  perm.adviceProgress += 1;
  const unlockedNow = perm.adviceProgress >= perm.adviceGoal;
  if (unlockedNow) unlockAdviceCardData(perm);

  [state.hand, state.drawPile, state.discardPile, state.exhaustPile || []].forEach((pile) => {
    pile.forEach((c) => {
      if (c.uid === perm.uid) {
        c.adviceProgress = perm.adviceProgress;
        if (unlockedNow) unlockAdviceCardData(c);
      }
    });
  });

  if (unlockedNow) {
    state.hope = Math.min(state.maxHope, state.hope + 3);
    addHeroFidesProgress(state, hero, 8, '고유 조언 해금');
    if (state.run.newlyUnlockedAdvices && !state.run.newlyUnlockedAdvices.includes(hero.id)) {
      state.run.newlyUnlockedAdvices.push(hero.id);
    }
    addLog(state, `🌟 [${hero.name} 조언 해금!] ${perm.name} (0코/신속) & 희망 +3!`);
  } else {
    addLog(state, `📜 [${hero.name} 조언 진행] ${perm.adviceProgress}/${perm.adviceGoal} (${perm.condText})`);
  }
}

function advanceDeepTraumaProgress(state, card, owner) {
  if (!card || !card.isDeepTrauma || card.traumaUnlocked || !owner) return;
  card.traumaProgress = (card.traumaProgress || 0) + 1;
  const perm = owner.deck.find((c) => c.uid === card.uid);
  const goal = card.traumaGoal || 2;

  if (card.traumaProgress >= goal) {
    unlockDeepTraumaCardData(card);
    if (perm) unlockDeepTraumaCardData(perm);
    [state.hand, state.drawPile, state.discardPile, state.exhaustPile || []].forEach((pile) => {
      pile.forEach((c) => {
        if (c.uid === card.uid) unlockDeepTraumaCardData(c);
      });
    });
    owner.baseMaxSan += 30;
    healHeroSan(state, owner, 30, 'trauma');
    addLog(state, `🌟 ${owner.name} [${card.name}] 딥 트라우마 극복! 최대 정신력 +30!`);
  } else {
    if (perm) perm.traumaProgress = card.traumaProgress;
    addLog(state, `🌑 [${card.name}] 딥 트라우마 극복 진행 (${card.traumaProgress}/${goal})`);
  }
}

function getEffectiveMaxSan(hero) {
  return Math.max(0, hero.baseMaxSan - hero.erosion);
}

function healHeroSan(state, hero, amount, sourceTag = 'normal') {
  if (!hero.alive || amount <= 0) return 0;
  const before = hero.san;
  hero.san = Math.min(getEffectiveMaxSan(hero), hero.san + amount);
  const gained = hero.san - before;
  if (hero.san > 0 && hero.isPanicked) {
    hero.isPanicked = false;
    hero.panicFails = 0;
  }
  if (gained > 0 && sourceTag !== 'will_2A' && state.arachne.includes('will_2A')) {
    state.heroes.forEach((other) => {
      if (other.alive && other.id !== hero.id) healHeroSan(state, other, 1, 'will_2A');
    });
  }
  if (gained >= 5 && sourceTag !== 'victory') pushFx(state, 'hero', hero.id, `💙+${gained}`, 'san');
  return gained;
}

function healHeroHp(state, hero, amount, healerId = null) {
  if (!hero.alive || amount <= 0) return 0;
  const wasNearDeath = hero.isNearDeath;
  const healMult = getRelicHealMult((state.run && state.run.relics) || []);
  let finalHeal = Math.round(amount * healMult);

  if (wasNearDeath && healerId === 'seraphina') {
    finalHeal = Math.round(finalHeal * 1.5);
    healHeroSan(state, hero, 15, 'seraphina_passive');
    addLog(state, `💖 [꺼지지 않는 온기] 빈사 아군 ${hero.name} 치유량 +50% & 정신 +15!`);
  }

  const before = hero.hp;
  const overflow = Math.max(0, before + finalHeal - hero.maxHp);
  hero.hp = Math.min(hero.maxHp, before + finalHeal);
  if (hero.hp > 0) hero.isNearDeath = false;
  const gained = hero.hp - before;
  if (gained > 0) pushFx(state, 'hero', hero.id, `+${gained}`, 'heal');

  if (overflow > 0 && healerId === 'seraphina') {
    const bonusShield = Math.floor(overflow * 0.5);
    if (bonusShield > 0) {
      addHeroShield(state, hero, bonusShield);
      addLog(state, `🕊️ [초과 치유 방벽] ${hero.name} 초과 치유 전환 보호막 +${bonusShield}!`);
    }
  }
  return gained;
}

function addHeroShield(state, hero, amount) {
  if (!hero || !hero.alive || amount <= 0) return 0;
  hero.shield += amount;
  pushFx(state, 'hero', hero.id, `🛡️+${amount}`, 'shield');
  return amount;
}

// 반사(가시) · 상태이상 도트(출혈/화상) 공용 아군 피해 처리
function applyNonAttackHeroDamage(state, hero, rawDmg, options = {}) {
  const { ignoreShield = false, sourceName = '피해', isDot = false } = options;
  if (!hero || !hero.alive || rawDmg <= 0) return;

  let dmg = rawDmg;
  if (!ignoreShield && hero.shield > 0) {
    const blocked = Math.min(hero.shield, dmg);
    hero.shield -= blocked;
    dmg -= blocked;
  }
  if (dmg === 0) {
    pushFx(state, 'hero', hero.id, isDot ? '🛡️방어' : '🛡️반사방어', 'shield');
    return;
  }

  const wouldHitZero = hero.isNearDeath || hero.hp - dmg <= 0;
  if (wouldHitZero && state.arachne.includes('fight_3') && state.run.fightT3Cd === 0) {
    state.run.fightT3Cd = 5;
    hero.isNearDeath = false;
    hero.hp = Math.max(hero.hp, Math.round(hero.maxHp * 0.5));
    addLog(state, `🔥 [투지 T3] ${hero.name} [${sourceName}] 치명타 무효 & 체력 50% 회복!`);
    pushFx(state, 'hero', hero.id, '🔥불굴', 'awaken', true);
    return;
  }

  if (hero.isNearDeath) {
    const chance = Math.max(0, Math.min(100, hero.san));
    if (Math.random() * 100 < chance) {
      hero.san = Math.max(0, hero.san - 30);
      addLog(state, `⚡ ${hero.name} [${sourceName}] 빈사 생존! (${chance}%) 정신 -30`);
      pushFx(state, 'hero', hero.id, '⚡빈사생존', 'awaken', true);
      addHeroFidesProgress(state, hero, 7, '빈사 극한 생존');
      evaluateMentalState(state, hero);
    } else {
      pushFx(state, 'hero', hero.id, isDot ? `🩸-${dmg}` : `-${dmg}`, 'dmg', true);
      pushPose(state, 'hero', hero.id, 'hit');
      eliminateHero(state, hero, 'dead');
    }
    return;
  }

  hero.hp = Math.max(0, hero.hp - dmg);
  if (hero.hp === 0) {
    hero.isNearDeath = true;
    addLog(state, `⚠️ ${hero.name} [${sourceName}] 피해로 [빈사] 돌입!`);
  } else {
    addLog(state, isDot ? `🩸 ${hero.name} [${sourceName}] HP -${dmg}!` : `🌵 [${sourceName}] ${hero.name}에게 반사 피해 ${dmg}!`);
  }
  pushFx(state, 'hero', hero.id, isDot ? `🩸-${dmg}` : `-${dmg}`, 'dmg', true);
  pushPose(state, 'hero', hero.id, 'hit');
}

function injectTempStigma(state, count = 1, targetHero = null) {
  const alive = state.heroes.filter((h) => h.alive);
  if (alive.length === 0) return;
  let added = 0;
  for (let i = 0; i < count; i++) {
    if (state.hand.length >= 10) break;
    const owner = targetHero || alive[Math.floor(Math.random() * alive.length)];
    state.hand.push({
      uid: `temp_stigma_${state.tempCardSeq++}`,
      id: 'stigma_solomon',
      name: '🩸 심판의 스티그마',
      cost: 1,
      type: 'stigma',
      isStigma: true,
      tempStigma: true,
      purifyLeft: 1,
      curseHp: 6,
      curseSan: 10,
      ownerHeroId: owner.id,
      ownerName: owner.name,
      desc: '1회 사용해 소멸. 패에 남으면 턴 종료 시 소유자 HP-6·정신-10',
    });
    added += 1;
  }
  if (added > 0) addLog(state, `🩸 패에 [심판의 스티그마] ${added}장 강제 주입!`);
}

// 솔로몬 3페이즈 전용 [보존] 스티그마 — 정화할 때까지 손패에 잔류하며 [질서의 심문] 강화
function injectSolomonStigma(state, count = 1, targetHero = null) {
  const alive = state.heroes.filter((h) => h.alive);
  if (alive.length === 0) return;
  let added = 0;
  for (let i = 0; i < count; i++) {
    if (state.hand.length >= 10) break;
    const owner = targetHero || alive[Math.floor(Math.random() * alive.length)];
    state.hand.push({
      uid: `sol_stigma_${state.tempCardSeq++}`,
      id: 'stigma_solomon_retain',
      name: '👑 심판의 낙인',
      cost: 1,
      type: 'stigma',
      isStigma: true,
      isSolomonStigma: true,
      tempStigma: true,
      retain: true,
      purifyLeft: 1,
      curseHp: 6,
      curseSan: 10,
      ownerHeroId: owner.id,
      ownerName: owner.name,
      desc: '[보존] 1회 사용해 정화 소멸. 패에 잔류하며 턴 종료 시 HP-6·정신-10 (질서의 심문 강화)',
    });
    added += 1;
  }
  if (added > 0) addLog(state, `👑 패에 [보존] [심판의 낙인] ${added}장 각인!`);
}

function getHighestShieldHero(state, fallbackId = null) {
  const alive = state.heroes.filter((h) => h.alive);
  if (alive.length === 0) return null;
  return [...alive].sort(
    (a, b) => (b.shield - a.shield) || (Number(b.id === fallbackId) - Number(a.id === fallbackId)) || (b.hp - a.hp)
  )[0];
}

function assignEnemyTargets(state) {
  const alive = state.heroes.filter((h) => h.alive);
  if (alive.length === 0) return;
  state.enemies.forEach((enemy) => {
    enemy.tauntedBy = null;
    if (enemy.hp <= 0 || enemy.immune) return;
    if (enemy.intent && enemy.intent.targetHighestShield) {
      const top = getHighestShieldHero(state);
      enemy.targetHeroId = top ? top.id : alive[0].id;
    } else if (enemy.id === 'solomon' && enemy.phase === 1) {
      const weakest = [...alive].sort((a, b) => a.san - b.san || b.erosion - a.erosion)[0];
      enemy.targetHeroId = weakest.id;
    } else {
      enemy.targetHeroId = alive[Math.floor(Math.random() * alive.length)].id;
    }
    if (enemy.subIntent) {
      enemy.subTargetHeroId = alive[Math.floor(Math.random() * alive.length)].id;
    }
  });
}

function ensureValidSelections(state) {
  if (!state.heroes.find((h) => h.id === state.selectedHeroId && h.alive)) {
    const next = state.heroes.find((h) => h.alive);
    state.selectedHeroId = next ? next.id : null;
  }
  const curE = state.enemies.find((e) => e.uid === state.selectedEnemyUid && e.hp > 0 && !e.immune);
  if (!curE) {
    const nextE = state.enemies.find((e) => e.hp > 0 && !e.immune);
    state.selectedEnemyUid = nextE ? nextE.uid : null;
  }
}

export function drawCards(state, count) {
  for (let i = 0; i < count; i++) {
    if (state.hand.length >= 10) break;
    if (state.drawPile.length === 0) {
      if (state.discardPile.length === 0) break;
      state.drawPile = shuffle(state.discardPile);
      state.discardPile = [];
    }
    const nextCard = state.drawPile.pop();
    if (nextCard) {
      nextCard.heldTurns = 0;
      state.hand.push(nextCard);
    }
  }
}

// 턴 종료 시 보존(retain) 카드는 손패 유지(솔로몬 전용 낙인 포함), 일반 카드는 버림 더미로
function cycleHandWithRetain(state) {
  const chargeStep = hasRelic((state.run && state.run.relics) || [], 'blood_quill') ? 2 : 1;
  const kept = [];
  let benignRetainCount = 0;
  state.hand.forEach((c) => {
    const owner = state.heroes.find((h) => h.id === c.ownerHeroId);
    const keepSolomonStigma = Boolean(c.isSolomonStigma && c.retain && owner && owner.alive);
    const keepNormalRetain = Boolean(c.retain && !c.isStigma && owner && owner.alive);
    if (keepSolomonStigma) {
      kept.push(c);
    } else if (keepNormalRetain) {
      if (c.chargeMax > 0) {
        c.heldTurns = Math.min(c.chargeMax, (c.heldTurns || 0) + chargeStep);
      }
      kept.push(c);
      benignRetainCount += 1;
    } else {
      c.heldTurns = 0;
      state.discardPile.push(c);
    }
  });
  state.hand = kept;
  return benignRetainCount;
}

function setupSolomonPhase3Intent(state, solomon, cycle) {
  solomon.p3Cycle = cycle;
  solomon.actedThisTurn = false;
  solomon.isAnnihilation = false;

  const step = cycle % 3;
  if (step === 0) {
    const spec = SOLOMON_P3_INTENTS.mark;
    solomon.isChant = spec.isChant;
    solomon.maxCount = spec.count;
    solomon.count = spec.count;
    solomon.intent = { ...spec };
  } else if (step === 1) {
    const spec = SOLOMON_P3_INTENTS.inquisition;
    solomon.isChant = spec.isChant;
    solomon.maxCount = spec.count;
    solomon.count = spec.count;
    solomon.intent = { ...spec };
  } else {
    const spec = SOLOMON_P3_INTENTS.judgment;
    const eastCleared = Boolean(state.run && state.run.gimmicks && state.run.gimmicks.east);
    const barrierShield = (eastCleared ? 20 : 35) + (state.diffId === 'jeolpil' ? 10 : 0);
    const barrierNullify = eastCleared ? 1 : 2;

    solomon.isChant = spec.isChant;
    solomon.isAnnihilation = true;
    solomon.maxCount = spec.count;
    solomon.count = spec.count;
    solomon.shield += barrierShield;
    addStatus(solomon, 'nullify', barrierNullify);
    solomon.breakShieldStart = solomon.shield;
    solomon.breakHpGoal = getSolomonPhase3BreakGoal(state.run, solomon.annihBreaks || 0);
    solomon.breakHpTaken = 0;
    solomon.intent = { ...spec };
    pushFx(state, 'enemy', solomon.uid, `🛡️결계+${barrierShield}`, 'awaken', true);
    addLog(
      state,
      `🚨 솔로몬 [영창 ${spec.count}] 전멸기! 결계(보호막 +${barrierShield} · 절대방어 +${barrierNullify}) 완전 파괴 + 체력 피해 ${solomon.breakHpGoal}로 파훼!`
    );
  }
}

function breakAnnihilation(state, solomon, reasonText) {
  solomon.annihBreaks = (solomon.annihBreaks || 0) + 1;
  solomon.isAnnihilation = false;
  solomon.isChant = false;
  solomon.actedThisTurn = true;
  solomon.count = 0;
  solomon.shield = 0;
  solomon.hp = Math.max(1, solomon.hp - 12);
  pushFx(state, 'enemy', solomon.uid, '💥파훼 -12', 'crit', true);
  addLog(state, `💥 [전멸기 파훼!] ${reasonText} 솔로몬 경직 & 추가피해 12!`);

  if (state.gloriaSealed) {
    state.gloriaSealed = false;
    state.gloriaResealTurns = 3;
    pushGloriaChainFx(state, 'break');
    addLog(state, '✨ [봉인 해제!] 빛이 터져 나오며 검은 사슬이 끊어졌습니다! (3턴간 글로리아 사용 가능)');
  } else if (state.gloriaResealTurns > 0) {
    state.gloriaResealTurns = 3;
    addLog(state, '✨ [봉인 해제 연장] 글로리아 재봉인까지 3턴으로 갱신되었습니다!');
  }
}

function triggerSolomonPhase1Punish(state, victimName) {
  const solomon = state.enemies.find((e) => e.id === 'solomon' && e.phase === 1 && e.hp > 0);
  if (!solomon) return;
  addLog(state, `⚡ [질서의 단죄!] ${victimName} 붕괴에 반응해 솔로몬이 전원 처형 공격!`);
  state.heroes.forEach((h) => {
    if (state.status === 'playing' && h.alive) {
      applyEnemyHitToHero(state, solomon, h, { name: '질서의 단죄', aoe: true, damage: 14, sanDamage: 8, erosion: 8 }, true);
    }
  });
}

function resetEnemyTurnPassives(enemies) {
  enemies.forEach((e) => {
    e.hpLostThisTurn = 0;
    e.kainPassiveMarkThisTurn = 0;
    (e.passives || []).forEach((p) => { p.usedThisTurn = false; });
  });
}

function triggerSwiftPunish(state) {
  if (state.swiftPunishBlocked) return;
  state.swiftUsedThisTurn = (state.swiftUsedThisTurn || 0) + 1;
  [...state.enemies].forEach((e) => {
    if (state.status !== 'playing' || e.hp <= 0 || e.immune) return;
    (e.passives || []).forEach((p) => {
      if (state.status !== 'playing' || p.type !== 'swiftPunish') return;
      const th = p.threshold || 2;
      if (state.swiftUsedThisTurn % th !== 0) return;

      const notes = [];
      if (p.shield > 0) {
        e.shield += p.shield;
        pushFx(state, 'enemy', e.uid, `🛡️+${p.shield}`, 'shield');
        notes.push(`보호막 +${p.shield}`);
      }
      if (p.power > 0) {
        addStatus(e, 'power', p.power);
        notes.push(`힘 +${p.power}`);
      }
      if (p.sanDamage > 0) {
        const sDmg = state.arachne.includes('will_1B') ? Math.max(1, p.sanDamage - 5) : p.sanDamage;
        notes.push(`아군 전원 정신 -${sDmg}`);
        state.heroes.forEach((h) => {
          if (!h.alive || state.status !== 'playing') return;
          h.san = Math.max(0, h.san - sDmg);
          pushFx(state, 'hero', h.id, `🧠-${sDmg}`, 'san-dmg', true);
          evaluateMentalState(state, h);
        });
      }
      if (notes.length > 0) {
        addLog(state, `⚡ [${p.name}] [신속] ${th}회 감지! ${e.name} → ${notes.join(', ')}`);
      }
    });
  });
}

function triggerEnemyDeathPassives(state, deadEnemy) {
  if (!deadEnemy || !Array.isArray(deadEnemy.passives)) return;
  deadEnemy.passives.forEach((p) => {
    if (p.type === 'deathBurst') {
      const aliveHeroes = state.heroes.filter((h) => h.alive);
      if (aliveHeroes.length === 0) return;
      const rawSan = p.sanDamage || 0;
      const finalSan = rawSan > 0
        ? (state.arachne.includes('will_1B') ? Math.max(1, rawSan - 5) : rawSan)
        : 0;

      addLog(state, `💥 [${p.name}] ${deadEnemy.name}의 유언 발동! (보호막 없는 아군은 침식 증폭)`);
      aliveHeroes.forEach((h) => {
        if (!h.alive || state.status !== 'playing') return;
        let eroMult = state.erosionMult || 1;
        if (h.shield <= 0) eroMult *= (p.unshieldedMult || (p.unshieldedDouble ? 2 : 1));
        if (h.fidesErosionHalf) eroMult *= 0.5;
        if (h.lanternErosionHalf) eroMult *= 0.5;
        if (state.arachne.includes('diag_se_2')) eroMult *= 0.85;
        const finalEro = h.erosionImmune ? 0 : Math.floor((p.erosion || 0) * eroMult);

        if (finalSan > 0) h.san = Math.max(0, h.san - finalSan);
        if (finalEro > 0) {
          h.erosion = Math.min(h.baseMaxSan, h.erosion + finalEro);
          const garen = state.heroes.find((x) => x.id === 'garen' && x.alive);
          if (garen && garen.garenSpirit < 2) garen.garenSpirit += 1;
        }
        pushFx(
          state,
          'hero',
          h.id,
          finalEro > 0 ? `🟣침식+${finalEro}` : `🧠-${finalSan}`,
          'san-dmg',
          true
        );
        evaluateMentalState(state, h);
      });
    } else if (p.type === 'deathBuffAlly') {
      const allies = state.enemies.filter((e) => e.uid !== deadEnemy.uid && e.hp > 0 && !e.immune);
      if (allies.length === 0) return;
      const notes = [];
      if (p.shield > 0) notes.push(`보호막 +${p.shield}`);
      if (p.power > 0) notes.push(`힘 +${p.power}`);
      allies.forEach((a) => {
        if (p.shield > 0) {
          a.shield += p.shield;
          pushFx(state, 'enemy', a.uid, `🛡️+${p.shield}`, 'shield');
        }
        if (p.power > 0) {
          addStatus(a, 'power', p.power);
          pushFx(state, 'enemy', a.uid, `💪힘+${p.power}`, 'awaken');
        }
      });
      addLog(state, `✨ [${p.name}] ${deadEnemy.name}의 유산이 남은 적에게 전달! (${notes.join(', ')})`);
    }
  });
}

function advanceTurnForPhaseBreak(state, phaseLog, bannerTitle = '', bannerSub = '') {
  if (state.status !== 'playing') return;

  clearTempTurnPowers(state.heroes);

  state.turn += 1;
  state.mana = state.maxMana;
  state.blindTurns = Math.max(0, (state.blindTurns || 0) - 1);
  state.swiftUsedThisTurn = 0;
  state.swiftPunishBlocked = false;
  state.markDoubleThisTurn = false;
  state.riaSwiftCountThisTurn = 0;
  state.ellaHopeUsedThisTurn = false;
  state.joelPassiveCountThisTurn = 0;
  state.decreeActive = false;
  state.allSwiftThisTurn = false;
  state.turnCritBonus = 0;
  state.nextAttackBonus = 0;
  state.lailaCritDelayUsed = false;
  state.gloriaUsedTurn = {};

  const keptRetainCount = cycleHandWithRetain(state);

  state.heroes.forEach((h) => {
    h.shield = 0;
    if (getStatus(h, 'evade') > 0) addStatus(h, 'evade', -getStatus(h, 'evade'));
    if (h.alive && getStatus(h, 'stun') > 0) {
      addStatus(h, 'stun', -1);
      const left = getStatus(h, 'stun');
      addLog(state, left > 0 ? `💫 [페이즈 전환] ${h.name} 기절 -1 (남은 ${left})` : `✨ [페이즈 전환] ${h.name} 기절 해제!`);
    }
    h.emberBuff = false;
    h.fidesErosionHalf = false;
    h.lanternErosionHalf = false;
    h.erosionImmune = false;
    h.counterDmg = 0;
    h.panicBoost = 0;
    if (h.fidesCd > 0) h.fidesCd -= 1;
  });

  if (keptRetainCount > 0) {
    triggerRelicHook(state, 'onRetainKept', getRelicApi(), { count: keptRetainCount });
  }

  resetEnemyTurnPassives(state.enemies);
  state.enemies.forEach((e) => {
    e.lastHitBy = null;
    if (e.hp <= 0 || e.immune || e.id === 'solomon' || e.isAltar) return;
    if (!e.isChant) {
      e.actedThisTurn = false;
      if (e.skills && e.skills.length > 0) pickWeightedIntent(e);
      else e.count = e.maxCount;
      if (e.turnShield > 0) e.shield = Math.max(e.shield, e.turnShield);
    }
  });
  if (state.arachne.includes('diag_ne_3')) {
    state.heroes.forEach((h) => { if (h.alive && h.fidesAwakened) addStatus(h, 'power', 1); });
  }
  assignEnemyTargets(state);
  drawCards(state, 5);
  addLog(state, phaseLog);
  addLog(state, `--- ${state.turn}턴 시작 (페이즈 전환 · 강제 턴 넘김) ---`);
  if (bannerTitle) pushBanner(state, bannerTitle, `TURN ${state.turn} · ${bannerSub}`, 'phase');
}

function handleSolomonPhaseTransition(state, defeatedEnemy) {
  if (defeatedEnemy.id === 'solomon' && defeatedEnemy.phase === 1) {
    defeatedEnemy.phase = 2;
    defeatedEnemy.hp = 1;
    defeatedEnemy.shield = 0;
    defeatedEnemy.immune = true;
    defeatedEnemy.actedThisTurn = true;
    defeatedEnemy.isChant = false;
    defeatedEnemy.statuses = {};
    defeatedEnemy.markedBonus = 0;
    defeatedEnemy.subSkills = null;
    defeatedEnemy.subIntent = null;
    defeatedEnemy.subActedThisTurn = true;
    defeatedEnemy.subCount = 0;
    defeatedEnemy.name = '👑 심판자 솔로몬 (2페이즈 · 면역)';
    defeatedEnemy.intent = { name: '72악마의 결계 (면역)', damage: 0, sanDamage: 0, erosion: 0 };

    const eastCleared = Boolean(state.run.gimmicks && state.run.gimmicks.east);
    const altars = createSolomonAltars(eastCleared).map((a) => {
      const altar = {
        ...a,
        hpLostThisTurn: 0,
        kainPassiveMarkThisTurn: 0,
        reviveCountdown: 0,
        firstDestroyPenalized: false,
        baseMaxCount: a.maxCount,
        baseIsChant: true,
        passives: (a.passives || []).map((p) => ({ ...p, usedThisTurn: false })),
        skills: (a.skills || []).map((s) => ({ ...s })),
        statuses: {},
        tauntedBy: null,
        markedBonus: 0,
        lastHitBy: null,
      };
      pickWeightedIntent(altar);
      return altar;
    });
    state.enemies.push(...altars);
    state.selectedEnemyUid = altars[0].uid;

    state.phaseTransitioned = true;
    advanceTurnForPhaseBreak(
      state,
      `⛩️ [1페이즈 격파 → 2페이즈 돌입!] 제단 3기 소환! (파괴 후 ${eastCleared ? 4 : 3}턴 뒤 재구축 — 동시 파괴 필요)`,
      'PHASE 2',
      '⛩️ 72악마의 결계 · 제단 재구축'
    );
    return true;
  }

  if (defeatedEnemy.isAltar) {
    const aliveAltars = state.enemies.filter((e) => e.isAltar && e.hp > 0);
    if (aliveAltars.length > 0) {
      const eastCleared = Boolean(state.run.gimmicks && state.run.gimmicks.east);
      defeatedEnemy.reviveCountdown = defeatedEnemy.reviveTurns || (eastCleared ? 4 : 3);
      defeatedEnemy.statuses = {};
      defeatedEnemy.shield = 0;
      addLog(
        state,
        `⏳ [${defeatedEnemy.name} 파괴] ${defeatedEnemy.reviveCountdown}턴 뒤 재구축! (남은 제단 ${aliveAltars.length}기를 함께 파괴하세요)`
      );

      // 고난이도 파괴 페널티는 제단당 최초 1회 파괴 시에만 발동 (부활 반복 억까 방지)
      if (!defeatedEnemy.firstDestroyPenalized && (state.diffId === 'toego' || state.diffId === 'jeolpil')) {
        defeatedEnemy.firstDestroyPenalized = true;
        aliveAltars.forEach((a) => { a.count = Math.max(1, a.count - 1); });
        state.heroes.forEach((h) => {
          if (!h.alive || h.erosionImmune) return;
          h.erosion = Math.min(h.baseMaxSan, h.erosion + 4);
          evaluateMentalState(state, h, true);
        });
        addLog(state, '🟣 [고난이도] 제단 최초 파괴 여파: 남은 제단 카운트 -1 & 전원 침식 +4!');
      }
      return false;
    }

    if (aliveAltars.length === 0) {
      recordEnemyKill(state.run, defeatedEnemy);
      const solomon = state.enemies.find((e) => e.id === 'solomon');
      state.enemies = state.enemies.filter((e) => !e.isAltar);
      if (solomon) {
        const eastCleared = Boolean(state.run.gimmicks && state.run.gimmicks.east);
                solomon.phase = 3;
        solomon.immune = false;
        solomon.maxHp = 220;
        solomon.hp = 220;
        solomon.hpLostThisTurn = 0;
        solomon.kainPassiveMarkThisTurn = 0;
        solomon.annihBreaks = 0;
        solomon.shield = (state.run.gimmicks && state.run.gimmicks.west) ? 8 : 16;
        solomon.turnShield = (state.run.gimmicks && state.run.gimmicks.west) ? 6 : 12;
        solomon.name = '👑 심판자 솔로몬 (3페이즈)';
        solomon.skills = null;
        solomon.subSkills = SOLOMON_P3_SUB_SKILLS.map((s) => ({ ...s }));
        solomon.subLastSkillId = null;
        solomon.passives = [
          { type: 'stunImmune', name: '절대 권능', desc: '기절 상태이상에 완전 면역입니다.' },
          {
            type: 'absoluteBody',
            dmgReduce: 0.2,
            hpCapRatio: 0.4,
            name: '절대자의 육신',
            desc: '표식·출혈·화상 피해 -20% · 한 턴 체력 손실 상한 40%(도트 관통) · 턴 종료 시 출혈·취약·약화·미소모 표식 절반(올림) 정화.',
          },
          {
            type: 'info',
            name: '희망의 족쇄 (글로리아 봉인)',
            desc: '3페이즈 시작 시 글로리아 지휘 슬롯을 봉인합니다. 전멸기 [심판의 날]을 파훼하면 봉인이 풀리며, 3턴 뒤 다시 봉인됩니다.',
          },
          {
            type: 'info',
            name: '심판의 3주기 & 복합 파훼',
            desc: `① 낙인 선고(보존 낙인 2) → ② 질서의 심문(패 낙인당 힘+1·침식+4) → ③ 심판의 날(결계 보호막 ${eastCleared ? 20 : 35}·절대방어 ${eastCleared ? 1 : 2} 파괴 + 체력 피해 40+ 파훼, 파훼마다 +15).`,
          },
          { type: 'turnShield', value: solomon.turnShield, name: '최후의 권능', desc: `비영창 턴마다 보호막 +${solomon.turnShield}을 유지합니다.` },
        ];
        state.gloriaSealed = true;
        state.gloriaResealTurns = 0;
        pushGloriaChainFx(state, 'seal');
        state.selectedEnemyUid = solomon.uid;
        setupSolomonPhase3Intent(state, solomon, 0);
        pickWeightedSubIntent(solomon);

        if (state.run.demonBetrayal) {
          state.run.demonBetrayal = false;
          const alive = state.heroes.filter((h) => h.alive);
          if (alive.length > 0) {
            const traitor = [...alive].sort((a, b) => b.erosion - a.erosion)[0];
            addLog(state, `😈 [72악마의 족쇄 발동!] 서약의 대가로 ${traitor.name} 즉시 완전 침식 배신!`);
            eliminateHero(state, traitor, 'corrupted', true);
          }
        }
      }

      state.phaseTransitioned = true;
      advanceTurnForPhaseBreak(
        state,
        '🔥 [2페이즈 격파 → 3페이즈 돌입!] 솔로몬 면역 해제 & ⛓️ 검은 사슬이 글로리아 지휘 슬롯을 봉인합니다!',
        'PHASE 3',
        '👑 심판자 솔로몬 · ⛓️ 글로리아 봉인'
      );
      return true;
    }
  }
  return false;
}

function delayEnemy(state, enemy, amount) {
  if (!enemy || enemy.hp <= 0 || enemy.immune || amount <= 0) return;
  const canDelayMain = enemy.isChant || !enemy.actedThisTurn;
  const canDelaySub = Boolean(enemy.subIntent && !enemy.subActedThisTurn);
  if (!canDelayMain && !canDelaySub) return;

  if (canDelayMain) enemy.count += amount;
  if (canDelaySub) enemy.subCount += amount;

  advanceAdviceProgress(state, 'ella', 'delay');
  triggerEllaImpairPassive(state);
  addLog(
    state,
    `⏳ ${enemy.name} 카운트 +${amount} (${canDelayMain ? `주 ${enemy.count}` : ''}${canDelayMain && canDelaySub ? ' / ' : ''}${canDelaySub ? `권능 ${enemy.subCount}` : ''})`
  );
  if (enemy.hp > 0 && !state.phaseTransitioned) {
    triggerRelicHook(state, 'onEnemyImpaired', getRelicApi(), { enemy, reason: 'delay' });
  }
}

function eliminateHero(state, hero, reason, skipPunish = false) {
  if (!hero.alive) return;
  recordHeroFallen(state.run, hero.id, hero.name, reason === 'corrupted' ? 'corrupted' : 'dead', 'party');
  hero.alive = false;
  hero.hp = 0;
  hero.shield = 0;
  hero.statuses = {};
  hero.tempTurnPower = 0;
  hero.isPanicked = false;

  const purge = (pile) => pile.filter((c) => c.ownerHeroId !== hero.id);
  state.drawPile = purge(state.drawPile);
  state.hand = purge(state.hand);
  state.discardPile = purge(state.discardPile);
  state.exhaustPile = purge(state.exhaustPile || []);

  if (reason === 'corrupted') {
    hero.corrupted = true;
    const alive = state.heroes.filter((h) => h.alive);
    state.enemies.push({
      id: `corrupted_${hero.id}`,
      uid: `corrupted_${hero.id}_${Date.now()}`,
      name: `침식된 ${hero.name}`,
      maxHp: 32, hp: 32, hpLostThisTurn: 0, kainPassiveMarkThisTurn: 0,
      shield: 6, turnShield: 6, maxCount: 2, baseMaxCount: 2, count: 2,
      passives: [{ type: 'turnShield', value: 6, name: '뒤틀린 의지', desc: '매 턴 보호막 +6 획득' }],
      skills: [{ id: 'twisted', name: '뒤틀린 신념', weight: 100, count: 2, damage: 13, sanDamage: 10, erosion: 10 }],
      statuses: {}, isChant: false, baseIsChant: false, actedThisTurn: false,
      subSkills: null, subIntent: null, subActedThisTurn: true, subCount: 0,
      tauntedBy: null, markedBonus: 0, lastHitBy: null,
      targetHeroId: alive[0] ? alive[0].id : null,
      intent: { id: 'twisted', name: '뒤틀린 신념', weight: 100, count: 2, damage: 13, sanDamage: 10, erosion: 10 },
    });
    addLog(state, `🟣 ${hero.name} 완전 침식! 귀속 덱 소멸 & 적 변이!`);
    if (!skipPunish) triggerSolomonPhase1Punish(state, hero.name);
  } else {
    addLog(state, `💀 ${hero.name} 사망! 귀속 덱 소멸.`);
  }

  pushFx(state, 'hero', hero.id, reason === 'corrupted' ? '🟣완전침식!' : '💀사망!', reason === 'corrupted' ? 'san-dmg' : 'dmg', true);
  if (reason === 'corrupted') pushPose(state, 'hero', hero.id, 'hit');
  pushDeath(state, 'hero', hero.id, reason);

  ensureValidSelections(state);
  if (state.heroes.every((h) => !h.alive)) {
    state.status = 'defeat';
    addLog(state, '💀 결사대가 전멸했습니다...');
  }
}

function evaluateMentalState(state, hero, skipPunish = false) {
  if (!hero.alive || state.status !== 'playing') return;
  const effMax = getEffectiveMaxSan(hero);
  if (effMax <= 0) {
    eliminateHero(state, hero, 'corrupted', skipPunish);
    return;
  }
  hero.san = Math.max(0, Math.min(effMax, hero.san));
  if (hero.san === 0 && !hero.isPanicked) {
    if (hero.fidesAwakened) addLog(state, `✨ ${hero.name} 피데스 각성으로 패닉 면역!`);
    else {
      hero.isPanicked = true;
      hero.panicFails = 0;
      addLog(state, `😱 ${hero.name} [패닉] 돌입!`);
      pushFx(state, 'hero', hero.id, '😱패닉!', 'san-dmg', true);
      if (!skipPunish) triggerSolomonPhase1Punish(state, hero.name);
    }
  }
}

function purifyErosion(state, hero, amount, ignoreThreshold = false) {
  let effAmount = amount;
  if (!ignoreThreshold && effAmount > 0 && hasRelic((state && state.run && state.run.relics) || [], 'abyss_chalice')) {
    effAmount = Math.max(1, effAmount - 2);
  }
  const floor = !ignoreThreshold && hero.erosion >= 50 && !hero.fidesAwakened ? 50 : 0;
  const next = Math.max(floor, hero.erosion - effAmount);
  const removed = hero.erosion - next;
  hero.erosion = next;
  return removed;
}

function detonateEnemyDots(state, enemy) {
  if (!enemy || enemy.hp <= 0 || enemy.immune) return false;
  const bleed = getStatus(enemy, 'bleed');
  const burn = getStatus(enemy, 'burn');
  if (bleed <= 0 && burn <= 0) return false;

  if (bleed > 0 && enemy.hp > 0 && !state.phaseTransitioned) {
    damageEnemy(state, enemy, bleed, { ignoreShield: true, isDot: true, dotLabel: '출혈 촉매' });
  }
  if (burn > 0 && enemy.hp > 0 && !state.phaseTransitioned) {
    damageEnemy(state, enemy, burn * 2, { ignoreShield: false, isDot: true, dotLabel: '화상 촉매' });
  }
  return true;
}

function damageEnemy(state, enemy, rawDamage, options = {}) {
  const emptyRes = { killed: false, landed: false, stripped: 0 };
  if (!enemy || enemy.hp <= 0) return emptyRes;
  if (enemy.immune) {
    addLog(state, `🛡️ ${enemy.name} 완전 면역! 제단 3기를 동시에 파괴하세요!`);
    return emptyRes;
  }

  const {
    breakShield = 0,
    critBonus = 0,
    ignoreShield = false,
    ignoreCap = false,
    shieldDouble = false,
    executeCrit = false,
    forceCritDirect = false,
    keepMark = false,
    stripMarkBonus = 0,
    isAoe = false,
    attackerId = null,
    isDot = false,
    dotLabel = '',
    hitIndex = 0,
    totalHits = 1,
  } = options;

  let stripped = 0;
  let aoeEvadeHalved = false;

  // 적 [회피] / [절대방어] 판정 (도트 · 테스트 즉사 제외)
  if (!isDot && !ignoreCap) {
    const eEvade = getStatus(enemy, 'evade');
    const eNullify = getStatus(enemy, 'nullify');
    const handleKainStrip = (defLabel) => {
      stripped += 1;
      if (attackerId === 'kain') {
        const passiveAdded = addEnemyMark(state, enemy, 4, { isKainPassive: true });
        const cardBonus = stripMarkBonus > 0 ? addEnemyMark(state, enemy, stripMarkBonus) : 0;
        const sumMark = passiveAdded + cardBonus;
        if (sumMark > 0) {
          addLog(state, `🗡️ [잿빛 표적] ${enemy.name} [${defLabel}] 해체! 표식 +${sumMark} (현재 +${enemy.markedBonus})`);
        }
      }
    };

    if (!isAoe) {
      if (eEvade > 0) {
        addStatus(enemy, 'evade', -1);
        if (attackerId) pushPose(state, 'hero', attackerId, 'attack');
        pushFx(state, 'enemy', enemy.uid, '💨회피!', 'shield', false);
        addLog(state, `💨 ${enemy.name} [회피] 소모! 공격 무효 (남은 회피 ${getStatus(enemy, 'evade')})`);
        handleKainStrip('회피');
        return { killed: false, landed: false, stripped };
      }
      if (eNullify > 0) {
        addStatus(enemy, 'nullify', -1);
        if (attackerId) pushPose(state, 'hero', attackerId, 'attack');
        pushFx(state, 'enemy', enemy.uid, '🔰절대방어!', 'awaken', false);
        addLog(state, `🔰 ${enemy.name} [절대방어] 소모! 공격 무효 (남은 절대방어 ${getStatus(enemy, 'nullify')})`);
        handleKainStrip('절대방어');
        return { killed: false, landed: false, stripped };
      }
    } else if (eNullify > 0) {
      addStatus(enemy, 'nullify', -1);
      if (attackerId) pushPose(state, 'hero', attackerId, 'attack');
      pushFx(state, 'enemy', enemy.uid, '🔰절대방어!', 'awaken', false);
      addLog(state, `🔰 ${enemy.name} [절대방어]로 광역 공격 무효! (남은 절대방어 ${getStatus(enemy, 'nullify')})`);
      handleKainStrip('절대방어');
      return { killed: false, landed: false, stripped };
    } else if (eEvade > 0) {
      addStatus(enemy, 'evade', -1);
      aoeEvadeHalved = true;
      pushFx(state, 'enemy', enemy.uid, '💨피해반감', 'shield', false);
      handleKainStrip('회피');
    }
  }

  const absBody = (enemy.passives || []).find((p) => p.type === 'absoluteBody') || null;
  let totalDmg = rawDamage;
  if (isDot && state.arachne.includes('diag_nw_2')) totalDmg += 2;
  if (isDot && absBody && (dotLabel.includes('출혈') || dotLabel.includes('화상'))) {
    totalDmg = Math.max(1, Math.round(totalDmg * (1 - (absBody.dmgReduce || 0.2))));
  }

  let isCrit = false;
  let consumedMark = false;
  let markBonusDmg = 0;
  const attacker = attackerId ? state.heroes.find((h) => h.id === attackerId) : null;

  if (!isDot) {
    let flatBonus = getStatus(attacker, 'power');
    if (state.arachne.includes('fight_1B')) flatBonus += 3;
    if (state.arachne.includes('fight_2A') && enemy.shield > 0) flatBonus += 8;
    if (state.arachne.includes('fight_2B') && enemy.hp <= enemy.maxHp * 0.5) flatBonus += 4;

    let bonus = (totalHits >= 2 && hitIndex > 0) ? Math.floor(flatBonus * 0.5) : flatBonus;

    if (state.nextAttackBonus > 0 && !keepMark) {
      bonus += state.nextAttackBonus;
      state.nextAttackBonus = 0;
    }
    if (!keepMark && enemy.markedBonus > 0) {
      markBonusDmg = absBody
        ? Math.max(1, Math.round(enemy.markedBonus * (1 - (absBody.dmgReduce || 0.2))))
        : enemy.markedBonus;
      enemy.markedBonus = 0;
      consumedMark = true;
    }

    if (attackerId === 'garen') {
      const garen = state.heroes.find((h) => h.id === 'garen');
      const hasStigmaInHand = state.hand.some((c) => c.isStigma);
      if (garen && (garen.garenSpirit > 0 || hasStigmaInHand)) {
        const spiritDmg = garen.garenSpirit * 5 + (hasStigmaInHand ? 5 : 0);
        bonus += spiritDmg;
        garen.garenSpirit = 0;
        addLog(state, `🔥 [낙인의 무게] 가렌 투혼 추뎀 +${spiritDmg}!`);
      }
    }

    if (breakShield > 0 && enemy.shield > 0) {
      const broken = Math.min(enemy.shield, breakShield);
      enemy.shield -= broken;
      if (attackerId === 'daniel') advanceAdviceProgress(state, 'daniel', 'alchemy');
      addLog(state, `${enemy.name} 보호막 ${broken} 파괴!`);
    }

    const forceCrit =
      Boolean(forceCritDirect) ||
      (executeCrit && (enemy.hp <= enemy.maxHp * 0.5 || enemy.shield === 0 || Boolean(options.chargeForcedCrit)));
    const relicIds = (state.run && state.run.relics) || [];
    const relicCrit = getRelicCritBonus(relicIds) + (consumedMark ? getRelicMarkCritBonus(relicIds) : 0);
    const critRate = 5 + critBonus + state.turnCritBonus + relicCrit + (state.arachne.includes('fight_1A') ? 10 : 0);
    isCrit = forceCrit || Math.random() * 100 < critRate;

    // 치명타·심연의 성배·약화·취약 곱연산 적용 후 표식 추가 피해를 바깥에서 가산
    totalDmg = Math.round((rawDamage + bonus) * (isCrit ? 1.5 : 1));
    if (attacker && attacker.erosion >= 30 && hasRelic(relicIds, 'abyss_chalice')) {
      totalDmg = Math.round(totalDmg * 1.25);
    }
    if (getStatus(attacker, 'weak') > 0) totalDmg = Math.max(1, Math.round(totalDmg * 0.75));
    if (getStatus(enemy, 'vulnerable') > 0) totalDmg = Math.round(totalDmg * 1.35);
    if (aoeEvadeHalved) totalDmg = Math.max(1, Math.floor(totalDmg * 0.5));

    if (markBonusDmg > 0) {
      totalDmg += markBonusDmg;
    }

    if (!ignoreShield && !ignoreCap && totalDmg > 0) {
      const plateSum = (enemy.passives || []).reduce(
        (sum, p) => sum + (p.type === 'armorPlate' ? (p.value || 0) : 0),
        0
      );
      if (plateSum > 0) {
        totalDmg = Math.max(1, totalDmg - plateSum);
      }
    }
  }

  let hpDmg = totalDmg;
  let shieldBlocked = 0;
  if (!ignoreShield && enemy.shield > 0) {
    const effShieldDmg = shieldDouble ? hpDmg * 2 : hpDmg;
    const blocked = Math.min(enemy.shield, effShieldDmg);
    enemy.shield -= blocked;
    shieldBlocked = blocked;
    hpDmg = shieldDouble ? Math.max(0, Math.floor((effShieldDmg - blocked) / 2)) : hpDmg - blocked;
  }

  let cappedByHardening = false;
  let capPassive = null;
  if (!isDot && !ignoreCap && hpDmg > 0) {
    capPassive =
      (enemy.passives || []).find((p) => p.type === 'turnHpCap' || (p.type === 'absoluteBody' && p.hpCapRatio > 0)) ||
      null;
    if (capPassive) {
      const capRatio = capPassive.ratio || capPassive.hpCapRatio;
      const capLimit = Math.max(1, Math.floor(enemy.maxHp * capRatio));
      const capRemain = Math.max(0, capLimit - (enemy.hpLostThisTurn || 0));
      if (hpDmg > capRemain) {
        hpDmg = capRemain;
        cappedByHardening = true;
      }
      if (hpDmg > 0) enemy.hpLostThisTurn = (enemy.hpLostThisTurn || 0) + hpDmg;
    }
  }

  enemy.hp = Math.max(0, enemy.hp - hpDmg);
  const shownDmg = cappedByHardening ? shieldBlocked + hpDmg : totalDmg;
  if (!isDot && !ignoreCap && shownDmg > 0 && state.run && state.run.stats) {
    state.run.stats.peakSingleDamage = Math.max(state.run.stats.peakSingleDamage || 0, shownDmg);
  }

  if (cappedByHardening && shownDmg === 0) {
    pushFx(state, 'enemy', enemy.uid, '🔒경화차단', 'shield', false);
    addLog(state, `🔒 [${capPassive.name}] ${enemy.name} 이번 턴 체력 피해 상한 도달! (출혈·화상 도트만 관통)`);
  } else {
    pushFx(
      state,
      'enemy',
      enemy.uid,
      isDot ? `🩸-${shownDmg}` : isCrit ? `💥-${shownDmg}` : `-${shownDmg}`,
      isCrit ? 'crit' : 'dmg',
      true
    );
    if (cappedByHardening) {
      pushFx(state, 'enemy', enemy.uid, '🔒경화상한', 'shield', false);
    }
    addLog(
      state,
      isDot
        ? `🩸 ${enemy.name} [${dotLabel}] ${shownDmg} 피해!`
        : `${enemy.name}에게 ${isCrit ? '💥치명타 ' : ''}${shownDmg} 피해!${consumedMark ? ' 🎯표식격발' : ''}${cappedByHardening ? ` (🔒 ${capPassive.name} 상한 도달)` : ''}`
    );
  }

  if (!isDot && attackerId) pushPose(state, 'hero', attackerId, 'attack');
  pushPose(state, 'enemy', enemy.uid, 'hit');

  if (!isDot) {
    if (isCrit && enemy.hp > 0) {
      triggerRelicHook(state, 'onHeroCrit', getRelicApi(), { enemy, attacker });
    }

    if (attackerId === 'laila' && isCrit) {
      if (!state.lailaCritDelayUsed && enemy.hp > 0) {
        state.lailaCritDelayUsed = true;
        delayEnemy(state, enemy, 1);
      }
      advanceAdviceProgress(state, 'laila', 'crit');
    }

    if (attackerId) enemy.lastHitBy = attackerId;

    (enemy.passives || []).forEach((p) => {
      if (enemy.hp > 0 && p.type === 'shieldOnHit' && (!p.chantOnly || enemy.isChant)) {
        if (p.oncePerTurn && p.usedThisTurn) return;
        if (p.oncePerTurn) p.usedThisTurn = true;
        enemy.shield += p.value;
        pushFx(state, 'enemy', enemy.uid, `🛡️+${p.value}`, 'shield');
        addLog(state, `🔮 [${p.name}] ${enemy.name} 보호막 +${p.value}!${p.oncePerTurn ? ' (턴당 1회)' : ''}`);
      } else if (p.type === 'thorns' && attackerId && !options.isFollowUp && hitIndex === 0) {
        const hitAttacker = state.heroes.find((h) => h.id === attackerId && h.alive);
        if (hitAttacker) {
          applyNonAttackHeroDamage(state, hitAttacker, p.value, { ignoreShield: false, sourceName: p.name, isDot: false });
        }
      } else if (enemy.hp > 0 && p.type === 'lowHpShield' && !p.triggered && enemy.hp <= enemy.maxHp * 0.5) {
        p.triggered = true;
        enemy.shield += p.value;
        pushFx(state, 'enemy', enemy.uid, `🛡️+${p.value}`, 'shield');
        addLog(state, `🛡️ [${p.name}] ${enemy.name} 체력 50% 이하! 긴급 보호막 +${p.value}!`);
      }
    });
  }

  // 솔로몬 3페이즈 복합 파훼: 결계(보호막) 완전 파괴 + 실제 체력 피해 40+
  if (enemy.hp > 0 && enemy.isAnnihilation) {
    if (hpDmg > 0) enemy.breakHpTaken = (enemy.breakHpTaken || 0) + hpDmg;
    const goal = enemy.breakHpGoal || 40;
    if (enemy.shield <= 0 && (enemy.breakHpTaken || 0) >= goal) {
      breakAnnihilation(state, enemy, `결계 파괴 & 체력 피해 ${enemy.breakHpTaken}/${goal} 달성!`);
    }
  }

  if (enemy.hp === 0) {
    const wasAboutToAct = !enemy.actedThisTurn && enemy.count <= 1 && !enemy.immune;
    enemy.count = 0;
    enemy.actedThisTurn = true;
    enemy.subCount = 0;
    enemy.subActedThisTurn = true;

    if (handleSolomonPhaseTransition(state, enemy)) {
      ensureValidSelections(state);
      return { killed: false, landed: true, stripped };
    }
    recordEnemyKill(state.run, enemy);
    pushDeath(state, 'enemy', enemy.uid, 'dead');
    if (wasAboutToAct) {
      pushFx(state, 'enemy', enemy.uid, '💨행동불발', 'shield');
      addLog(state, `⚔️ ${enemy.name} 처치! 💨 [행동 불발] 예고된 카운트 0 행동 취소!`);
    } else if (!enemy.isAltar) {
      addLog(state, `⚔️ ${enemy.name} 처치!`);
    }

    triggerEnemyDeathPassives(state, enemy);
    ensureValidSelections(state);
    return { killed: true, landed: true, stripped };
  }
  return { killed: false, landed: true, stripped };
}

function checkVictory(state) {
  if (state.status !== 'playing') return state.status === 'victory';
  if (!state.enemies.some((e) => e.hp > 0)) {
    state.status = 'victory';
    const eroThreshold = state.diffId === 'jeolpil' ? 35 : 50;
    state.heroes.forEach((h) => {
      if (!h.alive) return;
      h.shield = 0;
      h.statuses = {};
      h.tempTurnPower = 0;
      if (!h.fidesAwakened && h.erosion >= eroThreshold) {
        addHeroFidesProgress(state, h, 6, `침식 ${h.erosion} 돌파 승리`);
      }
      healHeroSan(state, h, 5, 'victory');
      if (state.arachne.includes('diag_sw_3')) healHeroHp(state, h, 5, 'arachne');
    });
    triggerRelicHook(state, 'onVictory', getRelicApi());
    addLog(state, '🎉 전투 승리! 생존 아군 정신력 +5 회복.');
    const victorySub = state.tier === 'palace'
      ? '👑 심판자 솔로몬 격퇴!'
      : state.tier === 'echo'
      ? '🟣 방황하는 잔향 해방!'
      : state.tier === 'gate_north' || state.tier === 'gate_south'
      ? '🚪 황궁 성문 돌파!'
      : '전투 승리!';
    pushBanner(state, 'VICTORY', victorySub, 'victory');
    return true;
  }
  return false;
}

// 아군 행동 시 적 카운트 감소 (주 행동 + 권능 서브 동시 틱 / 기절 직전 선공 차단)
function tickEnemyCounts(state, stunInterruptUids = null) {
  [...state.enemies].forEach((enemy) => {
    if (state.status !== 'playing' || state.phaseTransitioned || enemy.hp <= 0 || enemy.immune) return;
    if (getStatus(enemy, 'stun') > 0) {
      addStatus(enemy, 'stun', -1);
      const left = getStatus(enemy, 'stun');
      if (left === 0) addLog(state, `💫 ${enemy.name} 기절 해제!`);
      return;
    }
    if (enemy.isChant || !enemy.actedThisTurn) {
      if (!(stunInterruptUids && stunInterruptUids.has(enemy.uid) && enemy.count <= 1)) {
        enemy.count -= 1;
        if (enemy.count <= 0 && enemy.hp > 0) executeEnemyAction(state, enemy, false);
      }
    }
    if (state.status !== 'playing' || state.phaseTransitioned || enemy.hp <= 0 || enemy.immune) return;
    if (enemy.subIntent && !enemy.subActedThisTurn) {
      if (!(stunInterruptUids && stunInterruptUids.has(enemy.uid) && enemy.subCount <= 1)) {
        enemy.subCount -= 1;
        if (enemy.subCount <= 0 && enemy.hp > 0) executeEnemyAction(state, enemy, true);
      }
    }
  });
}

function flushPendingStuns(state, pendingStuns) {
  if (!Array.isArray(pendingStuns) || pendingStuns.length === 0) return;
  pendingStuns.forEach(({ enemy, stacks }) => {
    if (state.status !== 'playing' || state.phaseTransitioned || !enemy || enemy.hp <= 0 || enemy.immune) return;
    const res = applyEnemyStun(state, enemy, stacks);
    if (res.immune) {
      pushFx(state, 'enemy', enemy.uid, '🛡️기절면역', 'shield');
      addLog(state, `🛡️ ${enemy.name}은(는) [절대 권능]으로 기절 면역!`);
    } else if (res.added > 0) {
      pushFx(state, 'enemy', enemy.uid, `💫기절+${res.added}`, 'san-dmg');
      addLog(state, `💫 ${enemy.name}에게 [기절 +${res.added}] (현재 ${getStatus(enemy, 'stun')}/${MAX_ENEMY_STUN})`);
    } else {
      addLog(state, `💫 ${enemy.name} 기절 최대 중첩(${MAX_ENEMY_STUN}) 도달!`);
    }
    advanceAdviceProgress(state, 'ella', 'delay');
  });
  checkVictory(state);
}

function purgeSingleStigma(state, card) {
  const owner = state.heroes.find((h) => h.id === card.ownerHeroId);
  if (card.tempStigma) {
    addLog(state, `✨ [${card.name}] 정화 소멸!`);
    return;
  }
  card.purifyLeft -= 1;
  const permCard = owner ? owner.deck.find((c) => c.uid === card.uid) : null;
  if (card.purifyLeft <= 0) {
    if (owner && permCard) owner.deck = owner.deck.filter((c) => c.uid !== card.uid);
    addLog(state, `✨ ${owner.name}의 스티그마가 완전히 정화되어 소멸!`);
  } else {
    card.desc = `사용해 정화 (남은 ${card.purifyLeft}회). 패에 남으면 턴 종료 시 저주`;
    if (permCard) { permCard.purifyLeft = card.purifyLeft; permCard.desc = card.desc; }
    state.discardPile.push(card);
    addLog(state, `🕯️ 스티그마 정화 진행! (남은 ${card.purifyLeft}회)`);
  }
}

export function playCard(state, cardUid) {
  if (state.status !== 'playing') return;
  const idx = state.hand.findIndex((c) => c.uid === cardUid);
  if (idx === -1) return;
  const card = state.hand[idx];
  const owner = state.heroes.find((h) => h.id === card.ownerHeroId);
  state.phaseTransitioned = false;

  // 1. 아군 기절 카드 처리
  if (isCardStunned(state, card)) {
    state.hand.splice(idx, 1);
    card.heldTurns = 0;
    state.discardPile.push(card);
    addStatus(owner, 'stun', -1);
    const left = getStatus(owner, 'stun');
    addLog(state, left > 0 ? `💫 ${owner.name} 기절 회복 행동! (기절 -1 → 남은 ${left})` : `✨ ${owner.name} 기절 완전 해제!`);
    pushFx(state, 'hero', owner.id, left > 0 ? `💫기절${left}` : '✨기절해제', 'shield');
    tickEnemyCounts(state);
    return;
  }

  // 2. 아군 패닉 카드 처리
  if (isCardPanicked(state, card)) {
    state.hand.splice(idx, 1);
    card.heldTurns = 0;
    state.discardPile.push(card);
    const base = state.arachne.includes('will_1A') ? 30 : 15;
    const chance = Math.min(100, base + owner.panicFails * 20 + (owner.panicBoost || 0));
    if (Math.random() * 100 < chance) {
      owner.isPanicked = false;
      owner.panicFails = 0;
      owner.san = Math.min(35, getEffectiveMaxSan(owner));
      addLog(state, `💙 ${owner.name} 패닉 회복! (${chance}%) 정신력 ${owner.san} 복구.`);
    } else {
      owner.panicFails += 1;
      addLog(state, `😵 ${owner.name} 패닉 진정 실패 (${chance}%)`);
    }
    tickEnemyCounts(state);
    return;
  }

  const usedDecree = state.decreeActive && !card.isStigma;
  const finalCost = usedDecree ? Math.max(0, card.cost - 2) : card.cost;
  const isSwift = Boolean(card.swift || usedDecree || state.allSwiftThisTurn);
  const blinded = isCardBlinded(state, card);

  if (state.mana < finalCost) {
    addLog(state, blinded ? '🕶️ 마나가 부족해 정체불명의 카드를 사용할 수 없습니다!' : '마나가 부족합니다!');
    return;
  }

  const targetEnemy = state.enemies.find((e) => e.uid === state.selectedEnemyUid && e.hp > 0);
  const targetHero = state.heroes.find((h) => h.id === state.selectedHeroId && h.alive);

  const needsSingleEnemy =
    card.type === 'attack' ||
    card.type === 'purifyAttack' ||
    card.type === 'shieldSlam' ||
    card.type === 'dotDetonate' ||
    card.type === 'retributionAttack' ||
    card.type === 'rewindClock' ||
    (card.type === 'smiteHeal' && !card.cleanseCount) ||
    (card.isDeepTrauma && !card.isTraumaWrapped);
  if (needsSingleEnemy && (!targetEnemy || targetEnemy.immune)) {
    addLog(state, '🛡️ 면역 상태인 적은 직접 대상으로 지정할 수 없습니다! 제단을 먼저 선택하세요.');
    return;
  }

  const rawEff = getCardEffectiveStats(card);
  const scaleDecree = (v) => (usedDecree && v > 0 ? Math.round(v * 1.25) : v);
  const eff = usedDecree
    ? { ...rawEff, damage: scaleDecree(rawEff.damage), shield: scaleDecree(rawEff.shield) }
    : rawEff;
  const chargeForcedCrit = Boolean(card.chargeCritAt && eff.held >= card.chargeCritAt);
  const retainCountBeforePlay = state.hand.filter((c) => c.retain && !c.isStigma).length;

  state.mana -= finalCost;
  state.hope = Math.min(state.maxHope, state.hope + finalCost);
  if (usedDecree) state.decreeActive = false;
  state.hand.splice(idx, 1);
  card.heldTurns = 0;

  if (blinded) {
    addLog(state, `🕶️ 맹목 속 사용 → [${card.ownerName}: ${card.name}] 발동!`);
  }

  if (owner && owner.id === 'ria' && isSwift) {
    if ((state.riaSwiftCountThisTurn || 0) < 2) {
      state.riaSwiftCountThisTurn = (state.riaSwiftCountThisTurn || 0) + 1;
      state.nextAttackBonus += 3;
      addLog(state, `🤫 [무언의 신호] 다음 아군 공격 피해 +3! (${state.riaSwiftCountThisTurn}/2)`);
    }
    if (!card.isAdvice) advanceAdviceProgress(state, 'ria', 'swift');
  }

  if (card.isStigma) {
    purgeSingleStigma(state, card);
    tickEnemyCounts(state);
    return;
  }

  if (card.exhaust) {
    if (!state.exhaustPile) state.exhaustPile = [];
    state.exhaustPile.push(card);
    addLog(state, `🔥 [${card.name}] 사용 후 이번 전투에서 소멸!`);
  } else {
    state.discardPile.push(card);
  }

  let statusesHandled = false;
  let kainActionProgressed = false;
  const pendingStuns = [];

  if (card.isAdvice && owner) {
    const beforeProg = card.adviceProgress;
    executeAdviceCard(state, card, owner, targetHero, targetEnemy, {
      damageEnemy,
      delayEnemy,
      healHeroHp,
      healHeroSan,
      purifyErosion: (h, amt, ign) => purifyErosion(state, h, amt, ign),
      drawCards,
      addLog,
      purgeSingleStigma,
      addHeroShield,
      addEnemyMark,
      addStatus,
      triggerKainMultiMark,
    });
    if (!card.adviceUnlocked && card.adviceProgress === beforeProg) {
      advanceAdviceProgress(state, owner.id, 'useAdvice');
    }
  } else if (card.isDeepTrauma && !card.isTraumaWrapped && targetEnemy) {
    damageEnemy(state, targetEnemy, eff.damage, { attackerId: owner.id });
  } else if (card.type === 'attack' && targetEnemy) {
    if (card.selfShield > 0 && owner && owner.alive) {
      addHeroShield(state, owner, scaleDecree(card.selfShield));
    }
    let hitCount = card.hits || 1;
    if (card.lowHpBonusHit && targetEnemy.hp <= targetEnemy.maxHp * 0.5) hitCount += card.lowHpBonusHit;
    const ownerShieldBonus = card.shieldDmgRatio && owner ? Math.floor((owner.shield || 0) * card.shieldDmgRatio) : 0;
    const baseDmg =
      eff.damage +
      scaleDecree(ownerShieldBonus) +
      (card.shieldBonus && targetEnemy.shield > 0 ? scaleDecree(card.shieldBonus) : 0);
    const markOrVulnActive = Boolean(
      card.markOrVulnExecute && ((targetEnemy.markedBonus || 0) > 0 || getStatus(targetEnemy, 'vulnerable') > 0)
    );

    let totalStripped = 0;
    let totalLanded = 0;
    for (let i = 0; i < hitCount; i++) {
      if (targetEnemy.hp <= 0 || targetEnemy.immune || state.status !== 'playing' || state.phaseTransitioned) break;
      const res = damageEnemy(state, targetEnemy, baseDmg, {
        breakShield: i === 0 ? eff.breakShield : 0,
        critBonus: card.critBonus || 0,
        ignoreShield: Boolean(card.ignoreShield || markOrVulnActive),
        shieldDouble: Boolean(card.shieldDouble),
        executeCrit: eff.executeCrit,
        forceCritDirect: markOrVulnActive,
        chargeForcedCrit,
        keepMark: Boolean(card.keepMark),
        stripMarkBonus: card.stripMarkBonus || 0,
        attackerId: owner ? owner.id : null,
        hitIndex: i,
        totalHits: hitCount,
      });
      if (res) {
        totalStripped += res.stripped || 0;
        if (res.landed) totalLanded += 1;
      }
    }

    if (!state.phaseTransitioned && targetEnemy.hp > 0 && !targetEnemy.immune) {
      if (card.applyMark > 0) {
        const added = addEnemyMark(state, targetEnemy, card.applyMark);
        if (added > 0) {
          addLog(state, `🎯 ${targetEnemy.name} 표식 +${added} (현재 +${targetEnemy.markedBonus})`);
          if (owner && owner.id === 'kain') kainActionProgressed = true;
        }
      }
      if (card.doubleMark && targetEnemy.markedBonus > 0) {
        const extra = Math.min(card.doubleMarkCap || 24, targetEnemy.markedBonus);
        const added = addEnemyMark(state, targetEnemy, extra);
        if (added > 0) {
          addLog(state, `🎯 [급소 노출] ${targetEnemy.name} 표식 증폭 +${added} (현재 +${targetEnemy.markedBonus})!`);
          if (owner && owner.id === 'kain') kainActionProgressed = true;
        }
      }
      if (owner && owner.id === 'kain' && totalStripped === 0 && totalLanded >= 3) {
        if (triggerKainMultiMark(state, targetEnemy) > 0) kainActionProgressed = true;
      }
      if (card.delay) delayEnemy(state, targetEnemy, card.delay);
    }
    if (owner && owner.id === 'kain' && totalStripped > 0) kainActionProgressed = true;
  } else if (card.type === 'allAttack') {
    const hitCount = card.hits || 1;
    let totalStripped = 0;
    for (let i = 0; i < hitCount; i++) {
      [...state.enemies].forEach((e) => {
        if (e.hp > 0 && !e.immune && state.status === 'playing' && !state.phaseTransitioned) {
          const res = damageEnemy(state, e, eff.damage, {
            isAoe: true,
            keepMark: Boolean(card.keepMark),
            stripMarkBonus: card.stripMarkBonus || 0,
            attackerId: owner ? owner.id : null,
            hitIndex: i,
            totalHits: hitCount,
          });
          if (res && res.stripped) totalStripped += res.stripped;
        }
      });
    }
    if (owner && owner.id === 'kain' && totalStripped > 0) kainActionProgressed = true;
    if (card.targetEvade && targetHero) {
      addStatus(targetHero, 'evade', card.targetEvade);
      addLog(state, `💨 ${targetHero.name} [회피 +${card.targetEvade}]!`);
    }
    if (!state.phaseTransitioned && targetEnemy && targetEnemy.hp > 0 && !targetEnemy.immune) {
      if (card.delaySelected) delayEnemy(state, targetEnemy, card.delaySelected);
      if (card.stunSelected) {
        pendingStuns.push({ enemy: targetEnemy, stacks: card.stunSelected });
      }
    }
  } else if (card.type === 'smiteHeal') {
    const hitEnemy = (targetEnemy && !targetEnemy.immune)
      ? targetEnemy
      : state.enemies.find((e) => e.hp > 0 && !e.immune);
    const notes = [];

    if (card.healLowest > 0) {
      const alive = state.heroes.filter((h) => h.alive);
      if (alive.length > 0) {
        const lowest = [...alive].sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp) || a.hp - b.hp)[0];
        healHeroHp(state, lowest, card.healLowest, owner ? owner.id : null);
        notes.push(`${lowest.name} 치유 +${card.healLowest}`);
      }
    }
    if (card.heal > 0 && targetHero) {
      healHeroHp(state, targetHero, card.heal, owner ? owner.id : null);
      notes.push(`${targetHero.name} 치유 +${card.heal}`);
    }
    if (card.cleanseCount > 0 && targetHero) {
      const removedNames = cleanseDebuffs(targetHero, card.cleanseCount);
      if (removedNames.length > 0) notes.push(`정화(${removedNames.join(', ')})`);
    }
    if (hitEnemy && eff.damage > 0 && state.status === 'playing' && !state.phaseTransitioned) {
      damageEnemy(state, hitEnemy, eff.damage, { attackerId: owner ? owner.id : null });
    }
    if (notes.length > 0) addLog(state, `✨ [${card.name}] ${notes.join(' · ')}!`);
  } else if (card.type === 'shield' && targetHero) {
    addHeroShield(state, targetHero, eff.shield);
    if (card.evade) addStatus(targetHero, 'evade', card.evade);
    if (card.nullify) addStatus(targetHero, 'nullify', card.nullify);
    const extras = [];
    if (card.evade) extras.push(`회피 +${card.evade}`);
    if (card.nullify) extras.push(`절대방어 +${card.nullify}`);
    if (card.taunt && targetEnemy && !targetEnemy.immune && owner) {
      targetEnemy.targetHeroId = owner.id;
      targetEnemy.subTargetHeroId = owner.id;
      targetEnemy.tauntedBy = owner.id;
      extras.push(`${targetEnemy.name} 도발`);
    }
    addLog(state, `${targetHero.name} 보호막 +${eff.shield}${extras.length ? ` · ${extras.join(', ')}` : ''}`);
  } else if (card.type === 'buffShield') {
    const buffTarget = targetHero || owner;
    const notes = [];
    if (eff.shield > 0 && buffTarget) {
      addHeroShield(state, buffTarget, eff.shield);
      notes.push(`보호막 +${eff.shield}`);
    }
    if (card.evade && buffTarget) {
      addStatus(buffTarget, 'evade', card.evade);
      notes.push(`💨회피 +${card.evade}`);
    }
    if (card.selfEvade && owner && owner.alive) {
      addStatus(owner, 'evade', card.selfEvade);
      notes.push(`${owner.name} 💨회피 +${card.selfEvade}`);
    }
    if (card.nullify && buffTarget) {
      addStatus(buffTarget, 'nullify', card.nullify);
      notes.push(`🔰절대방어 +${card.nullify}`);
    }
    if (card.nextAtkBonus) {
      state.nextAttackBonus += card.nextAtkBonus;
      notes.push(`다음 공격 +${card.nextAtkBonus}`);
    }
    if (card.applyMarkSelected && targetEnemy && !targetEnemy.immune) {
      const added = addEnemyMark(state, targetEnemy, card.applyMarkSelected);
      if (added > 0) {
        notes.push(`${targetEnemy.name} 표식 +${added}`);
        if (owner && owner.id === 'kain') kainActionProgressed = true;
      }
    }
    addLog(state, `${buffTarget ? buffTarget.name : ''} ${notes.join(', ')}!`);
  } else if (card.type === 'allShield') {
    state.heroes.forEach((h) => {
      addHeroShield(state, h, eff.shield);
      if (card.allStatus && h.alive) addStatus(h, card.allStatus.id, card.allStatus.stacks);
    });
    if (card.targetEvade && targetHero) addStatus(targetHero, 'evade', card.targetEvade);
    const notes = [`모든 아군 보호막 +${eff.shield}`];
    if (card.selfCounter > 0 && owner && owner.alive) {
      owner.counterDmg = (owner.counterDmg || 0) + card.selfCounter;
      notes.push(`${owner.name} 반격 +${card.selfCounter}`);
    }
    if (card.allStatus && STATUS_META[card.allStatus.id]) {
      notes.push(`전원 [${STATUS_META[card.allStatus.id].name} ${card.allStatus.stacks}]`);
    }
    if (card.targetEvade && targetHero) notes.push(`${targetHero.name} 💨회피 +${card.targetEvade}`);
    if (Array.isArray(card.allEnemyStatuses)) {
      state.enemies.forEach((e) => {
        if (e.hp <= 0 || e.immune) return;
        card.allEnemyStatuses.forEach((st) => addStatus(e, st.id, st.stacks));
      });
      notes.push('모든 적 상태이상 부여');
    }
    addLog(state, notes.join(' · '));
    if (card.draw) drawCards(state, card.draw);
  } else if (card.type === 'flare') {
    drawCards(state, card.draw || 1);
    const added = targetEnemy && !targetEnemy.immune ? addEnemyMark(state, targetEnemy, card.markBonus || 5) : 0;
    addLog(state, `🔫 [신호탄] ${card.draw || 1}장 드로우${added > 0 ? ` & ${targetEnemy.name} 표식(+${added})` : ''}!`);
  } else if (card.type === 'decodeStigma') {
    const sIdx = state.hand.findIndex((c) => c.isStigma);
    if (sIdx !== -1) purgeSingleStigma(state, state.hand.splice(sIdx, 1)[0]);
    drawCards(state, card.draw || 1);
    addLog(state, `📜 [${card.name}] 스티그마 정화 & ${card.draw || 1}장 드로우!`);
  } else if (card.type === 'regroup') {
    drawCards(state, card.draw || 2);
    state.mana += card.gainMana || 1;
    addLog(state, `📋 [${card.name}] ${card.draw}장 드로우 & 마나 +${card.gainMana}!`);
  } else if (card.type === 'healHp' && targetHero) {
    const gained = healHeroHp(state, targetHero, card.heal, owner ? owner.id : null);
    if (card.nullify) addStatus(targetHero, 'nullify', card.nullify);
    let cleanseMsg = '';
    if (card.cleanseCount > 0) {
      const removedNames = cleanseDebuffs(targetHero, card.cleanseCount);
      if (removedNames.length > 0) cleanseMsg = ` · 정화(${removedNames.join(', ')})`;
    }
    addLog(state, `💚 ${targetHero.name} 체력 +${gained} 회복${card.nullify ? ` & 🔰절대방어 +${card.nullify}` : ''}${cleanseMsg}!`);
  } else if (card.type === 'healSan' && targetHero) {
    healHeroSan(state, targetHero, card.san);
    if (eff.shield) addHeroShield(state, targetHero, eff.shield);
    addLog(state, `${targetHero.name} 정신 +${card.san}, 보호막 +${eff.shield || 0}`);
  } else if (card.type === 'healSanPurify' && targetHero) {
    const rem = purifyErosion(state, targetHero, card.purify, false);
    healHeroSan(state, targetHero, card.san);
    addLog(state, `🕊️ ${targetHero.name} 정신 +${card.san}, 침식 -${rem} 정화!`);
  } else if (card.type === 'anchorShield' && targetHero) {
    addHeroShield(state, targetHero, eff.shield);
    if (card.nullify) addStatus(targetHero, 'nullify', card.nullify);
    targetHero.panicBoost = Math.max(targetHero.panicBoost || 0, card.panicBoost || 0);
    addLog(state, `⚓ ${targetHero.name} 보호막 +${eff.shield}${card.nullify ? ` & 🔰절대방어 +${card.nullify}` : ''} (패닉 회복률 +${card.panicBoost}%)`);
  } else if (card.type === 'allHeal') {
    state.heroes.forEach((h) => {
      if (!h.alive) return;
      healHeroHp(state, h, card.heal, owner ? owner.id : null);
      healHeroSan(state, h, card.san);
    });
    if (eff.damage > 0) {
      [...state.enemies].forEach((e) => {
        if (e.hp > 0 && !e.immune && state.status === 'playing' && !state.phaseTransitioned) {
          damageEnemy(state, e, eff.damage, { isAoe: true, attackerId: owner ? owner.id : null });
        }
      });
    }
    addLog(state, `🌧️ [${card.name}]${eff.damage > 0 ? ` 모든 적 피해 ${eff.damage} ·` : ''} 모든 아군 체력 +${card.heal}, 정신 +${card.san}!`);
  } else if (card.type === 'counterTaunt' && owner) {
    addHeroShield(state, owner, eff.shield);
    owner.counterDmg = (owner.counterDmg || 0) + (card.counter || 8);
    if (targetEnemy && !targetEnemy.immune) {
      targetEnemy.targetHeroId = owner.id;
      targetEnemy.subTargetHeroId = owner.id;
      targetEnemy.tauntedBy = owner.id;
    }
    addLog(state, `🛡️ ${owner.name} 도발 태세! 보호막 +${eff.shield} & 반격 ${card.counter} 준비!`);
  } else if (card.type === 'penance' && owner) {
    const sIdx = state.hand.findIndex((c) => c.isStigma);
    let purgedStigma = false;
    if (sIdx !== -1) {
      state.hand.splice(sIdx, 1);
      purgedStigma = true;
      addLog(state, `🔥 [${card.name}] 패의 스티그마 1장을 전투에서 임시 소멸!`);
    }
    healHeroHp(state, owner, card.heal, owner.id);
    addHeroShield(state, owner, eff.shield);
    const gotNullify = Boolean(card.nullify && (!card.nullifyIfPurged || purgedStigma));
    if (gotNullify) addStatus(owner, 'nullify', card.nullify);
    addLog(state, `💪 ${owner.name} HP+${card.heal}·보호막+${eff.shield}${gotNullify ? `·🔰절대방어+${card.nullify}` : ''}!`);
  } else if (card.type === 'purifyAttack' && targetHero && targetEnemy) {
    const removed = purifyErosion(state, targetHero, card.purify, false);
    const totalPurifyDmg = scaleDecree((card.baseDamage || 0) + removed * 2);
    addLog(state, `${targetHero.name} 침식 -${removed} 정화!`);
    if (totalPurifyDmg > 0) damageEnemy(state, targetEnemy, totalPurifyDmg, { attackerId: owner ? owner.id : null });
  } else if (card.type === 'shieldSlam' && targetEnemy) {
    const slamDmg = scaleDecree(Math.max(card.minDamage || 6, owner ? owner.shield : 0));
    addLog(state, `🛡️ [${card.name}] 현재 보호막 기반 피해 ${slamDmg}!`);
    damageEnemy(state, targetEnemy, slamDmg, { attackerId: owner ? owner.id : null });
  } else if (card.type === 'rewindClock' && targetEnemy) {
    delayEnemy(state, targetEnemy, card.delay || 2);
    let boosted = 0;
    state.hand.forEach((c) => {
      if (c.chargeMax > 0) {
        c.heldTurns = Math.min(c.chargeMax, (c.heldTurns || 0) + (card.chargeBoost || 1));
        boosted += 1;
      }
    });
    if (boosted > 0) addLog(state, `⚙️ [태엽 역회전] 손패의 [축적] 카드 ${boosted}장 중첩 +${card.chargeBoost || 1}!`);
  } else if (card.type === 'dotDetonate' && targetEnemy) {
    if (eff.damage > 0) {
      damageEnemy(state, targetEnemy, eff.damage, { attackerId: owner ? owner.id : null });
    }
    if (!state.phaseTransitioned && targetEnemy.hp > 0 && !targetEnemy.immune && Array.isArray(card.applyStatuses)) {
      card.applyStatuses.forEach((st) => addStatus(targetEnemy, st.id, st.stacks));
      statusesHandled = true;
    }
    if (!state.phaseTransitioned && targetEnemy.hp > 0 && !targetEnemy.immune) {
      const fired = detonateEnemyDots(state, targetEnemy);
      if (fired && owner && owner.id === 'daniel') advanceAdviceProgress(state, 'daniel', 'alchemy');
      if (!fired) addLog(state, `⚗️ [${card.name}] ${targetEnemy.name}에게 촉발할 출혈·화상이 없습니다.`);
    }
  } else if (card.type === 'elixir' && targetHero) {
    healHeroSan(state, targetHero, card.san || 15);
    const removedNames = card.cleanseAll ? cleanseDebuffs(targetHero, 99) : [];
    state.mana += card.gainMana || 0;
    addLog(
      state,
      `⚗️ [${card.name}] ${targetHero.name} 정신 +${card.san || 15}${removedNames.length ? ` · 해제(${removedNames.join(', ')})` : ''} · 마나 +${card.gainMana || 0}!`
    );
  } else if (card.type === 'markDoubleBuff') {
    state.markDoubleThisTurn = true;
    if (card.draw) drawCards(state, card.draw);
    addLog(state, `🎯 [${card.name}] 이번 턴 표식 부여량 2배${card.draw ? ` & ${card.draw}장 드로우` : ''}!`);
  } else if (card.type === 'fieldAnalysis') {
    if (Array.isArray(card.allEnemyStatuses)) {
      state.enemies.forEach((e) => {
        if (e.hp <= 0 || e.immune) return;
        card.allEnemyStatuses.forEach((st) => addStatus(e, st.id, st.stacks));
      });
    }
    if (card.blindReduce > 0 && state.blindTurns > 0) {
      state.blindTurns = Math.max(0, state.blindTurns - card.blindReduce);
    }
    if (card.draw) drawCards(state, card.draw);
    addLog(state, `🔍 [${card.name}] 모든 적 취약 부여 · 맹목 -${card.blindReduce || 0}턴 · ${card.draw || 0}장 드로우!`);
  } else if (card.type === 'silenceSwiftPunish') {
    state.swiftPunishBlocked = true;
    if (card.draw) drawCards(state, card.draw);
    addLog(state, `🤫 [${card.name}] ${card.draw || 2}장 드로우 & 이번 턴 적 [신속 감시] 무효화!`);
  } else if (card.type === 'salvationNova') {
    const maxSan = state.heroes.reduce((mx, h) => (h.alive ? Math.max(mx, h.san) : mx), 0);
    const bonusDmg = Math.min(card.sanScaleMax || 15, Math.floor(maxSan * (card.sanScalePct || 0.15)));
    const totalNovaDmg = scaleDecree((card.damage || 10) + bonusDmg);
    addLog(state, `🕊️ [${card.name}] 정신력 비례 광역 피해 ${totalNovaDmg} (+${bonusDmg}) & 전원 정신 +${card.allSan || 6}!`);
    [...state.enemies].forEach((e) => {
      if (e.hp > 0 && !e.immune && state.status === 'playing' && !state.phaseTransitioned) {
        damageEnemy(state, e, totalNovaDmg, { isAoe: true, attackerId: owner ? owner.id : null });
      }
    });
    if (!state.phaseTransitioned) {
      state.heroes.forEach((h) => { if (h.alive) healHeroSan(state, h, card.allSan || 6); });
    }
  } else if (card.type === 'bloodOath' && owner) {
    owner.erosion = Math.min(owner.baseMaxSan, owner.erosion + (card.selfErosion || 6));
    owner.counterDmg = (owner.counterDmg || 0) + (card.counter || 10);
    if (card.taunt && targetEnemy && !targetEnemy.immune) {
      targetEnemy.targetHeroId = owner.id;
      targetEnemy.subTargetHeroId = owner.id;
      targetEnemy.tauntedBy = owner.id;
    }
    addLog(state, `🩸 [${card.name}] ${owner.name} 침식 +${card.selfErosion || 6} · 반격 +${card.counter || 10} & 도발!`);
    evaluateMentalState(state, owner);
  } else if (card.type === 'retributionAttack' && targetEnemy) {
    const stacks = owner ? (owner.retributionCount || 0) : 0;
    const bonus = Math.min(card.maxBonus || 18, stacks * (card.perHitBonus || 3));
    const totalRetDmg = scaleDecree((card.damage || 10) + bonus);
    addLog(state, `🔨 [${card.name}] 응보 누적 ${stacks}회 → 피해 ${totalRetDmg} (+${bonus})!`);
    damageEnemy(state, targetEnemy, totalRetDmg, { attackerId: owner ? owner.id : null });
  } else if (card.type === 'burnWick' && targetHero) {
    state.mana += card.gainMana || 2;
    targetHero.erosion = Math.min(targetHero.baseMaxSan, targetHero.erosion + (card.targetErosion || 8));
    addLog(state, `🕯️ [${card.name}] 파티 마나 +${card.gainMana || 2} · ${targetHero.name} 침식 +${card.targetErosion || 8}!`);
    evaluateMentalState(state, targetHero);
  } else if (card.type === 'bloodInk') {
    drawCards(state, card.draw || 3);
    if (card.addTempStigma > 0) injectTempStigma(state, card.addTempStigma, owner || targetHero);
    addLog(state, `✒️ [${card.name}] ${card.draw || 3}장 드로우!`);
  } else if (card.type === 'cleanseOil' && targetHero) {
    if (card.blindReduce > 0 && state.blindTurns > 0) {
      state.blindTurns = Math.max(0, state.blindTurns - card.blindReduce);
    }
    const removedNames = cleanseDebuffs(targetHero, card.cleanseCount || 2);
    addLog(
      state,
      `🪔 [${card.name}] 맹목 -${card.blindReduce || 2}턴${removedNames.length ? ` · ${targetHero.name} 해제(${removedNames.join(', ')})` : ''}!`
    );
  } else if (card.type === 'phalanxBash') {
    const totalShield = state.heroes.reduce((sum, h) => sum + (h.alive ? h.shield : 0), 0);
    const bashDmg = scaleDecree(Math.max(card.minDamage || 6, Math.floor(totalShield * (card.ratio || 0.5))));
    addLog(state, `🛡️ [${card.name}] 파티 보호막 합(${totalShield}) → 모든 적 피해 ${bashDmg}!`);
    [...state.enemies].forEach((e) => {
      if (e.hp > 0 && !e.immune && state.status === 'playing' && !state.phaseTransitioned) {
        damageEnemy(state, e, bashDmg, { isAoe: true, attackerId: owner ? owner.id : null });
      }
    });
  } else if (card.type === 'retainGuard') {
    const sh = scaleDecree(Math.max(1, retainCountBeforePlay) * (card.shieldPerRetain || 3));
    state.heroes.forEach((h) => addHeroShield(state, h, sh));
    addLog(state, `📌 [${card.name}] 보존 ${retainCountBeforePlay}장 → 모든 아군 보호막 +${sh}!`);
  }

  if (!state.phaseTransitioned && !statusesHandled && targetEnemy && targetEnemy.hp > 0 && !targetEnemy.immune) {
    const listToApply = [];
    if (card.applyStatus) listToApply.push(card.applyStatus);
    if (Array.isArray(card.applyStatuses)) listToApply.push(...card.applyStatuses);

    listToApply.forEach((st) => {
      if (targetEnemy.hp <= 0 || state.phaseTransitioned) return;
      if (st.id === 'stun') {
        pendingStuns.push({ enemy: targetEnemy, stacks: st.stacks });
      } else {
        addStatus(targetEnemy, st.id, st.stacks);
        const meta = STATUS_META[st.id];
        if (meta) {
          pushFx(state, 'enemy', targetEnemy.uid, `${meta.icon}${meta.name}+${st.stacks}`, 'san-dmg');
          addLog(state, `${meta.icon} ${targetEnemy.name}에게 [${meta.name} ${st.stacks}] 부여!`);
        }
      }
    });
  }
  if (!state.phaseTransitioned && card.selfStatus && owner && owner.alive) {
    addStatus(owner, card.selfStatus.id, card.selfStatus.stacks);
  }

  if (!state.phaseTransitioned) {
    triggerRelicHook(state, 'onCardPlay', getRelicApi(), { card, owner });
  }

  if (owner && !card.isAdvice) {
    if (owner.id === 'seraphina' && ['healHp', 'healSanPurify', 'allHeal', 'smiteHeal'].includes(card.type)) {
      advanceAdviceProgress(state, 'seraphina', 'heal');
    } else if (owner.id === 'daniel' && card.type === 'purifyAttack') {
      advanceAdviceProgress(state, 'daniel', 'alchemy');
    } else if (owner.id === 'garen' && card.shieldDouble) {
      advanceAdviceProgress(state, 'garen', 'bruiser');
    } else if (owner.id === 'kain' && kainActionProgressed) {
      advanceAdviceProgress(state, 'kain', 'combo');
    }
  }

  if (card.isDeepTrauma && !card.traumaUnlocked && owner) {
    advanceDeepTraumaProgress(state, card, owner);
  }

  if (state.phaseTransitioned) {
    state.phaseTransitioned = false;
    return;
  }

  if (state.status !== 'playing' || checkVictory(state)) return;

  if (isSwift) {
    triggerSwiftPunish(state);
    flushPendingStuns(state, pendingStuns);
  } else {
    const stunInterruptUids = new Set(
      pendingStuns
        .filter(({ enemy }) => enemy && enemy.hp > 0 && !enemy.immune && !isEnemyStunImmune(enemy))
        .map(({ enemy }) => enemy.uid)
    );
    tickEnemyCounts(state, stunInterruptUids);
    flushPendingStuns(state, pendingStuns);
  }
}

export function playGloriaCard(state, cardId) {
  if (state.status !== 'playing') return;
  if (state.gloriaSealed) {
    addLog(state, '⛓️ 글로리아 지휘 슬롯이 봉인되어 있습니다! (전멸기 파훼로 해제)');
    return;
  }
  const card = state.gloriaCards.find((c) => c.id === cardId);
  if (!card) return;

  const used = card.limitType === 'turn'
    ? (state.gloriaUsedTurn[cardId] || 0)
    : card.limitType === 'combat'
    ? (state.gloriaUsedCombat[cardId] || 0)
    : 0;
  if (used >= card.limitMax || state.hope < card.cost) return;

  const targetHero = state.heroes.find((h) => h.id === state.selectedHeroId && h.alive);

  if (cardId === 'burn') {
    const hasStigma = state.hand.some((c) => c.isStigma);
    const hasBlind = (state.blindTurns || 0) > 0;
    const hasStun = Boolean(targetHero && getStatus(targetHero, 'stun') > 0);
    if (!hasStigma && !hasBlind && !hasStun) {
      addLog(state, '정화할 스티그마·맹목·선택 아군 기절이 없습니다.');
      return;
    }
  }
  if (['ember', 'guide', 'conviction', 'light'].includes(cardId) && !targetHero) {
    addLog(state, '대상이 될 생존 영웅을 선택하세요.');
    return;
  }

  state.hope -= card.cost;
  if (card.limitType === 'turn') state.gloriaUsedTurn[cardId] = used + 1;
  else if (card.limitType === 'combat') state.gloriaUsedCombat[cardId] = used + 1;

  if (cardId === 'ember') {
    addHeroShield(state, targetHero, 10);
    targetHero.emberBuff = true;
    const removedNames = cleanseDebuffs(targetHero, 1, ['stun']);
    addLog(
      state,
      `🔥 [꺼지지 않는 불씨] ${targetHero.name} 보호막 +10${removedNames.length ? ` · ${removedNames[0]} 해제` : ''}!`
    );
  } else if (cardId === 'dawn') {
    addLog(state, '🔥 [여명] 모든 적 카운트 +1!');
    state.enemies.forEach((e) => delayEnemy(state, e, 1));
  } else if (cardId === 'burn') {
    const notes = [];
    const stigmas = state.hand.filter((c) => c.isStigma);
    if (stigmas.length > 0) {
      state.hand = state.hand.filter((c) => !c.isStigma);
      stigmas.forEach((s) => purgeSingleStigma(state, s));
      drawCards(state, stigmas.length);
      notes.push(`스티그마 ${stigmas.length}장 정화 & ${stigmas.length}장 드로우`);
    }
    if ((state.blindTurns || 0) > 0) {
      state.blindTurns = 0;
      notes.push('필드 [맹목] 해제');
    }
    if (targetHero && getStatus(targetHero, 'stun') > 0) {
      addStatus(targetHero, 'stun', -1);
      const left = getStatus(targetHero, 'stun');
      pushFx(state, 'hero', targetHero.id, left > 0 ? `💫기절${left}` : '✨기절해제', 'shield');
      notes.push(`${targetHero.name} 기절 -1`);
    }
    addLog(state, `🔥 [어둠 태우기] ${notes.join(' · ')}!`);
  } else if (cardId === 'guide') {
    if (state.drawPile.length === 0 && state.discardPile.length > 0) {
      state.drawPile = shuffle(state.discardPile);
      state.discardPile = [];
    }
    const idx = state.drawPile.findIndex((c) => c.ownerHeroId === targetHero.id);
    if (idx !== -1 && state.hand.length < 10) {
      const pulled = state.drawPile.splice(idx, 1)[0];
      pulled.heldTurns = 0;
      state.hand.push(pulled);
      drawCards(state, 1);
    } else drawCards(state, 2);
    addLog(state, `🔥 [길잡이의 인솔] ${targetHero.name} 카드 우선 탐색 + 드로우 (총 2장)!`);
  } else if (cardId === 'decree') {
    state.decreeActive = true;
    addLog(state, '🔥 [황녀의 칙령] 다음 스킬 비용 -2 · [신속] · 피해/보호막 +25%!');
  } else if (cardId === 'conviction') {
    if (targetHero.isPanicked) {
      targetHero.isPanicked = false;
      targetHero.panicFails = 0;
      targetHero.san = Math.min(getEffectiveMaxSan(targetHero), Math.max(targetHero.san, 35));
      addLog(state, `🔥 [꺾이지 않는 신념] ${targetHero.name} 패닉 해제 & 정신 ${targetHero.san}!`);
    } else {
      state.turnCritBonus += 25;
      if (targetHero.fidesAwakened) {
        targetHero.fidesCd = Math.max(0, targetHero.fidesCd - 1);
        addLog(state, `🔥 [꺾이지 않는 신념] ${targetHero.name} 피데스 쿨 -1 & 이번 턴 치명타 +25%!`);
      } else {
        addHeroFidesProgress(state, targetHero, 2, '꺾이지 않는 신념');
        addLog(state, `🔥 [꺾이지 않는 신념] ${targetHero.name} 각성 +2 & 이번 턴 치명타 +25%!`);
      }
    }
  } else if (cardId === 'light') {
    const removed = purifyErosion(state, targetHero, 15, true);
    healHeroSan(state, targetHero, 35);
    targetHero.erosionImmune = true;
    addLog(state, `🔥 [이끄는 빛] ${targetHero.name} 정신 +35 · 침식 -${removed}(임계무시) & 이번 턴 침식 면역!`);
  } else if (cardId === 'lantern') {
    state.heroes.forEach((h) => {
      if (!h.alive) return;
      addStatus(h, 'nullify', 1);
      h.lanternErosionHalf = true;
      healHeroSan(state, h, 12);
    });
    addLog(state, '🔥 [흑염의 등불] 전원 [절대방어 1] · 정신 +12 & 피격 침식 -50%!');
  }
}

export function useFides(state, heroId) {
  if (state.status !== 'playing') return;
  const hero = state.heroes.find((h) => h.id === heroId && h.alive);
  if (!hero || !hero.fidesAwakened || hero.fidesCd > 0) return;

  const sanCost = state.arachne.includes('will_3') ? 0 : hero.fides.sanCost;
  if (hero.san < sanCost) return;

  const targetEnemy = state.enemies.find((e) => e.uid === state.selectedEnemyUid && e.hp > 0);
  if (['laila', 'kain', 'garen'].includes(hero.id) && (!targetEnemy || targetEnemy.immune)) {
    addLog(state, '🛡️ 면역 상태인 적에게는 단일 피데스를 사용할 수 없습니다!');
    return;
  }

  state.phaseTransitioned = false;
  hero.san -= sanCost;
  hero.fidesCd = hero.fides.maxCd;
  addLog(state, `🌟 ${hero.name} 피데스 [${hero.fides.name}] 발동! (정신 -${sanCost})`);
  pushPose(state, 'hero', hero.id, 'attack');

  const pendingStuns = [];

  if (hero.id === 'laila' && targetEnemy) {
    const res = damageEnemy(state, targetEnemy, 28, { ignoreShield: true, attackerId: 'laila' });
    if (res && res.killed) hero.fidesCd = Math.max(0, hero.fidesCd - 2);
  } else if (hero.id === 'joel') {
    state.heroes.forEach((h) => {
      if (h.alive) {
        addHeroShield(state, h, 16);
        addStatus(h, 'nullify', 1);
      }
    });
    state.enemies.forEach((e) => {
      if (e.hp > 0 && !e.immune) {
        e.targetHeroId = hero.id;
        e.subTargetHeroId = hero.id;
        e.tauntedBy = hero.id;
      }
    });
    hero.counterDmg = (hero.counterDmg || 0) + 10;
    hero.fidesErosionHalf = true;
  } else if (hero.id === 'ella') {
    state.enemies.forEach((e) => {
      delayEnemy(state, e, 2);
      if (e.hp > 0 && !e.immune && !state.phaseTransitioned) {
        pendingStuns.push({ enemy: e, stacks: 1 });
      }
    });
    state.heroes.forEach((h) => addHeroShield(state, h, 10));
    drawCards(state, 2);
  } else if (hero.id === 'daniel') {
    [...state.enemies].forEach((e) => {
      if (e.hp > 0 && !e.immune && !state.phaseTransitioned) {
        e.shield = 0;
        damageEnemy(state, e, 18, { isAoe: true, attackerId: 'daniel' });
      }
    });
  } else if (hero.id === 'kain' && targetEnemy) {
    addStatus(hero, 'evade', 1);
    let stripped = 0;
    let landed = 0;
    for (let i = 0; i < 5; i++) {
      if (targetEnemy.hp <= 0 || targetEnemy.immune || state.status !== 'playing' || state.phaseTransitioned) break;
      const res = damageEnemy(state, targetEnemy, 2, {
        attackerId: 'kain',
        keepMark: true,
        hitIndex: i,
        totalHits: 5,
      });
      if (res) {
        stripped += res.stripped || 0;
        if (res.landed) landed += 1;
      }
    }
    if (targetEnemy.hp > 0 && !targetEnemy.immune && !state.phaseTransitioned) {
      addStatus(targetEnemy, 'vulnerable', 2);
      const added = addEnemyMark(state, targetEnemy, 10);
      if (stripped === 0 && landed >= 3) triggerKainMultiMark(state, targetEnemy);
      addLog(state, `🌟 [무명의 난무] ${targetEnemy.name} [취약 2] · 표식 +${added} (현재 +${targetEnemy.markedBonus}) & 카인 [회피 1]!`);
    }
  } else if (hero.id === 'ria') {
    drawCards(state, 3);
    state.allSwiftThisTurn = true;
    state.enemies.forEach((e) => delayEnemy(state, e, 1));
    addLog(state, '🌟 3장 드로우 + 이번 턴 모든 패 [신속] + 적 카운트 +1!');
  } else if (hero.id === 'seraphina') {
    state.heroes.forEach((h) => {
      if (!h.alive) return;
      purifyErosion(state, h, 12, true);
      healHeroHp(state, h, 18, 'seraphina');
      healHeroSan(state, h, 18);
    });
    addLog(state, '🌟 전원 체력 +18, 정신 +18, 침식 -12 (임계점 무시)!');
  } else if (hero.id === 'garen' && targetEnemy) {
    const bonus = Math.min(15, Math.floor(hero.erosion * 0.5));
    addHeroShield(state, hero, 14);
    addStatus(hero, 'nullify', 1);
    damageEnemy(state, targetEnemy, 20 + bonus, { attackerId: 'garen' });
    addLog(state, `🌟 가렌 보호막 +14·절대방어 +1 & 침식 비례 추뎀 +${bonus}!`);
  }

  evaluateMentalState(state, hero, state.phaseTransitioned);
  if (state.phaseTransitioned) {
    state.phaseTransitioned = false;
    return;
  }
  if (state.status !== 'playing' || checkVictory(state)) return;

  if (!hero.fides.swift) {
    const stunInterruptUids = new Set(
      pendingStuns
        .filter(({ enemy }) => enemy && enemy.hp > 0 && !enemy.immune && !isEnemyStunImmune(enemy))
        .map(({ enemy }) => enemy.uid)
    );
    tickEnemyCounts(state, stunInterruptUids);
  }
  flushPendingStuns(state, pendingStuns);
}

function applyEnemyHitToHero(state, enemy, target, intent, skipPunish = false) {
  if (!target || !target.alive || !enemy || enemy.hp <= 0 || state.status !== 'playing') return false;

  const isAoe = Boolean(intent.aoe);
  const hasDamage = (intent.damage || 0) > 0;
  const hits = hasDamage ? Math.max(1, intent.hits || 1) : 1;

  let connectedHits = 0;
  let totalHpDamage = 0;
  let evadedCount = 0;
  let nullifiedCount = 0;
  let aoeHalvedCount = 0;

  pushPose(state, 'enemy', enemy.uid, 'attack');

  for (let i = 0; i < hits; i++) {
    if (!target.alive || enemy.hp <= 0 || state.status !== 'playing') break;

    const hasEvade = getStatus(target, 'evade') > 0;
    const hasNullify = getStatus(target, 'nullify') > 0;

    if (!isAoe) {
      if (hasEvade) {
        addStatus(target, 'evade', -1);
        evadedCount += 1;
        pushFx(state, 'hero', target.id, '💨회피!', 'shield', false);
        triggerRelicHook(state, 'onHeroEvade', getRelicApi(), { hero: target, enemy });
        if (checkVictory(state) || enemy.hp <= 0 || state.phaseTransitioned) break;
        continue;
      }
      if (hasNullify) {
        addStatus(target, 'nullify', -1);
        nullifiedCount += 1;
        pushFx(state, 'hero', target.id, '🔰절대방어!', 'awaken', false);
        continue;
      }
    } else if (hasNullify) {
      addStatus(target, 'nullify', -1);
      nullifiedCount += 1;
      pushFx(state, 'hero', target.id, '🔰절대방어!', 'awaken', false);
      continue;
    }

    connectedHits += 1;

    // 인과율의 천칭 등 보호막 비율 파쇄 (명중 시 최초 1회, 피해 계산 전 파쇄)
    if (intent.shieldBreakRatio > 0 && connectedHits === 1 && target.shield > 0) {
      const broken = Math.ceil(target.shield * intent.shieldBreakRatio);
      target.shield = Math.max(0, target.shield - broken);
      pushFx(state, 'hero', target.id, `💔방벽-${broken}`, 'san-dmg', true);
      addLog(state, `⚖️ [${intent.name}] ${target.name} 보호막 50% 파쇄(-${broken})!`);
    }

    let expectedDmg = calcExpectedEnemyDamage(state, enemy, target, intent, i);

    if (isAoe && hasEvade && expectedDmg > 0) {
      addStatus(target, 'evade', -1);
      expectedDmg = Math.floor(expectedDmg * 0.5);
      aoeHalvedCount += 1;
      pushFx(state, 'hero', target.id, '💨피해반감', 'shield', false);
      triggerRelicHook(state, 'onHeroEvade', getRelicApi(), { hero: target, enemy });
      if (checkVictory(state) || enemy.hp <= 0 || state.phaseTransitioned) break;
    }

    let hpDamage = expectedDmg;
    if (target.shield > 0 && hpDamage > 0) {
      const blocked = Math.min(target.shield, hpDamage);
      target.shield -= blocked;
      hpDamage -= blocked;
    }

    if (expectedDmg > 0 && hpDamage === 0) {
      pushFx(state, 'hero', target.id, hits > 1 ? '🛡️방어' : '🛡️완전방어', 'shield', false);
      continue;
    }

    if (hpDamage > 0) {
      const wouldHitZero = target.isNearDeath || target.hp - hpDamage <= 0;
      if (wouldHitZero && state.arachne.includes('fight_3') && state.run.fightT3Cd === 0) {
        state.run.fightT3Cd = 5;
        target.isNearDeath = false;
        target.hp = Math.max(target.hp, Math.round(target.maxHp * 0.5));
        addLog(state, `🔥 [투지 T3] ${target.name} 치명타 무효 & 체력 50% 회복!`);
        pushFx(state, 'hero', target.id, '🔥불굴', 'awaken', true);
      } else if (target.isNearDeath) {
        const chance = Math.max(0, Math.min(100, target.san));
        if (Math.random() * 100 < chance) {
          target.san = Math.max(0, target.san - 30);
          addLog(state, `⚡ ${target.name} 빈사 생존! (${chance}%) 정신 -30`);
          pushFx(state, 'hero', target.id, '⚡빈사생존', 'awaken', true);
          addHeroFidesProgress(state, target, 7, '빈사 극한 생존');
        } else {
          addLog(state, `👹 ${enemy.name} [${intent.name}] → ${target.name} HP-${hpDamage} (빈사 생존 실패 ${chance}%)`);
          pushPose(state, 'hero', target.id, 'hit');
          pushFx(state, 'hero', target.id, `-${hpDamage}`, 'dmg', true);
          eliminateHero(state, target, 'dead', skipPunish);
          return true;
        }
      } else {
        target.hp = Math.max(0, target.hp - hpDamage);
        totalHpDamage += hpDamage;
        pushFx(state, 'hero', target.id, `-${hpDamage}`, 'dmg', true);
        if (target.hp === 0) {
          target.isNearDeath = true;
          addLog(state, `⚠️ ${target.name} [빈사] 돌입!`);
        }
      }
    }
  }

  if (connectedHits === 0) {
    const dodgeNotes = [];
    if (evadedCount > 0) dodgeNotes.push(`💨회피 ${evadedCount}`);
    if (nullifiedCount > 0) dodgeNotes.push(`🔰절대방어 ${nullifiedCount}`);
    if (dodgeNotes.length > 0) {
      addLog(state, `${dodgeNotes.join(' · ')}! ${target.name}, ${enemy.name}의 [${intent.name}] 완전 무효!`);
    }
    return false;
  }

  if (!target.alive || state.status !== 'playing') return true;

  if (target.id === 'garen') {
    target.retributionCount = (target.retributionCount || 0) + 1;
  }

  const perfectBlock = hasDamage && totalHpDamage === 0;
  let finalErosion = 0;
  if (target.erosionImmune || (perfectBlock && target.lanternErosionHalf)) {
    finalErosion = 0;
  } else {
    let mult = (perfectBlock ? 0.5 : 1) * state.erosionMult;
    if (target.fidesErosionHalf) mult *= 0.5;
    if (target.lanternErosionHalf) mult *= 0.5;
    if (state.arachne.includes('diag_se_2')) mult *= 0.85;
    finalErosion = Math.floor((intent.erosion || 0) * mult);
  }

  const hitByTaunted = enemy.tauntedBy === 'joel';
  if (target.id === 'joel' && (perfectBlock || hitByTaunted) && (state.joelPassiveCountThisTurn || 0) < 2) {
    state.joelPassiveCountThisTurn = (state.joelPassiveCountThisTurn || 0) + 1;
    state.hope = Math.min(state.maxHope, state.hope + 1);
    healHeroSan(state, target, 4, 'joel_passive');
    advanceAdviceProgress(state, 'joel', 'perfectBlock');
  }
  if (perfectBlock && target.emberBuff) {
    target.emberBuff = false;
    state.hope = Math.min(state.maxHope, state.hope + 1);
  }

  const sanDmgRaw = intent.sanDamage || 0;
  const finalSanDmg = sanDmgRaw > 0
    ? (state.arachne.includes('will_1B') ? Math.max(1, sanDmgRaw - 5) : sanDmgRaw)
    : 0;

  if (intent.applyStatus && target.alive) {
    addStatus(target, intent.applyStatus.id, intent.applyStatus.stacks);
    const meta = STATUS_META[intent.applyStatus.id];
    if (meta) pushFx(state, 'hero', target.id, `${meta.icon}${meta.name}+${intent.applyStatus.stacks}`, 'san-dmg');
  }

  target.erosion = Math.min(target.baseMaxSan, target.erosion + finalErosion);
  target.san = Math.max(0, target.san - finalSanDmg);

  if (finalErosion > 0) {
    const garen = state.heroes.find((h) => h.id === 'garen' && h.alive);
    if (garen && garen.garenSpirit < 2) garen.garenSpirit += 1;
  }

  if (!isAoe) {
    const dodgeExtra = [];
    if (evadedCount > 0) dodgeExtra.push(`회피${evadedCount}`);
    if (nullifiedCount > 0) dodgeExtra.push(`절대방어${nullifiedCount}`);
    const extraStr = dodgeExtra.length > 0 ? ` [${dodgeExtra.join('/')}]` : '';
    addLog(
      state,
      `👹 ${enemy.name} [${intent.name}]${extraStr} → ${target.name} ` +
        (perfectBlock ? `🛡️완전방어(침식+${finalErosion})` : `HP-${totalHpDamage} 정신-${finalSanDmg} 침식+${finalErosion}`)
    );
  } else if (aoeHalvedCount > 0) {
    addLog(state, `💨 ${target.name} [회피]로 광역 피해 50% 반감! (남은 회피 ${getStatus(target, 'evade')})`);
  }

  if (totalHpDamage === 0 && finalSanDmg > 0) {
    pushFx(state, 'hero', target.id, `🧠-${finalSanDmg}`, 'san-dmg', true);
  }
  if (!perfectBlock && (totalHpDamage > 0 || finalSanDmg > 0)) {
    pushPose(state, 'hero', target.id, 'hit');
  }

  if (target.counterDmg > 0 && enemy.hp > 0 && !enemy.immune) {
    const counterTotal = target.counterDmg + (state.arachne.includes('diag_nw_2') ? 2 : 0);
    addLog(state, `⚡ ${target.name} 반격 발동! ${enemy.name}에게 피해 ${counterTotal}`);
    damageEnemy(state, enemy, counterTotal, { attackerId: target.id });
    if (target.id === 'garen') {
      target.retributionCount = (target.retributionCount || 0) + 1;
      advanceAdviceProgress(state, 'garen', 'bruiser');
    }
    if (checkVictory(state) || state.status !== 'playing') return true;
  }

  evaluateMentalState(state, target, skipPunish || state.phaseTransitioned);
  return true;
}

function executeEnemyAction(state, enemy, isSub = false) {
  if (!enemy || enemy.hp <= 0 || enemy.immune) return;
  if (isSub) {
    if (!enemy.subIntent || enemy.subActedThisTurn) return;
  } else {
    if (!enemy.isChant && enemy.actedThisTurn) return;
  }

  const intent = isSub ? (enemy.subIntent || {}) : (enemy.intent || {});
  const hasOffense =
    (intent.damage || 0) > 0 ||
    (intent.sanDamage || 0) > 0 ||
    (intent.erosion || 0) > 0 ||
    Boolean(intent.applyStatus) ||
    (intent.applyBlind || 0) > 0;

  let anyHitConnected = false;

  if (hasOffense) {
    if (intent.aoe) {
      addLog(state, `💥 ${enemy.name}${isSub ? ' [권능]' : ''}의 광역기 [${intent.name}] 발동!`);
      state.heroes.forEach((h) => {
        if (state.status === 'playing' && !state.phaseTransitioned && enemy.hp > 0 && h.alive) {
          if (applyEnemyHitToHero(state, enemy, h, intent)) anyHitConnected = true;
        }
      });
    } else {
      let target = null;
      if (intent.targetHighestShield && !enemy.tauntedBy) {
        target = getHighestShieldHero(state, enemy.targetHeroId);
      } else {
        const tid = isSub ? (enemy.tauntedBy || enemy.subTargetHeroId) : enemy.targetHeroId;
        target = state.heroes.find((h) => h.id === tid && h.alive);
      }
      if (!target) target = state.heroes.find((h) => h.alive);
      if (target && enemy.hp > 0) {
        anyHitConnected = Boolean(applyEnemyHitToHero(state, enemy, target, intent));
      }
    }
  }

  if (enemy.hp <= 0 || state.phaseTransitioned || state.status !== 'playing') return;

  // 솔로몬 3페이즈 2주기 [질서의 심문]: 패에 남은 스티그마 1장당 힘 +1 & 전원 침식 +4
  if (intent.isInquisition) {
    const handStigmas = state.hand.filter((c) => c.isStigma).length;
    if (handStigmas > 0) {
      addStatus(enemy, 'power', handStigmas);
      pushFx(state, 'enemy', enemy.uid, `💪힘+${handStigmas}`, 'awaken', true);
      state.heroes.forEach((h) => {
        if (!h.alive || h.erosionImmune || state.status !== 'playing') return;
        let eroMult = state.erosionMult || 1;
        if (h.fidesErosionHalf) eroMult *= 0.5;
        if (h.lanternErosionHalf) eroMult *= 0.5;
        if (state.arachne.includes('diag_se_2')) eroMult *= 0.85;
        const addEro = Math.floor(handStigmas * 4 * eroMult);
        if (addEro > 0) {
          h.erosion = Math.min(h.baseMaxSan, h.erosion + addEro);
          pushFx(state, 'hero', h.id, `🟣침식+${addEro}`, 'san-dmg', true);
          evaluateMentalState(state, h);
        }
      });
      addLog(state, `⚖️ [질서의 심문!] 패의 미정화 낙인 ${handStigmas}장 적발 → 솔로몬 힘 +${handStigmas} & 전원 침식 증가!`);
    } else {
      addLog(state, '✨ [질서의 심문] 패에 남은 낙인이 없어 추가 처벌이 발동하지 않았습니다!');
    }
  }

  if (state.status !== 'playing') return;

  if (intent.drainHope > 0 && state.hope > 0) {
    const drained = Math.min(state.hope, intent.drainHope);
    state.hope -= drained;
    addLog(state, `⛓️ [${intent.name}] 글로리아 희망 -${drained}!`);
  }

  if (intent.applyBlind > 0) {
    if (anyHitConnected) {
      const addBlind = Math.max(2, intent.applyBlind);
      state.blindTurns = Math.min(4, (state.blindTurns || 0) + addBlind);
      addLog(state, `🕶️ [맹목 +${addBlind} → ${state.blindTurns}턴] 패의 일반 카드 정보와 비용이 가려졌습니다!`);
    } else {
      addLog(state, `🛡️ ${enemy.name}의 [${intent.name}] 완전 방어로 🕶️[맹목] 무효화!`);
    }
  }

  const buffNotes = [];
  if (intent.selfShield > 0) {
    enemy.shield += intent.selfShield;
    pushFx(state, 'enemy', enemy.uid, `🛡️+${intent.selfShield}`, 'shield');
    buffNotes.push(`보호막 +${intent.selfShield}`);
  }
  if (intent.healSelf > 0) {
    const before = enemy.hp;
    enemy.hp = Math.min(enemy.maxHp, enemy.hp + intent.healSelf);
    const healed = enemy.hp - before;
    if (healed > 0) {
      pushFx(state, 'enemy', enemy.uid, `+${healed}`, 'heal');
      buffNotes.push(`체력 +${healed}`);
    }
  }
  if (intent.selfStatus) {
    addStatus(enemy, intent.selfStatus.id, intent.selfStatus.stacks);
    const m = STATUS_META[intent.selfStatus.id];
    buffNotes.push(`${m ? m.name : intent.selfStatus.id} +${intent.selfStatus.stacks}`);
  }

  const allyNotes = [];
  const otherAllies = state.enemies.filter((e) => e.uid !== enemy.uid && e.hp > 0 && !e.immune);
  const supportTargets = otherAllies.length > 0 ? otherAllies : [enemy];

  if (intent.allyShield > 0) {
    supportTargets.forEach((a) => {
      a.shield += intent.allyShield;
      pushFx(state, 'enemy', a.uid, `🛡️+${intent.allyShield}`, 'shield');
    });
    allyNotes.push(`${otherAllies.length > 0 ? '아군' : '자신'} 보호막 +${intent.allyShield}`);
  }
  if (intent.allyStatus) {
    supportTargets.forEach((a) => addStatus(a, intent.allyStatus.id, intent.allyStatus.stacks));
    const m = STATUS_META[intent.allyStatus.id];
    allyNotes.push(`${otherAllies.length > 0 ? '아군' : '자신'} ${m ? m.name : intent.allyStatus.id} +${intent.allyStatus.stacks}`);
  }
  if (intent.allyHaste > 0 && otherAllies.length > 0) {
    const hasted = [];
    otherAllies.forEach((a) => {
      if (getStatus(a, 'stun') === 0 && (a.isChant || !a.actedThisTurn) && a.count > 1) {
        const before = a.count;
        a.count = Math.max(1, a.count - intent.allyHaste);
        if (a.count < before) {
          pushFx(state, 'enemy', a.uid, `⚡가속-${before - a.count}`, 'awaken');
          hasted.push(`${a.name}(${a.count})`);
        }
      }
    });
    if (hasted.length > 0) allyNotes.push(`행동 가속 → ${hasted.join(', ')}`);
  }

  if (allyNotes.length > 0) {
    addLog(state, `📣 ${enemy.name} [${intent.name}] 지원! (${[...buffNotes, ...allyNotes].join(', ')})`);
  } else if (buffNotes.length > 0 && !hasOffense) {
    addLog(state, `👹 ${enemy.name}${isSub ? ' [권능]' : ''} [${intent.name}] 발동! (${buffNotes.join(', ')})`);
  }

  if (intent.injectSolomonStigma && state.status === 'playing') {
    injectSolomonStigma(state, intent.injectSolomonStigma);
  }
  if (intent.injectStigma && state.status === 'playing') {
    injectTempStigma(state, intent.injectStigma);
  }

  if (isSub) {
    enemy.subActedThisTurn = true;
    enemy.subCount = 0;
    return;
  }

  if (enemy.id === 'solomon' && enemy.phase === 3) {
    if (enemy.isAnnihilation) {
      enemy.isAnnihilation = false;
      enemy.isChant = false;
    }
    enemy.actedThisTurn = true;
    enemy.count = 0;
  } else if (enemy.isChant) {
    if (enemy.skills && enemy.skills.length > 1) {
      pickWeightedIntent(enemy);
      if (!enemy.isChant) {
        enemy.actedThisTurn = true;
        enemy.count = 0;
      }
    } else {
      enemy.count = enemy.maxCount;
    }
  } else {
    enemy.actedThisTurn = true;
    enemy.count = 0;
  }
}

export function endTurn(state) {
  if (state.status !== 'playing') return;
  state.phaseTransitioned = false;

  const halfCurse = state.arachne.includes('memory_2B');
  state.hand.forEach((c) => {
    if (!c.isStigma || state.status !== 'playing') return;
    const owner = state.heroes.find((h) => h.id === c.ownerHeroId && h.alive);
    if (!owner) return;
    const cHp = halfCurse ? Math.floor(c.curseHp * 0.5) : c.curseHp;
    const cSan = halfCurse ? Math.floor(c.curseSan * 0.5) : c.curseSan;
    if (owner.hp > 0) owner.hp = Math.max(1, owner.hp - cHp);
    owner.san = Math.max(0, owner.san - cSan);
    addLog(state, `🩸 [${c.name} 저주] ${owner.name} HP-${cHp}, 정신-${cSan}!`);
    evaluateMentalState(state, owner);
  });
  if (state.status !== 'playing') return;

  if (state.arachne.includes('will_2B')) state.hope = Math.min(state.maxHope, state.hope + 1);
  triggerRelicHook(state, 'onTurnEnd', getRelicApi());
  if (state.status !== 'playing') return;

  // 적 턴 종료 행동 (주 행동 + 권능 서브)
  [...state.enemies].forEach((e) => {
    if (state.status !== 'playing' || state.phaseTransitioned || e.hp <= 0 || e.immune) return;
    if (getStatus(e, 'stun') > 0) {
      const extraReduce = (e.passives || []).reduce(
        (sum, p) => sum + (p.type === 'stunResist' ? (p.value || 1) : 0),
        0
      );
      const totalReduce = 1 + extraReduce;
      addStatus(e, 'stun', -totalReduce);
      const left = getStatus(e, 'stun');
      addLog(
        state,
        left > 0
          ? `💫 ${e.name} 기절로 행동 불가! (기절 -${totalReduce} → 남은 ${left})`
          : `💫 ${e.name} 기절 해제! (이번 턴 행동 스킵)`
      );
      pushFx(state, 'enemy', e.uid, left > 0 ? `💫기절${left}` : '💫해제', 'shield');
      return;
    }
    if (e.isChant) {
      e.count -= 1;
      if (e.count <= 0 && e.hp > 0) executeEnemyAction(state, e, false);
    } else if (!e.actedThisTurn) {
      executeEnemyAction(state, e, false);
    }
    if (state.status !== 'playing' || state.phaseTransitioned || e.hp <= 0 || e.immune) return;
    if (e.subIntent && !e.subActedThisTurn) {
      executeEnemyAction(state, e, true);
    }
  });
  if (state.phaseTransitioned) {
    state.phaseTransitioned = false;
    return;
  }
  if (state.status !== 'playing') return;

  state.enemies.forEach((e) => {
    if (e.hp <= 0 || e.immune) return;
    (e.passives || []).forEach((p) => {
      if (p.type === 'enragePower') {
        addStatus(e, 'power', p.value);
        addLog(state, `💪 [${p.name}] ${e.name} 힘 +${p.value}!`);
      } else if (p.type === 'regenSelf') {
        const before = e.hp;
        e.hp = Math.min(e.maxHp, e.hp + p.value);
        const healed = e.hp - before;
        if (healed > 0) {
          pushFx(state, 'enemy', e.uid, `+${healed}`, 'heal');
          addLog(state, `💚 [${p.name}] ${e.name} 체력 +${healed} 회복!`);
        }
      }
    });
  });

  [...state.enemies].forEach((e) => {
    if (state.status !== 'playing' || state.phaseTransitioned || e.hp <= 0 || e.immune) return;
    tickEntityStatuses(e, {
      onDamage: (target, dmg, label, ignoreShield) => {
        damageEnemy(state, target, dmg, { ignoreShield, isDot: true, dotLabel: label });
      },
    });
  });
  if (state.phaseTransitioned) {
    state.phaseTransitioned = false;
    return;
  }
  if (checkVictory(state)) return;

  // [절대자의 육신] 턴 종료 시 출혈·취약·약화 및 미소모 표식 절반(올림) 정화 (화상은 기본 반감 유지)
  state.enemies.forEach((e) => {
    if (e.hp <= 0 || e.immune) return;
    if (!(e.passives || []).some((p) => p.type === 'absoluteBody')) return;
    const purged = [];
    ['bleed', 'vulnerable', 'weak'].forEach((stId) => {
      const cur = getStatus(e, stId);
      if (cur > 0) {
        const rem = Math.ceil(cur / 2);
        addStatus(e, stId, -rem);
        purged.push(`${STATUS_META[stId].name}-${rem}`);
      }
    });
    if (e.markedBonus > 0) {
      const rem = Math.ceil(e.markedBonus / 2);
      e.markedBonus = Math.max(0, e.markedBonus - rem);
      purged.push(`표식-${rem}`);
    }
    if (purged.length > 0) {
      pushFx(state, 'enemy', e.uid, '✨절대정화', 'shield');
      addLog(state, `👑 [절대자의 육신] ${e.name} 절반 정화 (${purged.join(', ')})`);
    }
  });

  // 아군 상태이상 도트 정산 + 아군 기절 -1
  state.heroes.forEach((h) => {
    if (!h.alive || state.status !== 'playing') return;
    if (getStatus(h, 'stun') > 0) {
      addStatus(h, 'stun', -1);
      const left = getStatus(h, 'stun');
      addLog(state, left > 0 ? `💫 ${h.name} 턴 종료 기절 -1 (남은 ${left})` : `✨ ${h.name} 기절 해제!`);
    }
    tickEntityStatuses(h, {
      onDamage: (target, dmg, label, ignoreShield) => {
        applyNonAttackHeroDamage(state, target, dmg, { ignoreShield, sourceName: label, isDot: true });
      },
      onHeal: (target, heal, label) => {
        const gained = healHeroHp(state, target, heal, 'status');
        if (gained > 0) addLog(state, `💚 ${target.name} [${label}] HP +${gained}!`);
      },
    });
  });
  if (state.status !== 'playing') return;

  clearTempTurnPowers(state.heroes);

  // 새 턴 개시
  state.turn += 1;
  state.mana = state.maxMana;
  if (state.blindTurns > 0) state.blindTurns -= 1;
  state.swiftUsedThisTurn = 0;
  state.swiftPunishBlocked = false;
  state.markDoubleThisTurn = false;
  state.riaSwiftCountThisTurn = 0;
  state.ellaHopeUsedThisTurn = false;
  state.joelPassiveCountThisTurn = 0;

  const hasSolomonP3 = state.enemies.some((e) => e.id === 'solomon' && e.phase === 3 && e.hp > 0);
  if (hasSolomonP3 && !state.gloriaSealed && state.gloriaResealTurns > 0) {
    state.gloriaResealTurns -= 1;
    if (state.gloriaResealTurns <= 0) {
      state.gloriaSealed = true;
      pushGloriaChainFx(state, 'seal');
      addLog(state, '⛓️ [희망의 족쇄] 3턴이 경과하여 검은 사슬이 다시 글로리아 지휘 슬롯을 봉인합니다!');
    }
  }
  state.decreeActive = false;
  state.allSwiftThisTurn = false;
  state.turnCritBonus = 0;
  state.nextAttackBonus = 0;
  state.lailaCritDelayUsed = false;
  state.gloriaUsedTurn = {};

  const keptRetainCount = cycleHandWithRetain(state);

  state.heroes.forEach((h) => {
    h.shield = 0;
    if (getStatus(h, 'evade') > 0) addStatus(h, 'evade', -getStatus(h, 'evade'));
    h.emberBuff = false;
    h.fidesErosionHalf = false;
    h.lanternErosionHalf = false;
    h.erosionImmune = false;
    h.counterDmg = 0;
    h.panicBoost = 0;
    if (h.fidesCd > 0) h.fidesCd -= 1;
  });

  if (keptRetainCount > 0) {
    triggerRelicHook(state, 'onRetainKept', getRelicApi(), { count: keptRetainCount });
  }

  // 2페이즈 파괴된 제단 재구축 카운트다운 처리
  let altarRevived = false;
  state.enemies.forEach((e) => {
    if (!e.isAltar || e.hp > 0 || !(e.reviveCountdown > 0)) return;
    e.reviveCountdown -= 1;
    if (e.reviveCountdown <= 0) {
      e.hp = Math.max(1, Math.round(e.maxHp * 0.55));
      e.shield = 0;
      e.statuses = {};
      e.actedThisTurn = false;
      e.hpLostThisTurn = 0;
      e.markedBonus = 0;
      e.count = e.maxCount;
      altarRevived = true;
      pushFx(state, 'enemy', e.uid, '⛩️재구축!', 'awaken', true);
      addLog(state, `⛩️ [제단 재구축!] ${e.name}이(가) 체력 ${e.hp}/${e.maxHp}로 부활했습니다!`);
    }
  });
  if (altarRevived) ensureValidSelections(state);

  resetEnemyTurnPassives(state.enemies);
  state.enemies.forEach((e) => {
    e.lastHitBy = null;
    if (e.hp <= 0 || e.immune) return;
    if (e.id === 'solomon' && e.phase === 3) {
      if (!e.isChant) setupSolomonPhase3Intent(state, e, e.p3Cycle + 1);
      if (e.turnShield > 0 && !e.isAnnihilation) e.shield = Math.max(e.shield, e.turnShield);
    } else if (!e.isChant) {
      e.actedThisTurn = false;
      if (e.skills && e.skills.length > 0) pickWeightedIntent(e);
      else e.count = e.maxCount;
      if (e.turnShield > 0) e.shield = Math.max(e.shield, e.turnShield);
    }
    if (e.subSkills && e.subSkills.length > 0) {
      pickWeightedSubIntent(e);
    }
  });
  if (state.arachne.includes('diag_ne_3')) {
    state.heroes.forEach((h) => { if (h.alive && h.fidesAwakened) addStatus(h, 'power', 1); });
  }
  assignEnemyTargets(state);
  drawCards(state, 5);
  addLog(state, `--- ${state.turn}턴 시작 ---`);
  pushBanner(state, `TURN ${state.turn}`, '결사대의 차례', 'turn');
}

export function debugNukeEnemies(state, amount = 100) {
  if (!state || state.status !== 'playing') return;
  state.phaseTransitioned = false;
  addLog(state, `🧪 [테스트] 모든 적에게 방어·경화 무시 ${amount} 피해!`);
  [...state.enemies].forEach((e) => {
    if (e.hp > 0 && !e.immune && !state.phaseTransitioned) {
      damageEnemy(state, e, amount, { ignoreShield: true, ignoreCap: true });
    }
  });
  state.phaseTransitioned = false;
  checkVictory(state);
}
