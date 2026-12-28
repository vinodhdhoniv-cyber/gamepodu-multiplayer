'use strict';
const fs = require('node:fs');
const path = require('node:path');

const prefix = '/games/skate-cake-rush';
const scoresOrigin = 'https://skate-cake-rush-chennai-2027.goldcity256.chatgpt.site';
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.woff2':'font/woff2','.webp':'image/webp','.png':'image/png','.webmanifest':'application/manifest+json; charset=utf-8','.txt':'text/plain; charset=utf-8'};
const files = new Map();
for (const sub of ['', 'art/']) {
  for (const entry of fs.readdirSync(path.join(__dirname,'public',sub), {withFileTypes:true})) {
    const type = mime[path.extname(entry.name)];
    if (!entry.isFile() || !type) continue;
    const name = sub + entry.name;
    files.set('/'+name,{file:path.join(__dirname,'public',name),type});
  }
}
const actions = new Set(['board','start','name','win']);
function send(res,status,body){
  res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'private, no-store'});
  return res.end(JSON.stringify(body));
}

module.exports = async function serveSkate(req,res,u){
  if(u.pathname===prefix){
    res.writeHead(308,{Location:prefix+'/'+u.search});return res.end();
  }
  const route=u.pathname.slice(prefix.length);
  res.setHeader('X-Content-Type-Options','nosniff');
  if(!route.startsWith('/api/')){
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end();}
    const f=files.get(route==='/'?'/index.html':route);
    if(!f){res.writeHead(404);return res.end();}
    res.writeHead(200,{'content-type':f.type,'content-length':fs.statSync(f.file).size,'cache-control':f.type.startsWith('text/')?'no-cache':'public,max-age=3600'});
    if(req.method==='HEAD')return res.end();
    return fs.createReadStream(f.file).on('error',()=>res.destroy()).pipe(res);
  }
  const action=route.slice(5);
  if(!actions.has(action))return send(res,404,{error:'Unknown action.'});
  if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json'))return send(res,405,{error:'Use a JSON request.'});
  if(req.headers['sec-fetch-site']==='cross-site')return send(res,403,{error:'Use the game website.'});
  const permitted = new Set(['https://gamepodu.com','https://www.gamepodu.com','https://gamepodu-multiplayer.onrender.com']);
  if(req.headers.origin&&!permitted.has(req.headers.origin)&&req.headers.origin!==u.origin)return send(res,403,{error:'Use the game website.'});
  let data, total=0, chunks=[];
  try {
    for await(const part of req) {
      const buf=Buffer.from(part);total+=buf.length;
      if(total>4096)return send(res,413,{error:'Payload too large.'});
      chunks.push(buf);
    }
    data=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if(!data||typeof data!=='object'||Array.isArray(data))throw new Error('bad payload');
  }catch{return send(res,400,{error:'Invalid request.'});}
  const credential=process.env.SKATE_SCORES_TOKEN;
  if(!credential)return send(res,503,{error:'Online rankings unavailable.'});
  try {
    const response=await fetch(scoresOrigin+'/api/'+action,{
      method:'POST',headers:{'content-type':'application/json','OAI-Sites-Authorization':'Bearer '+credential},
      body:JSON.stringify(data),redirect:'error',signal:AbortSignal.timeout(10000)
    });
    if(!response.headers.get('content-type')?.includes('application/json'))throw new Error('unexpected score response');
    const result=await response.json();
    return send(res,response.status,result);
  }catch(e){
    console.warn('Skate rankings unavailable',e.name);
    return send(res,503,{error:'Online rankings temporarily unavailable.'});
  }
};
