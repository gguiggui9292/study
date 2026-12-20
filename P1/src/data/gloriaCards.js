// 글로리아 희망 카드 전체 8종 (저비용 순환 · 중비용 전술 · 고비용 결전 리밸런싱)
export const ALL_GLORIA_CARDS = [
  {
    id: 'ember',
    name: '꺼지지 않는 불씨',
    cost: 2,
    limitType: 'turn',
    limitMax: 1,
    desc: '선택 아군 보호막 +10 & 디버프(기절 제외) 1종 해제 (완전 방어 시 희망 +1 반환)',
  },
  {
    id: 'burn',
    name: '어둠 태우기',
    cost: 2,
    limitType: 'turn',
    limitMax: 1,
    desc: '패의 모든 스티그마 0코 정화(장당 1드로우) · 필드 [맹목] 해제 & 선택 아군 [기절] -1',
  },
  {
    id: 'guide',
    name: '길잡이의 인솔',
    cost: 3,
    limitType: 'turn',
    limitMax: 1,
    desc: '2장 드로우 (1장은 선택 아군 덱 우선 탐색)',
  },
  {
    id: 'decree',
    name: '황녀의 칙령',
    cost: 3,
    limitType: 'turn',
    limitMax: 1,
    desc: '다음 스킬 카드 1장 비용 -2(최소0) · [신속] · 피해/보호막 +25% (희망은 실소모 마나만큼 충전)',
  },
  {
    id: 'dawn',
    name: '여명',
    cost: 4,
    limitType: 'combat',
    limitMax: 2,
    desc: '모든 적 행동/영창 카운트 +1',
  },
  {
    id: 'conviction',
    name: '꺾이지 않는 신념',
    cost: 4,
    limitType: 'combat',
    limitMax: 2,
    desc: '패닉 즉시 해제(정신35) / 비패닉 시 턴 치명타 +25% & 각성 시 피데스 쿨 -1 (미각성 시 각성 +2)',
  },
  {
    id: 'light',
    name: '이끄는 빛',
    cost: 5,
    limitType: 'combat',
    limitMax: 1,
    desc: '선택 아군 정신 +35, 침식 -15(임계점 50 무시) & 이번 턴 침식 면역',
  },
  {
    id: 'lantern',
    name: '흑염의 등불',
    cost: 7,
    limitType: 'combat',
    limitMax: 1,
    desc: '모든 아군 [절대방어 1] · 정신 +12 & 이번 턴 피격 침식 -50%',
  },
];

export const DEFAULT_GLORIA_IDS = ['ember', 'dawn', 'burn', 'light'];

export function getEquippedGloriaCards(ids) {
  const list = Array.isArray(ids) && ids.length > 0 ? ids : DEFAULT_GLORIA_IDS;
  return list
    .map((id) => ALL_GLORIA_CARDS.find((c) => c.id === id))
    .filter(Boolean);
}

// 아군 해로운 상태이상(디버프) 해제 (maxCount개까지 제거, excludeIds 제외)
export function cleanseDebuffs(entity, maxCount = 99, excludeIds = []) {
  if (!entity || !entity.statuses || maxCount <= 0) return [];
  const excluded = new Set(excludeIds);
  const removed = [];
  const priority = ['stun', 'bleed', 'burn', 'vulnerable', 'weak'];
  for (const id of priority) {
    if (removed.length >= maxCount) break;
    if (excluded.has(id)) continue;
    if (entity.statuses[id] > 0) {
      delete entity.statuses[id];
      removed.push(STATUS_META[id].name);
    }
  }
  return removed;
}
