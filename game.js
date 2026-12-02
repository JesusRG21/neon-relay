import { randomInt, randomUUID } from 'node:crypto';
export const TEAMS = [{name:'Volt',color:'#d9ff43'},{name:'Nova',color:'#b29bff'},{name:'Coral',color:'#ff897b'}];
export const MODES = ['pulse','memory','target','pulse','memory','target'];
export function makeRoom(code,hostToken){return {code,hostToken,phase:'lobby',round:0,players:[],createdAt:Date.now(),updatedAt:Date.now(),history:[],challenge:null,deadline:0};}
export function addPlayer(room,name,bot=false){
 if(room.phase!=='lobby') throw Error('La partida ya comenzó. Espera la revancha.');
 if(room.players.length>=12) throw Error('Sala llena: máximo 12 jugadores.');
 const clean=String(name||'').trim().replace(/[\u0000-\u001f\u007f]/g,'').slice(0,18);
 if(!clean) throw Error('Escribe tu nombre.');
 const counts=TEAMS.map((_,i)=>room.players.filter(p=>p.team===i).length);
 const p={id:randomUUID(),token:randomUUID(),name:clean,team:counts.indexOf(Math.min(...counts)),score:0,roundScore:0,connected:true,bot,answered:false,progress:0};room.players.push(p);return p;
}
export function startRound(room,now=Date.now()){
 if(room.round>=MODES.length){room.phase='finished';return;}
 room.round++;room.phase='playing';const mode=MODES[room.round-1];
 room.challenge={id:randomUUID(),mode,start:now,goAt:now+2500+randomInt(2000),sequence:Array.from({length:Math.min(6,3+Math.ceil(room.round/2))},()=>randomInt(4)),target:randomInt(30,71)};
 room.deadline=now+(mode==='memory'?18000:12000);
 for(const p of room.players){p.answered=false;p.progress=0;p.roundScore=0;p.hitPosition=null;}
 room.updatedAt=now;
}
export function answer(room,p,data,now=Date.now()){
 if(room.phase!=='playing'||p.answered||data?.roundId!==room.challenge.id||now>room.deadline)return false;
 const c=room.challenge;let score=0;
 if(c.mode==='pulse'){
  score=now<c.goAt?0:Math.max(100,1000-Math.round((now-c.goAt)/3));p.answered=true;
 }else if(c.mode==='memory'){
  if(now<c.start+6000||!Number.isInteger(data.value)||data.value<0||data.value>3)return false;
  if(data.value!==c.sequence[p.progress])p.answered=true;
  else {p.progress++;score=Math.round(1000*p.progress/c.sequence.length)-Math.round(1000*(p.progress-1)/c.sequence.length);if(p.progress===c.sequence.length)p.answered=true;}
 }else{
  if(now<c.start+1500)return false;
  const value=targetPosition(now-c.start);p.hitPosition=value;score=Math.max(0,1000-Math.round(Math.abs(value-c.target)*25));p.answered=true;
 }
 p.roundScore+=score;p.score+=score;room.updatedAt=now;return true;
}
export function targetPosition(elapsed){return (1-Math.cos(Math.max(0,elapsed-1500)/650))*50;}
export function finishRound(room){
 if(room.phase!=='playing')return;
 room.phase='results';room.history.push({round:room.round,mode:room.challenge.mode,at:Date.now(),scores:room.players.map(p=>({id:p.id,name:p.name,score:p.roundScore,total:p.score}))});room.updatedAt=Date.now();
}
export function publicState(room,role='spectator',playerId=null,now=Date.now()){
 const challenge=room.challenge?{id:room.challenge.id,mode:room.challenge.mode,start:room.challenge.start,target:room.challenge.target}:null;
 if(challenge?.mode==='pulse')challenge.ready=now>=room.challenge.goAt;
 if(challenge?.mode==='memory'&&now<challenge.start+6000)challenge.sequence=room.challenge.sequence;
 return {code:room.code,phase:room.phase,round:room.round,totalRounds:MODES.length,deadline:room.deadline,serverTime:now,challenge,role,playerId,teams:TEAMS,players:room.players.map(({token,...p})=>p),history:room.phase==='finished'?room.history:[]};
}
