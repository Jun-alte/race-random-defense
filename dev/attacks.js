import { RACES, UNITS } from '../src/rules/data.js';
import { UNIT_ATTACKS } from '../src/view/attacks.js';
import { FOLEY } from '../src/view/foley.js';
import { Sound } from '../src/view/sound.js';

{
  const out = document.getElementById('out');
  const playing = document.getElementById('playing');
  const entries = [];
  let audio, sound, current;

  async function replay(unit, button) {
    try {
      if (!audio) {
        const context = new AudioContext();
        sound = new Sound();
        sound.open(context);
        audio = context;
      }
      if (audio.state === 'suspended') await audio.resume();
      sound.previewAttack(unit.model);
      current?.classList.remove('current');
      current = button;
      button.classList.add('current');
      playing.textContent = RACES[unit.race].name + ' · ' + unit.name + ' 공격음' + (FOLEY[unit.model] ? ' · Sound 생성 음원' : '');
    } catch (error) {
      playing.textContent = unit.name + ' 재생 실패 · ' + error.message;
    }
  }

  const tones = ['#d1afff', '#83def1', '#ffce62', '#8ae795', '#ff997b', '#f5a9eb', '#6af3db', '#ff8248'];
  Object.values(RACES).forEach(({ name, kinds }, index) => {
    const section = document.createElement('section');
    section.style.setProperty('--tone', tones[index]);
    const title = document.createElement('h2');
    title.textContent = name;
    const list = document.createElement('div');
    list.className = 'units';
    section.append(title, list);
    document.getElementById('races').append(section);
    for (const kind of kinds.flat()) {
      const unit = UNITS[kind];
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.model = unit.model;
      const label = document.createElement('span');
      label.textContent = unit.name;
      if (FOLEY[unit.model]) {
        const badge = document.createElement('small');
        badge.textContent = '생성 음원';
        badge.style.display = 'block';
        badge.style.fontSize = '11px';
        label.append(badge);
      }
      button.append(label);
      button.addEventListener('click', () => replay(unit, button));
      const canvas = document.createElement('canvas');
      canvas.width = 56;
      canvas.height = 36;
      canvas.setAttribute('aria-hidden', 'true');
      button.append(canvas);
      list.append(button);
      entries.push({ unit, button, canvas, tone: tones[index] });
    }
  });

  // 실제 게임과 같은 음향 경로를 오프라인으로 실행한다. 재생 단추를 누르기 전에는 스피커를 쓰지 않는다.
  async function measure({ unit, canvas, tone }) {
    const layers = UNIT_ATTACKS[unit.model];
    const clip = FOLEY[unit.model];
    if (!clip && (!Array.isArray(layers) || !layers.length)) throw new Error('공격음 없음');
    const duration = clip ? Math.max(0.95, clip.data.length / 64000) : Math.max(...layers.map(({ at = 0, attack = 0.004, hold = 0, decay = 0.1 }) => at + attack + hold + decay));
    const rate = 44100;
    const context = new OfflineAudioContext(2, Math.ceil((duration + 0.95) * rate), rate);
    const preview = new Sound();
    preview.open(context);
    preview.previewAttack(unit.model);
    const buffer = await context.startRendering();
    const bars = new Float32Array(14);
    let peak = 0, energy = 0;
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const samples = buffer.getChannelData(channel);
      for (let i = 0; i < samples.length; i++) {
        const v = Math.abs(samples[i]);
        if (!Number.isFinite(v)) throw new Error('유효하지 않은 파형');
        peak = Math.max(peak, v);
        energy += v * v;
        const k = Math.floor(i * bars.length / ((duration + 0.02) * rate));
        if (k < bars.length && v > bars[k]) bars[k] = v;
      }
    }
    if (peak < 0.001 || energy < 0.0001) throw new Error('무음 또는 음량 부족');
    if (peak >= 1) throw new Error('최대 음량 초과');
    const paint = canvas.getContext('2d');
    paint.fillStyle = tone;
    bars.forEach((value, i) => {
      const height = Math.max(1, Math.round(17 * Math.sqrt(value / peak)));
      paint.fillRect(i * 4, 18 - height, 3, height * 2);
    });
    return (20 * Math.log10(peak)).toFixed(1);
  }

  async function checkAll() {
    let passed = 0;
    for (const item of entries) {
      const { unit, button } = item;
      out.textContent = '파형 검사 중 · ' + unit.name;
      try {
        const db = await measure(item);
        button.title = unit.name + ' · 최고 ' + db + ' dBFS';
        button.dataset.state = 'pass';
        passed++;
      } catch (error) {
        button.dataset.state = 'fail';
        button.title = unit.name + ' · ' + error.message;
        button.setAttribute('aria-label', button.title);
      }
    }
    const ok = passed === entries.length && entries.length === Object.keys(RACES).length * 12;
    out.dataset.state = ok ? 'pass' : 'fail';
    out.textContent = passed + ' / ' + entries.length + (ok ? ' 통과 · 무음 및 클리핑 없음' : ' 통과 · 검사 실패');
  }

  checkAll();
}
