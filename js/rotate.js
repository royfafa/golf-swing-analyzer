// 영상 회전(시계 방향 0/90/180/270°). 화면 표시·자세 분석·스냅샷이 모두 같은 회전을 쓴다.

/** 0, 90, 180, 270 중 하나로 정규화 */
export const normRotation = (r) => ((Math.round((r || 0) / 90) * 90) % 360 + 360) % 360;

/** 회전 후 보이는 영상 크기 */
export function rotatedSize(w, h, rot) {
  return normRotation(rot) % 180 ? { w: h, h: w } : { w, h };
}

/** W×H(회전 후 크기) 캔버스에 영상 프레임을 회전시켜 그린다. */
export function drawRotated(ctx, src, W, H, rot) {
  const r = normRotation(rot);
  if (!r) { ctx.drawImage(src, 0, 0, W, H); return; }
  const [dw, dh] = r % 180 ? [H, W] : [W, H];
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate((r * Math.PI) / 180);
  ctx.drawImage(src, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();
}
