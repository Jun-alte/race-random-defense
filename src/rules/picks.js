// 새 대전에서만 쓰는 종족 목록. 도감과 기존 저장판은 모든 종족 데이터를 유지한다.
// 용족은 비행과 착지 방식을 조정할 때까지 선택과 추첨에서 제외한다.
export const PLAYABLE_RACES = Object.freeze(['undead', 'machine', 'kingdom', 'plant', 'monster', 'alien', 'deep']);
export const canPickRace = race => PLAYABLE_RACES.includes(race);
