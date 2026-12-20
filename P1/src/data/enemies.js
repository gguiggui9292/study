// 공용 기절 저항 / 면역 패시브 (개체별 독립 복사용)
const STUN_RESIST_PASSIVE = {
  type: 'stunResist',
  value: 1,
  name: '강인한 정신',
  desc: '턴 종료 시 기절을 추가로 1 더 회복합니다. (턴 종료 기절 -2)',
};

const STUN_IMMUNE_PASSIVE = {
  type: 'stunImmune',
  name: '절대 권능',
  desc: '기절 상태이상에 완전 면역입니다.',
};

// 재사용 기본 적 템플릿 (공격 템포 상향: 빠른 견제/버프 1~2, 강타/광역/기절/맹목 2~3)
const IMPERIAL_SOLDIER_TEMPLATE = {
  id: 'imperial_soldier',
  name: '침식된 제국병',
  maxHp: 38, hp: 38, shield: 10, turnShield: 10,
  maxCount: 2, count: 2, isChant: false,
  passives: [
    { type: 'turnShield', value: 10, name: '제국 방패술', desc: '매 턴 시작 시 보호막 +10을 새로 얻습니다.' },
  ],
  skills: [
    { id: 'slash', name: '침식 연격 (2연타)', weight: 45, count: 2, damage: 6, hits: 2, sanDamage: 4, erosion: 8 },
    { id: 'shield_slam', name: '방패 강타 (기절2)', weight: 30, count: 3, noRepeat: true, damage: 9, sanDamage: 4, erosion: 5, applyStatus: { id: 'stun', stacks: 2 } },
    { id: 'guard_bash', name: '방벽 전개', weight: 25, count: 1, noRepeat: true, damage: 6, sanDamage: 0, erosion: 4, selfShield: 10 },
  ],
};

const RIFT_WHISPER_TEMPLATE = {
  id: 'rift_whisper',
  name: '균열의 속삭임',
  maxHp: 30, hp: 30, shield: 0, turnShield: 0,
  maxCount: 2, count: 2, isChant: false,
  passives: [
    { type: 'thorns', value: 3, name: '광기의 잔향', desc: '직접 공격받을 때마다 공격자에게 피해 3을 반사합니다.' },
  ],
  skills: [
    { id: 'whisper', name: '광기의 속삭임', weight: 40, count: 1, damage: 4, sanDamage: 16, erosion: 8 },
    { id: 'dread_gaze', name: '허무의 응시 (약화2)', weight: 30, count: 2, noRepeat: true, damage: 4, sanDamage: 12, erosion: 6, applyStatus: { id: 'weak', stacks: 2 } },
    { id: 'dark_veil', name: '심연의 장막 (맹목2)', weight: 30, count: 2, noRepeat: true, damage: 3, sanDamage: 10, erosion: 5, applyBlind: 2 },
  ],
};

const RESONATOR_TEMPLATE = {
  id: 'resonator',
  name: '침식 공명체 (특수)',
  maxHp: 56, hp: 56, shield: 8, turnShield: 0,
  maxCount: 3, count: 3, isChant: true,
  passives: [
    { type: 'shieldOnHit', value: 8, chantOnly: true, oncePerTurn: true, name: '영창 반사막', desc: '영창 중 매 턴 최초 피격 1회에 한해 보호막 +8을 얻습니다.' },
    { type: 'regenSelf', value: 3, name: '심연 맥동', desc: '턴 종료 시 자신의 체력을 +3 회복합니다.' },
    { ...STUN_RESIST_PASSIVE },
  ],
  skills: [
    { id: 'resonance', name: '심연 공명 (광역)', weight: 45, isChant: true, count: 3, aoe: true, damage: 8, sanDamage: 12, erosion: 12 },
    { id: 'shock_pulse', name: '충격파 (기절2)', weight: 30, isChant: false, count: 3, noRepeat: true, damage: 10, sanDamage: 8, erosion: 7, applyStatus: { id: 'stun', stacks: 2 } },
    { id: 'pulse_swell', name: '공명 증폭', weight: 25, isChant: false, count: 1, noRepeat: true, damage: 0, sanDamage: 0, erosion: 0, selfShield: 12, selfStatus: { id: 'power', stacks: 2 } },
  ],
};

const INSCRIBER_TEMPLATE = {
  id: 'inscriber',
  name: '낙인 각인사 (특수)',
  maxHp: 44, hp: 44, shield: 6, turnShield: 6,
  maxCount: 2, count: 2, isChant: false,
  passives: [
    { type: 'turnShield', value: 6, name: '서약의 장막', desc: '매 턴 시작 시 보호막 +6을 얻습니다.' },
    { ...STUN_RESIST_PASSIVE },
  ],
  skills: [
    { id: 'inscribe', name: '낙인 새기기', weight: 40, count: 2, damage: 8, sanDamage: 12, erosion: 7, injectStigma: 1 },
    { id: 'hex_mark', name: '균열 표식 (취약2)', weight: 30, count: 2, noRepeat: true, damage: 9, sanDamage: 8, erosion: 6, applyStatus: { id: 'vulnerable', stacks: 2 } },
    { id: 'ink_fog', name: '먹물 암전 (맹목2)', weight: 30, count: 2, noRepeat: true, damage: 5, sanDamage: 14, erosion: 6, applyBlind: 2 },
  ],
};

// 링 구간별 일반(5조합) · 정예(4조합) 편성 풀
export const ENEMY_FORMATIONS = {
  normal: [
    {
      id: 'patrol_squad',
      name: '제국 순찰조',
      minRing: 2, maxRing: 6,
      enemies: [IMPERIAL_SOLDIER_TEMPLATE, RIFT_WHISPER_TEMPLATE],
    },
    {
      id: 'heavy_phalanx',
      name: '중갑 보병대',
      minRing: 2, maxRing: 6,
      enemies: [
        {
          id: 'iron_lancer',
          name: '철갑 창기병',
          maxHp: 44, hp: 44, shield: 10, turnShield: 8,
          maxCount: 2, count: 2, isChant: false,
          passives: [
            { type: 'armorPlate', value: 2, name: '중갑 판금', desc: '직접 피격 시 매 타수마다 받는 피해 -2 (최소 1, 방어무시·도트 제외)' },
            { type: 'turnShield', value: 8, name: '철벽 대열', desc: '매 턴 시작 시 보호막 +8을 얻습니다.' },
          ],
          skills: [
            { id: 'lance_thrust', name: '관통 찌르기', weight: 45, count: 2, damage: 12, sanDamage: 4, erosion: 6 },
            { id: 'pike_wall', name: '창벽 전개', weight: 30, count: 1, noRepeat: true, damage: 6, sanDamage: 0, erosion: 4, selfShield: 12 },
            { id: 'heavy_sweep', name: '횡베기 (약화2)', weight: 25, count: 3, noRepeat: true, aoe: true, damage: 6, sanDamage: 4, erosion: 5, applyStatus: { id: 'weak', stacks: 2 } },
          ],
        },
        {
          id: 'imperial_drummer',
          name: '제국 군악병',
          maxHp: 28, hp: 28, shield: 0, turnShield: 0,
          maxCount: 2, count: 2, isChant: false,
          passives: [
            { type: 'info', name: '전열 고무', desc: '생존 시 아군 적에게 보호막과 힘·행동 가속을 지속적으로 공급합니다.' },
          ],
          skills: [
            { id: 'war_beat', name: '진군 북소리', weight: 45, count: 1, noRepeat: true, damage: 0, sanDamage: 4, erosion: 3, allyShield: 10, allyStatus: { id: 'power', stacks: 1 } },
            { id: 'rally_haste', name: '돌격 신호', weight: 30, count: 1, noRepeat: true, damage: 4, sanDamage: 6, erosion: 4, allyHaste: 1 },
            { id: 'dissonant_horn', name: '불협 나팔 (맹목2)', weight: 25, count: 2, noRepeat: true, damage: 3, sanDamage: 10, erosion: 5, applyBlind: 2 },
          ],
        },
      ],
    },
    {
      id: 'fog_hounds',
      name: '안개 사냥개 무리',
      minRing: 2, maxRing: 5,
      enemies: [
        {
          id: 'erosion_hound',
          name: '침식 사냥개',
          maxHp: 32, hp: 32, shield: 0, turnShield: 0,
          maxCount: 2, count: 2, isChant: false,
          initialStatuses: { evade: 1 },
          passives: [
            { type: 'info', name: '안개 걸음', desc: '전투 시작 시 [회피 1]을 보유합니다.' },
            { type: 'swiftPunish', threshold: 2, shield: 5, name: '기민한 추적', desc: '아군이 한 턴에 [신속] 카드를 2장 사용할 때마다 보호막 +5를 얻습니다.' },
          ],
          skills: [
            { id: 'rend_bite', name: '물어뜯기 (2연타·출혈2)', weight: 50, count: 2, damage: 4, hits: 2, sanDamage: 4, erosion: 6, applyStatus: { id: 'bleed', stacks: 2 } },
            { id: 'howl_dread', name: '안개 포효 (취약1)', weight: 25, count: 2, noRepeat: true, aoe: true, damage: 4, sanDamage: 8, erosion: 5, applyStatus: { id: 'vulnerable', stacks: 1 } },
            { id: 'pounce', name: '급습', weight: 25, count: 1, damage: 9, sanDamage: 4, erosion: 5 },
          ],
        },
        {
          id: 'erosion_hound_b',
          codexId: 'erosion_hound',
          name: '침식 사냥개 B',
          maxHp: 32, hp: 32, shield: 0, turnShield: 0,
          maxCount: 2, count: 2, isChant: false,
          initialStatuses: { evade: 1 },
          passives: [
            { type: 'info', name: '안개 걸음', desc: '전투 시작 시 [회피 1]을 보유합니다.' },
            { type: 'swiftPunish', threshold: 2, shield: 5, name: '기민한 추적', desc: '아군이 한 턴에 [신속] 카드를 2장 사용할 때마다 보호막 +5를 얻습니다.' },
          ],
          skills: [
            { id: 'rend_bite', name: '물어뜯기 (2연타·출혈2)', weight: 50, count: 2, damage: 4, hits: 2, sanDamage: 4, erosion: 6, applyStatus: { id: 'bleed', stacks: 2 } },
            { id: 'howl_dread', name: '안개 포효 (취약1)', weight: 25, count: 2, noRepeat: true, aoe: true, damage: 4, sanDamage: 8, erosion: 5, applyStatus: { id: 'vulnerable', stacks: 1 } },
            { id: 'pounce', name: '급습', weight: 25, count: 1, damage: 9, sanDamage: 4, erosion: 5 },
          ],
        },
      ],
    },
    {
      id: 'dark_choir',
      name: '검은 성가대',
      minRing: 2, maxRing: 4,
      enemies: [
        {
          id: 'abyss_zealot',
          name: '침식 광신도',
          maxHp: 38, hp: 38, shield: 6, turnShield: 0,
          maxCount: 2, count: 2, isChant: false,
          passives: [
            { type: 'deathBurst', sanDamage: 6, erosion: 6, unshieldedMult: 1.5, name: '침식 잔류 (유언)', desc: '사망 시 아군 전원 정신 -6·침식 +6 (보호막이 없는 아군은 침식 1.5배).' },
          ],
          skills: [
            { id: 'zealot_flail', name: '고행 채찍 (화상2)', weight: 45, count: 2, damage: 9, sanDamage: 8, erosion: 8, applyStatus: { id: 'burn', stacks: 2 } },
            { id: 'blood_chant', name: '광신의 절규 (광역)', weight: 30, count: 3, noRepeat: true, aoe: true, damage: 6, sanDamage: 10, erosion: 8 },
            { id: 'stigma_vow', name: '낙인의 기도', weight: 25, count: 2, noRepeat: true, damage: 5, sanDamage: 8, erosion: 6, injectStigma: 1 },
          ],
        },
        {
          id: 'fallen_priest',
          name: '타락한 사제',
          maxHp: 36, hp: 36, shield: 8, turnShield: 6,
          maxCount: 2, count: 2, isChant: false,
          passives: [
            { type: 'turnShield', value: 6, name: '검은 성의', desc: '매 턴 시작 시 보호막 +6을 얻습니다.' },
          ],
          skills: [
            { id: 'dark_ward', name: '심연의 축성', weight: 40, count: 1, noRepeat: true, damage: 0, sanDamage: 6, erosion: 4, allyShield: 12, healSelf: 6 },
            { id: 'blinding_hymn', name: '암흑 성가 (광역·맹목2)', weight: 35, count: 3, noRepeat: true, aoe: true, damage: 4, sanDamage: 12, erosion: 6, applyBlind: 2 },
            { id: 'corrupt_smite', name: '변질된 성광', weight: 25, count: 2, damage: 8, sanDamage: 10, erosion: 7 },
          ],
        },
      ],
    },
    {
      id: 'spore_host',
      name: '심연의 포자체',
      minRing: 2, maxRing: 4,
      enemies: [
        {
          id: 'rift_host',
          name: '균열의 숙주',
          maxHp: 56, hp: 56, shield: 8, turnShield: 0,
          maxCount: 2, count: 2, isChant: false,
          passives: [
            { type: 'turnHpCap', ratio: 0.5, name: '침식 경화', desc: '한 턴에 체력이 최대 체력의 50% 이상 줄지 않습니다. (출혈·화상 도트는 관통)' },
            { type: 'regenSelf', value: 4, name: '포자 재생', desc: '턴 종료 시 체력을 +4 회복합니다.' },
          ],
          skills: [
            { id: 'miasma_burst', name: '독기 분출 (광역)', weight: 45, count: 3, aoe: true, damage: 6, sanDamage: 8, erosion: 10 },
            { id: 'heavy_slam', name: '촉수 내려찍기 (기절1)', weight: 30, count: 2, noRepeat: true, damage: 11, sanDamage: 6, erosion: 6, applyStatus: { id: 'stun', stacks: 1 } },
            { id: 'shell_harden', name: '외피 경화', weight: 25, count: 1, noRepeat: true, damage: 0, sanDamage: 0, erosion: 0, selfShield: 16, selfStatus: { id: 'power', stacks: 1 } },
          ],
        },
        RIFT_WHISPER_TEMPLATE,
      ],
    },
  ],

  elite: [
    {
      id: 'abyss_resonance',
      name: '심연 공명 진형',
      minRing: 2, maxRing: 6,
      enemies: [RESONATOR_TEMPLATE, INSCRIBER_TEMPLATE],
    },
    {
      id: 'royal_executioners',
      name: '황실 처형대',
      minRing: 2, maxRing: 5,
      enemies: [
        {
          id: 'imperial_executioner',
          name: '황실 처형인 (특수)',
          maxHp: 60, hp: 60, shield: 14, turnShield: 10,
          maxCount: 2, count: 2, isChant: false,
          passives: [
            { type: 'armorPlate', value: 2, name: '처형인의 중갑', desc: '직접 피격 시 매 타수마다 받는 피해 -2 (최소 1, 방어무시·도트 제외)' },
            { type: 'turnHpCap', ratio: 0.5, name: '강철의 의지', desc: '한 턴에 체력이 최대 체력의 50% 이상 줄지 않습니다. (도트 관통)' },
            { ...STUN_RESIST_PASSIVE },
          ],
          skills: [
            { id: 'guillotine', name: '단두대 일격 (출혈3)', weight: 40, count: 2, damage: 16, sanDamage: 8, erosion: 10, applyStatus: { id: 'bleed', stacks: 3 } },
            { id: 'iron_pommel', name: '자루 강타 (기절2)', weight: 30, count: 3, noRepeat: true, damage: 10, sanDamage: 6, erosion: 6, applyStatus: { id: 'stun', stacks: 2 } },
            { id: 'blood_cleave', name: '처형 휩쓸기 (광역)', weight: 30, count: 3, noRepeat: true, aoe: true, damage: 9, sanDamage: 8, erosion: 8 },
          ],
        },
        {
          id: 'inquisitor_aide',
          name: '심문관 보좌 (특수)',
          maxHp: 38, hp: 38, shield: 6, turnShield: 6,
          maxCount: 2, count: 2, isChant: false,
          passives: [
            { type: 'swiftPunish', threshold: 2, sanDamage: 6, name: '질서 감찰', desc: '아군이 한 턴에 [신속] 카드를 2장 사용할 때마다 생존 아군 전원 정신 -6.' },
          ],
          skills: [
            { id: 'order_accelerate', name: '집행 독촉', weight: 40, count: 1, noRepeat: true, damage: 0, sanDamage: 8, erosion: 5, allyHaste: 1, allyShield: 10 },
            { id: 'censor_ink', name: '심문 낙인 (스티그마)', weight: 35, count: 2, damage: 6, sanDamage: 12, erosion: 7, injectStigma: 1 },
            { id: 'verdict_glare', name: '단죄의 시선 (취약2)', weight: 25, count: 2, noRepeat: true, damage: 5, sanDamage: 10, erosion: 6, applyStatus: { id: 'vulnerable', stacks: 2 } },
          ],
        },
      ],
    },
    {
      id: 'abyss_colossus_solo',
      name: '명계의 공성 거수',
      minRing: 2, maxRing: 4,
      enemies: [
        {
          id: 'abyss_colossus',
          name: '명계의 공성 거수 (특수)',
          maxHp: 90, hp: 90, shield: 20, turnShield: 14,
          maxCount: 3, count: 3, isChant: true,
          passives: [
            { type: 'turnHpCap', ratio: 0.4, name: '고대 장갑판', desc: '한 턴에 체력이 최대 체력의 40% 이상 줄지 않습니다. (출혈·화상 도트는 관통)' },
            { type: 'turnShield', value: 14, name: '공성 방벽', desc: '매 턴 시작 시 보호막 +14를 얻습니다.' },
            { type: 'enragePower', value: 1, name: '압쇄 기관', desc: '턴 종료 시마다 [힘 +1]을 영구 누적합니다.' },
            { ...STUN_RESIST_PASSIVE },
          ],
          skills: [
            { id: 'siege_quake', name: '성벽 분쇄 (광역 영창)', weight: 40, isChant: true, count: 3, aoe: true, damage: 13, sanDamage: 10, erosion: 12 },
            { id: 'crushing_fist', name: '거수의 철권 (기절2)', weight: 35, isChant: false, count: 3, noRepeat: true, damage: 18, sanDamage: 8, erosion: 10, applyStatus: { id: 'stun', stacks: 2 } },
            { id: 'steam_vent', name: '심연 배기 (광역·화상2)', weight: 25, isChant: false, count: 2, noRepeat: true, aoe: true, damage: 8, sanDamage: 10, erosion: 9, applyStatus: { id: 'burn', stacks: 2 }, selfShield: 14 },
          ],
        },
      ],
    },
    {
      id: 'twin_weavers',
      name: '쌍둥이 인과율 직조자',
      minRing: 2, maxRing: 4,
      enemies: [
        {
          id: 'white_weaver',
          name: '백염의 직조자 (특수)',
          maxHp: 52, hp: 52, shield: 12, turnShield: 8,
          maxCount: 2, count: 2, isChant: false,
          passives: [
            { type: 'deathBuffAlly', shield: 20, power: 3, name: '최후의 유산 (유언)', desc: '사망 시 살아남은 적에게 보호막 +20 & [힘 +3]을 넘겨줍니다.' },
            { ...STUN_RESIST_PASSIVE },
          ],
          skills: [
            { id: 'silk_aegis', name: '백염의 장막 (절대방어)', weight: 40, count: 1, noRepeat: true, damage: 0, sanDamage: 6, erosion: 4, allyShield: 14, allyStatus: { id: 'nullify', stacks: 1 }, healSelf: 8 },
            { id: 'white_bind', name: '인과 결박 (기절1)', weight: 35, count: 2, damage: 10, sanDamage: 10, erosion: 6, applyStatus: { id: 'stun', stacks: 1 } },
            { id: 'blinding_thread', name: '섬광 실타래 (광역·맹목2)', weight: 25, count: 3, noRepeat: true, aoe: true, damage: 6, sanDamage: 10, erosion: 6, applyBlind: 2 },
          ],
        },
        {
          id: 'black_weaver',
          name: '흑염의 직조자 (특수)',
          maxHp: 52, hp: 52, shield: 8, turnShield: 6,
          maxCount: 2, count: 2, isChant: false,
          passives: [
            { type: 'deathBurst', sanDamage: 8, erosion: 8, unshieldedMult: 1.5, name: '흑염의 잔재 (유언)', desc: '사망 시 아군 전원 정신 -8·침식 +8 (보호막이 없는 아군은 침식 1.5배).' },
            { ...STUN_RESIST_PASSIVE },
          ],
          skills: [
            { id: 'black_loom', name: '흑염 직조 (광역+스티그마)', weight: 40, count: 3, noRepeat: true, aoe: true, damage: 8, sanDamage: 12, erosion: 10, injectStigma: 1 },
            { id: 'shear_fate', name: '인과 절단 (2연타·취약2)', weight: 35, count: 2, damage: 6, hits: 2, sanDamage: 8, erosion: 8, applyStatus: { id: 'vulnerable', stacks: 2 } },
            { id: 'dark_accelerate', name: '뒤틀린 가속', weight: 25, count: 2, noRepeat: true, damage: 6, sanDamage: 10, erosion: 8, allyHaste: 1 },
          ],
        },
      ],
    },
  ],
};

// 구역별 기본 풀 (성문·황궁 및 하위 호환 유지)
export const ENEMY_POOLS = {
  normal: ENEMY_FORMATIONS.normal[0].enemies,
  elite: ENEMY_FORMATIONS.elite[0].enemies,
  gate_north: [
    {
      id: 'gate_paladin',
      name: '🚪 침식의 성기사단장 (중간보스)',
      maxHp: 84, hp: 84, shield: 20, turnShield: 14,
      maxCount: 2, count: 2, isChant: false,
      passives: [
        { type: 'turnShield', value: 14, name: '성채 갑주', desc: '매 턴 시작 시 보호막 +14를 얻습니다.' },
        { type: 'lowHpShield', value: 24, name: '최후의 수호', desc: '체력이 50% 이하로 떨어지면 1회 한정 보호막 +24를 얻습니다.' },
        { type: 'enragePower', value: 1, name: '꺾이지 않는 집념', desc: '턴 종료 시마다 [힘 +1]을 영구 누적합니다.' },
        { ...STUN_RESIST_PASSIVE },
      ],
      skills: [
        { id: 'citadel_smash', name: '성채 강타', weight: 35, count: 2, damage: 18, sanDamage: 8, erosion: 12 },
        { id: 'sweep_cleave', name: '철벽 참격 (광역)', weight: 25, count: 3, noRepeat: true, aoe: true, damage: 11, sanDamage: 8, erosion: 8 },
        { id: 'helm_breaker', name: '투구 분쇄 (기절2)', weight: 20, count: 3, noRepeat: true, damage: 14, sanDamage: 8, erosion: 8, applyStatus: { id: 'stun', stacks: 2 } },
        { id: 'fortress_oath', name: '기사단 결집', weight: 20, count: 1, noRepeat: true, damage: 0, sanDamage: 0, erosion: 0, selfShield: 16, selfStatus: { id: 'power', stacks: 2 } },
      ],
    },
    {
      id: 'gate_guard',
      name: '성문 근위병',
      maxHp: 36, hp: 36, shield: 10, turnShield: 8,
      maxCount: 2, count: 2, isChant: false,
      passives: [
        { type: 'turnShield', value: 8, name: '근위 방패', desc: '매 턴 시작 시 보호막 +8을 얻습니다.' },
      ],
      skills: [
        { id: 'shield_rush', name: '연속 찌르기 (2연타)', weight: 45, count: 1, damage: 5, hits: 2, sanDamage: 6, erosion: 7 },
        { id: 'suppress', name: '제압 타격 (약화2)', weight: 30, count: 2, noRepeat: true, damage: 8, sanDamage: 6, erosion: 5, applyStatus: { id: 'weak', stacks: 2 } },
        { id: 'guard_stun', name: '창대 후려치기 (기절1)', weight: 25, count: 2, noRepeat: true, damage: 8, sanDamage: 4, erosion: 4, applyStatus: { id: 'stun', stacks: 1 } },
      ],
    },
  ],
  gate_south: [
    {
      id: 'gate_scribe',
      name: '🚪 72악마의 서기관 (중간보스)',
      maxHp: 76, hp: 76, shield: 12, turnShield: 10,
      maxCount: 2, count: 2, isChant: false,
      passives: [
        { type: 'turnShield', value: 10, name: '금서의 결계', desc: '매 턴 시작 시 보호막 +10을 얻습니다.' },
        { type: 'thorns', value: 4, name: '반전된 각주', desc: '직접 피격 시 공격자에게 피해 4를 반사합니다.' },
        { ...STUN_RESIST_PASSIVE },
      ],
      skills: [
        { id: 'forbidden_decree', name: '금서의 선고 (광역+스티그마)', weight: 35, count: 3, noRepeat: true, aoe: true, damage: 9, sanDamage: 14, erosion: 10, injectStigma: 1 },
        { id: 'ink_burn', name: '흑염 필사 (화상2)', weight: 25, count: 2, damage: 12, sanDamage: 12, erosion: 8, applyStatus: { id: 'burn', stacks: 2 } },
        { id: 'blackout_page', name: '검열된 장 (맹목2)', weight: 20, count: 3, noRepeat: true, aoe: true, damage: 6, sanDamage: 12, erosion: 7, applyBlind: 2 },
        { id: 'dark_rewrite', name: '인과 개서', weight: 20, count: 1, noRepeat: true, damage: 0, sanDamage: 0, erosion: 0, healSelf: 12, selfShield: 12 },
      ],
    },
    {
      id: 'gate_watcher',
      name: '균열의 감시자',
      maxHp: 34, hp: 34, shield: 0, turnShield: 0,
      maxCount: 2, count: 2, isChant: false,
      passives: [
        { type: 'enragePower', value: 1, name: '심연의 시선', desc: '턴 종료 시마다 [힘 +1]을 누적합니다.' },
      ],
      skills: [
        { id: 'abyss_gaze', name: '심연 응시', weight: 45, count: 1, damage: 6, sanDamage: 18, erosion: 9 },
        { id: 'expose_flaw', name: '약점 선고 (취약2)', weight: 30, count: 2, noRepeat: true, damage: 8, sanDamage: 10, erosion: 6, applyStatus: { id: 'vulnerable', stacks: 2 } },
        { id: 'eclipse_eye', name: '식(蝕)의 눈동자 (맹목2)', weight: 25, count: 2, noRepeat: true, damage: 4, sanDamage: 12, erosion: 7, applyBlind: 2 },
      ],
    },
  ],
  palace: [
    {
      id: 'solomon',
      isBoss: true,
      phase: 1,
      p3Cycle: 0,
      immune: false,
      name: '👑 심판자 솔로몬 (1페이즈)',
      maxHp: 130, hp: 130, shield: 16, turnShield: 12,
      maxCount: 2, count: 2, isChant: false,
      passives: [
        { ...STUN_IMMUNE_PASSIVE },
                {
          type: 'absoluteBody',
          dmgReduce: 0.2,
          hpCapRatio: 0.4,
          name: '절대자의 육신',
          desc: '표식·출혈·화상 피해 -20% · 한 턴 체력 손실 상한 40%(도트 관통) · 턴 종료 시 출혈·취약·약화·미소모 표식 절반(올림) 정화.',
        },
        {
          type: 'info',
          name: '질서의 단죄 (1페이즈 · 이중 권능)',
          desc: '매 턴 주 행동과 권능(서브) 2가지를 구사하며, 아군 패닉·변이 시 전원 처형 공격을 가합니다.',
        },
        {
          type: 'info',
          name: '72악마의 결계 (2페이즈)',
          desc: '체력이 0이 되면 완전 면역 상태가 되어 재구축하는 제단 3기를 소환합니다.',
        },
        { type: 'turnShield', value: 12, name: '황제의 권능', desc: '매 턴 시작 시 보호막 +12를 재충전합니다.' },
      ],
      skills: [
        { id: 'judgment_eye', name: '단죄 연격 (3연타)', weight: 28, count: 2, damage: 6, hits: 3, sanDamage: 14, erosion: 10 },
        {
          id: 'scales_of_causality',
          name: '인과율의 천칭 (방벽파쇄·취약2)',
          weight: 26,
          count: 3,
          noRepeat: true,
          targetHighestShield: true,
          shieldBreakRatio: 0.5,
          damage: 10,
          sanDamage: 8,
          erosion: 8,
          applyStatus: { id: 'vulnerable', stacks: 2 },
        },
        {
          id: 'emperor_majesty',
          name: '황제의 위엄 (광역·절대방어)',
          weight: 24,
          count: 3,
          noRepeat: true,
          aoe: true,
          damage: 0,
          sanDamage: 10,
          erosion: 4,
          selfShield: 14,
          selfStatus: { id: 'nullify', stacks: 1 },
        },
        {
          id: 'blinding_halo',
          name: '눈부신 어명 (광역·맹목2)',
          weight: 22,
          count: 3,
          noRepeat: true,
          aoe: true,
          damage: 8,
          sanDamage: 12,
          erosion: 8,
          applyBlind: 2,
        },
      ],
      subSkills: [
        { id: 'verdict_brand', name: '단죄의 낙인', weight: 65, count: 2, damage: 5, sanDamage: 4, erosion: 6 },
        { id: 'imperial_pressure', name: '황제의 위압 (약화1)', weight: 35, count: 2, noRepeat: true, damage: 4, sanDamage: 8, erosion: 4, applyStatus: { id: 'weak', stacks: 1 } },
      ],
    },
  ],
};

// 티어 + 링 위치에 맞는 적 편성 1개 추첨 (지정 편성 우선 · 직전 편성 중복 최소화)
export function pickEnemyFormation(tier, ring = 6, lastFormationId = null, forcedFormationId = null) {
  if (forcedFormationId) {
    const allFormations = Object.values(ENEMY_FORMATIONS).flat();
    const exact = allFormations.find((f) => f.id === forcedFormationId);
    if (exact) return exact;
  }

  const pool = ENEMY_FORMATIONS[tier];
  if (Array.isArray(pool) && pool.length > 0) {
    const r = Number.isFinite(ring) && ring > 0 ? ring : 4;
    let eligible = pool.filter((f) => r >= (f.minRing ?? 0) && r <= (f.maxRing ?? 99));
    if (eligible.length === 0) eligible = pool;
    if (eligible.length > 1 && lastFormationId) {
      const nonRepeat = eligible.filter((f) => f.id !== lastFormationId);
      if (nonRepeat.length > 0) eligible = nonRepeat;
    }
    return eligible[Math.floor(Math.random() * eligible.length)];
  }
  return {
    id: tier,
    name: tier,
    enemies: ENEMY_POOLS[tier] || ENEMY_POOLS.normal,
  };
}

// 미합류 동료 침식 변이체: 방황하는 잔향 8인 고유 템플릿
const ECHO_TEMPLATES = {
  laila: {
    name: '🟣 잔향: 라일라', maxHp: 68, shield: 8, turnShield: 6, maxCount: 2, isChant: false,
    initialStatuses: { evade: 2 },
    passives: [
      { type: 'info', name: '안개 잔상', desc: '전투 시작 시 [회피 2]를 보유합니다.' },
      { type: 'enragePower', value: 1, name: '흔들린 조준경', desc: '턴 종료 시마다 [힘 +1]을 누적합니다.' },
    ],
    skills: [
      { id: 'echo_snipe', name: '연속 조준 (2연타·취약2)', weight: 45, count: 1, damage: 7, hits: 2, sanDamage: 10, erosion: 9, applyStatus: { id: 'vulnerable', stacks: 2 } },
      { id: 'echo_volley', name: '그림자 속사 (광역)', weight: 30, count: 2, noRepeat: true, aoe: true, damage: 9, sanDamage: 8, erosion: 6 },
      { id: 'echo_flash', name: '섬광 저격 (맹목2)', weight: 25, count: 2, noRepeat: true, damage: 11, sanDamage: 10, erosion: 6, applyBlind: 2 },
    ],
  },
  joel: {
    name: '🟣 잔향: 조엘', maxHp: 78, shield: 20, turnShield: 14, maxCount: 2, isChant: false,
    passives: [
      { type: 'turnShield', value: 14, name: '무너진 맹세', desc: '매 턴 시작 시 보호막 +14를 얻습니다.' },
      { type: 'thorns', value: 4, name: '균열 반격', desc: '직접 피격 시 공격자에게 피해 4를 반사합니다.' },
    ],
    skills: [
      { id: 'echo_fortress', name: '무너진 성채 (약화2)', weight: 40, count: 2, damage: 15, sanDamage: 8, erosion: 10, applyStatus: { id: 'weak', stacks: 2 } },
      { id: 'echo_bash', name: '침식 방패 강타 (기절2)', weight: 35, count: 3, noRepeat: true, damage: 12, sanDamage: 8, erosion: 8, applyStatus: { id: 'stun', stacks: 2 } },
      { id: 'echo_aegis', name: '침식의 방벽', weight: 25, count: 1, noRepeat: true, damage: 0, sanDamage: 0, erosion: 0, selfShield: 18, selfStatus: { id: 'power', stacks: 2 } },
    ],
  },
  ella: {
    name: '🟣 잔향: 엘라', maxHp: 66, shield: 12, turnShield: 8, maxCount: 3, isChant: true,
    passives: [
      { type: 'shieldOnHit', value: 7, chantOnly: true, oncePerTurn: true, name: '폭주 태엽막', desc: '영창 중 매 턴 최초 피격 1회에 보호막 +7을 얻습니다.' },
    ],
    skills: [
      { id: 'echo_gear', name: '폭주한 태엽 (광역)', weight: 45, isChant: true, count: 3, aoe: true, damage: 9, sanDamage: 12, erosion: 12 },
      { id: 'echo_steam', name: '고압 증기 분사 (맹목2)', weight: 30, isChant: false, count: 2, noRepeat: true, aoe: true, damage: 6, sanDamage: 10, erosion: 7, applyBlind: 2 },
      { id: 'echo_overclock', name: '시간 가속 (기절1)', weight: 25, isChant: false, count: 2, noRepeat: true, damage: 10, sanDamage: 8, erosion: 6, applyStatus: { id: 'stun', stacks: 1 }, selfShield: 10 },
    ],
  },
  daniel: {
    name: '🟣 잔향: 다니엘', maxHp: 64, shield: 10, turnShield: 8, maxCount: 2, isChant: false,
    passives: [
      { type: 'regenSelf', value: 4, name: '부식 증류', desc: '턴 종료 시 체력을 +4 회복합니다.' },
    ],
    skills: [
      { id: 'echo_acid', name: '부식의 비약 (화상3)', weight: 40, count: 2, damage: 12, sanDamage: 10, erosion: 12, applyStatus: { id: 'burn', stacks: 3 } },
      { id: 'echo_melt', name: '역설의 용해 (광역)', weight: 35, count: 3, noRepeat: true, aoe: true, damage: 8, sanDamage: 12, erosion: 10 },
      { id: 'echo_fume', name: '독기 안개 (맹목2)', weight: 25, count: 2, noRepeat: true, damage: 6, sanDamage: 14, erosion: 9, applyBlind: 2 },
    ],
  },
  kain: {
    name: '🟣 잔향: 카인', maxHp: 66, shield: 6, turnShield: 6, maxCount: 2, isChant: false,
    initialStatuses: { evade: 2 },
    passives: [
      { type: 'info', name: '안개 잔상', desc: '전투 시작 시 [회피 2]를 보유합니다.' },
      { type: 'enragePower', value: 1, name: '잿빛 갈증', desc: '턴 종료 시마다 [힘 +1]을 누적합니다.' },
    ],
    skills: [
      { id: 'echo_slash', name: '잿빛 난도질 (3연타·출혈3)', weight: 45, count: 2, damage: 5, hits: 3, sanDamage: 8, erosion: 9, applyStatus: { id: 'bleed', stacks: 3 } },
      { id: 'echo_dash', name: '무영 일섬', weight: 30, count: 1, damage: 16, sanDamage: 6, erosion: 7 },
      { id: 'echo_pommel', name: '사각 급습 (기절1)', weight: 25, count: 2, noRepeat: true, damage: 11, sanDamage: 8, erosion: 6, applyStatus: { id: 'stun', stacks: 1 } },
    ],
  },
  ria: {
    name: '🟣 잔향: 리아', maxHp: 62, shield: 8, turnShield: 6, maxCount: 2, isChant: false,
    initialStatuses: { evade: 2 },
    passives: [
      { type: 'info', name: '안개 잔상', desc: '전투 시작 시 [회피 2]를 보유합니다.' },
      { type: 'lowHpShield', value: 18, name: '연막 은신', desc: '체력이 50% 이하로 떨어지면 1회 한정 보호막 +18을 얻습니다.' },
    ],
    skills: [
      { id: 'echo_flare', name: '침묵의 신호탄 (광역·약화1)', weight: 40, count: 2, aoe: true, damage: 8, sanDamage: 12, erosion: 8, applyStatus: { id: 'weak', stacks: 1 } },
      { id: 'echo_snare', name: '감시망 교란 (취약2)', weight: 30, count: 1, noRepeat: true, damage: 10, sanDamage: 12, erosion: 7, applyStatus: { id: 'vulnerable', stacks: 2 } },
      { id: 'echo_smoke', name: '흑색 연막 (맹목2)', weight: 30, count: 2, noRepeat: true, damage: 5, sanDamage: 12, erosion: 6, applyBlind: 2 },
    ],
  },
  seraphina: {
    name: '🟣 잔향: 세라피나', maxHp: 68, shield: 10, turnShield: 8, maxCount: 3, isChant: true,
    passives: [
      { type: 'regenSelf', value: 5, name: '변질된 성광', desc: '턴 종료 시 체력을 +5 회복합니다.' },
    ],
    skills: [
      { id: 'echo_blessing', name: '타락한 축복 (광역)', weight: 45, isChant: true, count: 3, aoe: true, damage: 7, sanDamage: 18, erosion: 14 },
      { id: 'echo_dazzle', name: '눈부신 회개 (맹목2)', weight: 30, isChant: false, count: 2, noRepeat: true, damage: 6, sanDamage: 14, erosion: 9, applyBlind: 2 },
      { id: 'echo_pray', name: '공허한 기도', weight: 25, isChant: false, count: 1, noRepeat: true, damage: 0, sanDamage: 0, erosion: 0, healSelf: 14, selfShield: 12 },
    ],
  },
  garen: {
    name: '🟣 잔향: 가렌', maxHp: 76, shield: 14, turnShield: 10, maxCount: 2, isChant: false,
    passives: [
      { type: 'thorns', value: 4, name: '불굴의 가시', desc: '직접 피격 시 공격자에게 피해 4를 반사합니다.' },
      { type: 'lowHpShield', value: 20, name: '고행의 갑주', desc: '체력이 50% 이하로 떨어지면 1회 한정 보호막 +20을 얻습니다.' },
    ],
    skills: [
      { id: 'echo_mace', name: '낙인의 철퇴 (스티그마)', weight: 40, count: 2, damage: 16, sanDamage: 10, erosion: 10, injectStigma: 1 },
      { id: 'echo_crush', name: '심판 강타 (기절2)', weight: 35, count: 3, noRepeat: true, damage: 15, sanDamage: 8, erosion: 9, applyStatus: { id: 'stun', stacks: 2 } },
      { id: 'echo_roar', name: '고행의 포효 (광역)', weight: 25, count: 2, noRepeat: true, aoe: true, damage: 9, sanDamage: 10, erosion: 8 },
    ],
  },
};

export function createEchoEncounter(heroId) {
  const t = ECHO_TEMPLATES[heroId] || ECHO_TEMPLATES.laila;
  return [
    {
      id: `echo_${heroId}`,
      isEcho: true,
      name: t.name,
      maxHp: t.maxHp, hp: t.maxHp,
      shield: t.shield, turnShield: t.turnShield,
      maxCount: t.maxCount, count: t.maxCount,
      isChant: t.isChant,
      initialStatuses: t.initialStatuses ? { ...t.initialStatuses } : null,
      passives: [...(t.passives || []).map((p) => ({ ...p })), { ...STUN_RESIST_PASSIVE }],
      skills: (t.skills || []).map((s) => ({ ...s })),
    },
    {
      id: 'echo_shade',
      name: '균열의 잔재',
      maxHp: 28, hp: 28, shield: 4, turnShield: 4,
      maxCount: 2, count: 2, isChant: false,
      passives: [
        { type: 'turnShield', value: 4, name: '잔재 보호막', desc: '매 턴 시작 시 보호막 +4를 얻습니다.' },
      ],
      skills: [
        { id: 'shade_touch', name: '망령의 손길', weight: 45, count: 1, damage: 8, sanDamage: 12, erosion: 8 },
        { id: 'shade_bleed', name: '찢어발기기 (2연타·출혈2)', weight: 30, count: 2, damage: 4, hits: 2, sanDamage: 6, erosion: 5, applyStatus: { id: 'bleed', stacks: 2 } },
        { id: 'shade_mist', name: '그림자 장막 (맹목2)', weight: 25, count: 2, noRepeat: true, damage: 4, sanDamage: 10, erosion: 6, applyBlind: 2 },
      ],
    },
  ];
}

export function createSolomonAltars(eastGimmickCleared = false) {
  const baseCount = eastGimmickCleared ? 5 : 4;
  const reviveTurns = eastGimmickCleared ? 4 : 3;
  const revivePassive = {
    type: 'altarRevive',
    turns: reviveTurns,
    hpRatio: 0.55,
    name: '제단 재구축',
    desc: `파괴되어도 다른 제단이 남아 있으면 ${reviveTurns}턴 뒤 최대 체력의 55%(보호막 0)로 부활합니다. 제단 3기를 동시에 파괴해야 결계가 깨집니다.`,
  };

  return [
    {
      uid: 'altar_shield',
      id: 'altar_shield',
      isAltar: true,
      isChant: true,
      reviveTurns,
      name: '⛩️ 방벽의 제단',
      maxHp: 40, hp: 40, shield: 16, turnShield: 0,
      maxCount: baseCount, count: baseCount, actedThisTurn: false, targetHeroId: null,
      passives: [
        revivePassive,
        { type: 'info', name: '결계 공명', desc: '제단 3기가 동시에 파괴될 때까지 솔로몬의 완전 면역을 유지합니다.' },
        { ...STUN_RESIST_PASSIVE },
      ],
      skills: [
        { id: 'altar_crush', name: '철벽의 압살 (광역)', weight: 100, isChant: true, count: baseCount, aoe: true, damage: 11, sanDamage: 6, erosion: 7 },
      ],
    },
    {
      uid: 'altar_erosion',
      id: 'altar_erosion',
      isAltar: true,
      isChant: true,
      reviveTurns,
      name: '⛩️ 침식의 제단',
      maxHp: 38, hp: 38, shield: 4, turnShield: 0,
      maxCount: baseCount, count: baseCount, actedThisTurn: false, targetHeroId: null,
      passives: [
        revivePassive,
        { type: 'info', name: '심연 공급', desc: '제단 파괴 전까지 주기적으로 대량의 광역 침식을 방출합니다.' },
        { ...STUN_RESIST_PASSIVE },
      ],
      skills: [
        { id: 'altar_flood', name: '명계의 범람 (광역)', weight: 100, isChant: true, count: baseCount, aoe: true, damage: 6, sanDamage: 10, erosion: 15 },
      ],
    },
    {
      uid: 'altar_judgment',
      id: 'altar_judgment',
      isAltar: true,
      isChant: true,
      reviveTurns,
      name: '⛩️ 심판의 제단',
      maxHp: 42, hp: 42, shield: 8, turnShield: 0,
      maxCount: baseCount, count: baseCount, actedThisTurn: false, targetHeroId: null,
      passives: [
        revivePassive,
        { type: 'info', name: '질서 낙뢰', desc: '높은 체력·정신 피해를 동시에 가하는 영창 제단입니다.' },
        { ...STUN_RESIST_PASSIVE },
      ],
      skills: [
        { id: 'altar_bolt', name: '질서의 낙뢰 (광역·맹목2)', weight: 100, isChant: true, count: baseCount, aoe: true, damage: 12, sanDamage: 14, erosion: 8, applyBlind: 2 },
      ],
    },
  ];
}
