import { drawLegendSkill } from './legend-skills.js';
import { UNITS } from '../rules/data.js';
import { FIELD_MODEL_SIZE } from '../rules/field-size.js';
import { shotHeight } from './ranged.js';
import { drawLegendMelee } from './legend-melee.js';

// 일어난 해골병은 해골병사와 모델을 공유하므로 원래 소환 크기를 유지한다.
export const FIELD_UNITS = UNITS.map(unit => {
  const size = unit.building ? FIELD_MODEL_SIZE[unit.model] : undefined;
  return size === undefined ? unit : { ...unit, size };
});

const LEGEND_FX = {
  deepUnit9: [[0.09,0.89,1],[0.8,0.4,1]],
  dragonUnit9: [[1,0.26,0.04],[1,0.87,0.29]],
  knight:       [[0.12, 1, 0.84], [0.56, 0.23, 1]],
  titan:        [[0.13, 0.69, 1], [0.86, 0.97, 1]],
  paladin:      [[1, 0.68, 0.08], [1, 1, 0.76]],
  plantUnit9:   [[0.06, 0.92, 0.55], [0.73, 1, 0.34]],
  monsterUnit9: [[1, 0.16, 0.035], [1, 0.69, 0.1]],
  alienUnit9:   [[0.81, 0.25, 1], [0.27, 0.97, 1]],
};

// 사격 직후의 형상은 현재 표적을 향한다. 표적이 사라진 동안에도 불길은 원래 방향으로 이어진다.
function legendVolley(r, unit, x, y, z, angle, phase, time, tint, core, detail, battle, id) {
  const dragon = unit.model === 'dragonUnit9';
  const mothership = unit.model === 'alienUnit9';
  const target = battle?.target[id];
  const locked = target >= 0 && battle.id[target] === battle.targetId[id];
  const s = unit.size;
  const sn=Math.sin(angle), cs=Math.cos(angle);
  const reach=(dragon ? 2.08 : mothership ? 0.08 : 0.88)*s;
  const px=x+sn*reach, pz=z+cs*reach;
  const py=y+(dragon ? 1.83*s : shotHeight(unit));
  const fade = (1-phase*phase)*Math.min(1,0.27+phase*8);
  const glow = s*fade;
  if (dragon) {
    // 세 갈래 불줄기와 금빛 심이 고룡의 입 앞에서 시작해 착탄점을 감싼다.
    const tx = locked ? battle.x[target] : x+sn*unit.range;
    const tz = locked ? battle.y[target] : z+cs*unit.range;
    const ty = locked ? FIELD_UNITS[battle.type[target]].size*0.82 + (battle.airborne[target] ? 1.85 : 0) : 1.33;
    const progress=Math.min(1,0.19+phase*2.6);
    const tail=Math.max(0,(phase-0.55)/0.45);
    const strands=1+detail*2;
    for (let j=0; j<strands; j++) {
      const a=time*10+j*2.4;
      const off=j ? s*(0.31+j*0.066)*fade : 0;
      const length=progress*(1-0.028*j);
      const dx=(tx-px)*length+Math.cos(a)*cs*off;
      const dy=(ty-py)*length+Math.sin(a)*off;
      const dz=(tz-pz)*length-Math.cos(a)*sn*off;
      const w=glow*(j ? 0.24 : 0.39);
      const t=0.5+0.5*tail;
      r.cube(px+dx*t,py+dy*t,pz+dz*t,Math.atan2(dx,dz),-Math.atan2(dy,Math.hypot(dx,dz)),
        w,w,(1-tail)*Math.hypot(dx,dy,dz),...(j ? tint : core),1);
      if (detail && j) r.cube(px+dx,py+dy,pz+dz,a,a*1.7,w*1.47,w*1.47,w*1.47,...(j%2 ? tint : core),1);
    }
    if (phase>0.21) {
      r.light(tx,0,tz,angle,2.19,5.37*fade,2.19,...tint,0.62*fade);
      r.mark('ring',tx,tz,phase*7,phase*7,...core,fade*0.8);
    }
    return;
  }
  // 광선의 궤도는 rays.js가 맡는다. 타이탄의 발사구에는 수직으로 도는 전극을,
  // 모선에는 기체를 중심으로 펼쳐지는 수평 회전판을 그린다.
  const n=3+detail*2;
  const radius=s*(0.74+1.17*Math.sqrt(phase));
  for (let i=0;i<n;i++) {
    const a=i*Math.PI*2/n+phase*(mothership ? -2.6 : 1.74);
    const u=Math.cos(a)*radius, v=Math.sin(a)*radius;
    const cx=mothership ? px+u : px+cs*u;
    const cy=mothership ? py+0.17+phase : py+v;
    const cz=mothership ? pz+v : pz-sn*u;
    const w=glow*0.17;
    r.cube(cx,cy,cz,mothership ? -a : angle, mothership ? 0 : -a, w*1.46,w,glow*0.7,...(i%2 ? tint : core),1);
    if (detail === 2 && i%2) r.light(cx,0,cz,a,0.72,cy+1,0.72,...tint,0.43*fade);
  }
}

export function drawLegendUnit(renderer, unit, x, y, z, angle, phase, time, side, charge, scene, battle, id) {
  const s=unit.size, [tint,core]=LEGEND_FX[unit.model];
  const pulse=0.5+0.5*Math.sin(time*3.2);
  const quality=scene?.detail ?? 2;
  renderer.mark('glow',x,z,3.31*s,3.31*s,...tint,0.17+0.06*pulse);
  renderer.mark('ring',x,z,2.06*s,2.06*s,...tint,0.43+0.15*pulse);
  const striking = phase >= 0 && phase < 1;
  if (!striking && !(charge > 0)) return;
  const effects=scene?.legendEffects;
  const order=effects ? effects.attacks++ : 0;
  const detail=order < 4+quality*7 ? quality : order < 12+quality*8 ? 0 : -1;
  if (detail < 0) {
    const radius=s*(2+phase*1.26);
    if (striking) renderer.mark('ring',x,z,radius,radius,...core,0.7*(1-phase));
    return;
  }
  if (striking && unit.shot) {
    if (battle && phase < 0.5 && effects) {
      // 발동 지점이 같은 사건에만 조준값을 연결한다. 전투 규칙의 객체에는 쓰지 않는다.
      const event=effects.active.find(a=>a.model===unit.model && a.angle===undefined &&
        (a.x-battle.x[id])**2+(a.z-battle.y[id])**2<0.8);
      if (event) {
        const t=battle.target[id];
        const locked=t>=0 && battle.id[t]===battle.targetId[id];
        event.angle=locked ? Math.atan2(battle.x[t]-battle.x[id],battle.y[t]-battle.y[id]) : angle;
        if (locked && unit.model==='dragonUnit9') {
          event.toX=battle.x[t];
          event.toZ=battle.y[t];
        }
      }
    }
    legendVolley(renderer,unit,x,y,z,angle,phase,time,tint,core,detail,battle,id);
  } else if (striking) {
    drawLegendMelee(renderer,unit,x,y,z,angle,s,phase,time,side,detail);
  }
  if (!(charge > 0)) return;
  const dragon=unit.model==='dragonUnit9';
  const reach=dragon ? 2.09 : unit.model==='alienUnit9' ? 0.12 : 0.78;
  const sin=Math.sin(angle), cos=Math.cos(angle);
  const px=x+sin*s*reach, pz=z+cos*s*reach;
  const py=y+(dragon ? 1.83*s : unit.shot ? shotHeight(unit) : 1.22*s);
  const radius=s*(0.09+0.39*charge);
  renderer.cube(px,py,pz,time*9,0.72,radius,radius,radius,...core,1);
  const n=2+detail*2;
  for (let i=0; i<n; i++) {
    const a=Math.PI*2*i/n+time*5, orbit=(1.52-charge*1.17)*s;
    const lateral=Math.cos(a)*orbit;
    renderer.cube(px+cos*lateral,py+Math.sin(a)*orbit*0.7,pz-sin*lateral,
      angle,a,radius*0.34,radius*0.34,radius*0.83,...tint,1);
  }
}

// 실제 사건으로만 연출을 시작한다. 피해량·회복과 사거리 계산은 전투 시뮬레이션에 남긴다.
export class LegendEffects {
  constructor() {
    this.active=[];
    this.fired=[];
    this.attacks=0;
  }
  read(events, clock) {
    this.fired.length=0;
    for (const e of events ?? []) {
      if (e.kind!=='skill' && e.kind!=='guard' && !(e.kind==='heal' && e.empowered)) continue;
      const u=FIELD_UNITS[e.type];
      if (u?.level!==3) continue;
      if (u.shot) this.fired.push(e);
      // 포위된 수호자가 여러 발을 연속으로 맞을 때는 한 번의 보호막만 유지한다.
      const guard=e.kind==='guard';
      if (this.active.length>=24 || this.active.some(a=>a.model===u.model &&
          clock-a.at < (guard ? 0.91 : 0.49) && (a.x-e.x)**2+(a.z-e.y)**2 < 9)) continue;
      this.active.push({ model:u.model, x:e.x, z:e.y, at:clock,
        life:guard ? 0.94 : u.model==='dragonUnit9' ? 1.58 : u.model==='deepUnit9' ? 1.42 : 1.09 });
    }
  }
  empowered(shot) {
    return this.fired.some(e=>e.type===shot.type && e.x===shot.x0 && e.y===shot.y0);
  }
  draw(scene) {
    const {renderer,clock,detail=2}=scene;
    this.attacks=0;
    let kept=0, shown=0;
    for (const a of this.active) {
      const p=(clock-a.at)/a.life;
      if (p>=1) continue;
      this.active[kept++]=a;
      if (p<0 || (renderer.visible && !renderer.visible(a.x,a.z))) continue;
      // 복잡한 연출은 동시에 최대 네 개. 늦게 시작한 연출의 품질이 도중에 튀지 않게 기록한다.
      const allowance=shown<2+detail ? detail : shown<2+detail*3 ? 0 : -1;
      a.quality ??= allowance;
      shown++;
      const [tint,core]=LEGEND_FX[a.model];
      drawLegendSkill(scene,a,p,Math.min(allowance,a.quality),tint,core);
    }
    this.active.length=kept;
  }
}
