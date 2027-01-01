import {test} from 'node:test';
import assert from 'node:assert/strict';
import {COLS,RACES,UNITS} from '../src/rules/data.js';
import {Match} from '../src/rules/match.js';
import {TriangleArena} from '../src/rules/triangle-match.js';
import {Scene} from '../src/view/scene.js';
import {Camera} from '../src/view/camera.js';
import {buildScenery} from '../src/view/scenery.js';
import {UNIT_ATTACKS} from '../src/view/attacks.js';
import {FOLEY} from '../src/view/foley.js';
import {ORBS} from '../src/view/orbs.js';
import {MISSILES} from '../src/view/missiles.js';
import {RAY_STYLES} from '../src/view/rays.js';
import {shotHeight} from '../src/view/ranged.js';
import {contactTicks} from '../src/view/melee.js';

test('112종의 사격, 근접 동작, 공격음과 모델이 존재한다',()=>{
  const roster=UNITS.filter(u=>u.building);
  assert.equal(roster.length,112);
  for(const u of roster){
    const name=u.model;
    assert.ok(FOLEY[name]?.data.length>1500 || UNIT_ATTACKS[name]?.length,name);
    if(u.shot){
      assert.ok(ORBS[name]||MISSILES[name]||RAY_STYLES[name],name);
      assert.ok(shotHeight(u)>0,name);
    }else assert.ok(contactTicks(u)>0,name);
    assert.ok(buildScenery(name).height>0,name);
  }
});

for(const count of [2,3]){
  test(count+'인전 심해족·용족 전체 병종을 출전시켜 기지와 전투 장면을 검증한다',()=>{
    const races=['deep','dragon','undead'].slice(0,count);
    const arena=count===3?new TriangleArena(98,races):null;
    const match=arena?.trio??new Match(98,races);
    const view=arena?.view(0,1).match??match;
    const seen=new Map();
    let geometry=0;
    function valid(...values){
      if(values.some(x=>typeof x==='number'&&!Number.isFinite(x))) throw Error('그리기 오류 '+values.join(' '));
      geometry++;
    }
    const size=name=>{
      if(!seen.has(name))seen.set(name,buildScenery(name));
      return seen.get(name);
    };
    const renderer={begin(){},end(){},soil(){},cube:valid,mark:valid,light:valid,
      size,model(name,...args){size(name);valid(...args);}};
    const scene=new Scene(renderer),camera=new Camera();
    camera.triangle=!!arena;
    match.battle.events=[];
    match.spawnAt=1;
    for(const [side,race] of races.entries()){
      const base=match.sides[side];
      base.gold=9000;
      for(let k=0;k<3;k++){
        assert.ok(match.command(side,'tier'));
        assert.ok(match.command(side,'deepen'));
      }
      RACES[race].kinds.flat().forEach((kind,i)=>assert.ok(match.command(side,'build',kind,3*COLS*Math.floor(i/5)+3*(i%5))));
    }
    let t=0;
    function draw(where){
      if(camera.view!==where||!t){camera.view=where;camera.fit(1280,720,130,65);}
      scene.draw(view,camera,{time:t/20,part:0.55,ticks:1});
    }
    draw('home');
    assert.ok(seen.has('mine-deep'));
    assert.ok(!seen.has('mine-dragon'));
    // 구버전의 상대 보기 값이 들어오더라도 상대 배치와 광산은 렌더링하지 않는다.
    draw('foe');
    assert.ok(!seen.has('mine-dragon'));
    for(;t<540;t++){
      match.step();
      scene.absorb(match);
      draw('battle');
    }
    assert.ok(!seen.has('mine-dragon'));
    const rival=arena?.view(1,0).match??match;
    camera.view='home';
    camera.fit(1280,720,130,65);
    new Scene(renderer).draw(rival,camera,{time:t/20,part:0.55,ticks:1,me:arena?0:1});
    for(const race of races.slice(0,2)){
      for(const i of RACES[race].kinds.flat())assert.ok(seen.has(UNITS[i].model));
      for(const key of ['yard-','mine-','depot-'])assert.ok(seen.has(key+race));
    }
    assert.ok(geometry>10000);
  });
}
