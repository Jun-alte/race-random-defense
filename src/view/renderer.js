// WebGL2 렌더러. 그래픽 API 호출은 이 파일에만 둔다.
// 장면은 프레임마다 begin → model, cube, light, mark → end 순서로 부른다.

import { EDGE, HALF_DEPTH, LANE_WIDTH, WALL } from '../rules/data.js';
import { TRI_X, TRI_BASES } from '../rules/triangle-map.js';
import { FORT_BACK } from './fort.js';
import { FIELD_ART_GLSL } from './field-art.js';
import { STARSHIP_GLSL } from './starship.js';
import { BASE_BACK, BASE_HALF, BASE_HEIGHT, BASE_SPLIT, CLIFF, FIELD_HALF } from './layout.js';
import { JOINT_GLSL, SHADE_GLSL, SUN, TEAM_COLORS } from './look.js';
import { lookAt, multiply, perspective } from './matrix.js';
import { FLAT_POINTS, buildScenery, buildTerrain } from './scenery.js';
import { VERTEX_FLOATS } from './shape.js';

const MODEL_FLOATS = 12; // 모델 하나: x, y, z, 방향, 크기, 걸음, 공격, 쓰러짐, 추위, 피격 기울기 x·z, 진영
const CUBE_FLOATS = 12; // 상자 하나: x, y, z, yaw, 가로, 높이, 길이, pitch, r, g, b, 빛남
const MARK_FLOATS = 9; // 바닥 표시 하나: x, z, 가로, 세로, r, g, b, a, 종류
const GROUND_FLOATS = 7; // 땅의 꼭짓점 하나: 위치 3, 법선 3, 칠 1 (scenery.js의 buildTerrain)
const MARK_KINDS = { cell: 0, ring: 1, disc: 2, lane: 3, zone: 4, slab: 5, sigil: 6, glow: 2 }; // 셰이더에서 그리는 모양

// 셰이더에서 쓰는 배치의 숫자
const PLACE_GLSL = Object.entries({
  HALF_DEPTH, LANE_WIDTH, EDGE, WALL, FORT_BACK, BASE_BACK, BASE_HALF, BASE_HEIGHT, BASE_SPLIT, CLIFF, FIELD_HALF,
}).map(([name, value]) => `#define ${name} (${value.toFixed(3)})\n`).join('') + `
uniform highp float uFieldScale;
// 팀전 지형은 배치 기지와 분리되어 전장 뒤쪽도 평지이다.
bool onHill(float z) { return uFieldScale == 1.0 && z < CLIFF; }
`;

// 언덕 위에 있는 것은 늘 제자리에 그리고, 전장에 있는 것은 전장을 민 만큼 옮겨 그린다. 그늘과 색은 모두 옮기기 전의 자리로 셈한다
const SLIDE_GLSL = `
uniform mat4 uMatrix;
uniform float uSlide;
vec4 onScreen(vec3 p, bool hill) {
  return uMatrix * vec4(p.x - (hill ? 0.0 : uSlide), p.yz, 1.0);
}`;

// 전장과 기지의 바깥은 색을 가라앉혀 싸움보다 눈에 덜 띄게 한다
const QUIET_GLSL = `
float outside(vec2 at) {
  if (uFieldScale > 1.0) return max(abs(at.y) - HALF_DEPTH * uFieldScale, abs(at.x) - FIELD_HALF);
  return max(max(at.y - HALF_DEPTH, BASE_BACK - at.y), abs(at.x) - (at.y < CLIFF ? BASE_HALF : FIELD_HALF));
}
vec3 quiet(vec3 color, vec2 at) {
  float light = dot(color, vec3(0.3, 0.55, 0.15));
  return mix(color, light * vec3(0.62, 0.74, 0.68), 0.55 * smoothstep(1.0, 8.0, outside(at)));
}`;

const MODEL_VERTEX = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec4 aColor;
layout(location = 3) in vec4 aJoint;
layout(location = 4) in vec4 iPlace;
layout(location = 5) in vec4 iState;
layout(location = 6) in vec4 iReaction;
uniform vec3 uTeam[3];
uniform float uTime;
uniform bool uShadow;
uniform bool uShipLight;
uniform vec2 uFortScale;
out vec4 vColor;
${PLACE_GLSL}
${SLIDE_GLSL}
${JOINT_GLSL}
${SHADE_GLSL}
${QUIET_GLSL}
void main() {
  vec3 p = aPos, n = aNormal;
  moveJoint(p, n, aJoint, iState.y, iState.z, uTime);
  // 성벽·잔해와 양 끝 망루만 길의 너비 방향으로 늘린다.
  if (any(notEqual(uFortScale, vec2(1.0)))) {
    p.xz *= uFortScale;
    n.xz /= uFortScale;
    n = normalize(n);
  }

  // 쓰러지는 유닛은 뒤로 누웠다가 마지막에 땅으로 가라앉는다
  float fall = max(iState.w, 0.0);
  if (fall > 0.0) {
    float a = -1.5 * smoothstep(0.0, 0.35, fall);
    float s = sin(a), c = cos(a);
    p = vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
    n = vec3(n.x, c * n.y - s * n.z, s * n.y + c * n.z);
    p.y += 0.28 * smoothstep(0.0, 0.35, fall) - 1.1 * smoothstep(0.55, 1.0, fall);
  }

  float s = sin(iPlace.w), c = cos(iPlace.w);
  p *= abs(iState.x);
  p = vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x) + iPlace.xyz;
  n = vec3(c * n.x + s * n.z, n.y, c * n.z - s * n.x);

  // 발을 축으로 피격 방향으로 기울인다. 그림자도 같은 회전을 따른다.
  vec2 lean = iReaction.yz;
  float sin2 = dot(lean, lean);
  if (sin2 > 0.000001) {
    float co = sqrt(max(0.0, 1.0 - sin2));
    vec3 axis = vec3(lean.y, 0.0, -lean.x);
    vec3 foot = p - iPlace.xyz;
    foot = co * foot + cross(axis, foot) + axis * dot(axis, foot) / (1.0 + co);
    n = co * n + cross(axis, n) + axis * dot(axis, n) / (1.0 + co);
    p = foot + iPlace.xyz;
  }
  bool hill = onHill(iPlace.z);
  if (uShadow) {
    // 전장도 언덕 위도 평평하므로 햇빛 방향으로 눌러 붙이면 정확한 그림자가 된다
    float ground = hill ? BASE_HEIGHT : 0.0;
    vec2 sun = uShipLight ? vec2(-0.64,-0.46) : vec2(${SUN[0] / SUN[1]}, ${SUN[2] / SUN[1]});
    p.xz -= sun * max(p.y - ground, 0.0);
    p.y = ground;
    vColor = uShipLight ? vec4(0.012,0.024,0.051,0.59) : vec4(0.047,0.049,0.14,0.44);
  } else {
    vec3 team = uTeam[int(iReaction.w + 0.5)];
    vec3 lit = shade(aColor,n,team);
    if (uShipLight && aColor.a <= 1.5) {
      // 갑판 왼쪽 뒤의 태양과 푸른 행성. 모서리의 반사광은 빛 방향과 카메라의 중간에서 강해진다.
      vec3 base = mix(aColor.rgb,team*(0.56+0.43*dot(aColor.rgb,vec3(0.30,0.55,0.15))),aColor.a);
      float diffuse = max(0.0,dot(n,vec3(-0.502,0.786,-0.361)));
      float glossy = max(0.0,dot(n,vec3(-0.304,0.937,0.17)));
      float trim = max(0.0,dot(n,vec3(0.796,0.485,-0.36)));
      vec3 bounceLight = mix(vec3(0.19,0.206,0.27),vec3(0.47,0.55,0.72),0.53+0.47*n.y);
      lit = base*(bounceLight+vec3(0.81,0.65,0.46)*diffuse);
      lit += vec3(0.39,0.30,0.19)*pow(glossy,36.0) + vec3(0.10,0.24,0.37)*pow(trim,8.0);
    }
    lit *= 1.0-0.3*fall;
    // 차가운 역광으로 윤곽을 잡고 발과 성벽 밑동의 틈새를 어둡게 한다.
    float rim = 1.0 - clamp(dot(n,vec3(0.0,0.72,0.694)),0.0,1.0);
    float bounce = smoothstep(0.03,1.26,(p.y-iPlace.y)/max(abs(iState.x),0.05));
    lit *= mix(vec3(0.67,0.705,0.78),vec3(1.0),bounce);
    lit += vec3(0.18,0.226,0.25) * rim*rim*rim * bounce * (0.6+0.4*n.y);
    // 추우면 푸르스름해진다. 진영 색을 입힌 곳은 조금만 물들여야 어느 편인지 알 수 있다.
    float keep = aColor.a > 1.5 ? 0.6 : aColor.a;
    bool cloaked = iReaction.x < 0.0;
    if (cloaked) lit = mix(lit, vec3(0.6, 0.36, 0.94), 0.56);
    lit = mix(lit, vec3(0.45, 0.80, 1.0), (cloaked ? -iReaction.x-1.0 : iReaction.x) * (0.62 - 0.42 * keep));
    float flash = max(-iState.w, 0.0); // 1까지는 하얗게, 1을 넘으면 넘은 만큼 붉게 번쩍인다
    lit = flash > 1.0 ? mix(lit, vec3(1.0, 0.15, 0.08), flash - 1.0) : mix(lit, vec3(1.0), flash);
    vColor = vec4(quiet(lit, p.xz), cloaked ? -1.0 : 1.0);
  }
  gl_Position = onScreen(p, hill);
}`;

const PLAIN_FRAGMENT = `#version 300 es
precision mediump float;
in vec4 vColor;
out vec4 outColor;
void main() {
  if (vColor.a < 0.0 && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 3.0) < 1.0) discard;
  outColor = vec4(vColor.rgb, abs(vColor.a));
}`;

const CUBE_VERTEX = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec4 iPlace;
layout(location = 3) in vec4 iSize;
layout(location = 4) in vec4 iColor;
uniform bool uLight;
out vec4 vColor;
${PLACE_GLSL}
${SLIDE_GLSL}
${SHADE_GLSL}
void main() {
  float s = sin(iSize.w), c = cos(iSize.w);
  mat3 pitch = mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c);
  s = sin(iPlace.w); c = cos(iPlace.w);
  mat3 turn = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c) * pitch;
  // 빛은 위로 갈수록 옅어진다. 화면에 더해 그리므로 세기를 색에 곱해 둔다.
  vec3 lit = uLight
    ? iColor.rgb * iColor.a * (0.5 - aPos.y)
    : shade(vec4(iColor.rgb, iColor.a > 0.5 ? 2.0 : 0.0), turn * aNormal, vec3(0.0));
  vColor = vec4(lit, 1.0);
  gl_Position = onScreen(turn * (aPos * iSize.xyz) + iPlace.xyz, onHill(iPlace.z));
}`;

const MARK_VERTEX = `#version 300 es
layout(location = 0) in vec4 iRect;
layout(location = 1) in vec4 iColor;
layout(location = 2) in float iKind;
out vec2 vAt;
out float vZ;
flat out vec2 vHalf;
flat out vec4 vTint;
flat out int vKind;
flat out int vHill;
${PLACE_GLSL}
${SLIDE_GLSL}
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vHalf = iRect.zw * 0.5;
  vAt = corner * vHalf;
  vTint = iColor;
  vKind = int(iKind + 0.5);
  bool hill = onHill(iRect.y);
  vHill = hill ? 1 : 0;
  vZ = iRect.y + vAt.y;
  gl_Position = onScreen(vec3(iRect.x + vAt.x, hill ? BASE_HEIGHT : 0.0, vZ), hill);
}`;

const MARK_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vAt;
in float vZ;
flat in vec2 vHalf;
flat in vec4 vTint;
flat in int vKind;
flat in int vHill;
uniform float uTime;
out vec4 outColor;
${PLACE_GLSL}
void main() {
  if (onHill(vZ) != (vHill == 1)) discard; // 절벽 너머로 삐져나온 부분
  float a;
  if (vKind == 6) {
    // 탑과 수호자의 주춧돌. 방사형 포석과 황동 테두리 안에서 진영색 빛이 순환한다.
    vec2 p = vAt / vHalf;
    float r = length(p);
    float aa = clamp(fwidth(r),0.002,0.035);
    if (r > 1.0) discard;
    float angle = atan(p.y,p.x+0.0001);
    float blocks = angle * 3.819719 + 12.0;
    float side = fract(blocks);
    float mortar = smoothstep(0.012,0.083,min(side,1.0-side));
    float ring = min(abs(r-0.72),abs(r-0.926));
    vec3 stone = vec3(0.15,0.222,0.258) * (0.74 + 0.36*mortar + 0.2*fract(floor(blocks)*0.618));
    stone *= 0.68 + 0.32 * smoothstep(0.01,0.06,ring);
    float inset = 1.0-smoothstep(0.0,aa,ring-0.010);
    vec3 gold = vec3(0.92,0.715,0.354)*(0.87+0.13*sin(angle-0.8));
    stone = mix(stone,gold,inset);
    float stud = abs(r-0.825)+abs(fract(blocks*0.5)-0.5)*0.44;
    float pulse = 0.7+0.3*sin(3.0*angle-uTime*1.3);
    stone = mix(stone, mix(vTint.rgb,vec3(1.0),0.32)*pulse, 1.0-smoothstep(0.038,0.06,stud));
    float band = 1.0-smoothstep(0.018,0.062+aa,abs(r-0.628));
    float glow = max(0.0,1.0-4.0*abs(r-0.62));
    stone += (0.78*band+0.34*glow*glow)*vTint.rgb*(0.65+0.52*pulse);
    outColor = vec4(stone,vTint.a*(1.0-smoothstep(0.954,1.0,r)));
    return;
  }
  if (vKind == 5) {
    // 모서리를 깎고 윗면과 아래 단차를 나눠 그린 배치용 석판.
    vec2 q = abs(vAt) - vHalf;
    float edge = max(max(q.x, q.y), (q.x + q.y + 0.38) * 0.707);
    float aa = clamp(fwidth(edge), 0.015, 0.13);
    float bevel = smoothstep(-0.265, -0.118, edge);
    float border = smoothstep(-0.093-aa, -0.093+aa, edge);
    float light = (q.x > q.y ? -vAt.x : -vAt.y) * 0.093;
    vec3 stone = vTint.rgb * (0.93 - 0.096*vAt.y) + bevel * light;
    stone = mix(stone, vec3(0.084,0.143,0.16), border);
    float groove = abs(edge + 0.33);
    stone *= 1.0 - 0.24 * (1.0 - smoothstep(0.01, 0.025 + aa, groove));
    float diamond = abs(vAt.x) + abs(vAt.y);
    float gem = 1.0 - smoothstep(0.0, aa, abs(diamond - 0.26) - 0.014);
    stone = mix(stone, vec3(0.76,0.795,0.711), gem * 0.61);
    outColor = vec4(stone, vTint.a * (1.0 - smoothstep(-aa, 0.0, edge)));
    return;
  }
  if (vKind == 0) {
    // 모서리가 둥근 네모. 속은 옅고 테두리는 진하다.
    vec2 q = abs(vAt) - vHalf + 0.7;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.7;
    float soft = max(fwidth(d), 0.01);
    a = (1.0 - smoothstep(-soft, 0.0, d)) * mix(0.45, 1.0, smoothstep(-0.2 - soft, -0.2, d));
  } else if (vKind >= 3) {
    // 전장의 끝에서 뻗은 길. 양옆에 줄이 있고, 화살표가 나아가는 쪽으로 흐른다. 가로가 음수면 -x로 뻗는다.
    // 3은 멀어질수록 옅어지고, 4는 끝까지 고르게 칠하고 끝에도 줄을 긋는다.
    vec2 p = vAt / vHalf;
    float ahead = (p.x + 1.0) * abs(vHalf.x);
    float beside = abs(p.y);
    float arrow = fract((ahead + beside * 1.8) / 3.6 - uTime * 0.8);
    arrow = smoothstep(0.58, 0.64, arrow) * (1.0 - smoothstep(0.94, 1.0, arrow)) * (1.0 - smoothstep(0.72, 0.8, beside));
    float line = smoothstep(0.88, 0.91, beside) * (1.0 - smoothstep(0.96, 0.99, beside));
    float inside = 1.0 - step(0.96, beside);
    if (vKind == 4) line = max(line, inside * step(2.0 * abs(vHalf.x) - 0.4, ahead));
    a = (vKind == 4 ? 1.0 : 1.0 - smoothstep(-0.2, 1.0, p.x)) * max(0.26 * inside, max(line, arrow));
  } else {
    float r = length(vAt / vHalf);
    float soft = max(fwidth(r), 0.01);
    a = vKind == 1
      ? smoothstep(0.80 - soft, 0.80, r) * (1.0 - smoothstep(1.0 - soft, 1.0, r))
      : (1.0 - smoothstep(0.0, 1.0, r));
  }
  outColor = vec4(vTint.rgb, vTint.a * a);
}`;

const GROUND_VERTEX = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in float aPaint;
out vec3 vPos;
flat out vec3 vNormal;
flat out float vPaint;
${SLIDE_GLSL}
void main() {
  vPos = aPos;
  vNormal = aNormal;
  vPaint = aPaint;
  gl_Position = onScreen(aPos, aPos.y != 0.0); // 높이가 0인 것은 전장의 바닥뿐이다. 절벽은 언덕에 붙어 있다
}`;

const GROUND_FRAGMENT = `#version 300 es
precision highp float;
in vec3 vPos;
flat in vec3 vNormal;
flat in float vPaint;
uniform vec3 uSoil[2];
uniform bool uTriangle;
out vec4 outColor;
${PLACE_GLSL}
${SHADE_GLSL}
${QUIET_GLSL}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
}

${FIELD_ART_GLSL}
${STARSHIP_GLSL}
// 세 탑에서 중앙 광장까지의 포석길. 배경 장식은 지면에만 그려 부대와 겹치지 않는다.
vec3 threeRoads(vec2 p, vec3 grass, float broad, float fine, float grain) {
  float aa = clamp(max(fwidth(p.x), fwidth(p.y)), 0.012, 0.16);
  vec3 ground = mix(grass, vec3(0.13, 0.42, 0.37), 0.23 + 0.08 * fine);
  float radius = length(p);
  const vec2 bases[3] = vec2[3](${TRI_BASES.map(({x,y}) => `vec2(${x.toFixed(6)}, ${y.toFixed(6)})`).join(", ")});
  const vec3 dyes[3] = vec3[3](vec3(0.32, 0.63, 1.0), vec3(1.0, 0.39, 0.28), vec3(0.72, 0.4, 0.93));
  for (int i = 0; i < 3; ++i) {
    vec2 base = bases[i], axis = normalize(base);
    float along = dot(p, axis), across = dot(p, vec2(-axis.y, axis.x));
    float distanceToBase = length(p - base);
    float off = abs(across) + 0.7 * (fine - 0.5) + 0.24 * (grain - 0.5);
    float road = smoothstep(0.0, 3.0, along) * (1.0 - smoothstep(2.15, 3.5, off))
               * (1.0 - smoothstep(length(base), length(base) + 2.0, along));
    vec2 tile = vec2(along / 1.45, across / 1.14);
    tile.x += 0.5 * mod(floor(tile.y), 2.0);
    vec2 block = abs(fract(tile) - 0.5);
    float edge = max(max(block.x, block.y), 0.72 * (block.x + block.y + 0.22) - 0.31);
    float paving = (1.0 - smoothstep(0.41 - aa, 0.45 + aa, edge)) * (1.0 - smoothstep(1.4, 2.6, off));
    float rock = hash(floor(tile) + float(i) * 31.68);
    vec3 earth = mix(vec3(0.63, 0.52, 0.37), vec3(0.84, 0.74, 0.55), rock * 0.45 + 0.3);
    ground = mix(ground, earth * (0.90 + 0.17 * paving + 0.08 * fine), road * 0.78);
    float footing = 1.0 - smoothstep(0.68, 0.86, abs(length(base) - along - 8.8));
    footing *= 1.0 - smoothstep(10.0, 10.5, abs(across));
    ground = mix(ground, vec3(0.45,0.46,0.42) + 0.13 * rock, footing);
    float pad = 1.0 - smoothstep(4.5, 4.8, distanceToBase);
    ground = mix(ground, mix(vec3(0.58,0.58,0.52), dyes[i], 0.22) * (0.84 + 0.25 * rock), pad);
    float band = abs(distanceToBase - 5.0);
    ground = mix(ground, dyes[i], 0.83 * (1.0 - smoothstep(0.08, 0.18 + aa, band)));
  }
  // 동심원의 돌마다 방향을 어긋나게 하고 세 길에 삼각형 금속 상감을 넣는다.
  if (radius < 7.3) {
    float angle = atan(p.y, p.x + 0.0001);
    float ring = floor(radius / 1.26);
    float a = (angle / 6.2831853 + 0.5) * (ring + 1.0) * 5.0 + ring * 0.47;
    float seam = min(abs(fract(a + 0.5) - 0.5), abs(fract(radius / 1.26 + 0.5) - 0.5));
    float slab = hash(vec2(floor(a + 0.5), ring));
    vec3 stone = mix(vec3(0.50,0.49,0.46), vec3(0.77,0.73,0.62), slab * 0.49 + 0.35);
    stone *= 0.79 + 0.21 * smoothstep(0.008, 0.052 + aa, seam);
    if (radius < 1.7) stone = vec3(0.38,0.41,0.40);
    float groove = min(min(abs(radius - 6.02), abs(radius - 6.74)), abs(radius - 1.74));
    float crest = cos(angle * 3.0 - 1.5707963) * 0.83 + 3.52;
    groove = min(groove, abs(radius - crest));
    stone = mix(stone, vec3(0.30,0.29,0.26), 1.0 - smoothstep(0.14,0.22+aa,groove));
    stone = mix(stone, vec3(0.95,0.75,0.34), 1.0 - smoothstep(0.06,0.11+aa,groove));
    ground = mix(ground, stone, 1.0 - smoothstep(6.96, 7.18, radius));
  }
  float edge = max(abs(p.x) - ${TRI_X.toFixed(1)}, abs(p.y) - HALF_DEPTH) + (fine - 0.5) * 1.55;
  vec3 woods = mix(vec3(0.10,0.24,0.20), vec3(0.23,0.44,0.31), broad);
  return mix(ground, woods, smoothstep(-0.35, 1.9, edge)) * (0.95 + 0.1 * grain);
}

void main() {
  if (uOrbit.y > 0.0) {
    float px = max(fwidth(vPos.x),fwidth(vPos.z));
    outColor = vec4(flightDeck(vPos.xz,px),1.0);
    return;
  }
  // 크기가 다른 풀밭을 겹쳐 불규칙한 덩어리와 두세 단계의 잎 색을 만든다.
  vec2 at = vPos.xz;
  float broad = noise(at * 0.084 + 9.0);
  float fine = noise(at * vec2(0.26, 0.34) + 40.0 + broad);
  float grain = noise(at * vec2(0.91, 1.23) + 4.0);
  float field = 0.51 * broad + 0.37 * fine + 0.12 * grain;
  float leaf = 0.34 * field + 0.35 * smoothstep(0.33, 0.40, field)
             + 0.21 * smoothstep(0.52, 0.57, field) + 0.10 * smoothstep(0.65, 0.69, field);
  float pixel = max(fwidth(at.x), fwidth(at.y));
  vec3 color = meadow(at, field, leaf, grain, pixel);
  if (uTriangle) {
    outColor = vec4(daylight(threeRoads(at, color, broad, fine, grain),at,broad), 1.0);
    return;
  }
  vec3 soil = (vPos.x < 0.0 ? uSoil[0] : uSoil[1]) * (0.88 + 0.24 * broad);
  float away = outside(at) + (fine - 0.5) * 2.5, road = 0.0;

  if (vPaint > 0.0) {
    // 절벽의 바위. 밑으로 갈수록 그늘진다.
    color = shade(vec4(mix(vec3(0.82, 0.77, 0.70), soil, 0.25) * vPaint, 0.0), vNormal, vec3(0.0));
    color *= mix(0.58, 1.0, smoothstep(0.0, 0.7 * BASE_HEIGHT, vPos.y));
  } else {
    if (vPaint < -2.5) {
      color *= 0.72;
    } else if (vPos.y > 1.0) {
      // 모든 배치판은 플레이어 시점에서 왼쪽에 있는 언덕을 사용한다.
      // 판 아래의 청석 기초와 광산의 흙바닥을 나눈다.
      vec2 slab = abs(at-vec2(-(BASE_SPLIT+BASE_HALF)*0.5,(BASE_BACK+CLIFF)*0.5));
      vec2 board = slab-vec2((BASE_HALF-BASE_SPLIT)*0.5+0.33,(CLIFF-BASE_BACK)*0.5);
      float edge = max(board.x,board.y);
      color = mix(color,soil,0.55*smoothstep(0.0,5.0,BASE_BACK-at.y));
      color = mix(color,vec3(0.083,0.13,0.165),1.0-smoothstep(0.0,0.52,edge));
    } else {
      // 성문을 잇는 다섯 흙길. 가장자리는 잔디가 듬성듬성 덮고 있다.
      float far = abs(at.x);
      float laneWidth = LANE_WIDTH * uFieldScale;
      float lane = round(at.y / laneWidth);
      float across = at.y - laneWidth * lane + (broad - 0.5) * 0.75;
      float off = abs(across) / uFieldScale + (fine - 0.5) * 1.08 + (grain - 0.5) * 0.54;
      float behind = smoothstep(WALL - 5.0, WALL + 4.0, far);
      road = (1.0 - smoothstep(1.48, 2.58, off)) * step(abs(at.y), HALF_DEPTH * uFieldScale);
      color = mix(color, soil, 0.48 * behind);
      vec3 earth = mix(vec3(0.48, 0.411, 0.304), soil, 0.33 * behind);
      vec2 path = vec2(at.x + lane*3.33, across + 0.17 * (fine-0.5));
      color = oldRoad(path, color, earth, road, off, pixel, grain);
      if (far < 10.5 && abs(at.y) < 10.5) color = forum(at, color, clamp(pixel*0.57,0.01,0.136), grain);
      // 성벽이 선 돌바닥. 밝은 돌에 짙은 테두리를 둘러서, 유닛이 몰려도 무너진 뒤에도 성벽이 선 줄이 보인다.
      float aside = abs(abs(vPos.x) - WALL - FORT_BACK);
      if (aside < 2.3 && abs(vPos.z) < HALF_DEPTH * uFieldScale + 1.2) {
        float block = hash(floor(vec2(abs(vPos.x) - WALL, vPos.z) / vec2(1.15, 1.05)) + 7.0);
        color = mix(vec3(0.86, 0.84, 0.78), soil, 0.2) * (aside > 1.95 ? 0.42 : 0.9 + 0.14 * block);
        road = 1.0;
      }
      if (uFieldScale == 1.0) color *= 0.7 + 0.3 * smoothstep(CLIFF + 0.9, CLIFF + 3.0, vPos.z); // 절벽 밑은 그늘진다
    }
    color = mix(color, vec3(0.19, 0.39, 0.28), smoothstep(0.0, 1.6, away) * (1.0 - road)); // 바깥의 숲 바닥
    if (vPaint < -1.5 && vPaint > -2.5) color *= 1.16;
    else if (vPaint < 0.0) color *= 0.8;
  }
  if (vPos.y < 0.1 && vPaint == 0.0) {
    float verge = smoothstep(0.62,1.04,abs(at.y)/(HALF_DEPTH*uFieldScale));
    color = daylight(color,at,broad) * mix(vec3(1.0),vec3(0.64,0.78,0.86),verge);
  }
  color = quiet(color, at) * (1.0 - 0.4 * smoothstep(3.0, 40.0, away)); // 멀어질수록 어두워진다
  outColor = vec4(color * (0.95 + 0.10 * grain), 1.0);
}`;

function linkProgram(gl, vertexSource, fragmentSource) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  const at = {}; // 유니폼 이름 → 위치
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const { name } = gl.getActiveUniform(program, i);
    at[name.replace('[0]', '')] = gl.getUniformLocation(program, name);
  }
  return { program, at };
}

// 카메라를 향한 빛, 연기, 파편은 한 번의 인스턴스 호출로 합친다.
// 좌표와 크기는 전장 단위다. 확대하거나 시점을 뒤집어도 실제 타격 위치를 따라간다.
const FLARE_VERTEX = `#version 300 es
precision highp float;
${SLIDE_GLSL}
layout(location=0) in vec4 aSite;
layout(location=1) in vec4 aShape;
layout(location=2) in vec4 aTint;
out vec2 vP;
out vec4 vTint;
flat out int vType;
void main(){
  vec2 uv = vec2(float(gl_VertexID & 1),float(gl_VertexID >> 1))*2.0-1.0;
  vec2 d = uv*vec2(aSite.w,aShape.x);
  vec2 r = mat2(aShape.y,aShape.z,-aShape.z,aShape.y)*d;
  vec4 p = onScreen(aSite.xyz,false);
  p.xy += r*vec2(uMatrix[0].x,length(vec2(uMatrix[1].y,uMatrix[2].y)));
  gl_Position=p;
  vP=uv;
  vTint=aTint;
  vType=int(aShape.w+0.5);
}`;
const FLARE_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vP;
in vec4 vTint;
flat in int vType;
out vec4 outColor;
void main(){
  float q = dot(vP,vP);
  float halo = max(0.0,1.0-q);
  float power = vTint.a;
  vec3 dye = vTint.rgb;
  float a = 0.0;
  vec3 light;
  if (vType == 0) {
    vec2 ax=abs(vP);
    vec2 streak=max(vec2(0.0),1.0-ax*19.0);
    float gleam=dot(streak*streak,vec2(0.92,0.48));
    light=(dye*(0.39*halo*halo+gleam)+vec3(0.94,0.99,1.0)*exp(-q*99.0))*halo;
  } else if (vType == 1) {
    float edge=abs(sqrt(q)-0.78);
    float band=max(0.0,1.0-5.0*edge);
    light=dye*(0.2*band+0.65*band*band*band*band);
  } else if (vType == 2) {
    light=mix(dye,vec3(1.0),0.52*halo)*halo*halo*halo;
  } else {
    float cloud=halo*halo*(1.0+0.21*sin(11.0*vP.x+3.0*vP.y)*cos(9.0*vP.y));
    a=cloud;
    light=dye*cloud;
  }
  outColor=vec4(light,a)*power;
}`;

// 실수를 계속 덧붙이는 배열. 모자라면 두 배로 늘린다.
class FloatList {
  constructor(size) {
    this.data = new Float32Array(size);
    this.length = 0;
  }

  // n개를 쓸 자리를 잡고 시작 위치를 돌려준다
  claim(n) {
    const at = this.length;
    this.length += n;
    if (this.length > this.data.length) {
      const bigger = new Float32Array(Math.max(this.length, this.data.length * 2));
      bigger.set(this.data);
      this.data = bigger;
    }
    return at;
  }
}

export class Renderer {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', {
      antialias: true, stencil: true, alpha: false, powerPreference: 'high-performance',
    });
    if (!gl) throw new Error('이 브라우저에서는 WebGL2를 쓸 수 없습니다.');
    this.gl = gl;
    this.canvas = canvas;
    this.time = 0;
    this.matrix = null;
    this.slide = 0;
    this.fieldScale = 1;
    this.mirrored = false;
    this.soils = new Float32Array([0.5, 0.45, 0.57, 0.63, 0.56, 0.46]);
    this.onRestore = null; // 그래픽 카드를 되찾아 모두 새로 올린 뒤에 부른다
    this.prepare();
    // 드라이버가 멈추거나 바뀌면 그래픽 카드에 올려 둔 것이 모두 사라진다. 다시 쓸 수 있게 되면 처음부터 새로 올린다
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => {
      this.prepare();
      this.onRestore?.();
    });
  }

  // 그래픽 카드에 올려 두고 쓰는 것을 모두 만든다
  prepare() {
    const { gl } = this;
    this.solid = linkProgram(gl, MODEL_VERTEX, PLAIN_FRAGMENT);
    this.chip = linkProgram(gl, CUBE_VERTEX, PLAIN_FRAGMENT);
    this.stain = linkProgram(gl, MARK_VERTEX, MARK_FRAGMENT);
    this.flareProgram = linkProgram(gl, FLARE_VERTEX, FLARE_FRAGMENT);
    this.flares = new FloatList(12 * 1024);
    this.flareBuffer = gl.createBuffer();
    this.flareArray = this.addInstances(gl.createVertexArray(), this.flareBuffer, [[0,4],[1,4],[2,4]]);
    this.floor = linkProgram(gl, GROUND_VERTEX, GROUND_FRAGMENT);
    gl.useProgram(this.solid.program);
    gl.uniform3fv(this.solid.at.uTeam, TEAM_COLORS.flat());
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    this.meshes = new Map(); // 모델 이름 → 정점 묶음과 이번 프레임에 그릴 목록
    this.everything = new FloatList(MODEL_FLOATS * 4096);
    this.modelBuffer = gl.createBuffer();
    this.cubes = new FloatList(CUBE_FLOATS * 2048);
    this.cubeBuffer = gl.createBuffer();
    this.cubeArray = this.makeCubeArray(this.cubeBuffer);
    this.lights = new FloatList(CUBE_FLOATS * 64);
    this.lightBuffer = gl.createBuffer();
    this.lightArray = this.makeCubeArray(this.lightBuffer);
    this.marks = new FloatList(MARK_FLOATS * 256);
    this.glows = new FloatList(MARK_FLOATS * 64);
    this.guides = new FloatList(MARK_FLOATS * 4);
    this.markBuffer = gl.createBuffer();
    this.markArray = this.addInstances(gl.createVertexArray(), this.markBuffer, [[0, 4], [1, 4], [2, 1]]);

    const terrain = buildTerrain();
    this.groundCount = terrain.length / GROUND_FLOATS;
    this.groundArray = gl.createVertexArray();
    gl.bindVertexArray(this.groundArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, terrain, gl.STATIC_DRAW);
    for (const [slot, count, offset] of [[0, 3, 0], [1, 3, 3], [2, 1, 6]]) {
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, count, gl.FLOAT, false, GROUND_FLOATS * 4, offset * 4);
    }
    gl.bindVertexArray(null);
  }

  // 정점 배열에 하나마다 한 번씩 읽는 속성을 붙인다. layout은 [번호, 실수 개수]의 목록이다.
  addInstances(array, buffer, layout) {
    const { gl } = this;
    const stride = layout.reduce((sum, [, count]) => sum + count, 0) * 4;
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    let offset = 0;
    for (const [slot, count] of layout) {
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, count, gl.FLOAT, false, stride, offset);
      gl.vertexAttribDivisor(slot, 1);
      offset += count * 4;
    }
    gl.bindVertexArray(null);
    return array;
  }

  makeCubeArray(instances) {
    const { gl } = this;
    const points = [];
    for (let axis = 0; axis < 3; axis++) {
      for (const sign of [-1, 1]) {
        const normal = [0, 0, 0];
        normal[axis] = sign;
        const corner = (a, b) => {
          const p = [0, 0, 0];
          p[axis] = sign / 2;
          p[(axis + 1) % 3] = a * sign;
          p[(axis + 2) % 3] = b;
          return [...p, ...normal];
        };
        const [a, b, c, d] = [corner(-0.5, -0.5), corner(0.5, -0.5), corner(0.5, 0.5), corner(-0.5, 0.5)];
        points.push(...a, ...b, ...c, ...a, ...c, ...d);
      }
    }
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    return this.addInstances(array, instances, [[2, 4], [3, 4], [4, 4]]);
  }

  // 처음 쓰는 모델은 이때 만든다
  mesh(name) {
    const known = this.meshes.get(name);
    if (known) return known;
    const { gl } = this;
    const { vertices, indices, width, height, depth } = buildScenery(name);
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    for (const [slot, count, offset] of [[0, 3, 0], [1, 3, 3], [2, 4, 6], [3, 4, 10]]) {
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, count, gl.FLOAT, false, VERTEX_FLOATS * 4, offset * 4);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    this.addInstances(array, this.modelBuffer, [[4, 4], [5, 4], [6, 4]]);
    const mesh = {
      array, count: indices.length, list: new FloatList(MODEL_FLOATS * 32), first: 0, size: { width, height, depth },
      laneAxis: /^(wall|ruin)-/.test(name) ? 'x' : name.startsWith('post-') ? 'z' : null,
      fort: /^(wall|post|tower)-/.test(name), // 길 표시에 덮이지 않는 모델
    };
    this.meshes.set(name, mesh);
    return mesh;
  }

  size(name) {
    return this.mesh(name).size;
  }

  // 양쪽 기지의 땅 색
  soil(left, right) {
    this.soils.set(left, 0);
    this.soils.set(right, 3);
  }

  // 드라이버가 멈춰서 지금은 아무것도 그릴 수 없는지
  get lost() {
    return this.gl.isContextLost();
  }

  resize(width, height) {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(1, Math.round(width * ratio));
    this.canvas.height = Math.max(1, Math.round(height * ratio));
  }

  // mirrored이면 좌우 자리와 방향을 뒤집고 진영 색을 맞바꿔 그린다. 부르는 쪽의 좌표는 그대로다.
  // 모델의 생김새와 땅, 햇빛은 뒤집지 않는다.
  begin(camera, time, mirrored = false) {
    this.matrix = camera.matrix;
    this.slide = camera.slide;
    this.view = camera.view;
    this.triangle = camera.triangle && this.view === 'battle';
    this.fieldScale = this.view === 'battle' && !this.triangle ? (camera.field?.scale ?? 1) : 1;
    const m = camera.whole;
    this.orbitWidth = camera.deck && this.view === 'battle'
      ? (m[15] - HALF_DEPTH*this.fieldScale*m[11])/m[0] : 0;
    this.time = time;
    this.mirrored = mirrored;
    for (const mesh of this.meshes.values()) mesh.list.length = 0;
    this.cubes.length = 0;
    this.lights.length = 0;
    this.marks.length = 0;
    this.glows.length = 0;
    this.flares.length = 0;
    this.guides.length = 0;
  }

  flare(x,y,z,rx,ry,angle,color,power,kind=0) {
    if (this.view !== 'battle' || !this.visible(x, z) || power < 0.004 || rx<=0 || ry<=0 || this.flares.length >= 12*4608) return;
    const offset=this.flares.claim(12), a=this.flares.data;
    a[offset]=this.mirrored ? -x : x;
    a[offset+1]=y; a[offset+2]=z; a[offset+3]=rx;
    a[offset+4]=ry;
    a[offset+5]=Math.cos(angle); a[offset+6]=(this.mirrored ? -1 : 1)*Math.sin(angle);
    a[offset+7]=kind;
    a[offset+8]=color[0]; a[offset+9]=color[1]; a[offset+10]=color[2]; a[offset+11]=power;
  }

  // 화면 밖의 효과도 수명은 흐르지만 그리기 목록에는 넣지 않는다.
  visible(x, z) {
    if (!this.view) return true; // 초상화와 모델 시험
    if (this.view === 'battle') return this.fieldScale > 1 || z >= CLIFF;
    const at = this.mirrored ? -x : x;
    return this.view === 'home' && z < CLIFF && at <= 1;
  }

  // cold는 0~1. 추위에 느려진 유닛이 푸르스름해지는 정도
  model(name, x, y, z, angle, scale, side, walk = 0, hit = 1, fall = 0, cold = 0, tiltX = 0, tiltZ = 0, cloaked = false) {
    if (!this.visible(x, z)) return;
    const { mirrored } = this;
    const { list } = this.mesh(name);
    // 발밑의 부드러운 접지 그림자. 공중이나 쓰러진 모델, 초상화는 제외한다.
    if (this.view === 'battle' && y < 0.5 && fall < 0.1 && !cloaked) {
      this.mark('disc', x, z, 3.45 * scale, 2.62 * scale, 0.026, 0.041, 0.095, 0.48);
    }
    const o = list.claim(MODEL_FLOATS);
    const { data } = list;
    data[o] = mirrored ? -x : x;
    data[o + 1] = y;
    data[o + 2] = z;
    data[o + 3] = mirrored ? -angle : angle;
    data[o + 4] = scale;
    data[o + 5] = walk;
    data[o + 6] = hit;
    data[o + 7] = fall;
    data[o + 8] = cloaked ? -1 - cold : cold;
    data[o + 9] = mirrored ? -tiltX : tiltX;
    data[o + 10] = tiltZ;
    data[o + 11] = side === 2 ? 2 : Number((side === 1) !== mirrored);
  }

  // yaw는 모델의 angle과 같고, pitch가 +면 앞쪽이 아래로 기운다
  cube(x, y, z, yaw, pitch, w, h, d, r, g, b, glow = 0) {
    this.addCube(this.cubes, x, y, z, yaw, pitch, w, h, d, r, g, b, glow);
  }

  // 솟아오르는 빛. (x, y, z)는 밑면의 가운데이고 위로 갈수록 옅어진다. a는 세기
  light(x, y, z, yaw, w, h, d, r, g, b, a) {
    this.addCube(this.lights, x, y + h / 2, z, yaw, 0, w, h, d, r, g, b, a);
  }

  addCube(list, x, y, z, yaw, pitch, w, h, d, r, g, b, last) {
    if (!this.visible(x, z)) return;
    const { mirrored } = this;
    const o = list.claim(CUBE_FLOATS);
    const { data } = list;
    data[o] = mirrored ? -x : x;
    data[o + 1] = y;
    data[o + 2] = z;
    data[o + 3] = mirrored ? -yaw : yaw;
    data[o + 4] = w;
    data[o + 5] = h;
    data[o + 6] = d;
    data[o + 7] = pitch;
    data[o + 8] = r;
    data[o + 9] = g;
    data[o + 10] = b;
    data[o + 11] = last;
  }

  // 바닥 표시. (x, z)가 언덕 위면 언덕 높이에 깔린다. 아래 둘은 바닥이 아니라 유닛 위에 덧칠한다.
  // 'lane'과 'zone'은 w가 음수면 -x쪽으로 뻗고, 'glow'는 그 둘레를 a만큼 밝힌다.
  mark(kind, x, z, w, d, r, g, b, a) {
    if (!this.visible(x, z)) return;
    const { mirrored } = this;
    const lane = kind === 'lane' || kind === 'zone';
    const list = lane ? this.guides : kind === 'glow' ? this.glows : this.marks;
    const o = list.claim(MARK_FLOATS);
    const { data } = list;
    data[o] = mirrored ? -x : x;
    data[o + 1] = z;
    data[o + 2] = mirrored && lane ? -w : w;
    data[o + 3] = d;
    data[o + 4] = r;
    data[o + 5] = g;
    data[o + 6] = b;
    data[o + 7] = a;
    data[o + 8] = MARK_KINDS[kind];
  }

  // 이 셰이더로 그릴 준비를 한다
  use({ program, at }, matrix = this.matrix, slide = this.slide) {
    const { gl } = this;
    gl.useProgram(program);
    gl.uniformMatrix4fv(at.uMatrix, false, matrix);
    gl.uniform1f(at.uSlide, slide);
    if (at.uFieldScale != null) gl.uniform1f(at.uFieldScale, this.fieldScale);
  }

  end(rect = null) {
    const { gl, canvas } = this;
    this.gather();
    if (!rect) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      this.drawView();
      return;
    }

    // 아군 창은 CSS 좌표를 사용한다. WebGL의 원점은 왼쪽 아래이며 축마다 실제 픽셀 비율이 다를 수 있다.
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    const sx = canvas.width / canvas.clientWidth;
    const sy = canvas.height / canvas.clientHeight;
    const x = Math.round(rect.x * sx);
    const top = Math.round(rect.y * sy);
    const w = Math.round((rect.x + rect.width) * sx) - x;
    const h = Math.round((rect.y + rect.height) * sy) - top;
    if (w <= 0 || h <= 0) return;
    const y = canvas.height - top - h;
    gl.enable(gl.SCISSOR_TEST);
    try {
      // 깊이와 그림자 스텐실도 이 창 안에서만 지운다.
      gl.scissor(x, y, w, h);
      gl.viewport(x, y, w, h);
      this.drawView();
    } finally {
      gl.disable(gl.SCISSOR_TEST);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
  }

  drawView() {
    const { gl } = this;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);

    // 바닥과 바닥 표시는 위에서 보면 뒷면이라, 뒷면 거르기를 끄고 그린다
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    this.use(this.floor);
    gl.uniform3fv(this.floor.at.uSoil, this.soils);
    gl.uniform1f(this.floor.at.uSkyTime, this.time);
    gl.uniform1i(this.floor.at.uTriangle, this.triangle ? 1 : 0);
    gl.uniform2f(this.floor.at.uOrbit, this.slide*0.94, this.orbitWidth);
    gl.bindVertexArray(this.groundArray);
    const base = this.view === 'home';
    if (base) gl.drawArrays(gl.TRIANGLES, 6, FLAT_POINTS - 6);
    else gl.drawArrays(gl.TRIANGLES, 0, 6);

    // 바닥 표시와 그림자는 바닥에 바로 칠하는 것이라 깊이를 따지지 않는다
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    this.drawMarks(this.marks);
    gl.enable(gl.CULL_FACE);
    this.use(this.solid);
    gl.uniform1f(this.solid.at.uTime, this.time);
    gl.uniform1i(this.solid.at.uShipLight, this.orbitWidth > 0 ? 1 : 0);
    gl.uniform1i(this.solid.at.uShadow, 1);
    gl.enable(gl.STENCIL_TEST); // 이미 그림자가 진 곳은 다시 칠하지 않는다
    gl.stencilFunc(gl.EQUAL, 0, 0xff);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
    this.drawMeshes();
    gl.disable(gl.STENCIL_TEST);

    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.uniform1i(this.solid.at.uShadow, 0);
    this.drawMeshes();

    // 절벽은 그림자보다 나중에 그린다. 그래야 전장에 눌러 붙인 그림자가 절벽 위로 비쳐 보이지 않는다.
    gl.disable(gl.CULL_FACE);
    gl.useProgram(this.floor.program);
    gl.bindVertexArray(this.groundArray);
    if (base) gl.drawArrays(gl.TRIANGLES, FLAT_POINTS, this.groundCount - FLAT_POINTS);
    gl.enable(gl.CULL_FACE);

    this.drawCubes(this.cubes, this.cubeBuffer, this.cubeArray, 0);
    // 빛은 화면에 더해 그리고, 서로를 가리지 않게 깊이를 적지 않는다
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.depthMask(false);
    this.drawCubes(this.lights, this.lightBuffer, this.lightArray, 1);
    gl.depthMask(true);

    // 둘레를 밝히는 빛과 길은 유닛으로 뒤덮여 있어도 보여야 하므로 맨 위에 덧칠한다
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.DEPTH_TEST);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    this.drawMarks(this.glows);
    if (this.flares.length) {
      // 화면에 겹쳐서 그리는 섬광이 많아지면 밝기만 낮춰 무기와 몸동작이 보이게 한다.
      const count = this.flares.length / 12;
      if (count > 32) {
        const power = Math.max(0.24, Math.sqrt(32 / count));
        for (let i = 11; i < this.flares.length; i += 12) this.flares.data[i] *= power;
      }
      // 가산광과 반투명 연기를 미리 곱한 알파로 섞는다.
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      this.use(this.flareProgram);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.flareBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, this.flares.data, gl.DYNAMIC_DRAW, 0, this.flares.length);
      gl.bindVertexArray(this.flareArray);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.flares.length/12);
    }
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    this.drawMarks(this.guides);
    if (this.guides.length) { // 길은 성벽과 탑의 발밑을 지나므로, 보이던 만큼만 그 위에 다시 그린다
      gl.enable(gl.CULL_FACE);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.disable(gl.BLEND);
      gl.useProgram(this.solid.program);
      this.drawMeshes(true);
      gl.depthFunc(gl.LESS);
    }
    gl.bindVertexArray(null);
  }

  drawMarks(list) {
    if (!list.length) return;
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.markBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, list.data, gl.DYNAMIC_DRAW, 0, list.length);
    this.use(this.stain);
    gl.uniform1f(this.stain.at.uTime, this.time);
    gl.bindVertexArray(this.markArray);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, list.length / MARK_FLOATS);
  }

  drawCubes(list, buffer, array, light) {
    if (!list.length) return;
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, list.data, gl.DYNAMIC_DRAW, 0, list.length);
    this.use(this.chip);
    gl.uniform1i(this.chip.at.uLight, light);
    gl.bindVertexArray(array);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, list.length / CUBE_FLOATS);
  }

  // 모델별 목록을 한 버퍼로 모아 한 번에 올리고, 모델마다 자기 몫이 시작하는 곳을 가리키게 한다
  gather() {
    const { gl, everything } = this;
    everything.length = 0;
    for (const mesh of this.meshes.values()) {
      const { list } = mesh;
      if (!list.length) continue;
      mesh.first = everything.claim(list.length);
      everything.data.set(list.data.subarray(0, list.length), mesh.first);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.modelBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, everything.data, gl.DYNAMIC_DRAW, 0, everything.length);
    for (const mesh of this.meshes.values()) {
      if (!mesh.list.length) continue;
      gl.bindVertexArray(mesh.array);
      for (const [slot, count, offset] of [[4, 4, 0], [5, 4, 4], [6, 4, 8]]) {
        gl.vertexAttribPointer(slot, count, gl.FLOAT, false, MODEL_FLOATS * 4, (mesh.first + offset) * 4);
      }
    }
  }

  drawMeshes(onlyFort = false) {
    const { gl, fieldScale } = this;
    let lastAxis;
    for (const mesh of this.meshes.values()) {
      if (!mesh.list.length || (onlyFort && !mesh.fort)) continue;
      const axis = fieldScale > 1 ? mesh.laneAxis : null;
      if (axis !== lastAxis) {
        gl.uniform2f(this.solid.at.uFortScale, axis === 'x' ? fieldScale : 1, axis === 'z' ? fieldScale : 1);
        lastAxis = axis;
      }
      gl.bindVertexArray(mesh.array);
      gl.drawElementsInstanced(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0, mesh.list.length / MODEL_FLOATS);
    }
  }

  // 모델을 나란히 세워 그린 그림(PNG)을 data URL로 돌려준다. begin과 end 사이에는 부르지 않는다.
  portrait(names, side, width, height, background, transparent = false) {
    const { gl } = this;
    this.view = undefined;
    this.fieldScale = 1;
    this.mirrored = false;
    for (const mesh of this.meshes.values()) mesh.list.length = 0;

    // 모델마다 화면에서 차지하는 폭만큼 옆으로 띄운다
    const angle = 0.5;
    const sizes = names.map((name) => this.size(name));
    const spans = sizes.map((size) => size.width * Math.cos(angle) + size.depth * Math.sin(angle));
    const wide = spans.reduce((sum, span) => sum + span, 0);
    const tall = Math.max(...sizes.map((size) => size.height));
    const deep = Math.max(...sizes.map((size) => size.depth));
    let left = -wide / 2;
    names.forEach((name, i) => {
      this.model(name, left + spans[i] / 2, 0, 0, angle, 1, side);
      left += spans[i];
    });
    this.gather();

    const fov = 0.42;
    const reach = 2 * Math.tan(fov / 2); // 거리 1에서 보이는 높이
    const aspect = width / height;
    const distance = Math.max((tall * 1.22) / reach, (wide * 1.06) / (reach * aspect)) + deep / 2;
    const matrix = multiply(
      perspective(fov, aspect, distance / 10, distance * 4),
      lookAt([0, tall * 0.5 + distance * 0.32, distance * 0.95], [0, tall * 0.48, 0]),
    );

    // 화면과 상관없는 크기로 그리려고 그림판을 따로 만든다. 부드럽게 그린 뒤 평평한 그림판으로 옮겨 읽는다.
    const [smooth, flat] = [gl.createFramebuffer(), gl.createFramebuffer()];
    const [color, far, plain] = [gl.createRenderbuffer(), gl.createRenderbuffer(), gl.createRenderbuffer()];
    gl.bindFramebuffer(gl.FRAMEBUFFER, smooth);
    gl.bindRenderbuffer(gl.RENDERBUFFER, color);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.RGBA8, width, height);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
    gl.bindRenderbuffer(gl.RENDERBUFFER, far);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.DEPTH_COMPONENT16, width, height);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, far);

    gl.viewport(0, 0, width, height);
    if (transparent) gl.clearColor(0, 0, 0, 0);
    else gl.clearColor(...background, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    this.use(this.solid, matrix, 0);
    gl.uniform1f(this.solid.at.uTime, 0.6);
    gl.uniform1i(this.solid.at.uShipLight, 0);
    gl.uniform1i(this.solid.at.uShadow, 0);
    this.drawMeshes();

    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, flat);
    gl.bindRenderbuffer(gl.RENDERBUFFER, plain);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, width, height);
    gl.framebufferRenderbuffer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, plain);
    gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, flat);
    const pixels = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindVertexArray(null);
    for (const buffer of [color, far, plain]) gl.deleteRenderbuffer(buffer);
    for (const buffer of [smooth, flat]) gl.deleteFramebuffer(buffer);

    // 읽은 그림은 아래쪽 줄부터 들어 있어서 위아래를 뒤집는다
    const picture = document.createElement('canvas');
    picture.width = width;
    picture.height = height;
    const pen = picture.getContext('2d');
    const image = pen.createImageData(width, height);
    const row = width * 4;
    for (let y = 0; y < height; y++) {
      image.data.set(pixels.subarray((height - 1 - y) * row, (height - y) * row), y * row);
    }
    pen.putImageData(image, 0, 0);
    return picture.toDataURL('image/png');
  }
}
