// 모델 보기 페이지와 렌더러가 함께 쓰는 셰이더 조각과 색

export const TEAM_COLORS = [[0.2, 0.47, 0.92], [0.9, 0.27, 0.22]]; // 0번 진영 파랑, 1번 진영 빨강
export const SUN = [-0.42, 0.78, 0.46]; // 햇빛이 오는 방향

// 관절 번호(shape.js)에 따라 꼭짓점을 움직인다.
// walk 걸음(라디안), hit 공격 진행 0~1, time 초
export const JOINT_GLSL = `
void moveJoint(inout vec3 p, inout vec3 n, vec4 joint, float walk, float hit, float time) {
  int id = int(joint.w + 0.5);
  if (id == 0) return;
  if (id == 8) { p.z -= 0.35 * (1.0 - hit) * (1.0 - hit); return; }
  float a;
  int axis = 0;
  if (id == 1) a = sin(walk) * 0.75;
  else if (id == 2) a = -sin(walk) * 0.75;
  else if (id == 3) a = hit < 0.3 ? mix(-2.0, 0.6, hit / 0.3) : mix(0.6, 0.0, (hit - 0.3) / 0.7);
  else if (id == 4) { a = sin(time * 10.0 + walk) * 0.6; axis = 2; }
  else if (id == 5) { a = -sin(time * 10.0 + walk) * 0.6; axis = 2; }
  else if (id == 6) { a = time * 14.0 + walk; axis = 1; }
  else if (id == 7) a = walk;
  else if (id == 10) { a = time * 0.8; axis = 1; }
  else a = time * 18.0;
  float s = sin(a), c = cos(a);
  mat3 m = axis == 0 ? mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c)
    : axis == 1 ? mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c)
    : mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0);
  p = m * (p - joint.xyz) + joint.xyz;
  n = m * n;
}`;

// color.a가 0~1이면 진영 색을 입히는 정도, 2면 스스로 빛나는 색이다
export const SHADE_GLSL = `
vec3 shade(vec4 color, vec3 n, vec3 team) {
  if (color.a > 1.5) return color.rgb * 1.15;
  float light = dot(color.rgb, vec3(0.3, 0.55, 0.15));
  vec3 base = mix(color.rgb, team * (0.55 + 0.65 * light), color.a);
  float sun = max(dot(n, vec3(${SUN.join(', ')})), 0.0);
  return base * (vec3(0.50, 0.52, 0.60) + 0.10 * n.y + vec3(0.64, 0.60, 0.50) * sun);
}`;
