// node dev/arena-local.mjs 로 실행한 뒤 같은 브라우저에서 탭 2~4개로 대전할 수 있다.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { gameServer } from '../server/arena.mjs';
import { localDB } from './local-db.mjs';
const server = gameServer(readFileSync(new URL('../play.html',import.meta.url),'utf8'));
const DB = localDB();
const port = Number(process.env.PORT || 3098);
createServer(async (req,res) => {
  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const request = new Request('http://'+req.headers.host+req.url,{
      method:req.method, headers:req.headers, body:chunks.length ? Buffer.concat(chunks) : undefined,
    });
    const reply = await server.fetch(request,{DB});
    res.writeHead(reply.status,Object.fromEntries(reply.headers));
    res.end(Buffer.from(await reply.arrayBuffer()));
  } catch {
    res.writeHead(400);
    res.end('Invalid request');
  }
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/'));
