// 모델을 한눈에 보는 페이지. 큰 그림은 돌아가는 모습, 오른쪽 아래 작은 그림은 게임 화면에서 보이는 크기다.
// 콘솔에서 showModels('machine') 또는 showModels('undead', ['knight', 'dragon'])처럼 골라 볼 수 있다.

import { JOINT_GLSL, SHADE_GLSL, TEAM_COLORS } from '../src/view/look.js';
import { lookAt, multiply, perspective } from '../src/view/matrix.js';
import { MODEL_NAMES, buildModel } from '../src/view/models.js';
import { KINGDOM_MODELS } from '../src/view/models-kingdom.js';
import { SPIRIT_MODELS } from '../src/view/models-spirit.js';
import { Shape, VERTEX_FLOATS } from '../src/view/shape.js';

const COMING = { kingdom: KINGDOM_MODELS, spirit: SPIRIT_MODELS }; // 아직 게임에 넣지 않은 종족

function viewModel(race, name) {
  const build = COMING[race]?.[name];
  if (!build) return buildModel(name);
  const shape = new Shape();
  build(shape);
  return shape.finish();
}

const canvas = document.getElementById('view');
const labels = document.getElementById('labels');
const gl = canvas.getContext('webgl2', { antialias: true, preserveDrawingBuffer: true });

const program = gl.createProgram();
for (const [type, source] of [
  [gl.VERTEX_SHADER, `#version 300 es
    layout(location = 0) in vec3 aPos;
    layout(location = 1) in vec3 aNormal;
    layout(location = 2) in vec4 aColor;
    layout(location = 3) in vec4 aJoint;
    uniform mat4 uMatrix;
    uniform vec4 uPose; // 방향, 걸음, 공격, 시간
    uniform vec3 uTeam;
    out vec3 vColor;
    ${JOINT_GLSL}
    ${SHADE_GLSL}
    void main() {
      vec3 p = aPos, n = aNormal;
      moveJoint(p, n, aJoint, uPose.y, uPose.z, uPose.w);
      float s = sin(uPose.x), c = cos(uPose.x);
      p = vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x);
      n = vec3(c * n.x + s * n.z, n.y, c * n.z - s * n.x);
      vColor = shade(aColor, n, uTeam);
      gl_Position = uMatrix * vec4(p, 1.0);
    }`],
  [gl.FRAGMENT_SHADER, `#version 300 es
    precision mediump float;
    in vec3 vColor;
    out vec4 outColor;
    void main() { outColor = vec4(vColor, 1.0); }`],
]) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
  gl.attachShader(program, shader);
}
gl.linkProgram(program);
gl.useProgram(program);
const uniform = (name) => gl.getUniformLocation(program, name);

let tiles = [];
let tile = 200;

window.showModels = (race = 'undead', only = null) => {
  const list = only ?? MODEL_NAMES[race] ?? Object.keys(COMING[race]);
  tile = only ? 360 : 200;
  const columns = Math.max(1, Math.floor(innerWidth / tile));
  canvas.width = columns * tile;
  canvas.height = Math.ceil(list.length / columns) * tile;
  labels.replaceChildren();
  tiles = list.map((name, i) => {
    const model = viewModel(race, name);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, model.vertices, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, model.indices, gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 3], [2, 4, 6], [3, 4, 10]].forEach(([slot, count, offset]) => {
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, count, gl.FLOAT, false, VERTEX_FLOATS * 4, offset * 4);
    });
    const x = (i % columns) * tile;
    const y = Math.floor(i / columns) * tile;
    const label = document.createElement('div');
    label.textContent = `${name} · 삼각형 ${model.indices.length / 3}`;
    label.style.cssText = `position:absolute;left:${x + 8}px;top:${y + 6}px`;
    labels.append(label);
    return { model, vao, x, y: canvas.height - y - tile };
  });
  drawModels(performance.now());
};

function drawModels(now) {
  const time = now / 1000;
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.enable(gl.SCISSOR_TEST);
  const paint = (t, x, y, size, matrix, angle, team) => {
    gl.viewport(x, y, size, size);
    gl.scissor(x, y, size, size);
    gl.clearColor(0.42, 0.52, 0.34, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(uniform('uMatrix'), false, matrix);
    gl.uniform4f(uniform('uPose'), angle, time * 8, (time * 0.8) % 1, time);
    gl.uniform3fv(uniform('uTeam'), team);
    gl.bindVertexArray(t.vao);
    gl.drawElements(gl.TRIANGLES, t.model.indices.length, gl.UNSIGNED_SHORT, 0);
  };
  const small = Math.round(tile * 0.32);
  for (const t of tiles) {
    const { width, height, depth } = t.model;
    const span = Math.max(height * 1.1, width, depth);
    const near = multiply(perspective(0.6, 1, span * 0.5, span * 8), lookAt([0, height * 0.45 + span, span * 2], [0, height * 0.45, 0]));
    paint(t, t.x, t.y, tile, near, 0.5 + Math.sin(time * 0.7) * 0.9, TEAM_COLORS[0]);
    // 게임 카메라와 같은 각도에서, 1칸이 21픽셀이 되도록 그린다
    const game = multiply(perspective(2 * Math.atan(small / 21 / 2 / 100), 1, 50, 150), lookAt([0, 77, 64], [0, 1, 0]));
    paint(t, t.x + tile - small, t.y, small, game, -Math.PI / 2, TEAM_COLORS[1]);
  }
}

// 주소 뒤에 #machine 이나 #undead:knight,dragon 을 붙여도 골라 볼 수 있다
const [firstRace, firstNames] = decodeURIComponent(location.hash.slice(1)).split(':');
showModels(firstRace || 'undead', firstNames ? firstNames.split(',') : null);
for (const button of document.querySelectorAll('nav button')) button.onclick = () => showModels(button.id);
requestAnimationFrame(function frame(now) {
  drawModels(now);
  requestAnimationFrame(frame);
});
