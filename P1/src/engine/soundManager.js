// BGM / SFX 경로 설정 (이미 등록해 두신 경로를 그대로 채워 넣어 주세요)
// 예: hub: './assets/audio/bgm/nn.mp3'
const BGM_TRACKS = {
  hub: './assets/audio/bgm/Normal_hub.mp3',
  hub_jeolpil: './assets/audio/bgm/Hub.mp3', // 절필 클리어 로비 전용 BGM 경로 입력 (예: './assets/audio/bgm/Hub_jeolpil.mp3')
  map: './assets/audio/bgm/Map.mp3',
  combat: './assets/audio/bgm/Battle.mp3',
  boss: './assets/audio/bgm/Boss.mp3',
  solomon: './assets/audio/bgm/Solomon.mp3', // 황궁 최종 결전 전용 (비어 있으면 boss 트랙으로 자동 폴백)
  victory: '',
  gameover: './assets/audio/bgm/Game_over.mp3', // 전멸·회귀 화면 전용 (비어 있으면 기존 BGM 페이드 아웃 후 정지)
};

const BGM_FALLBACKS = {
  hub_jeolpil: 'hub',
  solomon: 'boss',
  victory: 'hub',
};

const SFX_CLIPS = {
  // 기본 5종
  click: '',
  card: '',
  hit: '',
  victory: '',
  dialogue: '',

  // 1순위: 시네마틱 전용 6종
  glass_shatter: '',  // 전멸 시네마틱 유리 파쇄
  chain_seal: '',     // 솔로몬 3페이즈 글로리아 봉인
  chain_break: '',    // 전멸기 파훼 봉인 해제
  dice_roll: '',      // 사건 1D20 주사위 굴림
  erosion_wave: '',   // D-DAY 침식 파도 검은 안개
  regress_rewind: '', // 회귀 회중시계 역회전

  // 2순위: 전투 손맛 & 분위기 6종
  crit: '',           // 치명타 · 전멸기 파훼 · 솔로몬 보스 배너
  shield: '',         // 보호막 획득 · 완전 방어 · 회피 · 절대방어
  heal: '',           // 체력·정신력 회복 · 안전 가옥 정비
  awaken: '',         // 피데스 각성 · 아라크네 노드 활성화
  fail: '',           // 1D20 실패 · 패닉·기절·상태이상
  flame: '',          // 허브 등불 난이도 전환 · 솔로몬 불티 점화
};

// 음원 파일이 비어 있을 때만 기존 기본음으로 자동 대체
const SFX_FALLBACKS = {
  glass_shatter: 'hit',
  chain_seal: 'hit',
  chain_break: 'hit',
  erosion_wave: 'hit',
  dice_roll: 'card',
  crit: 'hit',
  fail: 'hit',
};

// BGM 전환 페이드 시간 (ms) — 취향에 맞게 조절 가능
// BGM 전환 페이드 시간 (ms) & 메모리 유지 곡 수
const BGM_FADE_OUT_MS = 550;
const BGM_FADE_IN_MS = 650;
const MAX_BGM_CACHE = 2; // 맵↔전투 즉시 전환을 위해 최근 2곡 유지 (메모리 최소화 원하면 1로 변경)

let audioCtx = null;
let masterGain = null;
let bgmBusGain = null;
let sfxBusGain = null;

const bgmBufferCache = new Map(); // 최근 재생 BGM만 제한 보관 (LRU)
const sfxBufferCache = new Map(); // 짧은 효과음은 상시 보관
const pendingLoads = new Map();   // key -> Promise<AudioBuffer|null>

let activeBgm = null; // { type: 'webaudio'|'html', src, source?, gainNode?, audio?, fadeTimer? }
let currentTrack = null;
let pendingBgmSrc = null;
let bgmTransitionId = 0;

let muted = false;
let bgmVolume = 0.45;
let sfxVolume = 0.65;
let unlocked = false;

function clampVol(v, fallback) {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fallback;
}

function resolveBgmSrc(trackKey) {
  if (!trackKey) return '';
  if (BGM_TRACKS[trackKey]) return BGM_TRACKS[trackKey];
  const fb = BGM_FALLBACKS[trackKey];
  return fb ? (BGM_TRACKS[fb] || '') : '';
}

function resolveSfxSrc(sfxKey) {
  if (!sfxKey) return '';
  if (SFX_CLIPS[sfxKey]) return SFX_CLIPS[sfxKey];
  const fb = SFX_FALLBACKS[sfxKey];
  return fb ? (SFX_CLIPS[fb] || '') : '';
}

function pruneBgmCache() {
  if (bgmBufferCache.size <= MAX_BGM_CACHE) return;
  const protectedSrcs = new Set([activeBgm && activeBgm.src, pendingBgmSrc].filter(Boolean));
  for (const key of bgmBufferCache.keys()) {
    if (bgmBufferCache.size <= MAX_BGM_CACHE) break;
    if (protectedSrcs.has(key)) continue;
    bgmBufferCache.delete(key);
  }
}

function touchBgmCache(src, buffer) {
  if (bgmBufferCache.has(src)) bgmBufferCache.delete(src);
  bgmBufferCache.set(src, buffer);
  pruneBgmCache();
}

function ensureAudioContext() {
  if (audioCtx) return audioCtx;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  try {
    audioCtx = new Ctx();
    masterGain = audioCtx.createGain();
    bgmBusGain = audioCtx.createGain();
    sfxBusGain = audioCtx.createGain();

    masterGain.gain.value = muted ? 0 : 1;
    bgmBusGain.gain.value = bgmVolume;
    sfxBusGain.gain.value = sfxVolume;

    bgmBusGain.connect(masterGain);
    sfxBusGain.connect(masterGain);
    masterGain.connect(audioCtx.destination);
    return audioCtx;
  } catch (e) {
    return null;
  }
}

function applyGain(gainNode, value) {
  if (!gainNode || !audioCtx) return;
  const now = audioCtx.currentTime;
  try {
    gainNode.gain.cancelScheduledValues(now);
    if (audioCtx.state === 'running') {
      gainNode.gain.setValueAtTime(gainNode.gain.value, now);
      gainNode.gain.linearRampToValueAtTime(value, now + 0.03);
    } else {
      gainNode.gain.setValueAtTime(value, now);
    }
  } catch (e) {
    gainNode.gain.value = value;
  }
}

function decodeAudioCompat(ctx, arrayBuffer) {
  return new Promise((resolve, reject) => {
    const res = ctx.decodeAudioData(arrayBuffer, resolve, reject);
    if (res && typeof res.then === 'function') {
      res.then(resolve, reject);
    }
  });
}

function loadAudioBuffer(src, kind = 'sfx') {
  if (!src) return Promise.resolve(null);
  const cache = kind === 'bgm' ? bgmBufferCache : sfxBufferCache;

  if (cache.has(src)) {
    const cached = cache.get(src);
    if (kind === 'bgm') touchBgmCache(src, cached);
    return Promise.resolve(cached);
  }

  const loadKey = `${kind}:${src}`;
  if (pendingLoads.has(loadKey)) return pendingLoads.get(loadKey);

  const ctx = ensureAudioContext();
  if (!ctx || typeof fetch !== 'function') return Promise.resolve(null);

  const task = fetch(src)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.arrayBuffer();
    })
    .then((buf) => decodeAudioCompat(ctx, buf))
    .then((decoded) => {
      if (kind === 'bgm') touchBgmCache(src, decoded);
      else sfxBufferCache.set(src, decoded);
      pendingLoads.delete(loadKey);
      return decoded;
    })
    .catch(() => {
      pendingLoads.delete(loadKey);
      return null;
    });

  pendingLoads.set(loadKey, task);
  return task;
}

function fadeOutActiveBgm(durationMs = BGM_FADE_OUT_MS) {
  const prev = activeBgm;
  activeBgm = null;
  if (!prev) return Promise.resolve();

  const canFade =
    unlocked &&
    !muted &&
    bgmVolume > 0 &&
    (prev.type !== 'webaudio' || (audioCtx && audioCtx.state === 'running'));

  if (prev.type === 'webaudio') {
    if (!canFade || !audioCtx) {
      try { prev.source.stop(); } catch (e) {}
      try { prev.source.disconnect(); } catch (e) {}
      try { prev.gainNode.disconnect(); } catch (e) {}
      pruneBgmCache();
      return Promise.resolve();
    }

    const now = audioCtx.currentTime;
    const sec = Math.max(0.05, durationMs / 1000);
    try {
      prev.gainNode.gain.cancelScheduledValues(now);
      prev.gainNode.gain.setValueAtTime(prev.gainNode.gain.value, now);
      prev.gainNode.gain.linearRampToValueAtTime(0, now + sec);
    } catch (e) {}

    return new Promise((resolve) => {
      setTimeout(() => {
        try { prev.source.stop(); } catch (e) {}
        try { prev.source.disconnect(); } catch (e) {}
        try { prev.gainNode.disconnect(); } catch (e) {}
        pruneBgmCache();
        resolve();
      }, durationMs + 30);
    });
  }

  // HTMLAudio 폴백 페이드 아웃
  if (prev.type === 'html' && prev.audio) {
    if (prev.fadeTimer) clearInterval(prev.fadeTimer);
    if (!canFade) {
      prev.audio.pause();
      return Promise.resolve();
    }
    const startVol = prev.audio.volume;
    const steps = Math.max(1, Math.round(durationMs / 30));
    let step = 0;
    return new Promise((resolve) => {
      prev.fadeTimer = setInterval(() => {
        step += 1;
        const ratio = Math.max(0, 1 - step / steps);
        try { prev.audio.volume = startVol * ratio; } catch (e) {}
        if (step >= steps) {
          clearInterval(prev.fadeTimer);
          prev.audio.pause();
          resolve();
        }
      }, 30);
    });
  }

  return Promise.resolve();
}

function fadeInHtmlAudio(entry, durationMs = BGM_FADE_IN_MS) {
  if (!entry || !entry.audio) return;
  if (entry.fadeTimer) clearInterval(entry.fadeTimer);
  const steps = Math.max(1, Math.round(durationMs / 30));
  let step = 0;
  entry.fadeTimer = setInterval(() => {
    if (activeBgm !== entry) {
      clearInterval(entry.fadeTimer);
      return;
    }
    step += 1;
    const ratio = Math.min(1, step / steps);
    try { entry.audio.volume = bgmVolume * ratio; } catch (e) {}
    if (step >= steps) clearInterval(entry.fadeTimer);
  }, 30);
}

async function startBgmTrack(src, transitionId, fadeInMs = BGM_FADE_IN_MS) {
  if (!src) return;
  const ctx = ensureAudioContext();

  if (ctx) {
    const buffer = await loadAudioBuffer(src, 'bgm');
    if (transitionId !== bgmTransitionId) return;

    if (buffer) {
      if (!unlocked) {
        pendingBgmSrc = src;
        return;
      }
      if (ctx.state === 'suspended') {
        try { await ctx.resume(); } catch (e) {}
        if (transitionId !== bgmTransitionId) return;
      }

      const source = ctx.createBufferSource();
      const gainNode = ctx.createGain();
      source.buffer = buffer;
      source.loop = true;

      const now = ctx.currentTime;
      const sec = Math.max(0.05, fadeInMs / 1000);
      gainNode.gain.setValueAtTime(0.0001, now);
      gainNode.gain.linearRampToValueAtTime(1, now + sec);

      source.connect(gainNode);
      gainNode.connect(bgmBusGain);
      source.start(now);

      activeBgm = { type: 'webaudio', src, source, gainNode };
      pendingBgmSrc = null;
      pruneBgmCache();
      return;
    }
  }

  // Web Audio / fetch 불가 환경용 HTMLAudio 폴백
  if (transitionId !== bgmTransitionId) return;
  try {
    const audio = new Audio(src);
    audio.loop = true;
    audio.muted = muted || bgmVolume <= 0;
    audio.volume = 0;

    const entry = { type: 'html', src, audio, fadeTimer: null };
    activeBgm = entry;
    pendingBgmSrc = null;

    if (unlocked && !muted) {
      audio.play().catch(() => {});
      fadeInHtmlAudio(entry, fadeInMs);
    }
  } catch (e) {}
}

function playSfxBuffer(ctx, buffer) {
  try {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(sfxBusGain);
    source.start(0);
  } catch (e) {}
}

function playHtmlSfxFallback(src) {
  try {
    const clip = new Audio(src);
    clip.volume = sfxVolume;
    clip.play().catch(() => {});
  } catch (e) {}
}

export function initSound(initialMuted = false, initialBgmVol = 0.45, initialSfxVol = 0.65) {
  muted = Boolean(initialMuted);
  bgmVolume = clampVol(initialBgmVol, 0.45);
  sfxVolume = clampVol(initialSfxVol, 0.65);

  if (audioCtx) {
    applyGain(masterGain, muted ? 0 : 1);
    applyGain(bgmBusGain, bgmVolume);
    applyGain(sfxBusGain, sfxVolume);
  }
  if (activeBgm && activeBgm.type === 'html' && activeBgm.audio) {
    activeBgm.audio.muted = muted || bgmVolume <= 0;
    try { activeBgm.audio.volume = bgmVolume; } catch (e) {}
  }
}

export function isSoundMuted() {
  return muted;
}

export function getBgmVolume() {
  return bgmVolume;
}

export function getSfxVolume() {
  return sfxVolume;
}

export function unlockAudio() {
  const wasUnlocked = unlocked;
  unlocked = true;

  const ctx = ensureAudioContext();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
    // iOS Safari 오디오 하드웨어 즉시 활성화용 무음 1샘플 재생
    if (!wasUnlocked) {
      try {
        const silent = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = silent;
        src.connect(ctx.destination);
        src.start(0);
      } catch (e) {}
    }
  }

  if (pendingBgmSrc && !activeBgm) {
    const src = pendingBgmSrc;
    const myId = ++bgmTransitionId;
    startBgmTrack(src, myId, BGM_FADE_IN_MS);
  } else if (activeBgm && activeBgm.type === 'html' && activeBgm.audio.paused && !muted) {
    activeBgm.audio.play().catch(() => {});
    fadeInHtmlAudio(activeBgm, BGM_FADE_IN_MS);
  }
}

export function setSoundMuted(nextMuted) {
  muted = Boolean(nextMuted);
  if (audioCtx) applyGain(masterGain, muted ? 0 : 1);

  if (activeBgm && activeBgm.type === 'html' && activeBgm.audio) {
    activeBgm.audio.muted = muted || bgmVolume <= 0;
    if (!muted && unlocked && activeBgm.audio.paused) {
      activeBgm.audio.play().catch(() => {});
    }
  }
  if (!muted && unlocked && pendingBgmSrc && !activeBgm) {
    const src = pendingBgmSrc;
    const myId = ++bgmTransitionId;
    startBgmTrack(src, myId, BGM_FADE_IN_MS);
  }
  return muted;
}

export function setBgmVolume(nextVol) {
  bgmVolume = clampVol(nextVol, bgmVolume);
  if (audioCtx) applyGain(bgmBusGain, bgmVolume);

  if (activeBgm && activeBgm.type === 'html' && activeBgm.audio) {
    activeBgm.audio.muted = muted || bgmVolume <= 0;
    try { activeBgm.audio.volume = bgmVolume; } catch (e) {}
  }
  return bgmVolume;
}

export function setSfxVolume(nextVol) {
  sfxVolume = clampVol(nextVol, sfxVolume);
  if (audioCtx) applyGain(sfxBusGain, sfxVolume);
  return sfxVolume;
}

export function stopBgm(fadeOutMs = BGM_FADE_OUT_MS) {
  currentTrack = null;
  pendingBgmSrc = null;
  bgmTransitionId += 1;
  fadeOutActiveBgm(fadeOutMs);
}

export function playBgm(trackKey) {
  if (currentTrack === trackKey) return;
  currentTrack = trackKey;
  const src = resolveBgmSrc(trackKey);

  // 같은 실제 음원 파일이면(예: solomon → boss 폴백) 끊기지 않게 유지
  if (src && ((activeBgm && activeBgm.src === src) || pendingBgmSrc === src)) return;

  const myId = ++bgmTransitionId;
  pendingBgmSrc = src || null;

  // 이전 곡 페이드 아웃과 동시에 다음 곡 디코딩 진행
  const preloadPromise = src && ensureAudioContext() ? loadAudioBuffer(src, 'bgm') : Promise.resolve(null);
  const fadePromise = fadeOutActiveBgm(BGM_FADE_OUT_MS);

  Promise.all([fadePromise, preloadPromise]).then(() => {
    if (myId !== bgmTransitionId) return;
    if (!src) {
      pendingBgmSrc = null;
      pruneBgmCache();
      return;
    }
    startBgmTrack(src, myId, BGM_FADE_IN_MS);
  });
}

export function playSfx(sfxKey) {
  if (muted || sfxVolume <= 0) return;
  const src = resolveSfxSrc(sfxKey);
  if (!src) return;

  const ctx = ensureAudioContext();
  if (ctx) {
    if (ctx.state === 'suspended' && unlocked) {
      ctx.resume().catch(() => {});
    }
    const cached = sfxBufferCache.get(src);
    if (cached) {
      playSfxBuffer(ctx, cached);
      return;
    }
    loadAudioBuffer(src, 'sfx').then((buffer) => {
      if (muted || sfxVolume <= 0) return;
      if (buffer) playSfxBuffer(ctx, buffer);
      else playHtmlSfxFallback(src);
    });
    return;
  }

  playHtmlSfxFallback(src);
}
