'use strict';
// This game is local-only. No Telegram bot token, user IDs or score API.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../frontend');
const routes = new Map([
 ['/', 'index.html'], ['/index.html','index.html'], ['/classic.html','classic.html'],
 ['/v2.js','v2.js'], ['/v2.css','v2.css'], ['/script.js','script.js'], ['/style.css','style.css'],
 ...['place','clear','combo','gameover'].map(n=>['/sounds/'+n+'.wav','sounds/'+n+'.wav'])
]);
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.wav':'audio/wav'};
http.createServer((req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Referrer-Policy','no-referrer');
 res.setHeader('Cache-Control','no-cache');
 res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
 res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' https://telegram.org; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://telegram.org; media-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'");
 if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{'Allow':'GET, HEAD'});return res.end();}
 let name;try{name=routes.get(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400);return res.end();}
 if(!name){res.writeHead(404);return res.end('Not found');}
 const file=path.join(root,name);
 fs.stat(file,(error,stat)=>{
  if(error||!stat.isFile()){res.writeHead(404);return res.end('Not found');}
  res.writeHead(200,{'Content-Type':mime[path.extname(name)],'Content-Length':stat.size});
  if(req.method==='HEAD')return res.end();
  const stream=fs.createReadStream(file);stream.on('error',()=>res.destroy());stream.pipe(res);
 });
}).listen(process.env.PORT||3000,()=>console.log('BlockBlast static server listening'));
