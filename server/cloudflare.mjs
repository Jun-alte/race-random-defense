// /와 /storm.html은 Workers Static Assets가 처리한다.
// /api/rooms는 현재 운영 중인 서버의 동일한 핸들러와 DB 바인딩을 사용한다.
import { gameServer } from './arena.mjs';

const server = gameServer('');
export default {
  fetch(request, env) {
    if (new URL(request.url).pathname === '/api/rooms') return server.fetch(request, env);
    return new Response('Not found', { status: 404 });
  },
};
