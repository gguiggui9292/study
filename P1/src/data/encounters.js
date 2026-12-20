// 내부 회복 헬퍼 (체력 회복 시 빈사 해제 · 정신력 회복 시 패닉 해제)
function healHeroInEvent(hero, hpGain = 0, sanGain = 0, erosionReduce = 0) {
  if (!hero || !hero.alive) return;
  if (erosionReduce > 0) {
    hero.erosion = Math.max(0, hero.erosion - erosionReduce);
  }
  if (hpGain > 0) {
    hero.hp = Math.min(hero.maxHp, hero.hp + hpGain);
    if (hero.hp > 0) hero.isNearDeath = false;
  }
  if (sanGain > 0) {
    const effMax = Math.max(0, hero.baseMaxSan - hero.erosion);
    hero.san = Math.min(effMax, hero.san + sanGain);
    if (hero.san > 0) {
      hero.isPanicked = false;
      hero.panicFails = 0;
    }
  }
}

function awakenHeroInEvent(run, hero) {
  if (!hero || !hero.alive) return;
  const goal = hero.fidesGoal || (run && run.difficulty && run.difficulty.id === 'jeolpil' ? 24 : 50);
  hero.fidesAwakened = true;
  hero.fidesProgress = goal;
  hero.isPanicked = false;
  hero.panicFails = 0;
  if (run && Array.isArray(run.arachne) && run.arachne.includes('will_3')) hero.erosion = 0;
}

function addFidesInEvent(run, hero, amount, helpers, reason = '사건 시련') {
  if (!hero || !hero.alive || amount <= 0) return '';
  if (helpers && helpers.addFidesProgress) {
    return helpers.addFidesProgress(hero, amount, reason) || '';
  }
  if (hero.fidesAwakened) return '';
  const goal = hero.fidesGoal || (run && run.difficulty && run.difficulty.id === 'jeolpil' ? 24 : 50);
  hero.fidesGoal = goal;
  hero.fidesProgress = Math.min(goal, (hero.fidesProgress || 0) + amount);
  if (hero.fidesProgress >= goal) awakenHeroInEvent(run, hero);
  return '';
}

function applyMentalFallback(hero, sanDmg = 0, erosionAdd = 0) {
  if (!hero || !hero.alive) return;
  if (erosionAdd > 0) hero.erosion = Math.min(hero.baseMaxSan, hero.erosion + erosionAdd);
  const effMax = Math.max(0, hero.baseMaxSan - hero.erosion);
  if (effMax <= 0) {
    hero.alive = false;
    hero.corrupted = true;
    hero.hp = 0;
    hero.san = 0;
    hero.isNearDeath = false;
    hero.isPanicked = false;
    return;
  }
  hero.san = Math.max(0, Math.min(effMax, hero.san - sanDmg));
  if (hero.san === 0 && !hero.fidesAwakened) {
    hero.isPanicked = true;
    hero.panicFails = 0;
  }
}

// 전체 사건 풀: 일반(8, 연쇄후속 1 포함) · 절망(5, 퇴고+, 연쇄후속 1 포함) · 전멸(4, 절필 전용)
export const ENCOUNTERS = [
  // === 일반 인카운터 ===
  {
    id: 'supply_wagon',
    tier: 'normal',
    title: '전복된 공방 보급마차',
    desc: '침식 지대 한복판에 뷜란트 공방 마차가 뒤집혀 있다. 자물쇠가 걸린 상자 안에서 맑은 마력이 느껴진다.',
    dejavuChoice: {
      id: 'dejavu_wagon',
      label: '✨ [데자뷰] 숨겨진 비상 레버를 당긴다',
      safe: true,
      isDejavu: true,
      successText: '기억대로 함정을 피했다! 전원 체력 +15, 정신력 +20 회복.',
      onSuccess: (run) => {
        run.heroes.forEach((h) => healHeroInEvent(h, 15, 20, 0));
      },
    },
    choices: [
      {
        id: 'unlock',
        label: '정밀하게 잠금장치를 해체한다',
        mod: -10,
        aptitude: ['ella', 'laila', 'ria'],
        aptitudeLabel: '엘라·라일라·리아 적성 +15%',
        successText: '안전하게 상자를 열었다! 전원 체력 +10, 정신력 +15 회복.',
        failText: '함정이 터졌다! 지정 영웅 체력 -10, 침식 +12.',
        onSuccess: (run) => {
          run.heroes.forEach((h) => healHeroInEvent(h, 10, 15, 0));
        },
        onFail: (run, hero, helpers) => {
          if (helpers && helpers.damageHero) helpers.damageHero(hero, 10);
          else if (hero) hero.hp = Math.max(0, hero.hp - 10);

          if (hero && hero.alive) {
            if (helpers && helpers.damageHeroMental) helpers.damageHeroMental(hero, 0, 12);
            else applyMentalFallback(hero, 0, 12);
          }
        },
      },
      {
        id: 'smash',
        label: '억지로 부수고 챙긴다 (무판정)',
        safe: true,
        successText: '약품을 챙겼다. 전원 체력 +8, 침식 +5.',
        onSuccess: (run, _hero, helpers) => {
          run.heroes.forEach((h) => healHeroInEvent(h, 8, 0, 0));
          if (helpers && helpers.damagePartyMental) helpers.damagePartyMental(0, 5);
          else run.heroes.forEach((h) => applyMentalFallback(h, 0, 5));
        },
      },
    ],
  },
  {
    id: 'black_shrine',
    tier: 'normal',
    title: '검은 성소의 속삭임',
    desc: '명계의 마력이 고인 낡은 제단. 마력 흐름을 다룰 수 있다면 임계점에 묶인 침식마저 태워버릴 수 있다.',
    dejavuChoice: {
      id: 'dejavu_shrine',
      label: '✨ [데자뷰] 제단 뒷면 균열을 먼저 막고 정화한다',
      safe: true,
      isDejavu: true,
      successText: '역류 없이 완벽 정화! 전원 침식 -18 (임계점 무시) & 정신력 +15.',
      onSuccess: (run) => {
        run.heroes.forEach((h) => healHeroInEvent(h, 0, 15, 18));
      },
    },
    choices: [
      {
        id: 'analyze',
        label: '마력 흐름을 역산해 정화한다',
        mod: -25,
        aptitude: ['daniel', 'ella', 'seraphina'],
        aptitudeLabel: '다니엘·엘라·세라피나 적성 +15%',
        successText: '완벽한 정화! 전원 침식 -12 (임계점 50 무시) & 정신력 +10.',
        failText: '마력이 역류했다! 지정 영웅 침식 +20, 정신력 -20.',
        onSuccess: (run) => {
          run.heroes.forEach((h) => healHeroInEvent(h, 0, 10, 12));
        },
        onFail: (run, hero, helpers) => {
          if (helpers && helpers.damageHeroMental) helpers.damageHeroMental(hero, 20, 20);
          else applyMentalFallback(hero, 20, 20);
        },
      },
      {
        id: 'pass',
        label: '조용히 지나친다 (무판정)',
        safe: true,
        successText: '제단을 등지고 이동했다. 전원 정신력 -5.',
        onSuccess: (run, _hero, helpers) => {
          if (helpers && helpers.damagePartyMental) helpers.damagePartyMental(5, 0);
          else run.heroes.forEach((h) => applyMentalFallback(h, 5, 0));
        },
      },
    ],
  },
  {
    id: 'collapsed_shelter',
    tier: 'normal',
    title: '무너진 대피소의 생존자',
    desc: '잔해 너머에서 시민들의 구조 요청이 들린다. 신속히 지휘하면 큰 피해 없이 구출할 수 있다.',
    dejavuChoice: {
      id: 'dejavu_shelter',
      label: '✨ [데자뷰] 이미 알고 있는 지하 배수로로 구조한다',
      safe: true,
      isDejavu: true,
      successText: '피해 없이 전원 구출! 지정 영웅 각성 진행 +14 & 전원 정신 +20 · 체력 +8.',
      onSuccess: (run, hero, helpers) => {
        const prog = addFidesInEvent(run, hero, 14, helpers, '대피소 구조(데자뷰)');
        run.heroes.forEach((h) => healHeroInEvent(h, 8, 20, 0));
        return prog;
      },
    },
    choices: [
      {
        id: 'rescue',
        label: '대표자가 앞장서 구조를 지휘한다',
        mod: -15,
        aptitude: ['joel', 'laila', 'garen'],
        aptitudeLabel: '조엘·라일라·가렌 적성 +15%',
        successText: '전원 무사 구출! 지정 영웅 각성 진행 +10 & 전원 정신 +15.',
        critSuccessText: '🌟 [대성공!] 한 사람의 부상도 없이 완벽 구조! 지정 영웅 각성 진행 +20 & 전원 정신 +25 · 체력 +10!',
        failText: '잔해가 무너졌다. 지정 영웅 체력 -12, 전원 정신력 -10.',
        onSuccess: (run, hero, helpers) => {
          const prog = addFidesInEvent(run, hero, 10, helpers, '대피소 구조');
          run.heroes.forEach((h) => healHeroInEvent(h, 0, 15, 0));
          return prog;
        },
        onCritSuccess: (run, hero, helpers) => {
          const prog = addFidesInEvent(run, hero, 20, helpers, '대피소 완벽 구조');
          run.heroes.forEach((h) => healHeroInEvent(h, 10, 25, 0));
          return prog;
        },
        onFail: (run, hero, helpers) => {
          if (helpers && helpers.damageHero) helpers.damageHero(hero, 12);
          else if (hero) hero.hp = Math.max(0, hero.hp - 12);

          if (helpers && helpers.damagePartyMental) helpers.damagePartyMental(10, 0);
          else run.heroes.forEach((h) => applyMentalFallback(h, 10, 0));
        },
      },
      {
        id: 'ignore',
        label: '눈을 감고 지나친다 (무판정)',
        safe: true,
        successText: '죄책감이 남는다. 전원 정신력 -15, 침식 +6.',
        onSuccess: (run, _hero, helpers) => {
          if (helpers && helpers.damagePartyMental) helpers.damagePartyMental(15, 6);
          else run.heroes.forEach((h) => applyMentalFallback(h, 15, 6));
        },
      },
    ],
  },

  // === 신규 일반 A1: 연쇄 1막 (정찰병) ===
  {
    id: 'wounded_scout',
    tier: 'normal',
    title: '골목의 부상당한 정찰병',
    desc: '피투성이 제국 정찰병이 무너진 담벼락 아래 숨을 몰아쉬고 있다. “살려만 주시오… 황실 비밀 은신처 열쇠가 여기 있소…”',
    dejavuChoice: {
      id: 'dejavu_scout',
      label: '✨ [데자뷰] 지혈점을 정확히 눌러 응급 처치하고 지도를 넘겨받는다',
      safe: true,
      isDejavu: true,
      successText: '대가 없이 정찰병을 구했다! 다음 사건이 [정찰병의 비밀 은신처]로 확정되며 주변 2칸 시야가 열립니다.',
      onSuccess: (run, _hero, helpers) => {
        if (helpers && helpers.queueEvent) helpers.queueEvent('scout_vault');
        else run.queuedEventId = 'scout_vault';
        if (helpers && helpers.revealNearby) helpers.revealNearby(2);
      },
    },
    choices: [
      {
        id: 'treat_roll',
        label: '신속히 응급 처치를 시도한다',
        mod: -15,
        aptitude: ['seraphina', 'ella', 'daniel'],
        aptitudeLabel: '세라피나·엘라·다니엘 적성 +15%',
        successText: '정찰병이 안도하며 은신처 약도를 건넸다! 다음 사건이 [정찰병의 비밀 은신처]로 확정됩니다.',
        critSuccessText: '🌟 [대성공!] 완벽한 처치에 정찰병이 감격했다! 다음 사건 [정찰병의 비밀 은신처] 확정 & 전원 정신 +10!',
        failText: '출혈을 막지 못하고 반발에 휘말렸다. 지정 영웅 체력 -8 (은신처 단서 소실).',
        critFailText: '💀 [대실패!] 상처의 침식이 역류해 덮쳤다! 지정 영웅 체력 -12 & 침식 +10 (은신처 단서 소실).',
        onSuccess: (run, _hero, helpers) => {
          if (helpers && helpers.queueEvent) helpers.queueEvent('scout_vault');
          else run.queuedEventId = 'scout_vault';
        },
        onCritSuccess: (run, _hero, helpers) => {
          if (helpers && helpers.queueEvent) helpers.queueEvent('scout_vault');
          else run.queuedEventId = 'scout_vault';
          run.heroes.forEach((h) => healHeroInEvent(h, 0, 10, 0));
        },
        onFail: (run, hero, helpers) => {
          if (helpers && helpers.damageHero) helpers.damageHero(hero, 8);
          else if (hero) hero.hp = Math.max(0, hero.hp - 8);
        },
        onCritFail: (run, hero, helpers) => {
          if (helpers && helpers.damageHero) helpers.damageHero(hero, 12);
          else if (hero) hero.hp = Math.max(0, hero.hp - 12);
          if (hero && hero.alive) {
            if (helpers && helpers.damageHeroMental) helpers.damageHeroMental(hero, 0, 10);
            else applyMentalFallback(hero, 0, 10);
          }
        },
      },
      {
        id: 'treat_safe',
        label: '시간과 약품을 써서 확실히 치료한다 (무판정)',
        safe: true,
        successText: '지정 영웅 체력 -8 & D-DAY +1턴 소모. 대신 다음 사건이 [정찰병의 비밀 은신처]로 확정됩니다.',
        onSuccess: (run, hero, helpers) => {
          if (helpers && helpers.damageHero) helpers.damageHero(hero, 8);
          else if (hero) hero.hp = Math.max(0, hero.hp - 8);
          if (helpers && helpers.advanceDay) helpers.advanceDay(1);
          else run.dayTurn += 1;
          if (helpers && helpers.queueEvent) helpers.queueEvent('scout_vault');
          else run.queuedEventId = 'scout_vault';
        },
      },
    ],
  },

  // === 신규 일반 A2: 연쇄 후속 (정찰병 은신처) ===
  {
    id: 'scout_vault',
    tier: 'normal',
    chainOnly: true,
    title: '정찰병의 비밀 은신처',
    desc: '정찰병이 남긴 약도를 따라 지하 창고에 도착했다. 낡은 탁자 위에 황실 금고 열쇠와 군용 보급 상자가 놓여 있다.',
        dejavuChoice: {
      id: 'dejavu_scout_vault',
      label: '✨ [데자뷰] 이중 금고의 숨겨진 걸쇠를 소리 없이 해제한다',
      safe: true,
      isDejavu: true,
      successText: '경보를 울리지 않고 이중 금고를 열었다! [⌚ 금이 간 회중시계] 획득 & 전원 체력 +10 · 정신 +10!',
      onSuccess: (run, _hero, helpers) => {
        run.heroes.forEach((h) => healHeroInEvent(h, 10, 10, 0));
        if (helpers && helpers.grantRelic) return helpers.grantRelic('cracked_watch');
      },
    },
    choices: [
      {
        id: 'take_watch',
        label: '황실 금고의 유물을 수령한다 (무판정)',
        safe: true,
        successText: '금고 안에서 시계 태엽 소리가 울려 퍼진다. 이벤트 전용 유물 [⌚ 금이 간 회중시계]를 손에 넣었다!',
        onSuccess: (_run, _hero, helpers) => {
          if (helpers && helpers.grantRelic) return helpers.grantRelic('cracked_watch');
        },
      },
      {
        id: 'take_supply',
        label: '안전한 군용 보급만 챙긴다 (무판정)',
        safe: true,
        successText: '위험한 유물은 두고 보급만 챙겼다. 전원 체력 +18, 정신 +20, 침식 -10!',
        onSuccess: (run) => {
          run.heroes.forEach((h) => healHeroInEvent(h, 18, 20, 10));
        },
      },
      {
        id: 'force_inner',
        label: '안쪽 이중 금고까지 강제 개방한다',
        mod: -20,
        aptitude: ['ella', 'kain', 'ria'],
        aptitudeLabel: '엘라·카인·리아 적성 +15%',
        successText: '이중 금고까지 열어냈다! [⌚ 금이 간 회중시계] + 공용 전투 카드 1장 획득!',
        critSuccessText: '🌟 [대성공!] 정화 향로까지 함께 발견했다! [⌚ 금이 간 회중시계] + 공용 카드 1장 + 전원 침식 -10!',
        failText: '경보 장치가 울렸다! 은신처를 수색하던 [중갑 보병대]가 들이닥쳤다!',
        critFailText: '💀 [대실패!] 함정 가스가 터지며 매복에 걸렸다! 전원 [취약 1] 상태로 [중갑 보병대]와 교전!',
        onSuccess: (_run, hero, helpers) => {
          const notes = [];
          if (helpers && helpers.grantRelic) notes.push(helpers.grantRelic('cracked_watch'));
          if (helpers && helpers.grantCommonCard) notes.push(helpers.grantCommonCard(hero));
          return notes.filter(Boolean).join(' ');
        },
        onCritSuccess: (run, hero, helpers) => {
          const notes = [];
          if (helpers && helpers.grantRelic) notes.push(helpers.grantRelic('cracked_watch'));
          if (helpers && helpers.grantCommonCard) notes.push(helpers.grantCommonCard(hero));
          run.heroes.forEach((h) => healHeroInEvent(h, 0, 0, 10));
          return notes.filter(Boolean).join(' ');
        },
        onFail: (_run, _hero, helpers) => {
          if (helpers && helpers.triggerCombat) {
            helpers.triggerCombat({ tier: 'normal', formationId: 'heavy_phalanx' });
          }
        },
        onCritFail: (_run, _hero, helpers) => {
          if (helpers && helpers.triggerCombat) {
            helpers.triggerCombat({
              tier: 'normal',
              formationId: 'heavy_phalanx',
              startPenalty: { partyStatus: { id: 'vulnerable', stacks: 1 } },
            });
          }
        },
      },
    ],
  },

  // === 신규 일반 B1: 전투 직행 + 흑요석 거울 ===
  {
    id: 'sealed_armory',
    tier: 'normal',
    title: '봉인된 제국 무기고',
    desc: '두꺼운 결계 문 너머에 제국 근위대의 무기고가 숨겨져 있다. 중앙 진열대 위 검은 거울이 묘한 빛을 반사한다.',
    dejavuChoice: {
      id: 'dejavu_armory',
      label: '✨ [데자뷰] 기억해 둔 해제 암호를 입력해 무혈 개방한다',
      safe: true,
      isDejavu: true,
      successText: '경보 없이 결계가 열렸다! [🪞 흑요석 거울] 획득 & 전원 정신 +10!',
      onSuccess: (run, _hero, helpers) => {
        run.heroes.forEach((h) => healHeroInEvent(h, 0, 10, 0));
        if (helpers && helpers.grantRelic) return helpers.grantRelic('obsidian_mirror');
      },
    },
    choices: [
      {
        id: 'disarm_ward',
        label: '결계 회로를 정밀하게 해제한다',
        mod: -20,
        aptitude: ['joel', 'garen', 'ella'],
        aptitudeLabel: '조엘·가렌·엘라 적성 +15%',
        successText: '결계 해제 성공! 이벤트 전용 유물 [🪞 흑요석 거울]을 획득했다!',
        critSuccessText: '🌟 [대성공!] 무기고 구급함까지 확보! [🪞 흑요석 거울] 획득 & 전원 체력 +10!',
        failText: '결계 경보가 울렸다! 수비 병력 [중갑 보병대]와 즉시 교전 (승리 시 [🪞 흑요석 거울] 확정 지급).',
        critFailText: '💀 [대실패!] 역류 충격파에 휘말렸다! 전원 정신 -10 & [약화 1] 상태로 [중갑 보병대]와 교전 (승리 시 유물 지급).',
        onSuccess: (_run, _hero, helpers) => {
          if (helpers && helpers.grantRelic) return helpers.grantRelic('obsidian_mirror');
        },
        onCritSuccess: (run, _hero, helpers) => {
          run.heroes.forEach((h) => healHeroInEvent(h, 10, 0, 0));
          if (helpers && helpers.grantRelic) return helpers.grantRelic('obsidian_mirror');
        },
        onFail: (_run, _hero, helpers) => {
          if (helpers && helpers.triggerCombat) {
            helpers.triggerCombat({
              tier: 'normal',
              formationId: 'heavy_phalanx',
              bonusRelicId: 'obsidian_mirror',
            });
          }
        },
        onCritFail: (run, _hero, helpers) => {
          if (helpers && helpers.damagePartyMental) helpers.damagePartyMental(10, 0);
          else run.heroes.forEach((h) => applyMentalFallback(h, 10, 0));
          if (helpers && helpers.triggerCombat) {
            helpers.triggerCombat({
              tier: 'normal',
              formationId: 'heavy_phalanx',
              bonusRelicId: 'obsidian_mirror',
              startPenalty: { partyStatus: { id: 'weak', stacks: 1 } },
            });
          }
        },
      },
      {
        id: 'breach_door',
        label: '정면으로 봉인 문을 부순다 (정예 전투 직행 · 보상 2중 획득)',
        safe: true,
        successText: '강력한 수비 정예대가 쏟아져 나왔다! 승리 시 정예 보상 + [🪞 흑요석 거울]을 모두 얻습니다.',
        onSuccess: (_run, _hero, helpers) => {
          if (helpers && helpers.triggerCombat) {
            helpers.triggerCombat({
              tier: 'elite',
              bonusRelicId: 'obsidian_mirror',
            });
          }
        },
      },
    ],
  },

  // === 신규 일반 C1: 맵 변이 (수색령) ===
  {
    id: 'imperial_manhunt',
    tier: 'normal',
    title: '제국군 수색령',
    desc: '수도 골목마다 철갑 군화가 울린다. 제국 정예 수색대가 반경 일대를 샅샅이 훑으며 다가오고 있다.',
    dejavuChoice: {
      id: 'dejavu_manhunt',
      label: '✨ [데자뷰] 순찰 교대 틈새를 찔러 은신 거점을 확보한다',
      safe: true,
      isDejavu: true,
      successText: '수색대의 사각지대에 임시 아지트를 마련했다! 인접 일반 구역 1곳이 [안전 가옥]으로 변환됩니다.',
      onSuccess: (_run, _hero, helpers) => {
        if (helpers && helpers.mutateNearbyNodes) {
          const cnt = helpers.mutateNearbyNodes({ radius: 1, fromTypes: ['combat', 'event'], toType: 'rest', maxCount: 1 });
          return cnt > 0 ? `(인접 ${cnt}곳 안전 가옥 전환)` : '(전환할 인접 일반 구역이 없어 전원 정신 +10 회복)';
        }
      },
    },
    choices: [
      {
        id: 'hide_tracks',
        label: '흔적을 지우고 어둠 속에 잠복한다',
        mod: -20,
        aptitude: ['ria', 'kain', 'laila'],
        aptitudeLabel: '리아·카인·라일라 적성 +15%',
        successText: '완벽히 숨어들어 수색대 이동 경로를 파악했다! 주변 2칸 시야 개방.',
        critSuccessText: '🌟 [대성공!] 낙오된 보급병의 물자까지 탈취했다! 전원 체력 +10 · 정신 +10 & 주변 2칸 시야 개방!',
        failText: '발각되었다! 수색 경보가 울리며 반경 2칸 내 미방문 일반 전투가 전부 [정예]로 변이했다!',
        critFailText: '💀 [대실패!] 포위망이 조여온다! 반경 2칸 일반 전투 전부 [정예] 변이 & D-DAY +1턴 가속!',
        onSuccess: (_run, _hero, helpers) => {
          if (helpers && helpers.revealNearby) helpers.revealNearby(2);
        },
        onCritSuccess: (run, _hero, helpers) => {
          run.heroes.forEach((h) => healHeroInEvent(h, 10, 10, 0));
          if (helpers && helpers.revealNearby) helpers.revealNearby(2);
        },
        onFail: (_run, _hero, helpers) => {
          if (helpers && helpers.mutateNearbyNodes) {
            const cnt = helpers.mutateNearbyNodes({ radius: 2, fromTypes: ['combat'], toType: 'elite', maxCount: 99 });
            return cnt > 0 ? `(주변 ${cnt}개 구역 정예 변이)` : '';
          }
        },
        onCritFail: (run, _hero, helpers) => {
          let note = '';
          if (helpers && helpers.mutateNearbyNodes) {
            const cnt = helpers.mutateNearbyNodes({ radius: 2, fromTypes: ['combat'], toType: 'elite', maxCount: 99 });
            if (cnt > 0) note = `(주변 ${cnt}개 구역 정예 변이)`;
          }
          if (helpers && helpers.advanceDay) helpers.advanceDay(1);
          else run.dayTurn += 1;
          return note;
        },
      },
      {
        id: 'lure_elites',
        label: '일부러 신호탄을 쏘아 정예대를 유인한다 (무판정 · 파밍용)',
        safe: true,
        successText: '정면 돌파를 결심했다! 반경 2칸 일반 전투 전부 [정예] 변이 & 생존 전원 각성 진행 +6!',
        onSuccess: (run, _hero, helpers) => {
          let note = '';
          if (helpers && helpers.mutateNearbyNodes) {
            const cnt = helpers.mutateNearbyNodes({ radius: 2, fromTypes: ['combat'], toType: 'elite', maxCount: 99 });
            if (cnt > 0) note = `(주변 ${cnt}개 구역 정예 변이)`;
          }
          run.heroes.forEach((h) => addFidesInEvent(run, h, 6, helpers, '정예 유인 결의'));
          return note;
        },
      },
    ],
  },

  // === 신규 일반 C2: 맵 변이 + 동료 호출 (종탑) ===
  {
    id: 'forsaken_belltower',
    tier: 'normal',
    title: '버려진 종탑의 종',
    desc: '수도 광장 한켠에 금 간 청동 종탑이 서 있다. 종을 울리면 멀리 흩어진 동료에게 신호를 보낼 수 있지만, 적의 이목도 끌게 된다.',
        dejavuChoice: {
      id: 'dejavu_belltower',
      label: '✨ [데자뷰] 적에게 들리지 않는 낮은 울림으로 동료만 호출한다',
      safe: true,
      isDejavu: true,
      successText: '시간을 지체하지 않고 동료에게 신호를 보냈다! 가장 가까운 미합류 동료가 인접 칸으로 이동 & 인접 구역 1곳 [안전 가옥] 변환!',
      onSuccess: (run, _hero, helpers) => {
        const notes = [];
        if (helpers && helpers.summonNearestNpc) {
          const npcName = helpers.summonNearestNpc();
          if (npcName) notes.push(`[${npcName}] 인접 구역 도착`);
          else {
            run.heroes.forEach((h) => healHeroInEvent(h, 0, 12, 0));
            notes.push('합류 대기 동료 없음 → 전원 정신 +12');
          }
        }
        if (helpers && helpers.mutateNearbyNodes) {
          const cnt = helpers.mutateNearbyNodes({ radius: 1, fromTypes: ['combat', 'event'], toType: 'rest', maxCount: 1 });
          if (cnt > 0) notes.push('인접 1곳 안전 가옥 생성');
        }
        return notes.length ? `(${notes.join(' · ')})` : '';
      },
    },
    choices: [
      {
        id: 'ring_bell',
        label: '종을 울려 동료를 호출하고 거점을 정비한다 (무판정)',
        safe: true,
        successText: '맑은 종소리가 안개를 갈랐다! D-DAY +1턴 소모, 가장 가까운 미합류 동료가 인접 칸으로 이동 & 인접 구역 1곳 [안전 가옥] 변환!',
        onSuccess: (run, _hero, helpers) => {
          if (helpers && helpers.advanceDay) helpers.advanceDay(1);
          else run.dayTurn += 1;
          const notes = [];
          if (helpers && helpers.summonNearestNpc) {
            const npcName = helpers.summonNearestNpc();
            if (npcName) notes.push(`[${npcName}] 인접 구역 도착`);
            else {
              run.heroes.forEach((h) => healHeroInEvent(h, 0, 12, 0));
              notes.push('합류 대기 동료 없음 → 전원 정신 +12');
            }
          }
          if (helpers && helpers.mutateNearbyNodes) {
            const cnt = helpers.mutateNearbyNodes({ radius: 1, fromTypes: ['combat', 'event'], toType: 'rest', maxCount: 1 });
            if (cnt > 0) notes.push('인접 1곳 안전 가옥 생성');
          }
          return notes.length ? `(${notes.join(' · ')})` : '';
        },
      },
      {
        id: 'extract_bell',
        label: '종에 스민 잔류 마력만 조용히 추출한다',
        mod: -15,
        aptitude: ['joel', 'ella', 'daniel'],
        aptitudeLabel: '조엘·엘라·다니엘 적성 +15%',
        successText: '잔잔한 공명이 마음을 달래 주었다! 전원 정신력 +18 회복.',
        critSuccessText: '🌟 [대성공!] 청동 종의 순수한 울림이 침식까지 씻어냈다! 전원 정신 +25 & 침식 -10!',
        failText: '종탑이 굉음과 함께 무너졌다! 지정 영웅 체력 -8 & 반경 2칸 일반 구역 2곳 [정예] 변이!',
        critFailText: '💀 [대실패!] 종탑 붕괴음이 수도에 울려 퍼졌다! 반경 2칸 일반 구역 전부 [정예] 변이 & 전원 정신 -12!',
        onSuccess: (run) => {
          run.heroes.forEach((h) => healHeroInEvent(h, 0, 18, 0));
        },
        onCritSuccess: (run) => {
          run.heroes.forEach((h) => healHeroInEvent(h, 0, 25, 10));
        },
        onFail: (_run, hero, helpers) => {
          if (helpers && helpers.damageHero) helpers.damageHero(hero, 8);
          else if (hero) hero.hp = Math.max(0, hero.hp - 8);
          if (helpers && helpers.mutateNearbyNodes) {
            const cnt = helpers.mutateNearbyNodes({ radius: 2, fromTypes: ['combat'], toType: 'elite', maxCount: 2 });
            return cnt > 0 ? `(주변 ${cnt}곳 정예 변이)` : '';
          }
        },
        onCritFail: (run, _hero, helpers) => {
          if (helpers && helpers.damagePartyMental) helpers.damagePartyMental(12, 0);
          else run.heroes.forEach((h) => applyMentalFallback(h, 12, 0));
          if (helpers && helpers.mutateNearbyNodes) {
            const cnt = helpers.mutateNearbyNodes({ radius: 2, fromTypes: ['combat'], toType: 'elite', maxCount: 99 });
            return cnt > 0 ? `(주변 ${cnt}곳 정예 변이)` : '';
          }
        },
      },
    ],
  },

  // === [절망] 인카운터 (퇴고 이상 출현) ===
  {
    id: 'broken_bridge',
    tier: 'despair',
    title: '끊어진 다리의 대가',
    desc: '황궁으로 향하는 최단 석교가 반파되었다. 돌아가면 D-DAY가 다가오고, 건너려면 누군가가 선두에서 로프를 고정해야 한다.',
    dejavuChoice: {
      id: 'dejavu_bridge',
      label: '✨ [데자뷰] 교각 아래 숨겨진 수리 발판을 밟고 건넌다',
      safe: true,
      isDejavu: true,
      successText: '시간과 체력 손실 없이 완벽 통과! (D-DAY 턴 1턴 되돌림)',
      onSuccess: (run, _hero, helpers) => {
        if (helpers && helpers.rewindDay) helpers.rewindDay(1);
        else run.dayTurn = Math.max(0, run.dayTurn - 1);
      },
    },
    choices: [
      {
        id: 'rope',
        label: '선두에서 로프를 고정하며 강행 돌파한다',
        mod: -25,
        aptitude: ['kain', 'ria', 'laila'],
        aptitudeLabel: '카인·리아·라일라 적성 +15%',
        successText: '아슬아슬하게 건넜다! 피해 없음 & D-DAY 경과 1턴 절약.',
        failText: '발판이 무너졌다! 지정 영웅 체력 5로 추락 & 정신력 -20.',
        onSuccess: (run, _hero, helpers) => {
          if (helpers && helpers.rewindDay) helpers.rewindDay(1);
          else run.dayTurn = Math.max(0, run.dayTurn - 1);
        },
        onFail: (run, hero, helpers) => {
          if (helpers && helpers.dropHeroHpTo) helpers.dropHeroHpTo(hero, 5);
          else if (hero && !hero.isNearDeath && hero.hp > 5) hero.hp = 5;

          if (hero && hero.alive) {
            if (helpers && helpers.damageHeroMental) helpers.damageHeroMental(hero, 20, 0);
            else applyMentalFallback(hero, 20, 0);
          }
        },
      },
      {
        id: 'detour',
        label: '안전한 우회로를 찾는다 (무판정)',
        safe: true,
        successText: '피해 없이 건넜으나 시간이 지체되었다. (D-DAY +1턴 추가 소모)',
        onSuccess: (run, _hero, helpers) => {
          if (helpers && helpers.advanceDay) helpers.advanceDay(1);
          else run.dayTurn += 1;
        },
      },
    ],
  },
  {
    id: 'dark_pact_altar',
    tier: 'despair',
    title: '검은 성소의 거래',
    desc: '명계의 검은 불꽃이 속삭인다. 임계점에 갇힌 영혼의 찌꺼기를 태워주겠노라고. 물론, 그 대가로 낙인을 새겨야 한다.',
    dejavuChoice: {
      id: 'dejavu_altar',
      label: '✨ [데자뷰] 낙인 문양을 지우고 불꽃만 추출한다',
      safe: true,
      isDejavu: true,
      successText: '낙인 없이 지정 영웅 침식 -20 (임계점 무시) & 정신력 +15!',
      onSuccess: (_run, hero) => {
        healHeroInEvent(hero, 0, 15, 20);
      },
    },
    choices: [
      {
        id: 'burn_erosion',
        label: '거래를 받아들여 침식을 태운다 (무판정)',
        safe: true,
        successText: '지정 영웅 침식 -25 (임계점 무시)! 대신 해당 영웅 덱에 스티그마 1장이 영구 추가됩니다.',
        onSuccess: (_run, hero, helpers) => {
          if (!hero) return;
          healHeroInEvent(hero, 0, 0, 25);
          if (helpers && helpers.addStigma) helpers.addStigma(hero);
        },
      },
      {
        id: 'destroy_altar',
        label: '거래를 거부하고 성소를 부순다',
        mod: -30,
        aptitude: ['garen', 'joel', 'daniel'],
        aptitudeLabel: '가렌·조엘·다니엘 적성 +15%',
        successText: '성소 파괴 성공! 전원 침식 -8 (임계점 무시) & 정신력 +10.',
        failText: '반동이 덮쳤다! 전원 체력 -8, 지정 영웅 침식 +18.',
        onSuccess: (run) => {
          run.heroes.forEach((h) => healHeroInEvent(h, 0, 10, 8));
        },
        onFail: (run, hero, helpers) => {
          if (helpers && helpers.damageParty) helpers.damageParty(8);
          else run.heroes.forEach((h) => { if (h.alive) h.hp = Math.max(0, h.hp - 8); });

          if (hero && hero.alive) {
            if (helpers && helpers.damageHeroMental) helpers.damageHeroMental(hero, 0, 18);
            else applyMentalFallback(hero, 0, 18);
          }
        },
      },
    ],
  },

  // === 신규 절망 A3: 연쇄 1막 (검은 잉크의 필사가) ===
  {
    id: 'pale_chronicler',
    tier: 'despair',
    title: '검은 잉크의 필사가',
    desc: '창백한 서기관이 마른 잉크병 앞에서 떨고 있다. “마지막 장을 끝내려면 산 자의 피가 조금 필요하오. 도와주시면 이 깃펜을 넘겨드리리다.”',
        dejavuChoice: {
      id: 'dejavu_chronicler',
      label: '✨ [데자뷰] 필요한 최소한의 피만 덜어내 서기관을 돕는다',
      safe: true,
      isDejavu: true,
      successText: '지정 영웅 체력 -4만으로 잉크를 채웠다! 전원 정신 +10 & 다음 사건 [피로 이어 쓴 장(章)] 확정 예약!',
      onSuccess: (run, hero, helpers) => {
        if (hero) {
          if (helpers && helpers.damageHero) helpers.damageHero(hero, 4);
          else hero.hp = Math.max(0, hero.hp - 4);
        }
        run.heroes.forEach((h) => healHeroInEvent(h, 0, 10, 0));
        if (helpers && helpers.queueEvent) helpers.queueEvent('chronicler_codex');
        else run.queuedEventId = 'chronicler_codex';
      },
    },
    choices: [
      {
        id: 'share_blood',
        label: '피를 나눠 원고 완성을 돕는다 (무판정)',
        safe: true,
        successText: '전원 체력 -8을 바쳐 잉크를 채웠다. 서기관이 감사를 표하며 다음 사건 [피로 이어 쓴 장(章)]을 예약했다!',
        onSuccess: (run, _hero, helpers) => {
          if (helpers && helpers.damageParty) helpers.damageParty(8);
          else run.heroes.forEach((h) => { if (h.alive) h.hp = Math.max(0, h.hp - 8); });
          if (helpers && helpers.queueEvent) helpers.queueEvent('chronicler_codex');
          else run.queuedEventId = 'chronicler_codex';
        },
      },
      {
        id: 'steal_quill',
        label: '필사가의 깃펜을 강제로 빼앗는다',
        mod: -25,
        aptitude: ['kain', 'ria', 'laila'],
        aptitudeLabel: '카인·리아·라일라 적성 +15%',
        successText: '단숨에 깃펜을 탈취했다! 이벤트 전용 유물 [✒️ 피의 깃펜] 즉시 획득!',
        critSuccessText: '🌟 [대성공!] 눈 깜짝할 새에 제압했다! [✒️ 피의 깃펜] 획득 & 지정 영웅 각성 진행 +8!',
        failText: '서기관의 먹물이 폭발하며 수호 정예대([심연 공명 진형])가 소환되었다!',
        critFailText: '💀 [대실패!] 먹물 암전이 시야를 덮쳤다! 전원 [맹목 2턴] 상태로 정예([심연 공명 진형])와 교전!',
        onSuccess: (_run, _hero, helpers) => {
          if (helpers && helpers.grantRelic) return helpers.grantRelic('blood_quill');
        },
        onCritSuccess: (run, hero, helpers) => {
          const notes = [];
          if (helpers && helpers.grantRelic) notes.push(helpers.grantRelic('blood_quill'));
          notes.push(addFidesInEvent(run, hero, 8, helpers, '깃펜 탈취'));
          return notes.filter(Boolean).join(' ');
        },
        onFail: (_run, _hero, helpers) => {
          if (helpers && helpers.triggerCombat) {
            helpers.triggerCombat({ tier: 'elite', formationId: 'abyss_resonance' });
          }
        },
        onCritFail: (_run, _hero, helpers) => {
          if (helpers && helpers.triggerCombat) {
            helpers.triggerCombat({
              tier: 'elite',
              formationId: 'abyss_resonance',
              startPenalty: { blindTurns: 2 },
            });
          }
        },
      },
    ],
  },

  // === 신규 절망 A4: 연쇄 후속 (피로 이어 쓴 장) ===
  {
    id: 'chronicler_codex',
    tier: 'despair',
    chainOnly: true,
    title: '피로 이어 쓴 장(章)',
    desc: '서기관이 완성된 원고와 붉은 깃펜을 내밀었다. “당신들의 피가 이야기를 완성했소. 이 깃펜을 취하시겠소, 아니면 원고를 불태워 죄악을 씻으시겠소?”',
        dejavuChoice: {
      id: 'dejavu_codex',
      label: '✨ [데자뷰] 원고 여백의 정화 문양까지 살려 깃펜과 정화를 모두 얻는다',
      safe: true,
      isDejavu: true,
      successText: '깃펜과 정화의 빛을 함께 취했다! [✒️ 피의 깃펜] 획득 · 전원 침식 -10(임계점 무시) & 카드 1장 무료 제거!',
      onSuccess: (run, hero, helpers) => {
        run.heroes.forEach((h) => healHeroInEvent(h, 0, 0, 10));
        const note = helpers && helpers.grantRelic ? helpers.grantRelic('blood_quill') : '';
        if (helpers && helpers.openFreeRemove) helpers.openFreeRemove(hero);
        return note;
      },
    },
    choices: [
      {
        id: 'receive_quill',
        label: '완성된 깃펜을 받고 불필요한 기억을 지운다 (무판정)',
        safe: true,
        successText: '이벤트 전용 유물 [✒️ 피의 깃펜] 획득 & 지정 영웅 덱에서 카드 1장 무료 제거!',
        onSuccess: (_run, hero, helpers) => {
          const note = helpers && helpers.grantRelic ? helpers.grantRelic('blood_quill') : '';
          if (helpers && helpers.openFreeRemove) helpers.openFreeRemove(hero);
          return note;
        },
      },
      {
        id: 'burn_manuscript',
        label: '원고를 태워 결사대의 침식을 정화한다 (무판정)',
        safe: true,
        successText: '원고가 순백의 재로 타올랐다! 전원 침식 -20(임계점 무시) & 생존 전원 각성 진행 +8!',
        onSuccess: (run, _hero, helpers) => {
          run.heroes.forEach((h) => {
            healHeroInEvent(h, 0, 0, 20);
            addFidesInEvent(run, h, 8, helpers, '피의 원고 정화');
          });
        },
      },
    ],
  },

  // === 신규 절망 B2: 전투 직행 + 심연의 성배 ===
  {
    id: 'crimson_banquet',
    tier: 'despair',
    title: '심연의 만찬',
    desc: '촛불 꺼진 연회장 한가운데 붉은 침식이 가득 담긴 성배가 놓여 있다. 마시면 광기 어린 힘이 솟아오를 듯하다.',
        dejavuChoice: {
      id: 'dejavu_banquet',
      label: '✨ [데자뷰] 성배 가장자리의 침식만 걷어내고 재빨리 회수한다',
      safe: true,
      isDejavu: true,
      successText: '광신도들을 깨우지 않고 성배를 챙겼다! 전원 침식 +7로 줄이고 [🍷 심연의 성배] 획득!',
      onSuccess: (run, _hero, helpers) => {
        if (helpers && helpers.damagePartyMental) helpers.damagePartyMental(0, 7);
        else run.heroes.forEach((h) => applyMentalFallback(h, 0, 7));
        if (helpers && helpers.grantRelic) return helpers.grantRelic('abyss_chalice');
      },
    },
    choices: [
      {
        id: 'drink_chalice',
        label: '성배를 마시고 그대로 가져간다 (무판정)',
        safe: true,
        successText: '검붉은 술이 혈관을 태운다! 전원 침식 +14, 이벤트 전용 유물 [🍷 심연의 성배] 즉시 획득!',
        onSuccess: (run, _hero, helpers) => {
          if (helpers && helpers.damagePartyMental) helpers.damagePartyMental(0, 14);
          else run.heroes.forEach((h) => applyMentalFallback(h, 0, 14));
          if (helpers && helpers.grantRelic) return helpers.grantRelic('abyss_chalice');
        },
      },
      {
        id: 'purify_chalice',
        label: '침식만 정화해 비우고 성배를 챙긴다',
        mod: -30,
        aptitude: ['daniel', 'seraphina', 'garen'],
        aptitudeLabel: '다니엘·세라피나·가렌 적성 +15%',
        successText: '침식을 깨끗이 비워냈다! 페널티 없이 [🍷 심연의 성배] 획득!',
        critSuccessText: '🌟 [대성공!] 정화 파동이 결사대 전체를 감쌌다! [🍷 심연의 성배] 획득 & 전원 침식 -10!',
        failText: '성배의 광신도들이 깨어났다! [검은 성가대]와 즉시 교전 (승리 시 [🍷 심연의 성배] 확정 지급).',
        critFailText: '💀 [대실패!] 연회장이 어둠에 잠겼다! 전원 침식 +15 & [맹목 2턴] 상태로 [검은 성가대]와 교전 (승리 시 유물 지급).',
        onSuccess: (_run, _hero, helpers) => {
          if (helpers && helpers.grantRelic) return helpers.grantRelic('abyss_chalice');
        },
        onCritSuccess: (run, _hero, helpers) => {
          run.heroes.forEach((h) => healHeroInEvent(h, 0, 0, 10));
          if (helpers && helpers.grantRelic) return helpers.grantRelic('abyss_chalice');
        },
        onFail: (_run, _hero, helpers) => {
          if (helpers && helpers.triggerCombat) {
            helpers.triggerCombat({
              tier: 'normal',
              formationId: 'dark_choir',
              bonusRelicId: 'abyss_chalice',
            });
          }
        },
        onCritFail: (run, _hero, helpers) => {
          if (helpers && helpers.damagePartyMental) helpers.damagePartyMental(0, 15);
          else run.heroes.forEach((h) => applyMentalFallback(h, 0, 15));
          if (helpers && helpers.triggerCombat) {
            helpers.triggerCombat({
              tier: 'normal',
              formationId: 'dark_choir',
              bonusRelicId: 'abyss_chalice',
              startPenalty: { blindTurns: 2 },
            });
          }
        },
      },
    ],
  },

  // === [전멸] 인카운터 (절필 난이도 전용) ===
  {
    id: 'judges_gaze',
    tier: 'annihilation',
    title: '심판자의 시선',
    desc: '하늘이 갈라지며 황궁 꼭대기에서 솔로몬의 시선이 결사대를 직시한다. 72악마의 위압이 구역 전체를 짓누른다.',
    dejavuChoice: {
      id: 'dejavu_gaze',
      label: '✨ [데자뷰] 3초 주기의 황궁 외벽 사각지대로 은폐한다',
      safe: true,
      isDejavu: true,
      successText: '시선을 완벽히 피했다! 전원 체력 -8만 입고 전원 생존.',
      onSuccess: (run, _hero, helpers) => {
        if (helpers && helpers.damageParty) helpers.damageParty(8);
        else run.heroes.forEach((h) => { if (h.alive) h.hp = Math.max(0, h.hp - 8); });
      },
    },
    choices: [
      {
        id: 'stare_back',
        label: '끝까지 버티며 솔로몬의 시선을 마주한다',
        mod: -45,
        aptitude: ['joel', 'garen', 'laila'],
        aptitudeLabel: '조엘·가렌·라일라 적성 +15%',
        successText: '기적적으로 시선을 튕겨냈다! 지정 영웅 각성 진행 +16 & 전원 정신력 +25!',
        critSuccessText: '🌟 [대성공!] 황제의 위압을 정면으로 꺾었다! 지정 영웅 피데스 즉시 각성 & 전원 침식 -10 · 정신 +25!',
        failText: '시선에 삼켜졌다... 지정 영웅 즉시 완전 침식(영구 이탈) & 나머지 아군 정신력 -30!',
        onSuccess: (run, hero, helpers) => {
          const prog = addFidesInEvent(run, hero, 16, helpers, '심판자의 시선 극복');
          run.heroes.forEach((h) => healHeroInEvent(h, 0, 25, 0));
          return prog;
        },
        onCritSuccess: (run, hero) => {
          awakenHeroInEvent(run, hero);
          run.heroes.forEach((h) => healHeroInEvent(h, 0, 25, 10));
        },
        onFail: (run, hero, helpers) => {
          if (hero) {
            hero.alive = false;
            hero.corrupted = true;
            hero.hp = 0;
            hero.san = 0;
            hero.isNearDeath = false;
            hero.isPanicked = false;
          }

          if (helpers && helpers.damagePartyMental) helpers.damagePartyMental(30, 0);
          else run.heroes.forEach((h) => applyMentalFallback(h, 30, 0));
        },
      },
      {
        id: 'decoy',
        label: '지정 영웅이 미끼가 되어 파티를 살린다 (무판정)',
        safe: true,
        successText: '지정 영웅이 희생하여 나머지 동료들이 무사히 빠져나왔습니다.',
        onSuccess: (_run, hero) => {
          if (hero) {
            hero.alive = false;
            hero.hp = 0;
            hero.isNearDeath = false;
            hero.isPanicked = false;
          }
        },
      },
    ],
  },
  {
    id: 'fifteen_echoes',
    tier: 'annihilation',
    title: '15번의 메아리',
    desc: '길잡이의 검은 불꽃이 격렬히 흔들린다. 과거 전멸했던 15개 시간선의 글로리아와 동료들의 비명이 한꺼번에 밀려든다.',
    dejavuChoice: {
      id: 'dejavu_echoes',
      label: '✨ [데자뷰] 조언자의 목소리로 비명을 잠재운다',
      safe: true,
      isDejavu: true,
      successText: '당신은 이미 이 비명의 끝을 알고 있다. 전원 정신력 +30 회복!',
      onSuccess: (run) => {
        run.heroes.forEach((h) => healHeroInEvent(h, 0, 30, 0));
      },
    },
    choices: [
      {
        id: 'embrace_fides',
        label: '🌟 [피데스 각성 전용] 모든 시간선의 기억을 정면으로 받아들인다',
        safe: true,
        requiresFides: true,
        successText: '흔들리지 않는 신념으로 메아리를 승화했다! 전원 침식 0 초기화(임계무시) & 최대 정신력 +15!',
        onSuccess: (run) => {
          run.heroes.forEach((h) => {
            if (!h.alive) return;
            h.erosion = 0;
            h.baseMaxSan += 15;
            h.san = h.baseMaxSan;
            h.isPanicked = false;
            h.panicFails = 0;
          });
        },
      },
      {
        id: 'endure_echo',
        label: '지정 영웅이 정신적 충격을 대신 떠안는다',
        mod: -40,
        aptitude: ['seraphina', 'ella', 'daniel'],
        aptitudeLabel: '세라피나·엘라·다니엘 적성 +15%',
        successText: '가까스로 버텨냈다! 지정 영웅 침식 +20으로 파티를 보호했다.',
        failText: '정신이 붕괴되었다! 파티 전원 정신력 0 & 침식 +35!',
        onSuccess: (_run, hero, helpers) => {
          if (helpers && helpers.damageHeroMental) helpers.damageHeroMental(hero, 0, 20);
          else applyMentalFallback(hero, 0, 20);
        },
        onFail: (run, _hero, helpers) => {
          if (helpers && helpers.damagePartyMental) helpers.damagePartyMental(9999, 35);
          else run.heroes.forEach((h) => applyMentalFallback(h, 9999, 35));
        },
      },
    ],
  },
  {
    id: 'demon_whisper',
    tier: 'annihilation',
    title: '72악마의 속삭임',
    desc: '명계의 틈새에서 봉인되지 못한 악마의 잔재가 달콤한 제안을 건넨다. 솔로몬을 꺾을 절대적인 힘을 주겠노라고.',
    dejavuChoice: {
      id: 'dejavu_demon',
      label: '✨ [데자뷰] 거짓 서약으로 마력만 역흡수한다 (함정 간파!)',
      safe: true,
      isDejavu: true,
      successText: '배신의 족쇄를 끊고 힘만 챙겼다! 이번 런 파티 최대 마나 +1 영구 상승!',
      onSuccess: (run) => {
        run.bonusMaxMana = (run.bonusMaxMana || 0) + 1;
      },
    },
    choices: [
      {
        id: 'accept_demon',
        label: '악마의 힘을 받아들인다 (전원 체력 100% & 최대 마나 +1)',
        safe: true,
        successText: '압도적인 힘이 깃들었다! 전원 체력 100% 회복 & 최대 마나 +1. (…어딘가 불길한 족쇄가 느껴진다)',
        onSuccess: (run) => {
          run.bonusMaxMana = (run.bonusMaxMana || 0) + 1;
          run.demonBetrayal = true;
          run.heroes.forEach((h) => {
            if (!h.alive) return;
            h.hp = h.maxHp;
            h.isNearDeath = false;
          });
        },
      },
      {
        id: 'seal_rift',
        label: '제안을 거부하고 틈새를 봉인한다',
        mod: -40,
        aptitude: ['daniel', 'seraphina', 'kain'],
        aptitudeLabel: '다니엘·세라피나·카인 적성 +15%',
        successText: '틈새를 완벽히 닫았다! 전원 침식 -15 (임계점 무시) & 정신력 +20.',
        failText: '틈새가 폭발했다! 전원 체력 절반 손실 & 침식 +25.',
        onSuccess: (run) => {
          run.heroes.forEach((h) => healHeroInEvent(h, 0, 20, 15));
        },
        onFail: (run, _hero, helpers) => {
          if (helpers && helpers.damagePartyPercent) {
            helpers.damagePartyPercent(0.5);
          } else {
            run.heroes.forEach((h) => {
              if (!h.alive) return;
              const loss = h.isNearDeath || h.hp <= 0 ? 1 : Math.max(1, Math.floor(h.hp * 0.5));
              h.hp = Math.max(0, h.hp - loss);
              if (h.hp === 0) h.isNearDeath = true;
            });
          }

          if (helpers && helpers.damagePartyMental) helpers.damagePartyMental(0, 25);
          else run.heroes.forEach((h) => applyMentalFallback(h, 0, 25));
        },
      },
    ],
  },

  // === 신규 전멸 C3: 절필 전용 맵 변이 + 시간 역행 ===
  {
    id: 'rift_convergence',
    tier: 'annihilation',
    title: '인과율의 균열점',
    desc: '수도 한가운데 시공간이 찢어져 과거와 미래가 겹쳐 보인다. 균열에 손을 넣으면 시간의 흐름조차 거스를 수 있을 것 같다.',
        dejavuChoice: {
      id: 'dejavu_rift',
      label: '✨ [데자뷰] 균열의 안전한 틈새만 밟아 시간을 살짝 되돌린다',
      safe: true,
      isDejavu: true,
      successText: '반동 없이 균열을 지나쳤다! D-DAY -1턴 되감기 & 전원 침식 -8(임계점 무시)!',
      onSuccess: (run, _hero, helpers) => {
        if (helpers && helpers.rewindDay) helpers.rewindDay(1);
        else run.dayTurn = Math.max(0, run.dayTurn - 1);
        run.heroes.forEach((h) => healHeroInEvent(h, 0, 0, 8));
      },
    },
    choices: [
      {
        id: 'rewind_time',
        label: '시간을 억지로 되감는다 (무판정 · D-DAY -2턴)',
        safe: true,
        successText: '시간이 역행했다! D-DAY -2턴 되감기! 대신 반경 2칸 일반 구역 전부 [정예] 변이 & 지정 영웅 영구 스티그마 1장!',
        onSuccess: (run, hero, helpers) => {
          if (helpers && helpers.rewindDay) helpers.rewindDay(2);
          else run.dayTurn = Math.max(0, run.dayTurn - 2);
          if (hero && helpers && helpers.addStigma) helpers.addStigma(hero);
          if (helpers && helpers.mutateNearbyNodes) {
            const cnt = helpers.mutateNearbyNodes({ radius: 2, fromTypes: ['combat'], toType: 'elite', maxCount: 99 });
            return cnt > 0 ? `(주변 ${cnt}개 구역 정예 변이)` : '';
          }
        },
      },
      {
        id: 'close_rift',
        label: '균열을 닫고 틈새 속 유물을 건져낸다',
        mod: -35,
        aptitude: ['daniel', 'ria', 'seraphina'],
        aptitudeLabel: '다니엘·리아·세라피나 적성 +15%',
        successText: '균열을 닫아냈다! D-DAY -1턴 되감기 & 미보유 이벤트 유물 1종 획득!',
        critSuccessText: '🌟 [대성공!] 시공간이 결사대 편에 섰다! D-DAY -2턴 되감기 + 이벤트 유물 1종 + 전원 침식 -15!',
        failText: '균열 속에서 인과율의 수호자가 쏟아졌다! 정예 [쌍둥이 인과율 직조자]와 즉시 교전!',
        critFailText: '💀 [대실패!] 침식 파동이 폭발했다! 전원 침식 +18 상태로 정예 [쌍둥이 인과율 직조자]와 교전!',
        onSuccess: (run, _hero, helpers) => {
          if (helpers && helpers.rewindDay) helpers.rewindDay(1);
          else run.dayTurn = Math.max(0, run.dayTurn - 1);
          if (helpers && helpers.grantRelic) return helpers.grantRelic(null, 'event');
        },
        onCritSuccess: (run, _hero, helpers) => {
          if (helpers && helpers.rewindDay) helpers.rewindDay(2);
          else run.dayTurn = Math.max(0, run.dayTurn - 2);
          run.heroes.forEach((h) => healHeroInEvent(h, 0, 0, 15));
          if (helpers && helpers.grantRelic) return helpers.grantRelic(null, 'event');
        },
        onFail: (_run, _hero, helpers) => {
          if (helpers && helpers.triggerCombat) {
            helpers.triggerCombat({ tier: 'elite', formationId: 'twin_weavers' });
          }
        },
        onCritFail: (run, _hero, helpers) => {
          if (helpers && helpers.damagePartyMental) helpers.damagePartyMental(0, 18);
          else run.heroes.forEach((h) => applyMentalFallback(h, 0, 18));
          if (helpers && helpers.triggerCombat) {
            helpers.triggerCombat({ tier: 'elite', formationId: 'twin_weavers' });
          }
        },
      },
    ],
  },
];

// 난이도에 맞는 사건 풀에서 추첨 (연쇄 전용 제외 · 이번 런 중복 회피)
export function pickEncounterForDifficulty(diffId, forceTier = null, excludeIds = []) {
  const randomPool = ENCOUNTERS.filter((e) => !e.chainOnly);
  let pool = [];
  if (forceTier) {
    pool = randomPool.filter((e) => e.tier === forceTier);
  } else if (diffId === 'jeolpil') {
    pool = randomPool;
  } else if (diffId === 'toego') {
    pool = randomPool.filter((e) => e.tier === 'normal' || e.tier === 'despair');
  } else {
    pool = randomPool.filter((e) => e.tier === 'normal');
  }

  if (Array.isArray(excludeIds) && excludeIds.length > 0) {
    const unseen = pool.filter((e) => !excludeIds.includes(e.id));
    if (unseen.length > 0) pool = unseen;
  }
  return pool[Math.floor(Math.random() * pool.length)] || randomPool[0] || ENCOUNTERS[0];
}

export function calcEncounterChance(hero, choice, arachne = []) {
  if (!hero || choice.safe) return 100;
  const hasApt = Boolean(choice.aptitude && choice.aptitude.includes(hero.id));
  const aptBonus = hasApt ? (arachne.includes('insight_2A') ? 30 : 15) : 0;
  const webBonus = arachne.includes('insight_1A') ? 10 : 0;
  return Math.max(5, Math.min(100, hero.san + (choice.mod || 0) + aptBonus + webBonus));
}
