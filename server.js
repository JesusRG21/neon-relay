import express from 'express';
import {createServer} from 'node:http';
import {networkInterfaces} from 'node:os';
import {randomInt,randomUUID,timingSafeEqual} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {Server} from 'socket.io';
import QRCode from 'qrcode';
import {makeRoom,addPlayer,startRound,answer,finishRound,publicState} from './game.js';
export function createGameServer(){
 const app=express();const http=createServer(app);const io=new Server(http,{maxHttpBufferSize:8192,pingTimeout:15000});const rooms=new Map();
 app.disable('x-powered-by');app.use((req,res,next)=>{res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','same-origin');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ws: wss:; font-src 'self'; frame-ancestors 'none'");next();});
 app.get('/api/network',(req,res)=>{if(process.env.K_SERVICE)return res.json({addresses:[],mode:'cloud'});const port=http.address()?.port;const addresses=Object.values(networkInterfaces()).flat().filter(a=>a.family==='IPv4'&&!a.internal).map(a=>`http://${a.address}:${port}`);res.json({addresses,mode:'local'});});
 app.get('/api/qr',async(req,res)=>{const value=String(req.query.url||'');if(value.length>300||!/^https?:\/\//.test(value))return res.status(400).end();res.type('svg').send(await QRCode.toString(value,{type:'svg',margin:2,color:{dark:'#101316',light:'#ffffff'}}));});
 app.get('/health',(_,res)=>res.json({ok:true,rooms:rooms.size}));app.use(express.static(fileURLToPath(new URL('./public',import.meta.url))));
 const equals=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
 function broadcast(room){for(const s of io.sockets.sockets.values())if(s.data.code===room.code)s.emit('state',publicState(room,s.data.role,s.data.playerId));}
 io.on('connection',socket=>{
  let count=0;let window=Date.now();
  const handle=(event,fn)=>socket.on(event,(data,ack)=>{try{if(Date.now()-window>1000){window=Date.now();count=0;}if(++count>30)throw Error('Demasiadas acciones. Espera un momento.');const result=fn(data||{});if(typeof ack==='function')ack({ok:true,...result});}catch(e){if(typeof ack==='function')ack({ok:false,error:e.message});}});
  const attach=(r,role,p)=>{if(socket.data.code&&socket.data.code!==r.code)throw Error('Ya estás en otra sala. Recarga para cambiar.');socket.data={code:r.code,role,playerId:p?.id};if(p)p.connected=true;broadcast(r);};
  handle('create',()=>{if(socket.data.code)throw Error('Ya tienes una sala.');if(rooms.size>=100)throw Error('Servidor ocupado.');let code;do{code=String(randomInt(100000,1000000));}while(rooms.has(code));const room=makeRoom(code,randomUUID());rooms.set(code,room);attach(room,'host');return {code,token:room.hostToken,role:'host'};});
  handle('join',data=>{const room=rooms.get(String(data.code));if(!room)throw Error('No encontramos esa sala. Revisa el código.');if(socket.data.code)throw Error('Ya estás conectado a una sala.');const p=addPlayer(room,data.name);attach(room,'player',p);return {code:room.code,token:p.token,role:'player'};});
  handle('resume',data=>{const room=rooms.get(String(data.code));if(!room)throw Error('La sala terminó o el servidor se reinició.');if(equals(data.token,room.hostToken)){attach(room,'host');return;}const p=room.players.find(p=>equals(data.token,p.token));if(!p)throw Error('Sesión no válida.');for(const s of io.sockets.sockets.values())if(s.id!==socket.id&&s.data.playerId===p.id)s.disconnect(true);attach(room,'player',p);});
  handle('watch',data=>{const r=rooms.get(String(data.code));if(!r)throw Error('Sala no encontrada.');attach(r,'spectator');});
  handle('host',data=>{
   const r=rooms.get(socket.data.code);if(!r||socket.data.role!=='host')throw Error('Solo el anfitrión puede controlar la partida.');
   if(data.action==='start'){if(!['lobby','results'].includes(r.phase))throw Error('La ronda ya está en curso.');if(r.players.filter(p=>p.connected).length<1)throw Error('Agrega al menos un jugador.');startRound(r);}
   else if(data.action==='demo'){if(r.phase!=='lobby')throw Error('La partida ya comenzó.');for(const name of ['Pixel','Ada','Byte'])if(r.players.length<12)addPlayer(r,name,true);}
   else if(data.action==='reset'){r.phase='lobby';r.round=0;r.history=[];r.challenge=null;r.players=r.players.filter(p=>p.connected||p.bot);for(const p of r.players){p.score=0;p.roundScore=0;p.answered=false;p.progress=0;}}
   else if(data.action==='end'){finishRound(r);}
   else if(data.action==='kick'){if(r.phase!=='lobby')throw Error('Solo puedes retirar jugadores antes de empezar.');r.players=r.players.filter(p=>p.id!==data.playerId);for(const s of io.sockets.sockets.values())if(s.data.playerId===data.playerId){s.emit('removed');s.data={};}}
   else throw Error('Acción no válida.');r.updatedAt=Date.now();broadcast(r);
  });
  handle('answer',data=>{const r=rooms.get(socket.data.code);const p=r?.players.find(p=>p.id===socket.data.playerId);if(!p)throw Error('Entra como jugador.');const accepted=answer(r,p,data);if(accepted)broadcast(r);return {accepted};});
  handle('ping:time',()=>({serverTime:Date.now()}));
  socket.on('disconnect',()=>{const r=rooms.get(socket.data.code);const p=r?.players.find(p=>p.id===socket.data.playerId);if(p){p.connected=false;broadcast(r);}});
 });
 const interval=setInterval(()=>{const now=Date.now();for(const r of rooms.values()){
  if(now-r.updatedAt>4*3600000){rooms.delete(r.code);continue;}
  if(r.phase!=='playing')continue;
  for(const p of r.players.filter(p=>p.bot&&!p.answered)){
   const c=r.challenge;if(c.mode==='pulse'&&now>c.goAt+400+Number.parseInt(p.id.slice(0,2),16)*3)answer(r,p,{roundId:c.id},now);
   if(c.mode==='memory'&&now>c.start+6500+p.progress*1000)answer(r,p,{roundId:c.id,value:c.sequence[p.progress]},now);
   if(c.mode==='target'&&now>c.start+2600+Number.parseInt(p.id.slice(0,2),16)*6)answer(r,p,{roundId:c.id},now);
  }
  if(now>=r.deadline||r.players.every(p=>p.answered))finishRound(r);broadcast(r);
 }},100);
 return {app,http,io,rooms,close:()=>{clearInterval(interval);return new Promise(resolve=>io.close(()=>http.close(()=>resolve())));}};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){const server=createGameServer();const port=Number(process.env.PORT)||3001;server.http.listen(port,'0.0.0.0',()=>{console.log(`NEON RELAY · http://localhost:${port}`);for(const list of Object.values(networkInterfaces()))for(const a of list||[])if(a.family==='IPv4'&&!a.internal)console.log(`Celulares: http://${a.address}:${port}`);});process.on('SIGTERM',async()=>{await server.close();process.exit(0);});}
