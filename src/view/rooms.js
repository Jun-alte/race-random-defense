import { PLAYABLE_RACES, canPickRace } from '../rules/picks.js';
import { arenaRequest, ArenaGame } from '../net/arena.js';
import { RACES, TEAM_TURN_TICKS, TICK_RATE, TOWER_HP, UNIT_LIFETIME } from '../rules/data.js';
import { BOT_LEVELS } from '../rules/bot.js';

const roomKey = () => crypto.randomUUID().replaceAll('-','');
const battleLabel = cap => Array(cap).fill('1').join(':');
const roomNumber = id => id.slice(0,5).toUpperCase();

export function roomMenu(start, hud) {
  const at = Object.fromEntries([...document.querySelectorAll('[id]')].map(el=>[el.id,el]));
  const hall = at.hall;
  const available = document.documentElement.hasAttribute('data-rooms') && window.isSecureContext;
  at.roomOpen.hidden = at.coopOpen.hidden = !available;
  if (!available) return {open:()=>{}, hall};

  let invitation = /^#room=([a-f0-9]{32})$/.exec(location.hash)?.[1];
  let race = 'undead', key, timer, revision = 0, lastList = null, lastSeats = null;
  let cooperative = false, size = 2;
  const rule = at.hallRule.textContent;
  const coopRule = `두 사람이 모이면 자동으로 시작합니다. 양 팀에서 한 명씩 ${TEAM_TURN_TICKS / TICK_RATE}초마다 교대합니다. 살아남은 유닛은 소환 후 최대 ${UNIT_LIFETIME / TICK_RATE}초간 함께 싸웁니다.`;
  const enemies = [at.coopEnemy1,at.coopEnemy2,at.coopEnemy3];
  const nameFor = r => RACES[r]?.name ?? '무작위';
  const teamLabel = coop => coop.size+'대'+coop.size+' · '+BOT_LEVELS[coop.level].name;
  const aiLabel = coop => (coop.size===3 ? '아군 AI '+nameFor(coop.ally)+'  /  ' : '') +
    '적군 AI '+coop.enemies.map(nameFor).join(' · ');
  const button = (text, action) => {
    const node = document.createElement('button');
    node.type = 'button';
    node.textContent = text;
    node.onclick = action;
    return node;
  };
  const photos = new Map();
  const portrait = name => {
    if (!photos.has(name)) photos.set(name,hud.ambushPortrait(name));
    return photos.get(name).cloneNode();
  };
  for (const [name, data] of Object.entries(RACES)) {
    const item = button(data.name, () => select(name));
    item.dataset.race = name;
    if (!canPickRace(name)) {
      item.disabled = true;
      item.textContent = data.name + ' 잠금';
      item.title = '비행과 착지 방식을 조정하고 있습니다.';
    }
    item.prepend(portrait(name));
    at.hallRaces.append(item);
  }
  for (const select of [at.coopAlly,...enemies]) {
    select.add(new Option('무작위',''));
    for (const r of PLAYABLE_RACES) select.add(new Option(RACES[r].name,r));
  }
  BOT_LEVELS.forEach((level,index)=>at.coopLevel.add(new Option(level.name,String(index))));
  at.coopLevel.value = '1';

  function select(name) {
    if (!canPickRace(name)) return;
    race = name;
    for (const b of at.hallRaces.children) b.setAttribute('aria-pressed',String(name===b.dataset.race));
  }
  function setSize(n) {
    size = n;
    at.coopDuo.setAttribute('aria-pressed',String(n===2));
    at.coopTrio.setAttribute('aria-pressed',String(n===3));
    at.coopAlly.parentNode.hidden = at.coopEnemy3.parentNode.hidden = n===2;
    const order = n === 2 ? '방장 → 친구' : '방장 → 친구 → 아군 AI';
    at.coopLineup.textContent = `${order} 순서로 출전합니다. 내 차례는 ${n * TEAM_TURN_TICKS / TICK_RATE}초마다 돌아옵니다.`;
  }
  function settings() {
    return {
      size, level:Number(at.coopLevel.value),
      ally:size===3 ? at.coopAlly.value : '',
      enemies:enemies.slice(0,size).map(select=>select.value),
    };
  }
  function privacy() {
    const scope = at.privateRoom.checked ? '초대' : '공개';
    at.roomCreate.textContent = scope + (cooperative ? ' 협동방 만들기' : ' 방 만들기');
  }
  function mode(coop) {
    cooperative = !!coop;
    at.soloRoom.setAttribute('aria-pressed',String(!cooperative));
    at.coopRoom.setAttribute('aria-pressed',String(cooperative));
    at.hallRule.textContent = cooperative ? coopRule : rule;
    at.publicTitle.textContent = cooperative ? '공개 협동전' : '공개 개인전';
    at.capacity.hidden = at.individualTitle.hidden = cooperative;
    at.coopSetup.hidden = !cooperative;
  }

  // 초대와 대기실에서는 방장이 정한 조합만 보여 준다. 두 사람의 종족은 각자 고른다.
  function summary(room, joining) {
    const {coop, cap} = room;
    at.roomSummary.hidden = !joining && !coop;
    if (at.roomSummary.hidden) return;
    at.roomFormat.textContent = coop ? '협동전 · '+teamLabel(coop) : '개인전 · '+battleLabel(cap);
    const seats = joining ? room.races.map(nameFor).join(' · ') : '나와 친구';
    at.roomRoster.textContent = (coop ? '아군  ' : '참가 중  ') + seats +
      (coop?.size===3 ? ' · 아군 AI '+nameFor(coop.ally) : '');
    at.roomEnemies.hidden = !coop;
    at.roomEnemies.textContent = coop ? '적군 AI  '+coop.enemies.map(nameFor).join(' · ') : '';
  }

  function clearInvite() {
    if (invitation) history.replaceState(null,'',location.pathname + location.search);
    invitation = null;
  }
  function release() {
    revision++;
    clearTimeout(timer);
    if (key) arenaRequest('leave',key).catch(()=>{});
    key = null;
    clearInvite();
  }
  function close() {
    release();
    hall.close();
  }
  function browse(coop = cooperative) {
    const rev = ++revision;
    clearTimeout(timer);
    mode(coop);
    at.hallTitle.textContent = invitation ? '초대받은 방' : cooperative ? '친구 협동전' : '대전 로비';
    at.roomSummary.hidden = at.hallWait.hidden = true;
    at.hallBrowse.hidden = false;
    at.roomModes.hidden = at.roomList.hidden = at.hallSetup.hidden = at.publicHeading.hidden = !!invitation;
    at.joinLink.hidden = !invitation;
    at.hallRule.hidden = !!invitation;
    delete at.hallStatus.dataset.offline;
    at.hallStatus.textContent = '';
    if (invitation) {
      inviteInfo(rev);
      return;
    }
    at.privateRoom.checked = cooperative;
    privacy();
    lastList = null;
    at.roomList.replaceChildren();
    at.roomCount.textContent = '';
    list(rev);
  }
  async function inviteInfo(rev) {
    at.infoRetry.hidden = true;
    at.joinNow.disabled = true;
    at.hallStatus.textContent = '초대받은 방을 확인하고 있습니다.';
    try {
      const room = await arenaRequest('info',{id:invitation});
      if (rev!==revision) return;
      mode(room.coop);
      at.hallTitle.textContent = (cooperative ? '친구 협동전 초대' : '개인전 초대')+' · #'+roomNumber(invitation);
      at.hallRule.hidden = false;
      summary(room,true);
      at.joinNow.textContent = cooperative ? '친구와 한 팀으로 참가' : '개인전 참가';
      at.joinNow.disabled = false;
      at.hallStatus.textContent = '내 종족을 고르고 참가하세요.';
    } catch (error) {
      if (rev!==revision) return;
      at.infoRetry.hidden = false;
      at.hallStatus.textContent = error.invalid ? error.message : '방 정보를 확인하지 못했습니다. 다시 시도해 주세요.';
    }
  }
  async function list(rev) {
    try {
      const data = await arenaRequest('list');
      if (revision!==rev) return;
      const rooms = data.rooms.filter(row=>!!row.coop===cooperative);
      const label = JSON.stringify(rooms);
      at.roomCount.textContent = rooms.length+'개 · '+rooms.reduce((n,r)=>n+r.races.length,0)+'명 대기';
      if (lastList !== label) {
        lastList = label;
        at.roomList.replaceChildren();
        for (const row of rooms) {
          const line = document.createElement('article');
          line.className = row.coop ? 'roomEntry cooperative' : 'roomEntry';
          const type = document.createElement('b'), names = document.createElement('span');
          const details = document.createElement('small');
          type.textContent = row.coop ? teamLabel(row.coop) : battleLabel(row.cap);
          names.textContent = row.races.map(nameFor).join(' · ');
          details.textContent = '#'+roomNumber(row.id)+' · '+row.races.length+' / '+row.cap+'명'+
            (row.coop ? '  /  '+aiLabel(row.coop) : '');
          const join = button('참가',()=>enter(row.id));
          join.className = 'main';
          line.append(type,names,details,join);
          at.roomList.append(line);
        }
      }
      if (at.hallStatus.dataset.offline) {
        at.hallStatus.textContent = '';
        delete at.hallStatus.dataset.offline;
      }
    } catch {
      if (rev!==revision) return;
      at.hallStatus.dataset.offline = 'true';
      at.hallStatus.textContent = '방 목록을 불러오지 못했습니다. 자동으로 다시 연결합니다.';
    }
    timer = setTimeout(()=>list(rev),3000);
  }
  function enter(id) {
    if (key) return;
    clearTimeout(timer);
    key = {id:id || roomKey(),ticket:roomKey()};
    const rev = ++revision;
    const request = {...key,race};
    if (!id) {
      request.cap = cooperative ? 2 : Number(at.capacity.value);
      request.privateRoom = at.privateRoom.checked;
      if (cooperative) request.coop = settings();
    }
    lastSeats = null;
    at.hallBrowse.hidden = true;
    at.hallWait.hidden = false;
    at.hallTitle.textContent = '접속 중…';
    at.roomPlayers.replaceChildren();
    at.hallStatus.textContent = '';
    at.roomLink.value = location.origin+location.pathname+'#room='+key.id;
    at.roomCopy.textContent = '복사';
    hall.scrollTop = 0;
    async function wait(op, failures=0) {
      try {
        const data = await arenaRequest(op,op==='wait' ? key : request);
        if (revision!==rev) {
          if (op!=='wait') arenaRequest('leave',{id:request.id,ticket:request.ticket}).catch(()=>{});
          return;
        }
        if (data.start !== null) {
          const session=key;
          key=null;
          clearTimeout(timer);
          clearInvite();
          hall.close();
          start(new ArenaGame(session,data),request.race);
          return;
        }
        const scope = data.listed ? '공개' : '초대 전용';
        const kind = data.coop ? '협동전' : '개인전 '+battleLabel(data.cap);
        at.hallTitle.textContent = scope+' '+kind+' · #'+roomNumber(key.id);
        at.hallStatus.textContent = data.coop
          ? (data.listed ? '다른 한 명이 참가하면 함께 시작합니다.' : '친구에게 링크를 보내세요. 친구가 참가하면 바로 시작합니다.')
          : data.players.length+' / '+data.cap+'명 참가 · '+(data.cap-data.players.length)+'명이 더 오면 시작합니다.';
        const fingerprint = JSON.stringify([data.players,data.coop,data.player]);
        if (fingerprint!==lastSeats) {
          lastSeats=fingerprint;
          mode(data.coop);
          summary(data,false);
          at.roomPlayers.replaceChildren();
          for (let i=0; i<data.cap; i++) {
            const seat=document.createElement('div'), member=data.players[i];
            if (member) {
              seat.classList.toggle('mySeat',i===data.player);
              seat.append(portrait(member.race),(i===data.player?'나 · ':'')+nameFor(member.race));
            }
            at.roomPlayers.append(seat);
          }
        }
        timer = setTimeout(()=>wait('wait'),1150);
      } catch (error) {
        if (rev!==revision) return;
        if (!error.invalid && failures<3) {
          at.hallStatus.textContent = '방에 다시 연결하고 있습니다.';
          timer=setTimeout(()=>wait(op,failures+1),1200);
        } else {
          release();
          browse();
          at.hallStatus.textContent = error.invalid ? error.message : '접속하지 못했습니다. 네트워크를 확인해 주세요.';
        }
      }
    }
    wait(id ? 'join' : 'create');
  }

  function open(coop = cooperative) {
    if (hall.open) return;
    select(race);
    browse(coop);
    hall.showModal();
    hall.scrollTop = 0;
  }
  setSize(2);
  at.roomOpen.onclick = ()=>open(false);
  at.coopOpen.onclick = ()=>open(true);
  at.soloRoom.onclick = ()=>{ if (cooperative) browse(false); };
  at.coopRoom.onclick = ()=>{ if (!cooperative) browse(true); };
  at.coopDuo.onclick = ()=>setSize(2);
  at.coopTrio.onclick = ()=>setSize(3);
  at.roomRefresh.onclick = ()=>{
    clearTimeout(timer);
    list(++revision);
  };
  at.allRooms.onclick = ()=>{ clearInvite(); browse(); };
  at.privateRoom.onchange = privacy;
  at.roomCreate.onclick = ()=>enter();
  at.joinNow.onclick = ()=>{ if (invitation && !at.joinNow.disabled) enter(invitation); };
  at.infoRetry.onclick = ()=>browse();
  at.hallClose.onclick = close;
  at.roomLeave.onclick = ()=>{ release(); browse(); };
  at.roomLink.onfocus = ()=>at.roomLink.select();
  at.roomCopy.onclick = async()=>{
    try {
      await navigator.clipboard.writeText(at.roomLink.value);
      at.roomCopy.textContent = '복사 완료';
    } catch {
      at.roomLink.select();
      at.roomCopy.textContent = '선택한 주소 복사';
    }
  };
  hall.oncancel = event=>{ event.preventDefault(); close(); };
  window.addEventListener('pagehide',release);
  if (invitation) open();
  return {open, hall};
}

export function frontButtons(game, choose) {
  const bar=document.getElementById('frontBar');
  bar.replaceChildren();
  bar.hidden = !!game.coop || !game.fronts;
  if (bar.hidden) return;
  const me = document.createElement('b');
  bar.append(me);
  const triangle = game.players.length === 3;
  function team(target, player) {
    if (!triangle) return;
    target.dataset.team=player+1;
    target.style.setProperty('--team',['#51b3ff','#ff685e','#bf7bff'][player]);
    target.title = ['북쪽','남서쪽','남동쪽'][player] + ' 탑';
  }
  team(me,game.player);
  const chips=game.players.map(({race},p)=>{
    if (p===game.player) return null;
    const button=document.createElement('button');
    button.onclick=()=>choose(p);
    if (triangle) team(button,p);
    else button.title='상대 전선 보기';
    button.type='button';
    bar.append(button);
    return button;
  });
  function refresh() {
    const health = p => Math.max(0,Math.ceil(100*game.fronts.hp[p]/TOWER_HP));
    const title=game.localTriangle ? '나 · '+RACES[game.players[0].race].name+' '+health(0)+'%' : game.starting ? '전투 준비 중' : '내 진영 P'+(game.player+1)+(triangle?' '+health(game.player)+'%':'');
    if (me.textContent!==title) me.textContent=title;
    chips.forEach((b,p)=>{
      if (!b) return;
      const live=game.fronts.alive[p];
      const hp=health(p);
      const label=(game.localTriangle?'AI '+p:'P'+(p+1))+' '+RACES[game.players[p].race].name+' '+(live?hp+'%':'탈락');
      if (b.textContent!==label) b.textContent=label;
      if (b.disabled===live) b.disabled=!live;
      const active=String(p===game.enemy);
      if (b.getAttribute('aria-pressed')!==active) b.setAttribute('aria-pressed',active);
    });
  }
  refresh();
  return refresh;
}
