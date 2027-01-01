import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Match } from '../src/rules/match.js';
import { RACES, UNITS, TICK_RATE } from '../src/rules/data.js';
import { FIELD_UNITS } from '../src/view/legends.js';
import { Scene } from '../src/view/scene.js';
import { Camera } from '../src/view/camera.js';

for(const race of Object.keys(RACES)) {
  const type=RACES[race].kinds[3][0], unit=UNITS[type];
  test(unit.name+' 평타, 특성, 확대 연출이 실제 전투 판정과 독립적이다',()=>{
    for(const activated of [true,false]){
      const match=new Match(91,[race,'machine']);
      const b=match.battle;
      b.events=[];
      const x=unit.shot?unit.range*0.8:2;
      const me=b.spawn(type,0,-x/2,0);
      const target=RACES.machine.kinds[0][2];
      const foe=b.spawn(target,1,x/2,0);
      b.spawn(target,1,x/2,1.6);
      b.target[me]=foe;
      b.targetId[me]=b.id[foe];
      b.hitNo[me]=activated?(unit.trait.every??3)-1:0;
      b.hp[me]=b.maxHp[me]*(activated?0.22:1);
      b.maxHp[foe]=10000;
      b.hp[foe]=activated?2500:10000;
      b.fillGrid();
      match.tick=10;
      b.strike(me,foe,10);
      if (unit.trait.guard)b.hit(me,target,15,0,x/2,0,1);
      b.settle(10);
      const saved=match.save();
      const camera = new Camera();
      camera.fit(1280,720,110,115);
      const center=camera.toScreen(0,0,1.5);
      camera.zoomAt(5,center.x,center.y);
      let scale=0, marks=0, cubes=0;
      const valid=(...v)=>assert.ok(v.every(n=>typeof n!=='number'||Number.isFinite(n)));
      const renderer={ begin(){}, end(){}, soil(){}, size:()=>({width:1,depth:1,height:1}),
        mark(...v){marks++;valid(...v);}, cube(...v){cubes++;valid(...v);},light:valid,
        model(name,...values){valid(...values);if(name===unit.model)scale=values[4];} };
      const scene=new Scene(renderer);
      scene.absorb(match);
      assert.equal(scene.legendEffects.active.length>0, activated);
      if(unit.shot==='beam') {
        assert.equal(scene.beams.length, unit.flying && activated?2:1);
        assert.equal(scene.beams[0].skill, activated);
      }
      for(let f=0; f<47; f++){
        scene.draw(match,camera,{time:f/60,part:f/3,ticks:TICK_RATE/60});
      }
      assert.equal(scale, FIELD_UNITS[type].size);
      assert.ok(scale > unit.size);
      assert.equal(FIELD_UNITS[target].size,UNITS[target].size);
      assert.ok(cubes>0 && marks>0);
      assert.deepEqual(match.save(),saved);
    }
  });
}
