// 결사대원 8인 고유 '조언' 카드 데이터 (회귀 계승 귀속 · 제거 불가)
export const HERO_ADVICE_DATA = {
  laila: {
    id: 'advice_laila',
    lockedName: '📜 조언: 흔들리지 않는 조준',
    unlockedName: '✨ 조언: 만월의 통찰',
    lockedCost: 1,
    lockedSwift: true,
    goal: 2,
    triggerType: 'crit',
    condText: '치명타 적중 또는 사용 2회',
    lockedDesc: '[신속] 피해 10 (치명타 +30%). 해금 시 0코 확정 치명타+지연 각성',
    unlockedDesc: '[0코/신속] 피해 16, 확정 치명타 & 대상 카운트 +1 지연',
  },
  joel: {
    id: 'advice_joel',
    lockedName: '📜 조언: 꺾이지 않는 방패',
    unlockedName: '✨ 조언: 기사단의 맹세',
    lockedCost: 1,
    lockedSwift: false,
    goal: 2,
    triggerType: 'perfectBlock',
    condText: '완전 방어·도발 피격 또는 사용 2회',
    lockedDesc: '모든 아군 보호막 +7. 해금 시 0코 광역 보호막+희망 충전 각성',
    unlockedDesc: '[0코/신속] 모든 아군 보호막 +14 & 글로리아 희망 +2',
  },
  ella: {
    id: 'advice_ella',
    lockedName: '📜 조언: 멈추지 않는 태엽',
    unlockedName: '✨ 조언: 시간의 톱니',
    lockedCost: 1,
    lockedSwift: false,
    goal: 2,
    triggerType: 'delay',
    condText: '적 카운트 지연·기절 또는 사용 2회',
    lockedDesc: '모든 적 카운트 +1 지연. 해금 시 0코 전체 카운트 +2 & 드로우 각성',
    unlockedDesc: '[0코/신속] 모든 적 행동/영창 카운트 +2 & 카드 1장 드로우',
  },
  daniel: {
    id: 'advice_daniel',
    lockedName: '📜 조언: 진리의 대가',
    unlockedName: '✨ 조언: 현자의 증류',
    lockedCost: 1,
    lockedSwift: false,
    goal: 2,
    triggerType: 'alchemy',
    condText: '방벽 파괴·침식 정화 또는 사용 2회',
    lockedDesc: '선택 아군 침식 -6(임계 내) & 마나 +1. 해금 시 임계무시 정화+마나2 각성',
    unlockedDesc: '[0코/신속] 선택 아군 침식 -10(임계점 무시), 마나 +2, 1장 드로우',
  },
  kain: {
    id: 'advice_kain',
    lockedName: '📜 조언: 잿빛 표적',
    unlockedName: '✨ 조언: 균열의 해체',
    lockedCost: 1,
    lockedSwift: true,
    goal: 2,
    triggerType: 'combo',
    condText: '표식 부여·방어 해체 또는 사용 2회',
    lockedDesc: '[신속] 2×3 연타 & 대상 표식 +5 (표식 미소모). 해금 시 0코 2×4 연타·취약2·표식+10 각성',
    unlockedDesc: '[0코/신속] 2×4 연타, 대상 [취약 2] & 표식 +10 (표식 미소모)',
  },
  ria: {
    id: 'advice_ria',
    lockedName: '📜 조언: 침묵의 전령',
    unlockedName: '✨ 조언: 완벽한 지휘',
    lockedCost: 1,
    lockedSwift: true,
    goal: 3,
    triggerType: 'swift',
    condText: '[신속] 카드 또는 사용 3회',
    lockedDesc: '[신속] 카드 2장 드로우. 해금 시 0코 3장 드로우+마나+전체 표식 각성',
    unlockedDesc: '[0코/신속] 3장 드로우, 마나 +1, 모든 적 표식(+6)',
  },
  seraphina: {
    id: 'advice_seraphina',
    lockedName: '📜 조언: 꺼지지 않는 기도',
    unlockedName: '✨ 조언: 자비의 성광',
    lockedCost: 1,
    lockedSwift: false,
    goal: 2,
    triggerType: 'heal',
    condText: '체력·정신 치유 또는 사용 2회',
    lockedDesc: '전원 체력 +6 & 정신 +8. 해금 시 0코 대량 치유+패닉 해제 각성',
    unlockedDesc: '[0코/신속] 전원 체력 +15, 정신 +18 & 패닉 즉시 해제',
  },
  garen: {
    id: 'advice_garen',
    lockedName: '📜 조언: 낙인을 짊어진 자',
    unlockedName: '✨ 조언: 강철의 심판',
    lockedCost: 1,
    lockedSwift: false,
    goal: 2,
    triggerType: 'bruiser',
    condText: '반격·방벽 파쇄 또는 사용 2회',
    lockedDesc: '피해 10(보호막 2배) & 반격 +6. 해금 시 0코 파쇄+스티그마 소멸 각성',
    unlockedDesc: '[0코/신속] 피해 18(보호막 2배), 패의 스티그마 1장 소멸, 보호막 +14',
  },
};

export function createAdviceCard(hero, uid, alreadyUnlocked = false) {
  const data = HERO_ADVICE_DATA[hero.id] || HERO_ADVICE_DATA.laila;
  const card = {
    uid,
    id: data.id,
    name: data.lockedName,
    cost: data.lockedCost,
    swift: data.lockedSwift,
    type: 'advice',
    isAdvice: true,
    unremovable: true,
    adviceUnlocked: false,
    adviceProgress: 0,
    adviceGoal: data.goal,
    triggerType: data.triggerType,
    condText: data.condText,
    ownerHeroId: hero.id,
    ownerName: hero.name,
    desc: data.lockedDesc,
  };
  if (alreadyUnlocked) unlockAdviceCardData(card);
  return card;
}

export function unlockAdviceCardData(card) {
  const data = HERO_ADVICE_DATA[card.ownerHeroId];
  if (!data) return card;
  card.adviceUnlocked = true;
  card.adviceProgress = data.goal;
  card.cost = 0;
  card.swift = true;
  card.name = data.unlockedName;
  card.desc = data.unlockedDesc;
  return card;
}

// 전투 중 8인 고유 조언 카드 효과 실행
export function executeAdviceCard(state, card, owner, targetHero, targetEnemy, api) {
  const up = Boolean(card.adviceUnlocked);
  const hid = card.ownerHeroId;
  const grantShield = (hero, amt) => {
    if (api.addHeroShield) api.addHeroShield(state, hero, amt);
    else if (hero && hero.alive) hero.shield += amt;
  };
  const grantMark = (enemy, amt, opts = {}) => {
    if (!enemy || enemy.hp <= 0 || enemy.immune) return 0;
    if (api.addEnemyMark) return api.addEnemyMark(state, enemy, amt, opts);
    enemy.markedBonus = Math.min(28, (enemy.markedBonus || 0) + amt);
    return amt;
  };

  if (hid === 'laila') {
    if (!targetEnemy || targetEnemy.immune) return;
    if (up) {
      api.damageEnemy(state, targetEnemy, 16, { critBonus: 100, attackerId: 'laila' });
      api.delayEnemy(state, targetEnemy, 1);
    } else {
      api.damageEnemy(state, targetEnemy, 10, { critBonus: 30, attackerId: 'laila' });
    }
  } else if (hid === 'joel') {
    const sh = up ? 14 : 7;
    state.heroes.forEach((h) => grantShield(h, sh));
    if (up) state.hope = Math.min(state.maxHope, state.hope + 2);
    api.addLog(state, `${up ? '✨' : '📜'} [${card.name}] 모든 아군 보호막 +${sh}${up ? ' & 희망 +2' : ''}!`);
  } else if (hid === 'ella') {
    const d = up ? 2 : 1;
    state.enemies.forEach((e) => api.delayEnemy(state, e, d));
    if (up) api.drawCards(state, 1);
    api.addLog(state, `${up ? '✨' : '📜'} [${card.name}] 모든 적 카운트 +${d}${up ? ' & 1장 드로우' : ''}!`);
  } else if (hid === 'daniel') {
    if (targetHero) {
      const rem = api.purifyErosion(targetHero, up ? 10 : 6, up);
      api.addLog(state, `${up ? '✨' : '📜'} [${card.name}] ${targetHero.name} 침식 -${rem}${up ? '(임계무시)' : ''}`);
    }
    state.mana += up ? 2 : 1;
    if (up) api.drawCards(state, 1);
  } else if (hid === 'kain') {
    const hits = up ? 4 : 3;
    const markAmt = up ? 10 : 5;
    if (targetEnemy && !targetEnemy.immune) {
      let landed = 0;
      let stripped = 0;
      for (let i = 0; i < hits; i++) {
        if (targetEnemy.hp <= 0 || targetEnemy.immune || state.phaseTransitioned) break;
        const res = api.damageEnemy(state, targetEnemy, 2, {
          attackerId: 'kain',
          keepMark: true,
          hitIndex: i,
          totalHits: hits,
        });
        if (res && typeof res === 'object') {
          if (res.stripped) stripped += res.stripped;
          if (res.landed) landed += 1;
        } else {
          landed += 1;
        }
      }
      if (targetEnemy.hp > 0 && !targetEnemy.immune && !state.phaseTransitioned) {
        if (up && api.addStatus) api.addStatus(targetEnemy, 'vulnerable', 2);
        const added = grantMark(targetEnemy, markAmt, { fromKain: true });
        if (stripped === 0 && landed >= 3 && api.triggerKainMultiMark) {
          api.triggerKainMultiMark(state, targetEnemy);
        }
        api.addLog(state, `${up ? '✨' : '📜'} [${card.name}] ${targetEnemy.name}${up ? ' [취약 2] &' : ''} 표식 +${added}!`);
      }
    }
  } else if (hid === 'ria') {
    api.drawCards(state, up ? 3 : 2);
    if (up) {
      state.mana += 1;
      state.enemies.forEach((e) => grantMark(e, 6));
    }
    api.addLog(state, `${up ? '✨' : '📜'} [${card.name}] ${up ? '3장 드로우·마나+1·전체 표식+6!' : '2장 드로우!'}`);
  } else if (hid === 'seraphina') {
    state.heroes.forEach((h) => {
      if (!h.alive) return;
      if (up) {
        h.isPanicked = false;
        h.panicFails = 0;
      }
      api.healHeroHp(state, h, up ? 15 : 6, 'seraphina');
      api.healHeroSan(state, h, up ? 18 : 8);
    });
    api.addLog(state, `${up ? '✨' : '📜'} [${card.name}] 전원 치유${up ? ' & 패닉 즉시 해제!' : '!'}`);
  } else if (hid === 'garen') {
    if (targetEnemy && !targetEnemy.immune) {
      api.damageEnemy(state, targetEnemy, up ? 18 : 10, { shieldDouble: true, attackerId: 'garen' });
    }
    if (up) {
      const sIdx = state.hand.findIndex((c) => c.isStigma);
      if (sIdx !== -1) {
        const [stigma] = state.hand.splice(sIdx, 1);
        if (api.purgeSingleStigma) api.purgeSingleStigma(state, stigma);
      }
      if (owner) grantShield(owner, 14);
      api.addLog(state, `✨ [${card.name}] 스티그마 소멸 & 가렌 보호막 +14!`);
    } else if (owner) {
      owner.counterDmg = (owner.counterDmg || 0) + 6;
      api.addLog(state, `📜 [${card.name}] 가렌 반격 +6 준비!`);
    }
  }
}
