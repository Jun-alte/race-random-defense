// 공개 페이지에서 친구 한 명과 겨루는 초대장. 방을 만들거나 초대를 수락할 때만 연결한다.
import { canPickRace } from '../rules/picks.js';
import { RULES_VERSION } from '../rules/version.js';
import { Duel } from './duel.js';

let peerLibrary;
function loadPeer() {
  if (peerLibrary) return peerLibrary;
  peerLibrary = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js';
    script.integrity = 'sha384-x0YgkOr/3UOZP2CRDxGW9e0Q+2Qjyr3uJrm4xU32Y7ZCNAo7Cc7bjhrZMi/dwczu';
    script.crossOrigin = 'anonymous';
    script.referrerPolicy = 'no-referrer';
    const fail = () => { peerLibrary = null; script.remove(); reject(new Error('peerjs')); };
    script.onerror = fail;
    script.onload = () => window.Peer ? resolve(window.Peer) : fail();
    document.head.append(script);
  });
  return peerLibrary;
}

// 기존 대전 로직은 가장 최근에 받은 신호를 읽고 상대의 확인을 받을 때까지 조작을 다시 보낸다.
class FriendRoom {
  constructor(peer, channel) {
    this.peer = peer;
    this.channel = channel;
    this.remote = { peer: channel.peer, presence: {} };
    channel.on('data', msg => {
      if (msg?.duel && typeof msg.duel === 'object') this.remote.presence = msg;
    });
  }

  peers() { return [this.remote]; }
  connected() { return this.channel.open; }
  onConnection(ready, lost) {
    this.channel.on('close', () => lost({ code: 'closed' }));
    this.channel.on('error', () => lost({ code: 'closed' }));
    ready();
  }

  async presence(data) {
    if (this.channel.open) this.channel.send(data);
  }

  async leave() {
    this.channel.close();
    this.peer.destroy();
  }
}

export class FriendLobby {
  constructor(onDuel, show) {
    this.onDuel = onDuel;
    this.show = show;
    this.host = /^#join=(rrd-[0-9a-f]{32})$/.exec(location.hash)?.[1] ?? '';
    this.active = null;
  }

  connected() { return !!this.active?.peer?.open; }
  look() {} // 채널이 신호를 직접 받는다.

  cancel() {
    const session = this.active;
    this.active = null;
    clearTimeout(session?.timer);
    session?.peer?.destroy();
  }

  async seek(race) {
    if (!canPickRace(race)) return;
    this.cancel();
    const session = {};
    this.active = session;
    const current = () => this.active === session;
    const host = this.host;
    const fail = message => {
      if (!current()) return;
      this.cancel();
      this.show(message, '', true);
    };
    const expired = '연결 시간이 초과되었습니다. 두 사람이 같은 최신 링크를 열었는지 확인하세요.';
    const network = '연결 서버에 닿지 못했습니다. 네트워크를 확인하고 다시 시도하세요.';
    this.show(host ? '친구의 방에 연결하고 있습니다.' : '초대 링크를 만들고 있습니다.');
    session.timer = setTimeout(() => fail(network), 18000);
    try {
      const Peer = await loadPeer();
      if (!current()) return;
      const id = 'rrd-' + crypto.randomUUID().replaceAll('-', '');
      const peer = new Peer(id, { secure: true, debug: 0 });
      session.peer = peer;
      const accept = channel => {
        if (!current() || session.channel || (host && channel.peer !== host)) {
          channel.close();
          return;
        }
        session.channel = channel;
        this.show('상대와 전투 준비를 맞추고 있습니다.');
        clearTimeout(session.timer);
        session.timer = setTimeout(() => fail(expired), 25000);
        const seed = crypto.getRandomValues(new Uint32Array(1))[0];
        channel.on('open', () => {
          if (current()) channel.send({ hello: RULES_VERSION, race, seed });
        });
        channel.on('error', () => fail(network));
        channel.on('close', () => fail('상대가 방에서 나갔습니다.'));
        channel.on('data', data => {
          if (!current() || !channel.open) return;
          if (data?.hello !== RULES_VERSION || !canPickRace(data.race) ||
              typeof data.race !== 'string' || !Number.isInteger(data.seed) || (data.seed >>> 0) !== data.seed) {
            fail('서로 다른 게임 버전입니다. 두 사람 모두 새로고침해 주세요.');
            return;
          }
          clearTimeout(session.timer);
          this.active = null;
          const room = new FriendRoom(peer, channel);
          // 대전 중에는 신호 중개 서버가 필요 없다. 이미 맺은 데이터 연결은 유지한다.
          peer.disconnect();
          this.onDuel(new Duel(room, {
            me: host ? 1 : 0, peer: channel.peer, seed: (seed ^ data.seed) >>> 0,
            races: host ? [data.race, race] : [race, data.race],
          }));
        });
      };
      peer.on('connection', channel => {
        if (host) channel.close();
        else accept(channel);
      });
      peer.on('error', error => fail(error.type === 'peer-unavailable'
        ? '이 초대는 종료되었습니다. 친구에게 새 링크를 요청하세요.' : network));
      peer.on('disconnected', () => fail(network));
      peer.on('open', () => {
        if (!current()) return;
        clearTimeout(session.timer);
        if (host) {
          accept(peer.connect(host, { reliable: true, serialization: 'json' }));
        } else {
          const url = new URL(location.href);
          url.hash = 'join=' + id;
          this.show('친구가 링크를 열고 종족을 고르면 대전이 시작됩니다.', url.href);
        }
      });
    } catch {
      fail(network);
    }
  }
}
