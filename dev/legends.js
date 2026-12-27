import { TICK_RATE, RACES, UNITS } from '../src/rules/data.js';
import { Match } from '../src/rules/match.js';
import { Camera } from '../src/view/camera.js';
import { Scene } from '../src/view/scene.js';
import { Renderer } from '../src/view/renderer.js';

{
  const el = id=>document.getElementById(id);
  const renderer = new Renderer(el('arena')), scene = new Scene(renderer), camera = new Camera();
  let match, actor, victim, unit, index=0, slow=true, skill=true, paused=false;
  let debt=0, last=performance.now(), clock=0;
  function resize(){
    renderer.resize(innerWidth,innerHeight);
    const top=document.querySelector('header').getBoundingClientRect().bottom;
    const bottom=innerHeight-document.querySelector('footer').getBoundingClientRect().top;
    camera.zoom=1;
    camera.fit(innerWidth,innerHeight,top,bottom);
    const center=camera.toScreen(0,0,1.5);
    camera.zoomAt(Math.min(5, innerWidth/(innerHeight-top-bottom)*2.75),center.x,center.y);
  }
  const roster = Object.keys(RACES);
  function load(i){
    index=i;
    const race=roster[i], type=RACES[race].kinds[3][0];
    unit=UNITS[type];
    match=new Match(430,[race,'machine']);
    const b=match.battle;
    b.events=[];
    const gap = unit.shot ? unit.range*0.9 : 2.55;
    actor=b.spawn(type,0,-gap/2,0);
    const target=RACES.machine.kinds[0][2];
    victim=b.spawn(target,1,gap/2,0);
    b.spawn(target,1,gap/2+0.4,-1.94);
    b.spawn(target,1,gap/2+0.4,1.94);
    b.target[actor]=victim;
    b.targetId[actor]=b.id[victim];
    b.cool[actor]=6;
    for(let t=1;t<=3;t++)b.maxHp[t]=b.hp[t]=9000;
    b.fillGrid();
    scene.reset();
    clock=debt=0;
    el('hero').textContent=unit.name;
    el('ability').textContent=unit.trait.name;
    el('detail').textContent=unit.trait.text;
    el('special').setAttribute('aria-pressed',skill);
    el('special').textContent=skill?'스킬 발동':'평타만';
    Array.from(el('roster').children).forEach((btn,n)=>btn.setAttribute('aria-pressed',n===i));
    paused=false;
    el('pause').textContent='일시 정지';
    resize();
  }
  roster.forEach((key,i)=>{
    const btn=document.createElement('button'),race=RACES[key];
    btn.innerHTML='<span>'+race.name+'</span>'+UNITS[race.kinds[3][0]].name;
    btn.onclick=()=>load(i);
    el('roster').append(btn);
  });
  function tick(){
    const b=match.battle;
    const now=++match.tick;
    if(--b.cool[actor]<=0){
      b.hp[actor]=b.maxHp[actor]*(skill?0.22:1);
      b.hp[victim]=b.maxHp[victim]*(skill?0.27:1);
      b.hitNo[actor]=skill?(unit.trait.every??3)-1:0;
      b.strike(actor,victim,now);
      if(skill && unit.trait.guard)b.hit(actor,b.type[victim],12,0,b.x[victim],b.y[victim],1);
    }
    b.landShots(now);
    b.settle(now);
    for(let i=1;i<=3;i++)b.hp[i]=b.maxHp[i];
    scene.absorb(match);
  }
  function frame(now){
    const dt=paused?0:Math.min(0.1,(now-last)/1000)*(slow?0.5:1);
    last=now;
    clock+=dt;
    debt+=dt*TICK_RATE;
    while(debt>=1){tick();debt--;}
    scene.draw(match,camera,{ time:clock,part:debt,ticks:dt*TICK_RATE });
    requestAnimationFrame(frame);
  }
  el('special').onclick=()=>{skill=!skill;load(index);};
  el('rate').onclick=()=>{slow=!slow;el('rate').textContent=slow?'속도 0.5×':'속도 1×';};
  el('pause').onclick=()=>{paused=!paused;el('pause').textContent=paused?'계속 보기':'일시 정지';};
  addEventListener('resize',resize);
  load(0);
  requestAnimationFrame(frame);
}
