// 아이콘 레지스트리 (img를 비워두면 이모지 표시, 경로를 채우면 이미지 우선 표시)
// 예: combat: { img: './assets/icons/sword.png', emoji: '⚔️' }
export const ICON_MAP = {
  start:        { img: '', emoji: '⛺' },
  combat:       { img: '', emoji: '⚔️' },
  elite:        { img: '', emoji: '💀' },
  event:        { img: '', emoji: '❓' },
  rest:         { img: '', emoji: '🔥' },
  wall:         { img: '', emoji: '🧱' },
  gate:         { img: '', emoji: '🚪' },
  gimmick_west: { img: '', emoji: '🔮' },
  gimmick_east: { img: '', emoji: '🗼' },
  palace:       { img: '', emoji: '👑' },
  mana:         { img: '', emoji: '💎' },
  hope:         { img: '', emoji: '🔥' },
  shield:       { img: '', emoji: '🛡️' },
  relic:        { img: '', emoji: '🏺' },
  sound_on:     { img: '', emoji: '🔊' },
  sound_off:    { img: '', emoji: '🔇' },
  // 맵 예외 상태 타일 & 시작 거점 아이콘
  sealed:       { img: '', emoji: '⬛' },
  gate_open:    { img: '', emoji: '🔓' },
  gimmick_done: { img: '', emoji: '✅' },
  cleared:      { img: '', emoji: '✓' },
  start_nw:     { img: '', emoji: '🏹' },
  start_ne:     { img: '', emoji: '🛡️' },
  start_sw:     { img: '', emoji: '⚙️' },
  start_se:     { img: '', emoji: '⚗️' },
};

export function icon(key, size = 16) {
  const entry = ICON_MAP[key];
  if (!entry) return '';
  if (!entry.img) return entry.emoji;
  return `<span class="icon-wrap"><img class="ui-icon" src="${entry.img}" width="${size}" height="${size}" alt="${key}" onerror="this.style.display='none';this.nextElementSibling.style.display='inline';"><span class="icon-fb" style="display:none">${entry.emoji}</span></span>`;
}
