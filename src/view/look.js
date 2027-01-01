// 모델 보기 페이지와 렌더러가 함께 쓰는 셰이더 조각과 색

export const TEAM_COLORS = [[0.2, 0.47, 0.92], [0.9, 0.27, 0.22], [0.68, 0.32, 0.96]]; // 파랑, 빨강, 보라
export const SUN = [-0.42, 0.78, 0.46]; // 햇빛이 오는 방향

// 관절 번호(shape.js)에 따라 꼭짓점을 움직인다.
// walk 걸음(라디안), hit 공격 진행 0~1, time 초
export const JOINT_GLSL = `
void moveJoint(inout vec3 p, inout vec3 n, vec4 joint, float walk, float hit, float time) {
  int id = int(joint.w + 0.5);
  if (id == 0) return;
  if (id == 37) {
    float t = max(0.0, p.x-joint.x);
    float phase = t*3.8 - time*4.3 + walk;
    p.z += t*(0.16*sin(phase)+0.068*sin(phase*1.7));
    p.y += t*(0.065*cos(phase*0.7)-0.068);
    n.x -= 0.27*cos(phase)*n.z;
    n = normalize(n);
    return;
  }
  if (id == 8) { p.z -= 0.35 * (1.0 - hit) * (1.0 - hit); return; }
  // 투척 전에는 hit가 1에서 0으로, 발사 뒤에는 0에서 -1로 변한다.
  if (id >= 30 && id <= 34) {
    float release = max(0.0, -hit);
    // 양수 구간에서 당겼다가 발사점까지 내민다. 음수 구간은 손을 비운 채로 감속한다.
    float wind = 1.0 - max(0.0, hit);
    float snap = smoothstep(0.46, 1.0, wind);
    float pull = smoothstep(0.0, 0.46, wind) * (1.0 - snap);
    float follow = smoothstep(0.0, 0.19, release) - smoothstep(0.20, 0.93, release);
    float openJaw = smoothstep(0.0, 1.0, wind) * (1.0 - smoothstep(0.0, 0.24, release));
    float angle = id <= 31 ? -1.87 * pull - 0.34 * snap * (1.0 - smoothstep(0.0, 0.19, release)) + 0.58 * follow
                : id == 34 ? 0.51 * openJaw - 0.13 * follow
                : -0.69 * pull + 0.96 * snap * (1.0 - smoothstep(0.09, 0.90, release));
    mat2 bend = mat2(cos(angle), sin(angle), -sin(angle), cos(angle));
    if (id == 31) {
      // 어깨를 중심으로 손이 움직여도 창끝은 과녁을 향한다.
      vec2 wrist = vec2(0.15, 0.66);
      p.yz += bend * wrist - wrist;
    } else {
      p.yz = joint.yz + bend * (p.yz - joint.yz);
      n.yz = bend * n.yz;
    }
    if (hit < 0.0 && (id == 31 || id == 33)) {
      vec3 reloadAt = id == 33 ? vec3(0.0, 2.85, -0.62) : joint.xyz;
      p = mix(reloadAt, p, smoothstep(0.69, 0.96, release));
    }
    return;
  }
  // 총열과 드릴의 중심을 축으로 회전시킨 뒤 무기별로 반동과 전진을 적용한다.
  if (id == 28 || id == 29) {
    float spin = (id == 28 ? 5.0 : 17.0) * time + walk;
    mat2 rotor = mat2(cos(spin), sin(spin), -sin(spin), cos(spin));
    p.xy = joint.xy + rotor * (p.xy - joint.xy);
    n.xy = rotor * n.xy;
    p.z += id == 28 ? -0.35 * (1.0 - hit) * (1.0 - hit)
                    : 0.38 * (smoothstep(0.06, 0.30, hit) - smoothstep(0.40, 0.86, hit));
    return;
  }
  // 뒤로 빼던 팔과 손목의 날을 함께 돌린다. 앞손 직후 뒷손도 파고든다.
  if (id >= 25 && id <= 27) {
    float hand = sign(joint.x);
    float t = hit - (hand < 0.0 ? 0.12 : 0.0);
    float wind = smoothstep(0.0, 0.11, t) - smoothstep(0.11, 0.26, t);
    float cut = smoothstep(0.11, 0.30, t) - smoothstep(0.38, 0.88, t);
    float pitch = hand * (0.31 * wind - 0.16 * cut) - 0.14 * cut;
    float yaw = hand * (0.86 * cut - 0.48 * wind);
    if (id == 26) {
      pitch = -0.23 * cut;
      yaw = hand * (0.26 * cut - 0.14 * wind);
    }
    if (id == 27) {
      pitch = 0.14 * cut - 0.61 * wind;
      yaw = hand * (0.64 * wind - 0.45 * cut);
    }
    mat2 rise = mat2(cos(pitch), sin(pitch), -sin(pitch), cos(pitch));
    mat2 sweep = mat2(cos(yaw), sin(yaw), -sin(yaw), cos(yaw));
    p -= joint.xyz;
    p.yz = rise * p.yz;
    n.yz = rise * n.yz;
    p.xz = sweep * p.xz;
    n.xz = sweep * n.xz;
    p += joint.xyz;
    if (id == 26) p.z += 0.43 * cut * clamp((p.z - 0.08) * 3.6, 0.0, 1.0);
    return;
  }
  // 광부의 발은 고정한다. 어깨를 먼저 젖히고 60%에 광석을 찍은 뒤 자세를 되돌린다.
  if (id >= 21 && id <= 24) {
    float lift = smoothstep(0.0, 0.34, hit) - smoothstep(0.34, 0.60, hit);
    float impact = smoothstep(0.36, 0.60, hit) - smoothstep(0.66, 1.0, hit);
    if (id != 21) {
      if (id == 23) {
        float spin = time * 22.0;
        mat2 blade = mat2(cos(spin), sin(spin), -sin(spin), cos(spin));
        p.yz = joint.yz + blade * (p.yz - joint.yz);
        n.yz = blade * n.yz;
      }
      if (id == 24) p.yz += vec2(-0.56, 0.83) * 0.065 * sin(time * 51.0) * impact;
      float swing = -0.53 - 1.14 * lift + 0.53 * impact;
      mat2 arm = mat2(cos(swing), sin(swing), -sin(swing), cos(swing));
      vec2 shoulder = vec2(1.3, 0.0);
      p.yz = shoulder + arm * (p.yz - shoulder);
      n.yz = arm * n.yz;
    }
    float bend = 0.29 * impact - 0.12 * lift;
    mat2 torso = mat2(cos(bend), sin(bend), -sin(bend), cos(bend));
    vec2 hips = vec2(0.66, 0.0);
    p.yz = hips + torso * (p.yz - hips);
    n.yz = torso * n.yz;
    return;
  }
  // 입을 먼저 벌리고, 접촉 순간에 닫은 뒤 고개와 양팔로 잡아당긴다.
  if (id >= 18 && id <= 20) {
    float gape = smoothstep(0.0, 0.15, hit) - smoothstep(0.20, 0.31, hit);
    float bite = smoothstep(0.10, 0.31, hit) - smoothstep(0.41, 0.78, hit);
    float tug = smoothstep(0.32, 0.60, hit) - smoothstep(0.60, 1.0, hit);
    if (id == 20) {
      float reach = clamp(p.z / 1.1, 0.0, 1.0);
      p.x += sign(joint.x) * reach * (0.12 * gape - 0.23 * bite);
      p.z += reach * (0.14 * bite - 0.22 * tug);
      p.y += reach * (0.1 * gape + 0.12 * bite);
      return;
    }
    vec3 hinge = vec3(0.0, 1.31, 0.02);
    if (id == 19) {
      float jaw = 0.39 * gape - 0.64 * bite;
      mat2 openJaw = mat2(cos(jaw), sin(jaw), -sin(jaw), cos(jaw));
      p.yz = joint.yz + openJaw * (p.yz - joint.yz);
      n.yz = openJaw * n.yz;
    }
    float nod = -0.30 * gape + 0.49 * bite - 0.18 * tug;
    mat2 tilt = mat2(cos(nod), sin(nod), -sin(nod), cos(nod));
    p.yz = hinge.yz + tilt * (p.yz - hinge.yz);
    n.yz = tilt * n.yz;
    p.z += 0.24 * bite - 0.09 * tug;
    p.x += 0.13 * tug;
    return;
  }
  // 창과 손은 같은 거리만큼 직선으로 나가며 어깨 쪽은 고정한다.
  if (id == 16 || id == 17) {
    float thrust = smoothstep(0.0, 0.3, hit) - smoothstep(0.38, 1.0, hit);
    // 보병은 세워 든 창을 손목에서 기울여 찌르고, 기병은 뉘어 든 채로 전진한다.
    if (id == 16 && joint.y > 0.0) {
      float a = 1.20 * smoothstep(0.0, 0.8, thrust);
      mat2 level = mat2(cos(a), sin(a), -sin(a), cos(a));
      p.yz = joint.yz + level * (p.yz - joint.yz);
      n.yz = level * n.yz;
    }
    float follow = id == 16 ? 1.0 : clamp((p.z - joint.y) / (joint.z - joint.y), 0.0, 1.0);
    p.z += joint.x * thrust * follow;
    return;
  }
  // 궁수는 시위를 당길 때 hit가 1→0, 놓은 뒤에는 0→-1이다.
  if (id >= 11 && id <= 15) {
    float release = max(-hit, 0.0);
    float draw = 1.0 - smoothstep(0.0, 1.0, hit);
    float hand = draw * (1.0 - smoothstep(0.22, 0.95, release));
    float tension = draw * (1.0 - smoothstep(0.0, 0.18, release));
    if (id <= 12) {
      // 양 끝은 활과 시위가 함께 휘고 시위 중앙은 손을 따라간다.
      float tip = clamp(abs(p.y - joint.y) / joint.z, 0.0, 1.0);
      p.y -= (p.y - joint.y) * 0.075 * tension;
      p.z -= (id == 11 ? 0.15 * tip : mix(0.54, 0.15, tip)) * tension;
    } else if (id == 13) {
      p.z -= 0.54 * hand * clamp(p.z / 0.89, 0.0, 1.0);
    } else if (id == 14) {
      p.z -= 0.54 * hand;
    } else {
      // 발사 직후에는 장전한 화살을 숨기고 손이 돌아올 때 다시 얹는다.
      if (hit < 0.0) p = mix(joint.xyz, p, smoothstep(0.72, 1.0, release));
      p.z -= 0.54 * hand;
    }
    return;
  }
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
  else if (id == 35) {
    a = sign(joint.x) * (0.115 * sin(2.7*time + walk) + 0.23 * (1.0-hit));
    axis = 2;
  } else if (id == 36) {
    a = 0.09 * sin(2.6*time + joint.x + joint.z + walk) - 0.32 * (1.0-hit);
  }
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
  // 하늘에서 들어오는 푸른 빛, 지면 반사광, 황금빛 주광을 재질별로 나눈다.
  float band = 0.38 * smoothstep(0.04, 0.20, sun) + 0.62 * smoothstep(0.43, 0.79, sun);
  vec3 sky = mix(vec3(0.245,0.223,0.302), vec3(0.55,0.644,0.82), 0.5 + 0.5*n.y);
  vec3 paint = mix(vec3(dot(base, vec3(0.30, 0.55, 0.15))), base, 1.115);
  float sheen = max(0.0,dot(n,vec3(-0.228,0.768,0.598)));
  sheen *= sheen;
  sheen *= sheen;
  sheen *= sheen;
  float gloss = smoothstep(0.36,0.83,light) * (1.0 - color.a*0.62);
  vec3 lit = paint * (sky + vec3(0.655,0.505,0.265)*band);
  lit += vec3(1.0,0.891,0.655) * (sheen*sheen) * (0.035 + 0.19*gloss);
  return clamp(lit+vec3(0.017,0.014,0.032),vec3(0.0),vec3(1.0));
}`;
