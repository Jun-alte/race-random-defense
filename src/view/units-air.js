// 몸체는 진행 방향(+z)을 향한다. 날개, 회전날, 발사기는 별도 관절로 움직인다.
import { RECOIL, ROTOR, STILL, WING_L, WING_R } from './shape.js';

const skyPaint = {
  undead:  [0x483651, 0xf9e9b5, 0x96ff81],
  machine: [0x445365, 0xf69a38, 0x65efff],
  kingdom: [0x275594, 0xfff5db, 0xffc44d],
  plant:   [0x456937, 0xade672, 0xffc53b],
  monster: [0x55215d, 0xb64153, 0xff8136],
  alien:   [0x474888, 0xaba2ff, 0x54fbff],
  deep:    [0x23547c, 0x47d8c9, 0xf8ef8b],
  dragon:  [0x892c32, 0xff7952, 0xffe088],
};

function skyFighter(s, race, heavy) {
  let [dark, light, glow] = skyPaint[race];
  const reef = race === 'deep', wood = race === 'plant', royal = race === 'kingdom';
  const bone = race === 'undead', dragon = race === 'dragon', demon = race === 'monster';
  if (dragon && !heavy) [dark, light, glow] = [0x285683, 0x86e5ff, 0xdbfcff];
  if (heavy && wood) [dark, light, glow] = [0x674080, 0xff8ab2, 0xffdf7e];
  const metal = race === 'machine', space = race === 'alien';
  const w = (heavy ? 1.12 : 0.80) * (reef || space ? 1.27 : 1);
  const trim = 0xffedba, belly = 0xf9f4d8;
  if (metal || space) {
    if (metal && heavy) { // 비행선의 부력낭, 결속 띠, 하부 포대
      s.gem(0, 0.86, -0.21, 1.37, 1.22, 2.55, light, {sides:8});
      for (const z of [-0.71, 0.29]) s.cut(0, 0.97, z, 1.17, 1.05, 0.13, dark);
      s.cut(0, 0.28, 0.02, 0.95, 0.65, 1.63, dark, {top:1.16});
      s.box(0, 0.47, 0.85, 0.72, 0.22, 0.1, glow, {glow:true});
    } else {
      s.cut(0, 0.47, 0.02, w, 0.58, heavy ? 2.25 : 1.89, dark, {top:0.67});
      s.gem(0, 0.89, 0.25, 0.6, heavy ? 0.73 : 0.45, 1, glow, {glow:true});
      s.prism(4, 0, 0.72, 0.78, 0.66, 0.73, 0.4, light, {turn:[90,0,0],top:0.02});
    }
    for (const d of [-1,1]) {
      const span = heavy ? 1.19 : 0.97;
      s.cut(d*0.83, 0.65, -0.18, 1.19, 0.21, 0.82, light, {turn:[0,-d*24,d*10]});
      s.cut(d*span, 0.56, -0.32, 0.48, 0.44, space ? 1.91 : 1.13, dark);
      s.box(d*span, 0.67, -0.94, 0.33, 0.18, 0.32, glow, {glow:true});
      s.gem(d*span, 0.78, -0.67, 0.21, 0.77, 0.58, light, {top:0.05,turn:[-26,0,-d*22],team:0.65});
      if (space) {
        s.gem(d*span, 0.62, 0.72, 0.41, heavy?1:0.64, 0.41, glow,{turn:[90,0,0],top:0,glow:true});
        if (heavy) s.gem(d*0.75,1.14,-0.18,0.36,0.99,0.44,light,{turn:[-41,0,-d*16]});
      } else if (heavy) {
        s.bind(ROTOR,d*span,1.14,-0.3);
        s.box(d*span,1.14,-0.3,1.42,0.09,0.21,trim);
        s.bind(STILL);
      }
    }
  } else {
    const skull = bone && !heavy;
    s.gem(0,0.42,-0.14,w,0.91,heavy?1.92:1.42,dark);
    s.gem(0,0.38,0.04,w*0.84,0.42,1.22,reef||royal?belly:light);
    if (wood || bone) {
      for (let k=0;k<3;k++) s.cut(0,0.61,-0.31-k*0.24,w*(0.95-k*0.14),0.59,0.13,wood?glow:light);
    }
    const face = skull||royal?belly:dragon||reef?dark:light;
    const h = royal && heavy ? 1.56 : reef ? 0.85 : 1.14;
    if (h>1.4) s.cut(0,0.74,0.51,0.59,1.07,0.65,belly,{turn:[12,0,0]});
    s.gem(0,h-0.32,0.6,w*0.93,0.72,0.81,face);
    s.gem(0,h-0.28,0.95,royal&&!heavy?0.32:w*0.66,0.36,0.63,royal&&!heavy?glow:face);
    for (const d of [-1,1]) {
      s.box(d*w*0.236,h+0.035,0.961,0.19,0.19,0.13,0x212338);
      s.box(d*w*0.236,h+0.084,1.032,0.103,0.086,0.04,glow,{glow:true});
      if (dragon||demon||wood||heavy&&royal) {
        s.prism(5,d*0.21,h+0.21,0.44,0.18,wood?0.51:0.69,0.23,wood?dark:trim,
          {top:0.05,turn:[-30,0,-d*25]});
      }
      if (dragon||demon) s.prism(4,d*0.17,h-0.19,1.13,0.13,0.19,0.13,trim,{top:0,turn:[180,0,0]});
      s.bind(d<0?WING_L:WING_R,d*0.33,0.89,0);
      if (wood) { // 가시벌의 겹날개와 나방의 눈무늬
        for (const p of [-1,1]) {
          s.gem(d*1.02,0.98,p*0.46,1.35,0.18,heavy?1.05:0.56,heavy?light:0xdefff8,
            {turn:[0,-p*d*28,d*19]});
          if (heavy) s.gem(d*1.19,1.16,p*0.46,0.39,0.13,0.39,glow,{glow:true});
        }
      } else if (reef) {
        s.gem(d*1.08,0.66,-0.26,1.69,0.25,heavy?0.75:1.15,light,{turn:[0,d*26,d*10]});
        s.cut(d*1.15,0.79,-0.34,1.1,0.08,0.14,glow,{turn:[0,d*26,d*10],glow:true});
      } else {
        s.cut(d*0.87,1.03,0.06,1.28,0.23,0.5,skull?light:dark,{turn:[0,d*8,d*21]});
        const membrane = demon || dragon;
        for (let j=0;j<4;j++) {
          s.gem(d*(0.66+0.29*j),0.87+j*0.112,-0.26,skull?0.13:membrane?0.61:0.42,
            skull?0.13:0.22,0.86+j*0.19,heavy&&bone?glow:light,
            {turn:[-7,d*(10+j*5),d*19],top:0.22,glow:heavy&&bone});
        }
        if (membrane) s.prism(4,d*1.51,1.29,0.12,0.18,0.36,0.17,trim,{top:0,turn:[30,0,-d*38]});
      }
      s.bind(STILL);
      s.gem(d*0.25,0.73,-1.06,0.35,0.18,heavy?1.12:0.8,light,{turn:[0,d*27,0]});
    }
    if (heavy && (reef||bone||dragon)) {
      for(let k=0;k<3;k++) s.prism(5,0,1.18,0.1-k*0.38,0.25,0.62-0.12*k,0.43,glow,{top:0.01,glow:true,turn:[-26,0,0]});
    }
    if(heavy && royal) {
      s.gem(0,1.11,-0.26,0.53,0.66,0.5,dark,{team:1});
      s.gem(0,1.65,-0.26,0.55,0.47,0.55,trim);
      s.box(0.41,0.71,0.35,0.1,2.19,0.1,glow,{turn:[56,0,0]});
    }
  }
  s.cut(0,0.59,-0.18,w*1.04,0.3,0.31,belly,{team:1});
  s.bind(RECOIL,0,0.6,0.61);
  s.gem(0,0.47,0.92,0.28,0.3,0.43,glow,{glow:true});
  s.bind(STILL);
}

export const SKY_MODELS = {};
for(const race of Object.keys(skyPaint)) {
  SKY_MODELS[race+'Interceptor'] = s => skyFighter(s, race, false);
  SKY_MODELS[race+'Wing'] = s => skyFighter(s, race, true);
}
