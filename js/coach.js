// "오늘 고칠 것 한 가지": 적정 범위를 가장 많이 벗어난 지표 하나를 골라 연습 방법을 알려준다. (순수 함수)
// 인식 신뢰도가 낮은 지표는 고르지 않는다. 문구는 손잡이와 무관하게 "타깃 쪽/반대쪽"으로 쓴다.

import { bandKeys, severity, metricOf } from './bands.js';

const DRILLS = {
  tempoFast: {
    title: '백스윙을 조금 더 천천히',
    why: '다운스윙에 비해 백스윙이 짧아요. 급하게 들어 올리면 탑에서 자세를 갖추기 어려워요.',
    drill: '속으로 "하나, 둘, 셋"에 백스윙, "넷"에 임팩트를 맞춰 빈 스윙 5번 후 공 1개를 치세요. 세기는 평소의 70%로 시작하세요.',
  },
  tempoSlow: {
    title: '백스윙과 다운스윙 리듬 맞추기',
    why: '다운스윙에 비해 백스윙이 길어요. 탑에서 오래 멈추거나 너무 천천히 들면 리듬이 끊길 수 있어요.',
    drill: '클럽을 멈추지 않고 좌우로 이어서 흔드는 연속 빈 스윙을 10번 한 뒤, 그 리듬 그대로 공을 치세요.',
  },
  headBackImpact: {
    title: '임팩트까지 머리가 뒤에 남지 않게',
    why: '임팩트 때 머리가 어드레스보다 타깃 반대쪽에 있어요. 체중이 뒷발에 남으면 뒤땅이나 탑볼이 나오기 쉬워요.',
    drill: '피니시에서 타깃 쪽 발로만 3초 동안 서 있기를 10번 반복하세요. 균형이 잡히지 않으면 스윙 크기를 절반으로 줄이세요.',
  },
  headForwardImpact: {
    title: '임팩트 때 머리가 앞으로 나가지 않게',
    why: '임팩트 때 머리가 타깃 쪽으로 나갔어요. 상체가 먼저 나가면 타점과 방향이 흔들릴 수 있어요.',
    drill: '하프 스윙으로 공이 떠난 자리를 1초 더 본 뒤 고개를 드세요. 10번 성공하면 스윙을 조금씩 키우세요.',
  },
  headTop: {
    title: '백스윙에서 머리 위치 지키기',
    why: '백스윙 탑에서 머리가 옆으로 많이 움직였어요. 움직인 만큼 임팩트에서 되돌아와야 해서 타점이 달라지기 쉬워요.',
    drill: '클럽 없이 벽을 마주 보고 이마를 벽에 가볍게 댄 채, 팔을 가슴 앞에 모으고 천천히 백스윙 회전을 10번 하세요.',
  },
  headDown: {
    title: '머리가 내려가지 않게 높이 유지',
    why: '스윙 중에 머리가 아래로 많이 내려갔어요. 몸이 주저앉으면 뒤땅이 나오기 쉬워요.',
    drill: '무릎 굽힘을 어드레스 그대로 유지하며 하프 스윙을 10번 하세요. 정면 영상을 다시 찍어 머리 높이를 확인하세요.',
  },
  headUp: {
    title: '몸이 일어서지 않게 높이 유지',
    why: '스윙 중에 머리가 위로 많이 올라갔어요. 몸이 일어서면 탑볼이 나오기 쉬워요.',
    drill: '티만 꽂고 티 윗부분을 스치는 하프 스윙을 10번 하세요. 가슴이 바닥을 보는 느낌을 임팩트까지 유지하세요.',
  },
  hipSway: {
    title: '골반을 밀지 말고 제자리에서 돌리기',
    why: '백스윙에서 골반이 타깃 반대쪽으로 밀렸어요. 회전 대신 옆으로 움직이면 힘을 모으기 어려워요.',
    drill: '타깃 반대쪽 골반 옆에 얼라인먼트 스틱이나 의자를 두고, 닿지 않게 백스윙만 10번 하세요. (클럽이 닿지 않을 만큼 떨어뜨리세요)',
  },
  hipHang: {
    title: '임팩트 때 골반을 타깃 쪽으로',
    why: '임팩트 때 골반이 타깃 반대쪽에 남아 있어요. 체중 이동이 부족하다는 신호일 수 있어요.',
    drill: '두 발을 모으고 섰다가 타깃 쪽 발을 내디디며 휘두르는 빈 스윙(스텝 스윙)을 10번 하세요.',
  },
  hipSlide: {
    title: '골반을 옆으로만 밀지 않기',
    why: '임팩트 때 골반이 타깃 쪽으로 많이 이동했어요. 옆으로 밀리기만 하면 회전이 부족해질 수 있어요.',
    drill: '타깃 쪽 골반 바로 바깥에 의자를 두고, 다운스윙에서 골반이 의자를 밀지 않고 뒤로 도는 느낌으로 천천히 10번 하세요.',
  },
  upperSway: {
    title: '상체를 밀지 말고 돌리기',
    why: '백스윙에서 어깨 중심이 타깃 반대쪽으로 밀렸어요.',
    drill: '클럽을 어깨에 가로로 얹고 두 팔로 감싼 뒤, 가슴 중심을 제자리에 두고 좌우 회전을 10번 하세요.',
  },
  spineTop: {
    title: '백스윙에서 숙인 각도 유지',
    why: '어드레스에서 숙인 각도가 백스윙 탑에서 많이 달라졌어요.',
    drill: '벽에 엉덩이를 가볍게 대고 팔을 가슴 앞에 모은 뒤, 숙인 각도를 유지하며 백스윙 회전을 10번 하세요.',
  },
  spineUp: {
    title: '임팩트에서 일어서지 않기',
    why: '임팩트 때 상체가 일어났어요. 골반이 공 쪽으로 나가는 얼리 익스텐션일 수 있어요.',
    drill: '클럽 없이 엉덩이를 벽에 대고 서서, 다운스윙 동작을 하는 동안 엉덩이가 벽에서 떨어지지 않게 10번 하세요.',
  },
  spineDown: {
    title: '임팩트에서 더 숙이지 않기',
    why: '임팩트 때 어드레스보다 상체가 더 숙여졌어요. 뒤땅이 나오기 쉬워요.',
    drill: '공 없이 잔디나 매트를 가볍게 스치는 하프 스윙을 10번 하며 가슴 높이를 일정하게 유지하세요.',
  },
};

/** 지표와 벗어난 방향에 맞는 연습을 고른다 */
export function drillFor(key, value, detail = '') {
  switch (key) {
    case 'tempoRatio': return value < 3 ? DRILLS.tempoFast : DRILLS.tempoSlow;
    case 'headLateral': return value < 0 ? DRILLS.headBackImpact : DRILLS.headForwardImpact;
    case 'headLateralTop': return DRILLS.headTop;
    case 'headVertical': return detail === '위로' ? DRILLS.headUp : DRILLS.headDown;
    case 'hipSwayBack': return DRILLS.hipSway;
    case 'hipShiftImpact': return value < 0 ? DRILLS.hipHang : DRILLS.hipSlide;
    case 'upperSwayBack': return DRILLS.upperSway;
    case 'spineTopChange': return DRILLS.spineTop;
    case 'spineImpactChange': return value < 0 ? DRILLS.spineUp : DRILLS.spineDown;
    default: return null;
  }
}

/**
 * 스윙 한 번에서 가장 먼저 고칠 항목
 * @returns {{status:'fix', key:string, value:number, drill:object}|{status:'good'|'unknown'}}
 */
export function pickFocus(rec, view) {
  let best = null, usable = 0;
  for (const key of bandKeys(view)) {
    const m = metricOf(rec, key);
    if (!m || m.lowConfidence) continue;
    if (key !== 'tempoRatio') usable++;
    const s = severity(key, m.value);
    if (s > 0 && (!best || s > best.s)) best = { s, key, value: m.value, detail: m.detail };
  }
  if (best) return { status: 'fix', key: best.key, value: best.value, drill: drillFor(best.key, best.value, best.detail) };
  // 자세 지표를 하나도 못 쓰면 템포만으로 "좋다"고 말하지 않는다
  return { status: usable ? 'good' : 'unknown' };
}

export const REPEAT_WINDOW = 5;
export const REPEAT_MIN = 3;

/**
 * 최근 스윙들에서 같은 방향으로 절반 넘게 반복된 항목 중 평균 심각도가 가장 큰 것
 * @param {Array} records 같은 촬영 방향(필요하면 같은 클럽)의 기록
 */
export function repeatedFocus(records, view) {
  const recent = [...records].sort((a, b) => b.createdAt - a.createdAt).slice(0, REPEAT_WINDOW);
  if (recent.length < REPEAT_MIN) return null;
  let best = null;
  for (const key of bandKeys(view)) {
    const groups = new Map();
    for (const r of recent) {
      const m = metricOf(r, key);
      if (!m || m.lowConfidence) continue;
      const s = severity(key, m.value);
      const drill = s > 0 ? drillFor(key, m.value, m.detail) : null;
      if (!drill) continue;
      const g = groups.get(drill) || { count: 0, sum: 0 };
      g.count++; g.sum += s;
      groups.set(drill, g);
    }
    for (const [drill, g] of groups) {
      const score = g.sum / recent.length;
      if (g.count * 2 > recent.length && (!best || score > best.score)) best = { key, drill, count: g.count, total: recent.length, score };
    }
  }
  return best;
}
