import { INITIAL_HEROES } from './heroes.js';
import { HERO_STARTER_DECKS, HERO_REWARD_SKILLS, COMMON_REWARD_CARDS } from './cards.js';
import { COMMON_CARDS } from './arachneWeb.js';
import { ENCOUNTERS } from './encounters.js';
import {
  ENEMY_POOLS,
  ENEMY_FORMATIONS,
  createEchoEncounter,
  createSolomonAltars,
} from './enemies.js';
import { ALL_RELICS } from './relics.js';

export function getAllEnemyCatalog() {
  const map = new Map();
  const register = (e) => {
    if (!e) return;
    const key = e.codexId || e.id;
    if (!key || map.has(key)) return;
    map.set(key, key === e.id ? e : { ...e, id: key });
  };

  Object.values(ENEMY_FORMATIONS).flat().forEach((formation) => {
    (formation.enemies || []).forEach(register);
  });
  Object.values(ENEMY_POOLS).flat().forEach(register);
  createSolomonAltars().forEach(register);

      map.set('solomon_p3', {
    id: 'solomon_p3',
    name: '👑 심판자 솔로몬 (3페이즈)',
    maxHp: 220,
    intent: { name: '낙인 선고 / 질서의 심문 / ☠️ 심판의 날 (3주기 + 권능)' },
  });
  INITIAL_HEROES.forEach((h) => {
    createEchoEncounter(h.id).forEach(register);
  });
  return [...map.values()];
}

export function getAllSkillCatalog() {
  const map = new Map();
  INITIAL_HEROES.forEach((h) => {
    (HERO_STARTER_DECKS[h.id] || []).forEach((c) => {
      if (!map.has(c.id)) map.set(c.id, { ...c, catalogOwnerId: h.id, ownerLabel: `${h.name} · 기본` });
    });
    (HERO_REWARD_SKILLS[h.id] || []).forEach((c) => {
      if (!map.has(c.id)) map.set(c.id, { ...c, catalogOwnerId: h.id, ownerLabel: `${h.name} · 보상` });
    });
  });
  COMMON_REWARD_CARDS.forEach((c) => {
    if (!map.has(c.id)) map.set(c.id, { ...c, catalogOwnerId: 'common', ownerLabel: '공용 · 보상' });
  });
  COMMON_CARDS.forEach((c) => {
    if (!map.has(c.id)) map.set(c.id, { ...c, catalogOwnerId: 'common', ownerLabel: '공용 · 기억' });
  });
  return [...map.values()];
}

export function getCodexProgress(account) {
  const enc = (account && account.encyclopedia) || { events: {}, enemies: {}, skills: {}, relics: {} };
  const eventIds = new Set(ENCOUNTERS.map((e) => e.id));
  const enemyIds = new Set(getAllEnemyCatalog().map((e) => e.id));
  const skillIds = new Set(getAllSkillCatalog().map((c) => c.id));
  const relicIds = new Set(ALL_RELICS.map((r) => r.id));

  const countValid = (obj, validSet) =>
    Object.keys(obj || {}).filter((id) => validSet.has(id)).length;

  const found =
    countValid(enc.events, eventIds) +
    countValid(enc.enemies, enemyIds) +
    countValid(enc.skills, skillIds) +
    countValid(enc.relics, relicIds);
  const total = eventIds.size + enemyIds.size + skillIds.size + relicIds.size;
  const percent = total > 0 ? Math.floor((found / total) * 100) : 0;
  return { found, total, percent, isHalfOrMore: total > 0 && found * 2 >= total };
}

export function getDiscoveredCombatSkills(account) {
  const seen = (account && account.encyclopedia && account.encyclopedia.skills) || {};
  return getAllSkillCatalog().filter((c) => Boolean(seen[c.id]));
}

export function getDifficultyLockStatus(account, diffId) {
  const clears = (account && account.clears) || {};
  if (diffId === 'toego') {
    const ok = (clears.jippil || 0) >= 1;
    return {
      unlocked: ok,
      reason: ok ? '' : `집필 난이도 1회 클리어 필요 (${clears.jippil || 0}/1)`,
    };
  }
  if (diffId === 'jeolpil') {
    const codex = getCodexProgress(account);
    const toegoOk = (clears.toego || 0) >= 1;
    const ok = codex.isHalfOrMore && toegoOk;
    const missing = [];
    if (!codex.isHalfOrMore) missing.push(`도감 50% 이상 (현재 ${codex.percent}%, ${codex.found}/${codex.total})`);
    if (!toegoOk) missing.push(`퇴고 1회 클리어 (${clears.toego || 0}/1)`);
    return {
      unlocked: ok,
      reason: ok ? '' : missing.join(' + '),
    };
  }
  return { unlocked: true, reason: '' };
}
