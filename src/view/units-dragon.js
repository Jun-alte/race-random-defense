// 화산 용족. 비늘, 날개막, 눈빛을 나누어 공중과 지상에서 서로 다른 실루엣을 만든다.
import { BITE_HEAD, BITE_JAW, LEG_L, LEG_R, RECOIL, SPEAR, STILL, TWIN_CLAW, WING_L, WING_R } from './shape.js';

const wyrmInk = 0x261d32, wyrmGold = 0xffbc40, wyrmIvory = 0xffecbb;
const wyrmPair = [-1,1];
const wyrmGlow = {glow:true}, wyrmTeam = {team:0.95};
const wyrmPalette = [
  [0xa25630,0x643b2c,0xffc148], [0xff7e24,0xc03729,0xffed45], [0xab3126,0x56232a,0xffcb49],
  [0xf8f4df,0x84e4c0,0x77ffcb], [0x468f68,0x206267,0xc8f353], [0x52424b,0xc73817,0xff7626],
  [0x2b6dd6,0x613bb3,0x60fcff], [0x343047,0x81265d,0xff414d], [0xffb32a,0xe8871d,0x88ffcf],
  [0xd84331,0x782035,0xffb52a], [0x332952,0x5b3899,0xc685ff],
];

function wyrmHorn(s,x,y,z,w,h,color,tilt,roll=0,glow=false) {
  s.prism(5,x,y,z,w,h,w,color,{turn:[tilt,0,roll],top:0,glow});
}

function wyrmHead(s,i,y,z,r) {
  const [skin,shade,eye] = wyrmPalette[i];
  const bite = i===0||i===4||i===5||i===7;
  const horn = i===9||i===3||i===6 ? wyrmGold : wyrmIvory;
  s.bind(bite?BITE_HEAD:i===2||i===10?STILL:RECOIL);
  s.gem(0,y,z,r*1.12,r*0.94,r*1.08,skin,{top:0.68});
  s.cut(0,y+r*0.16,z+r*0.52,0.78*r,0.36*r,0.72*r,skin,{top:0.85});
  for(const d of wyrmPair) {
    s.cut(d*0.31*r,y+r*0.44,z+r*0.42,r*0.32,r*0.21,r*0.22,wyrmInk);
    s.gem(d*0.32*r,y+r*0.49,z+r*0.52,r*0.19,r*0.16,r*0.12,eye,wyrmGlow);
    s.box(d*0.19*r,y+r*0.43,z+r*0.75,0.11*r,0.07*r,0.13*r,shade);
    wyrmHorn(s,d*0.32*r,y+0.72*r,z-0.13*r,r*0.25,r*(i===1||i===5?0.32:i===9?1.14:0.76),horn,-37,-d*29);
    wyrmHorn(s,d*0.4*r,y+0.42*r,z,r*0.42,r*0.54,shade,-36,-d*62);
    if(i!==1) wyrmHorn(s,d*0.29*r,y+0.26*r,z+r*0.78,r*0.13,r*0.28,wyrmIvory,169);
    if(i===9||i===7) wyrmHorn(s,d*0.41*r,y+0.63*r,z,r*0.28,r*0.92,eye,-60,-d*45);
  }
  if (i===6) for (const d of wyrmPair) {
    // 청룡은 양 볼의 수염이 뒤로 휘어진다.
    wyrmHorn(s,d*0.29,y+0.3,z+0.59,0.11,0.99,eye,-121,-d*82,true);
  }
  if (i===0||i===5) s.cut(0,y+0.74,z,0.63,0.18,0.62,0xf9e2c1,wyrmTeam);
  if(i===9||i===6||i===8) s.gem(0,y+0.78*r,z+0.23*r,0.37,0.54,0.31,eye,{top:0,glow:true});
  if(bite) s.bind(BITE_JAW,0,y+0.08,z);
  s.cut(0,y-0.07*r,z+0.46*r,r*0.71,r*0.22,r*0.74,i===7?shade:wyrmIvory);
  s.bind(STILL);
}

// 날개의 손가락 사이에 삼각형 막을 앞뒤로 붙인다.
function wyrmWings(s,i,span,at) {
  const [skin,shade,eye] = wyrmPalette[i];
  for(const d of wyrmPair) {
    s.bind(d<0?WING_L:WING_R,d*0.37,at,-0.08);
    const hub=[d*0.3,at,-0.08], bend=[d*span*0.61,at+0.65,0.24];
    const edge=[
      [d*span,at+0.47,-0.66],[d*span*0.75,at+0.31,-0.59],
      [d*span*0.69,at+0.22,-1.19],[d*span*0.44,at+0.19,-0.78],
      [d*span*0.3,at+0.08,-1.22],hub,
    ];
    for(let k=1;k<edge.length;k++) {
      const tri=[bend,edge[k-1],edge[k]];
      const c=i===8?wyrmIvory:k%2?shade:skin;
      s.face(tri,c); s.face(tri.reverse(),c);
    }
    for (const p of [hub,edge[0],edge[2],edge[4]]) {
      const dx=p[0]-bend[0],dy=p[1]-bend[1],dz=p[2]-bend[2];
      s.prism(5,...bend,0.135,Math.hypot(dx,dy,dz),0.135,i===9?wyrmGold:skin,
        {turn:[Math.atan2(Math.hypot(dx,dz),dy)*180/Math.PI,Math.atan2(dx,dz)*180/Math.PI,0],top:p===hub?1.4:0.24});
    }
    wyrmHorn(s,...bend,0.17,0.36,eye,42,-d*24,true);
    s.gem(...bend,0.29,0.19,0.33,0xffffff,wyrmTeam);
  }
  s.bind(STILL);
}

function wyrmBody(s,i) {
  const [skin,shade,eye]=wyrmPalette[i];
  const heavy=i===0||i===5, upright=i===2||i===10, ancient=i===9;
  const width=heavy?1.55:ancient?1.47:upright?0.93:1.12;
  for (const d of wyrmPair) {
    for (const f of heavy||i===7||ancient?[-1,1]:[0]) {
      const x=d*width*0.33,z=f*0.49;
      s.bind(d*(f||1)<0?LEG_L:LEG_R,0,0.66,z);
      s.gem(x,0.13,z,0.43,0.74,0.54,skin);
      s.cut(x,0,z+0.09,0.44,0.27,0.56,shade);
      wyrmHorn(s,x,0.1,z+0.24,0.19,0.32,wyrmIvory,105);
    }
  }
  s.bind(STILL).gem(0,0.36,0,width,heavy?1.02:1.12,upright?0.84:1.79,skin);
  s.prism(7,0,0.81,0,width*0.99,0.24,upright?0.85:1.75,0xffefe6,wyrmTeam);
  s.gem(0,0.54,-0.53,0.56,ancient?1.63:1.07,0.51,shade,{turn:[-76,0,0],top:0.07});
  wyrmHorn(s,0,0.72,-1.19,0.39,0.6,eye,-31,0,true);
  if(heavy) {
    s.gem(0,0.69,-0.14,1.94,1.03,1.79,shade,{sides:8});
    if (i===5) {
      // 용암거북의 등은 분화구 둘레에 얹힌 현무암 판과 그 틈의 용암층이다.
      s.prism(8,0,0.94,-0.19,2.09,0.28,1.88,eye,{top:0.94,glow:true});
      for(let k=0;k<8;k++) {
        const a=k*Math.PI/4;
        s.cut(0.76*Math.sin(a),1.12,-0.19+0.69*Math.cos(a),0.58,0.52,0.57,wyrmInk,
          {turn:[0,45*k,0],top:0.77});
      }
      s.prism(7,0,1.32,-0.2,1.17,0.65,1.08,skin,{top:0.76});
      s.prism(7,0,1.95,-0.2,0.72,0.09,0.63,eye,wyrmGlow);
      s.gem(0,2.01,-0.21,0.47,0.58,0.42,wyrmGold,{top:0,glow:true,turn:[-14,0,0]});
    } else for(let j=-1;j<=1;j++) for(const d of [-1,0,1]) {
      const y=1.52-0.19*(Math.abs(j)+Math.abs(d));
      s.prism(6,d*0.48,y-0.25,j*0.45,0.59,0.41,0.57,skin,{top:0.74});
      if (!j||!d) wyrmHorn(s,d*0.48,y+0.09,j*0.45,0.29,d?0.43:0.58,eye,-32,-d*28);
    }
    wyrmHead(s,i,0.67,0.91,0.88);
    return;
  }
  if(upright) {
    s.cut(0,0.73,0.29,0.59,0.43,0.28,shade);
    for(const d of wyrmPair) {
      s.bind(STILL).gem(d*0.54,1.09,0,0.56,0.52,0.67,i===2?wyrmGold:shade);
      s.bind(i===10?TWIN_CLAW:STILL,d*0.5,1.22,0);
      s.gem(d*0.55,0.69,0.23,0.42,0.58,0.53,skin);
      if(i===10) for(const a of [-1,1]) wyrmHorn(s,d*0.6+a*0.09,0.89,0.4,0.17,0.94,eye,69,-d*14,true);
    }
    if(i===2) {
      s.bind(SPEAR,0.69,0.92,0.36);
      s.prism(6,0.62,0.09,0.11,0.13,2.17,0.13,wyrmInk,{turn:[17,0,0]});
      s.cut(0.62,2.03,0.72,0.53,0.14,0.22,wyrmGold);
      wyrmHorn(s,0.62,2.13,0.73,0.31,0.79,0xff6130,17,0,true);
      for (const d of wyrmPair) {
        wyrmHorn(s,0.62+d*0.21,2.07,0.73,0.27,0.68,wyrmGold,17,-d*23);
        wyrmHorn(s,0.62+d*0.34,2.39,0.82,0.19,0.38,eye,23,d*15,true);
      }
    } else {
      wyrmWings(s,i,1.31,1.21);
      s.cut(0,1.24,0.06,1.04,0.24,0.89,shade);
      for(const d of wyrmPair) s.gem(d*0.21,1.28,-0.21,0.36,1.45,0.21,eye,
        {turn:[-72,0,d*38],top:0});
    }
    wyrmHead(s,i,1.37,0.01,0.91);
    return;
  }
  if(i===1||i===3) {
    for(const d of wyrmPair) {
      s.gem(d*0.34,0.94,-0.12,0.51,1.06,0.71,shade,{turn:[-36,0,-d*52],top:0});
      if(i===3) s.gem(d*0.89,1.58,-0.13,0.26,0.46,0.25,eye,wyrmGlow);
    }
    if(i===3) {
      s.gem(0,1.59,-0.39,0.61,1.21,0.27,shade,{turn:[-26,0,0],top:0});
      s.gem(0,2.01,0.44,0.26,0.42,0.21,0x24bd98,wyrmGlow);
    }
    wyrmHead(s,i,1.1,0.3,i===1?1.23:1.02);
  } else {
    wyrmWings(s,i,ancient?2.56:i===7?2.23:1.95,1.2);
    s.gem(0,0.77,0.48,0.83,ancient?1.39:0.97,0.88,skin,{turn:[21,0,0]});
    for(const d of wyrmPair) wyrmHorn(s,d*0.39,1.19,0.35,0.31,0.69,eye,-29,-d*26);
    wyrmHead(s,i,ancient?1.53:1.13,ancient?1.19:0.9,ancient?1.26:0.89);
    if(i===8) {
      for(let j=0;j<8;j++) {
        const a=j*Math.PI/4;
        s.gem(0.67*Math.cos(a),2.37,0.67*Math.sin(a)+0.34,0.23,0.22,0.23,wyrmGold,wyrmGlow);
      }
    }
    if(i===6) for(let j=0;j<4;j++) {
      s.gem(0.27*Math.sin(j),0.87+j*0.13,-1-j*0.31,0.54-j*0.07,0.49,0.64,j%2?eye:skin);
    }
  }
}

export const DRAGON_MODELS = Object.fromEntries(
  Array.from({length:11},(_,i)=>['dragonUnit'+i,s=>wyrmBody(s,i)]),
);
