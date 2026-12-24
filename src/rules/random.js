// 시작값이 같으면 어느 컴퓨터에서나 같은 순서로 나오는 난수
export class Random {
  constructor(seed) {
    this.state = seed >>> 0;
  }

  // 0 이상 1 미만
  next() {
    this.state = (this.state + 0x6d2b79f5) | 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // 0 이상 n 미만의 정수
  int(n) {
    return Math.floor(this.next() * n);
  }
}
