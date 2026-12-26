// 서버는 좌석과 명령 순서, 공통 시계만 관리한다. 실제 전투는 모든 클라이언트가 똑같이 계산한다.
// D1의 같은 트랜잭션에서 시간과 명령을 함께 읽는다. 서버의 여러 지역 시계가 달라도 순서가 유지된다.
const NOW = "CAST((julianday('now') - 2440587.5)*86400000 AS INTEGER)";
const OPEN = 30000;
const TIMEOUT = 55000;
const MINUTE = 60000;
const RACES = ['undead', 'machine', 'kingdom', 'plant', 'monster', 'alien', 'deep', 'dragon'];
const actions = ['build', 'sell', 'move', 'hire', 'tier', 'deepen', 'upgrade', 'bomb', 'shift'];
const valid = s => typeof s === 'string' && /^[a-f0-9]{32}$/.test(s);
const small = x => Number.isInteger(x) && x >= 0 && x < 128;

// 사람은 두 명이 입장한다. AI는 양쪽에서 같은 시드와 방 설정을 사용해 계산한다.
function coopSettings(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const {size,level,ally='',enemies} = value;
  const choice = race => race==='' || RACES.includes(race);
  if (![2,3].includes(size) || ![0,1,2].includes(level) ||
      !choice(ally) || (size===2 && ally!=='') || !Array.isArray(enemies) ||
      enemies.length!==size || !enemies.every(choice)) return null;
  return {size,level,ally,enemies};
}

function describeRoom(row) {
  const {coop, ...room} = row;
  if (coop) room.coop=JSON.parse(coop);
  if (room.races) room.races=room.races.split(',');
  return room;
}

export async function arena(db, body) {
  if (!body || typeof body !== 'object') return {error:'잘못된 요청입니다.'};
  const { op, edition, id, race, cap, ticket, after = 0, inputs = [] } = body;
  const q = (sql, ...args) => args.length ? db.prepare(sql).bind(...args) : db.prepare(sql);
  const missing = {error:'이미 시작했거나 종료된 방입니다. 목록에서 다른 방을 선택하세요.'};
  const invalid = {error:'요청을 확인하고 다시 시도해 주세요.'};
  if (!Number.isSafeInteger(edition)) return invalid;
  if (op === 'info') {
    // 초대장 확인은 좌석을 예약하거나 대기 시간을 늘리지 않는다.
    if (!valid(id)) return invalid;
    const {results}=await q(`SELECT a.cap, a.coop, group_concat(s.race) AS races
      FROM arenas a JOIN seats s ON s.arena=a.id
      WHERE a.id=? AND a.edition=? AND a.start IS NULL AND s.seen>${NOW}-${OPEN}
      GROUP BY a.id HAVING count(*)<a.cap`,id,edition).all();
    return results.length ? describeRoom(results[0]) : missing;
  }
  if (op === 'list') {
    const {results} = await q(`SELECT a.id, a.cap, a.coop, group_concat(s.race) AS races
      FROM arenas a JOIN seats s ON a.id = s.arena
      WHERE a.listed=1 AND a.start IS NULL AND a.edition=? AND s.seen>${NOW}-${OPEN}
      GROUP BY a.id HAVING count(*) < a.cap ORDER BY a.created LIMIT 50`, edition).all();
    return {rooms:results.map(describeRoom)};
  }
  if (!valid(id) || !valid(ticket)) return invalid;
  const members = q(`SELECT n,race,ticket=? AS mine FROM seats WHERE arena=? ORDER BY n`, ticket,id);
  const current = q(`SELECT cap,seed,start,listed,coop,${NOW} AS now FROM arenas WHERE id=? AND edition=?`,id,edition);
  const clear = q(`DELETE FROM seats WHERE arena=? AND seen<=${NOW}-${OPEN} AND
      EXISTS(SELECT 1 FROM arenas WHERE id=? AND start IS NULL)`,id,id);
  const beat = q(`UPDATE seats SET seen=${NOW} WHERE arena=? AND ticket=? AND seen>${NOW}-${TIMEOUT}`,id,ticket);
  // 시작 시 좌석 번호는 고정된다. 나간 사람의 마지막 행동도 전원에게 같은 틱에 도착한다.
  const tick = `max(1,CAST((${NOW}-start)/50 AS INTEGER)+1)`;
  const resign = (manual=false) => q(`INSERT OR IGNORE INTO moves(arena,seat,seq,tick,action,a,b)
    SELECT a.id,s.n,0,${tick},'exit',0,0 FROM seats s JOIN arenas a ON s.arena=a.id
    WHERE a.id=? AND a.start IS NOT NULL AND ${manual ? 's.ticket=?' : 's.seen<='+NOW+'-'+TIMEOUT}`,
    id,...(manual?[ticket]:[]));

  if (op === 'leave') {
    await db.batch([resign(true),q(`DELETE FROM seats WHERE ticket=? AND arena=?
      AND EXISTS(SELECT 1 FROM arenas WHERE id=? AND start IS NULL)`,ticket,id,id)]);
    return {left:true};
  }
  if (op==='create'||op==='join'||op==='wait') {
    const batch = [];
    if (op==='create') {
      if (![2,3,4].includes(cap)) return invalid;
      const coop=coopSettings(body.coop);
      if (body.coop !== undefined && (!coop || cap!==2)) return invalid;
      const listed=(body.privateRoom ?? !!coop) ? 0 : 1;
      batch.push(q(`DELETE FROM arenas WHERE id IN (SELECT id FROM arenas WHERE
        (start IS NOT NULL AND start<${NOW}-${35*MINUTE}) OR
        (start IS NULL AND NOT EXISTS (SELECT 1 FROM seats WHERE arena=arenas.id AND seen>${NOW}-${OPEN}))
        LIMIT 20)`));
      batch.push(q(`INSERT OR IGNORE INTO arenas(id,cap,listed,edition,seed,coop,created)
         VALUES(?,?,?,?,?,?,${NOW})`, id,cap,listed,edition,crypto.getRandomValues(new Uint32Array(1))[0],coop?JSON.stringify(coop):null));
    }
    batch.push(clear, beat);
    if (op !== 'wait') {
      if (!RACES.includes(race)) return invalid;
      batch.push(q(`INSERT OR IGNORE INTO seats(arena,ticket,race,seen)
        SELECT id,?,?,${NOW} FROM arenas WHERE id=? AND edition=? AND start IS NULL
        AND (coop IS NULL OR ?=1 OR EXISTS (SELECT 1 FROM seats WHERE arena=?))
        AND (SELECT count(*) FROM seats WHERE arena=?)<cap`,ticket,race,id,edition,op==='create'?1:0,id,id));
      batch.push(q(`UPDATE arenas SET start=${NOW}+1800 WHERE id=? AND start IS NULL
        AND (SELECT count(*) FROM seats WHERE arena=?)=cap`,id,id));
    }
    const r=await db.batch([...batch,current,members]);
    const room=r.at(-2).results[0], players=r.at(-1).results;
    const player=players.findIndex(s=>s.mine);
    if (!room || player<0) return missing;
    return {...describeRoom(room),player,players:players.map(({n,race})=>({n,race}))};
  }
  if (op!=='sync'||!Number.isSafeInteger(after)||after<0||!Array.isArray(inputs)||inputs.length>12||inputs.some(i=>!i||typeof i!=='object')) return invalid;
  const batch=[];
  if (body.beat) batch.push(beat,resign());
  for (const {seq,action,a,b} of inputs) {
    if (!Number.isInteger(seq)||seq<1||seq>8192||!actions.includes(action)||!small(a)||!small(b)) return invalid;
    if (action === 'shift' && (a > 1 || b !== 0)) return invalid;
    batch.push(q(`INSERT OR IGNORE INTO moves(arena,seat,seq,tick,action,a,b)
      SELECT r.id,s.n,?,${tick},?,?,? FROM arenas r JOIN seats s ON r.id=s.arena
      WHERE r.id=? AND s.ticket=? AND r.edition=? AND r.start IS NOT NULL AND s.seen>${NOW}-${TIMEOUT}
      AND NOT EXISTS (SELECT 1 FROM moves WHERE arena=r.id AND seat=s.n AND seq=0)`,
      seq,action,a,b,id,ticket,edition));
  }
  batch.push(q(`SELECT ${NOW}-start AS elapsed FROM arenas WHERE id=? AND edition=? AND start IS NOT NULL
     AND EXISTS (SELECT 1 FROM seats WHERE arena=? AND ticket=?)`,id,edition,id,ticket));
  batch.push(q(`SELECT id,seat,seq,tick,action,a,b FROM moves WHERE arena=? AND id>? ORDER BY id LIMIT 256`,id,after));
  const r=await db.batch(batch);
  const clock=r.at(-2).results[0];
  if (!clock) return missing;
  return {...clock,events:r.at(-1).results};
}

export function gameServer(html, storm = null) {
  return {async fetch(request,env) {
    const url = new URL(request.url);
    if (url.pathname==='/api/rooms') {
      const reply = (data, status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
      if (request.method!=='POST'||request.headers.get('Content-Type')!=='application/json'||
          (request.headers.has('Origin') && request.headers.get('Origin')!==url.origin)) return reply({error:'잘못된 접근입니다.'},403);
      try {
        const raw=await request.text();
        if (raw.length>4096) return reply({error:'요청이 너무 깁니다.'},413);
        return reply(await arena(env.DB, JSON.parse(raw)));
      } catch (error) {
        console.error('Room service:',error.message);
        return reply({error:'방 서버에 다시 연결하고 있습니다.'},503);
      }
    }
    if (storm && url.pathname==='/storm.html') return new Response(storm,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'}});
    if (url.pathname!=='/' && url.pathname!=='/index.html') return new Response('Not found',{status:404});
    return new Response(html.replace('<html lang="ko">','<html lang="ko" data-rooms>'),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache','Referrer-Policy':'no-referrer'}});
  }};
}
