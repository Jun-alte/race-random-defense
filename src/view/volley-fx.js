// 잔상은 발사체의 현재 위치에서 원래 포물선을 거슬러 그린다.
// 전투 상태나 입자 목록에 추가하지 않아 일시 정지, 시점 전환에도 같은 궤적이 남는다.
const VOLLEY_WHITE = [1, 1, 0.97];
const VOLLEY_GOLD = [1, 0.85, 0.28];
const VOLLEY_WATER = [0.32, 1, 0.97];
const VOLLEY_BLUE = [0.13, 0.42, 1];
const VOLLEY_PINK = [1, 0.26, 0.68];
const VOLLEY_FIRE = [1, 0.17, 0.03];

// 주색은 실제 탄의 색. 바깥 가닥의 모양, 보조색, 꼬리 길이와 굵기는 발사 무기에 맞춘다.
const VOLLEY_TRAILS = {
  archer:      ['wisp', [0.52, 0.24, 1], 2.8, 0.26],
  bowman:      ['arrow', [1, 0.31, 0.08], 5.2, 0.18],
  crossbow:    ['blade', VOLLEY_BLUE, 4.5, 0.22],
  gunner:      ['jet', VOLLEY_GOLD, 1.7, 0.12],
  drone:       ['blade', VOLLEY_BLUE, 2.9, 0.14],
  mortar:      ['jet', VOLLEY_GOLD, 5.3, 0.31],
  tank:        ['jet', VOLLEY_FIRE, 4.7, 0.29],
  plantUnit1:  ['stone', [0.47, 0.38, 0.29], 2.5, 0.19],
  monsterUnit1:['acid', [0.32, 0.88, 0.04], 2.7, 0.28],
  alienUnit5:  ['blade', [0.03, 0.63, 1], 3.6, 0.2],
  deepUnit1:   ['harpoon', VOLLEY_BLUE, 2.9, 0.1],
  deepUnit4:   ['drip', VOLLEY_WATER, 4.2, 0.29],
  deepUnit6:   ['blade', VOLLEY_WATER, 4.2, 0.17],
  warlock:     ['wisp', [0.16, 0.88, 0.59], 3.4, 0.23],
  wraith:      ['wisp', [0.33, 0.44, 1], 4.3, 0.22],
  priest:      ['star', [1, 0.51, 0.09], 3.2, 0.21],
  mage:        ['fire', VOLLEY_GOLD, 4, 0.34],
  plantUnit3:  ['drip', VOLLEY_GOLD, 2.3, 0.19],
  plantUnit5:  ['drip', [0.29, 1, 0.63], 3.2, 0.24],
  plantUnit7:  ['star', [0.82, 0.32, 1], 3, 0.21],
  monsterUnit5:['helix', VOLLEY_PINK, 3, 0.22],
  monsterUnit8:['fire', VOLLEY_WATER, 4.3, 0.32],
  alienUnit3:  ['star', VOLLEY_WATER, 2.7, 0.16],
  alienUnit6:  ['helix', [0.29, 0.79, 1], 4.2, 0.27],
  deepUnit3:   ['wisp', VOLLEY_WATER, 3, 0.19],
  deepUnit8:   ['helix', VOLLEY_BLUE, 4.4, 0.25],
  dragonUnit1: ['fire', VOLLEY_GOLD, 3.5, 0.27],
  dragonUnit3: ['star', [0.24, 0.69, 1], 2.9, 0.19],
  dragonUnit8: ['star', [1, 0.46, 0.07], 4.1, 0.25],
};

export function drawVolleyFx(scene, unit, shot, style, color, p, y0, z0, y1, x, y, z, detail = 2, x0 = shot.x0) {
  const profile = VOLLEY_TRAILS[unit.model];
  if (!profile || p < 0 || p >= 1) return;
  const [shape, accent, length, w] = profile;
  const dx = shot.x1 - x0, dz = shot.y1 - z0;
  const flat = Math.sqrt(dx * dx + dz * dz);
  const nx = flat > 0.001 ? dz / flat : 1, nz = flat > 0.001 ? -dx / flat : 0;
  const curve = 4 * (flat || 0.01) * style.arc;
  const rise = y1 - y0 + curve * (1 - 2 * p);
  const span = Math.min(p, length / Math.max(1, flat));
  const bright = style.blast || VOLLEY_WHITE;
  const phase = shot.x0 * 2.7 + z0 * 3.5 + p * 10;
  const launch = Math.max(0, 1 - p * 3.4);
  const heavy = shape === 'jet' || shape === 'fire';
  const radius = (heavy ? 1 : 0.72) * (1 + launch * 0.62);

  // t가 0이면 탄두, 1이면 꼬리 끝. 위치를 프레임마다 쌓지 않고 높이도 직접 계산한다.
  function height(t) {
    const back = t * span;
    return y - back * (rise + curve * back);
  }
  function stroke(a, u, h, b, v, k, size, tint) {
    scene.drawLine(x - dx * a * span + nx * u, height(a) + h, z - dz * a * span + nz * u,
      x - dx * b * span + nx * v, height(b) + k, z - dz * b * span + nz * v, size, tint, 1);
  }

  // 물리 투척물에는 긴 빛줄기를 남기지 않는다. 흙과 침방울은 궤적 아래로 떨어진다.
  if (shape === 'stone' || shape === 'acid' || shape === 'harpoon') {
    if (shape === 'harpoon') {
      if (detail && span * flat > 1.53) {
        const tail = 1.53 / (span * flat);
        stroke(tail,0,0,1,0,0,w,VOLLEY_WATER);
      }
      return;
    }
    const acid = shape === 'acid';
    const count = 2 + 2 * detail;
    for (let i=0; i<count; i++) {
      const t=(i+1)/(count+1), fall=t*t*Math.min(1, p*3);
      const side=Math.sin(phase+i*2.43)*t*(acid ? 0.49 : 0.32);
      const size=w*(1.13-0.64*t);
      scene.renderer.cube(x-dx*span*t+nx*side, Math.max(0.08,height(t)-fall*(acid ? 0.95 : 0.51)),
        z-dz*span*t+nz*side, phase+i, 0.7+i*0.43, size, size, size*(acid ? 1.22 : 0.83),
        ...(i%3===1 ? color : accent), acid ? 1 : 0);
    }
    return;
  }

  // 발사 순간의 섬광이 사그라들며 밝은 부분이 탄두로 이동한다.
  const flash = launch * launch;
  scene.renderer.light(x + (x0 - x) * flash, y + (y0 - y) * flash - radius * 0.45,
    z + (z0 - z) * flash, phase, radius, radius * 1.32, radius, ...color, 0.22 + 0.41 * flash);
  const steps = detail + 2;
  for (let i = 0; i < steps; i++) {
    const a = i / steps, b = (i + 1) / steps;
    const width = w * (1 - a * 0.77);
    // 심지를 조금 위로 띄워 불투명한 바깥 가닥과 겹쳐도 보이게 한다.
    stroke(a, 0, 0, b, 0, 0, width, i === steps - 1 ? accent : color);
    stroke(a, 0, width * 0.5, b, 0, width * 0.43, width * 0.42, i === 0 ? VOLLEY_WHITE : bright);
  }
  if (!detail) return;

  const swell = Math.sin(Math.PI * p);
  const count = detail * 2;
  for (let side = -1; side <= 1; side += 2) {
    const tint = side > 0 ? accent : bright;
    const wing = side * (0.17 + swell * 0.37);
    if (shape === 'arrow') {
      // 양옆의 빛 화살이 다른 높이로 갈라졌다가 착탄 직전 한 점으로 모인다.
      const offset = wing * swell, lift = swell * (side > 0 ? 0.34 : -0.19);
      stroke(0.05, offset, lift, 0.31, offset, lift, 0.095, bright);
      stroke(0.31, offset, lift, 0.74, offset * 0.7, lift * 0.76, 0.061, tint);
      if (detail === 2) {
        stroke(0.05, offset, lift, 0.14, offset + 0.13, lift + 0.04, 0.076, tint);
        stroke(0.05, offset, lift, 0.14, offset - 0.13, lift - 0.04, 0.076, tint);
      }
    } else if (shape === 'blade' || shape === 'jet') {
      // 펄스는 날개처럼 접히고, 포탄의 분사구 뒤로는 불꽃과 파편이 직선으로 뻗는다.
      const jet = shape === 'jet', off = jet ? side * w : wing;
      const tilt = jet ? 0.12 * Math.sin(phase + side) : side * 0.09;
      stroke(0.02, 0, 0, 0.28, off, tilt, w * 0.65, tint);
      stroke(0.28, off, tilt, 0.79, jet ? off * 1.6 : off * 0.4, tilt * 2, w * 0.4, color);
      if (detail === 2) {
        stroke(0.13, off * 0.8, -tilt, 0.45, off * 1.3, -tilt, 0.068, VOLLEY_WHITE);
        stroke(0.51, off, tilt, 0.92, off * 1.42, tilt + 0.13, 0.065, tint);
      }
    } else {
      // 마법의 두 가닥은 서로 꼬이고, 불길은 위로, 독액과 꿀방울은 아래로 흩어진다.
      let u = 0, h = 0;
      for (let i = 1; i <= count; i++) {
        const t = i / count, a = phase - t * 6.1 + side * 0.63;
        let v, k;
        if (shape === 'fire') {
          v = side * w * (0.76 + 0.63 * Math.sin(a * 1.7));
          k = t * (0.58 + 0.26 * Math.cos(a));
        } else if (shape === 'drip') {
          v = wing * Math.sin(t * 2.2);
          k = t * (0.36 * Math.cos(a) - 0.55 * t);
        } else if (shape === 'wisp') {
          v = side * w * 1.25 + 0.22 * Math.sin(a);
          k = 0.29 * Math.cos(a - side);
        } else {
          const r = shape === 'star' ? wing * Math.sin(t * Math.PI) : side * 0.39;
          v = r * Math.cos(phase - t * 5.2);
          k = r * Math.sin(phase - t * 5.2);
        }
        stroke((i - 1) / count, u, h, t, v, k, w * (1.02 - 0.62 * t), i % 2 ? tint : color);
        u = v;
        h = k;
      }
    }
  }
  if (detail < 2) return;

  // 작은 빛 조각이 궤적에서 떨어져 나와 사라진다. 위치는 발사 지점과 진행률로만 정한다.
  for (let i = 0; i < 4; i++) {
    const t = (p * 1.8 + i * 0.25) % 1;
    const a = phase * 0.35 + i * 2.4, r = 0.24 + t * 0.41;
    const size = (0.095 + w * 0.37) * (1 - t * 0.8);
    const lift = heavy ? t * 0.72 : shape === 'drip' ? -t * 0.42 : 0;
    const off = r * Math.cos(a);
    scene.renderer.cube(x - dx * t * span + nx * off, height(t) + r * Math.sin(a) + lift,
      z - dz * t * span + nz * off, a, 0.79, size, size * (shape === 'star' ? 2.5 : 1), size,
      ...(i % 2 ? accent : VOLLEY_WHITE), 1);
  }
}

// 광선은 비행 시간이 없어 발사부터 소멸까지의 시간으로 파면을 이동시킨다.
export function drawRayFx(scene, beam, p, detail = 2) {
  const { model, x0, y0, z0, x1, y1, z1, color, width } = beam;
  const dragon = model === 'dragonUnit6', tesla = model === 'tesla';
  const pulse = model === 'alienUnit1';
  if ((!dragon && !tesla && !pulse && model !== 'alienUnit8') || p < 0 || p >= 1) return;
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
  const flat = Math.sqrt(dx * dx + dz * dz);
  const nx = flat > 0.001 ? dz / flat : 1, nz = flat > 0.001 ? -dx / flat : 0;
  const fade = 1 - p * p, w = width * fade;
  const radius = Math.min(1, flat * 0.43) * (1 - p * 0.65);
  const accent = tesla ? VOLLEY_BLUE : dragon ? VOLLEY_WATER : pulse ? [0.19, 0.66, 1] : VOLLEY_PINK;
  const front = 0.12 + Math.min(1, p * 1.75) * 0.88;
  const x = x0 + dx * front, y = y0 + dy * front, z = z0 + dz * front;

  function ray(a, u, h, b, v, k, size, tint) {
    scene.drawLine(x0 + dx * a + nx * u, y0 + dy * a + h, z0 + dz * a + nz * u,
      x0 + dx * b + nx * v, y0 + dy * b + k, z0 + dz * b + nz * v, size, tint, 1);
  }

  scene.renderer.light(x0, y0 - 0.35, z0, p, 1, 1.15, 1, ...color, fade * 0.45);
  scene.renderer.light(x, y - 0.48, z, p * 3, 1.22, 1.45, 1.22, ...color, fade * 0.39);
  ray(0, 0, w * 0.65, 1, 0, w * 0.65, w * 0.87, VOLLEY_WHITE);
  for (let side = -1; side <= 1; side += 2) {
    const spread = side * radius;
    ray(front - 0.12, spread * 0.38, side * w, front, 0, 0, w * 0.86, color);
    if (!detail) continue;
    const segments = detail * 3;
    let u = 0, h = 0;
    for (let i = 1; i <= segments; i++) {
      const t = i / segments;
      const envelope = i === segments ? 0 : Math.sin(t * Math.PI);
      let v, k;
      if (tesla) {
        // 전격 로봇의 보조 방전은 주 방전과 같은 순간에 방향을 바꾼다.
        const zig = (i % 2 ? 1 : -1) * (Math.floor(p * 3) === 1 ? -1 : 1);
        v = spread * (0.42 + zig * 0.37) * envelope;
        k = envelope * (side * 0.33 - zig * 0.32);
      } else if (dragon) {
        const turn = t * 9 - p * 6;
        v = spread * envelope * Math.sin(turn) * 0.68;
        k = side * envelope * Math.cos(turn) * 0.54;
      } else if (pulse) {
        v = i === segments ? 0 : spread * 0.26;
        k = side * envelope * 0.12;
      } else {
        // 집정관의 기존 마름모와 직교하는 보랏빛 결정.
        const facet = Math.min(t, 1 - t) * spread;
        v = facet * -0.74;
        k = facet * 1.51;
      }
      ray((i - 1) / segments, u, h, t, v, k, w * (i % 2 ? 0.8 : 0.59), i % 2 ? color : accent);
      u = v;
      h = k;
    }
  }
  if (detail < 2) return;

  for (let i = 0; i < 4; i++) {
    const a = p * 4.5 + i * Math.PI / 2;
    const off = Math.cos(a) * radius, lift = Math.sin(a) * radius;
    ray(front, off * 0.31, lift * 0.31, front - 0.04, off * 0.72, lift * 0.72,
      w * 0.68, i % 2 ? accent : VOLLEY_WHITE);
  }
}
