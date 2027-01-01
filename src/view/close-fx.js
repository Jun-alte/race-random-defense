// 평타는 별도 파티클을 남기지 않는다. 무기의 접촉 프레임을 기준으로 궤적을 매번 짧게 그린다.
import { contactTicks, meleePose, swingTicks } from './melee.js';

const CLOSE_CORE = [1, 1, 0.96];
const CLOSE_PAIR = [-1, 1];

function closeStyle(kind, rim, spark, reach, height, slope = 0) {
  const rgb = c => [(c >> 16) / 255, (c >> 8 & 255) / 255, (c & 255) / 255];
  return { kind, rim: rgb(rim), spark: rgb(spark), reach, height, slope };
}

// 무기마다 손에서 뻗는 거리, 타격 높이, 날이 기울어지는 방향이 다르다.
// 부활한 해골도 해골병의 혼불 철퇴를 쓴다.
const CLOSE_STYLES = {
  skeleton:        closeStyle('hammer',  0x4effbd, 0x99ff44, 1.47, 0.77,  0.54),
  zombie:          closeStyle('bite',    0xff325e, 0xbdff29, 1.31, 1.29),
  bat:             closeStyle('fang',    0xf22684, 0xb77bff, 1.33, 0.69),
  ghoul:           closeStyle('rake',    0x90ff17, 0x28ffc1, 1.48, 1.12, -0.74),
  guard:           closeStyle('bash',    0x66ffdf, 0xb988ff, 1.24, 0.97, -0.20),
  golem:           closeStyle('cleave',  0xe6fc28, 0xf75531, 1.56, 0.79,  0.53),
  undeadAssassin:  closeStyle('twin',    0x20ffbc, 0x995dff, 1.68, 1.17, -0.82),

  trooper:         closeStyle('drill',   0xffa820, 0x8cfaff, 2.18, 0.88,  0.64),
  bulwark:         closeStyle('bash',    0x15cbff, 0xffb332, 1.27, 1.08,  0.23),
  sawbot:          closeStyle('saw',     0xff641a, 0xffeb46, 1.61, 1.08,  0.20),
  walker:          closeStyle('bolt',    0xffac24, 0x35edff, 1.54, 0.84, -0.59),
  machineAssassin: closeStyle('piston',  0x17eeff, 0xff711b, 1.83, 1.01),

  militia:         closeStyle('fork',    0xffbb37, 0xff8725, 1.83, 1.05),
  pikeman:         closeStyle('spear',   0x72dfff, 0xffcd38, 2.63, 1.13),
  falcon:          closeStyle('dive',    0xffe144, 0xf58b21, 1.66, 0.65,  0.66),
  swordsman:       closeStyle('slice',   0xffcf26, 0x66d8ff, 1.89, 1.19, -0.77),
  cavalry:         closeStyle('lance',   0xff9321, 0xffeb63, 2.34, 1.54),
  kingdomAssassin: closeStyle('twin',    0xffc426, 0x5aeaff, 1.57, 1.16,  0.68),

  plantUnit0:      closeStyle('root',    0xb6ff29, 0xffbc21, 1.16, 0.52,  0.64),
  plantUnit2:      closeStyle('bash',    0xadf529, 0xfbae38, 1.23, 0.92, -0.41),
  plantUnit4:      closeStyle('vine',    0x56ff49, 0xff5181, 2.84, 1.14,  0.27),
  plantUnit6:      closeStyle('root',    0x5bee4e, 0xffbe24, 1.42, 0.60, -0.45),
  plantUnit8:      closeStyle('bite',    0xff3774, 0xc4fc21, 1.44, 1.49),
  plantAssassin:   closeStyle('rake',    0xfe5187, 0x93ff52, 1.61, 1.23,  0.73),

  monsterUnit0:    closeStyle('powder',  0xff5716, 0xffd524, 1.37, 0.78,  0.58),
  monsterUnit2:    closeStyle('cleave',  0xff4b16, 0xffcf4a, 1.73, 0.83, -0.83),
  monsterUnit3:    closeStyle('dive',    0xfe3061, 0xff952b, 1.41, 0.76, -0.78),
  monsterUnit4:    closeStyle('hammer',  0xff7524, 0xffc223, 1.65, 0.73, -0.38),
  monsterUnit6:    closeStyle('rake',    0xf83a38, 0xffbc65, 1.66, 1.31,  0.81),
  monsterUnit7:    closeStyle('quake',   0xffb043, 0xff5428, 1.73, 0.57,  0.34),
  monsterAssassin: closeStyle('rake',    0xf62269, 0xff993c, 1.74, 1.14, -0.92),

  alienUnit0:      closeStyle('pulse',   0x29eafa, 0xad57ff, 1.65, 1.00),
  alienUnit2:      closeStyle('bash',    0x67baff, 0x9a54ff, 1.41, 0.98,  0.05),
  alienUnit4:      closeStyle('slice',   0xad53ff, 0x37fbff, 1.93, 1.33, -1.01),
  alienUnit7:      closeStyle('bolt',    0x9562ff, 0x34ebff, 1.54, 0.89,  0.20),
  alienAssassin:   closeStyle('twin',    0xad42ff, 0x29ffff, 1.79, 1.24, -0.51),

  deepUnit0:       closeStyle('pincer',  0xff6422, 0xffdb4a, 1.29, 0.86),
  deepUnit2:       closeStyle('twin',    0x1cc2ff, 0x34ffdf, 1.77, 1.14,  0.84),
  deepUnit5:       closeStyle('bash',    0x1bffa0, 0xffcc46, 1.36, 0.90, -0.06),
  deepUnit7:       closeStyle('bite',    0xae50ff, 0x27ffc7, 1.49, 1.07),
  deepUnit10:      closeStyle('twin',    0x733cff, 0x24ffc4, 1.74, 0.93,  0.53),

  dragonUnit0:     closeStyle('bite',    0xff9429, 0xffd958, 1.73, 0.94),
  dragonUnit2:     closeStyle('fork',    0xff4016, 0xffc136, 2.69, 1.08),
  dragonUnit4:     closeStyle('rake',    0x8fff34, 0x25ffd5, 1.71, 1.18, -0.48),
  dragonUnit5:     closeStyle('lava',    0xff4016, 0xffbc21, 1.64, 0.56,  0.42),
  dragonUnit7:     closeStyle('lava',    0xf42154, 0xaf65ff, 1.85, 0.85, -0.81),
  dragonUnit10:    closeStyle('rake',    0xb846ff, 0xff4ee6, 1.63, 1.15,  0.62),
};

export function drawCloseFx(scene, unit, x, y, z, angle, phase, seed, detail) {
  const style = CLOSE_STYLES[unit.model];
  if (!style || unit.shot || unit.level === 3 || !(phase > 0 && phase < 1.3)) return;
  const { kind, rim, spark, reach, height, slope } = style;
  const peak = contactTicks(unit) / swingTicks(unit);
  const heavy = kind === 'quake' || kind === 'lava' || kind === 'bolt' || kind === 'root';
  const age = (phase - peak) / (heavy ? 0.70 : 0.52);
  if (age >= 1) return;
  const wind = Math.min(1, phase / peak);
  const after = Math.max(0, age);
  const power = wind * (1 - after * after);
  const flash = wind ** 5 * Math.max(0, 1 - 2.45 * after);
  const s = unit.size;
  const { renderer } = scene;
  // 몸을 돌린 각도는 이미 모델에 들어 있다. 궤적은 공격 대상 쪽을 중심으로 한 번만 돈다.
  const yaw = angle - meleePose(unit.model, phase).turn;
  const sn = Math.sin(yaw) * s, cs = Math.cos(yaw) * s;
  const h = height + (unit.flying ? Math.max(0, y) * 0.33 : y * 0.72) / s;
  const cx = x + sn * reach, cz = z + cs * reach;
  const full = detail >= 2;
  const twist = (seed % 23) * 0.27318;
  // 굵은 색 띠의 흰 심지는 카메라 쪽으로 띄워 어느 진영에서도 겹쳐 보이게 한다.
  function stroke(u, v, w, a, b, c, width, color, core = false) {
    if (width < 0.015) return;
    const x0 = x + cs*u + sn*w, z0 = z + cs*w - sn*u;
    const x1 = x + cs*a + sn*c, z1 = z + cs*c - sn*a;
    const W = width*s, y0 = Math.max(0.085, v*s), y1 = Math.max(0.085, b*s);
    scene.drawLine(x0, y0, z0, x1, y1, z1, W, color, 1);
    if (core && detail) {
      const up = 0.49*W, front = 0.41*W;
      scene.drawLine(x0, y0+up, z0+front, x1, y1+up, z1+front, W*0.37, CLOSE_CORE, 1);
    }
  }

  // 바닥의 빛은 접촉 직후에만 켠다. 표적이나 범위 표시와 같은 테두리는 쓰지 않는다.
  if (flash > 0.07) {
    const radius = (heavy ? 3.38 : 2.51) * s;
    renderer.mark('glow', cx, cz, radius, radius, ...rim, flash * 0.37);
    if (detail) renderer.light(cx, Math.max(0, h-0.54)*s, cz, yaw, 0.71*s, 1.63*s, 0.71*s, ...spark, flash*0.65);
  }
  if (detail && age > -0.07 && age < 0.91) {
    // 같은 칸의 병사도 불티가 제각기 다른 방향으로 튄다. 프레임 간에는 같은 궤적을 따라간다.
    const t = (age + 0.07) / 0.98, count = full ? 5 : 3;
    for (let i = 0; i < count; i++) {
      const a = twist + i * 2.4, r = (0.21 + 1.23*t) * s;
      const size = (1-t) * s * (i % 2 ? 0.10 : 0.15);
      const up = h + t * (1.8 + (i%3)*0.7 - t*2.5);
      renderer.cube(cx + Math.cos(a)*r, Math.max(0.12, up)*s, cz + Math.sin(a)*r,
        a+after*5, (i+1)*0.8+t*4, size, size, size*(i%2 ? 3.1 : 1.56), ...(i ? spark : CLOSE_CORE), 1);
    }
  }

  if (kind === 'drill' || kind === 'pulse') {
    // 드릴은 몸 오른쪽에서 전진하며 나선을 그리고, 양 손목에서 나온 고리는 정면에서 합쳐진다.
    const drill = kind === 'drill', steps = full ? 9 : 6;
    const radius = drill ? 0.43 * power : 0.32 + 0.52 * wind + 0.37 * after;
    const offset = drill ? slope : 0;
    const end = reach - 0.44 * (1-wind) + 0.38 * after;
    if (!drill) for (const d of CLOSE_PAIR) {
      stroke(d*0.57,h,0.85, d*0.15,h,end,0.19*power,rim,true);
    }
    for (let i=0; i<steps; i++) {
      const t=i/steps, next=(i+1)/steps, arc=drill ? 9.42 : Math.PI*2;
      const a=arc*t+phase*10, b=arc*next+phase*10;
      const r=drill ? radius*(1-0.8*t) : radius, r2=drill ? radius*(1-0.8*next) : radius;
      stroke(offset+r*Math.cos(a), h+r*Math.sin(a), drill ? end-1.25*(1-t) : end,
        offset+r2*Math.cos(b), h+r2*Math.sin(b), drill ? end-1.25*(1-next) : end,
        0.142*power, i%3 ? rim : spark);
    }
    return;
  }

  if (kind === 'slice' || kind === 'twin' || kind === 'vine' || kind === 'saw') {
    // 검 끝부터 펼쳐지는 부채꼴. 쌍검은 두 번째 날이 조금 늦게 역방향으로 교차한다.
    const twin = kind === 'twin', vine = kind === 'vine', saw = kind === 'saw';
    const steps = twin ? (full ? 4 : detail ? 3 : 2) : full ? 7 : detail ? 5 : 4;
    for (let hand = 0; hand < (twin ? 2 : 1); hand++) {
      const dir = (slope < 0 ? -1 : 1) * (hand ? -1 : 1);
      const end = Math.max(0, Math.min(1, 0.69*wind + 1.23*after - 0.15*hand));
      const start = Math.max(0, after*after - 0.14*hand);
      if (end <= start) continue;
      const arc = saw ? 4.52 : 2.32;
      const radius = reach + 0.28*after;
      let ax, ay, az;
      for (let i = 0; i <= steps; i++) {
        const t = start + (end-start)*i/steps;
        const a = (0.5-t)*arc;
        const u = dir*Math.sin(a)*(saw ? 0.82 : vine ? 1.07 : radius*0.85);
        const v = h + Math.sin(a)*Math.abs(slope) + (saw ? 0.31*Math.cos(a) : 0);
        const w = saw ? 0.91+0.77*Math.cos(a)
          : vine ? radius*wind*(0.62+0.38*Math.cos(a)) : radius*Math.cos(a);
        if (i > 0) {
          const width = (twin ? 0.23 : 0.31)*power*Math.sin((i-0.5)*Math.PI/steps);
          stroke(ax,ay,az, u,v,w, width, hand ? spark : rim, full || (i>1 && i<steps));
          if (full && (vine || saw) && i%2 === 0) {
            stroke(u,v,w, u*1.14,v+0.24,w+0.31, 0.13*power,spark);
          }
        }
        ax = u; ay = v; az = w;
      }
    }
    return;
  }

  if (kind === 'spear' || kind === 'lance' || kind === 'fork' || kind === 'piston') {
    // 장창의 심지가 먼저 파고들고 양옆의 가는 속도선이 뒤따른다.
    const fork = kind === 'fork', paired = kind === 'piston';
    const tip = 0.68+(reach-0.68)*wind*wind + 0.38*after;
    const tail = 0.34 + (tip-0.44)*after;
    const offset = kind === 'lance' ? 0.39 : paired ? 0 : 0.24;
    if (!paired) stroke(offset,h+0.04,tail, 0,h,tip, 0.235*power,rim,true);
    for (const d of CLOSE_PAIR) {
      if (paired || fork) {
        const gap = paired ? 0.43 : 0.28;
        stroke(d*gap,h,tail, d*gap*0.82,h,tip-0.13, 0.175*power,paired?rim:spark,true);
      } else {
        stroke(0,h,tip, d*0.37*wind,h+0.08,tip-0.57*wind, 0.14*power,spark,true);
      }
      if (!detail) continue;
      const wing = d*(0.37+0.52*after);
      stroke(wing,h-0.26,tail-0.22, wing*0.65,h-0.16,tip-0.38, 0.087*power,spark);
      if (full) {
        stroke(wing,h+0.28,tail, wing*0.82,h+0.26,tip-0.13, 0.079*power,rim);
        stroke(0,h,tip, wing*1.51,h+d*0.65,tip+0.25, 0.14*flash,CLOSE_CORE);
      }
    }
    return;
  }

  if (kind === 'bite' || kind === 'fang' || kind === 'pincer') {
    // 맞물리는 위아래 턱과 이빨. 게의 집게만 같은 동작을 좌우로 펼친다.
    const claw = kind === 'pincer';
    const gap = 0.15 + 0.69*(1-wind**3) + after*0.29;
    const tip = reach + 0.29*wind - 0.32*after;
    const wide = unit.model === 'deepUnit7' ? 0.97 : kind === 'fang' ? 0.49 : 0.77;
    for (const d of CLOSE_PAIR) {
      for (const sign of CLOSE_PAIR) {
        const u = wide*sign, v = gap*d;
        if (claw) stroke(v,h,tip, v*1.36,h+u*0.67,tip-0.52, 0.21*power,rim,full);
        else stroke(0,h+v,tip, u,h+v*1.24,tip-0.46, 0.21*power,rim,full);
      }
      if (!detail) continue;
      const count = full && kind !== 'fang' ? 4 : 2;
      for (let j=0; j<count; j++) {
        const u = (2*(j+0.5)/count-1)*wide;
        const v = gap*d, w = tip-0.46*Math.abs(u)/wide;
        const fang = Math.min(gap+0.05, (kind==='fang' ? 0.65 : 0.46)*wind);
        if (claw) stroke(v,h+u*0.67,w, v-d*fang,h+u*0.56,w+0.12, 0.113*power,CLOSE_CORE);
        else stroke(u,h+v,w, u*0.84,h+v-d*fang,w+0.17, 0.129*power,CLOSE_CORE);
      }
    }
    return;
  }

  if (kind === 'bash') {
    // 방패 가장자리에서 바깥으로 벌어지는 충격파. 전면에만 잠깐 남는다.
    const tip = reach*wind + after*0.57;
    const extent = 0.72 + 0.48*after;
    for (const d of CLOSE_PAIR) {
      const u = d*extent;
      stroke(0,h+0.67,tip, u,h+slope*u,tip-0.29, 0.21*power,rim,true);
      stroke(0,h-0.65,tip, u,h+slope*u,tip-0.29, 0.18*power,rim,full);
      if (detail) stroke(u,h+slope*u,tip-0.29, u*0.48,h,tip-0.86, 0.16*power,spark);
      if (full) {
        stroke(0,h+0.41,tip+0.07, u*0.66,h,tip-0.12, 0.12*power,spark);
        stroke(0,h-0.36,tip+0.07, u*0.66,h,tip-0.12, 0.09*power,spark);
      }
    }
    return;
  }

  if (kind === 'rake' || kind === 'dive') {
    // 세 발톱은 길이와 시작점이 서로 다르다. 급강하는 높은 곳에서 아래로 할퀸다.
    const dive = kind === 'dive';
    const top = dive ? 1.47+Math.max(0,y/s)*0.7 : 1.04;
    const end = Math.min(1,wind*0.76+after), start = after**1.7;
    for (let i=-1; i<=1; i++) {
      const off = i*0.35;
      const cut = (i===0 ? 1 : 0.84);
      const ax = off+slope*(1-2*start), bx = off+slope*(1-2*end);
      const ay = h+top*(1-1.84*start)*cut, by = h+top*(1-1.84*end)*cut;
      const az = reach-(dive?1.27:0.64)*(1-start), bz = reach+0.27*end;
      if (!detail) stroke(ax,ay,az, bx,by,bz, 0.19*power,i ? rim : CLOSE_CORE);
      else {
        const mx = (ax+bx)*0.5, my = (ay+by)*0.5, mz = (az+bz)*0.5+0.33;
        stroke(ax,ay,az, mx,my,mz, 0.195*power,rim,full);
        stroke(mx,my,mz, bx,by,bz, 0.15*power,i ? rim : spark,true);
      }
    }
    return;
  }

  // 강타는 내리찍는 궤적을 그린 다음 명중점에서 짧은 번개와 파편을 터뜨린다.
  const electric = kind === 'bolt', fire = kind === 'lava';
  const descent = wind*wind;
  const width = power * Math.max(0,1-after*1.63);
  let ax = slope, ay = h+1.67+0.51*wind, az = electric ? reach-0.12 : 0.17;
  const steps = full ? 4 : detail ? 3 : 2;
  for (let j=1; j<=steps; j++) {
    const t = j/steps, bend = (j%2 ? 1 : -1)*(1-t);
    const u = electric ? bend*0.72 : slope*(1-t)*(kind==='cleave'?1.72:1);
    const v = h + (1-t*t*descent)*1.74 + (1-t)*0.4;
    const w = electric ? reach-0.29*bend : 0.17+(reach-0.17)*Math.sin(t*1.89)*wind;
    stroke(ax,ay,az, u,v,w, (0.16+0.19*t)*width,rim,true);
    ax=u; ay=v; az=w;
  }
  if (age < -0.06) return;
  if (kind === 'powder') {
    const size = (0.56+Math.sqrt(after)*1.39)*power;
    renderer.flare?.(cx,h*s,cz,size*2.25*s,size*1.44*s,twist,spark,power);
    renderer.mark('ring',cx,cz,size*2.5*s,size*2.5*s,...rim,power*0.82);
  }
  const count = full ? 4 : 2;
  for (let j=0; j<count; j++) {
    const a = twist + j*2*Math.PI/count;
    const r = (0.39 + Math.sqrt(after)) * (heavy ? 1.12 : 0.88);
    const u = r*Math.sin(a), w = r*Math.cos(a);
    const lift = fire ? 1.99 : kind==='root' ? 1.5 : electric ? 1.21 : 0.66;
    const v = lift*(0.42+Math.sin(Math.PI*after)*0.78);
    const color = j%2 ? spark : rim;
    if (!detail) stroke(0,h,reach, u,v,reach+w, 0.23*power,color);
    else {
      const mid = u*0.69 + 0.23*w, far = reach+w*0.68-u*0.22;
      stroke(0,h,reach, mid,0.13,far, 0.21*power,color);
      stroke(mid,0.13,far, u,v,reach+w, 0.14*power,color);
    }
  }
}
