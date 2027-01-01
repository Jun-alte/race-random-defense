// 전투 시연 전용. 실제 전투 규칙과 렌더러를 쓰고, 기지에서 출발하는 구간만 생략한다.
import { Match } from '../src/rules/match.js';
import { PLAIN } from '../src/rules/battle.js';
import { PLAYABLE_RACES } from '../src/rules/picks.js';
import { RACES, TICK_RATE, UNITS } from '../src/rules/data.js';
import { Camera } from '../src/view/camera.js';
import { Renderer } from '../src/view/renderer.js';
import { Scene } from '../src/view/scene.js';

{
  const el = id => document.getElementById(id);
  const canvas = el('view');
  const selectors = [el('blue'), el('red')];
  const counts = [el('left'), el('right')];
  const bars = [el('leftBar'), el('rightBar')];
  const camera = new Camera();
  let renderer;
  try {
    renderer = new Renderer(canvas);
  } catch (error) {
    el('status').textContent = 'WebGL 2를 지원하는 브라우저에서 열어 주세요.';
    throw error;
  }
  const scene = new Scene(renderer);
  const rows = 15, ranks = 6;
  let mages = new URLSearchParams(location.search).get('mages') === '1';
  const forceSize = () => mages ? 8 : rows * ranks;
  let match, paused = false, legends = false, speed = 1;
  let time = 0, debt = 0, last = 0, repeat = 0;

  function fill(side, race) {
    const types = RACES[race].kinds.flat();
    const regular = types.filter(i => UNITS[i].level < 3 && !UNITS[i].assassin);
    const line = regular.filter(i => !UNITS[i].shot);
    const rear = regular.filter(i => UNITS[i].shot);
    const assassin = types.find(i => UNITS[i].assassin);
    const hero = types.find(i => UNITS[i].level === 3);
    const power = { ...PLAIN, ...RACES[race].bonus, tide: !!RACES[race].tide };
    if (mages) {
      const mage = types.find(i => UNITS[i].caster);
      const guard = types.find(i => UNITS[i].role === '탱커' && !UNITS[i].shot);
      el(side ? 'mageRed' : 'mageBlue').textContent = UNITS[mage].name;
      const dir = side ? 1 : -1;
      for (let i = -2; i <= 2; i++) {
        match.battle.spawn(legends && !i ? hero : guard, side, dir * 1.2, i * 1.45, power);
      }
      for (let i = -1; i <= 1; i++) {
        const slot = match.battle.spawn(mage, side, dir * 5.3, i * 2.2, power);
        match.battle.cool[slot] = 3 + (i + 1) * 8 + side * 3;
      }
      return;
    }
    // 넓게 퍼진 전열 두 줄, 혼성 한 줄, 사수 세 줄. 중앙과 양익에 각각 전설을 한 자리씩 둔다.
    for (let file = 0; file < ranks; file++) {
      for (let row = 0; row < rows; row++) {
        const pool = file < 2 || (file === 2 && row % 3 === 1) ? line : rear;
        let kind = pool[(row + file*2 + side) % pool.length];
        if (file === 1 && row % 5 === 2) kind = assassin;
        if (legends && file === (UNITS[hero].shot ? 3 : 0) && row % 5 === 2) kind = hero;
        const depth = 1.48 + file*1.52 + 0.26*Math.sin(row*2.21 + file);
        const z = (row-7)*1.48 + 0.31*Math.sin(file*2.1 + row*0.7);
        const slot = match.battle.spawn(kind, side, side ? depth : -depth, z, power);
        // 같은 프레임에 전원이 발사하지 않도록 첫 공격 준비 시간만 엇갈리게 한다.
        match.battle.cool[slot] = (row*7 + file*3 + side*4) % 12;
      }
    }
  }

  function fit() {
    renderer.resize(innerWidth, innerHeight);
    const top = document.querySelector('header').getBoundingClientRect().bottom;
    const bottom = innerHeight - document.querySelector('footer').getBoundingClientRect().top;
    camera.zoom = 1;
    camera.fit(innerWidth, innerHeight, top, bottom);
    camera.slideTo(0);
    const pixels = camera.toScreen(1,0).x - innerWidth/2;
    const zoom = Math.min(innerWidth/(pixels*(mages ? 17 : 27)), (innerHeight-top-bottom)/(pixels*(mages ? 13 : 21)));
    camera.zoomAt(zoom, innerWidth/2, innerHeight/2);
    camera.pan(0, (top + innerHeight-bottom)/2 - camera.toScreen(0,0,1.1).y);
  }

  function advance() {
    match.step();
    scene.absorb(match);
  }

  function draw(ticks = 0) {
    scene.draw(match, camera, {time, part:debt, ticks, me:0});
    match.battle.counts.forEach((n, side) => {
      if (counts[side].textContent === String(n)) return;
      counts[side].textContent = String(n);
      bars[side].style.transform = 'scaleX(' + Math.min(1,n/forceSize()) + ')';
    });
    const seconds = Math.floor(match.tick/TICK_RATE);
    el('timer').textContent = '00:' + String(seconds).padStart(2,'0');
  }

  function pause(value) {
    paused = value;
    const label = paused ? '계속 보기' : '일시 정지';
    el('pause').setAttribute('aria-pressed', String(value));
    el('pause').setAttribute('aria-label', label);
    el('pause').title = label + ' · Space';
    el('status').textContent = paused ? '일시 정지' : repeat ? '잠시 후 다시 시작합니다' : '';
  }

  function replay() {
    const races = selectors.map(sel => sel.value);
    el('mages').setAttribute('aria-pressed', String(mages));
    el('matchup').hidden = !mages;
    counts.forEach(label => label.textContent = '');
    match = new Match(735, races);
    match.battle.events = [];
    scene.reset();
    scene.fxMode = 2;
    time = debt = repeat = 0;
    pause(false);
    races.forEach((race, side) => fill(side, race));
    // 첫 화살이 날아가고 양쪽 선봉이 서로 무기를 맞대는 시점에 관람을 시작한다.
    for (let i=0; i<6; i++) advance();
    fit();
    draw();
    last = performance.now();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.16, Math.max(0,(now-last)/1000));
    last = now;
    if (paused || renderer.lost || document.hidden) return;
    if (repeat) {
      repeat -= dt;
      if (repeat <= 0) replay();
      return;
    }
    const step = dt * speed;
    time += step;
    debt += step*TICK_RATE;
    while (debt >= 1) {
      debt--;
      advance();
    }
    draw(step*TICK_RATE);
    // 한쪽이 전멸하거나 추격전이 길어지면 같은 배치로 다시 맞붙인다.
    if (Math.min(...match.battle.counts) === 0 || match.tick >= TICK_RATE*24) {
      repeat = 1.65;
      el('status').textContent = '잠시 후 다시 시작합니다';
    }
  }

  selectors.forEach((select, side) => {
    for (const key of PLAYABLE_RACES) {
      select.add(new Option(RACES[key].name, key));
    }
    select.value = side ? 'deep' : 'machine';
    select.onchange = replay;
  });
  el('mages').onclick = () => {
    mages = !mages;
    replay();
  };
  el('legend').onclick = () => {
    legends = !legends;
    el('legend').setAttribute('aria-pressed',String(legends));
    replay();
  };
  for (const [id,rate] of [['slow',0.35],['normal',1]]) {
    el(id).onclick = () => {
      speed = rate;
      el('slow').setAttribute('aria-pressed',String(speed !== 1));
      el('normal').setAttribute('aria-pressed',String(speed === 1));
    };
  }
  el('pause').onclick = () => pause(!paused);
  el('replay').onclick = replay;
  addEventListener('keydown', e => {
    if (e.code === 'Space' && !e.repeat && e.target === document.body) {
      e.preventDefault();
      pause(!paused);
    }
  });

  function zoom(factor, px = innerWidth/2, py = innerHeight/2) {
    camera.zoomAt(factor,px,py);
    draw();
  }
  el('closer').onclick = () => zoom(1.25);
  el('farther').onclick = () => zoom(0.8);
  el('center').onclick = () => { fit(); draw(); };
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    zoom(Math.exp(-e.deltaY*0.0015),e.clientX,e.clientY);
  }, {passive:false});
  const touches = new Map();
  canvas.onpointerdown = e => {
    canvas.setPointerCapture(e.pointerId);
    touches.set(e.pointerId,e);
  };
  canvas.onpointermove = e => {
    const p = touches.get(e.pointerId);
    if (!p) return;
    touches.set(e.pointerId,e);
    if (touches.size === 1) {
      camera.drag(p.clientX,p.clientY,e.clientX,e.clientY);
      draw();
    } else if (touches.size === 2) {
      const other = [...touches.values()].find(t => t.pointerId !== e.pointerId);
      const dist = a => Math.max(1,Math.hypot(other.clientX-a.clientX,other.clientY-a.clientY));
      zoom(dist(e)/dist(p),(e.clientX+other.clientX)/2,(e.clientY+other.clientY)/2);
    }
  };
  canvas.onlostpointercapture = canvas.onpointerup = canvas.onpointercancel = e => touches.delete(e.pointerId);
  renderer.onRestore = () => { fit(); draw(); };
  addEventListener('resize', renderer.onRestore);
  replay();
  requestAnimationFrame(frame);
}
