// 1. 영웅 8인 초기 기본 덱 (각 5장 — 카인 방어 해체 리메이크 & 밸런스 개편)
export const HERO_STARTER_DECKS = {
  laila: [
    { id: 'laila_shot', name: '정밀 사격', cost: 1, type: 'attack', damage: 8, critBonus: 15, desc: '피해 8 (치명타 +15%)' },
    { id: 'laila_shot', name: '정밀 사격', cost: 1, type: 'attack', damage: 8, critBonus: 15, desc: '피해 8 (치명타 +15%)' },
    { id: 'laila_stop', name: '저지 탄환', cost: 1, type: 'attack', damage: 6, delay: 1, swift: true, desc: '[신속] 피해 6, 적 카운트 +1' },
    { id: 'laila_step', name: '숲의 그림자', cost: 1, type: 'buffShield', shield: 4, evade: 1, nextAtkBonus: 3, swift: true, desc: '[신속] 선택 아군 보호막 +4 & 회피 +1, 다음 공격 +3' },
    { id: 'laila_aim', name: '심장 겨냥', cost: 2, type: 'attack', damage: 12, retain: true, chargeMax: 3, chargeDmg: 5, chargeCritAt: 2, desc: '[보존/축적] 피해 12 (턴당 +5, 최대 3중첩 · 2중첩↑ 확정 치명타)' },
  ],
    joel: [
    { id: 'joel_strike', name: '제국 검술', cost: 1, type: 'attack', damage: 10, selfShield: 4, desc: '피해 10, 자신 보호막 +4' },
    { id: 'joel_strike', name: '제국 검술', cost: 1, type: 'attack', damage: 10, selfShield: 4, desc: '피해 10, 자신 보호막 +4' },
    { id: 'joel_bash', name: '방패 강타', cost: 1, type: 'attack', damage: 8, shieldDmgRatio: 0.5, applyStatus: { id: 'stun', stacks: 1 }, desc: '피해 8 + 자신 보호막의 50% 추뎀, 적에게 [기절 1]' },
    { id: 'joel_oath', name: '기사의 맹세', cost: 1, type: 'shield', shield: 10, taunt: true, desc: '선택 아군 보호막 +10, 선택 적 도발' },
    { id: 'joel_wall', name: '수호 진형', cost: 2, type: 'allShield', shield: 8, selfCounter: 8, retain: true, desc: '[보존] 모든 아군 보호막 +8, 자신 반격 +8' },
  ],
  ella: [
    { id: 'ella_gear', name: '태엽 방벽기', cost: 1, type: 'shield', shield: 8, desc: '선택 아군 보호막 +8' },
    { id: 'ella_gear', name: '태엽 방벽기', cost: 1, type: 'shield', shield: 8, desc: '선택 아군 보호막 +8' },
    { id: 'ella_steam', name: '증기 교란탄', cost: 1, type: 'allAttack', damage: 5, delaySelected: 1, desc: '모든 적 피해 5, 선택 적 카운트 +1' },
    { id: 'ella_steam', name: '증기 교란탄', cost: 1, type: 'allAttack', damage: 5, delaySelected: 1, desc: '모든 적 피해 5, 선택 적 카운트 +1' },
    { id: 'ella_master', name: '공방의 걸작', cost: 2, type: 'allShield', shield: 6, draw: 1, retain: true, chargeMax: 3, chargeShield: 2, desc: '[보존/축적] 전원 보호막 +6(턴당 +2, 최대 3중첩) & 1장 드로우' },
  ],
  daniel: [
    { id: 'daniel_acid', name: '부식 플라스크', cost: 1, type: 'attack', damage: 8, breakShield: 12, desc: '적 보호막 12 파괴 후 피해 8' },
    { id: 'daniel_acid', name: '부식 플라스크', cost: 1, type: 'attack', damage: 8, breakShield: 12, desc: '적 보호막 12 파괴 후 피해 8' },
    { id: 'daniel_throw', name: '연금 투척', cost: 1, type: 'attack', damage: 10, desc: '적에게 피해 10' },
    { id: 'daniel_throw', name: '연금 투척', cost: 1, type: 'attack', damage: 10, desc: '적에게 피해 10' },
    { id: 'daniel_extract', name: '침식 추출', cost: 2, type: 'purifyAttack', purify: 8, baseDamage: 8, retain: true, desc: '[보존] 선택 아군 침식 -8(임계 내), 기본 피해 8 + 제거량×2 피해' },
  ],
  kain: [
    { id: 'kain_throw', name: '견제 투척', cost: 1, type: 'attack', damage: 2, hits: 3, keepMark: true, applyMark: 3, desc: '적에게 2×3 연타, 대상 표식 +3 (표식 미소모)' },
    { id: 'kain_throw', name: '견제 투척', cost: 1, type: 'attack', damage: 2, hits: 3, keepMark: true, applyMark: 3, desc: '적에게 2×3 연타, 대상 표식 +3 (표식 미소모)' },
    { id: 'kain_rip', name: '장막 찢기', cost: 1, type: 'attack', damage: 1, hits: 3, swift: true, keepMark: true, stripMarkBonus: 3, desc: '[신속] 1×3 연타, [회피]/[절대방어] 제거 시마다 추가 표식 +3 (표식 미소모)' },
    { id: 'kain_breath', name: '그림자 호흡', cost: 1, type: 'buffShield', shield: 3, evade: 1, applyMarkSelected: 5, desc: '선택 아군 보호막 +3 & [회피 1], 선택 적 표식 +5' },
    { id: 'kain_blindspot', name: '사각 포착', cost: 2, type: 'attack', damage: 2, hits: 4, keepMark: true, applyMark: 4, applyStatus: { id: 'vulnerable', stacks: 2 }, desc: '2×4 연타, 대상 [취약 2] & 표식 +4 (표식 미소모)' },
  ],
  ria: [
    { id: 'ria_flare', name: '신호탄', cost: 1, type: 'flare', draw: 1, markBonus: 5, swift: true, desc: '[신속] 1장 드로우, 선택 적 표식(다음 피격 +5)' },
    { id: 'ria_flare', name: '신호탄', cost: 1, type: 'flare', draw: 1, markBonus: 5, swift: true, desc: '[신속] 1장 드로우, 선택 적 표식(다음 피격 +5)' },
    { id: 'ria_trip', name: '발목 묶기', cost: 1, type: 'attack', damage: 6, delay: 1, swift: true, desc: '[신속] 피해 6, 적 카운트 +1' },
    { id: 'ria_decode', name: '낙인 해독', cost: 1, type: 'decodeStigma', draw: 1, retain: true, desc: '[보존] 패의 스티그마 1장 무료 정화 + 1장 드로우' },
    { id: 'ria_regroup', name: '전술 재정비', cost: 2, type: 'regroup', draw: 2, gainMana: 1, desc: '2장 드로우 + 파티 마나 +1' },
  ],
    seraphina: [
    { id: 'sera_smite', name: '성광의 징벌', cost: 1, type: 'smiteHeal', damage: 9, healLowest: 5, desc: '적에게 피해 9, 체력이 가장 낮은 아군 체력 +5 회복' },
    { id: 'sera_heal', name: '응급 처치', cost: 1, type: 'healHp', heal: 12, retain: true, desc: '[보존] 선택 아군 체력 +12 회복 (빈사 해제)' },
    { id: 'sera_pray', name: '안식의 기도', cost: 1, type: 'healSanPurify', san: 16, purify: 5, desc: '선택 아군 정신 +16 & 침식 -5 (임계점 내)' },
    { id: 'sera_anchor', name: '마음의 닻', cost: 1, type: 'anchorShield', shield: 6, nullify: 1, panicBoost: 35, desc: '선택 아군 보호막 +6 & 절대방어 +1 (패닉 회복률 +35%)' },
    { id: 'sera_rain', name: '성수의 비', cost: 2, type: 'allHeal', damage: 7, heal: 8, san: 8, desc: '모든 적 피해 7, 모든 아군 체력 +8 & 정신 +8 회복' },
  ],
  garen: [
    { id: 'garen_crush', name: '파쇄 타격', cost: 1, type: 'attack', damage: 9, shieldDouble: true, desc: '피해 9 (적 보호막에 2배 피해)' },
    { id: 'garen_crush', name: '파쇄 타격', cost: 1, type: 'attack', damage: 9, shieldDouble: true, desc: '피해 9 (적 보호막에 2배 피해)' },
    { id: 'garen_taunt', name: '도발 태세', cost: 1, type: 'counterTaunt', shield: 8, counter: 8, desc: '자신 보호막 +8, 도발 + 이번 턴 피격 시 8 반격' },
    { id: 'garen_penance', name: '고행', cost: 1, type: 'penance', heal: 8, shield: 6, nullify: 1, nullifyIfPurged: true, desc: '스티그마 1장 임시 소멸, 자신 HP+8·보호막+6 (소멸 성공 시 절대방어+1)' },
    { id: 'garen_mace', name: '심판의 철퇴', cost: 2, type: 'attack', damage: 13, delay: 1, retain: true, chargeMax: 3, chargeDmg: 4, desc: '[보존/축적] 피해 13(턴당 +4, 최대 3중첩), 적 카운트 +1' },
  ],
};

// 2. 전투 승리 보상용 영웅 고유 스킬 풀 (영웅당 5종 · 총 40종)
export const HERO_REWARD_SKILLS = {
  laila: [
    { id: 'laila_r1', name: '관통 저격', cost: 2, type: 'attack', damage: 14, breakShield: 16, critBonus: 25, desc: '적 보호막 16 파괴 후 피해 14 (치명타 +25%)' },
    { id: 'laila_r2', name: '연속 속사', cost: 1, type: 'attack', damage: 5, hits: 2, critBonus: 15, swift: true, desc: '[신속] 5×2 연사 (치명타 +15%)' },
    { id: 'laila_r3', name: '숲의 매복', cost: 1, type: 'buffShield', shield: 6, evade: 1, nextAtkBonus: 6, retain: true, desc: '[보존] 선택 아군 보호막 +6 & 회피 +1, 다음 공격 +6' },
    { id: 'laila_r4', name: '처형 조준', cost: 2, type: 'attack', damage: 12, markOrVulnExecute: true, desc: '피해 12. 대상에 표식 또는 [취약] 보유 시 확정 치명타 & 방어무시' },
    { id: 'laila_r5', name: '은폐 사격', cost: 1, type: 'buffShield', shield: 0, selfEvade: 1, nextAtkBonus: 10, retain: true, exhaust: true, desc: '[보존/소멸] 이번 턴 다음 공격 피해 +10 & 자신 [회피 1]' },
  ],
    joel: [
    { id: 'joel_r1', name: '결사 방어', cost: 2, type: 'shield', shield: 14, nullify: 1, taunt: true, retain: true, desc: '[보존] 선택 아군 보호막 +14 & 절대방어 +1, 선택 적 도발' },
    { id: 'joel_r2', name: '기사단의 저지', cost: 1, type: 'attack', damage: 9, applyStatus: { id: 'stun', stacks: 2 }, swift: true, desc: '[신속] 피해 9, 적에게 [기절 2]' },
    { id: 'joel_r3', name: '철벽의 반격', cost: 2, type: 'counterTaunt', shield: 14, counter: 14, desc: '자신 보호막 +14, 도발 & 피격 시 14 반격' },
    { id: 'joel_r4', name: '방패 강습', cost: 1, type: 'shieldSlam', minDamage: 8, applyStatus: { id: 'weak', stacks: 1 }, desc: '자신의 현재 보호막 수치만큼 피해(최소 8) & 대상 [약화 1]' },
    { id: 'joel_r5', name: '성채의 서약', cost: 2, type: 'allShield', shield: 10, allStatus: { id: 'regen', stacks: 3 }, selfStatus: { id: 'nullify', stacks: 1 }, retain: true, exhaust: true, desc: '[보존/소멸] 전원 보호막 +10 & [재생 3], 조엘 [절대방어 1]' },
  ],
  ella: [
    { id: 'ella_r1', name: '고압 증기포', cost: 2, type: 'allAttack', damage: 10, stunSelected: 2, desc: '모든 적 피해 10, 선택 적에게 [기절 2]' },
    { id: 'ella_r2', name: '예비 태엽 배포', cost: 1, type: 'allShield', shield: 5, draw: 1, swift: true, desc: '[신속] 모든 아군 보호막 +5, 카드 1장 드로우' },
    { id: 'ella_r3', name: '긴급 과부하', cost: 1, type: 'regroup', draw: 2, gainMana: 2, exhaust: true, desc: '[소멸] 카드 2장 드로우 & 파티 마나 +2 (순이득 +1)' },
    { id: 'ella_r4', name: '태엽 역회전', cost: 1, type: 'rewindClock', delay: 2, chargeBoost: 1, desc: '선택 적 카운트 +2 & 패의 모든 [축적] 카드 중첩 +1' },
    { id: 'ella_r5', name: '과열 증기막', cost: 2, type: 'allShield', shield: 8, allEnemyStatuses: [{ id: 'burn', stacks: 3 }, { id: 'weak', stacks: 1 }], exhaust: true, desc: '[소멸] 전원 보호막 +8, 모든 적 [화상 3] & [약화 1]' },
  ],
  daniel: [
    { id: 'daniel_r1', name: '강산 용해탄', cost: 2, type: 'attack', damage: 12, breakShield: 18, shieldDouble: true, retain: true, chargeMax: 3, chargeDmg: 4, chargeBreak: 4, desc: '[보존/축적] 보호막 18파괴·2배 피해 12 (턴당 피해·파괴 +4)' },
    { id: 'daniel_r2', name: '촉매 조제', cost: 1, type: 'regroup', draw: 1, gainMana: 2, swift: true, exhaust: true, desc: '[신속/소멸] 1장 드로우 & 파티 마나 +2 (마나 펌핑)' },
    { id: 'daniel_r3', name: '심연 정제', cost: 1, type: 'purifyAttack', purify: 12, retain: true, desc: '[보존] 선택 아군 침식 -12(임계점 내), 제거량×2 피해' },
    { id: 'daniel_r4', name: '부식 촉매', cost: 1, type: 'dotDetonate', applyStatuses: [{ id: 'burn', stacks: 2 }, { id: 'bleed', stacks: 2 }], desc: '대상에게 [화상 2]·[출혈 2] 부여 후 출혈·화상 즉시 1회 추가 발동' },
    { id: 'daniel_r5', name: '연금술사의 비약', cost: 1, type: 'elixir', san: 15, cleanseAll: true, gainMana: 1, retain: true, exhaust: true, desc: '[보존/소멸] 선택 아군 정신 +15 & 디버프 전부 해제, 마나 +1' },
  ],
  kain: [
    { id: 'kain_r1', name: '연쇄 표창', cost: 1, type: 'attack', damage: 1, hits: 4, swift: true, keepMark: true, applyMark: 4, desc: '[신속] 적에게 1×4 연타, 대상 표식 +4 (표식 미소모)' },
    { id: 'kain_r2', name: '급소 노출', cost: 1, type: 'attack', damage: 2, hits: 2, retain: true, keepMark: true, doubleMark: true, doubleMarkCap: 24, desc: '[보존] 2×2 연타, 대상의 현재 표식 수치 2배 증폭 (최대 +24 · 표식 미소모)' },
    { id: 'kain_r3', name: '안개 교란', cost: 1, type: 'allAttack', damage: 1, hits: 2, swift: true, keepMark: true, targetEvade: 2, desc: '[신속] 모든 적에게 1×2 연타(광역 절대방어 해체), 선택 아군 [회피 2]' },
    { id: 'kain_r4', name: '잿빛 낙인탄', cost: 2, type: 'attack', damage: 2, hits: 3, keepMark: true, applyStatuses: [{ id: 'weak', stacks: 2 }, { id: 'vulnerable', stacks: 2 }, { id: 'bleed', stacks: 3 }], desc: '적에게 2×3 연타, 대상 [약화 2]·[취약 2]·[출혈 3] 부여 (표식 미소모)' },
    { id: 'kain_r5', name: '그림자 매복', cost: 1, type: 'markDoubleBuff', retain: true, exhaust: true, draw: 1, desc: '[보존/소멸] 이번 턴 적에게 부여하는 표식 수치 2배 & 카드 1장 드로우' },
  ],
  ria: [
    { id: 'ria_r1', name: '연막탄 투척', cost: 1, type: 'allShield', shield: 4, targetEvade: 1, draw: 1, swift: true, desc: '[신속] 전원 보호막 +4, 선택 아군 회피 +1, 1장 드로우' },
    { id: 'ria_r2', name: '함정 와이어', cost: 1, type: 'allAttack', damage: 4, stunSelected: 1, delaySelected: 1, swift: true, desc: '[신속] 모든 적 피해 4, 선택 적 [기절 1] & 카운트 +1' },
    { id: 'ria_r3', name: '암호 해독', cost: 0, type: 'decodeStigma', draw: 2, swift: true, retain: true, exhaust: true, desc: '[0코/신속/보존/소멸] 패의 스티그마 1장 정화 + 2장 드로우' },
    { id: 'ria_r4', name: '전장 분석', cost: 1, type: 'fieldAnalysis', allEnemyStatuses: [{ id: 'vulnerable', stacks: 1 }], blindReduce: 2, draw: 1, swift: true, exhaust: true, desc: '[신속/소멸] 모든 적 [취약 1], 맹목 -2턴, 카드 1장 드로우' },
    { id: 'ria_r5', name: '침묵의 교란', cost: 1, type: 'silenceSwiftPunish', draw: 2, retain: true, exhaust: true, desc: '[보존/소멸] 카드 2장 드로우 & 이번 턴 적의 [신속 감시] 무효화' },
  ],
    seraphina: [
    { id: 'sera_r1', name: '치유의 등불', cost: 2, type: 'allHeal', heal: 14, san: 14, desc: '모든 아군 체력 +14 & 정신력 +14 회복' },
    { id: 'sera_r2', name: '성녀의 축복', cost: 1, type: 'healSanPurify', san: 20, purify: 8, swift: true, desc: '[신속] 선택 아군 정신 +20 & 침식 -8 정화' },
    { id: 'sera_r3', name: '생명의 고동', cost: 1, type: 'healHp', heal: 14, nullify: 1, swift: true, retain: true, desc: '[신속/보존] 선택 아군 체력 +14 & 절대방어 +1' },
    { id: 'sera_r4', name: '정화의 성가', cost: 1, type: 'smiteHeal', damage: 7, heal: 8, cleanseCount: 1, swift: true, desc: '[신속] 적에게 피해 7, 선택 아군 체력 +8 & 해로운 상태이상 1종 해제' },
    { id: 'sera_r5', name: '구원의 광휘', cost: 2, type: 'salvationNova', damage: 10, sanScalePct: 0.15, sanScaleMax: 15, allSan: 6, desc: '모든 적 피해 10 + 파티 최고 정신력의 15% 추뎀(최대 +15), 전원 정신 +6' },
  ],
  garen: [
    { id: 'garen_r1', name: '철퇴 분쇄', cost: 2, type: 'attack', damage: 14, shieldDouble: true, applyStatus: { id: 'stun', stacks: 2 }, desc: '피해 14 (보호막 2배), 적에게 [기절 2]' },
    { id: 'garen_r2', name: '고통 감내', cost: 1, type: 'penance', heal: 10, shield: 10, nullify: 1, nullifyIfPurged: true, swift: true, desc: '[신속] 스티그마 1장 임시 소멸, HP+10·보호막+10 (소멸 성공 시 절대방어+1)' },
    { id: 'garen_r3', name: '불굴의 응징', cost: 1, type: 'counterTaunt', shield: 11, counter: 12, desc: '자신 보호막 +11, 도발 & 피격 시 12 반격' },
    { id: 'garen_r4', name: '피의 서약', cost: 1, type: 'bloodOath', selfErosion: 6, selfStatus: { id: 'power', stacks: 2 }, counter: 10, taunt: true, desc: '자신 침식 +6, 자신 [힘 2]·반격 +10 & 선택 적 도발' },
    { id: 'garen_r5', name: '응보의 철퇴', cost: 2, type: 'retributionAttack', damage: 10, perHitBonus: 3, maxBonus: 18, retain: true, desc: '[보존] 피해 10 + 이번 전투 가렌 피격·반격 횟수×3 추뎀(최대 +18)' },
  ],
};

// 3. 전투 승리 보상용 공용 스킬 풀 (12종)
export const COMMON_REWARD_CARDS = [
  { id: 'com_focus', name: '결사대의 결의', cost: 1, type: 'allShield', shield: 6, draw: 1, desc: '[공용] 모든 아군 보호막 +6, 카드 1장 드로우' },
  { id: 'com_strike', name: '급소 찌르기', cost: 1, type: 'attack', damage: 9, critBonus: 15, swift: true, desc: '[공용/신속] 적에게 피해 9 (치명타 +15%)' },
  { id: 'com_calm', name: '등불의 온기', cost: 1, type: 'healSan', san: 16, shield: 6, retain: true, desc: '[공용/보존] 선택 아군 정신력 +16, 보호막 +6' },
  { id: 'com_disrupt', name: '충격 수류탄', cost: 1, type: 'attack', damage: 6, applyStatus: { id: 'stun', stacks: 1 }, swift: true, desc: '[공용/신속] 피해 6, 적에게 [기절 1]' },
  { id: 'com_evade', name: '긴급 회피 기동', cost: 1, type: 'buffShield', shield: 4, evade: 1, nextAtkBonus: 3, swift: true, retain: true, desc: '[공용/신속/보존] 선택 아군 보호막 +4 & 회피 +1, 다음 공격 +3' },
  { id: 'com_aegis', name: '성스러운 수호부', cost: 1, type: 'shield', shield: 4, nullify: 1, retain: true, desc: '[공용/보존] 선택 아군 보호막 +4 & 절대방어 +1' },
  { id: 'com_overclock', name: '심지 태우기', cost: 0, type: 'burnWick', gainMana: 2, targetErosion: 8, swift: true, exhaust: true, desc: '[공용/신속/소멸] 파티 마나 +2, 선택 아군 침식 +8' },
  { id: 'com_blood_ink', name: '금단의 필사', cost: 1, type: 'bloodInk', draw: 3, addTempStigma: 1, desc: '[공용] 카드 3장 드로우, 패에 임시 스티그마 1장 추가' },
  { id: 'com_cleanse', name: '맑은 등유', cost: 1, type: 'cleanseOil', blindReduce: 2, cleanseCount: 2, swift: true, desc: '[공용/신속] 필드 [맹목] -2턴 & 선택 아군 상태이상 2종 해제' },
  { id: 'com_detonate', name: '상처 헤집기', cost: 1, type: 'dotDetonate', damage: 5, desc: '[공용] 적에게 피해 5, 대상의 [출혈]·[화상] 즉시 1회 추가 발동' },
  { id: 'com_phalanx_bash', name: '방벽 반격', cost: 2, type: 'phalanxBash', minDamage: 6, ratio: 0.5, desc: '[공용] 아군 전원 보호막 합산의 50%만큼 모든 적에게 피해 (최소 6)' },
  { id: 'com_retain_guard', name: '침착한 대기', cost: 1, type: 'retainGuard', shieldPerRetain: 3, retain: true, desc: '[공용/보존] 현재 손패의 [보존] 카드 1장당 모든 아군 보호막 +3' },
];
