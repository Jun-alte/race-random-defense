// 바닥 문양은 모두 전장 좌표를 쓴다. 확대하거나 시점을 움직여도 돌과 풀의 위치는 고정된다.
export const FIELD_ART_GLSL = `
uniform float uSkyTime;

float insetLine(float distanceToEdge, float width, float aa) {
  return 1.0 - smoothstep(width - aa, width + aa, abs(distanceToEdge));
}

// 성문 사이의 원형 포석. 닳은 황동 나침반의 긴 살은 양편의 탑을 가리킨다.
vec3 forum(vec2 p, vec3 ground, float aa, float grain) {
  float r = length(p);
  if (r >= 10.5) return ground;
  float a = atan(p.y, p.x + 0.0001);
  float band = floor(r * 0.80);
  float sectors = (band + 1.0) * 6.0;
  float arc = (a * 0.15915494 + 0.5) * sectors + band * 0.43;
  vec2 cell = vec2(arc, r * 0.80);
  vec2 uv = fract(cell) - 0.5;
  vec2 gap = (0.5 - abs(uv)) * vec2(1.18, 1.25);
  float seam = min(gap.x, gap.y);
  float dye = hash(floor(cell));
  float rim = 1.0 - smoothstep(0.02, 0.13 + aa, seam);
  float slope = gap.y < gap.x ? sin(a) * uv.y : cos(a) * uv.x;
  vec3 slate = mix(vec3(0.195,0.285,0.30), vec3(0.38,0.475,0.455), dye * 0.72 + 0.1);
  slate += vec3(0.07,0.11,0.09) * grain;
  slate *= 0.69 + 0.31 * smoothstep(0.0, 0.048 + aa, seam);
  slate += 0.19 * rim * slope;
  float oxidized = 0.5 + 0.5 * cos(a * 2.0 + 0.7);
  vec3 metal = mix(vec3(0.61,0.425,0.215), vec3(0.96,0.81,0.48), oxidized);
  float frame = min(min(abs(r-8.58),abs(r-7.47)), min(abs(r-6.18),abs(r-1.27)));
  float ticks = abs(fract(a * 10.1859 + 0.5) - 0.5) * 0.77;
  float notch = max(ticks,abs(r-8.02)*0.45);
  float rimline = min(frame, notch);
  slate = mix(slate, vec3(0.11,0.165,0.185), insetLine(rimline, 0.17, aa));
  slate = mix(slate, metal, insetLine(rimline, 0.073, aa) * 0.87);
  // 팔각 별의 금속 양쪽은 광원을 향한 면에 따라 명암이 다르다.
  vec2 axis = abs(p);
  vec2 crossAxis = vec2(max(axis.x,axis.y),min(axis.x,axis.y));
  vec2 diag = vec2(axis.x+axis.y, abs(axis.x-axis.y)) * 0.707107;
  float star = min(crossAxis.y + 0.215*crossAxis.x - 1.52, diag.y + 0.27*diag.x - 1.21);
  float facets = sin(8.0 * a);
  vec3 bronze = mix(vec3(0.39,0.305,0.195),vec3(0.78,0.635,0.36),step(0.0,facets));
  float insert = smoothstep(1.19,1.4,r);
  slate = mix(slate, vec3(0.095,0.17,0.195), (1.0-smoothstep(0.05,0.14+aa,star))*insert);
  slate = mix(slate,bronze,(1.0-smoothstep(-aa,aa,star))*insert);
  slate = mix(slate,metal,insetLine(star,0.045,aa)*insert);
  float gem = abs(p.x)+abs(p.y);
  slate = mix(slate,vec3(0.15,0.66,0.62) * (p.x > p.y ? 1.13 : 0.72),1.0-smoothstep(0.69,0.82,gem));
  slate = mix(slate,metal,insetLine(gem-0.84,0.075,aa));
  float worn = smoothstep(8.96, 10.22, r + (grain-0.5)*0.88 + (dye-0.5)*0.64);
  return mix(ground,slate,0.89*(1.0-worn));
}

// 큰 색 덩어리 위에 이끼, 키 작은 잎, 들꽃을 흩어 놓는다.
vec3 meadow(vec2 p, float patchTone, float leaf, float grain, float px) {
  vec3 green = mix(vec3(0.087,0.28,0.252), vec3(0.34,0.56,0.325), patchTone);
  green = mix(green, vec3(0.62,0.69,0.315), leaf*leaf*0.54);
  vec2 cuts = p * vec2(1.43,1.8);
  vec2 uv = fract(cuts);
  float face = step(uv.x,uv.y);
  float tip = hash(floor(cuts)+face*15.0);
  green += vec3(0.083,0.071,0.032) * (tip - 0.5) * (0.34+0.66*grain);
  vec2 m = p * 0.72;
  float seed = hash(floor(m) + 41.3);
  if (seed > 0.70) {
    vec2 q = fract(m)-0.5;
    q += (fract(vec2(13.0,57.0)*seed)-0.5)*0.42;
    q.x += (seed-0.79)*q.y*2.5;
    float blade = min(abs(q.x+q.y*0.50),abs(q.x-q.y*0.75))*1.7 + abs(q.y)*0.46;
    float tuft = 1.0-smoothstep(0.067,0.089+px*0.65,blade);
    green += (seed>0.84 ? vec3(0.116,0.138,0.066) : vec3(-0.09,-0.097,-0.025))*tuft;
    if (seed>0.974) {
      float bud = length(abs(q + vec2(0.0,0.083))-vec2(0.070,0.046));
      green = mix(green,seed > 0.99 ? vec3(1.0,0.84,0.40) : vec3(0.84,0.93,0.83),
                  0.77*(1.0-smoothstep(0.027,0.065+px*0.44,bud)));
    }
  }
  return green;
}

vec3 oldRoad(vec2 p, vec3 lawn, vec3 earth, float road, float off, float px, float grain) {
  vec3 color = mix(lawn, earth, road*0.65);
  if (road < 0.01) return color;
  vec2 cell = p / vec2(2.14,1.24);
  cell.x += mod(floor(cell.y),2.0)*0.5;
  vec2 st = fract(cell)-0.5;
  float dye = hash(floor(cell)+13.8);
  st.x += (dye-0.5)*0.18*st.y;
  vec2 d = abs(st) - vec2(0.46,0.445);
  float edge = max(max(d.x,d.y),(d.x+d.y+0.086+0.054*dye)*0.707) + (grain-0.5)*0.041;
  float aa = clamp(px*0.4,0.009,0.09);
  float tile = 1.0 - smoothstep(-aa,aa,edge);
  float bevel = smoothstep(-0.114,-0.035,edge);
  vec3 slab = mix(vec3(0.41,0.425,0.375),vec3(0.68,0.615,0.475),dye);
  slab += (d.x>d.y ? -st.x : st.y)*bevel*0.23;
  slab += 0.08*(grain-0.5);
  float moss = smoothstep(0.6,2.5,off) * (1.0-dye);
  vec3 joint = mix(vec3(0.237,0.285,0.24),lawn,0.24);
  return mix(color,mix(joint,slab,tile),road * (0.88 - moss*0.58));
}

// 느리게 지나가는 구름 그림자와 대기 색. 큰 파형만 써서 줌 아웃해도 깜박이지 않는다.
vec3 daylight(vec3 color, vec2 at, float broad) {
  vec2 uv = at * vec2(0.083,0.091) + uSkyTime * vec2(0.048,-0.025);
  float clouds = 0.53*sin(uv.x+uv.y*0.47) + 0.29*cos(uv.x*0.54-uv.y*1.7)
               + 0.18*sin(uv.x*2.4 + uv.y*0.68) + (broad-0.5)*0.6;
  float sun = smoothstep(-0.62,0.46,clouds);
  return color * mix(vec3(0.74,0.83,0.96), vec3(1.115,1.06,0.96),sun);
}
`;
