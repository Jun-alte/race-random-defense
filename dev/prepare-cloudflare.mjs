// 입력은 빌드한 게임 두 개뿐이다. 작업 디렉터리 전체를 공개하지 않는다.
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const out = new URL('.cf-public/', root);
const html = await readFile(new URL('play.html', root), 'utf8');
const storm = await readFile(new URL('dev/out/storm.html', root), 'utf8');
const marker = '<html lang="ko">';
if (!html.includes(marker) || !html.includes('data:audio/mpeg;base64,') || !storm.includes('id="mages"')) {
  throw Error('먼저 게임과 격전 관람실을 새로 빌드하세요.');
}
await mkdir(out, { recursive: true });
await writeFile(new URL('index.html', out), html.replace(marker, '<html lang="ko" data-rooms>'));
await writeFile(new URL('storm.html', out), storm);
await writeFile(new URL('_headers', out), '/*\n  Cache-Control: no-cache\n  Referrer-Policy: no-referrer\n');
console.log('Cloudflare 정적 파일 준비 완료');
