// 상대 찾기. 같은 페이지를 열어 둔 사람들이 서로의 presence만 보고 둘씩 짝을 짓는다.
//
// 기다리는 사람을 기다린 순서로 세워 둘씩 묶으면, 같은 목록을 본 사람은 모두 같은 짝을 고른다. 다만 목록은 잠깐씩
// 서로 다를 수 있으므로 두 사람이 서로를 가리킨 것을 본 뒤에야 둘만의 방으로 옮기고, 그 방에서 상대의 신호를
// 들은 뒤에야 판을 시작한다. 어디서든 어긋나면 다시 찾는다.
//
// presence의 lobby 칸 (상대를 찾지 않는 사람에게는 없다)
//   v 규칙 번호. 규칙이 다르면 같은 조작에도 다른 판이 되므로, 번호가 같은 페이지끼리만 짝짓는다
//   state 'seek' 찾는 중, 'pair' 둘만의 방으로 옮기는 중, 'play' 싸우는 중
//   race 종족    seed 내가 낸 시작값    since 기다리기 시작한 때    pick 고른 상대와 만날 방 이름

import { canPickRace } from '../rules/picks.js';
import { RULES_VERSION } from '../rules/version.js';
import { Duel, NET_CLOCK, duelWhole } from './duel.js';

const LOBBY_LOOK_MS = 250; // 찾는 동안 목록을 다시 보는 간격. 숨은 탭에는 onPeers가 오지 않을 수 있다
const LOBBY_ANSWER_MS = 3000; // 가리킨 상대가 이만큼 나를 가리키지 않으면 다른 사람을 찾는다
const LOBBY_MEET_MS = 10000; // 둘만의 방에서 만날 때까지 기다리는 시간
const LOBBY_AVOID_MS = 8000; // 어긋난 상대를 잠시 빼 두는 시간

const lobbySeed = () => Math.floor(Math.random() * 2 ** 32);
const lobbyByPeer = (a, b) => (a.peer < b.peer ? -1 : 1);

// 그 창이 적어 둔 값. 찾지 않고 있거나 모양이 틀렸거나 규칙이 다른 페이지면 null
function lobbyCard({ peer, presence }) {
  const { v, state, race, seed, since, pick } = presence.lobby ?? {};
  const fine = v === RULES_VERSION && ['seek', 'pair', 'play'].includes(state) && typeof race === 'string'
    && canPickRace(race) && duelWhole(seed, 0, 0xffffffff) && Number.isFinite(since);
  return fine ? { peer, state, race, seed, since, pick } : null;
}

export class Lobby {
  constructor(room, { onChange, onDuel }, clock = NET_CLOCK) {
    this.room = room;
    this.onChange = onChange;
    this.onDuel = onDuel;
    this.clock = clock;
    this.here = 0; // 나 말고 이 페이지를 열어 둔 창의 수
    this.waiting = 0; // 나 말고 상대를 찾는 창의 수
    this.card = { peer: '', state: 'idle', race: null, seed: 0, since: 0, pick: null }; // 다른 사람에게 보이는 나
    this.avoid = new Map(); // 창 표시 → 이때까지는 고르지 않는다
    this.partner = null;
    this.duel = null;
    this.pickedAt = 0; // 지금 상대를 가리킨 때
    this.pairedAt = 0; // 서로 가리킨 것을 안 때
    this.faithfulAt = 0; // 그 뒤로 상대가 나를 가리키는 것을 마지막으로 본 때
    this.looking = false;
    room.onPeers(() => this.look(), () => this.look()); // 연결이 아주 끝나면 목록에 나만 남는다
  }

  // 상대를 기다린다
  seek(race) {
    if (!canPickRace(race)) return;
    this.drop();
    const since = Math.round(performance.timeOrigin + this.clock.now());
    this.tell({ state: 'seek', race, seed: lobbySeed(), since, pick: null });
    this.look();
    this.lookLater();
  }

  // 그만 기다린다. 이미 시작한 판은 duel.close()로 떠난다
  cancel() {
    if (this.card.state === 'play') return;
    this.drop();
    this.tell({ state: 'idle', pick: null });
  }

  tell(patch) {
    Object.assign(this.card, patch);
    const { peer, ...card } = this.card;
    this.room.presence({ lobby: card.state === 'idle' ? null : { v: RULES_VERSION, ...card } }).catch(() => {});
  }

  lookLater() {
    if (this.looking) return;
    this.looking = true;
    this.clock.later(() => {
      this.looking = false;
      if (this.card.state !== 'seek' && this.card.state !== 'pair') return;
      this.look();
      this.lookLater();
    }, LOBBY_LOOK_MS);
  }

  // 지금 있는 사람들을 보고 할 일을 정한다
  look() {
    const peers = this.room.peers();
    const others = peers.filter((p) => !p.sameTab && p.kind !== 'agent');
    const cards = others.map(lobbyCard).filter(Boolean);
    const waiting = cards.filter((card) => card.state === 'seek').length;
    if (others.length !== this.here || waiting !== this.waiting) {
      this.here = others.length;
      this.waiting = waiting;
      this.onChange?.();
    }
    const me = peers.find((p) => p.sameTab);
    if (!me) return; // 아직 이어지지 않았다
    this.card.peer = me.peer;
    if (this.card.state === 'seek') this.choose(cards);
    else if (this.card.state === 'pair') this.meet(cards);
  }

  // 두 사람이 똑같이 만들어 내는 방 이름. 시작값은 찾기 시작할 때마다 바뀌므로 지난 판의 방과 겹치지 않는다
  roomWith(card) {
    const [a, b] = [this.card, card].sort(lobbyByPeer);
    return `duel-${a.seed.toString(36)}-${b.seed.toString(36)}`;
  }

  // 한 사람을 가리키고, 그 사람도 나를 가리키면 짝이 된다
  choose(cards) {
    const now = this.clock.now();
    const line = [this.card, ...cards.filter((card) => card.state === 'seek' && !(this.avoid.get(card.peer) > now))]
      .sort((a, b) => a.since - b.since || lobbyByPeer(a, b));
    const neighbour = line[line.indexOf(this.card) ^ 1];
    // 나를 가리키는 사람은 틀림없이 대답하고 있으므로, 피하던 사람이라도 순서보다 먼저 받아 준다
    const suitors = cards.filter((card) => card.pick === this.roomWith(card));
    const partner = suitors.find((card) => card.state === 'pair') // 이미 나로 정하고 기다리는 사람
      ?? suitors.find((card) => card === neighbour)
      ?? suitors.find((card) => card.state === 'seek')
      ?? neighbour;
    const pick = partner ? this.roomWith(partner) : null;
    if (pick !== this.card.pick) {
      this.pickedAt = now;
      this.tell({ pick });
    }
    if (!partner) return;
    if (partner.pick === pick) this.pair(partner);
    else if (now - this.pickedAt > LOBBY_ANSWER_MS) this.shun(partner);
  }

  // 잠시 고르지 않는다. 두 사람이 서로 피하는 때가 맞물려 계속 엇갈리지 않도록 길이를 조금씩 다르게 한다
  shun({ peer }) {
    this.avoid.set(peer, this.clock.now() + LOBBY_AVOID_MS * (0.75 + Math.random() / 2));
  }

  // 서로 가리켰다. 둘만의 방으로 옮긴다
  async pair(partner) {
    this.partner = partner;
    this.pairedAt = this.clock.now();
    this.faithfulAt = this.pairedAt;
    this.tell({ state: 'pair' });
    const { pick } = this.card;
    const still = () => this.card.state === 'pair' && this.card.pick === pick;
    let room;
    try {
      room = await this.room.join(pick);
    } catch {
      if (still()) this.again();
      return;
    }
    if (!still()) {
      room.leave().catch(() => {});
      return;
    }
    const seats = [this.card, partner].sort(lobbyByPeer); // 진영 번호는 창 표시의 순서로 정한다
    const duel = new Duel(room, {
      me: seats.indexOf(this.card),
      peer: partner.peer,
      seed: (Math.imul(seats[0].seed, 0x9e3779b1) ^ seats[1].seed) >>> 0,
      races: seats.map((card) => card.race),
    }, {
      rejoin: () => this.room.join(pick),
      onClose: () => {
        if (this.duel !== duel) return;
        this.duel = null;
        this.tell({ state: 'idle', pick: null });
      },
      clock: this.clock,
    });
    this.duel = duel;
    this.look();
  }

  // 둘만의 방에서 상대의 신호를 들으면 시작한다. 상대가 다른 사람과 짝이 됐거나 오지 않으면 다시 찾는다
  meet(cards) {
    const now = this.clock.now();
    this.duel?.hear();
    if (this.duel?.met && !this.duel.over) {
      this.tell({ state: 'play' });
      this.onDuel(this.duel);
      return;
    }
    const card = cards.find(({ peer }) => peer === this.partner.peer);
    const faithful = card?.pick === this.card.pick;
    if (faithful) this.faithfulAt = now;
    const taken = this.duel?.over || (card && !faithful && card.state !== 'seek');
    if (taken || now - this.faithfulAt > LOBBY_ANSWER_MS || now - this.pairedAt > LOBBY_MEET_MS) this.again();
  }

  again() {
    this.shun(this.partner);
    this.drop();
    this.tell({ state: 'seek', seed: lobbySeed(), pick: null });
  }

  // 하던 판이나 시작하지 못한 판을 떠난다
  drop() {
    const { duel } = this;
    this.duel = null;
    duel?.close();
  }
}
