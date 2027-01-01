// 색과 잔광 수명은 연출에만 쓰며, 모든 광선은 원래 공격 시점에 적중한다.
export const RAY_STYLES = {
  machineInterceptor: { color: [0.41, 0.92, 1.00], blast: [1.00, 0.88, 0.68], width: 0.135, bend: 0, life: 0.16 },
  monsterWing: { color: [0.57, 0.35, 1.00], blast: [1.00, 0.93, 0.79], width: 0.23, bend: 0.45, life: 0.25 },
  alienInterceptor: { color: [0.95, 0.58, 1.00], blast: [0.98, 0.85, 1.00], width: 0.135, bend: 0, life: 0.16 },
  alienWing: { color: [0.75, 0.59, 1.00], blast: [0.98, 0.85, 1.00], width: 0.23, bend: 0, life: 0.25 },
  dragonInterceptor: { color: [1.00, 0.90, 0.45], blast: [1.00, 0.92, 0.77], width: 0.135, bend: 0.45, life: 0.16 },
  machineCaster: { color: [0.11, 0.69, 1], blast: [0.86, 1, 1], width: 0.18, bend: 0.58, life: 0.2 },
  alienCaster: { color: [0.72, 0.13, 1], blast: [1, 0.62, 1], width: 0.34, bend: 0, life: 0.25 },
  dragonUnit6: { color:[0.15,0.91,1], width:0.2, bend:0.56, life:0.28 },
  tesla:      { color: [0.28, 0.72, 1], width: 0.15, bend: 0.52, life: 0.21 },
  titan:      { color: [0.08, 0.65, 1], blast: [0.5, 0.93, 1], width: 0.49, bend: 0, life: 0.38 },
  alienUnit1: { color: [0.15, 1, 0.68], width: 0.18, bend: 0, life: 0.22 },
  alienUnit8: { color: [0.84, 0.35, 1], width: 0.17, bend: 0.64, life: 0.28 },
  alienUnit9: { color: [0.84, 0.17, 1], blast: [0.94, 0.52, 1], width: 0.34, bend: 0, life: 0.43 },
};

const RAY_WHITE = [0.91, 0.98, 1];
const RAY_BLUE = [0.15, 0.38, 1];
const RAY_CYAN = [0.43, 0.96, 1];
const RAY_VIOLET = [0.52, 0.23, 1];
const RAY_PINK = [1, 0.64, 0.94];

// 광선 축에 수직인 두 단위 벡터를 이용해 경사진 포격에서도 파면을 유지한다.
function rayWave(scene, beam, along, radius, width, color, angle) {
  const dx = beam.x1 - beam.x0, dy = beam.y1 - beam.y0, dz = beam.z1 - beam.z0;
  const flat = Math.sqrt(dx * dx + dz * dz);
  const length = Math.sqrt(flat * flat + dy * dy);
  if (length < 0.001) return;
  const nx = flat > 0.001 ? -dz / flat : 1;
  const nz = flat > 0.001 ? dx / flat : 0;
  const cx = beam.x0 + dx * along, cy = beam.y0 + dy * along, cz = beam.z0 + dz * along;
  let lastX, lastY, lastZ;
  for (let i = 0; i <= 6; i++) {
    const a = angle + i * Math.PI / 3;
    const u = Math.cos(a) * radius, v = Math.sin(a) * radius / length;
    const x = cx + nx * u - nz * dy * v;
    const y = cy + flat * v;
    const z = cz + nz * u + nx * dy * v;
    if (i) scene.drawLine(lastX, lastY, lastZ, x, y, z, width, color, 1);
    lastX = x;
    lastY = y;
    lastZ = z;
  }
}

export function drawRay(scene, beam, age) {
  if (age < 0 || age >= 1) return;
  const { model, x0, y0, z0, x1, y1, z1, color, width, bend } = beam;
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
  const span = Math.sqrt(dx * dx + dz * dz);
  const nx = span > 0.001 ? -dz / span : 1;
  const nz = span > 0.001 ? dx / span : 0;
  const w = width * (1 - age * age);
  const spread = Math.min(1, span * 0.35) * (1 - age * 0.65);

  // a와 b는 광선 위의 위치, u와 v는 진행 방향을 기준으로 한 좌우 간격이다.
  function line(a, u, b, v, size, tint, h = 0, k = 0) {
    scene.drawLine(x0 + dx * a + nx * u, y0 + dy * a + h, z0 + dz * a + nz * u,
      x0 + dx * b + nx * v, y0 + dy * b + k, z0 + dz * b + nz * v, size, tint, 1);
  }

  if (model === 'dragonUnit6') {
    const twist = spread*0.42;
    for(let i=0;i<6;i++) {
      const start=i/6, end=(i+1)/6;
      const a=Math.sin(start*10)*twist, b=i===5?0:Math.sin(end*10)*twist;
      line(start,a,end,b,w,i%2?color:RAY_WHITE);
      if (i===2||i===4) line(start,a,end,b*1.8,w*0.55,RAY_BLUE,0,0.51);
    }
    scene.renderer.mark('ring',x1,z1,1.7+age,1.7+age,...color,0.72*(1-age));
  } else if (model === 'tesla') {
    // 전격 로봇의 전류는 두 번 방향을 바꾸고 중간 마디에서 짧게 갈라진다.
    const s = bend * spread * (Math.floor(age * 3) === 1 ? -1 : 1);
    line(0, 0, 0.28, s, w, color, 0, 0.22);
    line(0.28, s, 0.49, -s, w, RAY_WHITE, 0.22, -0.12);
    line(0.49, -s, 0.73, s * 0.56, w, color, -0.12, 0.25);
    line(0.73, s * 0.56, 1, 0, w, RAY_WHITE, 0.25);
    line(0.49, -s, 0.65, -s * 1.7, w * 0.55, color, -0.12, 0.21);
  } else if (model === 'titan') {
    // 청백색 심 위로 톱니 모양 방전이 번갈아 휜다. 잔광은 포구부터 걷힌다.
    const tail = Math.max(0, (age - 0.48) / 0.52) ** 2;
    const size = beam.skill ? 1.15 : 1;
    const core = w * size;
    line(tail, 0, 1, 0, core, color);
    line(tail, 0, 1, 0, core * 0.49, RAY_WHITE, core * 0.36, core * 0.36);
    const pulse = Math.floor(age * 6) % 2 ? 1 : -1;
    for (let side = -1; side <= 1; side += 2) {
      const s = side * spread * size;
      const a = tail + (1 - tail) * (0.24 + side * pulse * 0.06);
      const b = tail + (1 - tail) * (0.67 - side * pulse * 0.07);
      const h = 0.25 + side * pulse * 0.18;
      line(tail, 0, a, s * 0.67, core * 0.19, RAY_CYAN, 0, h);
      line(a, s * 0.67, (a + b) * 0.5, s * 0.28, core * 0.16, RAY_BLUE, h, 0.1);
      line((a + b) * 0.5, s * 0.28, b, s * 0.77, core * 0.18, RAY_CYAN, 0.1, 0.5 - h);
      line(b, s * 0.77, 1, 0, core * 0.17, color, 0.5 - h, 0);
    }

    // 포신에 직각인 육각 파면이 착탄점까지 달려가며 넓어진다.
    const wave = Math.min(1, 0.12 + age * 2.05);
    rayWave(scene, beam, wave, (0.4 + age * 0.75) * size, core * 0.21, RAY_CYAN, age * 2.5);
    if (beam.skill) rayWave(scene, beam, Math.max(0, wave - 0.29 + age * 0.24),
      0.48 + age * 0.31, w * 0.16, RAY_BLUE, -age * 2.5);
    const flash = core * (1.28 - 0.54 * age);
    scene.renderer.cube(x1, y1, z1, age * 4, 0.78, flash, flash, flash, ...RAY_WHITE, 1);
    scene.renderer.light(x1, y1 - 0.25, z1, age, 1.1, 1.5, 1.1, ...color, core * 0.65);
  } else if (model === 'alienUnit1') {
    // 고리형 집광기에서 나온 파면을 따라 레이저가 꺼진다.
    line(0,0,1,0,w*0.92,color);
    line(0,0,1,0,w*0.37,RAY_WHITE,0.05,0.05);
    rayWave(scene,beam,age,spread*(0.32+age*0.52),w*0.74,RAY_CYAN,age*3);
    if (scene.detail && age>0.24) rayWave(scene,beam,age-0.24,spread*0.52,w*0.51,RAY_VIOLET,-age*3);
  } else if (model === 'alienUnit8') {
    // 집정관의 두 빛줄기가 보랏빛 마름모를 이루며 닫힌다.
    const s = bend * spread;
    line(0, 0, 0.5, s, w, color, 0, s * 0.48);
    line(0.5, s, 1, 0, w, RAY_PINK, s * 0.48);
    line(0, 0, 0.5, -s, w, RAY_PINK, 0, -s * 0.48);
    line(0.5, -s, 1, 0, w, color, -s * 0.48);
  } else if (model === 'alienUnit9') {
    // 모선의 세 방사구에서 나온 다발을 한 점에 모은 뒤 상공에서 한 번 더 내리꽂는다.
    const size = beam.skill ? 1.18 : 1;
    const spreadAtMuzzle = spread * size;
    const sweep = age * 2.2;
    line(0, 0, 1, 0, w * 0.44, RAY_PINK);
    for (let i = 0; i < 3; i++) {
      const angle = sweep + i * Math.PI * 2 / 3;
      const s = Math.cos(angle) * spreadAtMuzzle;
      const h = Math.sin(angle) * spreadAtMuzzle;
      line(0, s * 0.64, 0.63, s * 0.82, w * 0.52, i === 1 ? RAY_VIOLET : color, h * 0.44, 0.36 + h * 0.52);
      line(0.63, s * 0.82, 1, 0, w * 0.44, i === 1 ? color : RAY_PINK, 0.36 + h * 0.52);

      // 삼각형 조준점은 바닥 대신 적중 높이에 떠서 공중 유닛에도 정확히 붙는다.
      const radius = (0.51 + 0.74 * Math.sqrt(age)) * size;
      const tip = angle + Math.PI * 2 / 3;
      const x = x1 + Math.cos(angle) * radius, z = z1 + Math.sin(angle) * radius;
      const y = y1 + 0.13 + age * 0.32;
      scene.drawLine(x, y, z, x1 + Math.cos(tip) * radius, y, z1 + Math.sin(tip) * radius, w * 0.24, color, 1);
      scene.renderer.cube(x, y, z, angle, 0.78, w * 0.48, w * 0.81, w * 0.48, ...RAY_PINK, 1);
    }
    const strike = Math.min(1, age * 4.5);
    const height = (beam.skill ? 4.5 : 3.1) * (1 - age * age);
    const y = y1 + height * (1 - strike);
    if (strike > 0) {
      scene.drawLine(x1, y, z1, x1, y1 + height, z1, w * 0.66 * size, RAY_PINK, 1);
      scene.renderer.light(x1, y, z1, sweep, size, height * strike, size, ...color, 0.42 * strike * (1 - age));
      if (beam.skill) {
        for (let side = -1; side <= 1; side += 2) {
          const off = side * 0.6 * (1 - age);
          scene.drawLine(x1, y, z1, x1 + nx * off, y + height * strike * 0.84, z1 + nz * off, w * 0.29, color, 1);
        }
      }
    }
  } else {
    line(0, 0, 1, 0, w, color);
  }
}
