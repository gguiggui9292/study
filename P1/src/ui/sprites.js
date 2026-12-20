// 캐릭터·적 스프라이트 레지스트리
// 이미지 준비 후 경로만 채우면 즉시 적용됩니다.
// 예: idle: './assets/sprites/laila_idle.png', attack: './assets/sprites/laila_atk.png', hit: './assets/sprites/laila_hit.png', portrait: './assets/sprites/laila_face.png'
export const HERO_SPRITES = {
  laila: {
  idle: './assets/sprites/laila_idle.webp',
  attack: './assets/sprites/laila_atk.webp',
  hit: './assets/sprites/laila_hit.webp',
  portrait: './assets/portraits/laila_face.webp',
  standing: './assets/standing/laila_stand.webp',
  fallen: './assets/sprites/laila_fallen.webp',
  emoji: '🏹',
  accent: '#f43f5e',
},
  joel:      { idle: '', attack: '', hit: '', portrait: '',standing: '', fallen: '', emoji: '🛡️', accent: '#38bdf8' },
  ella:      { idle: '', attack: '', hit: '', portrait: '',standing: '', fallen: '', emoji: '⚙️', accent: '#f59e0b' },
  daniel:    { idle: '', attack: '', hit: '', portrait: '',standing: '', fallen: '', emoji: '⚗️', accent: '#10b981' },
  kain:      { idle: '', attack: '', hit: '', portrait: '',standing: '', fallen: '', emoji: '🗡️', accent: '#a78bfa' },
  ria:       { idle: '', attack: '', hit: '', portrait: '',standing: '', fallen: '', emoji: '📜', accent: '#2dd4bf' },
  seraphina: { idle: '', attack: '', hit: '', portrait: '',standing: '', fallen: '', emoji: '🕊️', accent: '#fde047' },
  garen:     { idle: '', attack: '', hit: '', portrait: '',standing: '', fallen: '', emoji: '🔨', accent: '#fb923c' },
  gloria:    { idle: '', attack: '', hit: '', portrait: '',standing: '', fallen: '', emoji: '🕯️', accent: '#facc15' },
};

export const ENEMY_SPRITES = {
  imperial_soldier:     { idle: '', attack: '', hit: '', portrait: '', emoji: '⚔️', accent: '#94a3b8' },
  rift_whisper:         { idle: '', attack: '', hit: '', portrait: '', emoji: '👁️', accent: '#c084fc' },
  iron_lancer:          { idle: '', attack: '', hit: '', portrait: '', emoji: '🔱', accent: '#94a3b8' },
  imperial_drummer:     { idle: '', attack: '', hit: '', portrait: '', emoji: '🥁', accent: '#f59e0b' },
  erosion_hound:        { idle: '', attack: '', hit: '', portrait: '', emoji: '🐺', accent: '#a855f7' },
  abyss_zealot:         { idle: '', attack: '', hit: '', portrait: '', emoji: '🔥', accent: '#f43f5e' },
  fallen_priest:        { idle: '', attack: '', hit: '', portrait: '', emoji: '🕯️', accent: '#818cf8' },
  rift_host:            { idle: '', attack: '', hit: '', portrait: '', emoji: '🍄', accent: '#10b981' },
  resonator:            { idle: '', attack: '', hit: '', portrait: '', emoji: '🔮', accent: '#a855f7' },
  inscriber:            { idle: '', attack: '', hit: '', portrait: '', emoji: '🩸', accent: '#fb7185' },
  imperial_executioner: { idle: '', attack: '', hit: '', portrait: '', emoji: '🪓', accent: '#e11d48' },
  inquisitor_aide:      { idle: '', attack: '', hit: '', portrait: '', emoji: '⚖️', accent: '#c084fc' },
  abyss_colossus:       { idle: '', attack: '', hit: '', portrait: '', emoji: '🗿', accent: '#64748b' },
  white_weaver:         { idle: '', attack: '', hit: '', portrait: '', emoji: '🤍', accent: '#f8fafc' },
  black_weaver:         { idle: '', attack: '', hit: '', portrait: '', emoji: '🖤', accent: '#94a3b8' },
  gate_paladin:         { idle: '', attack: '', hit: '', portrait: '', emoji: '🛡️', accent: '#f43f5e' },
  gate_guard:           { idle: '', attack: '', hit: '', portrait: '', emoji: '🪖', accent: '#94a3b8' },
  gate_scribe:          { idle: '', attack: '', hit: '', portrait: '', emoji: '📖', accent: '#c084fc' },
  gate_watcher:         { idle: '', attack: '', hit: '', portrait: '', emoji: '👁️', accent: '#818cf8' },
  solomon:              { idle: '', attack: '', hit: '', portrait: '', standing: '', emoji: '👑', accent: '#facc15' },
  altar_shield:         { idle: '', attack: '', hit: '', portrait: '', emoji: '⛩️', accent: '#60a5fa' },
  altar_erosion:        { idle: '', attack: '', hit: '', portrait: '', emoji: '⛩️', accent: '#c084fc' },
  altar_judgment:       { idle: '', attack: '', hit: '', portrait: '', emoji: '⛩️', accent: '#fb7185' },
  echo_shade:           { idle: '', attack: '', hit: '', portrait: '', emoji: '👻', accent: '#a855f7' },
};

const START_ZONE_LEAD = { nw: 'laila', ne: 'joel', sw: 'ella', se: 'daniel' };
const BOSS_KEY_TO_ENEMY = { palace: 'solomon', gate_north: 'gate_paladin', gate_south: 'gate_scribe' };
const preloadedUrls = new Set();

export function getSpriteConfig(entityType, id) {
  if (entityType === 'hero') {
    return HERO_SPRITES[id] || { idle: '', attack: '', hit: '', portrait: '', emoji: '👤', accent: '#94a3b8' };
  }
  if (ENEMY_SPRITES[id]) return ENEMY_SPRITES[id];

  // 쌍둥이 개체(예: erosion_hound_b)는 원본 적 스프라이트 공유
  if (typeof id === 'string') {
    const baseEnemyId = id.replace(/_[a-z]$/, '');
    if (ENEMY_SPRITES[baseEnemyId]) return ENEMY_SPRITES[baseEnemyId];
  }

  // 방황하는 잔향 / 침식 변이 동료는 원본 영웅 스프라이트에 침식 필터 재사용
  if (typeof id === 'string' && (id.startsWith('echo_') || id.startsWith('corrupted_'))) {
    const baseHeroId = id.replace(/^echo_/, '').replace(/^corrupted_/, '').split('_')[0];
    if (HERO_SPRITES[baseHeroId]) {
      return { ...HERO_SPRITES[baseHeroId], corrupted: true, accent: '#c084fc' };
    }
  }
  return { idle: '', attack: '', hit: '', portrait: '', emoji: '👹', accent: '#f43f5e' };
}


// 전투 카드 내부 스프라이트 스테이지 렌더링
export function renderEntitySprite(entityType, id, sizeClass = '') {
  const cfg = getSpriteConfig(entityType, id);
  const idleSrc = cfg.idle || '';
  const atkSrc = cfg.attack || idleSrc;
  const hitSrc = cfg.hit || idleSrc;
  const corruptedCls = cfg.corrupted ? 'is-corrupted' : '';
  const sideCls = entityType === 'hero' ? 'is-hero' : 'is-enemy';

  const mediaHtml = idleSrc
    ? `<img class="sprite-img" src="${idleSrc}" alt="${id}"
            onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">
       <span class="sprite-fallback" style="display:none">${cfg.emoji}</span>`
    : `<span class="sprite-fallback">${cfg.emoji}</span>`;

  return `
    <div class="sprite-stage ${sideCls} ${corruptedCls} ${sizeClass}"
         style="--sprite-accent:${cfg.accent};"
         data-idle="${idleSrc}" data-attack="${atkSrc}" data-hit="${hitSrc}">
      ${mediaHtml}
    </div>
  `;
}

// 대화창 초상화 렌더링 (line.spriteId 우선, 없으면 컷신 카테고리·키로 자동 추론)
export function renderDialoguePortrait(line, dialogue) {
  let type = 'hero';
  let targetId = line.spriteId || '';

  if (!targetId) {
    if (line.speaker === '글로리아') {
      type = 'hero';
      targetId = 'gloria';
    } else if (dialogue && (dialogue.category === 'npc_meet' || dialogue.category === 'fides_awaken')) {
      type = 'hero';
      targetId = dialogue.key;
    } else if (dialogue && dialogue.category === 'start_zone') {
      type = 'hero';
      targetId = START_ZONE_LEAD[dialogue.key] || 'laila';
    } else if (dialogue && dialogue.category === 'echo_meet') {
      type = 'enemy';
      targetId = `echo_${dialogue.key}`;
    } else if (dialogue && dialogue.category === 'boss_intro') {
      type = 'enemy';
      targetId = BOSS_KEY_TO_ENEMY[dialogue.key] || 'solomon';
    }
  } else if (ENEMY_SPRITES[targetId] || targetId.startsWith('echo_')) {
    type = 'enemy';
  }

  const cfg = targetId ? getSpriteConfig(type, targetId) : null;
  const src = cfg ? (cfg.portrait || cfg.idle) : '';
  const emoji = line.icon || (cfg ? cfg.emoji : '💬');
  const accent = cfg ? cfg.accent : '#eab308';
  const corruptedCls = cfg && cfg.corrupted ? 'is-corrupted' : '';

  const imgHtml = src
    ? `<img class="dialogue-portrait-img" src="${src}" alt="${line.speaker}"
            onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">
       <span class="dialogue-portrait-fb" style="display:none">${emoji}</span>`
    : `<span class="dialogue-portrait-fb">${emoji}</span>`;

  return `<div class="dialogue-portrait ${corruptedCls}" style="--sprite-accent:${accent};">${imgHtml}</div>`;
}

// 전투 진입 시 스프라이트 이미지 프리로드 (모션 전환 시 깜빡임 방지)
export function preloadCombatSprites(combat) {
  if (!combat) return;
  const urls = [];
  const collect = (cfg) => {
    [cfg.idle, cfg.attack, cfg.hit, cfg.portrait].forEach((u) => {
      if (u && !preloadedUrls.has(u)) urls.push(u);
    });
  };
  (combat.heroes || []).forEach((h) => collect(getSpriteConfig('hero', h.id)));
  (combat.enemies || []).forEach((e) => collect(getSpriteConfig('enemy', e.id)));

  urls.forEach((url) => {
    preloadedUrls.add(url);
    const img = new Image();
    img.src = url;
  });
}

// 공격/피격 포즈 일시 전환 후 대기(idle) 복귀
export function applySpritePose(entityEl, pose, durationMs = 380) {
  if (!entityEl) return;
  const stage = entityEl.querySelector('.sprite-stage');
  if (!stage) return;

  const img = stage.querySelector('.sprite-img');
  const fb = stage.querySelector('.sprite-fallback');
  const poseCls = pose === 'attack' ? 'pose-attack' : 'pose-hit';
  const nextSrc = pose === 'attack' ? stage.dataset.attack : stage.dataset.hit;
  const idleSrc = stage.dataset.idle;

  const setImageSrc = (src) => {
    if (!img || !src) return;
    img.onload = () => {
      img.style.display = '';
      if (fb) fb.style.display = 'none';
    };
    img.onerror = () => {
      img.style.display = 'none';
      if (fb) fb.style.display = 'flex';
    };
    img.src = src;
    if (img.complete && img.naturalWidth > 0) {
      img.style.display = '';
      if (fb) fb.style.display = 'none';
    }
  };

  stage.classList.remove('pose-attack', 'pose-hit');
  void stage.offsetWidth;
  stage.classList.add(poseCls);
  if (nextSrc && nextSrc !== idleSrc) setImageSrc(nextSrc);

  if (stage._poseTimer) clearTimeout(stage._poseTimer);
  stage._poseTimer = setTimeout(() => {
    stage.classList.remove('pose-attack', 'pose-hit');
    setImageSrc(idleSrc);
    stage._poseTimer = null;
  }, durationMs);
}
// 피데스 각성용 대형 스탠딩 일러스트 렌더링
export function renderStandingIllustration(heroId) {
  const cfg = getSpriteConfig('hero', heroId);
  const src = cfg.standing || cfg.portrait || cfg.idle || '';
  const hasRealStanding = Boolean(cfg.standing);

  const mediaHtml = src
    ? `<img class="awaken-standing-img ${hasRealStanding ? 'is-full' : 'is-bust'}" src="${src}" alt="${heroId}"
            onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">
       <div class="awaken-standing-emblem" style="display:none">${cfg.emoji}</div>`
    : `<div class="awaken-standing-emblem">${cfg.emoji}</div>`;

  return `
    <div class="awaken-standing-wrap" style="--sprite-accent:${cfg.accent};">
      <div class="awaken-aura"></div>
      ${mediaHtml}
    </div>
  `;
}

// 회귀 선택 화면용 쓰러진 영웅 스프라이트 렌더링
export function renderFallenSprite(hero) {
  const cfg = getSpriteConfig('hero', hero.id);
  const hasFallen = Boolean(cfg.fallen);
  const src = cfg.fallen || cfg.hit || cfg.idle || '';
  const tiltCls = hasFallen ? 'has-fallen-art' : 'is-fallback-fallen';

  const mediaHtml = src
    ? `<img class="fallen-img ${tiltCls}" src="${src}" alt="${hero.name}"
            onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">
       <span class="fallen-fb ${tiltCls}" style="display:none">${cfg.emoji}</span>`
    : `<span class="fallen-fb ${tiltCls}">${cfg.emoji}</span>`;

  return `
    <div class="fallen-sprite-box" style="--sprite-accent:${cfg.accent};">
      ${mediaHtml}
    </div>
  `;
}

// 아라크네의 거미줄 노드 아이콘 레지스트리
// 예: fight_1A: './assets/arachne/fight_1a.png'
export const ARACHNE_ICONS = {
  root: '',
  // 12시: 투지
  fight_1A: '', fight_1B: '', fight_2A: '', fight_2B: '', fight_3: '',
  // 3시: 의지
  will_1A: '', will_1B: '', will_2A: '', will_2B: '', will_3: '',
  // 6시: 통찰
  insight_1A: '', insight_1B: '', insight_2A: '', insight_2B: '', insight_3: '',
  // 9시: 기억
  memory_1A: '', memory_1B: '', memory_2A: '', memory_2B: '', memory_3: '',
  // 대각선: 맹세(NE) · 예지(SE) · 탐색(SW) · 집념(NW)
  diag_ne_1: '', diag_ne_2: '', diag_ne_3: '',
  diag_se_1: '', diag_se_2: '', diag_se_3: '',
  diag_sw_1: '', diag_sw_2: '', diag_sw_3: '',
  diag_nw_1: '', diag_nw_2: '', diag_nw_3: '',
};

export function renderArachneIcon(nodeId, fallbackEmoji = '✦', variant = 'orb') {
  const src = ARACHNE_ICONS[nodeId] || '';
  if (!src) {
    return `<span class="orb-icon is-${variant}">${fallbackEmoji}</span>`;
  }
  return `
    <img class="web-icon-img is-${variant}" src="${src}" alt="${nodeId}"
         onerror="this.style.display='none';this.nextElementSibling.style.display='inline-flex';">
    <span class="orb-icon is-${variant}" style="display:none">${fallbackEmoji}</span>
  `;
}
// 1d20 판정창 · 동료 조우 · 맵 배지 공용 미니 초상화 렌더링
export function renderMiniPortrait(heroId, { size = 'sm', corrupted = false, alt = '' } = {}) {
  const cfg = getSpriteConfig('hero', heroId);
  const src = cfg.portrait || cfg.idle || '';
  const accent = corrupted ? '#c084fc' : cfg.accent;
  const corruptCls = corrupted ? 'is-corrupted' : '';

  const mediaHtml = src
    ? `<img class="mini-portrait-img" src="${src}" alt="${alt || heroId}"
            onerror="this.style.display='none';this.nextElementSibling.style.display='inline-flex';">
       <span class="mini-portrait-fb" style="display:none">${cfg.emoji}</span>`
    : `<span class="mini-portrait-fb">${cfg.emoji}</span>`;

  return `<span class="mini-portrait is-${size} ${corruptCls}" style="--sprite-accent:${accent};">${mediaHtml}</span>`;
}
// 솔로몬 조우 특수 연출용 대형 일러스트 (이미지 미등록 시 황제 실루엣 SVG 자동 폴백)
// 솔로몬 조우 특수 연출용 스탠딩 일러스트 (미등록 시 출력 안 함)
export function renderSolomonIntroArt() {
  const cfg = ENEMY_SPRITES.solomon || { standing: '' };
  const src = cfg.standing || '';
  if (!src) return '';

  return `
    <img class="solomon-intro-img is-standing"
         src="${src}" alt="심판자 솔로몬"
         onerror="const w=this.closest('.sol-intro-art-wrap'); if(w) w.remove();">
  `;
}