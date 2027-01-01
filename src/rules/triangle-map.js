// 화면과 전투 규칙이 함께 쓰는 세 기지의 좌표. 각 탑에서 중앙으로 향한 축과 가로축이다.
// 정삼각형의 세 꼭짓점을 쓴다. 동일 유닛의 중앙 도착 시간과 공성 거리가 같다.
export const TRI_X = 55.2;
export const TRI_Z = 36;
const triRadius = 33.6;
const triHalf = Math.sqrt(3) * triRadius / 2;
export const TRI_BASES = [[0,-triRadius],[-triHalf,triRadius/2],[triHalf,triRadius/2]].map(([x,y]) => {
  const length = Math.sqrt(x*x+y*y);
  return {x,y,dx:-x/length,dy:-y/length};
});

export function triPoint(side, forward, across = 0) {
  const {x,y,dx,dy} = TRI_BASES[side];
  return {x:x+dx*forward-dy*across, y:y+dy*forward+dx*across};
}

export function triWall(side, row) {
  return triPoint(side,9,(row-2)*4);
}

export const TRI_BOMB_RADIUS = 17;
