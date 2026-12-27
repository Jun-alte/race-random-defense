// 3티어 광역 마법사. 기본 자세에서도 각 주문의 모양이 보이도록 손과 매개체를 한 묶음으로 움직인다.
import { STILL, LEG_L, LEG_R, SPIN, SPEAR, SPEAR_ARM, TWIN_CLAW, WING_L, WING_R } from './shape.js';

const casterPair = [-1, 1];
const casterInk = 0x201c35, casterGold = 0xffba31, casterBone = 0xffedc9;
const casterDye = { team: 0.95 }, casterLit = { glow: true };

// 두 점을 잇는 가느다란 뿔, 덩굴, 금속 띠.
function casterLink(s, [x,y,z], [a,b,c], width, color, top = 1, glow = false, sides = 5) {
  const dx = a-x, dy = b-y, dz = c-z;
  const turn = [Math.atan2(Math.hypot(dx,dz),dy)*180/Math.PI, Math.atan2(dx,dz)*180/Math.PI, 0];
  s.prism(sides,x,y,z,width,Math.hypot(dx,dy,dz),width,color,{top,turn,glow});
}

// 위아래가 모두 뾰족한 수정. 절반만 빛나게 해서 회전할 때 면이 읽힌다.
function casterCrystal(s,x,y,z,w,h,color,light = color) {
  const middle = [[w/2,h/2,0],[0,h/2,-w/2],[-w/2,h/2,0],[0,h/2,w/2]];
  for (let i=0;i<4;i++) {
    const a = middle[i], b = middle[(i+1)%4];
    const p = [x+a[0],y+a[1],z+a[2]], q = [x+b[0],y+b[1],z+b[2]];
    s.face([p,q,[x,y+h,z]],light,light===color ? 0 : 2);
    s.face([q,p,[x,y,z]],color);
  }
}

function casterStride(s, color, scale=1) {
  for (const d of casterPair) {
    const x = 0.255*d*scale;
    s.bind(d<0 ? LEG_L : LEG_R,x,0.64,0);
    s.cut(x,0,0.07,0.35*scale,0.23,0.49*scale,color,{top:0.76});
    s.prism(5,x,0.15,0,0.26*scale,0.58,0.30*scale,color,{top:1.12});
  }
  s.bind(STILL);
}

function casterRobe(s,cloth,edge,boots=casterInk) {
  casterStride(s,boots);
  s.prism(8,0,0.18,-0.055,1.18,0.14,1.02,edge,{top:0.92,base:true});
  s.prism(8,0,0.31,-0.055,1.10,0.53,0.95,cloth,{top:0.54});
  s.prism(6,0,0.76,0,0.61,0.61,0.53,cloth,{top:1.48});
  s.prism(6,0,0.76,0,0.74,0.14,0.68,0xfffbf5,casterDye);
  // 앞섶과 등 뒤의 긴 색띠로 양쪽에서 피아를 구별한다.
  s.box(0,0.18,0.46,0.34,0.65,0.08,edge,{top:0.53,turn:[-15,0,0]});
  s.box(0,0.23,-0.55,0.39,0.93,0.075,0xf7f3ff,{top:0.60,turn:[16,0,0],team:1});
  casterCrystal(s,0,0.69,0.37,0.29,0.32,casterGold);
}

// 손이나 소품을 앞으로 내밀 때 위팔은 어깨에 붙어 있도록 길이만 바꾼다.
function casterArm(s,d,palm,cloth,hand,reach=0.32) {
  const [x,y,z] = palm;
  s.bind(SPEAR_ARM,reach,0,z);
  casterLink(s,[0.36*d,1.22,0],palm,0.32,cloth,1.13, false,6);
  s.bind(SPEAR,reach);
  s.gem(x,y-0.135,z+0.055,0.36,0.32,0.36,hand);
}

function soulLantern(s) {
  const plum=0x632149, wine=0xa93c70, mint=0x42ffc1, brass=0xc6882c;
  casterRobe(s,0x40203d,plum);
  // 꺾인 후드와 찢어진 끝자락
  s.gem(0,1.21,-0.06,1.43,1.08,1.26,plum,{top:0.6,sides:7});
  casterLink(s,[0,2.04,-0.17],[-0.28,2.33,-0.76],0.73,plum,0.47);
  casterLink(s,[-0.28,2.33,-0.76],[-0.42,2.02,-1.05],0.39,wine,0);
  s.gem(0,1.2,0.23,1.18,0.97,0.88,0x28172c);
  s.gem(0,1.36,0.45,0.87,0.74,0.69,casterBone);
  s.box(0,1.39,0.695,0.38,0.16,0.14,casterBone);
  for(const d of casterPair) {
    casterLink(s,[0,2.13,0.45],[d*0.65,1.72,0.39],0.22,wine,0.79);
    casterLink(s,[d*0.62,1.76,0.39],[d*0.41,1.15,0.4],0.19,plum,0.6);
    s.gem(d*0.16,1.62,0.746,0.29,0.26,0.145,0x201327);
    s.gem(d*0.16,1.67,0.79,0.15,0.15,0.105,mint,casterLit);
    casterLink(s,[d*0.14,1.45,0.731],[d*0.175,1.23,0.77],0.125,casterBone,0.61);
    casterLink(s,[d*0.4,1.29,0],[d*0.95,1.52,-0.45],0.53,plum,0.1);
    casterLink(s,[d*0.25,0.72,0.11],[d*0.66,0.12,0.18],0.41,wine,0);
  }
  casterArm(s,-1,[-0.7,0.91,0.44],plum,casterBone,0.41);
  for (const d of casterPair) casterLink(s,[-0.7+d*0.09,0.97,0.56],[-0.74+d*0.14,0.75,0.76],0.113,casterBone,0.45);
  casterArm(s,1,[0.92,1.64,0.39],wine,casterBone,0.19);
  s.prism(5,0.92,1.28,0.48,0.085,0.36,0.085,brass);
  for (const y of [0.76,1.21]) s.prism(6,0.92,y,0.48,0.56,0.135,0.56,brass,{top:0.68,base:true});
  s.gem(0.92,0.84,0.48,0.4,0.39,0.4,mint,casterLit);
  for(const d of casterPair) for(const e of casterPair)
    s.box(0.92+d*0.16,0.85,0.48+e*0.14,0.057,0.38,0.057,brass);
  // 등불에서 빠져나온 혼은 발치에서 천천히 맴돈다.
  s.bind(SPIN,0.8,0,0.48);
  for (const d of casterPair) {
    s.gem(0.8+d*0.48,0.47,0.48,0.235,0.24,0.24,mint,casterLit);
    casterLink(s,[0.8+d*0.48,0.53,0.48],[0.8+d*0.36,0.36,0.48+d*0.28],0.18,mint,0,true);
  }
}

function voltCoil(s) {
  const yellow=0xffac18, coal=0x37334a, copper=0xb5521a, bolt=0x4beaff;
  casterStride(s,coal,1.38);
  s.cut(0,0.28,0,1.02,0.63,0.81,coal,{top:1.15});
  s.cut(0,0.66,0,1.19,0.8,0.94,yellow,{top:1.09});
  s.cut(0,0.71,-0.15,1.26,0.18,0.78,0xe5edff,casterDye);
  s.cut(0,1.28,0.04,0.87,0.64,0.86,coal);
  s.cut(0,1.63,0.11,0.98,0.43,1.0,yellow,{top:0.77});
  s.prism(8,0,1.63,0.43,0.53,0.21,0.53,casterInk,{turn:[90,0,0]});
  s.prism(8,0,1.63,0.63,0.33,0.072,0.33,bolt,{turn:[90,0,0],glow:true});
  for(const d of casterPair) {
    const x=d*0.78;
    s.bind(STILL).cut(x,1.03,0,0.66,0.54,0.77,yellow,{turn:[0,0,-12*d]});
    s.tilt(x,1.37,-0.16,[0,0,-13*d],()=>{
      s.prism(6,x,1.4,-0.16,0.24,0.81,0.24,coal);
      for(let k=0;k<3;k++) s.prism(7,x,1.58+k*0.18,-0.16,0.41-k*0.022,0.11,0.41-k*0.022,copper,{base:true});
      s.gem(x,2.1,-0.16,0.346,0.31,0.346,0xdce5ff);
    });
    casterArm(s,d,[d*0.65,1.055,0.86],yellow,coal,0.3);
    s.cut(d*0.68,0.77,0.81,0.45,0.43,0.46,coal);
    for(const y of [1.07,1.265]) s.cut(d*0.71,y,0.96,0.25,0.18,0.33,0x514e66);
  }
  const arc=(y,z,w,h)=>{
    const p=[[-w,y,z],[-w*0.57,y+h,z],[-w*0.19,y-h*0.17,z],[w*0.19,y+h*1.39,z],[w*0.64,y+h*0.23,z],[w,y+h*0.51,z]];
    for(let i=1;i<p.length;i++) casterLink(s,p[i-1],p[i],0.081,bolt,0.8,true,4);
  };
  arc(1.13,0.98,0.62,0.135);
  s.bind(STILL);
  arc(2.25,-0.16,0.97,0.145);
}

function frostSage(s) {
  const blue=0x294ec0, white=0xf6f2ff, ice=0x5be3ff;
  casterRobe(s,blue,white);
  s.gem(0,1.25,0,1.08,0.89,1.02,0x223078);
  s.cut(0,1.52,0.32,0.72,0.54,0.55,casterInk);
  s.gem(0,1.61,0.57,0.59,0.58,0.47,white,{turn:[151,0,0],top:0});
  s.prism(7,0,1.88,0,1.03,0.2,1.02,white,{top:1.09});
  for(let i=0;i<6;i++) {
    const a=i*Math.PI/3, x=Math.sin(a), z=Math.cos(a);
    casterLink(s,[x*0.48,2.0,z*0.48],[x*0.62,i ? 2.32 : 2.53,z*0.62],0.39,white,0, false,4);
  }
  casterCrystal(s,0,1.98,0.667,0.215,0.38,casterGold);
  for (const d of casterPair) {
    s.bind(STILL);
    casterLink(s,[0,1.596,0.615],[d*0.38,1.42,0.71],0.19,white,0.15);
    s.gem(d*0.55,1.04,0,0.66,0.48,0.79,white);
    casterArm(s,d,[d<0 ? -0.52 : 0.599,1.046,0.663],blue,white,0.2);
    s.bind(SPEAR,0.2);
    // 펼친 금장 마법책
    const bookX=0.557+d*0.264;
    s.tilt(0.557,1.2,0.819,[26,0,18*d],()=>{
      s.box(bookX,1.12,0.819,0.55,0.125,0.7,0x202954,{base:true});
      s.box(bookX,1.225,0.819,0.53,0.085,0.65,casterBone);
      s.box(bookX,1.11,1.16,0.55,0.13,0.037,casterGold);
    });
  }
  s.bind(SPIN,0.625,0,0.932);
  casterCrystal(s,0.625,1.545,0.932,0.423,0.88,0x2fb6eb,ice);
  for(const d of casterPair) casterCrystal(s,0.625+d*0.28,1.48,0.932,0.18,0.43,0x248fcd,0x97fbff);
}

function thornBloom(s) {
  const bark=0x7a3a1d, leaf=0x65ac15, lime=0xace327, pink=0xff4b79;
  casterStride(s,bark);
  s.gem(0,0.5,0,0.79,0.89,0.68,0x447428);
  s.prism(6,0,0.82,0,0.68,0.18,0.68,0xe1ffff,casterDye);
  s.gem(0,1.18,0.055,1.03,0.89,0.99,bark);
  for(const d of casterPair) {
    s.gem(d*0.18,1.493,0.492,0.197,0.208,0.134,0xffdf38,casterLit);
    s.gem(d*0.055,1.11,0.1,0.47,0.73,0.47,lime,{turn:[6,0,-d*80],top:0});
  }
  for(let i=0;i<8;i++) {
    const a=i*45;
    s.gem(0,0.85,0,0.39,0.74,0.36,i%2 ? leaf : lime,{top:0,turn:[130,a,0]});
    s.gem(0,1.96,0,0.58,0.98,0.43,i%2 ? leaf : 0x488014,{top:0,turn:[i===0 || i===7 ? 87 : 108,a+17,0]});
    s.gem(0,1.97,0,0.65,0.94,0.49,i%2 ? pink : 0xff755d,{top:0,turn:[i%2 ? 76 : 54,a,0]});
  }
  s.gem(0,2.02,0,0.77,0.52,0.77,0xffc219,{sides:8});
  casterCrystal(s,0,0.97,0.384,0.24,0.31,casterGold);
  casterArm(s,-1,[-0.78,1.09,0.41],bark,bark);
  casterArm(s,1,[0.79,1.06,0.4],bark,bark);
  casterLink(s,[0.61,0.38,0.42],[1.02,1.77,0.46],0.118,bark);
  s.gem(1,1.65,0.46,0.45,0.32,0.45,leaf);
  s.gem(1.03,1.8,0.46,0.36,0.48,0.35,pink,{turn:[0,0,-18],top:0});
  s.bind(SPIN);
  for(const d of casterPair) {
    const vine=[[0.19*d,0.12,0.79*d],[0.81*d,0.24,0.43*d],[0.87*d,0.46,-0.11*d],[0.56*d,0.65,-0.43*d]];
    for(let i=1;i<vine.length;i++) {
      casterLink(s,vine[i-1],vine[i],0.17,leaf,i===3 ? 0 : 0.93);
      const [x,y,z]=vine[i-1];
      casterLink(s,[x,y,z],[x*1.17,y+0.18,z*1.17],0.132,casterBone,0);
    }
  }
}

function quakeDrummer(s) {
  const skin=0xde3d33, hair=0x231c30, oak=0x7c3d1f, iron=0x494056;
  casterStride(s,skin,1.36);
  s.gem(0,0.39,0,1.43,1.02,1.09,0x693428);
  s.prism(7,0,0.51,0,1.2,0.165,1.0,0xffffff,casterDye);
  s.cut(0,1.32,0.015,1.03,0.77,0.86,skin);
  s.cut(0,1.2,0.37,0.93,0.365,0.6,0xc1322e);
  for(let i=0;i<3;i++) casterLink(s,[0,1.97-i*0.12,0.19-i*0.28],[0,2.52-i*0.15,-0.23-i*0.3],0.44,hair,0);
  for (const d of casterPair) {
    s.bind(STILL);
    s.box(d*0.215,1.635,0.45,0.345,0.188,0.09,hair,{turn:[0,0,18*d]});
    s.box(d*0.226,1.69,0.504,0.128,0.091,0.048,0xffcc38,{glow:true,turn:[0,0,18*d]});
    casterLink(s,[d*0.315,1.475,0.59],[d*0.305,1.76,0.66],0.18,casterBone,0);
    casterLink(s,[d*0.37,1.61,0.03],[d*0.746,1.96,-0.09],0.34,skin,0);
    s.gem(d*0.71,1.03,-0.05,0.79,0.59,0.85,iron);
    casterLink(s,[d*0.76,1.47,0.017],[d*0.95,1.74,0.03],0.19,casterBone,0);
    // 북채를 서로 다른 높이에서 내리친다.
    s.bind(TWIN_CLAW,d*0.67,1.23,0);
    casterLink(s,[d*0.72,1.26,0],[d*0.815,1.09,0.66],0.43,skin,0.79);
    s.gem(d*0.819,0.85,0.74,0.41,0.42,0.48,skin);
    const head=[d*0.42,1.29+d*0.2,1.05];
    casterLink(s,[d*0.97,0.96,0.65],head,0.111,oak);
    s.gem(head[0],head[1]-0.153,head[2],0.36,0.356,0.38,0xe7cb9d);
  }
  s.bind(STILL);
  for(let i=-2;i<=2;i++) casterLink(s,[0.2*i,1.21+0.03*Math.abs(i),0.475],[0.18*i,0.99+0.066*Math.abs(i),0.57],0.176,casterBone,0);
  s.prism(9,0,0.26,0.79,0.94,0.59,0.94,oak,{top:1.14,base:true});
  for(const [y,w] of [[0.25,0.978],[0.78,1.1]]) s.prism(9,0,y,0.79,w,0.111,w,0xe38c2d);
  s.prism(9,0,0.882,0.79,0.98,0.024,0.98,casterBone);
  casterCrystal(s,0,0.344,1.303,0.43,0.45,casterGold);
}

function voidShaper(s) {
  const robe=0x472267, rim=0xb765ff, star=0x3dfff5;
  s.gem(0,0.68,0,0.64,0.83,0.53,robe);
  s.prism(6,0,0.91,0,0.63,0.13,0.57,0xd1ffff,casterDye);
  s.gem(0,0.95,0,0.9,0.95,0.87,robe,{top:0,turn:[180,0,0]});
  for(let i=0;i<6;i++) {
    const turn=[146,i*60,0];
    s.gem(0,1,0,0.39,0.89,0.33,i%2 ? 0x8a3dc3 : 0x5c3185,{turn,top:0,sides:4});
  }
  s.gem(0,1.35,0.04,0.88,0.86,0.85,casterInk,{sides:5});
  casterLink(s,[0,1.86,0.08],[-0.12,2.28,-0.275],0.92,0x843dcc,0.59);
  casterLink(s,[-0.12,2.28,-0.275],[-0.24,2.62,-0.79],0.573,rim,0);
  casterCrystal(s,0,1.065,0.36,0.38,0.45,0xe9d0ff);
  casterCrystal(s,0,1.145,0.47,0.239,0.29,0x1dc1dc,star);
  for(const d of casterPair) {
    s.bind(STILL);
    casterLink(s,[0,1.61,0.46],[0.302*d,1.766,0.29],0.112,star,0.41,true,4);
    s.gem(d*0.23,1.21,0,0.4,0.63,0.53,rim,{top:0,turn:[-13,0,-d*62]});
    casterArm(s,d,[0.838*d,1.046,0.31],robe,0x321850);
    casterLink(s,[d*0.619,1.11,0.234],[d*0.69,0.585,0.11],0.38,0x933acf,0);
    // 8각 단면에 밝은 안쪽 테두리를 붙여 균열의 깊이를 만든다.
    const x=0.922*d;
    s.tilt(x,1.617,0.43,[-16,19*d,0],()=>{
      for(const [z,w,color,glow] of [[0.38,0.654,0x751acc,false],[0.47,0.57,0xe671ff,true],[0.531,0.445,0x210c41,false]]) {
        s.prism(8,x,1.617,z,w,0.084,w*1.132,color,{turn:[90,0,0],glow});
      }
      for(const k of casterPair) casterCrystal(s,x+0.207*k,1.984,0.52,0.134,0.18,rim);
    });
  }
}

function tideSage(s) {
  const mint=0x4ce6c8, teal=0x22adab, navy=0x244281, coral=0xeb433d;
  casterRobe(s,navy,0xc1e5fa,0x203971);
  s.gem(0,1.215,0.073,1.12,0.91,1.037,teal);
  // 나선 모양의 뿔소라와 산호 가지
  s.gem(0,1.79,-0.105,1.537,0.573,1.39,casterBone,{sides:8,top:0.76});
  s.gem(-0.08,2,-0.215,1.16,0.508,1.15,0xffcb99);
  s.gem(-0.19,2.26,-0.239,0.74,0.435,0.71,casterBone,{top:0});
  for (const d of casterPair) {
    const x=d*0.573;
    casterLink(s,[x,2,-0.12],[x*1.46,2.52,-0.334],0.134,coral,0.65);
    casterLink(s,[x*1.24,2.258,-0.219],[x*1.79,2.34,-0.24],0.124,coral,0.42);
    s.gem(d*0.23,1.51,0.48,0.287,0.29,0.169,0x142448);
    s.gem(d*0.23,1.565,0.548,0.157,0.17,0.11,0x43faff,casterLit);
    for (let i=0;i<2;i++) {
      const base=[d*(0.082+0.19*i),1.493,0.482], bend=[base[0]*1.7,1.113+0.13*i,0.713];
      casterLink(s,base,bend,0.18,mint,0.74);
      casterLink(s,bend,[bend[0]+d*0.15,bend[1]+0.068,0.854],0.14,mint,0.1);
    }
  }
  casterArm(s,-1,[-0.799,1.022,0.554],navy,mint,0.41);
  for(const d of casterPair) casterLink(s,[-0.8,1.054,0.66],[-0.794+d*0.169,1.19,0.837],0.112,mint,0.51);
  casterArm(s,1,[0.91,1.12,0.49],navy,mint,0.2);
  casterLink(s,[0.885,0.313,0.49],[0.943,1.76,0.49],0.123,0x833e1e);
  for(const d of casterPair) {
    const tip=[0.95+0.265*d,1.981,0.49];
    casterLink(s,[0.936,1.696,0.49],tip,0.131,casterGold,0.79);
    casterLink(s,tip,[0.95+0.221*d,2.313,0.49],0.117,casterGold,0);
  }
  casterLink(s,[0.94,1.756,0.49],[0.94,2.51,0.49],0.154,casterGold,0);
  s.gem(0.95,1.857,0.507,0.39,0.412,0.39,0xfce6ff,{sides:8});
  s.bind(SPIN);
  for(const d of casterPair) {
    const wave=[[-0.51*d,0.449,0.746*d],[0.318*d,0.21,0.773*d],[0.795*d,0.42,0.344*d],[0.72*d,0.719,-0.28*d]];
    for(let i=1;i<wave.length;i++) casterLink(s,wave[i-1],wave[i],0.153,0x1cdadd,1.19);
    casterLink(s,wave[3],[0.48*d,0.619,-0.535*d],0.21,0xafffff,0,true);
  }
}

function meteorWyrm(s) {
  const red=0xc02d31, wine=0x80222c, dark=0x352334;
  casterRobe(s,dark,casterGold,red);
  s.box(0,0.211,0.501,0.27,1.081,0.052,red,{turn:[-11,0,0]});
  casterCrystal(s,0,1.064,0.359,0.374,0.351,casterGold);
  s.gem(0,1.256,0,0.67,0.82,0.7,red);
  s.gem(0,1.583,0.063,0.98,0.67,0.979,red);
  s.cut(0,1.824,0.28,0.615,0.251,0.77,red,{turn:[-18,0,0]});
  s.cut(0,1.596,0.508,0.477,0.173,0.642,casterGold);
  for(const d of casterPair) {
    s.bind(STILL);
    casterLink(s,[d*0.29,2.084,-0.13],[d*0.66,2.438,-0.722],0.23,casterGold,0);
    casterLink(s,[d*0.34,1.796,0.066],[d*0.691,1.775,-0.54],0.31,wine,0);
    s.cut(d*0.312,1.907,0.304,0.266,0.177,0.333,casterInk);
    s.gem(d*0.34,1.941,0.437,0.127,0.114,0.13,0xffc332,casterLit);
    casterLink(s,[d*0.187,1.958,0.76],[d*0.187,1.826,0.744],0.101,casterBone,0);
    s.bind(d<0 ? WING_L : WING_R,d*0.359,1.321,-0.226);
    const root=[d*0.32,1.3,-0.24], peak=[d*0.943,1.822,-0.564], end=[d*1.363,0.844,-0.718];
    casterLink(s,root,peak,0.219,wine,0.73);
    casterLink(s,peak,end,0.165,wine,0);
    const hem=[root,[d*0.67,0.811,-0.38],[d*0.911,1.121,-0.514],end];
    for(let i=0;i<3;i++) {
      s.face([peak,hem[i],hem[i+1]],i%2 ? wine : red);
      s.face([peak,hem[i+1],hem[i]],i%2 ? wine : red);
    }
  }
  s.bind(STILL);
  casterLink(s,[0,0.478,-0.29],[-0.39,0.28,-0.885],0.367,red,0.65);
  casterLink(s,[-0.39,0.28,-0.885],[-0.69,0.51,-1.09],0.231,wine,0);
  casterArm(s,-1,[-0.61,0.849,0.491],dark,red);
  casterArm(s,1,[0.885,1.593,0.44],dark,red,0.49);
  for(const d of casterPair) casterLink(s,[0.885+d*0.105,1.59,0.516],[0.885+d*0.219,1.804,0.521],0.118,red,0.45);
  // 용암 주위에 갈라진 암편과 바람을 거스르는 불꼬리
  s.gem(0.91,1.861,0.425,0.649,0.604,0.651,0xff8419,{glow:true,sides:7});
  for(let i=0;i<5;i++) {
    const t=i*2*Math.PI/5;
    s.gem(0.914+0.231*Math.cos(t),1.961+Math.sin(i*3.56)*0.066,0.426+0.235*Math.sin(t),0.353,0.414,0.358,0x4d2632,{sides:4});
  }
  for(const i of [-1,0,1]) {
    casterLink(s,[0.923+i*0.143,2.21,0.34],[0.721+i*0.198,2.772-0.133*Math.abs(i),-0.321],0.25,i ? 0xff4e10 : 0xffd921,0,true);
  }
}

export const CASTER_MODELS = {
  undeadCaster: soulLantern, machineCaster: voltCoil, kingdomCaster: frostSage, plantCaster: thornBloom,
  monsterCaster: quakeDrummer, alienCaster: voidShaper, deepCaster: tideSage, dragonCaster: meteorWyrm,
};
