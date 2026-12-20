// 상황별 대화·컷신 스크립트 (나중에 text만 스토리 대사로 교체·추가하세요)
export const DIALOGUES = {
  start_zone: {
    nw: [{ speaker: '라일라', icon: '🏹', text: '출발한다. 카인, 시야 확보부터 서두르지.' }],
    ne: [{ speaker: '조엘', icon: '🛡️', text: '기사단의 이름으로.' }],
    sw: [{ speaker: '엘라', icon: '⚙️', text: '태엽 점검 완료..인데 이거 꼭 가야 하나..?' }],
    se: [{ speaker: '다니엘', icon: '⚗️', text: '시약 준비는 끝났습니다. 부디 흥미로운 일들만 있으면 좋겠군요' }],
  },
  npc_meet: {
    laila: [{ speaker: '라일라', icon: '🏹', text: '늦었군. 지원 사격이 필요하다면 지금 합류하지.' }],
    joel: [{ speaker: '조엘', icon: '🛡️', text: '다행입니다. 선봉은 제가 맡겠습니다.' }],
    ella: [{ speaker: '엘라', icon: '⚙️', text: '마침 잘 만났어! 으으... 다시는 혼자 안나갈거야..' }],
    daniel: [{ speaker: '다니엘', icon: '⚗️', text: '재밌는 것을 생각보다 많이 발견했답니다.' }],
    kain: [{ speaker: '카인', icon: '🗡️', text: '살아 있었군. 빈틈은 내가 찌를 테니 길만 열어.' }],
    ria: [{ speaker: '리아', icon: '📜', text: '전방 정찰은 끝났어. 합류하면 바로 움직이자.' }],
    seraphina: [{ speaker: '세라피나', icon: '🕊️', text: '다친 곳은 없으신가요? 제가 곁에서 지키겠습니다.' }],
    garen: [{ speaker: '가렌', icon: '🔨', text: '쓸데없는 말은 생략하지. 부숴야 할 적부터 보여주게.' }],
  },
  echo_meet: {
    default: [
      { speaker: '글로리아', icon: '🕯️', text: '…이미 침식에 삼켜졌어. 되돌릴 수 없다면 여기서 안식을 주는 수밖에.' },
    ],
  },
  boss_intro: {
    gate_north: [
      { speaker: '침식의 성기사단장', icon: '🚪', text: '너희의 신념을 증명해보도록.' },
    ],
    gate_south: [
      { speaker: '72악마의 서기관', icon: '🚪', text: '남문의 기록은 이미 끝났다. 너희의 이름도 낙인으로 새겨주지.' },
    ],
    palace: [
      { speaker: '심판자 솔로몬', icon: '👑', text: '또다시 시간을 거슬러 왔는가. 이번 회차의 결말도 이미 정해져 있다.' },
      { speaker: '글로리아', icon: '🕯️', text: '...다들 잘 해낼 수 있을거야.' },
    ],
  },
  fides_awaken: {
    laila: [{ speaker: '라일라', icon: '🌟', text: '거기까지.' }],
    joel: [{ speaker: '조엘', icon: '🌟', text: '이 또한 견뎌내리라.' }],
    ella: [{ speaker: '엘라', icon: '🌟', text: '멈출 수 없어!' }],
    daniel: [{ speaker: '다니엘', icon: '🌟', text: '인과율을 모독하는 결과를 보여드리죠.' }],
    kain: [{ speaker: '카인', icon: '🌟', text: '그림자 속에서도 길은 보이는 법' }],
    ria: [{ speaker: '리아', icon: '🌟', text: '마지막 숨결이 되게 만들어주마!' }],
    seraphina: [{ speaker: '세라피나', icon: '🌟', text: '절망이 아무리 깊어도, 포기하지 않는다면...!' }],
    garen: [{ speaker: '가렌', icon: '🌟', text: '낙인의 무게 따위, 전부 짊어진 채로 심판해 주마!' }],
  },
};

export function getDialogue(category, key) {
  const group = DIALOGUES[category];
  if (!group) return null;
  const lines = group[key] || group.default || null;
  return Array.isArray(lines) && lines.length > 0 ? lines : null;
}
