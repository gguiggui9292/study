export const DIFFICULTIES = {
  gusang: { id: 'gusang', name: '구상', ddayMarks: [14, 28, 42], maxRegress: 15, startTrauma: false, startStigma: false, erosionMult: 0.8, desc: '입문. D-DAY 여유, 침식 완화.' },
  chogo:  { id: 'chogo',  name: '초고', ddayMarks: [12, 24, 36], maxRegress: 15, startTrauma: false, startStigma: false, erosionMult: 0.9, desc: '쉬움. D-DAY 여유, 침식 완화.' },
  jippil: { id: 'jippil', name: '집필', ddayMarks: [10, 20, 30], maxRegress: 15, startTrauma: true,  startStigma: false, erosionMult: 1.0, desc: '표준 난이도. 회귀 시 딥 트라우마 발생.' },
  toego:  { id: 'toego',  name: '퇴고', ddayMarks: [8, 16, 24],  maxRegress: 15, startTrauma: true,  startStigma: false, erosionMult: 1.3, desc: '고난이도. 침식 +30%, D-DAY 단축.' },
  jeolpil:{ id: 'jeolpil',name: '절필', ddayMarks: [7, 14, 21],  maxRegress: 0,  startTrauma: true,  startStigma: false, erosionMult: 1.4, desc: '정사. 회귀 불가! 피데스 각성 완화 & 영구 도감 데자뷰.' },
};

export const ARACHNE_STAGE_SIZE = 680;
export const ARACHNE_CENTER = { x: 340, y: 340 };

// 8방향 방사형 거미줄 노드 (십자 4루트 20노드 + 대각선 4루트 12노드 = 32노드 · 총 60pt)
export const ARACHNE_TREES = [
  // === 12시 (북): 투지 ===
  {
    id: 'fight',
    name: '⚔️ 투지',
    color: '#fb7185',
    nodes: [
      { id: 'fight_1A', tier: 1, cost: 1, icon: '💥', x: 302, y: 235, label: '예리한 일격', desc: '모든 아군 치명타 확률 +10%' },
      { id: 'fight_1B', tier: 1, cost: 1, icon: '⚔️', x: 378, y: 235, label: '맹공 태세', desc: '모든 공격 피해 +3' },
      { id: 'fight_2A', tier: 2, cost: 2, icon: '🔨', x: 288, y: 148, label: '방벽 파쇄', desc: '보호막을 가진 적 공격 시 피해 +8' },
      { id: 'fight_2B', tier: 2, cost: 2, icon: '🩸', x: 392, y: 148, label: '확인 사살', desc: 'HP 50% 이하인 적 공격 시 피해 +4' },
      { id: 'fight_3',  tier: 3, cost: 3, icon: '🔥', x: 340, y: 62,  isKeystone: true, label: '불굴의 투지', desc: '[핵심] 치명타 피격 1회 무효 & 체력 50% 회복 (5노드 쿨타임)' },
    ],
  },
  // === 3시 (동): 의지 ===
  {
    id: 'will',
    name: '💙 의지',
    color: '#facc15',
    nodes: [
      { id: 'will_1A', tier: 1, cost: 1, icon: '🧘', x: 445, y: 302, label: '평정심', desc: '패닉 회복 기본 확률 15% → 30%' },
      { id: 'will_1B', tier: 1, cost: 1, icon: '🛡️', x: 445, y: 378, label: '단단한 내면', desc: '피격 시 받는 정신력 피해 -5 (최소 1)' },
      { id: 'will_2A', tier: 2, cost: 2, icon: '✨', x: 532, y: 288, label: '공명하는 마음', desc: '아군이 정신력을 회복할 때마다 다른 생존 아군도 정신력 +1' },
      { id: 'will_2B', tier: 2, cost: 2, icon: '🕯️', x: 532, y: 392, label: '꺼지지 않는 희망', desc: '매 턴 종료 시 글로리아 희망 +1' },
      { id: 'will_3',  tier: 3, cost: 3, icon: '🌟', x: 618, y: 340, isKeystone: true, label: '절대 신념', desc: '[핵심] 피데스 각성 시 침식 0 초기화 & 피데스 정신력 소모 0' },
    ],
  },
  // === 6시 (남): 통찰 ===
  {
    id: 'insight',
    name: '👁️ 통찰',
    color: '#38bdf8',
    nodes: [
      { id: 'insight_1A', tier: 1, cost: 1, icon: '🎯', x: 378, y: 445, label: '냉철한 판단', desc: '모든 사건 선택지 판정 성공률 +10%' },
      { id: 'insight_1B', tier: 1, cost: 1, icon: '🔭', x: 302, y: 445, label: '등불의 시야', desc: '수도 13×13 맵 시야 범위 +1 (인접 2칸 선행 확인)' },
      { id: 'insight_2A', tier: 2, cost: 2, icon: '📘', x: 392, y: 532, label: '적성 극대화', desc: '사건 판정 시 영웅 적성 보너스 추가 강화' },
      { id: 'insight_2B', tier: 2, cost: 2, icon: '🎲', x: 288, y: 532, label: '인과율 재시도', desc: '사건 판정 실패 시 사건당 1회 리롤 기회 제공' },
      { id: 'insight_3',  tier: 3, cost: 3, icon: '👁️', x: 340, y: 618, isKeystone: true, label: '운명 개변', desc: '[핵심] 탐험 중 인접한 미방문 일반 노드를 다른 유형으로 교체 가능' },
    ],
  },
  // === 9시 (서): 기억 ===
  {
    id: 'memory',
    name: '🕸️ 기억',
    color: '#c084fc',
    nodes: [
      { id: 'memory_1A', tier: 1, cost: 1, icon: '🃏', x: 235, y: 378, label: '잊힌 전술', desc: '출정 시 선두 영웅에게 공용 카드 1장 지급' },
      { id: 'memory_1B', tier: 1, cost: 1, icon: '📑', x: 235, y: 302, label: '되새긴 기술', desc: '출정 시 선두 영웅의 첫 기본 카드 1장 복제' },
      { id: 'memory_2A', tier: 2, cost: 2, icon: '🕊️', x: 148, y: 392, label: '낙인 완화', desc: '영구 스티그마 정화 필요 횟수 감소 (2회 → 1회)' },
      { id: 'memory_2B', tier: 2, cost: 2, icon: '🔮', x: 148, y: 288, label: '저주 억제', desc: '패에 남은 스티그마의 턴 종료 저주 피해 50% 감소' },
      { id: 'memory_3',  tier: 3, cost: 3, icon: '🕸️', x: 62,  y: 340, isKeystone: true, label: '기억의 해방', desc: '[핵심] 맵에서 미극복 딥 트라우마 1장을 즉시 극복(최대정신 +30)' },
    ],
  },
  // === 1:30 (북동 대각선): 맹세 (투지 + 의지) ===
  {
    id: 'oath',
    name: '🔥 맹세',
    color: '#fb923c',
    diagonal: true,
    nodes: [
      { id: 'diag_ne_1', tier: 1, cost: 1, icon: '❤️', x: 450, y: 230, label: '불굴의 체력', desc: '출정 및 합류하는 모든 영웅의 최대 체력 +6' },
      { id: 'diag_ne_2', tier: 2, cost: 2, icon: '🛡️', x: 512, y: 168, label: '전장의 투혼', desc: '전투 시작 시 모든 아군 보호막 +5 및 글로리아 희망 +1' },
      { id: 'diag_ne_3', tier: 3, cost: 3, icon: '👑', x: 574, y: 106, isKeystone: true, label: '불멸의 맹세', desc: '[핵심] 1턴 마나 +1 & 매 턴 시작 시 피데스 각성 영웅에게 [힘 +1]' },
    ],
  },
  // === 4:30 (남동 대각선): 예지 (의지 + 통찰) ===
  {
    id: 'foresight',
    name: '💠 예지',
    color: '#2dd4bf',
    diagonal: true,
    nodes: [
      { id: 'diag_se_1', tier: 1, cost: 1, icon: '💙', x: 450, y: 450, label: '맑은 정신', desc: '출정 및 합류하는 모든 영웅의 기본 최대 정신력 +10' },
      { id: 'diag_se_2', tier: 2, cost: 2, icon: '🫧', x: 512, y: 512, label: '침식 내성', desc: '전투 중 피격으로 받는 모든 침식 수치 -15%' },
      { id: 'diag_se_3', tier: 3, cost: 3, icon: '🔆', x: 574, y: 574, isKeystone: true, label: '등불의 계시', desc: '[핵심] 전투 시작 시 1장 추가 드로우 & 글로리아 희망 최대치 +2 (10→12)' },
    ],
  },
  // === 7:30 (남서 대각선): 탐색 (통찰 + 기억) ===
  {
    id: 'explore',
    name: '🧭 탐색',
    color: '#818cf8',
    diagonal: true,
    nodes: [
      { id: 'diag_sw_1', tier: 1, cost: 1, icon: '⛺', x: 230, y: 450, label: '노련한 행군', desc: '안전 가옥 응급 치료 +15% & 명상 정화(정신+10/침식-5) 강화' },
      { id: 'diag_sw_2', tier: 2, cost: 2, icon: '🎯', x: 168, y: 512, label: '선견지명', desc: '전투 시작 시 모든 적에게 [취약 1] 부여' },
      { id: 'diag_sw_3', tier: 3, cost: 3, icon: '🧭', x: 106, y: 574, isKeystone: true, label: '인과율 관측', desc: '[핵심] 전투 승리 시 생존 전원 HP +5 회복 & 보상 카드 제거 횟수 +1' },
    ],
  },
  // === 10:30 (북서 대각선): 집념 (기억 + 투지) ===
  {
    id: 'tenacity',
    name: '🩸 집념',
    color: '#e879f9',
    diagonal: true,
    nodes: [
      { id: 'diag_nw_1', tier: 1, cost: 1, icon: '⚡', x: 230, y: 230, label: '날카로운 기억', desc: '전투 1턴 동안 모든 아군 치명타 확률 +15%' },
      { id: 'diag_nw_2', tier: 2, cost: 2, icon: '🗡️', x: 168, y: 168, label: '상처의 증폭', desc: '출혈·화상 도트 및 아군 반격 피해 +2' },
      { id: 'diag_nw_3', tier: 3, cost: 3, icon: '💎', x: 106, y: 106, isKeystone: true, label: '잔혹한 회귀', desc: '[핵심] 전투 최대 마나 +1 (매 턴 마나 +1 영구 증가)' },
    ],
  },
];

export const ALL_ARACHNE_NODES = ARACHNE_TREES.flatMap((t) =>
  t.nodes.map((n) => ({ ...n, tree: t.id, treeName: t.name, color: t.color }))
);

// 전체 노드를 전부 오픈하는 데 필요한 총 포인트 (노드 추가 시 자동 갱신)
export const MAX_ARACHNE_POINTS = ALL_ARACHNE_NODES.reduce((sum, n) => sum + n.cost, 0);

// 무방향 거미줄 연결선 (중앙 root + 십자 4방향 + 대각선 4방향 + 동심원 거미줄 교차 다리)
export const ARACHNE_EDGES = [
  // 북 (투지)
  ['root', 'fight_1A'], ['root', 'fight_1B'], ['fight_1A', 'fight_1B'],
  ['fight_1A', 'fight_2A'], ['fight_1B', 'fight_2B'],
  ['fight_2A', 'fight_3'], ['fight_2B', 'fight_3'],
  // 동 (의지)
  ['root', 'will_1A'], ['root', 'will_1B'], ['will_1A', 'will_1B'],
  ['will_1A', 'will_2A'], ['will_1B', 'will_2B'],
  ['will_2A', 'will_3'], ['will_2B', 'will_3'],
  // 남 (통찰)
  ['root', 'insight_1A'], ['root', 'insight_1B'], ['insight_1A', 'insight_1B'],
  ['insight_1A', 'insight_2A'], ['insight_1B', 'insight_2B'],
  ['insight_2A', 'insight_3'], ['insight_2B', 'insight_3'],
  // 서 (기억)
  ['root', 'memory_1A'], ['root', 'memory_1B'], ['memory_1A', 'memory_1B'],
  ['memory_1A', 'memory_2A'], ['memory_1B', 'memory_2B'],
  ['memory_2A', 'memory_3'], ['memory_2B', 'memory_3'],
  // 북동 대각선 (맹세) + 투지↔의지 거미줄 교차 연결
  ['root', 'diag_ne_1'], ['fight_1B', 'diag_ne_1'], ['will_1A', 'diag_ne_1'],
  ['diag_ne_1', 'diag_ne_2'], ['fight_2B', 'diag_ne_2'], ['will_2A', 'diag_ne_2'],
  ['diag_ne_2', 'diag_ne_3'],
  // 남동 대각선 (예지) + 의지↔통찰 거미줄 교차 연결
  ['root', 'diag_se_1'], ['will_1B', 'diag_se_1'], ['insight_1A', 'diag_se_1'],
  ['diag_se_1', 'diag_se_2'], ['will_2B', 'diag_se_2'], ['insight_2A', 'diag_se_2'],
  ['diag_se_2', 'diag_se_3'],
  // 남서 대각선 (탐색) + 통찰↔기억 거미줄 교차 연결
  ['root', 'diag_sw_1'], ['insight_1B', 'diag_sw_1'], ['memory_1A', 'diag_sw_1'],
  ['diag_sw_1', 'diag_sw_2'], ['insight_2B', 'diag_sw_2'], ['memory_2A', 'diag_sw_2'],
  ['diag_sw_2', 'diag_sw_3'],
  // 북서 대각선 (집념) + 기억↔투지 거미줄 교차 연결
  ['root', 'diag_nw_1'], ['memory_1B', 'diag_nw_1'], ['fight_1A', 'diag_nw_1'],
  ['diag_nw_1', 'diag_nw_2'], ['memory_2B', 'diag_nw_2'], ['fight_2A', 'diag_nw_2'],
  ['diag_nw_2', 'diag_nw_3'],
];

const ADJACENCY_MAP = (() => {
  const map = new Map();
  const add = (a, b) => {
    if (!map.has(a)) map.set(a, new Set());
    map.get(a).add(b);
  };
  ARACHNE_EDGES.forEach(([a, b]) => {
    add(a, b);
    add(b, a);
  });
  return map;
})();

export function getArachneNeighbors(nodeId) {
  return ADJACENCY_MAP.has(nodeId) ? [...ADJACENCY_MAP.get(nodeId)] : [];
}

// 중앙(root)에서 활성 노드를 타고 도달 가능한 노드 집합 (BFS)
export function getConnectedActiveNodes(selectedNodes) {
  const activeSet = new Set(selectedNodes || []);
  const visited = new Set(['root']);
  const queue = ['root'];

  while (queue.length > 0) {
    const cur = queue.shift();
    getArachneNeighbors(cur).forEach((next) => {
      if (!visited.has(next) && activeSet.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    });
  }
  visited.delete('root');
  return visited;
}

export function isArachneNodeReachable(selectedNodes, nodeId) {
  const activeSet = new Set(selectedNodes || []);
  activeSet.add('root');
  return getArachneNeighbors(nodeId).some((nb) => activeSet.has(nb));
}

// 기억 T1-A 공용 카드 풀
export const COMMON_CARDS = [
  { id: 'common_focus', name: '전술 집중', cost: 1, type: 'regroup', draw: 2, gainMana: 1, swift: true, desc: '[신속] 2장 드로우 & 마나 +1' },
  { id: 'common_guard', name: '결사 방진', cost: 1, type: 'allShield', shield: 7, desc: '모든 아군 보호막 +7' },
  { id: 'common_strike', name: '급소 찌르기', cost: 1, type: 'attack', damage: 10, critBonus: 25, desc: '피해 10 (치명타 +25%)' },
];

export function createStigmaCard(hero, uid, reducedPurify = false) {
  const purifyLeft = reducedPurify ? 1 : 2;
  return {
    uid,
    id: 'stigma_perm',
    name: '🩸 영구 스티그마',
    cost: 1,
    type: 'stigma',
    isStigma: true,
    tempStigma: false,
    purifyLeft,
    curseHp: 6,
    curseSan: 10,
    unremovable: false,
    ownerHeroId: hero.id,
    ownerName: hero.name,
    desc: `사용해 정화 (남은 ${purifyLeft}회). 패에 남으면 턴 종료 시 저주`,
  };
}

export function createDeepTraumaCard(hero, uid) {
  return {
    uid,
    id: 'deep_trauma_oath',
    name: '🌑 무너진 서약',
    cost: 2,
    type: 'attack',
    damage: 10,
    upgradedDamage: 18,
    isDeepTrauma: true,
    isTraumaWrapped: false,
    traumaUnlocked: false,
    traumaProgress: 0,
    traumaGoal: 2,
    unremovable: true,
    ownerHeroId: hero.id,
    ownerName: hero.name,
    desc: '피해 10. 2회 사용 시 극복(피해 18 & 최대 정신력 +30)',
  };
}

export function wrapCardAsDeepTrauma(cardTemplate, hero, uid) {
  const { ownerLabel: _ol, catalogOwnerId: _co, ...cleanCard } = cardTemplate;
  const origCost = Number(cleanCard.cost || 0);
  const origName = cleanCard.name;
  const origDesc = cleanCard.desc || '';
  return {
    ...cleanCard,
    uid,
    ownerHeroId: hero.id,
    ownerName: hero.name,
    isDeepTrauma: true,
    isTraumaWrapped: true,
    traumaUnlocked: false,
    traumaProgress: 0,
    traumaGoal: 2,
    unremovable: true,
    origName,
    origCost,
    origDesc,
    cost: origCost + 1,
    name: `🌑 ${origName}`,
    desc: `[딥 트라우마 · 비용+1] ${origDesc} (2회 사용 시 극복·원래비용·최대정신+30)`,
  };
}

export function unlockDeepTraumaCardData(card) {
  if (!card || !card.isDeepTrauma || card.traumaUnlocked) return;
  card.traumaUnlocked = true;
  card.traumaProgress = card.traumaGoal || 2;
  if (card.isTraumaWrapped) {
    card.cost = card.origCost;
    card.name = `✨ ${card.origName} (극복)`;
    card.desc = `[극복 완료] ${card.origDesc} (최대 정신력 +30 적용됨)`;
  } else {
    card.name = '✨ 극복된 서약 (강화)';
    if (card.upgradedDamage) card.damage = card.upgradedDamage;
    card.desc = '[해금 완료] 피해 18 (최대 정신력 +30 적용됨)';
  }
}
