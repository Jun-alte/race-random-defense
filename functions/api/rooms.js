import worker from '../../server/cloudflare.mjs';

export function onRequest({ request, env }) {
  if (!env.DB) return Response.json({error: '방 서버 준비 중입니다.'}, {status: 503});
  return worker.fetch(request, env);
}
