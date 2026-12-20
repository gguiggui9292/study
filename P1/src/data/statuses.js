// 범용 상태이상·버프 정의 (회피 · 절대방어 · 기절 · 디버프 정화 지원)
export const STATUS_META = {
  power:      { icon: '💪', name: '힘',      kind: 'buff',   desc: '공격 1타당 피해 +N (연타 2타~ 50% 적용)' },
  regen:      { icon: '💚', name: '재생',    kind: 'buff',   desc: '턴 종료 시 체력 +N 회복 후 -1' },
  evade:      { icon: '💨', name: '회피',    kind: 'buff',   desc: '단일 공격 완전 회피(-1) · 광역 피해 50% 반감(-1) (아군은 새 턴 소멸, 적은 해체까지 유지)' },
  nullify:    { icon: '🔰', name: '절대방어', kind: 'buff',   desc: '단일·광역 무관 다음 공격 1회 완전 무효(-1)' },
  vulnerable: { icon: '🎯', name: '취약',    kind: 'debuff', desc: '받는 피해 +35%, 턴 종료 시 -1' },
  weak:       { icon: '⬇️', name: '약화',    kind: 'debuff', desc: '주는 피해 -25%, 턴 종료 시 -1' },
  bleed:      { icon: '🩸', name: '출혈',    kind: 'debuff', desc: '턴 종료 시 방어무시 피해 N 후 -1' },
  burn:       { icon: '🔥', name: '화상',    kind: 'debuff', desc: '턴 종료 시 피해 N×2 후 절반 감소' },
  stun:       { icon: '💫', name: '기절',    kind: 'debuff', desc: '적: 카운트 대신 -1, 턴 종료 -1(최대 4) / 아군: 패 기절 변환(사용 -1), 턴 종료 -1' },
};

export function initStatuses(entity) {
  if (!entity.statuses || typeof entity.statuses !== 'object') {
    entity.statuses = {};
  }
  return entity.statuses;
}

export function getStatus(entity, statusId) {
  if (!entity || !entity.statuses) return 0;
  return entity.statuses[statusId] || 0;
}

export function addStatus(entity, statusId, amount) {
  if (!entity || !STATUS_META[statusId] || !amount) return 0;
  initStatuses(entity);
  const next = Math.max(0, (entity.statuses[statusId] || 0) + amount);
  if (next === 0) delete entity.statuses[statusId];
  else entity.statuses[statusId] = next;
  return next;
}

// 아군 해로운 상태이상(디버프) 해제 (maxCount개까지 제거, 제거된 이름 배열 반환)
export function cleanseDebuffs(entity, maxCount = 99) {
  if (!entity || !entity.statuses || maxCount <= 0) return [];
  const removed = [];
  const priority = ['stun', 'bleed', 'burn', 'vulnerable', 'weak'];
  for (const id of priority) {
    if (removed.length >= maxCount) break;
    if (entity.statuses[id] > 0) {
      delete entity.statuses[id];
      removed.push(STATUS_META[id].name);
    }
  }
  return removed;
}

// 턴 종료 시 상태이상 도트/회복 및 잔여 턴 감소 처리 (기절은 전투 엔진 턴 단계에서 별도 처리)
export function tickEntityStatuses(entity, handlers) {
  if (!entity || !entity.statuses) return;
  const st = entity.statuses;

  if (st.bleed > 0) {
    const dmg = st.bleed;
    st.bleed -= 1;
    if (st.bleed <= 0) delete st.bleed;
    if (handlers.onDamage) handlers.onDamage(entity, dmg, '출혈', true);
  }
  if (st.burn > 0) {
    const dmg = st.burn * 2;
    st.burn = Math.floor(st.burn / 2);
    if (st.burn <= 0) delete st.burn;
    if (handlers.onDamage) handlers.onDamage(entity, dmg, '화상', false);
  }
  if (st.regen > 0) {
    const heal = st.regen;
    st.regen -= 1;
    if (st.regen <= 0) delete st.regen;
    if (handlers.onHeal) handlers.onHeal(entity, heal, '재생');
  }
  if (st.vulnerable > 0) {
    st.vulnerable -= 1;
    if (st.vulnerable <= 0) delete st.vulnerable;
  }
  if (st.weak > 0) {
    st.weak -= 1;
    if (st.weak <= 0) delete st.weak;
  }
}

export function renderStatusBadges(entity) {
  const pills = [];
  const st = (entity && entity.statuses) || {};

  Object.keys(st).forEach((id) => {
    const val = st[id];
    const meta = STATUS_META[id];
    if (!meta || val <= 0) return;
    pills.push(`<span class="status-pill ${meta.kind}" title="${meta.name}: ${meta.desc}">${meta.icon}${meta.name}${val}</span>`);
  });

  if (entity && entity.counterDmg > 0) {
    pills.push(`<span class="status-pill buff">⚡반격${entity.counterDmg}</span>`);
  }
    if (entity && entity.erosionImmune) {
    pills.push(`<span class="status-pill buff">✨침식면역</span>`);
  }
  if (entity && (entity.fidesErosionHalf || entity.lanternErosionHalf)) {
    pills.push(`<span class="status-pill buff">🛡️침식반감</span>`);
  }
  if (entity && entity.garenSpirit > 0) {
    pills.push(`<span class="status-pill buff">🔥투혼${entity.garenSpirit}</span>`);
  }

  return pills.length > 0 ? `<div class="status-row">${pills.join('')}</div>` : '';
}
