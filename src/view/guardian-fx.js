// 모든 수호자 투사체는 전투 규칙의 발사·명중 시각을 그대로 사용한다.
// 양쪽 포신과 갈라지는 얼음 조각도 실제로는 표적 하나에 한 번만 맞는다.
const GUARDIAN_MUZZLE = {
  undead: 1, machine: 2.12, kingdom: 1.89, plant: 0.93,
  monster: 1.48, alien: 1.9, deep: 1.64, dragon: 2.16,
};
const GUARDIAN_SPARK = [1, 0.98, 0.8];

export function guardianScale(battle) {
  return battle.faceX ? 0.81 : 1.89;
}

export function drawGuardianShot(scene, guard, shot, p, endHeight, scale, angle) {
  const { renderer } = scene;
  const { color, race } = guard;
  const factor = scale / 1.89;
  const dx = shot.x1 - shot.x0, dz = shot.y1 - shot.y0;
  const along = Math.min(GUARDIAN_MUZZLE[race] * scale, Math.hypot(dx,dz) * 0.88);
  const a = Math.sin(angle), b = Math.cos(angle);
  const x0 = shot.x0 + along*a, z0 = shot.y0 + along*b, y0 = guard.height*scale;
  const x = x0 + (shot.x1-x0)*p, z = z0 + (shot.y1-z0)*p;
  const arc = Math.hypot(shot.x1-x0, shot.y1-z0)*guard.arc;
  const y = y0 + (endHeight-y0)*p + 4*arc*p*(1-p);
  const yaw = Math.atan2(shot.x1-x0, shot.y1-z0);
  const pitch = -Math.atan2(endHeight-y0+4*arc*(1-2*p), Math.hypot(shot.x1-x0, shot.y1-z0));
  const sx = Math.sin(yaw), cz = Math.cos(yaw);
  const line = (from, to, width, tint = color) => scene.drawLine(...from, ...to, width*factor, tint, 1);
  const point = (front, side = 0, up = 0) => {
    const f = front*Math.cos(pitch) + up*Math.sin(pitch);
    return [x+(f*sx+side*cz)*factor, y+(up*Math.cos(pitch)-front*Math.sin(pitch))*factor, z+(f*cz-side*sx)*factor];
  };
  const cube = (pos, size, tint, glow = 1) => {
    const r = size*factor;
    renderer.cube(...pos, yaw+7*p, pitch+4*p, r,r,r, ...tint, glow);
  };
  if (scene.fxMode) renderer.flare?.(x,y,z,2.38*factor,1.83*factor,0,color,0.92);
  switch (race) {
    case 'machine':
      for (const d of [-1,1]) {
        const side = d*0.92*scale;
        const origin = [x0+side*b,y0,z0-side*a];
        const head = [x+side*b*(1-p),y,z-side*a*(1-p)];
        line(origin,head,0.12);
        cube(head,0.48,GUARDIAN_SPARK);
      }
      break;
    case 'alien': {
      const start = [x0,y0,z0], tip = [x,y,z];
      line(start,tip,0.42);
      line(start,tip,0.17,[1,0.9,1]);
      for (let i=0; i<3; i++) {
        const turn = 15*p+2.094*i;
        cube(point(0,Math.sin(turn)*0.7,Math.cos(turn)*0.7),0.36,color);
      }
      break;
    }
    case 'kingdom':
      line(point(-2.5),point(0.56),0.22);
      for (const d of [-1,1]) line(point(-0.6,0.63*d),point(0.64),0.25);
      cube(point(0.23),0.38,GUARDIAN_SPARK);
      break;
    case 'plant':
      cube(point(0),0.95,[0.19,0.61,0.12],0);
      for (let i=0;i<6;i++) {
        const turn = 9*p+i*Math.PI/3;
        line(point(0),point(-0.42,Math.sin(turn),Math.cos(turn)),0.2);
      }
      cube(point(0.42),0.55,color);
      break;
    case 'monster':
      cube(point(0),1.25,[0.47,0.14,0.08],0);
      cube(point(0.23),1.08,color);
      for(let k=1;k<=4;k++) cube(point(-0.45*k,Math.sin(10*p+k)*0.28,k*0.14),0.83-k*0.15,k%2?color:[1,0.79,0.1]);
      break;
    case 'undead':
      cube(point(0),0.79,color);
      for (const d of [-1,1]) {
        let last=point(0);
        for (let k=1;k<=5;k++) {
          const t=8*p-k*0.73;
          const next=point(-0.46*k,Math.sin(t)*0.42*d,Math.cos(t)*0.42*d);
          line(last,next,0.36-k*0.05);
          last=next;
        }
      }
      break;
    case 'deep':
      cube(point(0),0.86,color);
      for (let k=0;k<6;k++) {
        const bubble=point(-0.24*k,Math.sin(k*2+8*p)*0.63,Math.cos(k*2+8*p)*0.67);
        cube(bubble,0.39-k*0.037,k%2?color:[0.84,1,1]);
      }
      break;
    case 'dragon':
      for(const d of [-1,0,1]) {
        line(point(-1.8,0.82*d),point(0.76-Math.abs(d)*0.61,0.23*d),d?0.27:0.44,d?color:[0.29,0.56,1]);
      }
      cube(point(0.51),0.47,[0.92,1,1]);
      break;
  }
}
