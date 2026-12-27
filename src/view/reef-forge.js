// 바닥을 기준으로 놓는 진영별 장식. 같은 조개와 날개를 건축 곳곳에 반복한다.
export function reefCoral(s, x, y, z, r) {
  s.prism(5, x, y, z, 0.34*r, 1.29*r, 0.31*r, 0xff6457, { top: 0.46, turn: [0, 0, 6] });
  for (const d of [-1, 1]) {
    const h = y + (d > 0 ? 0.42 : 0.21)*r;
    s.prism(5, x, h, z, 0.27*r, 0.67*r, 0.28*r, 0xff7963, { top: 0.71, turn: [0, 0, -d*56] });
    s.prism(5, x+d*0.51*r, h+0.29*r, z, 0.23*r, 0.47*r, 0.23*r, 0xff9a81, { top: 0.41 });
  }
}

export function reefShell(s, x, y, z, r) {
  for (let i = -2; i <= 2; i++) s.prism(5, x+i*0.17*r, y+0.11*r, z-0.21*r, 0.34*r,
    (1.48-Math.abs(i)*0.11)*r, 0.32*r, i % 2 ? 0xb47bdc : 0xe1abff, { top: 1.68, turn: [-12, 0, -21*i] });
  s.prism(8, x, y, z, 1.12*r, 0.4*r, 0.87*r, 0x683ca4, { top: 1.74 });
  s.prism(8, x, y+0.34*r, z, 2*r, 0.11*r, 1.56*r, 0x6fffe4, { glow: true });
  s.prism(8, x, y+0.39*r, z+0.14*r, 0.52*r, 0.38*r, 0.52*r, 0xb996f8, { top: 1.84 });
  s.prism(8, x, y+0.77*r, z+0.14*r, 0.96*r, 0.42*r, 0.96*r, 0xffe9fc, { top: 0.48, glow: true });
}

export function forgeWing(s, x, y, z, d, r) {
  for (let i = 0; i < 3; i++) s.prism(4, x+d*0.08*r, y, z, 0.54*r, (1.51-i*0.17)*r, 0.37*r,
    i % 2 ? 0xd84331 : 0xab2535, { top: 0.03, turn: [0, 0, -d*(27+21*i)] });
  s.prism(5, x, y, z+0.06*r, 0.28*r, 1.76*r, 0.27*r, 0xffbc40, { top: 0.04, turn: [0, 0, -d*26] });
}

export function forgeEgg(s, x, y, z, r) {
  s.prism(7, x, y, z, 0.74*r, 0.51*r, 0.74*r, 0x422537, { top: 1.66 });
  s.prism(7, x, y+0.5*r, z, 1.25*r, 0.2*r, 1.25*r, 0xff7326, { glow: true });
  s.prism(7, x, y+0.69*r, z, 1.23*r, 0.83*r, 1.23*r, 0x562d3a, { top: 0.41 });
  s.prism(7, x, y+1.51*r, z, 0.52*r, 0.1*r, 0.52*r, 0xffbd45, { top: 0.56, glow: true });
}

export function forgeSpire(s, x, y, z, r) {
  for (let i = -1; i <= 1; i++) {
    const h = i ? 0.63 + i*0.17 : 1.34;
    s.prism(6, x+i*0.45*r, y, z, 0.59*r, h*r, 0.63*r, 0x352335, { top: 0.82 });
    s.prism(6, x+i*0.45*r, y+h*r, z, 0.49*r, 0.14*r, 0.51*r, 0xff6522, { glow: true });
    s.prism(6, x+i*0.45*r, y+(h+0.14)*r, z, 0.49*r, 0.37*r, 0.51*r, 0x70353d, { top: 0.37 });
  }
}
