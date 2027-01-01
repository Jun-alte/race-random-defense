// #starship 링크에서만 쓰는 연습 경기. 일반 건설과 출전 규칙으로 첫 교전 직전까지 진행한다.
import { COLS, START_GOLD, TICK_RATE, TIER_COST, UNITS } from './rules/data.js';
import { Match } from './rules/match.js';
import { Bot, BOT_LEVELS } from './rules/bot.js';
import { LocalGame } from './game.js';

export function starshipDuel(level) {
  const match = new Match(742, ['machine','undead']);
  const formations = [
    [['gunner',0,4],['bulwark',2,0],['titan',4,0],['drone',5,14],
      ['gunner',6,6],['walker',7,0],['gunner',9,4]],
    [['archer',0,5],['skeleton',2,7],['guard',2,0],['golem',4,0],
      ['archer',5,5],['bat',6,14],['guard',7,0],['archer',9,4]],
  ];
  formations.forEach((formation, side) => {
    const base = match.sides[side];
    base.tier = TIER_COST.length;
    base.gold = Infinity;
    for (const [model,row,col] of formation) {
      const kind = UNITS.findIndex(unit => unit.model === model);
      if (!match.command(side,'build',kind,row*COLS+col)) throw new Error('연습 배치 오류 '+model);
    }
    base.gold = START_GOLD;
  });
  while (match.tick < 29.4*TICK_RATE) match.step();
  return new LocalGame(match, new Bot(match,1,BOT_LEVELS[level]), {sandbox:true});
}
