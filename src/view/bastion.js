// 성문 화로, 배치판의 군기와 석재 테두리. 전투 판정과 난수에는 관여하지 않는다.
import { BASE_ROWS, COLS, ROWS_PER_LANE } from '../rules/data.js';
import { BASE_BACK, BASE_HEIGHT, BASE_SPLIT, CELL_DEPTH, CELL_WIDTH } from './layout.js';
import { Shape, PENNANT, STILL } from './shape.js';

const fortBrass = 0xd6a355, fortGold = 0xffde90, fortObsidian = 0x162332, fortShale = 0x39495a;
function makeStandard() {
  const s = new Shape();
  s.cut(0,0,0,1.8,0.38,1.8,fortObsidian,{top:0.90});
  s.cut(0,0.38,0,1.56,0.15,1.56,fortBrass);
  s.cut(0,0.53,0,1.46,0.88,1.46,fortShale,{top:0.74});
  s.cut(0,1.41,0,1.25,0.19,1.25,fortBrass);
  s.prism(8,0,1.6,0,0.24,3.96,0.24,fortObsidian);
  for (const h of [1.56,3.30,5.38]) s.prism(8,0,h,0,0.38,0.21,0.38,fortGold);
  s.gem(0,5.6,0,0.62,0.85,0.62,fortBrass,{top:0.04});
  s.gem(0,0.68,0.71,0.52,0.62,0.32,0x81f6de,{glow:true});
  // 양면 삼각형으로 꿰맨 깃발. 문양과 테두리도 같은 변형을 따른다.
  s.bind(PENNANT);
  for (let i=0; i<10; i++) {
    const x = i*0.24, end=x+0.24;
    for (let j=0; j<8; j++) {
      const y = 5.38-j*0.23;
      const sew = (u,v) => [u - Math.max(0,u-1.76) * (1-Math.abs(v-4.46)/0.92)*0.92, v, 0];
      const strip = [sew(x,y),sew(x,y-0.23),sew(end,y-0.23),sew(end,y)];
      const emblem = Math.abs(i-4)+Math.abs(j-3.5);
      const trim = !j || j===7 || i===9 || emblem===1.5;
      for (const face of [strip,strip.slice().reverse()]) s.face(face,trim ? fortGold : 0xe3efff,trim ? 0 : 1);
    }
  }
  s.bind(STILL);
  return s.finish();
}

function makeBrazier() {
  const s = new Shape();
  s.prism(8,0,0,0,0.62,0.6,0.62,fortObsidian,{top:0.73});
  s.prism(8,0,0.54,0,0.74,0.15,0.74,fortBrass);
  s.prism(8,0,0.69,0,0.6,0.54,0.6,fortShale,{top:1.83});
  s.prism(8,0,1.2,0,1.16,0.15,1.16,fortGold);
  s.prism(8,0,1.36,0,0.92,0.1,0.92,0xff792a,{glow:true});
  for(let k=0;k<4;k++) s.gem(Math.cos(k*1.571)*0.47,1.19,Math.sin(k*1.571)*0.47,0.28,0.53,0.28,fortBrass,{top:0.06});
  return s.finish();
}

function makeBoardRail() {
  const s = new Shape(), width = CELL_WIDTH*COLS, length = CELL_DEPTH*BASE_ROWS;
  for(const sign of [-1,1]) {
    const x = sign*(width*0.5+0.29), z = sign*(length*0.5+0.24);
    s.cut(0,0,z,width+1.1,0.26,0.48,fortObsidian);
    s.box(0,0.26,z,width+1.1,0.07,0.13,fortBrass);
    s.cut(x,0,0,0.52,0.32,length,fortShale);
    s.box(x,0.32,0,0.12,0.06,length,fortBrass);
    for (let r=0; r<=BASE_ROWS; r+=ROWS_PER_LANE) {
      const pos = (r-BASE_ROWS*0.5)*CELL_DEPTH;
      s.cut(x,0,pos,0.82,0.5,0.85,fortBrass,{top:0.8});
      s.gem(x,0.5,pos,0.54,0.24,0.54,0x78e5d2,{glow:true});
    }
    for (let c=-6; c<=6; c+=2) s.cut(c*CELL_WIDTH,0.26,z,0.58,0.12,0.37,fortGold,{top:0.8});
  }
  return s.finish();
}

// 구역마다 서로 다른 높이와 색을 사용한다. 모형 중심은 전장 끝에 두고 모든 나무는 바깥으로 뻗는다.
function evergreen(s, x, z, size, tint) {
  s.prism(6, x, 0, z, 0.48*size, 1.48*size, 0.48*size, 0x423337, {top:0.57});
  for (let j=0;j<3;j++) {
    const width = (3.86-0.69*j)*size;
    s.prism(8,x,(0.72+j*1.03)*size,z,width,0.43*size,width,0x14383e,{top:1.04});
    s.prism(8,x,(1.15+j*1.03)*size,z,width*1.04,2.32*size,width*1.04,tint[j],{top:j===2?0.035:0.19});
  }
}

const needleColors = [[0x15504c,0x23745a,0x469162],[0x13344a,0x20545a,0x32746e],[0x27473d,0x416442,0x759245]];
function makeWoodland(variant) {
  const s = new Shape();
  for (let i=0;i<7;i++) {
    const x = (i-3)*1.96+Math.sin(i*3.3+variant)*0.28;
    const z = 3.2+3.05*(i%2)+Math.sin(i*4.85+variant)*0.56;
    const scale = 0.73+0.24*(i%2)+0.14*Math.cos(i+variant*2.3);
    evergreen(s,x,z,scale,needleColors[(i+variant)%3]);
    s.gem(x,0,1.68+Math.sin(i+variant)*0.36,2.13,0.65+(i%3)*0.29,1.94,
      (i+variant)%3 ? 0x306044 : 0x536167,{sides:5,top:0.22});
    if (i%2) s.gem(x+0.95,0,1.3,0.95,0.57,0.73,0x638342);
  }
  return s.finish();
}

function makeWard() {
  const s = new Shape();
  for (const x of [-4.6,4.6]) for (const z of [-4.6,4.6]) {
    s.cut(x,0,z,1.42,0.36,1.42,fortObsidian);
    s.cut(x,0.36,z,1.24,0.19,1.24,fortBrass);
    s.cut(x,0.55,z,1.12,1.58,1.12,fortShale,{top:0.64});
    s.cut(x,2.13,z,0.97,0.21,0.97,fortGold);
    s.gem(x,2.34,z,0.83,1.35,0.83,0xeafbff,{top:0.06,team:0.94});
  }
  return s.finish();
}

export function drawWoodline(renderer, camera, halfDepth, mirrored) {
  for (let col=-12; col<=12; col++) {
    const x=col*13.8;
    for (const dir of [-1,1]) {
      const z=dir*halfDepth;
      if (!camera.unitVisible(mirrored ? -x : x,z)) continue;
      renderer.model((col+dir+12)%3 ? 'evergreens' : 'hillside',x,0,z,dir===1?0:Math.PI,1,0);
    }
  }
}

export function drawWard(renderer,x,z,scale,side,tint,time,detail) {
  renderer.model('tower-ward',x,0,z,0,scale,side);
  if (!detail) return;
  for (const u of [-1,1]) for (const v of [-1,1]) {
    const dx=x+u*4.6*scale, dz=z+v*4.6*scale;
    const pulse=0.67+0.26*Math.sin(time*2.6+u+v);
    renderer.flare?.(dx,3.11*scale,dz,1.6*scale,1.85*scale,0,tint,pulse,2);
    const t=(time*0.42+u*0.23+v*0.57+1)%1;
    const size=0.14*scale*Math.sin(Math.PI*t);
    renderer.cube(dx,(3.64+2*t)*scale,dz,time,0.78,size,size,size,...tint,1);
  }
}

export const BASTION_MODELS = new Map([
  ['tower-ward',makeWard], ['evergreens',()=>makeWoodland(0)], ['hillside',()=>makeWoodland(1)],
  ['pine',()=>{ const s = new Shape(); evergreen(s,0,0,1,needleColors[0]); return s.finish(); }],
  ['war-standard',makeStandard],['gate-fire',makeBrazier],['board-rail',makeBoardRail],
]);

export function drawBrazier(renderer,x,y,z,size,phase,detail) {
  renderer.model('gate-fire',x,y,z,0,size,0);
  const pulse = 0.91+0.085*Math.sin(phase*8)+0.06*Math.cos(phase*15);
  const flameY = y+1.44*size;
  renderer.light(x,flameY,z,phase,0.82*size,1.59*pulse*size,0.82*size,1,0.31,0.04,0.72);
  if (!detail) return;
  for (let k=0;k<3;k++) {
    const w = (0.47-0.095*k)*size;
    const rise = (phase*0.97+k/3)%1;
    renderer.cube(x+Math.sin(phase*6+k*2)*size*0.16,flameY+w*0.44+k*size*0.21,z,
      phase+k,0.71,w,w*1.36*pulse,w,1,0.87-0.224*k,0.13,1);
    const ember = 0.086*size*(1-rise);
    renderer.cube(x+Math.sin(k+phase*2)*rise*0.53,flameY+rise*2.3*size,z+rise*0.32,
      k,phase,ember,ember*2,ember,1,0.62,0.18,1);
  }
  renderer.flare?.(x,flameY+0.36*size,z,2.45*size,2.92*size,0,[1,0.37,0.055],0.38*pulse,2);
}

export function drawBoardTrim(renderer,side,time,detail) {
  const sign = side ? 1 : -1;
  const mid = BASE_SPLIT+CELL_WIDTH*COLS*0.5;
  renderer.model('board-rail',sign*mid,BASE_HEIGHT,BASE_BACK+BASE_ROWS*CELL_DEPTH*0.5,0,1,side);
  for (const n of [-1,1]) {
    const x = sign*(mid+n*(CELL_WIDTH*COLS*0.5+2.45));
    for (let row=0;row<BASE_ROWS;row+=2) {
      const z = BASE_BACK+(row+1)*CELL_DEPTH;
      if (row===0 || row===BASE_ROWS-2) {
        renderer.model('war-standard',x,BASE_HEIGHT,z,n<0 ? -0.32 : Math.PI+0.32,0.94,side,row+n);
      } else drawBrazier(renderer,x,BASE_HEIGHT,z,0.94,time+row+n+1,detail);
    }
  }
}
