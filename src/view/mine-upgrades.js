// 마당의 중앙을 기준으로 광산은 왼쪽, 보관소는 오른쪽이다.
// 일꾼들이 왕복하는 가운데 20칸과 보관소 위 동전 자리는 비워 둔다.
import { BASE_HEIGHT } from './layout.js';

const mineFinishes = [
  null,
  { frame: [0.47, 0.23, 0.11], trim: [0.98, 0.54, 0.23], gem: [1, 0.8, 0.31] },
  { frame: [0.16, 0.28, 0.41], trim: [0.67, 0.82, 0.94], gem: [0.23, 0.94, 1] },
  { frame: [0.32, 0.16, 0.46], trim: [1, 0.71, 0.16], gem: [1, 0.93, 0.43] },
];

export function drawMineUpgrade(renderer, level, x, z, dir, time) {
  if (!level) return; // 기본 단계는 암석 갱도와 목조 창고
  const { frame, trim, gem } = mineFinishes[level];
  const box = (u, y, v, w, h, d, color, glow = 0, yaw = 0, pitch = 0) =>
    renderer.cube(x + dir * u, BASE_HEIGHT + 0.42 + y, z + v, yaw * dir, pitch, w, h, d, ...color, glow);
  const glow = 0.68 + 0.24 * Math.sin(3 * time);
  const height = 4.2 + level * 0.6;

  // 1강부터 갱도 위에 권양기를 올리고, 수레가 다니는 쪽에 금광석 바구니를 매단다.
  for (const v of [-1.75, 1.75]) {
    box(-12.05, height / 2, v, 0.37, height, 0.4, frame);
    box(-12.05, height - 0.4, v, 0.55, 0.43, 0.58, trim);
    box(-12.05, height + 0.36, v, 0.43, 0.54, 0.43, gem, glow);
  }
  box(-12.05, height, 0, 0.66, 0.37, 4.28, trim);
  box(-11.4, height, 0, 2.06, 0.34, 0.43, frame);
  const rope = 0.53 + 0.37 * (level + 1) * (1 + Math.cos(time * 2.25));
  box(-10.58, height - rope / 2, 0, 0.085, rope, 0.085, frame);
  box(-10.58, height - rope, 0, 0.77, 0.52, 0.87, trim);
  box(-10.58, height - rope + 0.26, 0, 0.59, 0.35, 0.6, gem, 0.5, time * 0.55);

  // 보관소 처마와 지붕 양끝은 단계별 금속으로 감싼다.
  box(13.2, 2.93, 0, 7.3, 0.34, 5.76, frame);
  for (const sign of [-1, 1]) {
    box(13.2, 3.1, sign * 2.78, 7.32, 0.19, 0.26, trim);
    box(13.2 + sign * 2.22, 4.28, 0, 0.47, 0.43, 3.65, trim);
  }
  if (level === 1) return;

  // 2강부터는 광석 제련 굴뚝과 창고 측면에 강철 기둥이 생긴다.
  for (const sign of [-1, 1]) {
    const stack = (sign < 0 ? 5.4 : 4) + (level - 2) * 0.68;
    const v = sign * 2.65;
    box(-16.04, stack / 2, v, 1.25, stack, 1.2, frame);
    box(-16.04, stack - 0.19, v, 1.54, 0.48, 1.52, trim);
    box(-16.04, stack + 0.08, v, 0.92, 0.17, 0.92, gem, glow);
    box(-16.04, stack - 1.13, v, 1.33, 0.26, 1.29, trim);
    for (const end of [-1, 1]) {
      const u = 13.2 + sign * 3.08;
      box(u, 1.45, end * 2.28, 0.62, 2.9, 0.62, frame);
      box(u, 0.41, end * 2.28, 0.86, 0.82, 0.86, trim);
      box(u, 2.39, end * 2.28, 0.7, 0.43, 0.7, gem, glow);
    }
  }
  if (level === 2) return;

  // 최고 단계는 황금 왕관처럼 솟은 첨탑과 회전하는 결정으로 구별한다.
  for (const u of [10.36, 16.04]) {
    box(u, 3.86, 0, 1.14, 1.66, 1.22, frame);
    box(u, 4.71, 0, 1.32, 0.34, 1.4, trim);
    box(u, 5.33, 0, 0.78, 0.81, 0.81, gem, glow, time * 1.5, Math.PI / 4);
  }
  box(-14.5, 5.75 + 0.18 * Math.sin(2.4 * time), 0, 1.2, 1.26, 1.26, trim, 0.55, time, Math.PI / 4);
}
