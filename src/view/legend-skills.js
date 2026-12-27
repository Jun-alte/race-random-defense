// 사건의 좌표와 흘러간 시간만으로 그린다. 넓게 퍼지는 잔광은 공격 범위 표시가 아니다.
const LEGEND_TAU = Math.PI * 2;
const DAWN = [1, 0.94, 0.71];
const FOAM = [0.85, 1, 1];
const ABYSS = [0.09, 0.055, 0.29];
const OBSIDIAN = [0.22, 0.05, 0.12];
const GROWTH = [0.045, 0.37, 0.24];

function crestWave(t) {
  return t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI * t);
}

// 심연의 난타. 안으로 흐르는 파도에서 솟은 촉수가 정점을 넘어서며 한 점으로 감긴다.
function maelstrom({ r, line, x, z, p, wave, size, detail, tint, core }) {
  const spin = p * 2.6;
  r.mark('disc', x, z, size*1.68, size*1.68, ...ABYSS, 0.88*wave);
  for (let j = 0; j <= detail; j++) {
    const phase = (p*1.35 + j/3) % 1;
    const w = 2 + (1-phase) * size * 1.85;
    r.mark('ring', x, z, w, w, ...(j === 1 ? core : tint), 0.51*wave*Math.sin(phase*Math.PI));
  }
  const arms = 2 + detail*2, pieces = 4 + detail*2;
  for (let i = 0; i < arms; i++) {
    const a = i * LEGEND_TAU / arms + spin * 0.39;
    const lift = wave * (i%2 ? 0.71 : 1);
    const reach = size * (0.51 + 0.18 * Math.sin(i*13 + p*4));
    let ax = x + Math.sin(a)*reach, az = z + Math.cos(a)*reach, ay = 0.02;
    r.light(ax, 0, az, a, 1.82, 7.4*lift, 1.81, ...tint, 0.66*wave);
    for (let j = 1; j <= pieces; j++) {
      const t = j / pieces;
      const theta = a + 1.25*t + 1.35*t*t*p;
      const reachAt = reach*(1-t*t*0.93) + 0.88*t;
      const bx = x + Math.sin(theta)*reachAt, bz = z + Math.cos(theta)*reachAt;
      const by = (Math.sin(t*2.7)*8.8 + Math.sin(t*6+spin)*0.54)*lift;
      const w = (0.96-0.7*t)*wave;
      line(ax, ay, az, bx, by, bz, w, j === pieces ? tint : ABYSS, j === pieces ? 1 : 0.46);
      // 안쪽 흡반은 빛나고, 촉수의 가장 높은 부분에서 물줄기가 흘러내린다.
      if (j%2 || detail === 2) {
        const side = (reachAt - w*0.54);
        r.cube(x + Math.sin(theta)*side, by+w*0.19, z + Math.cos(theta)*side,
          theta, t, w*0.69, w*0.52, w*0.55, ...(j%2 ? tint : core), 1);
      }
      if (detail && j === pieces/2) {
        r.light(bx, 0, bz, theta, 0.84, by+1, 1.12, ...tint, 0.58*wave);
        const f = (p*2.45 + i*0.33)%1;
        line(bx, by*(1-f), bz, bx+0.24, by*Math.max(0, 0.61-f), bz-0.19, 0.17*wave, FOAM, 1);
      }
      ax=bx; ay=by; az=bz;
    }
    if (detail) {
      const b = a + 0.61;
      const side = size*(0.69+0.23*p);
      const h = (2+4*Math.sin(i*3.4+p*6)**2)*wave;
      const sx=x+Math.sin(b)*side, sz=z+Math.cos(b)*side;
      r.light(sx, 0, sz, b, 1.9, h*1.6, 0.89, ...tint, 0.45*wave);
      line(sx,h,sz,sx+Math.cos(b)*1.2,h+0.52,sz-Math.sin(b)*1.2,0.29*wave,FOAM,1);
    }
  }
}

// 작열하는 숨결. 목표에서부터 먼 곳으로 불비가 번진다. 착탄한 유성의 잔광만 지상에 남긴다.
function inferno({ r, line, x, z, p, wave, size, detail, tint, core, angle }) {
  const sn = Math.sin(angle), cs = Math.cos(angle);
  const count = 4 + detail*6;
  for (let i=0; i<count; i++) {
    const a = i*2.39996 + angle;
    const reach = size * Math.sqrt(i/count);
    const mx = x+Math.sin(a)*reach, mz = z+Math.cos(a)*reach;
    const t = (p-0.47*i/count) / 0.51;
    if (t < 0 || t >= 1) continue;
    const k = i === 0 ? 1.66 : 0.63 + 0.35*Math.cos(i*2.42)**2;
    const flight = Math.max(0, 1-t/0.53);
    const fire = k * crestWave(t);
    const h = flight*(13+4*Math.cos(a));
    const bx = mx-sn*h*0.53, bz = mz-cs*h*0.53;
    const tail = Math.min(1, Math.max(0, (0.69-t)*6)) * fire;
    if (tail > 0) {
      line(bx, h, bz, bx-sn*4.3*tail, h+8*tail, bz-cs*4.3*tail, 0.68*tail, tint, 1);
      line(bx, h, bz, bx-sn*2*tail, h+4*tail, bz-cs*2*tail, 0.8*tail, core, 1);
      r.cube(bx, h+0.43, bz, a+p*8, 0.76, fire, fire*1.19, fire, ...DAWN, 1);
    }
    const impact = crestWave((t-0.44)/0.56);
    if (!impact) continue;
    const w = (2 + 7*(t-0.44))*k;
    r.mark('ring',mx,mz,w,w,...core,impact*0.83);
    r.light(mx,0,mz,a,2.69*k,9.8*fire,2.69*k,...tint,0.89*impact);
    for (let j=0; j<detail; j++) {
      const u = a+j*Math.PI;
      line(mx,0.13,mz,mx+Math.sin(u)*w*0.58,impact*(2+j),mz+Math.cos(u)*w*0.58,0.47*fire,j ? core : tint,1);
    }
  }
  // 두 갈래로 치솟는 불꽃의 날개
  for (let d=-1; d<=1; d+=2) {
    for(let j=0; j<=detail+1; j++) {
      const u = (2.1+j*1.47)*d*wave, v = 1.5+j;
      line(x+cs*u*0.6,0.2,z-sn*u*0.6, x+cs*u*1.56-sn*v,(9.6-j*1.44)*wave,z-sn*u*1.56-cs*v,
        (0.49-j*0.08)*wave,j%2 ? core : tint,1);
    }
  }
}

// 죽음의 선고. 두 대검이 교차해 꽂히고 균열을 따라 영혼이 떠오른다.
function verdict({ r, line, x, z, p, wave, size, detail, tint, core }) {
  const cut = Math.min(1,p*2.8);
  for (let d=-1; d<=1; d+=2) {
    const h = 10.6*(1-cut)**2 + 0.23;
    const w = 0.82*wave, dx = d*(2.91+2.55*cut);
    line(x-dx,h,z+1,x+dx,h+10.8,z-1,w,core,1);
    line(x-dx,h,z+1.4,x+dx,h+10.8,z-0.6,w*0.49,tint,1);
    line(x+dx*0.08,h+9.8,z-0.36,x+dx*0.88,h+6.2,z-0.36,w*0.88,tint,1);
    if (detail) {
      r.cube(x+dx,h+10.8,z-1,p*3,0.83,w*1.21,w*1.21,w*1.21,...FOAM,1);
      line(x-size,0.16,z-size*d*0.52,x+size,0.16,z+size*d*0.52,0.23*wave,core,1);
    }
  }
  const n = 4 + detail*4;
  for (let i=0; i<n; i++) {
    const a=i*LEGEND_TAU/n+p*1.35;
    const reach = 2.4 + size*(1-p)*(i%2 ? 0.63 : 1);
    const bx = x + Math.sin(a)*reach, bz = z+Math.cos(a)*reach;
    const h = (i%2 ? 4.85 : 7.26)*p;
    const w = 0.6*wave;
    r.cube(bx,h,bz,a,0.79,w,w*1.51,w,...tint,1);
    if (detail) line(bx,h,bz,bx-2*Math.cos(a),h*0.42,bz+2*Math.sin(a),0.34*w,core,1);
    if (detail === 2) r.light(bx,0,bz,a,0.8,h*1.54,0.8,...tint,0.37*wave);
  }
}

// 노심 과부하. 과전류가 회전하는 육각 레일의 각 전극 사이를 잇는다.
function overload({ r, line, x, z, p, wave, size, detail, tint, core }) {
  const n = detail ? 6 : 4;
  const theta = p*1.48;
  const h = 2.5+4.6*wave;
  const arm = size*0.57;
  r.light(x,0,z,theta,2.4,h*2.62,2.4,...tint,0.67*wave);
  for(let i=0; i<n; i++) {
    const a = theta+i*LEGEND_TAU/n, b=a+LEGEND_TAU/n;
    const sx = Math.sin(a), sz = Math.cos(a);
    const bx = x+sx*arm, bz=z+sz*arm;
    const w = wave*0.32;
    line(bx,h,bz,x+Math.sin(b)*arm,h,z+Math.cos(b)*arm,w*0.71,tint,1);
    r.cube(bx,h,bz,a,0.785,w*3.3,w*3.3,w*3.3,...core,1);
    r.light(bx,0,bz,a,1,h+2,1,...tint,0.6*wave);
    if (!detail) continue;
    const bend = Math.sin(i*6.89+p*21)*1.68;
    const mx = bx+sx*arm*0.32+sz*bend, mz=bz+sz*arm*0.32-sx*bend;
    const ex = x+sx*size, ez=z+sz*size;
    line(bx,h,bz,mx,h*0.51,mz,w,core,1);
    line(mx,h*0.51,mz,ex,0.1,ez,w*0.71,tint,1);
    r.mark('ring',ex,ez,2.67,2.67,...core,wave);
    if (detail===2) {
      line(bx,h,bz,bx-sx*1.85,h*0.73,bz-sz*1.85,w,core,1);
      line(bx-sx*1.85,h*0.73,bz-sz*1.85,x,2.3,z,w*0.68,tint,1);
      r.light(ex,0,ez,a,0.72,h*1.41,0.72,...tint,0.51*wave);
    }
  }
}

// 최후의 맹세. 십자가를 떠받치는 기둥에서 금색 아치가 하나씩 열린다.
function sanctuary({ r, line, x, z, p, wave, size, detail, tint, core }) {
  const n=4+detail*2, radius=size*0.52;
  const peak=5.8*wave;
  r.light(x,0,z,0,3.05,15*wave,3.05,...tint,0.44*wave);
  for (let i=0; i<n; i++) {
    const a = i*LEGEND_TAU/n;
    const sx=Math.sin(a), sz=Math.cos(a);
    const bx=x+sx*radius, bz=z+sz*radius;
    const h=peak*(i%2 ? 0.74 : 1);
    const w=0.23*wave;
    r.light(bx,0,bz,a,1.46,h*2.2,1.46,...tint,0.66*wave);
    r.cube(bx,h,bz,0,0,w,2.81*wave,w,...core,1);
    r.cube(bx,h+0.44*wave,bz,0,0,2.08*wave,w,w,...core,1);
    if (!detail) continue;
    for (const d of [-1,1]) {
      const b=a+d*Math.PI/n;
      line(bx,h,bz,x+Math.sin(b)*radius,peak*1.61,z+Math.cos(b)*radius,0.18*wave,tint,1);
    }
    line(bx,0.11,bz,x+sx*size,0.11,z+sz*size,0.19*wave,tint,1);
    if (detail===2) {
      const t=(p*1.33+i*0.62)%1;
      const reach=radius*(1.31+0.6*t);
      r.cube(x+sx*reach,t*7,z+sz*reach,a,0.78,0.32*wave,0.83*wave,0.32*wave,...DAWN,1);
    }
  }
}

// 나이테. 황록색 어린 잎이 뿌리 끝에서 자라나 보호막의 둥근 천장을 만든다.
function canopy({ r, line, x, z, p, wave, size, detail, tint, core }) {
  const n = 3+detail*2;
  for(let i=0; i<n; i++) {
    const a=i*LEGEND_TAU/n+p*0.24;
    const sx=Math.sin(a), sz=Math.cos(a);
    const h=(i%2 ? 7.4 : 9.7)*wave;
    const radius=size*(0.46+0.18*Math.sin(2*p));
    const bx=x+sx*radius, bz=z+sz*radius;
    const mx=bx+sz*1.35, mz=bz-sx*1.35;
    const tx=x+sx*radius*0.42, tz=z+sz*radius*0.42;
    const w=wave*0.59;
    line(x+sx*2,0.08,z+sz*2,bx,0.11,bz,w,GROWTH,0.45);
    line(bx,0.11,bz,mx,h*0.58,mz,w,GROWTH,0.58);
    line(mx,h*0.58,mz,tx,h,tz,w*0.54,tint,1);
    r.cube(tx,h,tz,a,0.7,w*1.88,w*0.49,w*4.72,...core,1);
    if (!detail) continue;
    r.light(bx,0,bz,a,1.37,h*1.38,1.37,...tint,0.49*wave);
    for (const d of [-1,1]) {
      const fx=mx+2.67*d*sz,fz=mz-2.67*d*sx;
      line(mx,h*0.58,mz,fx,h*0.79,fz,w*0.37,tint,1);
      r.cube(fx,h*0.79,fz,a+d*1.34,-0.47,w*1.66,w*0.41,w*3.51,...core,1);
    }
    if (detail===2) {
      const b=a+p*1.26;
      r.cube(x+size*Math.sin(b),h*(1-p),z+size*Math.cos(b),b,b*3,w,w*0.43,w*1.69,...core,1);
    }
  }
}

// 마왕의 위엄. 검붉은 현무암 기둥이 솟고 중심에서 바깥까지 용암이 갈라진다.
function caldera({ r, line, x, z, p, wave, size, detail, tint, core }) {
  const n=4+detail*3;
  r.mark('disc',x,z,size*1.47,size*1.47,...OBSIDIAN,wave*0.76);
  for(let i=0; i<n; i++) {
    const a=i*LEGEND_TAU/n;
    const sx=Math.sin(a), sz=Math.cos(a);
    const radius = size*(i%2 ? 0.78 : 0.46);
    const bx=x+sx*radius, bz=z+sz*radius;
    const mx=bx-sx*radius*0.51+sz*1.6, mz=bz-sz*radius*0.51-sx*1.6;
    const h=(i%2 ? 5.7 : 9.1)*wave;
    const w=1.34*wave;
    line(x,0.12,z,mx,0.13,mz,w*0.23,tint,1);
    line(mx,0.13,mz,bx,0.13,bz,w*0.18,core,1);
    line(bx,0,bz,bx+sx*1.73,h,bz+sz*1.73,w,OBSIDIAN,0.73);
    r.light(bx,0,bz,a,2.78,h*1.37,2.78,...tint,0.69*wave);
    if (!detail) continue;
    line(bx+sx*1.73,h,bz+sz*1.73,bx+sx*1.21,h*1.19,bz+sz*1.21,w*0.52,core,1);
    line(bx-sx*w*0.52,0,bz-sz*w*0.52,bx+sx*(1.73-w*0.52),h,bz+sz*(1.73-w*0.52),w*0.17,tint,1);
    r.cube(bx+sx,h*0.6,bz+sz,a,-0.24,w*1.11,w*0.31,w*1.11,...core,1);
    if (detail===2) {
      const t=(p*1.4+i*0.34)%1;
      r.cube(bx+sx*2.5*t,h+11*t*(1-t),bz+sz*2.5*t,a,p*7,w*0.39,w*0.52,w*0.43,...tint,1);
    }
  }
}

// 궤도 일제 사격. 상공의 삼각형 두 개가 역회전하며 내려온다.
function orbital({ r, line, x, z, p, wave, size, detail, tint, core }) {
  const h=2.2+11.7*(1-p)**2;
  for (let j=0; j<=detail; j++) {
    const radius=size*(0.81-0.26*j);
    const y=h+1.72*j;
    for (let i=0; i<3; i++) {
      const a=i*LEGEND_TAU/3 + (j%2 ? -1 : 1)*(p*2.48+0.44);
      const b=a+LEGEND_TAU/3;
      const bx=x+Math.sin(a)*radius,bz=z+Math.cos(a)*radius;
      const w=wave*(j ? 0.23 : 0.32);
      const color=j%2 ? core : tint;
      line(bx,y,bz,x+Math.sin(b)*radius,y,z+Math.cos(b)*radius,w,color,1);
      r.cube(bx,y,bz,a,0.78,w*4.4,w*4.4,w*4.4,...core,1);
      const strike = crestWave((p-0.065*(j*3+i))/0.48);
      if (!strike) continue;
      line(bx,y,bz,bx,0.1,bz,w*1.61*strike,core,1);
      r.light(bx,0,bz,a,1.69,y+7.65,1.69,...color,0.69*strike);
      r.mark('ring',bx,bz,3.84,3.84,...core,0.87*strike);
    }
  }
}

const LEGEND_CASTS = {
  deepUnit9: maelstrom, dragonUnit9: inferno, knight: verdict, titan: overload,
  paladin: sanctuary, plantUnit9: canopy, monsterUnit9: caldera, alienUnit9: orbital,
};

export function drawLegendSkill(scene, event, p, detail, tint, core) {
  const { renderer:r } = scene;
  const { model, angle = 0 } = event;
  const x=event.toX ?? event.x, z=event.toZ ?? event.z;
  const wave = Math.min(1,p*7) * Math.min(1,(1-p)*3.2);
  const size = (10+detail*6)*(0.28+0.72*(1-(1-p)**3));
  const focus = 4+4.8*Math.sin(p*Math.PI);
  r.mark('glow',x,z,focus,focus,...tint,0.31*wave);
  r.mark('ring',x,z,focus,focus,...core,0.77*wave);
  if (detail<0 || wave<0.01) return;
  const line=(ax,ay,az,bx,by,bz,w,c,g)=>scene.drawLine(ax,ay,az,bx,by,bz,w,c,g);
  const pulse=crestWave(p);
  r.mark('ring',x,z,size*2,size*2,...tint,pulse*0.24);
  if (detail>0) {
    const far=3+Math.sqrt(p)*(32+detail*15);
    r.mark('ring',x,z,far,far,...core,pulse*0.17);
  }
  LEGEND_CASTS[model]({r,line,x,z,p,wave,size,detail,tint,core,angle});
}
