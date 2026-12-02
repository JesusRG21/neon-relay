import {io} from 'socket.io-client';
import {createGameServer} from '../server.js';
const server=createGameServer();const clients=[];
await new Promise(resolve=>server.http.listen(0,'127.0.0.1',resolve));
const url=`http://127.0.0.1:${server.http.address().port}`;
const connect=()=>new Promise((resolve,reject)=>{const s=io(url,{transports:['websocket'],forceNew:true});clients.push(s);s.once('connect',()=>resolve(s));s.once('connect_error',reject);});
const send=(s,event,data={})=>new Promise((resolve,reject)=>s.timeout(3000).emit(event,data,(err,r)=>err||!r.ok?reject(err||Error(r.error)):resolve(r)));
try{
 const host=await connect();const {code}=await send(host,'create');const ps=await Promise.all(Array.from({length:12},()=>connect()));await Promise.all(ps.map((s,i)=>send(s,'join',{code,name:`Prueba ${i}`})));
 let updates=0;for(const s of ps)s.on('state',()=>updates++);await send(host,'host',{action:'start'});const r=server.rooms.get(code);r.challenge.goAt=Date.now()-300;
 const timings=await Promise.all(ps.map(async s=>{const start=performance.now();await send(s,'answer',{roundId:r.challenge.id});return performance.now()-start;}));
 console.log(JSON.stringify({clients:ps.length,successfulAnswers:r.players.filter(p=>p.answered).length,stateUpdates:updates,maxRoundTripMs:Math.round(Math.max(...timings)),averageRoundTripMs:Math.round(timings.reduce((a,b)=>a+b)/timings.length)},null,2));
 if(r.players.some(p=>!p.answered))throw Error('Missing answer');
}finally{clients.forEach(s=>s.disconnect());await server.close();}
