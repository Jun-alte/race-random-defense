// 심해족. 집게, 촉수, 지느러미의 꺾이는 지점을 기준으로 다각기둥을 잇는다.
import { BITE_GRAB, BITE_HEAD, BITE_JAW, LEG_L, LEG_R, RECOIL, SPEAR, STILL, THROW_ARM, THROW_SPEAR, TWIN_EDGE, WING_L, WING_R } from './shape.js';

const brineInk = 0x14223f, brinePearl = 0xffedc2, brineMint = 0x6fffe4, brineGold = 0xffad37;
const brineTeam = { team: 0.94 };
const brineGlow = { glow: true };
const brinePair = [-1, 1];

function seaSpine(s, x, y, z, a, b, c, width, color, top = 0, glow = false) {
  const dx = a-x, dy = b-y, dz = c-z;
  const turn = [Math.atan2(Math.hypot(dx,dz),dy)*180/Math.PI, Math.atan2(dx,dz)*180/Math.PI, 0];
  s.prism(5,x,y,z,width,Math.hypot(dx,dy,dz),width,color,{turn,top,glow});
}

function brineEyes(s, x, y, z, r, color = brineMint) {
  for (const d of brinePair) {
    s.gem(d*x,y-r/2,z,r*1.2,r,r,brineInk);
    s.gem(d*x,y-r*0.25,z+r*0.42,r*0.56,r*0.57,r*0.38,color,brineGlow);
  }
}

function shoreStride(s, skin, width = 1) {
  for (const d of brinePair) {
    const x = d*0.3*width;
    s.bind(d<0 ? LEG_L : LEG_R,0,0.63,0);
    s.cut(x,0,0.09,0.38*width,0.26,0.54,skin);
    s.gem(x,0.14,0,0.41*width,0.62,0.45,skin);
  }
  s.bind(STILL);
}

function inkArms(s, giant) {
  const base = giant ? 0x683ca4 : 0x322157;
  const light = giant ? 0xff5997 : 0x9261ff;
  s.gem(0,0.25,0,giant?1.67:1.08,giant?2.07:1.53,1.32,base,{top:0.5,sides:8});
  const h = giant ? 1.42 : 1.1;
  s.prism(8,0,h+0.12,0,giant?1.64:1.04,0.21,1.25,0xe5efff,brineTeam);
  brineEyes(s,giant?0.35:0.21,h-0.09,0.56,giant?0.39:0.27,giant?brineGold:brineMint);
  for (const d of brinePair) {
    s.bind(STILL);
    seaSpine(s,0.26*d,h+0.31,0,0.71*d,h+0.96,-0.35,0.34,light);
    for (let i=0;i<4;i++) {
      const u = [0.47,0.93,0.93,0.43][i]*d*(giant?1.47:1);
      const v = [0.87,0.32,-0.41,-0.88][i]*(giant?1.35:0.91);
      const raised = i===1;
      const y = raised ? (giant?1.97:0.77) : 0.2;
      const w = giant?0.42:0.265;
      s.bind(raised ? TWIN_EDGE : d<0 ? LEG_L : LEG_R,d*0.51,0.58,0);
      seaSpine(s,0.21*d,0.61,0,u,0.17,v,w,base,0.86);
      seaSpine(s,u,0.17,v,u*1.22,y,v*1.16+0.13,w*0.9,base,0.62);
      seaSpine(s,u*1.22,y,v*1.16+0.13,u*(giant&&raised?0.93:1.07),y+(raised?0.68:0.24),v*1.33+0.36,w*0.6,light);
      if (raised) {
        for (let k=0;k<3;k++) s.gem(u*(1.04+k*0.07),y*(0.23+k*0.28),v+0.25,0.14,0.15,0.14,light,brineGlow);
        if (!giant) seaSpine(s,u*1.21,y,v+0.1,u*0.82,1.19,1.54,0.22,brineMint,0,true);
      }
    }
  }
  s.bind(STILL);
  if (giant) {
    s.gem(0,1.92,0,0.48,1.02,0.57,brineGold,{top:0});
    s.gem(0,1.78,0.49,0.35,0.53,0.28,brineMint,brineGlow);
  } else s.cut(0,0.61,0.48,0.77,0.33,0.34,brineInk);
}

export const DEEP_MODELS = {
  deepUnit0(s) { // 산호빛 게
    const red = 0xd74329;
    s.gem(0,0.29,0,1.53,0.86,1.1,red);
    s.prism(7,0,0.84,-0.1,1.19,0.23,0.92,0xffe5b9,{...brineTeam,top:0.63});
    for (const d of brinePair) {
      for (let k=0;k<3;k++) {
        s.bind(k%2 ? LEG_L : LEG_R,d*0.52,0.52,0);
        seaSpine(s,d*0.41,0.56,0,d,0.39,0.3*k-0.47,0.2,red,0.67);
        seaSpine(s,d,0.4,0.3*k-0.47,d*1.11,0,0.43*k-0.56,0.15,0xf38637);
      }
      s.bind(BITE_GRAB,d,0.51,0);
      s.gem(d*0.79,0.41,0.58,0.69,0.58,0.76,red);
      for (const a of brinePair) seaSpine(s,d*0.79+a*0.18,0.77,0.69,d*0.79+a*0.07,1.19,1.14,0.29,0xff7434);
    }
    brineEyes(s.bind(STILL),0.25,1,0.36,0.28,brineGold);
  },
  deepUnit1(s) { // 작살 어인
    shoreStride(s,0x22788c);
    s.gem(0,0.45,0,0.9,0.92,0.75,0x32c8bf);
    s.cut(0,1.03,0,0.98,0.27,0.79,0xffffff,brineTeam);
    s.gem(0,1.21,0,1.01,0.92,0.98,0x28b4bb);
    for (const d of brinePair) {
      seaSpine(s,d*0.36,1.55,0,d*0.89,1.88,-0.22,0.38,0xff7342);
      if (d < 0) seaSpine(s,-0.41,1.14,0,-0.56,0.88,0.36,0.29,0x258891,0.98);
    }
    brineEyes(s,0.23,1.66,0.4,0.24,brineGold);
    s.bind(THROW_ARM, 0.62, 1.24, 0);
    seaSpine(s,0.42,1.24,0,0.62,1.39,0.66,0.32,0x218795,0.86);
    s.gem(0.62,1.23,0.66,0.38,0.34,0.39,0x51ddc2);
    s.bind(THROW_SPEAR, 0.62, 1.39, 0.66);
    seaSpine(s,0.62,1.39,-1.02,0.62,1.39,1.67,0.14,0x703e2d,1);
    seaSpine(s,0.62,1.39,1.34,0.62,1.39,1.64,0.25,brineGold,1);
    seaSpine(s,0.62,1.39,1.58,0.62,1.39,2.31,0.42,brinePearl);
    for (const d of brinePair) {
      seaSpine(s,0.62,1.39,1.91,0.62+d*0.36,1.39,1.42,0.19,brineMint,0,true);
      seaSpine(s,0.62,1.39,-0.53,0.62,1.39+d*0.22,-1.10,0.2,0xf66231);
    }
  },
  deepUnit2(s) { // 등지느러미와 쌍검
    shoreStride(s,0x385080);
    s.gem(0,0.41,0,1.14,1.14,0.94,0x426397);
    s.gem(0,0.54,0.27,0.75,0.85,0.56,brinePearl);
    s.gem(0,1.21,0.12,1.37,0.9,1.48,0x5478aa);
    s.gem(0,1.83,-0.06,0.33,0.81,0.84,0xcee9ff,{top:0,team:1,turn:[-26,0,0]});
    s.cut(0,1.23,0.45,0.74,0.24,0.68,brinePearl);
    brineEyes(s,0.4,1.68,0.59,0.21,0xff5b30);
    for (const d of brinePair) {
      s.bind(TWIN_EDGE,d*0.51,1.12,0);
      s.gem(d*0.65,0.68,0.17,0.41,0.64,0.64,0x365c88);
      s.cut(d*0.69,0.82,0.56,0.39,0.16,0.27,brineGold);
      // 톱니가 박힌 초승달 모양 지느러미 쌍검.
      s.gem(d*0.69,0.85,0.56,0.34,1.26,0.57,0x3ddfef,{top:0.2,turn:[52,0,-d*18]});
      seaSpine(s,d*0.87,1.42,1.35,d*0.68,1.39,1.94,0.32,brinePearl);
      for (let j=0;j<3;j++) seaSpine(s,d*0.82,1+j*0.16,0.83+j*0.22,d*1.06,0.91+j*0.16,1.12+j*0.22,0.17,brinePearl);
    }
  },
  deepUnit3(s) { // 우산 모양 해파리의 발광 촉수
    for (let k=0;k<7;k++) {
      const u = Math.cos(k*0.898), v = Math.sin(k*0.898);
      s.bind(u<0?WING_L:WING_R,u*0.43,1,v*0.43);
      seaSpine(s,u*0.43,1.16,v*0.43,u*0.61,0.19+(k%3)*0.11,v*0.61,0.13,0xf89bff,0.52);
      s.gem(u*0.61,0.09+(k%3)*0.11,v*0.61,0.15,0.22,0.15,brineMint,brineGlow);
    }
    s.bind(RECOIL).gem(0,0.91,0,1.82,1.02,1.76,0xb276ef,{sides:9});
    s.prism(9,0,1.05,0,1.67,0.14,1.62,0xffdcfa,brineTeam);
    s.gem(0,1.74,0,0.71,0.39,0.7,brineMint,brineGlow);
    brineEyes(s,0.25,1.38,0.76,0.22);
  },
  deepUnit4(s) { // 복어 포신
    shoreStride(s,0xd7722c);
    s.gem(0,0.35,0,1.77,1.67,1.66,0xffbf35,{sides:8});
    for (let k=0;k<9;k++) {
      const x=Math.cos(k*0.698),y=Math.sin(k*0.698);
      seaSpine(s,x*0.67,1.15+y*0.68,0,x*1.09,1.15+y*1.1,0,0.26,0xa3532e);
    }
    brineEyes(s,0.36,1.53,0.61,0.29);
    s.bind(RECOIL);
    for (const [v,r,h,c] of [[0.48,0.73,0.52,brineInk],[0.88,0.75,0.26,0xffffff],[1.14,0.47,0.03,brineInk]]) {
      s.prism(8,0,1,v,r,h,r,c,{turn:[90,0,0],team:c===0xffffff?1:0});
    }
  },
  deepUnit5(s) { // 바다거북의 육각 방패
    shoreStride(s,0x438660,1.53);
    s.gem(0,0.44,-0.09,1.77,1.48,1.36,0x26736c);
    s.gem(0,1.34,0.29,1.04,0.88,1.07,0x90c54b);
    brineEyes(s,0.26,1.83,0.66,0.21);
    for (const d of brinePair) s.gem(d*0.73,0.68,0.26,0.53,0.8,0.63,0x68a158);
    s.bind(SPEAR,0.39);
    for (const [z,w,c] of [[0.52,1.87,brineGold],[0.69,1.66,0x326153],[0.86,0.92,0xffffff],[0.99,0.49,brineMint]]) {
      s.prism(6,0,0.92,z,w,0.21,w*0.8,c,{turn:[90,0,0],team:c===0xffffff?1:0,top:0.81});
    }
  },
  deepUnit6(s) { // 가오리
    s.bind(RECOIL).gem(0,0.28,0,1.12,0.66,2.12,0x2457a0);
    seaSpine(s,0,0.54,-0.57,0,0.97,-1.77,0.24,brineInk);
    brineEyes(s.bind(RECOIL),0.23,0.74,0.77,0.21);
    for (const d of brinePair) {
      s.bind(d<0?WING_L:WING_R,d*0.34,0.54,0);
      s.gem(d*0.21,0.58,0,0.39,1.65,2.08,0x32b9ce,{sides:5,top:0,turn:[-14,0,-d*83]});
      seaSpine(s,d*0.36,0.62,0.6,d*1.83,0.78,-0.44,0.27,brineMint);
      s.gem(d*0.72,0.72,0.04,0.54,0.14,0.73,0xffffff,brineTeam);
    }
  },
  deepUnit7(s) { // 큰 턱과 유인등
    shoreStride(s,0x493278,1.55);
    s.bind(BITE_HEAD);
    s.gem(0,0.34,-0.21,2.07,1.83,1.69,0x633b8f);
    s.gem(0,0.53,0.48,1.75,1.34,0.97,brineInk);
    for (const d of brinePair) s.gem(d*0.87,0.57,-0.24,0.53,1.08,1,0xf4daff,brineTeam);
    brineEyes(s,0.58,1.74,0.4,0.36,0xff7537);
    seaSpine(s,0,1.98,-0.29,0,2.65,0.04,0.13,brineInk,0.8);
    seaSpine(s,0,2.65,0.04,0,2.31,0.84,0.11,brineInk,0.73);
    s.gem(0,2.03,0.82,0.46,0.47,0.44,brineMint,brineGlow);
    for (const d of [1,-1]) {
      if (d<0) s.bind(BITE_JAW,0,0.95,0.18);
      s.gem(0,0.91+d*0.48,0.54,1.67,0.42,1.06,d<0?0xb35f9b:0x684197);
      for (let k=-2;k<=2;k++) seaSpine(s,k*0.26,1.11+d*0.38,0.96,k*0.24,1.11+d*(k%2?0.13:0.02),1.06,0.15,brinePearl);
    }
  },
  deepUnit8(s) { // 해마. 안으로 말린 꼬리와 산호 관
    const tide = 0x149faf;
    for (let j=0;j<10;j++) {
      const a=j*0.53, r=0.47-j*0.027;
      s.gem(0,0.43+r*Math.cos(a),-0.3+r*Math.sin(a),0.38,0.36,0.44,j%3?tide:brineGold);
    }
    s.gem(0,0.65,0,0.92,1.23,0.81,tide);
    s.prism(7,0,1.33,0,0.93,0.24,0.81,0xfaffff,brineTeam);
    for (const d of brinePair) {
      seaSpine(s,0,1.22,0,d*0.79,1.69,-0.55,0.49,0x54e1eb);
      seaSpine(s,d*0.24,2.26,-0.06,d*0.44,2.97,-0.26,0.26,brineGold);
    }
    s.bind(RECOIL).gem(0,1.54,0.1,1.07,0.99,1.08,0x37c9cf);
    brineEyes(s,0.32,2.06,0.49,0.26);
    seaSpine(s,0,1.98,0.31,0,1.7,1.07,0.38,tide,0.72);
    s.gem(0,1.51,1.15,0.38,0.4,0.37,brineMint,brineGlow);
  },
  deepUnit9: s => inkArms(s,true),
  deepUnit10: s => inkArms(s,false),
};
