// D1이 연결된 환경에서만 온라인 메뉴를 표시한다.
export async function onRequestGet({ request, env }) {
  if (!env.DB) return env.ASSETS.fetch(request);

  // 기존 싱글플레이 화면의 캐시를 재사용하지 않는다.
  const asset = new Request(request);
  asset.headers.delete('If-None-Match');
  asset.headers.delete('If-Modified-Since');
  const page = await env.ASSETS.fetch(asset);
  if (page.status !== 200 || !page.headers.get('Content-Type')?.includes('text/html')) {
    return page;
  }

  const result = new Response(page.body, page);
  result.headers.set('Referrer-Policy', 'no-referrer');
  result.headers.set('Cache-Control', 'no-store');
  result.headers.delete('ETag');
  result.headers.delete('Last-Modified');
  return new HTMLRewriter()
    .on('html', { element(node) { node.setAttribute('data-rooms', ''); } })
    // 현재 Pages 빌드에는 관람실 파일(storm.html)이 없다.
    .on('#stormLink', { element(node) { node.remove(); } })
    .transform(result);
}
