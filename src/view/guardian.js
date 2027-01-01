// 표시와 공격 연출만 종족별로 다르다. 체력, 표적, 피해량과 판정 반경은 전투 규칙을 따른다.
import { STILL, SPIN, RECOIL, SPIT_JAW, GUARDIAN_WING, GUARDIAN_LIMB } from './shape.js';

export const GUARDIANS = {
  undead: {
    name: '망자의 군주', attack: '혼불', build: lichGuardian, color: [0.39, 1, 0.74],
    height: 2.9, arc: 0.13, float: 0.12, text: '왕관을 쓴 거대한 해골이 양손 사이에서 초록빛 혼불을 쏩니다.',
  },
  machine: {
    name: '철갑 파수기', attack: '쌍열 전자포', build: crawlerGuardian, color: [0.24, 0.89, 1],
    height: 2.5, arc: 0, text: '여섯 개의 다리로 몸을 고정하고 두 포신에서 푸른 섬광을 쏩니다.',
  },
  kingdom: {
    name: '태양 그리핀', attack: '태양의 창', build: griffinGuardian, color: [1, 0.8, 0.22],
    height: 2.7, arc: 0.07, text: '황금 날개를 펼치고 창끝처럼 날카로운 햇빛을 날립니다.',
  },
  plant: {
    name: '천년목 거신', attack: '가시 열매', build: treantGuardian, color: [0.7, 1, 0.26],
    height: 2.6, arc: 0.29, text: '땅에 뿌리를 내리고 뾰족한 가시 열매를 높이 쏘아 올립니다.',
  },
  monster: {
    name: '용암뿔 대왕', attack: '화산탄', build: bullGuardian, color: [1, 0.32, 0.07],
    height: 2.4, arc: 0.2, text: '달아오른 두 주먹에서 불꽃을 흩뿌리는 용암 바위를 던집니다.',
  },
  alien: {
    name: '공허의 감시자', attack: '균열 광선', build: watcherGuardian, color: [0.97, 0.34, 1],
    height: 2.35, arc: 0, float: 0.16, text: '회전하는 수정 고리 안에서 거대한 눈이 보랏빛 광선을 쏩니다.',
  },
  deep: {
    name: '심연의 문어왕', attack: '심해 물방울', build: octopusGuardian, color: [0.16, 1, 0.95],
    height: 2.1, arc: 0.16, text: '산호 왕관 아래로 촉수를 펼치고 거품을 두른 물방울을 뿜습니다.',
  },
  dragon: {
    name: '빙하의 고룡', attack: '얼음 송곳', build: frostGuardian, color: [0.65, 0.87, 1],
    height: 2.8, arc: 0.05, text: '얼어붙은 날개를 펴고 입에서 날카로운 얼음 결정을 내뿜습니다.',
  },
};

export const GUARDIAN_MODELS = {};
for (const [race, guard] of Object.entries(GUARDIANS)) {
  guard.race = race;
  guard.model = 'guardian-' + race;
  GUARDIAN_MODELS[guard.model] = guard.build;
}

// 협동전의 로컬 시점은 참가자 기지를 바꾸므로 수호자는 공유하는 전장에서 찾는다.
export function guardianFor(match, side) {
  const fort = match.triangle ? match.sides[side] : match.battle.forts?.[side] ?? match.sides[side];
  return GUARDIANS[fort.race];
}

const guardTeam = { team: 0.92 };
const guardLit = { glow: true };
const guardSides = [-1, 1];

// 두 점 사이에 뿔, 뿌리, 관절을 잇는다. 밑면과 끝면의 굵기를 따로 지정한다.
function guardSpan(s, a, b, width, end, color, opts = {}) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const length = Math.hypot(dx, dy, dz);
  const deg = 180 / Math.PI;
  s.prism(6, a[0], a[1], a[2], width, length, width, color,
    { turn: [Math.atan2(Math.hypot(dx, dz), dy)*deg, Math.atan2(dx, dz)*deg, 0], top: end/width, ...opts });
}

function guardCurve(s, color, points) {
  for (let i = 1; i < points.length; i++) {
    const a = points[i-1], b = points[i];
    guardSpan(s, a, b, a[3], b[3], color);
    if (i < points.length - 1) s.gem(b[0], b[1]-b[3]*0.53, b[2], b[3]*1.18, b[3]*1.06, b[3]*1.18, color);
  }
}

function lichGuardian(s) {
  const bone = 0xffeacd, shade = 0xb6a88d, robe = 0x402460, ink = 0x211732, gold = 0xe6a94f, soul = 0x54ffbf;
  // 해진 망토 아래로 갈비뼈와 떠 있는 두 손이 드러난다.
  s.prism(9,0,0.35,-0.23,2.38,1.78,1.51,robe,{top:0.53,base:true});
  s.cut(0,1.12,0,1.24,1.13,0.88,ink,{top:1.37});
  for (let i=-2; i<=2; i++) {
    const shift = Math.abs(i);
    guardSpan(s,[i*0.37,1.35,-0.4],[i*0.59,0.11+0.09*shift,-0.7],0.65,0,shift===1?0x78418a:robe);
  }
  s.cut(0,2.29,0.2,1.06,0.56,1.09,shade);
  s.cut(0,2.68,0.18,1.76,1.06,1.29,bone,{top:0.92});
  s.cut(0,2.58,0.83,1.08,0.2,0.14,ink);
  for (let i=-2; i<=2; i++) s.box(i*0.205,2.56,0.89,0.158,0.21,0.15,bone);
  s.prism(3,0,2.82,0.88,0.19,0.24,0.1,ink,{top:0});
  s.prism(8,0,3.58,0.15,1.72,0.29,1.45,gold,{top:1.13});
  s.prism(8,0,3.62,0.15,1.8,0.12,1.49,robe,guardTeam);
  for (let k=0;k<8;k++) {
    const a = k*Math.PI/4;
    s.prism(5,Math.sin(a)*0.88,3.8,0.15+Math.cos(a)*0.72,0.39,k%2?0.36:0.73,0.38,gold,{top:0.03});
  }
  s.gem(0,3.52,0.99,0.36,0.54,0.23,soul,{...guardLit,top:0});
  for (const d of guardSides) {
    s.cut(d*0.43,2.94,0.81,0.61,0.48,0.19,ink,{turn:[0,0,d*11]});
    s.gem(d*0.43,3.05,0.92,0.32,0.26,0.15,soul,guardLit);
    for (let i=0;i<3;i++) guardSpan(s,[d*0.07,1.37+i*0.25,0.59],[d*(0.55+i*0.09),1.5+i*0.25,0.42],0.12,0.19,bone);
    s.gem(d*1.09,1.83,-0.08,1.36,0.94,1.18,0x70438e);
    guardSpan(s,[d*1.06,2.39,-0.13],[d*1.67,3.36,-0.5],0.48,0,bone);
    s.bind(GUARDIAN_LIMB,d*1.16,2.14,0);
    s.cut(d*1.46,1.36,0.32,0.59,0.57,0.74,robe);
    s.cut(d*1.46,1.39,0.33,0.69,0.14,0.79,gold);
    s.gem(d*1.45,1.1,0.87,0.75,0.46,0.73,bone);
    for (let i=-1;i<=1;i++) guardSpan(s,[d*1.44+i*0.22,1.25,1.03],[d*1.31+i*0.24,1.68,1.45],0.165,0.09,bone);
    s.gem(d*1.41,1.58,1.03,0.52,0.84,0.56,soul,{...guardLit,top:0});
    s.bind(STILL);
  }
  s.gem(0,1.63,0.69,0.47,0.59,0.36,soul,{...guardLit,top:0});
}

function crawlerGuardian(s) {
  const steel = 0x364559, edge = 0x8795a2, dark = 0x192634, yellow = 0xf09a30, core = 0x49f5ff;
  // 6족 차대 위에 조준경과 두 개의 반동 포신을 얹는다.
  for (const d of guardSides) {
    for (const k of [-1,0,1]) {
      const x = d*(k?1.58:2.06), z = k*1.28;
      guardSpan(s,[d*0.78,1.13,k*0.53],[x,1.41,z],0.45,0.55,steel);
      guardSpan(s,[x,1.42,z],[x*1.13,0.25,z*1.12],0.48,0.32,edge);
      s.cut(x,1.14,z,0.65,0.58,0.7,yellow);
      s.cut(x*1.13,0.02,z*1.12,0.66,0.35,0.78,dark,{top:0.67});
    }
    s.cut(d*1.07,1.62,-0.72,0.57,1.27,0.76,yellow);
    s.prism(8,d*1.07,2.85,-0.72,0.38,0.56,0.43,dark);
    s.prism(8,d*1.07,3.21,-0.72,0.47,0.12,0.53,edge);
    s.bind(RECOIL);
    s.cut(d*0.92,2.05,0.19,0.78,0.89,1.58,steel);
    s.cut(d*0.92,2.82,0.1,0.8,0.24,1.47,yellow);
    s.prism(8,d*0.92,2.51,0.81,0.47,1.24,0.47,edge,{turn:[90,0,0]});
    s.prism(8,d*0.92,2.51,1.56,0.66,0.61,0.66,dark,{turn:[90,0,0]});
    s.prism(8,d*0.92,2.51,2.11,0.44,0.08,0.44,core,{turn:[90,0,0],glow:true});
    for (const z of [-0.2,0.15,0.5]) s.cut(d*0.92,3.04,z,0.53,0.09,0.16,dark);
    s.bind(STILL);
  }
  s.cut(0,0.7,0,2.26,0.73,1.97,steel,{top:1.14});
  s.cut(0,1.29,0,2.84,0.37,2.25,yellow);
  s.cut(0,1.69,0,2.1,0.62,1.91,edge,guardTeam);
  s.cut(0,1.01,1.01,1.12,0.87,0.37,dark);
  for (let i=-1;i<=1;i++) s.box(i*0.28,1.16,1.22,0.14,0.51,0.05,core,guardLit);
  s.cut(0,2.16,-0.28,1.12,1.28,1.55,steel,{top:0.94});
  s.cut(0,3.31,-0.32,1.29,0.32,1.53,yellow,{top:0.81});
  s.prism(8,0,2.94,0.37,0.83,0.34,0.83,dark,{turn:[90,0,0]});
  s.prism(8,0,2.94,0.68,0.6,0.12,0.6,core,{turn:[90,0,0],glow:true});
  s.prism(8,0,2.94,0.8,0.27,0.04,0.27,0xeaffff,{turn:[90,0,0],glow:true});
}

function griffinGuardian(s) {
  const white=0xfff8e4, gray=0xb3bfca, sun=0xffbd37, tawny=0xc47c2d, eye=0x222134;
  s.gem(0,0.77,-0.25,2.03,1.64,2.61,tawny,{sides:9});
  s.gem(0,1.18,0.46,1.89,1.68,1.51,white,{sides:9});
  s.gem(0,2.31,0.72,1.56,1.34,1.58,white,{sides:9});
  s.prism(8,0,2.11,0.64,1.58,0.21,1.48,sun);
  s.gem(0,1.47,1.12,0.79,0.85,0.43,0x5b78aa,{...guardTeam,top:0.34});
  s.prism(5,0,2.94,1.29,0.64,0.63,0.61,sun,{turn:[100,0,0],top:0.53});
  guardSpan(s,[0,2.9,1.82],[0,2.49,1.88],0.36,0,sun);
  for (const d of guardSides) {
    for (const k of [-1,1]) {
      const x=d*0.57, z=k*0.83-0.11;
      s.gem(x,0.22,z,0.71,1.17,0.86,k<0?tawny:white);
      s.prism(7,x,0.37,z,0.65,0.28,0.65,sun);
      s.cut(x,0.04,z+0.15,0.67,0.39,0.89,tawny,{top:0.78});
      for(let i=-1;i<=1;i++) guardSpan(s,[x+i*0.18,0.21,z+0.43],[x+i*0.21,0.08,z+0.79],0.17,0,k>0?sun:eye);
    }
    s.gem(d*0.39,2.97,1.32,0.29,0.26,0.19,eye);
    guardSpan(s,[d*0.19,3.11,1.43],[d*0.76,3.43,0.9],0.14,0.25,sun);
    guardSpan(s,[d*0.41,3.21,0.54],[d*0.77,3.97,0.01],0.33,0,white);
    s.bind(GUARDIAN_WING,d*0.73,2.04,0);
    s.gem(d*1.06,1.52,-0.36,1.06,1.58,1.19,0x8d592e);
    // 날개깃을 부채꼴로 편다.
    for (let k=0;k<6;k++) {
      const tip=[d*(2.22+0.13*k),4.58-k*0.39,-0.12-0.23*k];
      const root=[d*(0.83+0.06*k),2.04-k*0.065,-0.19-k*0.083];
      guardSpan(s,root,tip,0.62,0.045,k%2?gray:white);
      const mid=root.map((v,j)=>v+(tip[j]-v)*0.52);
      guardSpan(s,root,mid,0.66,0.31,k%2?tawny:sun);
    }
    guardSpan(s,[d*0.71,1.89,0.09],[d*1.97,3.79,0.09],0.56,0.08,sun);
    s.bind(STILL);
  }
  guardCurve(s,tawny,[[0,1.24,-1.02,0.25],[0.49,1.19,-1.71,0.21],[0.41,1.98,-2.04,0.17],[0,2.12,-2.08,0.26]]);
  s.gem(0,1.8,-2.08,0.59,0.69,0.55,sun,{top:0});
}

function treantGuardian(s) {
  const wood=0x73432c, bark=0x462832, leaf=0x268657, lime=0x8ccc38, blossom=0xff8580, light=0xf9ff73;
  for (let k=0;k<8;k++) {
    const a=k*Math.PI/4, dx=Math.cos(a), dz=Math.sin(a);
    guardCurve(s,wood,[[0,1.33,0,1.25],[dx*0.87,0.43,dz*0.85,0.82],[dx*1.78,0.02,dz*1.72,0]]);
  }
  s.prism(9,0,0.27,0,1.96,2.77,1.62,wood,{top:0.84});
  s.prism(8,0,1.27,0,1.86,0.29,1.67,bark,guardTeam);
  s.gem(0,1.17,0.88,0.55,0.71,0.4,light,{...guardLit,top:0});
  for (let k=-2;k<=2;k++) {
    guardSpan(s,[k*0.24,2.24,0.73],[k*0.21,1.57+Math.abs(k)*0.14,0.9],0.33,0,bark);
  }
  for (const d of guardSides) {
    s.cut(d*0.4,2.36,0.78,0.47,0.16,0.16,light,{turn:[0,0,18*d],glow:true});
    guardSpan(s,[d*0.04,2.6,0.88],[d*0.84,2.93,0.72],0.21,0.42,bark);
    guardCurve(s,wood,[[d*0.49,2.58,0,0.54],[d*1.21,3.08,-0.14,0.4],[d*1.78,3.94,-0.2,0]]);
    guardSpan(s,[d*1.21,3.12,-0.14],[d*2.14,3.29,-0.24],0.27,0.09,wood);
    s.bind(GUARDIAN_LIMB,d*0.91,2.34,0);
    guardCurve(s,bark,[[d*0.74,2.15,0,0.73],[d*1.65,1.88,0,0.69],[d*1.77,1.03,0.62,0.78]]);
    s.gem(d*1.43,1.91,0,1.59,0.99,1.51,leaf);
    s.gem(d*1.58,2.43,0.11,1.08,0.46,1.21,lime);
    s.cut(d*1.78,0.48,0.75,0.91,0.88,1.09,wood);
    for(let i=-1;i<=1;i++) s.cut(d*1.78+i*0.26,0.44,1.24,0.24,0.69,0.33,0x9c6034);
    s.prism(7,d*1.74,1.31,0.56,1.12,0.22,1.08,lime);
    s.bind(STILL);
  }
  for (let i=0;i<7;i++) {
    const a=i*2*Math.PI/7, x=1.07*Math.sin(a),z=0.86*Math.cos(a);
    s.gem(x,2.94+0.15*(i%2),z,1.94,1.07,1.67,i%2?leaf:0x47ac49,{sides:8});
    s.gem(x*1.22,3.68+0.09*(i%2),z*1.44,0.55,0.44,0.52,blossom);
    s.gem(x*1.22,4.01+0.09*(i%2),z*1.44,0.24,0.13,0.24,light);
  }
  s.gem(0,3.4,-0.11,2.22,1.18,1.87,lime,{sides:9});
  s.gem(0,4.21,-0.15,0.96,0.71,0.88,blossom,{top:0});
}

function bullGuardian(s) {
  const hide=0xb43225, rock=0x352236, iron=0x5d3541, fire=0xff7920, ivory=0xffdaa1;
  s.gem(0,0.65,-0.15,2.89,2.34,2.04,hide,{sides:8,top:0.72});
  s.cut(0,0.86,0,1.87,0.47,1.55,iron,guardTeam);
  s.cut(0,0.98,0.86,0.55,0.32,0.22,fire,guardLit);
  s.gem(0,1.92,0.61,2.09,1.67,1.79,rock,{sides:9});
  s.cut(0,2.09,1.26,1.28,0.61,0.73,hide,{top:0.87});
  for (let i=-1;i<=1;i++) guardSpan(s,[i*0.35,3.2,0.42],[i*0.46,4.13-0.36*Math.abs(i),0.09],0.39,0,fire);
  for (const d of guardSides) {
    s.cut(d*0.6,0.32,-0.09,0.72,0.87,0.83,hide);
    s.cut(d*0.67,0.03,0,0.94,0.54,1.06,rock,{top:0.72});
    s.cut(d*0.32,2.38,1.62,0.25,0.15,0.08,rock);
    s.cut(d*0.44,2.83,1.44,0.5,0.19,0.15,0xffd52f,{...guardLit,turn:[0,0,d*21]});
    guardSpan(s,[d*0.56,2.12,1.62],[d*0.84,2.68,1.67],0.21,0,ivory);
    guardCurve(s,ivory,[[d*0.68,3.07,0.65,0.67],[d*1.48,3.26,0.6,0.51],[d*1.98,3.82,0.67,0.32],[d*1.88,4.52,1.04,0]]);
    s.gem(d*1.46,1.59,-0.19,1.58,1.4,1.55,hide);
    for (const k of [-1,1]) guardSpan(s,[d*1.52,2.63,k*0.28],[d*2.03,3.15,k*0.38],0.32,0,rock);
    s.bind(GUARDIAN_LIMB,d*1.48,2.21,0);
    guardSpan(s,[d*1.55,2.09,0],[d*1.74,1.21,0.71],0.84,1.11,hide);
    s.gem(d*1.77,0.58,0.78,1.51,1.28,1.29,fire,guardLit);
    for(const i of [-1,0,1]) s.cut(d*1.76+0.42*i,0.61,1.19,0.35,0.82,0.56,rock);
    s.cut(d*1.74,1.43,0.67,1.39,0.42,1.31,rock);
    s.bind(STILL);
  }
  for (let k=0;k<10;k++) {
    const a=k*Math.PI/5, b=(k+1)*Math.PI/5;
    guardSpan(s,[0.19*Math.sin(a),2+0.19*Math.cos(a),1.67],
      [0.19*Math.sin(b),2+0.19*Math.cos(b),1.67],0.094,0.094,0xffbf4e);
  }
}

function watcherGuardian(s) {
  const metal=0x564097, dark=0x261749, shell=0xc7c6ff, glow=0xff54d9;
  // 공중에 떠 있는 단안 렌즈와 독립적으로 회전하는 여섯 개의 위성 수정.
  s.gem(0,0.89,0,3.07,2.86,2.62,metal,{sides:10});
  for (const [z,w,c] of [[0.52,2.51,dark],[0.83,2.21,shell],[1.02,1.92,dark],[1.24,1.56,glow],[1.43,1.12,0xffbafa]]) {
    s.prism(12,0,2.38,z,w,0.33,w,c,{turn:[90,0,0],glow:z>1.2,top:0.93});
  }
  s.gem(0,1.68,1.8,0.42,1.41,0.31,dark,{top:0.06});
  s.gem(-0.27,2.56,1.91,0.31,0.27,0.16,0xffffff,guardLit);
  for (let k=0;k<8;k++) {
    const a=k*Math.PI/4, x=Math.sin(a), y=Math.cos(a);
    guardSpan(s,[1.14*x,2.38+1.14*y,0.44],[1.98*x,2.38+1.98*y,0.12],0.62,0.33,metal);
    guardSpan(s,[1.41*x,2.38+1.41*y,0.58],[2.12*x,2.38+2.12*y,0.95],0.47,0,shell);
    s.gem(x*1.47,2.28+y*1.47,0.94,0.25,0.26,0.23,glow,guardLit);
  }
  s.bind(SPIN,0,2.35,0);
  for(let i=0;i<6;i++) {
    const a=i*Math.PI/3, x=Math.sin(a)*2.22, z=Math.cos(a)*2.22;
    const y=1.43+0.31*Math.sin(2*a);
    s.gem(x,y-0.57,z,0.6,1.1,0.58,dark,{top:0.14});
    s.gem(x,y-0.12,z,0.65,0.57,0.65,shell,guardTeam);
    s.gem(x,y+0.21,z,0.36,0.62,0.39,glow,{...guardLit,top:0});
  }
  s.bind(STILL);
}

function octopusGuardian(s) {
  const teal=0x17899a, shadow=0x285078, aqua=0x54ebcf, pink=0xff7063, pearl=0xe6fff5;
  for (let i=0;i<8;i++) {
    const a=(i+0.5)*Math.PI/4, dx=Math.sin(a), dz=Math.cos(a);
    const point=(r,y,bend,w)=>[r*dx+bend*dz,y,r*dz-bend*dx,w];
    const lift=Math.abs(dx)>0.8?1.22:0;
    const tip=point(1.82,0.69+lift,0.96,0.08);
    s.bind(GUARDIAN_LIMB,dx*0.76,0.95,dz*0.76);
    guardCurve(s,i%2?teal:shadow,[point(0.58,1.12,0,0.78),point(1.35,0.49,0,0.62),
      point(2,0.39+lift*0.43,0.19,0.46),point(2.17,0.69+lift,0.51,0.31),point(1.98,0.97+lift,0.77,0.22),tip]);
    for (let j=0;j<3;j++) {
      const [x,y,z]=point(1.38+j*0.27,0.65+lift*j*0.23,0.17*j,0);
      s.gem(x,y,z,0.22,0.19,0.22,aqua);
    }
    s.bind(STILL);
  }
  s.gem(0,0.45,0,2.48,2.14,2.37,shadow,{sides:10});
  s.gem(0,1.09,-0.1,2.98,2.44,2.64,teal,{sides:10});
  s.prism(10,0,3,-0.15,2.19,0.27,1.94,0xf7ae50);
  s.prism(10,0,3.06,-0.15,2.26,0.14,2.02,0x9f76b8,guardTeam);
  for(const d of guardSides) {
    s.gem(d*0.59,1.46,1.03,0.84,0.87,0.53,pearl,{sides:9});
    s.gem(d*0.62,1.6,1.24,0.51,0.57,0.31,0x142040);
    s.gem(d*0.59,1.94,1.39,0.16,0.17,0.11,aqua,guardLit);
    guardSpan(s,[d*0.17,2.11,1.29],[d*1.13,2.6,0.85],0.18,0.35,aqua);
    for(const k of [0,1,2]) s.gem(d*(0.55+0.28*k),2.78-k*0.12,0.93-k*0.08,0.18,0.16,0.18,aqua,guardLit);
    guardCurve(s,pink,[[d*0.68,3.14,-0.13,0.34],[d*1.04,3.63,-0.14,0.26],[d*0.92,4.18,0,0.13]]);
    guardCurve(s,pink,[[d*0.97,3.52,-0.14,0.21],[d*1.45,3.75,-0.08,0.19],[d*1.61,4.1,0,0.12]]);
    guardSpan(s,[d*0.37,3.11,0.34],[d*0.49,3.9,0.13],0.31,0,pink);
  }
  s.gem(0,3.19,-0.08,1.05,1.03,1.06,pearl,{sides:9,glow:true});
  s.prism(9,0,1.47,1.09,0.57,0.55,0.57,aqua,{turn:[107,0,0]});
  s.prism(9,0,1.32,1.59,0.32,0.08,0.32,shadow,{turn:[107,0,0]});
}

function frostGuardian(s) {
  const dark=0x263a78, blue=0x527fce, ice=0x97eaff, frost=0xe7fcff;
  s.gem(0,0.55,-0.24,2.17,1.95,2.71,dark,{sides:9});
  guardCurve(s,blue,[[0,1.12,-0.92,0.99],[0.75,0.51,-1.64,0.72],[0.2,0.31,-2.17,0.49],[-1.08,0.47,-2,0.24],[-1.72,1.08,-1.64,0]]);
  guardSpan(s,[0,1.19,0.29],[0,2.92,0.59],1.57,1.01,blue);
  for(let i=0;i<4;i++) s.cut(0,1.05+i*0.34,0.99,1.02-i*0.12,0.36,0.47,ice,{top:0.65});
  s.gem(0,2.47,0.81,1.72,1.26,1.5,blue,{sides:8});
  s.cut(0,2.75,1.23,1.01,0.5,0.96,blue,{top:0.79});
  s.bind(SPIT_JAW,0,2.68,1.03);
  s.cut(0,2.43,1.33,0.94,0.28,0.88,ice);
  s.bind(STILL);
  for (const d of guardSides) {
    s.cut(d*0.39,3.09,1.39,0.47,0.17,0.23,0xf1fdff,{...guardLit,turn:[0,0,d*22]});
    s.cut(d*0.26,3.11,2.03,0.17,0.13,0.17,dark);
    for(const z of [1.84,2.09]) guardSpan(s,[d*0.42,2.84,z],[d*0.4,2.48,z],0.16,0,frost);
    guardCurve(s,frost,[[d*0.43,3.29,0.61,0.43],[d*0.8,3.86,0.17,0.28],[d*1.15,4.3,-0.42,0]]);
    for (const k of [-1,1]) {
      const x=d*(k>0?0.71:0.93),z=k*0.74-0.13;
      guardSpan(s,[d*0.63,1.34,z],[x,0.3,z],0.62,0.41,blue);
      s.cut(x,0.04,z+0.12,0.69,0.39,0.78,dark);
      s.prism(6,x,0.39,z,0.62,0.18,0.64,ice,guardTeam);
      for(let i=-1;i<=1;i++) guardSpan(s,[x+i*0.18,0.23,z+0.31],[x+i*0.22,0.06,z+0.78],0.19,0,frost);
    }
    s.bind(GUARDIAN_WING,d*0.66,1.71,-0.21);
    const shoulder=[d*0.66,1.71,-0.21], hook=[d*1.89,3.65,-0.53];
    const tips=[[d*2.79,3.07,-0.82],[d*2.61,1.81,-1.27],[d*2.08,1.24,-1.61],[d*1.12,1.31,-1.63],shoulder];
    for(let k=1;k<tips.length;k++) {
      const face=[hook,tips[k-1],tips[k]];
      s.face(face,k%2?0x3aa5db:0x7187ee);
      s.face(face.reverse(),blue);
    }
    for(const tip of tips) guardSpan(s,hook,tip,0.22,0.035,ice);
    guardSpan(s,shoulder,hook,0.37,0.24,dark);
    guardSpan(s,hook,[d*2.03,4.16,-0.48],0.28,0,frost);
    s.bind(STILL);
  }
  for (let i=0;i<3;i++) guardSpan(s,[0,3.47-i*0.53,0.71-i*0.63],[0,4.02-i*0.42,0.42-i*0.78],0.33,0,ice);
}
