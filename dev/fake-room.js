// 가짜 room. 실제 claude.ai 없이 온라인 대전을 시험할 때 쓴다. claude.use('room')이 주는 것과 같은 모양이다.
//
// 쓰는 법: 모듈이 아니므로 게임보다 먼저 넣는다. (주소는 dev/out/이름.html에서 본 위치)
//   <script src="../fake-room.js"></script>
//
// 화면에서 쓸 때: 넣기만 하면 window.claude가 생기고, 이 페이지는 창 하나가 된다.
//   const room = await window.claude.use('room');
//   const other = window.fakeRoom.open();       // 같은 페이지를 연 다른 사람의 창. 부를 때마다 한 명씩 는다
//   const rival = new Lobby(other.room, {       // 그 창에도 로비를 만들어 상대를 기다리게 한다
//     onDuel(duel) {                            // 짝이 되면 컴퓨터가 대신 둔다
//       const seat = Object.create(duel.match, { command: { value: (side, ...order) => duel.command(...order) } });
//       const bot = new Bot(seat, duel.me);
//       setInterval(() => duel.advance(1, () => { if (!duel.busy) bot.step(); }), 50);
//     },
//   });
//   rival.seek('machine');
//   other.cut(3000);    // 3초 동안 끊긴다
//   other.close();      // 창을 닫는다
//   other.hide(true);   // 다른 탭을 보고 있다: onPeers가 오지 않는다 (peers()는 바뀐다)
//   other.lose('upstream_error', 이름);    // 이름 붙은 방이 끝난다. 이름을 빼면 모든 방이 끝난다
//   window.fakeRoom.delay = [40, 250];     // 값이 상대에게 닿는 시간 (ms)
//   window.fakeRoom.skip = 0.1;            // 중간 값을 잃어버리는 비율. 마지막 값은 조금 뒤에 다시 간다
//
// 시험에서 빠르게 돌릴 때: 시계까지 가짜로 만든다.
//   const net = new FakeHub({ manual: true, random: 0~1을 주는 함수, delay: [40, 250], skip: 0.1 });
//   const a = net.open(), b = net.open();
//   net.later(할 일, ms);     // 가짜 시계의 setTimeout. net.now()는 지금 시각
//   await net.run(60000);     // 1분이 흐른다. 이때만 시간이 간다

(() => {
  const EMPTY = Object.freeze([]);
  const FRAME_MS = 16;
  const SEND_MS = 33; // 1초에 30번쯤 모아서 보낸다

  const freezeAll = (value) => {
    if (value !== null && typeof value === 'object') Object.values(Object.freeze(value)).forEach(freezeAll);
    return value;
  };

  // JSON으로 그대로 옮길 수 있는 값인지
  const plain = (value, depth = 0) => {
    if (value === null || typeof value === 'string' || typeof value === 'boolean') return true;
    if (typeof value === 'number') return Number.isFinite(value);
    if (typeof value !== 'object' || depth >= 8) return false;
    return Object.values(value).every((v) => plain(v, depth + 1));
  };

  const failure = (code, message = code) => Object.assign(new Error(message), { code });

  class FakeHub {
    constructor({ manual = false, random = Math.random, delay = [40, 120], skip = 0, connect = [100, 500], drop = [0, 3000] } = {}) {
      this.manual = manual;
      this.random = random;
      this.delay = delay;
      this.skip = skip;
      this.connect = connect; // 처음 이어지거나 방에 들어가는 데 걸리는 시간
      this.drop = drop; // 끊긴 사람이 다른 사람의 목록에서 사라지기까지 걸리는 시간
      this.rooms = new Map(); // 방 이름 → Map(창 표시 → 그 창이 보는 방)
      this.time = 0;
      this.jobs = []; // 가짜 시계에서 할 일을 시각 순서로 모아 둔 것
      this.sent = 0; // 지금까지 보낸 presence의 수
      this.largest = 0; // 그 가운데 가장 큰 것 (바이트)
    }

    open() {
      return new FakeWindow(this);
    }

    now() {
      return this.manual ? this.time : performance.now();
    }

    between([from, to]) {
      return from + (to - from) * this.random();
    }

    later(job, ms) {
      if (!this.manual) {
        setTimeout(job, ms);
        return;
      }
      const at = this.time + Math.max(0, ms);
      let i = this.jobs.length;
      while (i > 0 && this.jobs[i - 1].at > at) i--;
      this.jobs.splice(i, 0, { at, job });
    }

    async run(ms) {
      const end = this.time + ms;
      while (this.jobs.length && this.jobs[0].at <= end) {
        const { at, job } = this.jobs.shift();
        this.time = at;
        job();
        for (let i = 0; i < 5; i++) await null; // join을 기다리던 코드가 이어서 돌게 한다
      }
      this.time = end;
    }

    members(name) {
      if (!this.rooms.has(name)) this.rooms.set(name, new Map());
      return this.rooms.get(name);
    }
  }

  // 페이지를 연 창 하나
  class FakeWindow {
    constructor(hub) {
      this.hub = hub;
      this.label = Array.from({ length: 16 }, () => 'abcdefghijklmnopqrstuvwxyz234567'[Math.floor(hub.random() * 32)]).join('');
      this.online = false; // 실제로 이어져 있는지
      this.linked = false; // connected()가 돌려주는 값. 끊긴 것을 조금 늦게 안다
      this.hidden = false;
      this.closed = false;
      this.cuts = 0;
      this.views = new Map([['', new FakeView(this, '')]]);
      this.room = Object.freeze({ ...this.views.get('').calls(), join: (name) => this.join(name) });
      hub.later(() => this.link(), hub.between(hub.connect));
    }

    link() {
      if (this.closed) return;
      this.online = true;
      for (const view of this.views.values()) if (view.joined) view.enter();
      this.setLinked(true);
    }

    setLinked(linked) {
      if (this.linked === linked) return;
      this.linked = linked;
      for (const view of this.views.values()) for (const { handler } of [...view.linkListeners]) handler(linked);
    }

    cut(ms) {
      const { hub } = this;
      const cut = ++this.cuts;
      const still = () => this.cuts === cut && !this.online && !this.closed;
      this.online = false;
      hub.later(() => still() && this.setLinked(false), 400);
      hub.later(() => still() && this.views.forEach((view) => view.exit()), hub.between(hub.drop));
      hub.later(() => still() && this.link(), ms + hub.between(hub.connect));
    }

    close() {
      this.closed = true;
      this.online = false;
      for (const view of this.views.values()) view.exit();
    }

    hide(hidden) {
      this.hidden = hidden;
      if (!hidden) for (const view of this.views.values()) view.changed();
    }

    lose(code, name) {
      for (const view of [...this.views.values()]) {
        if (name === undefined || view.name === name) view.end(code);
      }
    }

    join(name) {
      const { hub } = this;
      if (typeof name !== 'string' || !/^[a-z0-9][a-z0-9_.-]{0,47}$/.test(name)) return Promise.reject(failure('invalid_argument', '방 이름의 모양이 틀렸다'));
      const lobby = this.views.get('');
      if (lobby.over) return Promise.reject(failure(lobby.over));
      if (this.views.has(name)) return this.views.get(name).opened;
      if (this.views.size > 16) return Promise.reject(failure('limit_reached'));
      const view = new FakeView(this, name);
      this.views.set(name, view);
      view.opened = new Promise((resolve, reject) => {
        const started = hub.now();
        const enter = () => {
          if (this.closed) return;
          if (this.online) {
            view.enter();
            resolve(view.api);
          } else if (hub.now() - started < 10000) {
            hub.later(enter, 500);
          } else {
            this.views.delete(name);
            reject(failure('upstream_error'));
          }
        };
        hub.later(enter, hub.between(hub.connect));
      });
      return view.opened;
    }
  }

  // 창 하나가 보고 있는 방 하나. 이름이 빈 방은 모두가 함께 쓰는 로비다
  class FakeView {
    constructor(owner, name) {
      this.owner = owner;
      this.hub = owner.hub;
      this.name = name;
      this.joined = name === '';
      this.over = null; // 끝난 방이면 그 까닭
      this.answered = false;
      this.mine = freezeAll({}); // 내가 적은 값
      this.sent = this.mine; // 서버가 아는 내 값
      this.version = 0;
      this.self = this.person(owner, this.mine);
      this.people = new Map(); // 창 표시 → { version, peer }
      this.arrivals = new Map(); // 창 표시 → 그 창의 값이 마지막으로 도착하는 시각. 순서는 뒤바뀌지 않는다
      this.snapshot = null;
      this.sending = false;
      this.framing = false;
      this.peerListeners = new Set();
      this.linkListeners = new Set();
      this.api = Object.freeze({ name, ...this.calls(), leave: () => this.leave() });
    }

    calls() {
      return {
        emit: () => Promise.reject(failure(this.over ?? 'not_permitted', '이벤트는 편집자만 보낼 수 있다')),
        on: () => () => {},
        presence: (patch) => this.presence(patch),
        peers: () => this.peers(),
        onPeers: (handler, onError) => {
          const listener = { handler, onError, known: new Map() };
          this.peerListeners.add(listener);
          this.hub.later(() => this.show(listener), 0);
          return () => this.peerListeners.delete(listener);
        },
        connected: () => this.owner.linked && !this.over,
        onConnection: (handler, onError) => {
          const listener = { handler, onError };
          this.linkListeners.add(listener);
          this.hub.later(() => this.linkListeners.has(listener) && handler(this.owner.linked), 0);
          return () => this.linkListeners.delete(listener);
        },
      };
    }

    person(owner, presence) {
      const mine = owner === this.owner;
      return Object.freeze({
        peer: owner.label, by: null, isMe: mine, sameTab: mine, kind: 'viewer', guest: false, presence, updatedAt: this.hub.now(),
      });
    }

    presence(patch) {
      if (this.over) return Promise.reject(failure(this.over));
      if (!plain(patch)) return Promise.reject(failure('invalid_argument', 'JSON으로 옮길 수 없는 값이 있다'));
      const next = { ...this.mine, ...patch };
      for (const key of Object.keys(next)) if (next[key] === null) delete next[key];
      const text = JSON.stringify(next);
      const size = new TextEncoder().encode(text).length;
      if (size > 4096) return Promise.reject(failure('invalid_argument', `presence는 4KiB까지다 (${size}바이트)`));
      this.hub.largest = Math.max(this.hub.largest, size);
      this.mine = freezeAll(JSON.parse(text));
      this.self = this.person(this.owner, this.mine);
      this.changed();
      if (!this.sending) {
        this.sending = true;
        this.hub.later(() => this.send(), SEND_MS);
      }
      return Promise.resolve();
    }

    send() {
      this.sending = false;
      if (!this.owner.online || !this.inside()) return; // 다시 이어질 때 보낸다
      this.sent = this.mine;
      this.version++;
      this.hub.sent++;
      this.others().forEach((view) => this.sendTo(view));
    }

    inside() {
      return this.hub.members(this.name).get(this.owner.label) === this;
    }

    others() {
      return [...this.hub.members(this.name).values()].filter((view) => view !== this);
    }

    sendTo(to) {
      const { hub, sent, version } = this;
      if (hub.random() < hub.skip) {
        hub.later(() => this.inside() && to.inside() && this.sendTo(to), 300 + hub.random() * 500);
        return;
      }
      to.arrive(this.owner, () => {
        const known = to.people.get(this.owner.label);
        if (known && known.version >= version) return;
        to.people.set(this.owner.label, { version, peer: to.person(this.owner, sent) });
        to.changed();
      });
    }

    arrive(from, job) {
      const now = this.hub.now();
      const at = Math.max(this.arrivals.get(from.label) ?? 0, now + this.hub.between(this.hub.delay));
      this.arrivals.set(from.label, at);
      this.hub.later(() => { if (this.owner.online && !this.over) job(); }, at - now);
    }

    // 서버에 나를 올리고, 거기 있는 사람들을 받아 온다. 다시 이어질 때도 똑같이 한다
    enter() {
      const members = this.hub.members(this.name);
      this.joined = true;
      this.answered = true;
      this.sent = this.mine;
      this.version++;
      members.set(this.owner.label, this);
      for (const label of [...this.people.keys()]) if (!members.has(label)) this.people.delete(label);
      for (const view of this.others()) {
        this.sendTo(view);
        view.sendTo(this);
      }
      this.changed();
    }

    exit() {
      if (!this.inside()) return;
      const others = this.others();
      this.hub.members(this.name).delete(this.owner.label);
      for (const view of others) {
        view.arrive(this.owner, () => {
          if (!this.inside() && view.people.delete(this.owner.label)) view.changed();
        });
      }
    }

    leave() {
      if (this.over) return Promise.resolve();
      this.peerListeners.clear();
      this.linkListeners.clear();
      this.end('invalid_argument');
      return Promise.resolve();
    }

    end(code) {
      if (this.over) return;
      this.exit();
      this.over = code;
      this.people.clear();
      this.snapshot = null;
      if (this.name) this.owner.views.delete(this.name);
      const listeners = [...this.peerListeners, ...this.linkListeners];
      this.peerListeners.clear();
      this.linkListeners.clear();
      for (const { onError } of listeners) onError?.({ code, message: code });
    }

    peers() {
      if (!this.answered) return EMPTY;
      this.snapshot ??= Object.freeze([this.self, ...[...this.people.values()].map(({ peer }) => peer)]);
      return this.snapshot;
    }

    changed() {
      this.snapshot = null;
      if (this.framing) return;
      this.framing = true;
      this.hub.later(() => {
        this.framing = false;
        for (const listener of [...this.peerListeners]) this.show(listener);
      }, FRAME_MS);
    }

    show(listener) {
      if (!this.answered || this.owner.hidden || !this.peerListeners.has(listener)) return;
      const peers = this.peers();
      const { known } = listener;
      const joined = peers.filter((p) => !known.has(p.peer));
      const updated = peers.filter((p) => known.has(p.peer) && known.get(p.peer) !== p);
      const left = [...known.values()].filter((p) => !peers.some((q) => q.peer === p.peer));
      if (!joined.length && !updated.length && !left.length) return;
      listener.known = new Map(peers.map((p) => [p.peer, p]));
      listener.handler({ peers, joined, left, updated });
    }
  }

  window.FakeHub = FakeHub;
  window.fakeRoom = new FakeHub();
  const here = window.fakeRoom.open();
  window.claude = { use: async (name) => (name === 'room' ? here.room : null) };
})();
