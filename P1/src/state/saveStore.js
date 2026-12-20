import {
  ALL_ARACHNE_NODES,
  MAX_ARACHNE_POINTS,
  DIFFICULTIES,
  getConnectedActiveNodes,
  isArachneNodeReachable,
} from '../data/arachneWeb.js';
import { DEFAULT_GLORIA_IDS } from '../data/gloriaCards.js';

const ACCOUNT_KEY = 'solomon_account_v1';
const TIMELINE_KEY = 'solomon_timeline_v1';
const RUN_KEY = 'solomon_run_v1';
export const DEFAULT_PARTY_IDS = ['laila', 'joel', 'ella', 'daniel'];

export function createEmptyTimelineStats() {
  return {
    nodesMoved: 0,
    totalMapTurns: 0,
    totalKills: 0,
    killsByEnemy: {},
    deaths: [],
    corruptions: [],
    joinedHeroIds: [],
    companionTurns: {},
    companionCombats: {},
    peakSingleDamage: 0,
    combatsWon: 0,
    eventsCleared: 0,
    echoesPurified: 0,
  };
}

export function normalizeTimelineStats(raw) {
  const base = createEmptyTimelineStats();
  if (!raw || typeof raw !== 'object') return base;
  const kills = {};
  if (raw.killsByEnemy && typeof raw.killsByEnemy === 'object') {
    Object.keys(raw.killsByEnemy).forEach((k) => {
      const item = raw.killsByEnemy[k];
      if (item && typeof item === 'object') {
        kills[k] = { name: item.name || k, count: Number(item.count) || 0 };
      }
    });
  }
  return {
    nodesMoved: Number(raw.nodesMoved) || 0,
    totalMapTurns: Number(raw.totalMapTurns) || 0,
    totalKills: Number(raw.totalKills) || 0,
    killsByEnemy: kills,
    deaths: Array.isArray(raw.deaths) ? raw.deaths.map((x) => ({ ...x })) : [],
    corruptions: Array.isArray(raw.corruptions) ? raw.corruptions.map((x) => ({ ...x })) : [],
    joinedHeroIds: Array.isArray(raw.joinedHeroIds) ? [...raw.joinedHeroIds] : [],
    companionTurns: raw.companionTurns && typeof raw.companionTurns === 'object' ? { ...raw.companionTurns } : {},
    companionCombats: raw.companionCombats && typeof raw.companionCombats === 'object' ? { ...raw.companionCombats } : {},
    peakSingleDamage: Number(raw.peakSingleDamage) || 0,
    combatsWon: Number(raw.combatsWon) || 0,
    eventsCleared: Number(raw.eventsCleared) || 0,
    echoesPurified: Number(raw.echoesPurified) || 0,
  };
}

export function loadAccount() {
  const defaults = {
    arachnePoints: 8,
    metaHonors: 0,
    soundMuted: false,
    devMode: false,
    hubLanternWarm: false,
    selectedNodes: [],
    equippedGloria: [...DEFAULT_GLORIA_IDS],
    selectedParty: [...DEFAULT_PARTY_IDS],
    unlockedAdvices: [],
    clears: { gusang: 0, chogo: 0, jippil: 0, toego: 0, jeolpil: 0 },
    encyclopedia: { events: {}, enemies: {}, skills: {}, relics: {} },
  };
  try {
    const raw = localStorage.getItem(ACCOUNT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const enc = parsed.encyclopedia || {};
      return {
        ...defaults,
        ...parsed,
        arachnePoints: typeof parsed.arachnePoints === 'number' ? parsed.arachnePoints : defaults.arachnePoints,
        metaHonors: typeof parsed.metaHonors === 'number' ? parsed.metaHonors : 0,
        devMode: typeof parsed.devMode === 'boolean' ? parsed.devMode : defaults.devMode,
        hubLanternWarm: typeof parsed.hubLanternWarm === 'boolean' ? parsed.hubLanternWarm : defaults.hubLanternWarm,
        selectedNodes: Array.isArray(parsed.selectedNodes) ? parsed.selectedNodes : [],
        equippedGloria: Array.isArray(parsed.equippedGloria) && parsed.equippedGloria.length > 0 ?
          parsed.equippedGloria :
          [...DEFAULT_GLORIA_IDS],
        selectedParty: Array.isArray(parsed.selectedParty) && parsed.selectedParty.length === 4 ?
          parsed.selectedParty :
          [...DEFAULT_PARTY_IDS],
        unlockedAdvices: Array.isArray(parsed.unlockedAdvices) ? parsed.unlockedAdvices : [],
        clears: { ...defaults.clears, ...(parsed.clears || {}) },
        encyclopedia: {
          events: enc.events || {},
          enemies: enc.enemies || {},
          skills: enc.skills || {},
          relics: enc.relics || {},
        },
      };
    }
  } catch (e) {}
  return defaults;
}

export function saveAccount(account) {
  try { localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account)); } catch (e) {}
}

export function loadTimeline() {
  try {
    const raw = localStorage.getItem(TIMELINE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (!parsed.difficultyId || !DIFFICULTIES[parsed.difficultyId]) parsed.difficultyId = 'jippil';
      if (!parsed.inheritedHeroes || typeof parsed.inheritedHeroes !== 'object' || Array.isArray(parsed.inheritedHeroes)) {
        parsed.inheritedHeroes = {};
      }
      if (!parsed.seenEvents) parsed.seenEvents = {};
      parsed.stats = normalizeTimelineStats(parsed.stats);
      return parsed;
    }
  } catch (e) {}
  return null;
}

export function saveTimeline(timeline) {
  try {
    if (!timeline) localStorage.removeItem(TIMELINE_KEY);
    else localStorage.setItem(TIMELINE_KEY, JSON.stringify(timeline));
  } catch (e) {}
}

export function saveRun(run) {
  try {
    if (!run) {
      localStorage.removeItem(RUN_KEY);
      return;
    }
    const volatileScenes = ['combat', 'event', 'echo_meet', 'npc_meet', 'gimmick'];
    const safeScene = volatileScenes.includes(run.scene) ? 'map' : run.scene;
       const snapshot = {
      ...run,
      scene: safeScene,
      combat: null,
      activeEvent: null,
      eventPendingFail: null,
      eventResult: null,
      pendingEventCombat: null,
      pendingEventRemove: null,
      activeEchoNpc: null,
      meetingNpc: null,
      activeGimmick: null,
    };
    localStorage.setItem(RUN_KEY, JSON.stringify(snapshot));
  } catch (e) {}
}

export function loadRun() {
  try {
    const raw = localStorage.getItem(RUN_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const diffId = parsed.difficulty && DIFFICULTIES[parsed.difficulty.id] ? parsed.difficulty.id : 'jippil';
      const mergedDiff = { ...DIFFICULTIES[diffId], ...(parsed.difficulty || {}) };
      const heroes = Array.isArray(parsed.heroes)
        ? parsed.heroes.map((h) => ({
            ...h,
            statuses: h.statuses || {},
            fidesGoal: h.fidesGoal || (diffId === 'jeolpil' ? 24 : 50),
            deck: Array.isArray(h.deck) ? h.deck : [],
          }))
        : [];

      return {
        ...parsed,
        difficulty: mergedDiff,
        arachne: Array.isArray(parsed.arachne) ? parsed.arachne : [],
        inheritedHeroes: parsed.inheritedHeroes && typeof parsed.inheritedHeroes === 'object' ? parsed.inheritedHeroes : {},
        newlyUnlockedAdvices: Array.isArray(parsed.newlyUnlockedAdvices) ? parsed.newlyUnlockedAdvices : [],
        announcedFides: Array.isArray(parsed.announcedFides) ? parsed.announcedFides : [],
        gimmicks: { west: false, east: false, ...(parsed.gimmicks || {}) },
        relics: Array.isArray(parsed.relics) ? parsed.relics : [],
        rewardRelicChoices: Array.isArray(parsed.rewardRelicChoices) ? parsed.rewardRelicChoices : [],
        rewardRelicPicked: parsed.rewardRelicPicked || null,
        regressCount: typeof parsed.regressCount === 'number' ? parsed.regressCount : 0,
        pendingAction: parsed.pendingAction || null,
        roamingNpcs: Array.isArray(parsed.roamingNpcs) ? parsed.roamingNpcs : [],
        mapLogs: Array.isArray(parsed.mapLogs) ? parsed.mapLogs : [],
        jeolpilFilter: parsed.jeolpilFilter || 'all',
        jeolpilNotice: parsed.jeolpilNotice || '',
        activeEchoNpc: null,
        meetingNpc: null,
                eventFlags: parsed.eventFlags && typeof parsed.eventFlags === 'object' ? parsed.eventFlags : {},
        queuedEventId: parsed.queuedEventId || null,
        seenEventIdsInRun: Array.isArray(parsed.seenEventIdsInRun) ? parsed.seenEventIdsInRun : [],
        pendingEventCombat: null,
        pendingEventRemove: null,
                stats: normalizeTimelineStats(parsed.stats),
        memoir: parsed.memoir || null,
        activeGimmick: null,
                restEnhanced: Boolean(parsed.restEnhanced),
        restUsed: parsed.restUsed && typeof parsed.restUsed === 'object' ? parsed.restUsed : {},
        pendingEnhancedRest: Boolean(parsed.pendingEnhancedRest),
        heroes,
      };
    }
  } catch (e) {}
  return null;
}

export function resetAllSaves() {
  try {
    localStorage.removeItem(ACCOUNT_KEY);
    localStorage.removeItem(TIMELINE_KEY);
    localStorage.removeItem(RUN_KEY);
  } catch (e) {}
}

export function createNewTimeline(difficultyId) {
  const diff = DIFFICULTIES[difficultyId] || DIFFICULTIES.jippil;
  const tl = {
    difficultyId: diff.id,
    regressionsLeft: diff.maxRegress,
    regressCount: 0,
    inheritedHeroes: {},
    seenEvents: {},
    stats: createEmptyTimelineStats(),
  };
  saveTimeline(tl);
  saveRun(null);
  return tl;
}

export function getUsedArachnePoints(selectedNodes) {
  return selectedNodes.reduce((sum, id) => {
    const node = ALL_ARACHNE_NODES.find((n) => n.id === id);
    return sum + (node ? node.cost : 0);
  }, 0);
}

export function toggleArachneNode(account, nodeId) {
  const target = ALL_ARACHNE_NODES.find((n) => n.id === nodeId);
  if (!target) return { ok: false, msg: '존재하지 않는 노드입니다.' };

  let next = [...account.selectedNodes];

  // 이미 활성화된 노드 해제 → 중앙(root)과 연결이 끊어진 외곽 노드도 함께 정리
  if (next.includes(nodeId)) {
    const remaining = next.filter((id) => id !== nodeId);
    const connected = getConnectedActiveNodes(remaining);
    const prunedCount = remaining.length - connected.size;
    account.selectedNodes = remaining.filter((id) => connected.has(id));
    saveAccount(account);
    return {
      ok: true,
      msg: prunedCount > 0
        ? `[${target.label}] 해제 (연결이 끊어진 외곽 노드 ${prunedCount}개도 함께 해제)`
        : `[${target.label}] 해제`,
    };
  }

  // 활성화: 중앙에서 이어진 인접 노드가 최소 1개 활성화되어 있어야 함
  if (!isArachneNodeReachable(next, nodeId)) {
    return { ok: false, msg: '중앙 등불에서 이어진 인접 노드를 먼저 활성화해야 합니다.' };
  }

  const cap = Math.min(MAX_ARACHNE_POINTS, account.arachnePoints);
  const nextCost = getUsedArachnePoints(next) + target.cost;
  if (nextCost > cap) {
    return { ok: false, msg: `포인트 부족! (현재 보유 ${cap}pt / 필요 ${nextCost}pt)` };
  }

  next.push(nodeId);
  account.selectedNodes = next;
  saveAccount(account);
  return { ok: true, msg: `✨ [${target.label}] 활성화 완료!` };
}


export function toggleGloriaEquip(account, cardId) {
  const cur = [...account.equippedGloria];
  if (cur.includes(cardId)) {
    if (cur.length <= 1) return { ok: false, msg: '최소 1장의 희망 카드는 장착해야 합니다.' };
    account.equippedGloria = cur.filter((id) => id !== cardId);
    saveAccount(account);
    return { ok: true, msg: '슬롯에서 해제했습니다.' };
  }
  if (cur.length >= 4) return { ok: false, msg: '글로리아 슬롯은 최대 4장까지 장착 가능합니다!' };
  cur.push(cardId);
  account.equippedGloria = cur;
  saveAccount(account);
  return { ok: true, msg: '글로리아 슬롯에 장착했습니다!' };
}

export function recordAdviceUnlocked(account, heroId) {
  if (!account.unlockedAdvices.includes(heroId)) {
    account.unlockedAdvices.push(heroId);
    saveAccount(account);
  }
}

export function recordEncounterSeen(account, timeline, ev, resultTitle) {
  if (!timeline.seenEvents[ev.id]) timeline.seenEvents[ev.id] = { title: ev.title, count: 0 };
  timeline.seenEvents[ev.id].count += 1;
  saveTimeline(timeline);

  const prev = account.encyclopedia.events[ev.id] || { title: ev.title, seenCount: 0, lastResult: '' };
  account.encyclopedia.events[ev.id] = { title: ev.title, seenCount: prev.seenCount + 1, lastResult: resultTitle };
  saveAccount(account);
}

export function recordEnemySeen(account, enemy) {
  if (!enemy || !enemy.id || enemy.id.startsWith('corrupted_')) return false;
  const codexId = enemy.id === 'solomon' && enemy.phase === 3
    ? 'solomon_p3'
    : (enemy.codexId || enemy.id);
  if (account.encyclopedia.enemies[codexId]) return false;
  const cleanName = enemy.codexId ? enemy.name.replace(/ [A-Z]$/, '') : enemy.name;
  account.encyclopedia.enemies[codexId] = { name: cleanName, maxHp: enemy.maxHp };
  return true;
}

export function recordSkillSeen(account, card) {
  if (!card || !card.id || card.isStigma || card.isDeepTrauma || card.isAdvice) return false;
  if (account.encyclopedia.skills[card.id]) return false;
  account.encyclopedia.skills[card.id] = { name: card.name, owner: card.ownerName || '공용' };
  return true;
}

export function recordRelicSeen(account, relicId) {
  if (!relicId || account.encyclopedia.relics[relicId]) return false;
  account.encyclopedia.relics[relicId] = true;
  return true;
}

export function grantMetaProgress(account, points = 1) {
  const before = account.arachnePoints || 0;
  const next = Math.min(MAX_ARACHNE_POINTS, before + points);
  account.arachnePoints = next;
  account.metaHonors = (account.metaHonors || 0) + points;
  saveAccount(account);
  return { gained: next - before, totalPoints: next, honors: account.metaHonors };
}

export function hasDejavu(account, timeline, eventId) {
  if (timeline.difficultyId === 'jeolpil') return Boolean(account.encyclopedia.events[eventId]);
  return Boolean(timeline.seenEvents[eventId]);
}
