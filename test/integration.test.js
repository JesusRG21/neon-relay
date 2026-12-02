import test from 'node:test';
import assert from 'node:assert/strict';
import {io} from 'socket.io-client';
import {createGameServer} from '../server.js';
const request=(socket,event,data={})=>new Promise((resolve,reject)=>socket.timeout(2000).emit(event,data,(err,result)=>err?reject(err):resolve(result)));
const connect=url=>new Promise(resolve=>{const s=io(url,{transports:['websocket'],forceNew:true});s.on('connect',()=>resolve(s));});
test('five real clients: join, permissions, scoring, reconnection, all rounds and rematch',async()=>{
 const server=createGameServer();await new Promise(r=>server.http.listen(0,'127.0.0.1',r));const url=`http://127.0.0.1:${server.http.address().port}`;const clients=[];
 try{
 const host=await connect(url);clients.push(host);const created=await request(host,'create');assert.ok(created.ok);
 const players=[];for(let i=0;i<5;i++){const socket=await connect(url);clients.push(socket);const session=await request(socket,'join',{code:created.code,name:`Jugador ${i+1}`});assert.ok(session.ok);players.push({socket,session});}
 const room=server.rooms.get(created.code);assert.equal(room.players.length,5);
 assert.equal((await request(players[0].socket,'host',{action:'start'})).ok,false);
 await request(host,'host',{action:'start'});assert.equal(room.phase,'playing');
 const outsider=await connect(url);clients.push(outsider);assert.equal((await request(outsider,'join',{code:created.code,name:'Tarde'})).ok,false);
 room.challenge.goAt=Date.now()-300;
 await Promise.all(players.map(p=>request(p.socket,'answer',{roundId:room.challenge.id,score:1e9})));
 assert.ok(room.players.every(p=>p.score>0&&p.score<=1000));const total=room.players[0].score;
 await request(players[0].socket,'answer',{roundId:room.challenge.id});assert.equal(room.players[0].score,total);
 players[0].socket.disconnect();const replacement=await connect(url);clients.push(replacement);assert.ok((await request(replacement,'resume',players[0].session)).ok);assert.equal(room.players.length,5);assert.equal(room.players[0].connected,true);
 assert.equal((await request(outsider,'resume',{code:created.code,token:'invalid'})).ok,false);
 await request(host,'host',{action:'end'});
 for(let round=2;round<=6;round++){await request(host,'host',{action:'start'});assert.equal(room.round,round);await request(host,'host',{action:'end'});}
 await request(host,'host',{action:'start'});assert.equal(room.phase,'finished');assert.equal(room.history.length,6);
 await request(host,'host',{action:'reset'});assert.equal(room.phase,'lobby');assert.equal(room.round,0);assert.ok(room.players.every(p=>p.score===0));
 const response=await fetch(url);assert.equal(response.status,200);assert.ok((await response.text()).includes('NEON'));assert.equal((await fetch(`${url}/api/qr?url=${encodeURIComponent(url)}`)).status,200);
 }finally{clients.forEach(s=>s.disconnect());await server.close();}
});
