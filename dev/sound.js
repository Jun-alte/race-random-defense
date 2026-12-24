// 소리를 화면 없이 그려서 세기, 길이, 밝기를 재고, 눌러서 들어 볼 수 있게 한다.
//   .\dev\shot.ps1 dev/out/sound.html -Text -Wait 60000
// 위 명령은 1분쯤 걸리고, 시계가 서 있어서 absorb와 update에 걸린 시간은 0으로 나온다. 그 시간은 브라우저에서 열어서 본다.

import { fillBases } from '../src/rules/bot.js';
import { TICK_RATE, TOWER_X, WALL } from '../src/rules/data.js';
import { Match } from '../src/rules/match.js';
import { Sound } from '../src/view/sound.js';

{
  const RATE = 44100;
  const NAMES = ['pick', 'rare', 'legend', 'place', 'move', 'merge', 'mine', 'hire', 'upgrade', 'deny', 'start', 'win', 'lose'];
  const lines = [];
  const pictures = [];
  const show = (id, text) => { document.getElementById(id).textContent = text; };
  const decibel = (v) => (v > 0 ? 20 * Math.log10(v) : -99);

  // 소리는 다른 스레드에서 그린다. 헤드리스 크롬의 가상 시간은 그동안 기다려 주지 않고 시계도 세워 두므로, 헛일을 해서 시간을 번다.
  const draw = async (context) => {
    let buffer = null;
    const done = context.startRendering().then((result) => { buffer = result; });
    let sum = 0;
    while (!buffer) {
      for (let i = 0; i < 1e7; i++) sum += i % 7;
      await Promise.race([done, new Promise((resolve) => { setTimeout(resolve, 0, sum); })]);
    }
    return buffer;
  };

  // 귀와 작은 스피커는 낮은 소리에 둔하다. 그만큼 깎은 것으로 크기를 견준다.
  const asHeard = (buffer) => {
    const context = new OfflineAudioContext(2, buffer.length, RATE);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const low = context.createBiquadFilter();
    low.type = 'highpass';
    low.frequency.value = 180;
    const high = context.createBiquadFilter();
    high.type = 'highshelf';
    high.frequency.value = 1500;
    high.gain.value = 4;
    source.connect(low).connect(high).connect(context.destination);
    source.start();
    return draw(context);
  };

  const cut = (buffer, from, to = buffer.duration) => {
    const start = Math.round(from * RATE);
    const part = new AudioBuffer({ numberOfChannels: 2, length: Math.round(to * RATE) - start, sampleRate: RATE });
    for (let side = 0; side < 2; side++) part.copyToChannel(buffer.getChannelData(side).subarray(start, start + part.length), side);
    return part;
  };

  // 가장 큰 0.1초의 세기(dB). 짧은 소리와 긴 소리를 나란히 견줄 수 있다.
  const loudest = (buffer) => {
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);
    const span = Math.round(RATE * 0.1);
    let best = 0;
    for (let i = 0; i + span <= left.length; i += span / 2) {
      let sum = 0;
      for (let k = i; k < i + span; k++) sum += (left[k] ** 2 + right[k] ** 2) / 2;
      best = Math.max(best, sum / span);
    }
    return decibel(Math.sqrt(best));
  };

  const report = async (name, buffer, more = '') => {
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);
    let peak = 0;
    let last = 1;
    let leftSum = 0;
    let rightSum = 0;
    let steep = 0;
    for (let i = 1; i < left.length; i++) {
      const v = Math.max(Math.abs(left[i]), Math.abs(right[i]));
      if (v > peak) peak = v;
      if (v > 0.003) last = i;
      leftSum += left[i] ** 2;
      rightSum += right[i] ** 2;
      steep += (left[i] - left[i - 1]) ** 2;
    }
    const heard = loudest(await asHeard(buffer));
    const bright = (Math.sqrt(steep / (leftSum || 1)) * RATE) / (2 * Math.PI);
    lines.push([
      name.padEnd(10), `최대 ${peak.toFixed(2)}`, `큰 곳 ${loudest(buffer).toFixed(1)}dB`, `들리는 크기 ${heard.toFixed(1)}dB`,
      `평균 ${decibel(Math.sqrt((leftSum + rightSum) / 2 / last)).toFixed(1)}dB`, `길이 ${(last / RATE).toFixed(2)}초`,
      `밝기 ${bright.toFixed(0)}Hz`, `오른쪽/왼쪽 ${Math.sqrt(rightSum / (leftSum || 1)).toFixed(2)}`,
    ].join('  ') + more);
    pictures.push([name, buffer]);
    show('out', lines.join('\n'));
    return heard;
  };

  const makeSound = (seconds, clock) => {
    const context = new OfflineAudioContext(2, RATE * seconds, RATE);
    const sound = new Sound();
    sound.muted = false;
    sound.open(context, clock);
    return { context, sound };
  };

  // 싸움이 벌어지고 있는 판
  const makeBattle = (summons, warm) => {
    const match = new Match(5, ['undead', 'machine']);
    if (summons) fillBases(match, summons);
    match.battle.events = [];
    for (let k = 0; k < warm; k++) match.step();
    match.battle.events.length = 0;
    return match;
  };

  // 판을 seconds초만큼 진행하며 소리를 낸다. 걸린 시간의 합과 동시에 난 소리의 최대 수를 돌려준다.
  const makePlayer = (sound, match, speed, mode) => {
    const spent = { absorb: 0, ticks: 0, update: 0, frames: 0, worst: 0, voices: 0, heat: 0 };
    let debt = 0;
    return (seconds) => {
      for (debt += seconds * TICK_RATE * speed; debt >= 1; debt--) {
        match.step();
        const from = performance.now();
        sound.absorb(match);
        spent.absorb += performance.now() - from;
        spent.ticks++;
        match.battle.events.length = 0;
      }
      const from = performance.now();
      sound.update({ match, mode, speed: speed || 1 });
      const took = performance.now() - from;
      spent.update += took;
      spent.worst = Math.max(spent.worst, took);
      spent.frames++;
      for (let k = 0; k < 8; k++) spent.voices = Math.max(spent.voices, sound.voicesAt(k * 0.02));
      spent.heat = sound.heat;
      return spent;
    };
  };
  const describe = (match, { absorb, ticks, update, frames, worst, voices, heat }) => {
    const [a, b] = match.battle.counts;
    return `유닛 ${a + b}명  싸움의 크기 ${heat.toFixed(2)}  동시에 최대 ${voices}개  absorb ${(absorb / Math.max(1, ticks)).toFixed(3)}ms`
      + `  update ${(update / frames).toFixed(3)}ms(가장 길 때 ${worst.toFixed(1)}ms)`;
  };

  const paint = () => {
    const canvas = document.getElementById('waves');
    const pen = canvas.getContext('2d');
    const w = canvas.width / 5;
    const h = canvas.height / Math.ceil(pictures.length / 5);
    pen.font = '14px sans-serif';
    pictures.forEach(([name, buffer], k) => {
      const x0 = (k % 5) * w + 6;
      const y0 = Math.floor(k / 5) * h + h / 2 + 8;
      const data = buffer.getChannelData(0);
      const each = data.length / (w - 12);
      pen.fillStyle = '#f4bb38';
      for (let px = 0; px < w - 12; px++) {
        let top = 0;
        for (let i = Math.floor(px * each); i < (px + 1) * each; i++) top = Math.max(top, Math.abs(data[i]));
        pen.fillRect(x0 + px, y0 - top * h * 0.42, 1, Math.max(1, top * h * 0.84));
      }
      pen.fillStyle = '#f7f1e3';
      pen.fillText(`${name} (${(data.length / RATE).toFixed(0)}초)`, x0, y0 - h / 2 + 8);
    });
  };

  // 소리도 저장소도 막힌 곳에서 모든 함수를 불러 본다
  const checkSilence = () => {
    const kept = window.AudioContext;
    const store = Object.getOwnPropertyDescriptor(window, 'localStorage');
    window.AudioContext = undefined;
    Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new Error('막힘'); } });
    try {
      const sound = new Sound();
      const match = makeBattle(5, 100);
      sound.unlock();
      for (const name of NAMES) sound.play(name);
      sound.absorb(match);
      sound.update({ match, mode: 'play', speed: 1 });
      sound.muted = true;
      lines.push(`소리와 저장소가 막힌 곳: 오류 없음, muted ${sound.muted}`);
    } finally {
      window.AudioContext = kept;
      Object.defineProperty(window, 'localStorage', store);
    }
    const sound = new Sound();
    sound.muted = true;
    lines.push(`끈 것을 다음에도 기억하는지: ${new Sound().muted}`);
    sound.muted = false;
  };

  const run = async () => {
    checkSilence();
    const heard = [];
    for (const name of NAMES) {
      const { context, sound } = makeSound(4, () => 0.5);
      sound.play(name);
      heard.push(await report(name, cut(await draw(context), 0.5)));
    }
    lines.push(`단추 소리의 들리는 크기 차이 ${(Math.max(...heard) - Math.min(...heard)).toFixed(1)}dB`);
    const first = makeSound(2, () => 0);
    first.sound.play('pick');
    await report('첫 pick', await draw(first.context));

    for (const [name, kind, side, x, me, count, long] of [
      ['내 성벽', 'wall', 0, -WALL, 0, 6, 0.6], ['상대 성벽', 'wall', 1, WALL, 0, 6, 0.6], ['내 성벽(me 1)', 'wall', 1, WALL, 1, 6, 0.6],
      ['성벽 무너짐', 'breach', 0, -WALL, 0, 1, 1.8], ['내 탑', 'tower', 0, -TOWER_X, 0, 6, 1.2], ['상대 탑', 'tower', 1, TOWER_X, 0, 6, 0.6],
      ['탑이 쓰러짐', 'end', 0, -TOWER_X, 0, 1, 2.8],
    ]) {
      let time = 0;
      const { context, sound } = makeSound(4, () => time);
      const match = new Match(1, ['undead', 'machine']);
      sound.update({ match, mode: 'play', speed: 1, me });
      time = 1;
      match.battle.events = Array.from({ length: count }, () => ({ kind, side, x, y: 0, row: 2 }));
      if (kind === 'end') match.winner = 1 - side;
      sound.absorb(match);
      sound.update({ match, mode: kind === 'end' ? 'over' : 'play', speed: 1, me });
      await report(name, cut(await draw(context), 1, 1 + long));
    }

    for (const [name, summons, warm, speed, mode, hasty] of [
      ['작은 싸움', 10, 330, 1, 'play'], ['큰 싸움', 120, 420, 1, 'play'], ['큰 싸움 4배', 120, 420, 4, 'play'],
      ['단추 연타', 120, 420, 1, 'play', true], ['배경만', 0, 0, 1, 'play'], ['메뉴', 80, 420, 1, 'menu'], ['멈춤', 80, 420, 0, 'pause'],
    ]) {
      let time = 0;
      const { context, sound } = makeSound(6, () => time);
      const match = makeBattle(summons, warm);
      const play = makePlayer(sound, match, speed, mode);
      let spent;
      for (let frame = 0; frame < 300; frame++) {
        time = frame / 60;
        if (hasty && frame % 9 === 0) sound.play(NAMES[(frame / 9) % NAMES.length]);
        spent = play(1 / 60);
      }
      await report(name, await draw(context), `\n${' '.repeat(12)}${describe(match, spent)}`);
    }
    show('out', lines.join('\n'));
    paint();
    document.title = '소리 시험 끝';
  };

  // ── 눌러서 들어 보기 ──
  const live = new Sound();
  const button = (label, act) => {
    const el = document.createElement('button');
    el.textContent = label;
    el.addEventListener('click', () => {
      live.unlock();
      act();
    });
    document.getElementById('buttons').append(el);
  };
  let turn = 0;
  const listen = (summons, warm, speed) => {
    const mine = ++turn;
    const match = makeBattle(summons, warm);
    const play = makePlayer(live, match, speed, 'play');
    let last = performance.now();
    requestAnimationFrame(function frame(now) {
      if (mine !== turn) return;
      const spent = play(Math.min(100, Math.max(0, now - last)) / 1000);
      last = now;
      show('live', `지금 ${live.voicesAt()}개  ${describe(match, spent)}`);
      requestAnimationFrame(frame);
    });
  };
  for (const name of NAMES) button(name, () => live.play(name));
  button('작은 싸움 듣기', () => listen(10, 330, 1));
  button('큰 싸움 듣기', () => listen(120, 420, 1));
  button('큰 싸움 4배로 듣기', () => listen(120, 420, 4));
  button('그만', () => { turn++; });
  button('소리 켜기/끄기', () => { live.muted = !live.muted; });

  const fail = (error) => show('out', `${lines.join('\n')}\n오류: ${error?.stack ?? error}`);
  window.addEventListener('error', (event) => fail(event.error ?? event.message));
  run().catch(fail);
}
