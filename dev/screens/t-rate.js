// 모니터가 빠르면 건너뛰며 그리는지. window.GAP은 흉내 낸 화면 간격(ms), window.WANT는 바라는 비율, window.STILL은 멈춰 두었을 때의 비율
async function scenario() {
  await startAgainst('undead', 'machine');
  const draw = d.scene.draw.bind(d.scene);
  let drawn = 0;
  d.scene.draw = (...a) => { drawn++; return draw(...a); };
  await frames(130); // 간격을 재는 동안
  const from = drawn;
  const tick = d.match().tick;
  const start = performance.now();
  await frames(240);
  const rate = (drawn - from) / 240;
  const seconds = (performance.now() - start) / 1000;
  check(`화면 간격 ${window.GAP}ms에서 ${window.WANT}번에 한 번 그린다`, Math.abs(rate - 1 / window.WANT) < 0.03, rate.toFixed(3));
  check('건너뛰어도 게임의 시간은 그대로 흐른다', Math.abs((d.match().tick - tick) / seconds - 20) < 1, ((d.match().tick - tick) / seconds).toFixed(1));
  key('Escape');
  await frames(10);
  const still = drawn;
  const at = d.match().tick;
  await frames(240);
  check(`멈춰 두면 ${window.STILL}번에 한 번 그린다`, d.mode() === 'pause' && Math.abs((drawn - still) / 240 - 1 / window.STILL) < 0.03, ((drawn - still) / 240).toFixed(3));
  press($('resume'));
  await frames(1);
  const again = drawn;
  await frames(40);
  check('계속하면 바로 다시 자주 그린다', d.match().tick >= at && Math.abs((drawn - again) / 40 - 1 / window.WANT) < 0.06, ((drawn - again) / 40).toFixed(3));
}
