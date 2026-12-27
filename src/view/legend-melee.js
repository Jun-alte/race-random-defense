// 평타의 접촉 시점과 회전은 몸·무기·효과음에 쓰는 근접 동작에서 가져온다.
import { contactTicks, meleePose, swingTicks } from './melee.js';

const LEGEND_EDGE = {
  deepUnit9: [[0.12,0.94,1],[0.22,0.085,0.48],[0.95,0.83,1]],
  knight:       [[0.16, 1, 0.86], [0.60, 0.31, 1], [0.79, 1, 0.94]],
  paladin:      [[1, 0.65, 0.12], [1, 0.40, 0.05], [1, 0.98, 0.68]],
  plantUnit9:   [[0.15, 0.95, 0.59], [0.08, 0.38, 0.24], [0.77, 1, 0.34]],
  monsterUnit9: [[1, 0.25, 0.03], [0.24, 0.07, 0.08], [1, 0.80, 0.18]],
};

// 모델 앞쪽이 +z다. 몸이 휘두른 각도만 빼서 지면의 균열과 뿌리가 함께 돌지 않게 한다.
export function drawLegendMelee(renderer, unit, x, y, z, angle, scale, phase, time, side, detail = 2) {
  const colors = LEGEND_EDGE[unit.model];
  if (!colors || phase <= 0 || phase >= 1) return;
  const [bright, dark, tip] = colors;
  const contact = contactTicks(unit) / swingTicks(unit);
  const wind = Math.min(1, phase / contact);
  const after = Math.max(0, (phase - contact) / (1 - contact));
  const fade = 1 - after;
  const flash = wind ** 6 * Math.max(0, 1 - 3 * after);
  const yaw = angle - meleePose(unit.model, phase).turn;
  const sn = Math.sin(yaw) * scale, cs = Math.cos(yaw) * scale;
  const spin = 6 * time + 2.1 * side;

  // 모든 길이는 모델 크기 기준이다. 지면 효과는 내려찍기 전 도약 높이의 영향을 받지 않는다.
  function stroke(ax, ay, az, bx, by, bz, width, color, glow = 1) {
    if (width < 0.009) return;
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const u = (ax + bx) / 2, v = (az + bz) / 2;
    const flat = Math.hypot(dx, dz);
    renderer.cube(x + cs * u + sn * v, scale * (ay + by) / 2, z + cs * v - sn * u,
      yaw + Math.atan2(dx, dz), -Math.atan2(dy, flat), scale * width, scale * width,
      scale * (Math.hypot(flat, dy) + width * 0.24), ...color, glow);
  }

  function chip(u, h, v, w, length, color, turn) {
    if (w < 0.012) return;
    renderer.cube(x + cs * u + sn * v, h * scale, z + cs * v - sn * u,
      yaw + turn, turn * 1.7, w * scale, w * scale, length * scale, ...color, 1);
  }

  function burst(v, w, h, intensity) {
    if (intensity < 0.01) return;
    renderer.light(x + sn * v, 0, z + cs * v, yaw, w * scale, h * scale, w * scale, ...bright, intensity);
  }

  const center = unit.model === 'knight' ? 1.42 : 1.15;
  const radius = scale * (1.32 + wind * 1.28 + after * 2.42);
  renderer.mark('disc', x + sn * center, z + cs * center, radius, radius, ...bright,
    0.46 * wind * fade + 0.32 * flash);

  // 충격점에서 지면과 공중으로 두 파면이 번진다. 저사양에서는 지면과 타격 기둥만 그린다.
  if (after > 0) {
    const size = radius * 1.22;
    renderer.mark('ring', x + sn*center, z + cs*center, size, size, ...bright, 0.63*fade);
    if (detail === 2) {
      const reach = 0.62 + Math.sqrt(after)*1.92;
      const h = 0.44 + 1.53*after*fade;
      for (let i=0; i<6; i++) {
        const a=i*Math.PI/3+after;
        const u=Math.sin(a), v=Math.cos(a);
        stroke(u*reach,h,center+v*reach,u*(reach+0.31),h+fade*0.86,center+v*(reach+0.31),
          0.09*fade,i%2 ? tip : bright);
      }
    }
  }
  if (!detail) {
    burst(center,1.26,2.67,flash*0.78);
    for (const d of [-1,1]) stroke(d*0.88,1.77,0.43,d*(1-wind),0.27,center+wind*0.65,
      0.18*fade*wind,d>0 ? bright : tip);
    return;
  }
  if (unit.model === 'deepUnit9') {
    // 두 촉수가 바깥부터 덮치고 흡반에서 물보라가 솟는다.
    for (const sign of [-1,1]) {
      let u=sign*0.29,h=0.65,v=0.29;
      for(let j=1;j<=6;j++) {
        const t=j/6;
        const end=sign*(0.31+Math.sin(Math.PI*t)*1.24+t*(1-wind)*0.75);
        const up=0.17+Math.sin(Math.PI*t)*1.22+(1-wind)*t*1.88;
        const reach=0.3+t*(0.7+wind*1.58);
        stroke(u,h,v,end,up,reach,(0.41-t*0.21)*fade,dark,0.2);
        chip(end,up+0.085,reach,0.18*fade,0.19*fade,bright,t);
        u=end;h=up;v=reach;
      }
      for (let j=0;j<5;j++) chip(sign*(0.3+0.21*j),0.11+after*(2.4-j*0.22),1.61+0.33*after,
        0.13*fade*wind,0.3*fade,tip,after+j);
    }
    burst(2.1,2.46,3.24,flash*0.82);
    return;
  }
  if (unit.model === 'knight') {
    // 죽음의 기사. 오른손에서 왼쪽으로 비스듬히 베며 보라색 잔상 바깥에 푸른 날이 남는다.
    const head = Math.min(1, wind * wind * 0.63 + after * 1.45);
    const tail = Math.min(head, after ** 1.8);
    for (let i = 0; i < 9; i++) {
      const a = 1.26 - 2.38 * (tail + (head - tail) * i / 9);
      const b = a - 2.38 * (head - tail) / 9;
      const r = 1.82 + 1.03 * after;
      const h = 1.52 + y / scale - after * 0.42;
      const taper = Math.sin((i + 0.5) * Math.PI / 9) * wind * fade;
      const ax = Math.sin(a), az = Math.cos(a), bx = Math.sin(b), bz = Math.cos(b);
      stroke(r * ax, h + 0.72 * ax, r * az, r * bx, h + 0.72 * bx, r * bz, 0.24 * taper,
        i === 8 ? tip : bright);
      const inner = r - 0.17 * taper;
      stroke(inner * ax, h + 0.72 * ax - 0.07, inner * az, inner * bx, h + 0.72 * bx - 0.07, inner * bz,
        0.115 * taper, dark);
    }
    burst(center, 0.88, 3.2, flash * 0.72);
    if (after > 0) for (let i = -1; i <= 1; i++) {
      chip(i * (0.29 + after * 0.46), 1.21 + after * (1.05 + i * 0.36), center + after * 0.78,
        0.105 * fade, 0.25 * fade, i ? bright : tip, spin + i);
    }
    return;
  }

  if (unit.model === 'paladin') {
    // 성기사. 망치 머리가 그리는 호를 따라 금빛이 내리꽂히고 충격점에서 십자가가 펼쳐진다.
    const drop = wind * wind * (3 - 2 * wind);
    let u = 0.87, h = 2.84 + y / scale, v = -0.16;
    for (let i = 1; i <= 5; i++) {
      const t = drop * i / 5;
      const nextU = 0.87 - 0.80 * t;
      const nextH = 2.84 - 2.42 * t * t + y / scale;
      const nextV = -0.16 + 1.63 * Math.sin(t * 1.91);
      stroke(u, h, v, nextU, nextH, nextV, 0.036 * i * wind * Math.max(0, 1 - 4 * after), i === 5 ? tip : bright);
      u = nextU; h = nextH; v = nextV;
    }
    burst(center, 1.42, 4.23, 0.81 * flash);
    if (after > 0) {
      const reach = 0.66 + 1.05 * Math.min(1, after * 4);
      stroke(0, 0.08, 0.38, 0, 0.08, 1.32 + reach, 0.18 * fade, bright);
      stroke(-reach, 0.08, 1.49, reach, 0.08, 1.49, 0.18 * fade, bright);
      stroke(0, 0.12, 1.49, 0, 0.12 + 2.62 * fade, 1.49, 0.13 * fade, tip);
      for (const d of [-1, 1]) {
        chip(d * reach, 0.18 + 0.56 * after, 1.49, 0.18 * fade, 0.18 * fade, tip, Math.PI / 4);
      }
    }
    return;
  }

  if (unit.model === 'plantUnit9') {
    // 세계수. 뿌리가 지표를 따라 뻗고 중앙 가시부터 차례로 솟는다.
    for (let i = -1; i <= 1; i++) {
      const u = i * 1.18, v = 1.96 - 0.48 * Math.abs(i);
      const spread = Math.min(1, wind * 1.12);
      stroke(i * 0.32, 0.06, 0.39, u * spread, 0.06, 0.39 + (v - 0.39) * spread, 0.14 * wind * fade, bright);
      const t = after - Math.abs(i) * 0.11;
      if (t <= 0) continue;
      const rise = Math.min(1, 5.1 * t) * Math.min(1, fade * 2.2);
      const h = rise * (2.42 - Math.abs(i) * 0.58);
      const bend = u * 1.21 + 0.09;
      stroke(u, 0.03, v, bend, h * 0.48, v + 0.12, 0.24 * rise, dark, 0);
      stroke(bend, h * 0.48, v + 0.12, u, h * 0.82, v + 0.28, 0.16 * rise, bright);
      stroke(u, h * 0.82, v + 0.28, u * 0.78, h, v + 0.38, 0.082 * rise, tip);
      chip(bend + 0.20 * t, h * 0.75 + 0.54 * t, v - 0.06, 0.094 * rise, 0.24 * rise, tip, spin + 2 * i);
    }
    burst(center, 1.21, 2.43, 0.78 * flash);
    return;
  }

  // 마왕. 휘두른 자리에 검게 갈라진 틈을 두고 그 위로 용암과 불티가 튄다.
  const cut = wind * wind;
  stroke(1.25 - 1.54 * cut, 1.84 - 1.67 * cut + y / scale, 0.65 + 0.51 * cut,
    1.35 - 0.75 * cut, 1.92 - 1.04 * cut + y / scale, 0.51 + cut,
    0.18 * wind * Math.max(0, 1 - after * 4), bright);
  burst(center, 1.52, 3.42, 0.83 * flash);
  if (after <= 0) return;
  for (let i = 0; i < 4; i++) {
    const a = i * 1.31 - 1.95;
    const reach = Math.min(1, 0.23 + after * 3.7) * (i % 2 ? 1.88 : 1.43);
    const u = Math.sin(a) * reach, v = Math.cos(a) * reach;
    const midX = u * 0.56 + v * 0.18, midZ = center + v * 0.56 - u * 0.18;
    for (let k = 0; k < 2; k++) {
      const h = k ? 0.105 : 0.032, width = (k ? 0.082 : 0.21) * fade;
      stroke(0, h, center, midX, h, midZ, width, k ? tip : dark, k);
      stroke(midX, h, midZ, u, h, center + v, width * 0.67, k ? bright : dark, k);
    }
    chip(u * after, 0.18 + (4.3 + i * 0.7) * after * fade, center + v * after,
      0.144 * fade, 0.22 * fade, i % 2 ? tip : bright, spin + i);
  }
}
