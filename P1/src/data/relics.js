// 유물(Relic) 풀 18종 (source: 'combat' | 'event' | 'gimmick') & 전투 라이프사이클 훅
export const ALL_RELICS = [
  // === 전투 보상 유물 (12종) ===
  {
    id: 'ash_lantern',
    name: '잿빛 등불',
    icon: '🏮',
    rarity: 'common',
    source: 'combat',
    desc: '전투 시작 시 글로리아 희망 +2, 모든 아군 보호막 +4',
    onCombatStart: (state, api) => {
      state.hope = Math.min(state.maxHope, state.hope + 2);
      state.heroes.forEach((h) => { if (h.alive) h.shield += 4; });
      api.addLog(state, '🏮 [유물: 잿빛 등불] 희망 +2 & 전원 보호막 +4!');
    },
  },
  {
    id: 'cracked_monocle',
    name: '금 간 단안경',
    icon: '🧐',
    rarity: 'common',
    source: 'combat',
    critBonus: 10,
    desc: '전투 중 모든 아군의 치명타 확률 +10%',
  },
  {
    id: 'blood_whetstone',
    name: '선혈의 숫돌',
    icon: '🩸',
    rarity: 'common',
    source: 'combat',
    desc: '전투 시작 시 모든 적 [출혈 2] · 아군 치명타 적중 시 대상 [출혈 1]',
    onCombatStart: (state, api) => {
      state.enemies.forEach((e) => { if (e.hp > 0 && !e.immune) api.addStatus(e, 'bleed', 2); });
      api.addLog(state, '🩸 [유물: 선혈의 숫돌] 모든 적에게 출혈 2 부여!');
    },
    onHeroCrit: (state, api, payload) => {
      const target = payload && payload.enemy;
      if (target && target.hp > 0 && !target.immune) {
        api.addStatus(target, 'bleed', 1);
      }
    },
  },
  {
    id: 'iron_rosary',
    name: '철제 묵주',
    icon: '📿',
    rarity: 'common',
    source: 'combat',
    desc: '턴 종료 시 정신력이 가장 낮은 아군 정신력 +6 회복',
    onTurnEnd: (state, api) => {
      const alive = state.heroes.filter((h) => h.alive);
      if (alive.length === 0) return;
      const lowest = [...alive].sort((a, b) => a.san - b.san)[0];
      const gained = api.healHeroSan(state, lowest, 6, 'relic');
      if (gained > 0) api.addLog(state, `📿 [유물: 철제 묵주] ${lowest.name} 정신력 +${gained}!`);
    },
  },
  {
    id: 'war_horn',
    name: '선봉대의 뿔피리',
    icon: '📯',
    rarity: 'rare',
    source: 'combat',
    desc: '전투 1턴 한정 모든 아군 [힘 2] & 보호막 +4 부여',
    onCombatStart: (state, api) => {
      state.heroes.forEach((h) => {
        if (!h.alive) return;
        h.shield += 4;
        if (api.addTempTurnPower) api.addTempTurnPower(h, 2);
        else api.addStatus(h, 'power', 2);
      });
      api.addLog(state, '📯 [유물: 선봉대의 뿔피리] 1턴 한정 전원 힘 +2 & 보호막 +4!');
    },
  },
  {
    id: 'cursed_hourglass',
    name: '균열의 모래시계',
    icon: '⏳',
    rarity: 'rare',
    source: 'combat',
    desc: '전투 시작 시 무작위 적 1체 [취약 2] & 모든 적 [약화 1]',
    onCombatStart: (state, api) => {
      const alive = state.enemies.filter((e) => e.hp > 0 && !e.immune);
      if (alive.length === 0) return;
      alive.forEach((e) => api.addStatus(e, 'weak', 1));
      const picked = alive[Math.floor(Math.random() * alive.length)];
      api.addStatus(picked, 'vulnerable', 2);
      api.addLog(state, `⏳ [유물: 균열의 모래시계] ${picked.name} 취약 2 & 모든 적 약화 1!`);
    },
  },
  {
    id: 'silver_chalice',
    name: '은빛 성배',
    icon: '🏆',
    rarity: 'rare',
    source: 'combat',
    healBonusPct: 0.25,
    desc: '전투 중 모든 체력 치유량 +25% & 승리 시 생존 전원 체력 +6 추가 회복',
    onVictory: (state, api) => {
      state.heroes.forEach((h) => { if (h.alive) api.healHeroHp(state, h, 6, 'relic'); });
      api.addLog(state, '🏆 [유물: 은빛 성배] 승리 보너스 전원 체력 +6!');
    },
  },
  {
    id: 'emperor_seal',
    name: '황실의 인장',
    icon: '💍',
    rarity: 'legend',
    source: 'combat',
    desc: '전투 시작 시 첫 턴 마나 +1 & 카드 1장 추가 드로우',
    onCombatStart: (state, api) => {
      state.mana += 1;
      api.drawCards(state, 1);
      api.addLog(state, '💍 [유물: 황실의 인장] 1턴 마나 +1 & 1장 추가 드로우!');
    },
  },
  {
    id: 'ash_cloak',
    name: '잿빛 망토',
    icon: '🪶',
    rarity: 'common',
    source: 'combat',
    desc: '아군이 [회피]에 성공할 때마다 공격자에게 피해 5 반격',
    onHeroEvade: (state, api, payload) => {
      const enemy = payload && payload.enemy;
      const hero = payload && payload.hero;
      if (enemy && enemy.hp > 0 && !enemy.immune) {
        api.addLog(state, `🪶 [유물: 잿빛 망토] ${hero ? hero.name : '아군'} 회피 반격! ${enemy.name} 피해 5`);
        api.damageEnemy(state, enemy, 5, { attackerId: hero ? hero.id : null, isFollowUp: true, keepMark: true });
      }
    },
  },
  {
    id: 'brass_metronome',
    name: '황동 메트로놈',
    icon: '⏱️',
    rarity: 'rare',
    source: 'combat',
    desc: '턴 종료 시 [보존]으로 유지된 카드 1장당 무작위 아군 보호막 +3',
    onRetainKept: (state, api, payload) => {
      const count = (payload && payload.count) || 0;
      if (count <= 0) return;
      const alive = state.heroes.filter((h) => h.alive);
      if (alive.length === 0) return;
      for (let i = 0; i < count; i++) {
        const picked = alive[Math.floor(Math.random() * alive.length)];
        if (api.addHeroShield) api.addHeroShield(state, picked, 3);
        else picked.shield += 3;
      }
      api.addLog(state, `⏱️ [유물: 황동 메트로놈] 보존 ${count}장 → 아군 보호막 +${count * 3}!`);
    },
  },
  {
    id: 'cracked_bell',
    name: '금 간 종',
    icon: '🔔',
    rarity: 'rare',
    source: 'combat',
    desc: '적이 [기절] 또는 카운트 지연을 받을 때마다 대상에게 방어무시 피해 4',
    onEnemyImpaired: (state, api, payload) => {
      const enemy = payload && payload.enemy;
      if (enemy && enemy.hp > 0 && !enemy.immune) {
        api.damageEnemy(state, enemy, 4, { ignoreShield: true, isFollowUp: true, keepMark: true });
      }
    },
  },
  {
    id: 'hunters_mark',
    name: '사냥꾼의 표식',
    icon: '🎯',
    rarity: 'rare',
    source: 'combat',
    markCritBonus: 25,
    desc: '적이 표식 추가 피해를 받을 때 해당 공격의 치명타 확률 +25%',
  },

  // === 이벤트 전용 양날의 검 유물 (4종) ===
  {
    id: 'cracked_watch',
    name: '금이 간 회중시계',
    icon: '⌚',
    rarity: 'legend',
    source: 'event',
    bonusMaxMana: 1,
    desc: '매 턴 최대 마나 +1, 대신 매 턴 종료 시 생존 전원 침식 +2',
    onTurnEnd: (state, api) => {
            state.heroes.forEach((h) => {
        if (!h.alive || h.erosionImmune || state.status !== 'playing') return;
        h.erosion = Math.min(h.baseMaxSan, h.erosion + 2);
        if (api.evaluateMentalState) api.evaluateMentalState(state, h);
      });
      api.addLog(state, '⌚ [유물: 금이 간 회중시계] 시계 역행 대가: 생존 전원 침식 +2');
    },
  },
  {
    id: 'blood_quill',
    name: '피의 깃펜',
    icon: '✒️',
    rarity: 'rare',
    source: 'event',
    chargeMult: 2,
    desc: '[축적] 카드의 턴당 중첩 증가량 2배, 대신 전투 시작 시 패에 임시 스티그마 1장 추가',
    onCombatStart: (state, api) => {
      if (api.injectTempStigma) api.injectTempStigma(state, 1);
      api.addLog(state, '✒️ [유물: 피의 깃펜] 축적 속도 2배 · 대가로 임시 스티그마 1장 주입!');
    },
  },
  {
    id: 'obsidian_mirror',
    name: '흑요석 거울',
    icon: '🪞',
    rarity: 'rare',
    source: 'event',
    desc: '전투 시작 시 아군 전원 [절대방어 1], 대신 모든 적도 [회피 1] 보유',
    onCombatStart: (state, api) => {
      state.heroes.forEach((h) => { if (h.alive) api.addStatus(h, 'nullify', 1); });
      state.enemies.forEach((e) => { if (e.hp > 0 && !e.immune) api.addStatus(e, 'evade', 1); });
      api.addLog(state, '🪞 [유물: 흑요석 거울] 아군 전원 절대방어 1 · 모든 적 회피 1 부여!');
    },
  },
  {
    id: 'abyss_chalice',
    name: '심연의 성배',
    icon: '🍷',
    rarity: 'rare',
    source: 'event',
    highErosionDmgMult: 0.25,
    purifyPenalty: 2,
    desc: '침식 30 이상인 아군의 공격 피해 +25%, 대신 일반 정화 효율 -2',
  },

  // === 기믹 · 잔향 전용 보상 유물 (2종) ===
  {
    id: 'citadel_core',
    name: '성채 결계핵',
    icon: '💠',
    rarity: 'legend',
    source: 'gimmick',
    desc: '서·동쪽 기믹 모두 가동 시 획득. 전투 시작 시 모든 적 보호막 30% 감소 & 전원 정신 +10',
    onCombatStart: (state, api) => {
      state.enemies.forEach((e) => {
        if (e.hp > 0 && !e.immune && e.shield > 0) {
          e.shield = Math.floor(e.shield * 0.7);
        }
      });
      state.heroes.forEach((h) => { if (h.alive) api.healHeroSan(state, h, 10, 'relic'); });
      api.addLog(state, '💠 [유물: 성채 결계핵] 적 보호막 30% 약화 & 아군 전원 정신 +10!');
    },
  },
  {
    id: 'echo_tear',
    name: '잔향의 눈물',
    icon: '💧',
    rarity: 'rare',
    source: 'gimmick',
    desc: '잔향 해방 보상 전용. 전투 시작 시 피데스 미각성 아군 전원 각성 진행도 +2',
    onCombatStart: (state, api) => {
      let count = 0;
      state.heroes.forEach((h) => {
        if (h.alive && !h.fidesAwakened && api.addHeroFidesProgress) {
          api.addHeroFidesProgress(state, h, 2, '잔향의 눈물 공명');
          count += 1;
        }
      });
      if (count > 0) api.addLog(state, '💧 [유물: 잔향의 눈물] 미각성 아군 전원 각성 진행도 +2!');
    },
  },
];

export function getRelicById(id) {
  return ALL_RELICS.find((r) => r.id === id) || null;
}

export function hasRelic(relicIds = [], relicId) {
  return Array.isArray(relicIds) && relicIds.includes(relicId);
}

export function getRelicCritBonus(relicIds = []) {
  return relicIds.reduce((sum, id) => {
    const r = getRelicById(id);
    return sum + (r && r.critBonus ? r.critBonus : 0);
  }, 0);
}

export function getRelicMarkCritBonus(relicIds = []) {
  return relicIds.reduce((sum, id) => {
    const r = getRelicById(id);
    return sum + (r && r.markCritBonus ? r.markCritBonus : 0);
  }, 0);
}

export function getRelicHealMult(relicIds = []) {
  const bonus = relicIds.reduce((sum, id) => {
    const r = getRelicById(id);
    return sum + (r && r.healBonusPct ? r.healBonusPct : 0);
  }, 0);
  return 1 + bonus;
}

export function getRelicMaxManaBonus(relicIds = []) {
  return relicIds.reduce((sum, id) => {
    const r = getRelicById(id);
    return sum + (r && r.bonusMaxMana ? r.bonusMaxMana : 0);
  }, 0);
}

export function pickRelicChoices(ownedIds = [], count = 2, source = 'combat') {
  const pool = ALL_RELICS.filter((r) => !ownedIds.includes(r.id) && (!source || r.source === source));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count).map((r) => r.id);
}

export function triggerRelicHook(state, hookName, api, payload = null) {
  const ids = (state.run && state.run.relics) || [];
  ids.forEach((id) => {
    const relic = getRelicById(id);
    if (relic && typeof relic[hookName] === 'function') {
      relic[hookName](state, api, payload);
    }
  });
}
