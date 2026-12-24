// 아무 때나 저장했다가 되살린 판이, 끊지 않고 돌린 판과 끝까지 똑같은지 본다
// #0 ~ #3이면 종족 짝 하나만, #rest면 나머지 시험만 한다. 나눠서 함께 돌리면 빨리 끝난다.

import { Bot, fillBases } from '../src/rules/bot.js';
import { Match } from '../src/rules/match.js';
import { OLD_SAVE } from './old-save.js';

{
  const out = document.getElementById('out');
  const say = (line) => { out.textContent += `${line}\n`; };
  const same = (a, b) => JSON.stringify(a.save()) === JSON.stringify(b.save());
  const play = (match) => {
    const bots = [new Bot(match, 0), new Bot(match, 1)];
    return () => {
      for (const bot of bots) bot.step();
      match.step();
    };
  };

  const part = location.hash.slice(1);
  const pairs = [['kingdom', 'spirit'], ['spirit', 'kingdom'], ['undead', 'spirit'], ['machine', 'kingdom']];
  pairs.forEach((races, k) => {
    if (part && part !== String(k)) return;
    const whole = new Match(100 + k, races);
    const stepWhole = play(whole);
    let cut = new Match(100 + k, races);
    let stepCut = play(cut);
    let saves = 0;
    let wrong = -1;
    while (whole.winner < 0 && whole.tick < 12000 && wrong < 0) {
      stepWhole();
      stepCut();
      if (whole.tick % 377) continue;
      cut = Match.restore(JSON.parse(JSON.stringify(cut.save())));
      stepCut = play(cut);
      saves++;
      if (!same(whole, cut)) wrong = whole.tick;
    }
    const good = wrong < 0 && same(whole, cut);
    say(`${races.join(' 대 ')}: ${good ? '똑같다' : `틱 ${wrong}부터 다르다`} (저장 ${saves}번, 틱 ${whole.tick}, 이긴 쪽 ${whole.winner})`);
  });

  if (!part || part === 'rest') checkRest();

  function checkRest() {
    const big = new Match(9, ['undead', 'machine']);
    fillBases(big, 200);
    for (const goal of [1000, 2000, 3000]) {
      const { counts } = big.battle;
      while (counts[0] + counts[1] < goal && big.tick < 6000) big.step();
      const times = [];
      let text = '';
      for (let n = 0; n < 20; n++) {
        const from = performance.now();
        text = JSON.stringify(big.save());
        times.push(performance.now() - from);
      }
      times.sort((a, b) => a - b);
      say(`유닛 ${counts[0] + counts[1]}명: 저장 ${times[10].toFixed(1)}ms (가장 길 때 ${times[19].toFixed(1)}ms), ${Math.round(text.length / 1024)}KB`);
    }

    // 유닛의 순서가 다른 판에서 저장한 것처럼 번호를 거꾸로 매긴다. 이름으로 다시 찾으므로 결과는 같아야 한다.
    const plain = big.save();
    const last = plain.names.length - 1;
    const flip = (kind) => (kind < 0 ? kind : last - kind);
    const flipped = JSON.parse(JSON.stringify(plain));
    flipped.names.reverse();
    flipped.battle.units.type = plain.battle.units.type.map((type, i) => (plain.battle.units.id[i] ? flip(type) : 0));
    for (const shot of flipped.battle.shots) shot.type = flip(shot.type);
    for (const me of flipped.sides) {
      me.hand = me.hand.map(flip);
      for (const b of me.cells) if (b) b.kind = flip(b.kind);
    }
    for (const data of [flipped, plain]) for (const me of data.sides) me.hp = 5e5; // 끝나지 않는 판의 무한은 JSON에 담을 수 없다
    say(`유닛의 번호가 바뀌어도 똑같은지: ${JSON.stringify(Match.restore(flipped)?.save()) === JSON.stringify(plain)}`);

    const old = Match.restore(OLD_SAVE);
    const rest = play(old);
    const from = `${old.battle.counts.join(' 대 ')}명, 성벽 ${old.sides.map(({ hp }) => Math.round(hp)).join(' 대 ')}`;
    while (old.winner < 0 && old.tick < 40000) rest();
    say(`앞서 올린 판의 저장(틱 ${OLD_SAVE.tick}, ${from}): 틱 ${old.tick}에 ${old.winner}번 진영이 이겼다`);

    const fresh = new Match(1, ['undead', 'machine']).save();
    const odd = [
      null, undefined, 3, {}, { ...fresh, shape: 0 }, { ...fresh, battle: null }, { ...fresh, sides: null },
      { ...fresh, names: [], sides: fresh.sides.map((me) => ({ ...me, hand: [0] })) },
      { ...fresh, sides: fresh.sides.map((me) => ({ ...me, cells: me.cells.slice(0, 24) })) },
    ];
    say(`되살릴 수 없는 저장이 모두 null인지: ${odd.every((data) => Match.restore(data) === null)}`);
  }
}
