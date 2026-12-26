// 하단 상태판 위에 붙여 두면 미니맵이 두 줄로 바뀌어도 조작 영역을 가리지 않는다.
export class RoundBanner {
  constructor() {
    this.banner = document.getElementById('roundBanner');
    this.number = document.getElementById('roundNumber');
    this.turn = document.getElementById('roundTurn');
    this.reset();
  }

  // 이어하기와 일시 정지 해제 때는 이미 출전한 라운드를 다시 알리지 않는다.
  reset(match) {
    this.last = match?.round ?? 0;
    clearTimeout(this.timer);
    this.banner.hidden = true;
  }

  update(match) {
    if (match.round <= this.last) return;
    this.last = match.round;
    if (document.hidden || match.winner >= 0) return;
    const mine = match.activeSeat === (match.coopSeat ?? 0);
    this.number.textContent = this.last;
    this.turn.hidden = !match.rosters;
    this.turn.textContent = match.rosters ? (mine ? '내 차례' : `${match.activeSeat + 1}번 출전`) : '';
    this.banner.toggleAttribute('data-mine', mine);
    this.banner.hidden = false;
    // 배속과 무관하게 2초간 표시한다. 모션 줄이기 설정에서는 애니메이션 없이 사라진다.
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.banner.hidden = true; }, 2000);
  }
}
