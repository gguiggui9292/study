import {
  loadAccount,
  saveAccount,
  loadTimeline,
  saveTimeline,
  createNewTimeline,
  loadRun,
  saveRun,
  resetAllSaves,
  toggleArachneNode,
  toggleGloriaEquip,
  recordAdviceUnlocked,
  recordEncounterSeen,
  recordEnemySeen,
  recordSkillSeen,
  recordRelicSeen,
  grantMetaProgress,
} from './state/saveStore.js';
import {
  createRunState,
  chooseStartZone,
  setupCombatRewards,
  claimDraftCard,
  claimRewardRelic,
  grantRandomRelic,
  activateGimmick,
  recruitMeetingNpc,
  declineMeetingNpc,
  engageEchoCombat,
  evadeEchoEncounter,
  resolveEchoVictory,
  triggerTestEcho,
  moveToNode,
  proceedGauntlet,
  performRestHeal,
  performRestPurify,
  performRestBond,
  addJeolpilTraumaCard,
  performRestAddTraumaCard,
  removeCardFromHero,
  triggerMemoryT3,
  openEncounterScene,
  addPermanentStigma,
  addMapLog,
  canMoveTo,
  isNodeRevealed,
  getVisionRange,
  completeCurrentTile,
  resumePendingAction,
  advanceDayTurn,
  applyMapHeroDamage,
  applyMapHeroHpPercentDamage,
  dropMapHeroHpTo,
  evaluateMapMentalState,
  applyMapHeroMental,
  addMapFidesProgress,
  rewindDayTurn,
  grantEventRelic,
  grantRandomCommonCard,
  revealNearbyNodes,
  mutateNearbyNodes,
  summonNearestNpc,
  openFreeRemoveReward,
  openEnhancedRestScene,
  markEnhancedRestUsed,
  finishEnhancedRest,
  ensureRunStats,
  recordHeroFallen,
  buildMemoirSnapshot,
} from './engine/mapEngine.js';
import {
  startCombat,
  playCard,
  playGloriaCard,
  useFides,
  endTurn,
  debugNukeEnemies,
} from './engine/combatEngine.js';
import { calcEncounterChance } from './data/encounters.js';
import { getDialogue } from './data/dialogues.js';
import {
  getAllSkillCatalog,
  getAllEnemyCatalog,
  getCodexProgress,
  getDifficultyLockStatus,
  getDiscoveredCombatSkills,
} from './data/catalog.js';
import {
  initSound,
  isSoundMuted,
  setSoundMuted,
  getBgmVolume,
  getSfxVolume,
  setBgmVolume,
  setSfxVolume,
  unlockAudio,
  playBgm,
  playSfx,
} from './engine/soundManager.js';
import { NODE_META, renderModal, renderDialogueOverlay } from './ui/components.js';
import {
  renderHubScene,
  syncHubSceneUi,
  triggerHubLanternSpeech,
  stopHubLanternSpeech,
  renderRosterInfoScene,
  renderGloriaEditScene,
  renderArachneScene,
  renderCodexScene,
  renderHubSettingsModal,
  isHubJeolpilThemeActive,
} from './ui/hubView.js';
import {
  renderStartSelectScene,
  renderJeolpilPrepScene,
  renderNpcMeetScene,
  renderEchoMeetScene,
  renderMapScene,
  renderEventScene,
  renderRewardScene,
  renderRestScene,
  renderGimmickScene,
  renderRegressScene,
  renderEndScene,
  renderRegressDetail,
  getEncounterD20Target,
} from './ui/mapView.js';
import { renderCombatScene } from './ui/combatView.js';
import {
  configureCinematics,
  syncSolomonAmbientMist,
  playSolomonIntroCinematic,
  showTurnBanner,
  playErosionWaveCinematic,
  playCombatFx,
  playWipeCinematic,
  playD20RollCinematic,
  transitionWithBlackFade,
  transitionWithFakeLoading,
  playRegressionSequence,
  playMemoirCinematic,
} from './ui/cinematics.js';
import { MAX_ARACHNE_POINTS } from './data/arachneWeb.js';

let account = loadAccount();
let timeline = loadTimeline();
let run = timeline ? loadRun() : null;
let uiScreen = 'hub';
let codexTab = 'events';
let selectedDiffId = timeline ? timeline.difficultyId : 'jippil';
let hubDiffOpen = false;
let hubSettingsOpen = false;
let webNotice = '포인트만 충분하면 8방향 모든 노드를 제한 없이 활성화할 수 있습니다.';
let selectedWebNodeId = 'fight_1A';
let shouldCenterWeb = false;
let gloriaNotice = '8종의 희망 카드 중 최대 4장을 전투 슬롯에 장착하세요.';
let confirmReset = false;
let hubNotice = '';
let activeModal = null;
let activeDialogue = null;
let isMapMoving = false;
let isSceneBusy = false;
let pendingBannerDelayMs = 0;
let isWipePending = false;

initSound(account.soundMuted, account.bgmVolume, account.sfxVolume);

configureCinematics({
  render: () => render(),
  setBusy: (busy) => { isSceneBusy = Boolean(busy); },
  isWipePending: () => isWipePending,
  isPartyWiped: () => isPartyWiped(),
  onErosionWipe: () => triggerDefeatFlow({ source: 'erosion' }),
  flushDdayBanner: (delayMs) => flushPendingDdayBanner(delayMs),
  setPendingBannerDelay: (ms) => { pendingBannerDelayMs = ms; },
  consumePendingBannerDelay: () => {
    const ms = pendingBannerDelayMs;
    pendingBannerDelayMs = 0;
    return ms;
  },
  clearCombatBannerFx: () => {
    if (run && run.combat && Array.isArray(run.combat.fxQueue)) {
      run.combat.fxQueue = run.combat.fxQueue.filter((fx) => fx.type !== 'banner');
    }
  },
});

function openDialogue(category, key) {
  const lines = getDialogue(category, key);
  if (lines) activeDialogue = { category, key, lines, index: 0 };
}

function isPartyWiped() {
  return Boolean(run && run.heroes && run.heroes.length > 0 && run.heroes.every((h) => !h.alive));
}

function getEncounterHelpers(notes = null) {
  const pushNote = (res) => {
    if (notes && res && res.note) notes.push(res.note);
  };
  const getSrc = (label) => label || (run.activeEvent && run.activeEvent.title) || '사건';

  return {
    addStigma: (h) => addPermanentStigma(run, h),
    advanceDay: (steps = 1) => advanceDayTurn(run, steps),
    rewindDay: (amount = 1) => rewindDayTurn(run, amount),
    queueEvent: (eventId) => { run.queuedEventId = eventId; },
    addFidesProgress: (h, amount, reason) => addMapFidesProgress(run, h, amount, reason || getSrc()),
    grantRelic: (relicId = null, fallbackSource = 'event') => {
      const note = grantEventRelic(run, relicId, fallbackSource);
      (run.relics || []).forEach((rid) => recordRelicSeen(account, rid));
      saveAccount(account);
      return note;
    },
    grantCommonCard: (h) => grantRandomCommonCard(run, h),
    revealNearby: (radius = 2) => revealNearbyNodes(run, radius),
    mutateNearbyNodes: (opts) => mutateNearbyNodes(run, opts),
    summonNearestNpc: () => summonNearestNpc(run),
    openFreeRemove: (h) => {
      run.pendingEventRemove = { heroId: h && h.alive ? h.id : null };
    },
    triggerCombat: (cfg = {}) => {
      const curTile = run.grid && run.playerPos && run.grid[run.playerPos.r] && run.grid[run.playerPos.r][run.playerPos.c];
      const ring = curTile ? curTile.ring : 4;
      run.pendingEventCombat = {
        tier: cfg.tier || 'normal',
        formationId: cfg.formationId || null,
        bonusRelicId: cfg.bonusRelicId || null,
        startPenalty: cfg.startPenalty || null,
        ring,
      };
    },
    damageHero: (h, dmg, label) => {
      const res = applyMapHeroDamage(run, h, dmg, getSrc(label));
      pushNote(res);
      return res;
    },
    damageParty: (dmg, label) => {
      const src = getSrc(label);
      run.heroes.forEach((h) => {
        if (h.alive) pushNote(applyMapHeroDamage(run, h, dmg, src));
      });
    },
    damageHeroPercent: (h, ratio = 0.5, label) => {
      const res = applyMapHeroHpPercentDamage(run, h, ratio, getSrc(label));
      pushNote(res);
      return res;
    },
    damagePartyPercent: (ratio = 0.5, label) => {
      const src = getSrc(label);
      run.heroes.forEach((h) => {
        if (h.alive) pushNote(applyMapHeroHpPercentDamage(run, h, ratio, src));
      });
    },
    dropHeroHpTo: (h, targetHp = 5, label) => {
      const res = dropMapHeroHpTo(run, h, targetHp, getSrc(label));
      pushNote(res);
      return res;
    },
    dropPartyHpTo: (targetHp = 5, label) => {
      const src = getSrc(label);
      run.heroes.forEach((h) => {
        if (h.alive) pushNote(dropMapHeroHpTo(run, h, targetHp, src));
      });
    },
    damageHeroMental: (h, sanDmg = 0, erosionAdd = 0, label) => {
      const res = applyMapHeroMental(run, h, { sanDmg, erosionAdd, sourceName: getSrc(label) });
      pushNote(res);
      return res;
    },
    damagePartyMental: (sanDmg = 0, erosionAdd = 0, label) => {
      const src = getSrc(label);
      run.heroes.forEach((h) => {
        if (h.alive) pushNote(applyMapHeroMental(run, h, { sanDmg, erosionAdd, sourceName: src }));
      });
    },
  };
}

function syncProgressAndCodex() {
  if (!run) return;
  let dirty = false;

  if (run.newlyUnlockedAdvices && run.newlyUnlockedAdvices.length > 0) {
    run.newlyUnlockedAdvices.forEach((heroId) => recordAdviceUnlocked(account, heroId));
    run.newlyUnlockedAdvices = [];
  }

  (run.heroes || []).forEach((h) => {
    (h.deck || []).forEach((c) => {
      if (recordSkillSeen(account, c)) dirty = true;
    });
  });
  (run.relics || []).forEach((rid) => {
    if (recordRelicSeen(account, rid)) dirty = true;
  });
  if (run.combat && run.combat.enemies) {
    run.combat.enemies.forEach((e) => {
      if (recordEnemySeen(account, e)) dirty = true;
    });
  }
  if (dirty) saveAccount(account);

  if (!Array.isArray(run.announcedFides)) {
    run.announcedFides = (run.heroes || []).filter((h) => h.fidesAwakened).map((h) => h.id);
  }
  const canAnnounceFides = uiScreen === 'run' && !['start_select', 'jeolpil_prep'].includes(run.scene);
  if (canAnnounceFides && !activeDialogue) {
    const newly = run.heroes.find((h) => h.fidesAwakened && !run.announcedFides.includes(h.id));
    if (newly) {
      run.announcedFides.push(newly.id);
      playSfx('awaken');
      openDialogue('fides_awaken', newly.id);
    }
  }
}

function syncBgmForScene() {
  if (uiScreen !== 'run' || !run) {
    playBgm(isHubJeolpilThemeActive(account) ? 'hub_jeolpil' : 'hub');
  } else if (run.scene === 'victory_run') {
    playBgm('victory');
  } else if (run.scene === 'gameover' || run.scene === 'regress_select') {
    playBgm('gameover');
  } else if (run.scene === 'combat' && run.combat) {
    if (run.combat.tier === 'palace') playBgm('solomon');
    else if (['gate_north', 'gate_south', 'echo'].includes(run.combat.tier)) playBgm('boss');
    else playBgm('combat');
  } else {
    playBgm('map');
  }
}

// 지도 복귀 / 이동 완료 시 예약된 D-N 잔여 턴 배너 표시
function flushPendingDdayBanner(delayMs = 90) {
  if (uiScreen !== 'run' || !run || run.scene !== 'map') return;
  if (isWipePending || activeDialogue || activeModal) return;
  const info = run.pendingDdayBanner;
  if (!info) return;
  run.pendingDdayBanner = null;

  let title = '';
  let subtitle = '';
  let kind = 'dday';

  if (info.stage >= 3 || info.triggeredStage === 3) {
    title = '🔥 3차 D-DAY';
    subtitle = `수도 전역 봉쇄 · 황궁 강행돌파 돌입! (${info.dayTurn}턴)`;
    kind = 'dday-crit';
  } else if (info.stageChanged) {
    const sealTxt = info.triggeredStage === 1 ? '외곽(5~6링) 봉쇄' : '중곽(3~4링) 봉쇄';
    title = `🚨 ${info.triggeredStage}차 D-DAY`;
    subtitle = `${sealTxt} · 다음 침식 파도까지 ${info.remain}턴 남음`;
    kind = 'dday-crit';
  } else {
    const stageLabel = info.stage === 0 ? '1차 침식 파도' : info.stage === 1 ? '2차 침식 파도' : '최종 강행돌파';
    if (info.prevRemain !== info.remain) {
      const widest = Math.max(info.prevRemain, info.remain);
      title = `D-<span class="dday-digit-slot" aria-label="${info.remain}">` +
        `<span class="dday-digit-sizer" aria-hidden="true">${widest}</span>` +
        `<span class="dday-digit-old">${info.prevRemain}</span>` +
        `<span class="dday-digit-new">${info.remain}</span>` +
      `</span>`;
    } else {
      title = `D-${info.remain}`;
    }
    subtitle = `${stageLabel}까지 잔여 ${info.remain}턴 · 현재 ${info.dayTurn}턴`;
    kind = info.remain <= 1 ? 'dday-crit' : info.remain <= 3 ? 'dday-warn' : 'dday';
  }

  showTurnBanner(title, subtitle, kind, delayMs);
}

function ensureAppRoots() {
  const app = document.getElementById('app');
  let sceneRoot = app.querySelector('#scene-root');
  let overlayRoot = app.querySelector('#overlay-root');
  if (!sceneRoot || !overlayRoot) {
    app.innerHTML = '<div id="scene-root"></div><div id="overlay-root"></div>';
    sceneRoot = app.querySelector('#scene-root');
    overlayRoot = app.querySelector('#overlay-root');
  }
  return { sceneRoot, overlayRoot };
}

function renderOverlays() {
  const { overlayRoot } = ensureAppRoots();
  let html = '';
  if (hubSettingsOpen && uiScreen === 'hub') {
    html += renderHubSettingsModal({
      account,
      soundMuted: isSoundMuted(),
      bgmVolume: getBgmVolume(),
      sfxVolume: getSfxVolume(),
      confirmReset,
    });
  }
  if (activeModal && uiScreen === 'run' && run) {
    html += renderModal(run, activeModal);
  }
  if (activeDialogue) {
    html += renderDialogueOverlay(activeDialogue);
  }
  overlayRoot.innerHTML = html;
}

function render() {
  syncProgressAndCodex();
  syncBgmForScene();
  syncSolomonAmbientMist(
    Boolean(uiScreen === 'run' && run && run.scene === 'combat' && run.combat && run.combat.tier === 'palace')
  );

  if (run && timeline && uiScreen === 'run' && run.scene !== 'victory_run' && run.scene !== 'gameover') {
    saveRun(run);
        if (run.stats) {
      timeline.stats = run.stats;
      saveTimeline(timeline);
    }
  }

  const { sceneRoot } = ensureAppRoots();
  const prevWebVp = sceneRoot.querySelector('.web-viewport');
  const savedWebScroll = prevWebVp ? { left: prevWebVp.scrollLeft, top: prevWebVp.scrollTop } : null;
  const devMode = Boolean(account.devMode);

  if (uiScreen === 'hub') {
    sceneRoot.innerHTML = renderHubScene({
      account,
      timeline,
      selectedDiffId,
      soundMuted: isSoundMuted(),
      confirmReset,
      hubNotice,
      hubDiffOpen,
    });
  } else if (uiScreen === 'roster') sceneRoot.innerHTML = renderRosterInfoScene();
  else if (uiScreen === 'arachne') sceneRoot.innerHTML = renderArachneScene({ account, webNotice, selectedWebNodeId });
  else if (uiScreen === 'gloria') sceneRoot.innerHTML = renderGloriaEditScene({ account, gloriaNotice });
  else if (uiScreen === 'codex') sceneRoot.innerHTML = renderCodexScene({ account, codexTab });
  else if (run) {
    if (run.scene === 'start_select') sceneRoot.innerHTML = renderStartSelectScene(run);
    else if (run.scene === 'jeolpil_prep') sceneRoot.innerHTML = renderJeolpilPrepScene(run, account);
    else if (run.scene === 'map') sceneRoot.innerHTML = renderMapScene(run, timeline, devMode);
    else if (run.scene === 'npc_meet') sceneRoot.innerHTML = renderNpcMeetScene(run);
    else if (run.scene === 'echo_meet') sceneRoot.innerHTML = renderEchoMeetScene(run);
    else if (run.scene === 'gimmick') sceneRoot.innerHTML = renderGimmickScene(run);
    else if (run.scene === 'event') sceneRoot.innerHTML = renderEventScene(run, account, timeline);
    else if (run.scene === 'rest') sceneRoot.innerHTML = renderRestScene(run, account);
    else if (run.scene === 'combat') sceneRoot.innerHTML = renderCombatScene(run, devMode);
    else if (run.scene === 'reward') sceneRoot.innerHTML = renderRewardScene(run);
    else if (run.scene === 'regress_select') sceneRoot.innerHTML = renderRegressScene(run, timeline);
    else if (run.scene === 'victory_run') sceneRoot.innerHTML = renderEndScene(run, true);
    else if (run.scene === 'gameover') sceneRoot.innerHTML = renderEndScene(run, false);
  }

  if (uiScreen === 'run' && run && run.scene === 'combat' && run.combat) {
    playCombatFx(sceneRoot, run.combat);
    if (run.combat.status === 'defeat' && !isWipePending) {
      scheduleCombatDefeatCinematic();
    }
  }

  renderOverlays();

  const newWebVp = sceneRoot.querySelector('.web-viewport');
  if (newWebVp) {
    if (shouldCenterWeb) {
      newWebVp.scrollLeft = Math.max(0, (newWebVp.scrollWidth - newWebVp.clientWidth) / 2);
      newWebVp.scrollTop = Math.max(0, (newWebVp.scrollHeight - newWebVp.clientHeight) / 2);
      shouldCenterWeb = false;
    } else if (savedWebScroll) {
      newWebVp.scrollLeft = savedWebScroll.left;
      newWebVp.scrollTop = savedWebScroll.top;
    }
  }

  if (!activeModal && !activeDialogue) {
    const curTile = sceneRoot.querySelector('.map-tile.current');
    if (curTile) curTile.scrollIntoView({ block: 'center', inline: 'center' });
  }

  if (uiScreen === 'run' && run && run.scene === 'map' && !isSceneBusy && !isWipePending && !activeDialogue && !activeModal) {
    flushPendingDdayBanner(110);
  }
}

function getDefeatSubtitle(source) {
  if (source === 'combat') return '치열한 교전 끝에 마지막 결사대원이 쓰러졌습니다.';
  if (source === 'event') return '사건의 여파를 견디지 못하고 결사대가 무너졌습니다.';
  if (source === 'gimmick') return '기믹 가동의 대가로 결사대가 한계를 넘었습니다.';
  if (source === 'echo') return '방황하는 잔향의 압박 속에서 정신이 붕괴했습니다.';
  if (source === 'erosion') return '몰아치는 침식 파도에 결사대가 완전히 잠식되었습니다.';
  if (source === 'test') return '테스트 전멸 — 회귀 및 전멸 연출을 확인합니다.';
  return '모든 결사대원이 전투 불능 상태가 되었습니다.';
}

function collectDefeatLogs(meta = {}) {
  const picked = [];
  const pushUnique = (line) => {
    const clean = String(line || '').trim();
    if (clean && !picked.includes(clean)) picked.push(clean);
  };

  if (Array.isArray(meta.logs)) meta.logs.forEach(pushUnique);

  if (picked.length === 0 && run && run.combat && Array.isArray(run.combat.logs)) {
    const fatalPattern = /💀|🟣|전멸|사망|완전 침식|침식|빈사|패배|심판/;
    const fatalLines = run.combat.logs.filter((l) => fatalPattern.test(l));
    (fatalLines.length > 0 ? fatalLines : run.combat.logs).slice(0, 3).forEach(pushUnique);
  }

  if (picked.length === 0 && run && Array.isArray(run.mapLogs)) {
    const fatalPattern = /💀|🟣|사망|침식|빈사|패닉/;
    const fatalLines = run.mapLogs.filter((l) => fatalPattern.test(l));
    (fatalLines.length > 0 ? fatalLines : run.mapLogs).slice(0, 3).forEach(pushUnique);
  }

  if (picked.length === 0 && run && Array.isArray(run.heroes)) {
    run.heroes.forEach((h) => {
      if (h.corrupted) pushUnique(`🟣 ${h.name} — 침식 한계 돌파로 완전 침식 이탈`);
      else if (!h.alive) pushUnique(`💀 ${h.name} — 빈사 한계를 넘겨 사망`);
    });
  }

  return picked.slice(0, 4);
}

function proceedToPostDefeatScene() {
  if (!run) return;
  run.combat = null;
  run.pendingAction = null;

  if (timeline && timeline.regressionsLeft > 0) {
    run.regressSelectedHeroId = run.heroes[0] ? run.heroes[0].id : null;
    run.scene = 'regress_select';
  } else {
    run.memoir = buildMemoirSnapshot(run, timeline, false);
    saveTimeline(null);
    saveRun(null);
    timeline = null;
    run.scene = 'gameover';
  }
  render();
}

function scheduleCombatDefeatCinematic() {
  if (isWipePending) return;
  isWipePending = true;
  isSceneBusy = true;
  setTimeout(() => {
    if (!run || !run.combat || run.combat.status !== 'defeat') {
      isWipePending = false;
      isSceneBusy = false;
      return;
    }
    triggerDefeatFlow({ source: 'combat', fromScheduledCombat: true });
  }, 960);
}

function triggerDefeatFlow(meta = {}) {
  if (!run) return;
  if (isWipePending && !meta.fromScheduledCombat) return;

  isWipePending = true;
  isSceneBusy = true;
  activeModal = null;
  activeDialogue = null;
  renderOverlays();
  run.pendingAction = null;

  playWipeCinematic({
    subtitle: meta.subtitle || getDefeatSubtitle(meta.source),
    logs: collectDefeatLogs(meta),
    heroes: (run && run.heroes) || [],
    regressionsLeft: timeline ? timeline.regressionsLeft : 0,
    onSwapScene: () => proceedToPostDefeatScene(),
        onFinish: () => {
      isSceneBusy = false;
      isWipePending = false;
      if (run && run.scene === 'gameover' && run.memoir) {
        playMemoirCinematic(run.memoir);
      }
    },
  });
}

function finalizeEncounterOutcome(choice, title, baseText, outcomeNotes, isFail = false) {
  run.heroes.forEach((h) => {
    const res = evaluateMapMentalState(run, h, run.activeEvent ? run.activeEvent.title : '사건');
    if (res && res.note) outcomeNotes.push(res.note);
  });
  const noteColor = isFail ? '#fda4af' : '#fde68a';
  const extra = outcomeNotes.length > 0 ? `<br><b style="color:${noteColor}">${outcomeNotes.join('<br>')}</b>` : '';
  run.eventResult = { title, text: `${baseText}${extra}` };

  // 전투 직행이 예약된 경우 타일 완료를 보류하고 F5 스킵 방지용 pendingAction을 전투로 교체
  if (run.pendingEventCombat) {
    const pec = run.pendingEventCombat;
    run.pendingAction = {
      type: 'combat',
      tier: pec.tier,
      ring: pec.ring,
      formationId: pec.formationId,
      bonusRelicId: pec.bonusRelicId,
      startPenalty: pec.startPenalty,
    };
  } else {
    completeCurrentTile(run);
  }
  ensureRunStats(run).eventsCleared += 1;
  run.heroes.forEach((h) => {
    if (!h.alive) {
      recordHeroFallen(run, h.id, h.name, h.corrupted ? 'corrupted' : 'dead', 'party');
    }
  });
  recordEncounterSeen(account, timeline, run.activeEvent, title);
  if (isPartyWiped()) {
    run.pendingEventCombat = null;
    run.pendingEventRemove = null;
    triggerDefeatFlow({
      source: 'event',
      subtitle: `사건 [${run.activeEvent ? run.activeEvent.title : '미지의 사건'}] 도중 결사대가 전멸했습니다.`,
      logs: [...outcomeNotes],
    });
  }
}

function executeEncounterFailure(choice, hero, critType, helpers, outcomeNotes) {
  let baseText = choice.failText;
  if (critType === 'nat1' && typeof choice.onCritFail === 'function') {
    const ret = choice.onCritFail(run, hero, helpers);
    if (typeof ret === 'string' && ret.trim()) outcomeNotes.push(ret.trim());
    baseText = choice.critFailText || choice.failText;
  } else {
    const ret = choice.onFail(run, hero, helpers);
    if (typeof ret === 'string' && ret.trim()) outcomeNotes.push(ret.trim());
    if (critType === 'nat1' && hero && hero.alive) {
      helpers.damageHeroMental(hero, 8, 8, '대실패 여파');
      outcomeNotes.push('💀 [대실패 페널티] 지정 영웅 침식 +8 & 정신 -8');
    }
  }
  return baseText;
}

function applyEncounterRollResult(choice, hero, { chance, dc, pct, roll, ok, critType }) {
  const outcomeNotes = [];
  const helpers = getEncounterHelpers(outcomeNotes);

  if (ok) {
    let baseText = choice.successText;
    if (critType === 'nat20' && typeof choice.onCritSuccess === 'function') {
      const ret = choice.onCritSuccess(run, hero, helpers);
      if (typeof ret === 'string' && ret.trim()) outcomeNotes.push(ret.trim());
      baseText = choice.critSuccessText || choice.successText;
    } else {
      const ret = choice.onSuccess(run, hero, helpers);
      if (typeof ret === 'string' && ret.trim()) outcomeNotes.push(ret.trim());
      if (critType === 'nat20') {
        run.heroes.forEach((h) => {
          if (!h.alive) return;
          h.san = Math.min(Math.max(0, h.baseMaxSan - h.erosion), h.san + 10);
          if (h.san > 0) {
            h.isPanicked = false;
            h.panicFails = 0;
          }
        });
        const prog = hero && hero.alive ? helpers.addFidesProgress(hero, 4, 'NAT 20 대성공') : '';
        outcomeNotes.push(`🌟 [대성공 보너스] 전원 정신 +10${prog || (hero && hero.alive ? ' & 지정 영웅 각성 +4' : '')}`);
      }
    }

    const title = choice.isDejavu
      ? `✨ 데자뷰 돌파! (🎲 ${roll})`
      : critType === 'nat20'
      ? `🌟 NAT 20 대성공! (목표 ${dc}+)`
      : `✅ 성공! (🎲 ${roll} / 목표 ${dc}+)`;
    finalizeEncounterOutcome(choice, title, baseText, outcomeNotes, false);
  } else if (run.arachne.includes('insight_2B') && !run.eventRerolled) {
    run.eventPendingFail = { choice, hero, chance, dc, pct, roll, critType };
  } else {
    const baseText = executeEncounterFailure(choice, hero, critType, helpers, outcomeNotes);
    const title = critType === 'nat1'
      ? `💀 NAT 1 대실패... (목표 ${dc}+)`
      : `❌ 실패... (🎲 ${roll} / 목표 ${dc}+)`;
    finalizeEncounterOutcome(choice, title, baseText, outcomeNotes, true);
  }
}

function resolveEncounterChoice(choice, hero, isReroll = false) {
  if (choice.requiresFides && (!hero || !hero.fidesAwakened)) {
    return false;
  }

  if (choice.safe) {
    const outcomeNotes = [];
    const helpers = getEncounterHelpers(outcomeNotes);
    const ret = choice.onSuccess(run, hero, helpers);
    if (typeof ret === 'string' && ret.trim()) outcomeNotes.push(ret.trim());
    const title = choice.isDejavu ? '✨ 데자뷰 돌파!' : '선택 완료';
    finalizeEncounterOutcome(choice, title, choice.successText, outcomeNotes, false);
    return false;
  }

  const chance = calcEncounterChance(hero, choice, run.arachne);
  const { dc, pct } = getEncounterD20Target(chance);
  const roll = Math.floor(Math.random() * 20) + 1;
  const ok = roll === 20 ? true : dc <= 1 ? true : roll >= dc;
  const critType = roll === 20 ? 'nat20' : roll === 1 && !ok ? 'nat1' : null;

  playD20RollCinematic(
    { hero, choice, dc, pct, roll, ok, critType, isReroll },
    () => {
      applyEncounterRollResult(choice, hero, { chance, dc, pct, roll, ok, critType });
      render();
    }
  );
  return true;
}

function triggerSceneArrivalDialogue(prevScene) {
  if (!run || run.scene === prevScene) return;
  if (run.scene === 'npc_meet' && run.meetingNpc) {
    openDialogue('npc_meet', run.meetingNpc.heroId);
  } else if (run.scene === 'echo_meet' && run.activeEchoNpc) {
    openDialogue('echo_meet', run.activeEchoNpc.heroId);
  } else if (run.scene === 'combat' && run.combat) {
    if (['gate_north', 'gate_south', 'palace'].includes(run.combat.tier)) {
      openDialogue('boss_intro', run.combat.tier);
    }
  }
}

function applyRegressionAndReset(pickedHeroId) {
  if (!timeline || !run) return;
  if (!timeline.inheritedHeroes || typeof timeline.inheritedHeroes !== 'object') {
    timeline.inheritedHeroes = {};
  }

  const picked = run.heroes.find((h) => h.id === pickedHeroId);
  if (picked) {
    const prev = timeline.inheritedHeroes[picked.id] || {};
    timeline.inheritedHeroes[picked.id] = {
      fides: Boolean(prev.fides || picked.fidesAwakened),
      fidesProgress: Math.max(prev.fidesProgress || 0, picked.fidesProgress || 0),
      adviceUnlocked: Boolean(prev.adviceUnlocked || picked.deck.some((c) => c.isAdvice && c.adviceUnlocked)),
    };
  }

  if (run && run.stats) timeline.stats = run.stats;
  timeline.regressionsLeft -= 1;
  timeline.regressCount += 1;
  saveTimeline(timeline);
  run = createRunState(account, timeline);
  saveRun(run);
}

function animateMapMoveAndEnter(targetR, targetC, prevScene) {
  const app = document.getElementById('app');
  isMapMoving = true;

  const token = app.querySelector('.player-token');
  if (token) {
    token.style.left = `${((targetC / 13) * 100).toFixed(4)}%`;
    token.style.top = `${((targetR / 13) * 100).toFixed(4)}%`;
    token.classList.add('moving');
  }

  const vRange = getVisionRange(run);
  const newlyRevealed = [];
  for (let nr = 0; nr < run.grid.length; nr++) {
    for (let nc = 0; nc < run.grid[nr].length; nc++) {
      const node = run.grid[nr][nc];
      if (node.sealed) continue;
      const wasRev = isNodeRevealed(run, nr, nc);
      const willRev = Math.abs(nr - targetR) + Math.abs(nc - targetC) <= vRange;
      if (!wasRev && willRev) newlyRevealed.push(node);
    }
  }

  newlyRevealed.forEach((node) => {
    const tileEl = app.querySelector(`.map-tile[data-r="${node.r}"][data-c="${node.c}"]`);
    if (tileEl) {
      const meta = NODE_META[node.type] || { icon: '❓', label: '구역' };
      const clearedMeta = NODE_META.cleared || { icon: '✓', label: '통과' };
      tileEl.classList.remove('fog');
      tileEl.classList.add('revealed', 'just-revealed');
      const iconEl = tileEl.querySelector('.tile-icon');
      const labelEl = tileEl.querySelector('.tile-label');
      if (iconEl) iconEl.innerHTML = node.cleared ? clearedMeta.icon : meta.icon;
      if (labelEl) labelEl.textContent = node.cleared ? (node.clearedBy ? '정리됨' : clearedMeta.label) : meta.label;
    }

    const puffEl = app.querySelector(`.fog-puff[data-r="${node.r}"][data-c="${node.c}"]`);
    if (puffEl) {
      const dx = node.c - targetC;
      const dy = node.r - targetR;
      const len = Math.hypot(dx, dy) || 1;
      const px = Math.round((dx / len) * 28);
      const py = Math.round((dy / len) * 28);
      puffEl.style.transform = `translate(${px}px, ${py}px) scale(1.65)`;
      puffEl.style.opacity = '0';
    }
  });

  const destTile = app.querySelector(`.map-tile[data-r="${targetR}"][data-c="${targetC}"]`);
  if (destTile) destTile.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });

  setTimeout(() => {
    isMapMoving = false;
    if (!run || uiScreen !== 'run' || run.scene !== 'map') return;
    moveToNode(run, targetR, targetC, startCombat);

    if (run.pendingErosionWave) {
      const wave = run.pendingErosionWave;
      run.pendingErosionWave = null;
      playErosionWaveCinematic(
        wave,
        () => {
          if (run.scene !== prevScene) triggerSceneArrivalDialogue(prevScene);
          render();
        },
        () => {
          flushPendingDdayBanner(110);
        }
      );
      return;
    }

    if (isPartyWiped()) {
      render();
      triggerDefeatFlow({ source: 'erosion' });
      return;
    }

    if (run.scene === 'combat' && run.combat && run.combat.tier === 'palace') {
      playSolomonIntroCinematic(
        () => {},
        () => {
          openDialogue('boss_intro', 'palace');
          renderOverlays();
        }
      );
      return;
    }

    if (run.scene !== prevScene) {
      transitionWithBlackFade(
        () => {
          triggerSceneArrivalDialogue(prevScene);
        },
        { fadeOutMs: 240, fadeInMs: 280, delayBanner: true }
      );
    } else {
      render();
    }
  }, 460);
}

const appRootEl = document.getElementById('app');

appRootEl.addEventListener('click', (e) => {
  if (isMapMoving || isSceneBusy) return;
  unlockAudio();
  const el = e.target.closest('[data-action]');
  if (!el || !el.dataset.action) return;
  const { action, id, r, c } = el.dataset;

  if (action !== 'reset-all-saves' && action !== 'modal-stay') confirmReset = false;
  hubNotice = '';

  // 대화 컷신 오버레이 처리 (#overlay-root만 갱신)
  if (action === 'dialogue-skip') {
    activeDialogue = null;
    playSfx('click');
    renderOverlays();
    flushPendingDdayBanner(120);
    return;
  }
  if (action === 'dialogue-next') {
    if (activeDialogue) {
      activeDialogue.index += 1;
      if (activeDialogue.index >= activeDialogue.lines.length) activeDialogue = null;
    }
    playSfx('dialogue');
    renderOverlays();
    if (!activeDialogue) flushPendingDdayBanner(120);
    return;
  }

  // 모달 전용 액션 (#overlay-root만 갱신)
  if (action === 'modal-stay') return;
  if (action === 'close-modal') {
    activeModal = null;
    playSfx('click');
    renderOverlays();
    flushPendingDdayBanner(100);
    return;
  }
  if (action === 'open-hub-settings') {
    confirmReset = false;
    hubSettingsOpen = true;
    playSfx('click');
    renderOverlays();
    return;
  }
  if (action === 'close-hub-settings') {
    confirmReset = false;
    hubSettingsOpen = false;
    playSfx('click');
    renderOverlays();
    return;
  }
  if (action === 'open-pile') {
    if (run && run.combat) activeModal = { type: 'pile', pile: id };
    playSfx('click');
    renderOverlays();
    return;
  }
  if (action === 'inspect-hero') {
    if (run && run.heroes.find((h) => h.id === id)) activeModal = { type: 'hero', heroId: id };
    playSfx('click');
    renderOverlays();
    return;
  }
  if (action === 'inspect-enemy') {
    if (run && run.combat && run.combat.enemies.find((x) => x.uid === id)) {
      activeModal = { type: 'enemy', enemyUid: id };
    }
    playSfx('click');
    renderOverlays();
    return;
  }
  if (action === 'open-relics') {
    if (run) activeModal = { type: 'relics' };
    playSfx('click');
    renderOverlays();
    return;
  }
  if (action === 'select-regress-hero') {
    if (run && run.scene === 'regress_select') {
      const heroes = run.heroes || [];
      const idx = heroes.findIndex((h) => h.id === id);
      if (idx !== -1) {
        run.regressSelectedHeroId = id;
        const pct = `${(((idx + 0.5) / heroes.length) * 100).toFixed(4)}%`;
        const { sceneRoot } = ensureAppRoots();
        const beam = sceneRoot.querySelector('.regress-spotlight');
        const floor = sceneRoot.querySelector('.regress-spotlight-floor');
        if (beam) beam.style.left = pct;
        if (floor) floor.style.left = pct;
        sceneRoot.querySelectorAll('.fallen-slot').forEach((slot) => {
          slot.classList.toggle('lit', slot.dataset.id === id);
        });
        sceneRoot.querySelectorAll('.regress-hero-tab').forEach((btn) => {
          btn.classList.toggle('active', btn.dataset.id === id);
        });
        const detailWrap = sceneRoot.querySelector('.regress-detail-wrap');
        if (detailWrap) detailWrap.innerHTML = renderRegressDetail(run, heroes[idx]);
      }
    }
    playSfx('click');
    return;
  }
  activeModal = null;

  // 허브 등불 터치 시 타이핑 대사 출력 (전체 재렌더 없이 부분 갱신)
  if (action === 'tap-hub-lantern') {
    if (uiScreen === 'hub' && !hubDiffOpen) {
      const res = triggerHubLanternSpeech(account);
      if (res === 'start') playSfx('flame');
      else if (res === 'finish') playSfx('click');
    }
    return;
  }
 if (action === 'select-diff' || action === 'toggle-hub-lantern-theme') playSfx('flame');
  else if (['rest-heal', 'rest-purify', 'rest-bond'].includes(action)) playSfx('heal');
  else if (['play-card', 'play-gloria', 'use-fides'].includes(action)) playSfx('card');
  else if (!['toggle-web', 'focus-web-node'].includes(action)) playSfx('click');

  const prevScene = run ? run.scene : null;

  // 허브 등불 클로즈업 & 난이도 전환 (DOM 부분 갱신으로 애니메이션 유지)
  if (action === 'open-hub-diff') {
    stopHubLanternSpeech();
    confirmReset = false;
    hubDiffOpen = true;
    const staleNotice = document.querySelector('.hub-sanctuary .draft-done-box');
    if (staleNotice) staleNotice.remove();
    if (!syncHubSceneUi({ account, timeline, selectedDiffId, hubDiffOpen })) render();
    return;
  }
  if (action === 'close-hub-diff') {
    hubDiffOpen = false;
    if (!syncHubSceneUi({ account, timeline, selectedDiffId, hubDiffOpen })) render();
    return;
  }
  if (action === 'select-diff') {
    selectedDiffId = id;
    if (!syncHubSceneUi({ account, timeline, selectedDiffId, hubDiffOpen })) render();
    return;
  }

  // 허브 & 메타
  if (action === 'toggle-mute') {
    account.soundMuted = setSoundMuted(!isSoundMuted());
    saveAccount(account);
    if (hubSettingsOpen && uiScreen === 'hub') {
      renderOverlays();
      return;
    }
  
  
    } else if (action === 'toggle-hub-lantern-theme') {
    account.hubLanternWarm = !Boolean(account.hubLanternWarm);
    saveAccount(account);
    syncBgmForScene();
    if (hubSettingsOpen && uiScreen === 'hub') {
      syncHubSceneUi({ account, timeline, selectedDiffId, hubDiffOpen });
      renderOverlays();
      return;}
    }else if (action === 'toggle-dev-mode') {
    account.devMode = !Boolean(account.devMode);
    saveAccount(account);
    if (hubSettingsOpen && uiScreen === 'hub') {
      syncHubSceneUi({ account, timeline, selectedDiffId, hubDiffOpen });
      const gearBtn = document.querySelector('.hub-gear-btn');
      if (gearBtn) gearBtn.classList.toggle('has-dev', Boolean(account.devMode));
      renderOverlays();
      return;
    }
    hubNotice = account.devMode
      ? '🛠️ 테스트 모드 ON — 맵·전투 상단에 테스트 버튼이 표시됩니다.'
      : '🎮 테스트 모드 OFF — 모든 테스트 버튼이 숨겨집니다.';
  } else if (action === 'dev-unlock-difficulties') {
    account.clears.jippil = Math.max(1, account.clears.jippil || 0);
    account.clears.toego = Math.max(1, account.clears.toego || 0);
    getAllSkillCatalog().forEach((c) => recordSkillSeen(account, c));
    if (!getCodexProgress(account).isHalfOrMore) {
      getAllEnemyCatalog().forEach((en) => {
        if (!getCodexProgress(account).isHalfOrMore) recordEnemySeen(account, en);
      });
    }
    saveAccount(account);
    hubNotice = '🧪 [테스트] 집필·퇴고 클리어 및 도감 50%+ 달성 완료! 퇴고·절필을 바로 출정할 수 있습니다.';
  } else if (action === 'reset-all-saves') {
    if (!confirmReset) {
      confirmReset = true;
      if (hubSettingsOpen && uiScreen === 'hub') {
        renderOverlays();
        return;
      }
    } else {
      resetAllSaves();
      account = loadAccount();
      timeline = null;
      run = null;
      selectedDiffId = 'jippil';
      hubDiffOpen = false;
      hubSettingsOpen = false;
      confirmReset = false;
      initSound(account.soundMuted, account.bgmVolume, account.sfxVolume);
      uiScreen = 'hub';
      hubNotice = '✅ 영구 도감, 아라크네 포인트, 진행 중인 타임라인이 전부 초기화되었습니다.';
    }
  } else if (action === 'open-roster') {
    hubDiffOpen = false;
    uiScreen = 'roster';
  } else if (action === 'open-arachne') {
    hubDiffOpen = false;
    uiScreen = 'arachne';
    shouldCenterWeb = true;
    webNotice = '포인트만 충분하면 8방향 모든 노드를 제한 없이 활성화할 수 있습니다.';
  } else if (action === 'focus-web-node') {
    if (selectedWebNodeId === id) {
      const res = toggleArachneNode(account, id);
      webNotice = res.msg;
      playSfx(res.ok && account.selectedNodes.includes(id) ? 'awaken' : 'click');
    } else {
      selectedWebNodeId = id;
      playSfx('click');
    }
  } else if (action === 'dev-add-arachne') {
    if (id === 'max') account.arachnePoints = MAX_ARACHNE_POINTS;
    else account.arachnePoints = Math.min(MAX_ARACHNE_POINTS, (account.arachnePoints || 0) + Number(id || 10));
    saveAccount(account);
    webNotice = `🧪 [테스트] 아라크네 포인트가 ${account.arachnePoints}/${MAX_ARACHNE_POINTS}pt로 설정되었습니다.`;
  } else if (action === 'open-gloria') {
    hubDiffOpen = false;
    uiScreen = 'gloria';
  } else if (action === 'open-codex') {
    hubDiffOpen = false;
    uiScreen = 'codex';
  } else if (action === 'codex-tab') {
    codexTab = id;
  } else if (action === 'replay-memoir') {
    if (run && run.memoir) playMemoirCinematic(run.memoir);
    return;
  } else if (action === 'go-hub') {
    hubDiffOpen = false;
    uiScreen = 'hub';
  } else if (action === 'toggle-web') {
    const res = toggleArachneNode(account, id);
    webNotice = res.msg;
    playSfx(res.ok && account.selectedNodes.includes(id) ? 'awaken' : 'click');
  } else if (action === 'toggle-gloria') {
    gloriaNotice = toggleGloriaEquip(account, id).msg;
  } else if (action === 'reset-web') {
    account.selectedNodes = [];
    saveAccount(account);
    webNotice = '아라크네의 거미줄이 초기화되었습니다.';
  } else if (action === 'start-new-timeline') {
    const lock = getDifficultyLockStatus(account, selectedDiffId);
    if (!lock.unlocked) {
      hubNotice = `🔒 아직 출정할 수 없습니다 — ${lock.reason}`;
    } else {
      const isJeolpil = selectedDiffId === 'jeolpil';
      transitionWithFakeLoading(
        () => {
          hubDiffOpen = false;
          timeline = createNewTimeline(selectedDiffId);
          run = createRunState(account, timeline);
          saveRun(run);
          uiScreen = 'run';
        },
        {
          kicker: isJeolpil ? '✦ FINAL MANUSCRIPT ✦' : '✦ NEW EXPEDITION ✦',
          title: isJeolpil ? '마음을 다잡는 중...' : '새 타임라인을 여는 중...',
          isJeolpil,
        }
      );
      return;
    }
  } else if (action === 'continue-timeline') {
    const isJeolpil = Boolean(timeline && timeline.difficultyId === 'jeolpil');
    transitionWithFakeLoading(
      () => {
        hubDiffOpen = false;
        if (!run) run = loadRun() || createRunState(account, timeline);
        run.equippedGloria = [...account.equippedGloria];
        run.arachne = [...account.selectedNodes];
        run.visionRange = getVisionRange(run);
        uiScreen = 'run';
        if (run.scene === 'map' && run.pendingAction) {
          resumePendingAction(run, startCombat);
        }
      },
      {
        kicker: '✦ TIMELINE RESUME ✦',
        title: '수도 탐험 기록을 불러오는 중...',
        isJeolpil,
        delayBanner: true,
        onComplete: () => {
          if (isPartyWiped()) triggerDefeatFlow();
        },
      }
    );
    return;
  }

  // 시작 거점 & 절필 시작 각인 & 동료 조우 & 잔향 & 기믹
  else if (action === 'pick-start-zone') {
    transitionWithBlackFade(
      () => {
        chooseStartZone(run, id);
        run.announcedFides = run.heroes.filter((h) => h.fidesAwakened).map((h) => h.id);
        if (run.scene === 'map') openDialogue('start_zone', id);
      },
      { fadeOutMs: 300, fadeInMs: 420 }
    );
    return;
  } else if (action === 'select-jeolpil-hero') {
    if (run.heroes.find((h) => h.id === id && h.alive)) run.jeolpilHeroId = id;
  } else if (action === 'jeolpil-filter') {
    run.jeolpilFilter = id;
  } else if (action === 'jeolpil-add-card') {
    const cardTpl = getDiscoveredCombatSkills(account).find((c) => c.id === id);
    const res = addJeolpilTraumaCard(run, run.jeolpilHeroId, cardTpl);
    if (res) {
      run.jeolpilNotice = `✅ ${res.hero.name} 덱에 [${cardTpl.name}](딥 트라우마) + 스티그마 1장 부여 완료! (현재 ${res.hero.deck.length}장)`;
    }
  } else if (action === 'finish-jeolpil-prep') {
    transitionWithBlackFade(
      () => {
        run.scene = 'map';
        addMapLog(run, '⛺ [절필 출정] 시작 각인 완료! D-DAY 전에 동료들을 합류시키세요.');
        openDialogue('start_zone', run.startZoneId);
      },
      { fadeOutMs: 300, fadeInMs: 420 }
    );
    return;
  } else if (action === 'recruit-npc') {
    recruitMeetingNpc(run);
    run.announcedFides = [...new Set([...(run.announcedFides || []), ...run.heroes.filter((h) => h.fidesAwakened).map((h) => h.id)])];
  } else if (action === 'swap-npc') {
    recruitMeetingNpc(run, id);
    run.announcedFides = [...new Set([...(run.announcedFides || []), ...run.heroes.filter((h) => h.fidesAwakened).map((h) => h.id)])];
  } else if (action === 'decline-npc') {
    declineMeetingNpc(run, id === 'supply');
  } else if (action === 'echo-fight') {
    transitionWithBlackFade(
      () => engageEchoCombat(run, startCombat),
      { fadeOutMs: 220, fadeInMs: 260, delayBanner: true }
    );
    return;
  } else if (action === 'echo-evade') {
    evadeEchoEncounter(run);
    if (isPartyWiped()) triggerDefeatFlow({ source: 'echo' });
  } else if (action === 'gimmick-activate') {
    activateGimmick(run, run.activeGimmick, true);
    (run.relics || []).forEach((rid) => recordRelicSeen(account, rid));
    if (isPartyWiped()) triggerDefeatFlow({ source: 'gimmick' });
  } else if (action === 'gimmick-skip') {
    activateGimmick(run, run.activeGimmick, false);
  }

  // 맵
  else if (action === 'move-node') {
    const tr = Number(r);
    const tc = Number(c);
    if (run.insightRerollMode || !canMoveTo(run, tr, tc)) {
      moveToNode(run, tr, tc, startCombat);
      if (isPartyWiped()) triggerDefeatFlow({ source: 'erosion' });
      triggerSceneArrivalDialogue(prevScene);
    } else {
      animateMapMoveAndEnter(tr, tc, prevScene);
      return;
    }
  } else if (action === 'gauntlet-next') {
    const nextStep = run.gauntletNodes && run.gauntletNodes[run.gauntletIndex];
    if (nextStep && nextStep.type === 'palace') {
      playSolomonIntroCinematic(
        () => {
          proceedGauntlet(run, startCombat);
        },
        () => {
          openDialogue('boss_intro', 'palace');
          renderOverlays();
        }
      );
      return;
    }
    transitionWithBlackFade(
      () => {
        proceedGauntlet(run, startCombat);
        triggerSceneArrivalDialogue(prevScene);
      },
      { fadeOutMs: 220, fadeInMs: 260, delayBanner: true }
    );
    return;
  } else if (action === 'toggle-node-reroll') {
    run.insightRerollMode = !run.insightRerollMode;
  } else if (action === 'use-memory-t3') {
    triggerMemoryT3(run);
  } else if (action === 'test-solomon') {
    playSolomonIntroCinematic(
      () => {
        startCombat(run, 'palace', 0);
      },
      () => {
        openDialogue('boss_intro', 'palace');
        renderOverlays();
      }
    );
    return;
  } else if (action === 'test-despair') {
    openEncounterScene(run, 'despair');
  } else if (action === 'test-annihilation') {
    openEncounterScene(run, 'annihilation');
  } else if (action === 'test-regress') {
    triggerDefeatFlow({ source: 'test' });
  } else if (action === 'test-relic') {
    grantRandomRelic(run);
  } else if (action === 'test-echo') {
    triggerTestEcho(run);
    triggerSceneArrivalDialogue(prevScene);
  }

  // 인카운터
  else if (action === 'select-event-hero') {
    if (run.heroes.find((h) => h.id === id && h.alive)) run.eventSelectedHeroId = id;
  } else if (action === 'pick-choice') {
    const all = run.activeEvent.dejavuChoice ? [run.activeEvent.dejavuChoice, ...run.activeEvent.choices] : run.activeEvent.choices;
    const ch = all.find((x) => x.id === id);
    const hero = run.heroes.find((h) => h.id === run.eventSelectedHeroId && h.alive);
    if (ch && hero && resolveEncounterChoice(ch, hero, false)) return;
  } else if (action === 'event-reroll' && run.eventPendingFail) {
    const { choice, hero } = run.eventPendingFail;
    run.eventPendingFail = null;
    run.eventRerolled = true;
    if (resolveEncounterChoice(choice, hero, true)) return;
  } else if (action === 'event-accept-fail' && run.eventPendingFail) {
    const { choice, hero, chance, dc, roll, critType } = run.eventPendingFail;
    run.eventPendingFail = null;
    const outcomeNotes = [];
    const helpers = getEncounterHelpers(outcomeNotes);
    const baseText = executeEncounterFailure(choice, hero, critType, helpers, outcomeNotes);
    const failTag = roll != null ? `🎲 ${roll} / 목표 ${dc}+` : `${chance}%`;
    const title = critType === 'nat1' ? `💀 NAT 1 대실패... (목표 ${dc}+)` : `❌ 실패... (${failTag})`;
    finalizeEncounterOutcome(choice, title, baseText, outcomeNotes, true);
  } else if (action === 'start-event-combat' && run.pendingEventCombat) {
    const pec = run.pendingEventCombat;
    run.pendingEventCombat = null;
    run.activeEvent = null;
    run.eventResult = null;
    run.pendingAction = {
      type: 'combat',
      tier: pec.tier,
      ring: pec.ring,
      formationId: pec.formationId,
      bonusRelicId: pec.bonusRelicId,
      startPenalty: pec.startPenalty,
    };
    transitionWithBlackFade(
      () => {
        startCombat(run, pec.tier, pec.ring, {
          formationId: pec.formationId,
          bonusRelicId: pec.bonusRelicId,
          startPenalty: pec.startPenalty,
        });
      },
      { fadeOutMs: 220, fadeInMs: 260, delayBanner: true }
    );
    return;
  } else if (action === 'start-event-remove' && run.pendingEventRemove) {
    const heroId = run.pendingEventRemove.heroId;
    run.pendingEventRemove = null;
    run.activeEvent = null;
    run.eventResult = null;
    openFreeRemoveReward(run, heroId);
  }

  // 휴식 & 강화 휴식 & 전투 보상
  else if (action === 'select-rest-hero') {
    if (run.heroes.find((h) => h.id === id && h.alive)) run.restSelectedHeroId = id;
  } else if (action === 'rest-heal') {
    performRestHeal(run);
  } else if (action === 'rest-purify') {
    performRestPurify(run);
  } else if (action === 'rest-bond') {
    performRestBond(run, run.restSelectedHeroId);
  } else if (action === 'rest-open-remove') {
    if (!(run.restEnhanced && run.restUsed && run.restUsed.remove)) run.restMode = 'remove';
  } else if (action === 'rest-open-add') {
    if (!(run.restEnhanced && run.restUsed && run.restUsed.add_card)) {
      run.restMode = 'add_card';
      run.jeolpilFilter = 'all';
    }
  } else if (action === 'rest-add-card') {
    const cardTpl = getDiscoveredCombatSkills(account).find((c) => c.id === id);
    performRestAddTraumaCard(run, run.restSelectedHeroId, cardTpl);
  } else if (action === 'rest-back') {
    run.restMode = 'menu';
  } else if (action === 'rest-remove-card') {
    if (run.restEnhanced && run.restUsed && run.restUsed.remove) return;
    const res = removeCardFromHero(run, run.restSelectedHeroId, id);
    if (res && !res.blocked) {
      run.restMessage = `✂️ ${res.hero.name}의 [${res.card.name}] 영구 제거 완료!`;
      if (run.restEnhanced) {
        markEnhancedRestUsed(run, 'remove');
      } else {
        run.restMode = 'done';
        completeCurrentTile(run);
      }
    }
  } else if (action === 'finish-enhanced-rest') {
    transitionWithBlackFade(
      () => {
        finishEnhancedRest(run);
      },
      {
        fadeOutMs: 220,
        fadeInMs: 280,
        onComplete: () => {
          flushPendingDdayBanner(70);
        },
      }
    );
    return;
  } else if (action === 'reward-tab') {
    run.rewardTab = id;
  } else if (action === 'claim-draft') {
    claimDraftCard(run, id);
  } else if (action === 'claim-relic') {
    claimRewardRelic(run, id);
  } else if (action === 'select-reward-hero') {
    if (run.heroes.find((h) => h.id === id && h.alive)) run.rewardSelectedHeroId = id;
  } else if (action === 'reward-remove') {
    const res = removeCardFromHero(run, run.rewardSelectedHeroId, id);
    if (res && !res.blocked) {
      run.rewardRemovalsLeft -= 1;
      addMapLog(run, `✂️ 보상 덱 압축: ${res.hero.name}의 [${res.card.name}] 제거!`);
      const relicDone = !run.rewardRelicChoices || run.rewardRelicChoices.length === 0 || Boolean(run.rewardRelicPicked);
      if (run.rewardRemovalsLeft <= 0 && run.rewardDraftPicked && relicDone) {
        if (run.pendingEnhancedRest) {
          openEnhancedRestScene(run);
        } else {
          if (run.mapMode === 'gauntlet') run.gauntletIndex += 1;
          run.scene = 'map';
        }
      }
    }
  } else if (action === 'back-to-map') {
    if (isPartyWiped()) {
      triggerDefeatFlow();
    } else if (run.scene === 'reward' && run.pendingEnhancedRest) {
      transitionWithBlackFade(
        () => {
          openEnhancedRestScene(run);
        },
        { fadeOutMs: 180, fadeInMs: 240 }
      );
      return;
    } else if (run.scene === 'rest' && run.restEnhanced) {
      transitionWithBlackFade(
        () => {
          finishEnhancedRest(run);
        },
        {
          fadeOutMs: 220,
          fadeInMs: 280,
          onComplete: () => {
            flushPendingDdayBanner(70);
          },
        }
      );
      return;
    } else if (run.pendingErosionWave) {
      const wave = run.pendingErosionWave;
      run.pendingErosionWave = null;
      playErosionWaveCinematic(
        wave,
        () => {
          if (run.mapMode === 'gauntlet') run.gauntletIndex += 1;
          run.scene = 'map';
          render();
        },
        () => {
          flushPendingDdayBanner(110);
        }
      );
      return;
    } else {
      transitionWithBlackFade(
        () => {
          if (run.mapMode === 'gauntlet') run.gauntletIndex += 1;
          run.scene = 'map';
        },
        {
          fadeOutMs: 180,
          fadeInMs: 220,
          onComplete: () => {
            flushPendingDdayBanner(70);
          },
        }
      );
      return;
    }
  }

  // 전투
  else if (action === 'select-enemy') {
    if (run.combat.enemies.find((x) => x.uid === id && x.hp > 0 && !x.immune)) run.combat.selectedEnemyUid = id;
  } else if (action === 'select-hero') {
    if (run.combat.heroes.find((x) => x.id === id && x.alive)) run.combat.selectedHeroId = id;
  } else if (action === 'play-card') {
    playCard(run.combat, id);
  } else if (action === 'play-gloria') {
    playGloriaCard(run.combat, id);
  } else if (action === 'use-fides') {
    useFides(run.combat, id);
  } else if (action === 'end-turn') {
    endTurn(run.combat);
  } else if (action === 'debug-nuke') {
    debugNukeEnemies(run.combat, 100);

  } else if (action === 'combat-victory') {
    playSfx('victory');
    const tier = run.combat.tier;
    const bonusRelicId = run.combat.bonusRelicId || null;
    run.combat = null;
    const st = ensureRunStats(run);
    st.combatsWon += 1;
    (run.heroes || []).forEach((h) => {
      if (h.alive) st.companionCombats[h.id] = (st.companionCombats[h.id] || 0) + 1;
    });
    completeCurrentTile(run);
    
    completeCurrentTile(run);
    if (tier === 'palace') {
      account.clears[run.difficulty.id] = (account.clears[run.difficulty.id] || 0) + 1;
      grantMetaProgress(account, 2);
      run.memoir = buildMemoirSnapshot(run, timeline, true);
      saveTimeline(null);
      saveRun(null);
      timeline = null;
      run.scene = 'victory_run';
      render();
      playMemoirCinematic(run.memoir);
      return;
    } else if (tier === 'echo') {
      const meta = grantMetaProgress(account, 1);
      addMapLog(run, `🕸️ 잔향 해방 공적! 아라크네 포인트 ${meta.totalPoints}/${MAX_ARACHNE_POINTS}pt`);
      resolveEchoVictory(run);
      (run.relics || []).forEach((rid) => recordRelicSeen(account, rid));
    } else {
      if (bonusRelicId) {
        grantEventRelic(run, bonusRelicId, 'event');
        (run.relics || []).forEach((rid) => recordRelicSeen(account, rid));
        saveAccount(account);
      }
      if (tier === 'gate_north' || tier === 'gate_south') {
        const meta = grantMetaProgress(account, 1);
        addMapLog(run, `🕸️ 중간보스 격파 공적! 아라크네 포인트 ${meta.totalPoints}/${MAX_ARACHNE_POINTS}pt`);
        if (run.mapMode === 'grid') {
          run.pendingEnhancedRest = true;
        }
      }
      setupCombatRewards(run, tier);
    }
  } else if (action === 'handle-defeat') {
    triggerDefeatFlow({ source: 'combat' });
    return;
  }

  // 회귀 누적 계승 확정
  else if (action === 'confirm-regress') {
    if (timeline && run) {
      const picked = run.heroes.find((h) => h.id === id);
      playRegressionSequence({
        heroName: picked ? picked.name : '',
        nextCycle: (timeline.regressCount || 0) + 2,
        onApply: () => applyRegressionAndReset(id),
      });
    }
    return;
  }

  render();
});

appRootEl.addEventListener('input', (e) => {
  const slider = e.target.closest('input[data-volume-type]');
  if (!slider) return;
  unlockAudio();

  const type = slider.dataset.volumeType;
  const pct = Math.max(0, Math.min(100, Number(slider.value) || 0));
  const vol = pct / 100;

  if (type === 'bgm') {
    account.bgmVolume = setBgmVolume(vol);
  } else if (type === 'sfx') {
    account.sfxVolume = setSfxVolume(vol);
  }

  slider.style.setProperty('--val', `${pct}%`);
  const label = appRootEl.querySelector(`[data-volume-label="${type}"]`);
  if (label) label.textContent = `${pct}%`;
});

appRootEl.addEventListener('change', (e) => {
  const slider = e.target.closest('input[data-volume-type]');
  if (!slider) return;
  saveAccount(account);
  if (slider.dataset.volumeType === 'sfx' && !isSoundMuted() && getSfxVolume() > 0) {
    playSfx('click');
  }
});

render();
