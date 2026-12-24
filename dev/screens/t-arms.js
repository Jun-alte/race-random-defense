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

  const played = [];
  const play = d.sound.play.bind(d.sound);
  d.sound.play = (name) => { played.push(name); play(name); };
  const heard = () => played.splice(0).join();

  await startAgainst('undead', 'kingdom');
  calm();
  press($('lessonClose')); await frames();
  const [bones] = kindsOf('undead')[0];
  const [guard] = kindsOf('kingdom')[0];
  heard();

  // ---- 업그레이드 ----
  const [first, second] = arms();
  check('업그레이드 단추 둘', arms().length === UPGRADES.length && flat(first).startsWith('공격력') && flat(second).startsWith('체력'), arms().map(flat).join(' / '));
  checkLayout('판 시작');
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
  me().gold = 2000; await frames();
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
  foe().gold = 100; d.match().command(1, 'upgrade', 0);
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
  check('잠긴 폭탄은 쓸 수 없고 까닭을 알려 준다', !me().bombed && heard() === 'deny' && tip() === '폭탄은 우리 성벽이 뚫린 뒤에 쓸 수 있습니다.', tip());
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
  press(bomb); await frames(3);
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
    const count = () => [d.story().deeds[0][name] ?? 0, Object.values(d.story().deeds[0]).reduce((a, b) => a + b, 0)];
    const [own, all] = count();
    muster(bones, 0, 12, 0); muster(guard, 1, 2, 3.5);
    await until(() => !battle().counts[1], 12000);
    const [own2, all2] = count();
    check('쓰러뜨린 유닛의 이름으로 센다', own2 > own && all2 === all + 2, `${name} ${own} → ${own2}, 모두 ${all} → ${all2}`);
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
    check('어느 길인지와 유닛을 보내는 방법을 알려 준다', await news(`${LANES[row]} 한가운데에 골드 상자`) && tip().includes('센 건물을 그 줄로 옮겨'), tip());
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
    check('두 번째 상자부터는 짧게 알린다', await news(`${LANES[row]} 한가운데에 골드 상자`) && tip().endsWith('초 뒤에 열립니다.'), tip());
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
      me().gold = 100; me().walls.fill(0);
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
    await lose('비행 유닛', '성벽은 남아 있었지만', () => { me().walls.fill(WALL_HP); });
    await lose('저절로 무너진 탑은 비행 유닛의 탓이 아니다', '폭탄을 쓰지 않았습니다', () => { me().walls.fill(WALL_HP); d.match().tick = LAYOUT.CRUMBLE_FROM + 5; });
    await lose('쓰지 않은 폭탄', '폭탄을 쓰지 않았습니다', () => {});
    await lose('딱 맞는 것이 없으면 아무 말도 하지 않는다', '', () => { me().bombed = true; });
  }

  // ---- 쌓아 둔 골드 ----
  {
    const idle = () => tip().startsWith('적의 유닛이 더 많습니다');
    const [one, two, three] = kindsOf('machine')[0];
    calm();
    stand(me(), [[at(2, 0), one], [at(2, 1), two], [at(1, 0), three]]);
    me().built = 3; me().gold = 400; muster(guard, 1, 5, 20); await frames();
    check('골드를 쌓아 둔 채 유닛이 적으면 쓰라고 한다', idle(), tip());
    checkLayout('쌓아 둔 골드');
    press(card(one)); await frames();
    check('카드를 들면 그 말을 거둔다', !idle(), tip());
    rightClick(); me().gold = 100; await frames();
    check('골드가 적으면 말하지 않는다', !idle(), tip());
    me().gold = 400; clear(); await frames();
    check('밀리지 않으면 말하지 않는다', !idle(), tip());
  }
}
