// 선체는 전장 좌표계에 고정하고 먼 행성만 카메라와 함께 움직인다.
import { TRI_BASES, TRI_X } from '../rules/triangle-map.js';
import { FIELD_HALF } from './layout.js';
import { Shape } from './shape.js';

const RAIL_LENGTH = 18;

export function shipRail() {
  const s = new Shape();
  const metal = 0x4e6076, edge = 0x8391a3, dark = 0x182433, inset = 0x0c1622;
  // 중심을 전장 끝에 두어 언덕 좌표와 섞이지 않게 한다. 통행 구역은 전부 비운다.
  s.box(0,0,1.22,RAIL_LENGTH,0.36,2.36,dark);
  s.box(0,0.32,0.28,RAIL_LENGTH,0.18,0.29,edge);
  s.box(0,0.35,1.9,RAIL_LENGTH,0.45,0.74,inset);
  s.box(0,0.77,1.82,RAIL_LENGTH,0.13,0.64,metal);
  for (const sign of [-1,1]) {
    s.cut(sign*5.38,0.36,0.95,7.05,0.41,1.04,metal,{top:0.97});
    s.box(sign*5.9,0.769,0.93,4.2,0.04,0.09,edge);
    s.cut(sign*8.4,0.41,1.56,1.12,0.61,1.54,dark,{top:0.79});
    for (let j=0; j<5; j++) s.box(sign*(2.16+j*0.28),0.77,0.95,0.13,0.04,0.54,inset);
  }
  s.cut(0,0.32,1.23,3.94,0.72,2.44,metal,{top:0.84});
  s.cut(0,0.92,1.44,3.18,0.47,1.71,dark,{top:0.84});
  s.box(0,1.37,1.47,1.67,0.045,0.39,0xffad45,{glow:true});
  s.box(0,0.65,0.24,2.75,0.38,0.13,inset);
  s.box(0,0.73,0.15,1.88,0.20,0.12,0xffce76,{glow:true});
  return s.finish();
}

export function drawShipRail(renderer, camera, depth, mirrored, time) {
  const width = camera.triangle ? TRI_X : FIELD_HALF;
  const draw = (x,z,angle,k,scale) => {
    if (!camera.unitVisible(mirrored ? -x : x,z)) return;
    renderer.model('ship-rail',x,0,z,angle,scale,0);
    const power = 0.43 + 0.09*Math.cos(time*2.2+k);
    renderer.flare?.(x,1.42,z,4.5,1.86,0,[1,0.48,0.09],power,2);
  };
  // 가로와 세로 난간의 끝이 모서리에서 정확히 만나도록 각 변의 조각 수를 따로 계산한다.
  const across = Math.round(2*width/RAIL_LENGTH), along = Math.round(2*depth/RAIL_LENGTH);
  const w = 2*width/across, h = 2*depth/along;
  for (const sign of [-1,1]) {
    for (let i=0; i<across; i++) {
      draw((i+0.5)*w-width,sign*depth,sign>0 ? 0 : Math.PI,i,w/RAIL_LENGTH);
    }
    for (let j=0; j<along; j++) {
      draw(sign*width,(j+0.5)*h-depth,sign*Math.PI/2,j,h/RAIL_LENGTH);
    }
  }
}

// uOrbit.x는 원경의 중심, y는 확대 전 전장 위쪽의 가시 반폭이다. 0이면 숲 또는 기지다.
export const STARSHIP_GLSL = `
uniform vec2 uOrbit;

float shipStars(vec2 p) {
  vec2 id = floor(p), uv = fract(p);
  vec2 d = uv - (0.15 + vec2(hash(id+3.123),hash(id+10.4))*0.7);
  float bright = hash(id+94.0);
  return smoothstep(0.72,1.0,bright) * exp(-dot(d,d)*195.0);
}

vec3 orbitalSky(vec2 at, float depth) {
  vec2 p = vec2((at.x - uOrbit.x) / uOrbit.y, (at.y + depth) / uFieldScale);
  vec2 st = vec2(p.x * uOrbit.y/uFieldScale,p.y);
  vec3 space = vec3(0.012,0.026,0.060) + vec3(0.074,0.105,0.186)*noise(st*0.038+26.4);
  space += vec3(0.72,0.84,1.0) * (0.84*shipStars(st*0.46)+0.53*shipStars(st*1.23));
  if (at.y > 0.0) return space;
  float horizon = p.y + 12.5 - p.x*p.x*14.8;
  float day = 1.0-smoothstep(-0.64,0.72,p.x);
  vec3 sky = space;
  if (horizon > 0.0) {
    // 지평선에서 구름이 압축되도록 구의 표면을 따라 표본을 뽑는다.
    vec2 uv = vec2(p.x*10.0 + uSkyTime*0.006, sqrt(horizon+0.012)*2.6);
    uv += (noise(uv*0.68)-0.5)*0.9;
    float f = noise(uv)*0.46 + noise(uv*2.6)*0.27 + noise(uv*6.7)*0.16
            + noise(uv*15.3)*0.08 + noise(uv*31.4)*0.03;
    vec3 water = mix(vec3(0.055,0.147,0.264),vec3(0.105,0.36,0.57),noise(uv*0.36));
    vec3 cloud = mix(vec3(0.43,0.60,0.78),vec3(1.0,0.99,0.96),smoothstep(0.48,0.74,f));
    sky = mix(water,cloud,smoothstep(0.432,0.637,f)) * (0.37 + 0.72*day);
    sky += vec3(0.072,0.262,0.51) * exp(-horizon*0.39);
  }
  float rim = abs(horizon);
  sky += (vec3(0.04,0.33,0.75)*exp(-rim*0.73) + vec3(0.72,0.93,1.0)*exp(-rim*3.2)) * (0.74+0.38*day);
  vec2 sun = vec2((p.x+0.65)*53.0,horizon);
  sky += vec3(1.0,0.62,0.27)*2.6/(1.0+0.25*dot(sun,sun));
  return sky;
}

// 8방향으로 깎인 도킹 해치. 화면 픽셀 크기를 선 폭에 반영해 축소해도 테두리가 떨리지 않는다.
vec3 dockingHatch(vec2 p, vec3 steel, float aa) {
  float r = length(p);
  float a = atan(p.y, p.x + 0.00001);
  float rim = min(abs(r-11.4),abs(r-8.65));
  vec3 metal = steel * (r>8.68 ? 0.77 : 0.92);
  float arc = abs(fract(a*2.54648+0.5)-0.5)*3.91;
  if (r>8.65) {
    metal *= 0.92+0.13*cos(floor(a*2.54648+0.5)*13.31);
    metal += 0.17*insetLine(r-10.99,0.057,aa);
    metal *= 1.0-0.66*insetLine(min(arc,abs(r-10.62)),0.051,aa);
    float bolt = length(vec2(arc-0.39,r-10.23));
    metal *= 1.0-0.82*insetLine(bolt,0.112,aa);
    float cut = max(min(abs(p.x),abs(p.y))-1.22, abs(r-9.59)-0.18);
    metal = mix(metal,vec3(0.018,0.045,0.068),1.0-smoothstep(0.17,0.26+aa,cut));
    metal += vec3(0.035,0.43,0.56)*exp(-max(cut,0.0)*1.85);
    metal += vec3(0.54,0.89,1.0)*(1.0-smoothstep(-aa,aa,cut));
  } else {
    vec2 q = abs(p);
    float crossTip = min(q.x,q.y) + 0.19*max(q.x,q.y) - 1.32;
    float diagonal = (abs(q.x-q.y)+0.22*(q.x+q.y))*0.7071 - 1.06;
    float star = min(crossTip,diagonal);
    metal *= 1.0-0.46*insetLine(min(abs(p.y),abs(r-7.65)),0.044,aa);
    metal *= 1.0-0.39*insetLine(abs(r-7.31),0.035,aa);
    metal *= 1.0 - (0.12+0.20*step(0.0,sin(8.0*a)))*(1.0-smoothstep(-aa,aa,star));
    metal += 0.115*insetLine(star,0.048,aa);
  }
  metal += vec3(0.22,0.26,0.28)*insetLine(rim-0.20,0.055,aa);
  metal *= 1.0-0.85*insetLine(rim,0.102,aa);
  return metal;
}

vec3 flightDeck(vec2 p, float pixel) {
  vec2 limit = vec2(uTriangle ? ${TRI_X.toFixed(1)} : FIELD_HALF, HALF_DEPTH*uFieldScale);
  vec2 fromEdge = limit-abs(p);
  float border = min(fromEdge.x,fromEdge.y);
  if (border < -2.1) return orbitalSky(p,limit.y);
  float aa = clamp(pixel*0.55,0.012,0.17);
  vec2 panel = vec2(17.6,LANE_WIDTH*0.5);
  vec2 tile = p/panel;
  tile.x += 0.5*mod(floor(tile.y),2.0);
  vec2 q = fract(tile)-0.5;
  vec2 gap = (0.5-abs(q))*panel;
  float dye = hash(floor(tile)+0.2);
  float d = min(min(gap.x,gap.y),(gap.x+gap.y-0.46)*0.7071);
  float grain = noise(p*vec2(5.3,14.2)) - 0.5;
  float brush = noise(p*vec2(0.72,12.6))-0.5;
  float scuff = noise(p*2.2);
  float stain = noise(p*0.24);
  vec3 steel = vec3(0.224,0.286,0.366) * (0.90+0.16*stain+0.07*scuff);
  vec3 plate = steel * (0.92+0.14*dye);
  // 접합부의 그림자, 반대편에 빛을 받는 좁은 모서리, 매립 볼트.
  float bevel = gap.x<gap.y ? -q.x : -q.y;
  plate += (0.079+0.15*bevel)*insetLine(d-0.107,0.041,aa);
  plate *= 1.0-0.65*insetLine(d,0.042,aa);
  plate *= 1.0-0.46*(1.0-smoothstep(-aa,aa,d));
  float rivet = length(gap-vec2(0.60,0.55));
  plate += 0.155*insetLine(rivet-0.137,0.036,aa);
  plate *= 1.0-0.83*insetLine(rivet,0.097,aa);
  if (length(p)<11.55) plate = dockingHatch(p,steel,aa);
  if (uTriangle) {
    const vec2 bases[3] = vec2[3](${TRI_BASES.map(({x,y}) => `vec2(${x.toFixed(6)},${y.toFixed(6)})`).join(', ')});
    const vec3 tones[3] = vec3[3](vec3(0.32,0.63,1.0),vec3(1.0,0.39,0.28),vec3(0.72,0.4,0.93));
    for (int i=0;i<3;i++) {
      float ring = length(p-bases[i]);
      plate = mix(plate,tones[i],0.81*insetLine(ring-5.0,0.13,aa));
    }
  } else {
    float rail = abs(abs(p.x) - WALL - FORT_BACK);
    plate *= 1.0-0.36*(1.0-smoothstep(1.85,2.02,rail));
    plate += vec3(0.27,0.22,0.105)*insetLine(rail-2.06,0.094,aa);
    if (abs(p.x)>WALL+3.0) {
      float lane = abs(fract(p.y/(LANE_WIDTH*uFieldScale)+0.5)-0.5)*LANE_WIDTH;
      float line = insetLine(lane-2.6,0.07,aa)*step(0.62,fract(p.x/4.0));
      plate += vec3(0.18,0.24,0.30)*line;
    }
  }
  // 가장자리의 착함 유도선과 대시, 황색 겹화살표, 갑판등의 반사광.
  if (border<6.0) {
    float along = fromEdge.y < fromEdge.x ? p.x : p.y;
    float x = abs(mod(along+18.0,36.0)-18.0);
    float paint = insetLine(border-1.65,0.09,aa)*step(4.5,x);
    paint = max(paint,insetLine(border-2.18,0.18,aa)*step(5.0,x)*step(0.5,fract(along/8.0)));
    float arrows = abs(x-abs(border-2.7)*0.77-1.17);
    float gold = insetLine(arrows-0.51,0.19,aa) * (1.0-smoothstep(1.08,1.20,abs(border-2.7)));
    plate = mix(plate,vec3(0.80,0.825,0.82),paint*(0.55+0.30*scuff));
    plate = mix(plate,vec3(1.0,0.61,0.12),gold*(0.68+0.23*scuff));
    plate *= 0.53+0.47*smoothstep(-0.15,1.3,border);
    float halfSide = fromEdge.y < fromEdge.x ? limit.x : limit.y;
    float span = 2.0*halfSide / round(2.0*halfSide/${RAIL_LENGTH.toFixed(1)});
    float dx = abs(mod(along+halfSide,span)-0.5*span);
    plate += vec3(0.60,0.30,0.07)*exp(-dx*dx*0.62-0.94*abs(border));
  }
  float shine = (p.x-uOrbit.x)/uOrbit.y + 0.65 + 0.0018*p.y;
  float sun = 1.0/(1.0+shine*shine*151.0);
  plate += vec3(0.46,0.290,0.13) * sun * (0.56+0.51*scuff+0.27*brush) * (0.69-0.31*p.y/limit.y);
  plate += vec3(0.024,0.071,0.12)*exp(-abs(p.y+limit.y)*0.082);
  return plate + (grain*0.044+brush*0.020+0.020*(scuff-0.5))*(1.0+sun);
}
`;
