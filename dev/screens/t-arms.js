// 업그레이드, 폭탄, 골드 상자. 규칙대로 되는지와, 화면이 그것을 알려 주는지를 함께 본다.
async function scenario() {
  const { UPGRADES, UPGRADE_COST, UPGRADE_POWER, BOMB_PAST, BOMB_HP, CHEST_WAIT, CHEST_EVERY, CHEST_GOLD, UNITS, TOWER_HP, WALL_HP, laneY } = LAYOUT;
  const battle = () => d.match().battle;
  const arms = () => [...document.querySelectorAll('.arm')];
  const tip = () => $('tip').textContent;
  const quiet = () => until(() => !tip() || $('tip').dataset.tone === '', 20000); // 밀린 소식이 다 지나갈 때까지
  const news = (text) => until(() => tip().includes(text), 12000);
  // 유닛을 (x, y) 둘레에 세운다. 진영마다 앞은 가운데 쪽이다
  const muster = (kind, owner, count, x, y = 0) => {
    for (let i = 0; i < count; i++) battle().spawn(kind, owner, x + (i % 4) * 0.8, y + Math.floor(i / 4) * 0.8);
  };
  const clear = () => {
    for (let i = 0; i < battle().top; i++) if (battle().id[i]) battle().remove(i);
  };
  const standing = (owner, near) => {
    let count = 0;
    for (let i = 0; i < battle().top; i++) if (battle().id[i] && battle().side[i] === owner && (battle().x[i] <= BOMB_PAST) === near) count++;
    return count;
  };

  const noChest = () => { d.match().chestAt = 1e9; }; // 저절로 나타나는 상자의 소식이 끼어들지 않게 한다

  const played = [];
  const play = d.sound.play.bind(d.sound);
  d.sound.play = (name) => { played.push(name); play(name); };
  const heard = () => played.splice(0).join();

  await startAgainst('undead', 'kingdom');
  calm(); noChest();
  press($('lessonClose')); await frames();
  const [bones] = kindsOf('undead')[0];
  const [guard] = kindsOf('kingdom')[0];
  heard();

  // ---- 업그레이드 ----
  const [first, second] = arms();
  check('업그레이드 단추 둘', arms().length === UPGRADES.length && flat(first).startsWith('공격력') && flat(second).startsWith('체력'), arms().map(flat).join(' / '));
  checkLayout('판 시작');
  me().gold = 2 * UPGRADE_COST[0];
  await frames();
  let { gold } = me();
  key('KeyQ'); await frames();
  check('Q로 공격력을 올린다', me().upgrades.join() === '1,0' && me().gold === gold - UPGRADE_COST[0] && heard() === 'upgrade', `${me().upgrades} ${flat(first)}`);
  check('올린 단계와 다음 값이 보인다', flat(first).includes('1단계') && flat(first).includes('+25% → +50%') && flat(first).includes(String(UPGRADE_COST[1])), flat(first));
  gold = me().gold;
  press(second); await frames();
  check('단추를 눌러 체력을 올린다', me().upgrades.join() === '1,1' && me().gold === gold - UPGRADE_COST[0], flat(second));
  check('골드가 모자라면 어둡다', arms().every((el) => el.classList.contains('poor')), me().gold);
  heard();
  key('KeyW'); await frames();
  check('골드가 모자라면 올릴 수 없고 까닭을 알려 준다', me().upgrades[1] === 1 && heard() === 'deny' && tip() === `골드가 ${UPGRADE_COST[1] - me().gold} 모자랍니다.` && $('tip').dataset.tone === 'bad', tip());
  checkLayout('모자란 골드');

  tapCell(at(2, 0)); await frames();
  me().gold = 2 * (UPGRADE_COST[1] + UPGRADE_COST[2]) + 20; await frames();
  key('Digit1'); await frames();
  check('카드를 고르면 정보가 뜬다', shown($('info')) && !shown(first));
  tapCell(at(2, 0)); move(innerWidth / 2, innerHeight * 0.8); await frames();
  check('하나를 지으면 카드를 든 채로 업그레이드가 다시 보인다', d.ui.placing === bones && !shown($('info')) && shown(first));
  rightClick(); await frames();
  for (const code of ['KeyQ', 'KeyW', 'KeyQ', 'KeyW']) key(code);
  await frames(3);
  check('끝까지 올리면 완료', me().upgrades.join() === '3,3' && arms().every((el) => el.disabled && flat(el).includes('완료')), arms().map(flat).join(' / '));
  checkLayout('끝까지 올린 업그레이드');
  gold = me().gold; heard();
  key('KeyQ'); await frames();
  check('더 올릴 수 없다', me().gold === gold && heard() === 'deny' && tip() === '이미 끝까지 올렸습니다.', tip());
  tapCell(at(2, 0)); await frames();
  const most = UPGRADE_POWER[3];
  check('정보 창의 능력치에 업그레이드가 들어 있다', statsOf()['공격력'] === String(Math.round(UNITS[bones].atk * most)) && statsOf()['체력'] === String(Math.round(UNITS[bones].hp * most)), JSON.stringify(statsOf()));
  rightClick();
  await wait(200);
  check('전장에 듣는다', battle().arms.join() === `${most},1` && battle().vigor.join() === `${most},1`, `${battle().arms} ${battle().vigor}`);
  {
    clear();
    muster(bones, 0, 1, -40); muster(guard, 1, 1, 40);
    const [mine, theirs] = [0, 1].map((owner) => [...battle().side.slice(0, battle().top)].findIndex((s, i) => s === owner && battle().id[i]));
    const piercing = UNITS.findIndex(({ pierce }) => pierce); // 방어력을 무시하는 유닛이 때린 것으로 한다
    const lost = [mine, theirs].map((i) => battle().hit(i, piercing, 35, false));
    check('체력을 올린 만큼 덜 다친다', Math.abs(lost[0] - 35 / most) < 0.01 && Math.abs(lost[1] - 35) < 0.01, lost.map((v) => v.toFixed(2)).join());
    clear();
  }
  foe().gold = UPGRADE_COST[0]; d.match().command(1, 'upgrade', 0);
  check('상대가 올리면 알려 준다', await news('상대가 공격력을 1단계로 올렸습니다'), tip());
  check('아래 막대에 양쪽의 단계가 보인다', flat($('homePerks')) === '공3 체3' && flat($('foePerks')) === '공1', `${flat($('homePerks'))} / ${flat($('foePerks'))}`);
  await quiet();

  // ---- 폭탄 ----
  const bomb = $('bomb');
  clear();
  muster(guard, 1, 5, -30, 5); await frames(2);
  check('성벽이 서 있으면 폭탄은 잠겨 있다', !me().bombed && flat(bomb) === '폭탄 잠김' && bomb.classList.contains('idle'), flat(bomb));
  heard();
  key('KeyB'); await frames();
  await wait(3000);
  check('잠긴 폭탄은 쓸 수 없고 까닭을 알려 준다', !me().bombed && heard() === 'deny' && tip() === '폭탄은 우리 성벽이 뚫리거나 탑의 체력이 절반 아래로 내려가야 쓸 수 있습니다.', tip());
  clear();
  me().walls[1] = 0;
  check('성벽이 뚫리면 쓸 수 있다고 알려 준다', await news('이제 폭탄을 쓸 수 있습니다') && flat($('homePerks')) === '공3 체3 폭탄', `${tip()} ${flat($('homePerks'))}`);
  checkLayout('폭탄이 열림');
  await quiet();
  clear(); await frames(2);
  check('잡을 적이 없다고 보인다', flat(bomb) === '폭탄 0명' && bomb.classList.contains('idle'), flat(bomb));
  heard();
  key('KeyB'); await frames();
  check('잡을 적이 없으면 쓰지 않는다', !me().bombed && heard() === 'deny' && tip() === '아직 우리 쪽으로 들어온 적이 없습니다.', tip());
  await quiet();
  muster(guard, 1, 48, -34, -8); muster(guard, 1, 6, 1, 5); muster(guard, 1, 5, 24, 5); muster(bones, 0, 7, -44, 10);
  await frames(2);
  check('몰려오면 폭탄을 권한다', tip().includes('B를 누르면'), tip());
  check('잡을 적의 수가 보인다', flat(bomb) === `폭탄 ${battle().reach(0)}명` && battle().reach(0) >= 50 && !bomb.classList.contains('idle'), flat(bomb));
  move(...centre(bomb)); await frames(2);
  checkLayout('폭탄을 가리킴');
  const [ours, far] = [standing(0, true), standing(1, false)];
  press(bomb); await until(() => me().bombed && !me().bombing, 3000); await frames(); // 폭탄은 다음 틱에 터진다
  check('우리 쪽에 들어온 적만 쓰러진다', standing(1, true) === 0 && standing(1, false) >= far && far >= 5, `남은 적 ${standing(1, true)} + ${standing(1, false)}`);
  check('우리 유닛은 다치지 않고, 쓰러진 적이 해골병이 되지 않는다', standing(0, true) <= ours && standing(0, true) >= ours - 2, `${ours} → ${standing(0, true)}`);
  check('폭탄은 한 번뿐이다', me().bombed && bomb.disabled && flat(bomb) === '폭탄 씀' && flat($('homePerks')) === '공3 체3', flat(bomb));
  check('몇 명을 쓰러뜨렸는지 알려 준다', await news('폭탄으로 적'), tip());
  check('폭탄이 쓰러뜨린 수를 따로 센다', tip().includes(`적 ${d.story().deeds[0]['폭탄']}명`), `${tip()} ${JSON.stringify(d.story().deeds)}`);
  checkLayout('폭탄을 쓴 뒤');
  heard();
  key('KeyB'); await frames();
  check('두 번은 쓸 수 없다', heard() === 'deny' && tip() === '폭탄은 한 판에 한 번만 쓸 수 있습니다.', tip());
  await quiet();
  clear();
  check('성벽이 서 있으면 상대도 쓸 수 없다', !d.match().command(1, 'bomb') && !foe().bombed);
  foe().walls[3] = 0;
  check('상대의 폭탄이 열리면 알려 준다', await news('이제 상대도 폭탄을 쓸 수 있습니다') && flat($('foePerks')) === '공1 폭탄', `${tip()} ${flat($('foePerks'))}`);
  await quiet();
  clear();
  muster(bones, 0, 9, 30, 0); await frames(1);
  d.match().command(1, 'bomb');
  check('상대도 폭탄을 쓴다', await news('상대의 폭탄에 우리 유닛') && standing(0, false) === 0 && foe().bombed, tip());
  await quiet();
  clear();
  {
    const { name } = UNITS[bones];
    const count = () => [d.story().deeds[0][name] ?? 0, Object.values(d.story().deeds[0]).reduce((a, b) => a + b, 0) - d.story().slain[0]];
    const [own] = count();
    muster(bones, 0, 12, 0); muster(guard, 1, 2, 3.5);
    await until(() => !battle().counts[1], 12000);
    const [own2, apart] = count();
    check('쓰러뜨린 유닛의 이름으로 센다', own2 > own && apart === 0, `${name} ${own} → ${own2}, 쓰러뜨린 적과의 차이 ${apart}`);
    clear();
  }

  // ---- 골드 상자 ----
  const chest = async (owner) => {
    const m = d.match();
    m.chest = -1;
    m.chestAt = m.tick + 1;
    await until(() => m.chest >= 0, 3000);
    const wait1 = m.chestAt - m.tick;
    muster(owner ? guard : bones, owner, 1, 0, laneY(m.chest));
    const purses = m.sides.map((base) => base.gold);
    await wait(300);
    const locked = m.chest >= 0 && m.sides.every((base, k) => base.gold === purses[k]);
    clear();
    const row = m.chest;
    return { m, wait1, locked, row };
  };
  {
    const { m, wait1, locked, row } = await chest(0);
    check('상자가 잠긴 채로 나타난다', locked && wait1 > CHEST_WAIT - 10, wait1);
    const how = '다음 유닛이 나오기 전에 센 건물을 그 줄로 옮기세요.';
    check('어느 길인지와 유닛을 보내는 방법을 알려 준다', await news(`${LANES[row]}에 골드 상자(${CHEST_GOLD}골드)`) && tip().includes('초 뒤 더 가까운 쪽이') && tip().endsWith(how), tip());
    checkLayout('상자 소식');
    m.chestAt = m.tick;
    await wait(300);
    check('아무도 없으면 기다린다', m.chest === row);
    await frames(5);
    gold = me().gold;
    muster(bones, 0, 1, -1, laneY(row)); await until(() => m.chest < 0, 3000);
    check('가까이 있는 쪽이 가져간다', m.chest === -1 && me().gold === gold + CHEST_GOLD && m.chestAt - m.tick > CHEST_EVERY - 20, `${gold} → ${me().gold}`);
    check('얻은 골드를 알려 준다', await news(`골드 상자를 열어 ${CHEST_GOLD}골드`) && $('tip').dataset.tone === 'good', tip());
    await quiet(); clear();
  }
  {
    const { m, row } = await chest(1);
    check('두 번째 상자부터는 짧게 알린다', await news(`${LANES[row]}에 골드 상자`) && !tip().includes('가까운 쪽') && tip().endsWith('센 건물을 그 줄로 옮기세요.'), tip());
    gold = foe().gold;
    muster(guard, 1, 1, 1, laneY(row)); muster(bones, 0, 1, -2.5, laneY(row));
    m.chestAt = m.tick;
    await until(() => m.chest < 0, 3000);
    check('둘 다 있으면 더 가까운 쪽', foe().gold === gold + CHEST_GOLD, foe().gold);
    check('상대가 가져가면 알려 준다', await news('상대가 골드 상자를 가져갔습니다') && $('tip').dataset.tone === 'bad', tip());
    clear();
  }

  // ---- 이어하기 ----
  {
    const m = d.match();
    m.chest = 2; m.chestAt = m.tick + 600; me().upgrades = [2, 1]; me().walls.fill(WALL_HP); me().hp = TOWER_HP;
    const at1 = m.chestAt;
    await quitToMenu();
    press($('savedGame')); await frames(4);
    const now = d.match();
    check('이어하면 업그레이드와 폭탄과 상자가 그대로다', now !== m && me().upgrades.join() === '2,1' && me().bombed && now.chest === 2 && now.chestAt === at1, `${me().upgrades} ${me().bombed} ${now.chest} ${now.chestAt - at1}`);
    check('이어하면 단추도 그대로다', flat(arms()[0]).includes('2단계') && flat($('bomb')) === '폭탄 씀' && !tip().includes('상자가 나타났습니다'), `${arms().map(flat).join(' / ')} ${flat($('bomb'))}`);
    checkLayout('이어하기');
    await quitToMenu();
    press(race('machine')); await frames(3);
    check('새 판은 처음부터다', me().upgrades.join() === '0,0' && !me().bombed && $('homePerks').childElementCount === 0 && d.match().chest === -1 && arms().every((el) => !el.disabled), arms().map(flat).join(' / '));
    me().hp = BOMB_HP - 1; await frames(3);
    check('성벽이 그대로여도 탑이 반쯤 무너지면 폭탄이 열린다', me().walls.every((hp) => hp > 0) && flat($('homePerks')) === '폭탄', flat(bomb));
  }

  // ---- 졌을 때의 한마디 ----
  {
    const lose = async (name, start, setup) => { // 사정을 꾸미고 진 것으로 한다
      calm();
      me().gold = 100; me().walls.fill(0); me().guardianHp = 0;
      setup();
      d.match().winner = 1 - side();
      await until(() => d.mode() === 'over'); await frames();
      const text = shown($('resultLesson')) ? flat($('resultLesson')) : '';
      check(`졌을 때: ${name}`, start ? text.startsWith(start) : !text, text);
      checkLayout(`졌을 때: ${name}`);
      press($('again')); await frames(3);
    };
    const merged = (ours, theirs) => { d.story().merged = [ours, theirs]; };
    await lose('쓰지 않은 골드', '골드가 1,300 남아', () => { me().gold = 1300; merged(0, 9); });
    await lose('합치지 않은 것', '상대는 9번 합쳤고 우리는 4번', () => { merged(4, 9); foe().upgrades = [2, 1]; });
    await lose('올리지 않은 업그레이드', '상대는 업그레이드를 3번 올렸고 우리는 1번', () => { merged(5, 9); foe().upgrades = [2, 1]; me().upgrades = [1, 0]; });
    const [[lone]] = kindsOf('machine');
    await lose('흩어 놓은 기계족 건물', '건물 5채 가운데 3채가 홀로', () => { merged(5, 9); foe().upgrades = [2, 1]; stand(me(), [[at(0, 0), lone], [at(0, 1), lone], [at(2, 3), lone], [at(4, 1), lone], [at(4, 4), lone], [at(4, 5), LAYOUT.MINE]]); });
    await lose('절반보다 많이 붙여 놓았으면 다음 까닭을 찾는다', '상대는 업그레이드를 3번', () => { merged(5, 9); foe().upgrades = [2, 1]; stand(me(), [[at(0, 0), lone], [at(0, 1), lone], [at(1, 1), lone], [at(4, 1), lone], [at(4, 4), lone]]); });
    await lose('비행 유닛', '성벽은 남아 있었지만', () => { me().walls.fill(WALL_HP); me().walls[2] = 1; });
    await lose('저절로 무너진 탑은 비행 유닛의 탓이 아니다', '', () => { me().walls.fill(WALL_HP); d.match().tick = LAYOUT.CRUMBLE_FROM + 5; d.match().spawnAt = d.match().tick + 300; });
    await lose('쓰지 않은 폭탄', '폭탄을 쓰지 않았습니다', () => {});
    await lose('딱 맞는 것이 없으면 아무 말도 하지 않는다', '', () => { me().bombed = true; });
  }

  // ---- 지금 하면 좋은 일 ----
  {
    const { MINE, MINER_COST, SPAWN_INCOME } = LAYOUT;
    const [[one, two, three], mids, highs] = kindsOf('machine');
    const [high] = highs;
    calm(); noChest();
    if (shown($('lessonClose'))) press($('lessonClose'));
    const army = (kinds) => { stand(me(), kinds.map((kind, i) => [at(i % 5, 1 + 2 * Math.floor(i / 5)), kind])); me().built = kinds.length; };
    const says = async (money, hand) => { // 골드가 money이고 hand 카드를 들었을 때의 글
      rightClick(); me().gold = money;
      if (hand !== undefined) press(card(hand));
      await frames();
      return tip();
    };
    const rich = '골드가 쌓여 있습니다. 더 비싼 건물을';
    army([one, two, three]);
    const spare = [await says(139), await says(140), await says(140, one), await says(140, mids[0]), await says(190, mids[0]), await says(190, high)];
    check('골드가 쌓이면 든 카드보다 비싼 건물을 권한다', spare.map((text) => text.startsWith(rich)).join() === 'false,true,true,false,true,false', spare.join(' / '));
    await says(140, one); checkLayout('쌓인 골드');
    const [far, near] = [await says(190 - SPAWN_INCOME - 1, high), await says(190 - SPAWN_INCOME, high)];
    check('다음에 버는 골드로도 모자란 카드는 기다리지 말라고 한다', far === `골드가 ${SPAWN_INCOME + 1} 모자랍니다. 그동안 싼 건물부터 지으세요.` && near === `골드가 ${SPAWN_INCOME} 모자랍니다. 카드를 고른 채로 기다려도 됩니다.`, `${far} / ${near}`);

    foe().upgrades = [2, 1]; await frames(); await quiet();
    const early = await says(50);
    army([...mids, ...mids]);
    const behind = await says(UPGRADE_COST[0]);
    const saving = await says(5, one); checkLayout('뒤진 업그레이드');
    me().upgrades = [1, 0]; const next = await says(UPGRADE_COST[0]);
    me().upgrades = [2, 1]; const even = await says(100);
    const both = 'Q로 공격력이나 W로 체력을 올리면 모든 유닛이 강해집니다.';
    check('상대보다 덜 올렸으면 값과 함께 알려 준다', behind === `상대는 업그레이드를 3번 했고 우리는 0번 했습니다. ${both} 200골드입니다.` && next === '상대는 업그레이드를 3번 했고 우리는 1번 했습니다. W로 체력을 올리면 모든 유닛이 강해집니다. 200골드입니다.', `${behind} / ${next}`);
    check('싼 카드를 들고 있어도 업그레이드할 골드를 모으라고 한다', saving === `상대는 업그레이드를 3번 했고 우리는 0번 했습니다. 200골드를 모아 ${both}`, saving);
    check('군대가 작거나 뒤지지 않았으면 권하지 않는다', [early, even].every((text) => !text.includes('업그레이드')), `${early} / ${even}`);
    army([...mids, ...mids, ...highs]);
    me().upgrades = [1, 1]; foe().upgrades = [0, 0]; const grown = await says(UPGRADE_COST[1]);
    me().upgrades = [3, 3]; const done = await says(120);
    check('군대가 커지면 다음 단계도 권한다', grown === `군대가 커져서 업그레이드할 때가 되었습니다. ${both} 400골드입니다.` && !done.includes('업그레이드'), `${grown} / ${done}`);

    stand(me(), [[at(2, 1), one], [at(1, 1), two], [at(3, 1), three], [at(4, 9), MINE]]);
    const hire = [await says(MINER_COST - 1), await says(MINER_COST)];
    tapCell(at(4, 9), 0.5); await frames(); hire.push(tip());
    check('살 수 있을 때만 바로 고용하라고 한다', hire[0].startsWith(`골드가 ${MINER_COST} 모이면 광산을`) && hire[1].startsWith('광산을 누르고') && hire[2].startsWith('광부를 고용하세요'), hire.join(' / '));
    stand(me(), [[at(2, 1), one], [at(1, 1), one], [at(3, 1), one], [at(4, 9), MINE]]); await frames();
    const mining = tip(); const full = await says(20);
    check('광산을 골라 두었으면 E로 합치라고 하지 않는다', d.ui.selected === -1 && mining === '같은 건물 3채가 모였습니다. 건물을 눌러 합치세요.' && full === '같은 건물 3채가 모였습니다. E를 누르거나 건물을 눌러 합치세요.', `${mining} / ${full}`);
    const lift = async (cell) => { // 건물을 들었을 때의 글
      const [x, y] = spot(cell, 0.5);
      rightClick(); move(x, y); down(x, y); move(x + 30, y); await frames();
      const text = tip(); rightClick(); up(x, y); await frames();
      return text;
    };
    const lifts = [await lift(at(2, 1)), await lift(at(4, 9))];
    check('들고 있는 건물을 놓으면 어떻게 되는지 알려 준다', lifts[0].endsWith('같은 건물 위에 놓으면 합칩니다.') && lifts[1].endsWith('건물이 있는 칸이면 자리를 맞바꿉니다.'), lifts.join(' / '));
    d.match().tick += 180 * LAYOUT.TICK_RATE; d.match().spawnAt += 180 * LAYOUT.TICK_RATE;
    stand(me(), [[at(2, 1), one], [at(1, 1), two], [at(3, 1), three], [at(4, 9), MINE]]); const late = await says(60);
    stand(me(), [[at(2, 1), one], [at(1, 1), two], [at(3, 1), three]]); const never = await says(60);
    d.match().tick -= 180 * LAYOUT.TICK_RATE; d.match().spawnAt -= 180 * LAYOUT.TICK_RATE; await frames(); const soon = tip();
    check('본전을 찾기 어려운 때에는 광산과 광부를 권하지 않는다', ![late, never].some((text) => text.includes('광')) && soon.startsWith('광산을 지으면'), `${late} / ${never} / ${soon}`);
  }

  // ---- 급한 소식 ----
  {
    stand(me(), []); await frames(); await quiet();
    foe().upgrades = [1, 0]; await frames();
    const first = tip();
    foe().upgrades = [1, 1]; await frames(); me().walls[0] = 0; await frames();
    const kept = tip();
    await until(() => tip() !== first, 8000);
    check('우리 성벽이 무너진 것을 기다리던 소식보다 먼저 알린다', first.includes('공격력을 1단계') && kept === first && tip() === '맨 위 길의 우리 성벽이 무너졌습니다.', `${first} → ${tip()}`);
    await until(() => tip().startsWith('이제 폭탄을'), 12000);
    muster(guard, 1, 48, -34, -8);
    me().hp = TOWER_HP * 0.49; await frames(3);
    check('탑이 위험하면 폭탄을 함께 권한다', tip() === '우리 탑이 절반밖에 남지 않았습니다. B를 누르면 우리 쪽에 들어온 적이 모두 쓰러집니다.' && $('tip').dataset.tone === 'bad', tip());
    checkLayout('탑의 위험');
    clear();
  }

  // ---- 폭탄을 권할 때 ----
  {
    const [one] = kindsOf('machine')[0];
    await quiet(); muster(guard, 1, 48, -8, -8); await frames(2);
    const open = tip();
    clear(); muster(guard, 1, 48, -34, -8); await frames(2);
    const flooded = tip();
    rightClick(); me().gold = 0; press(card(one)); tapCell(at(0, 0)); await frames(2);
    check('적이 성벽을 넘었을 때만 폭탄을 권한다', !open.includes('성벽을 넘어') && flooded.startsWith('적이 성벽을 넘어 몰려옵니다.'), `${open} / ${flooded}`);
    check('카드를 짓지 못한 까닭이 폭탄을 권하는 글보다 먼저다', tip().startsWith(`골드가 ${LAYOUT.BUILD_COST[0]} 모자랍니다.`) && $('tip').dataset.tone === 'bad', tip());
    rightClick(); clear(); await frames();
  }

  // ---- 그사이에 사실이 아니게 된 소식 ----
  {
    const said = []; // 그동안 뜬 글
    const watch = new MutationObserver(() => said.push(tip()));
    watch.observe($('tip'), { childList: true, characterData: true, subtree: true });
    await quiet();
    foe().upgrades = [2, 1]; await frames(); foe().walls[2] = 0; await frames();
    muster(guard, 1, 1, 50); d.match().command(1, 'bomb'); await frames(); await quiet();
    check('상대가 이미 쓴 폭탄을 쓸 수 있다고 하지 않는다', foe().bombed && said.some((text) => text.includes('상대 성벽이 무너졌습니다')) && !said.some((text) => text.includes('이제 상대도 폭탄')), said.join(' / '));
    watch.disconnect();

    foe().upgrades = [3, 1]; await frames();
    const before = tip();
    rightClick(); key('Escape'); await wait(9000);
    press($('resume')); await frames();
    check('멈춰 둔 동안에는 소식이 지나가지 않는다', before.includes('공격력을 3단계') && tip() === before, `${before} / ${tip()}`);
    await quiet();

    const [, legend] = kindsOf(foe().race)[3];
    stand(foe(), [[at(1, 3), legend]]); await frames();
    const first = tip();
    d.match().command(1, 'move', at(1, 3), at(4, 3)); await frames();
    check('전설 건물이 옮겨지면 알리는 길도 바뀐다', first.includes('위쪽 길로') && tip().includes('맨 아래 길로'), `${first} / ${tip()}`);
    await quiet();

    muster(guard, 1, 48, -34, -8); me().hp = TOWER_HP * 0.2; await frames();
    const alarm = tip();
    me().hp = 0; await until(() => d.match().winner >= 0, 2000); await frames(3);
    const after = tip();
    await until(() => d.mode() === 'over', 8000); await frames();
    check('판이 끝나면 소식과 안내를 거둔다', alarm.startsWith('우리 탑이 곧 무너집니다.') && !after && !tip(), `${alarm} / ${after} / ${tip()}`);
  }
}
