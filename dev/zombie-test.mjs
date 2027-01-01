import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/rules/battle.js';
import { TriangleBattle } from '../src/rules/triangle-battle.js';
import { UNITS, TICK_RATE } from '../src/rules/data.js';

const kind = model => UNITS.findIndex(u => u.model === model);
const zombie = kind('zombie');

for (const Mode of [Battle, TriangleBattle]) {
  test(Mode.name + ' • 좀비는 방어 적용 후 피해의 80%를 회복하고 1.1초 쿨타임을 갖는다', () => {
    const battle = new Mode();
    const z = battle.spawn(zombie, 0, -0.6, 0);
    const target = battle.spawn(kind('bulwark'), 1, 0.6, 0);
    battle.fillGrid();
    battle.hp[z] = 100;
    battle.strike(z, target, 1);
    const damage = battle.hurt[target];
    assert.ok(damage > 0 && damage < UNITS[zombie].atk);
    assert.ok(Math.abs(battle.hp[z] - 100 - damage * 0.8) < 1e-4);
    assert.equal(battle.cool[z], 1.1 * TICK_RATE);
  });

  test(Mode.name + ' • 좀비는 최대 체력을 넘지 않고 성벽과 탑에서는 흡혈하지 않는다', () => {
    const battle = new Mode();
    const z = battle.spawn(zombie, 0, -0.6, 0);
    const target = battle.spawn(kind('militia'), 1, 0.6, 0);
    battle.fillGrid();
    battle.hp[z] = battle.maxHp[z] - 1;
    battle.strike(z, target, 1);
    assert.equal(battle.hp[z], battle.maxHp[z]);

    battle.hp[z] = 100;
    battle.strikeWall(z, 30);
    assert.equal(battle.hp[z], 100);
    battle.strikeTower(z, 60);
    assert.equal(battle.hp[z], 100);
  });
}
