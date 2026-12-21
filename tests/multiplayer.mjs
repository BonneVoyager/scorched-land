import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {createRoom,TICK_RATE} from '../src/server/rooms.mjs';
import source from '../src/simulation/source.cjs';

const packet=(seq,action,turn=0,round=1)=>({seq,round,turn,action});
for(const bad of [{seats:1},{seats:9},{seats:3,bots:8},{bots:1},{teams:'all'}]) {
  assert.throws(()=>createRoom(5,bad));
}
assert.throws(()=>createRoom(5,{seats:4},[{},{}]),/build/);
for(let seats=2;seats<=8;seats++) {
  const room=createRoom(5,{seats,turnSeconds:1,gas:false,lava:false,water:false});
  const {state,seq}=room.snapshot();
  assert.equal(seq.length,seats);
  assert.equal(state.score.length,seats);
  for(const field of ['x','team','name','color']) {
    assert.equal(new Set(state.tanks.map(t=>t[field])).size,seats);
  }
  for(let turn=0;turn<seats;turn++) {
    assert.equal(room.snapshot().state.active,turn);
    assert(room.input(turn,packet(1,{type:'face',dir:turn%2?1:-1},turn)));
    room.advance(TICK_RATE);
  }
  assert.equal(room.snapshot().state.active,0);
}

// Duplicate requests keep the earliest seat and leave other paints intact.
for(let paint=0;paint<8;paint++) {
  const builds=Array.from({length:8},(_,i)=>({paint:i||paint}));
  const {state}=createRoom(55,{seats:8},builds).snapshot();
  assert.equal(state.players[0].paint,paint);
  assert.equal(new Set(state.tanks.map(t=>t.color)).size,8);
}

// Facing does not require fuel and cannot be changed while charging.
const room=createRoom(55,{seats:4,fuel:0},[{gear:3},{gear:4},{gear:5},{paint:7}]);
const tanks=room.snapshot().state.tanks;
assert(tanks[0].chute && tanks[1].reflect && tanks[2].deflect);
assert(!room.input(0,packet(1,{type:'face',dir:0})));
assert(!room.input(0,packet(1,{type:'drive',dir:1})));
assert(room.input(0,packet(1,{type:'face',dir:-1})));
assert(room.input(0,packet(2,{type:'press'})));
assert(!room.input(0,packet(3,{type:'face',dir:1})));
room.advance(80);
assert(room.input(0,packet(3,{type:'release'})));
assert(room.snapshot().state.shots[0].vx<0);

// One real shot knocks out Tide. The bot cannot be commanded and neither
// blocks the two human shoppers nor skips its own between-round purchase.
const match=createRoom(0,{seats:3,teams:'sides',bots:2,wind:'steady',steadyWind:8,
  hull:50,gear:false,weapons:9,wins:2});
assert(match.input(0,packet(1,{type:'press'})));
match.advance(165);
assert(match.input(0,packet(2,{type:'release'})));
match.advance(900);
const end=match.snapshot();
assert.equal(end.state.phase,'round');
assert.deepEqual(end.state.score,[1,0]);
assert.match(end.state.result,/Sun/);
assert.deepEqual(end.ready,[false,true,false]);
const ready={type:'ready',buy:[3]};
assert(!match.input(1,packet(1,ready)));
assert(match.input(2,packet(1,ready)));
assert.equal(match.snapshot().state.round,1);
assert(match.input(0,packet(3,ready)));
const next=match.snapshot().state;
assert.equal(next.round,2);
assert.equal(next.active,1);
assert.deepEqual(next.players.map(p=>p.ammo[3]),[2,3,2]);
assert(!match.input(1,packet(1,{type:'press'},0,2)));

runInNewContext(source+`
game.cpu=false;
function start(rules) {
  resetGame(93,undefined,'',{wind:'off',gear:false,gas:false,lava:false,water:false,...rules});
}
function turns(n) {
  const seats=[];
  for(let i=0;i<n;i++) { seats.push(game.active); endTurn(); }
  return seats;
}
start({seats:5,wins:1});
game.tanks[1].health=game.tanks[3].health=0;
assert.deepEqual(turns(6),[0,2,4,0,2,4]);
game.tanks[0].health=game.tanks[2].health=0;
endTurn();
assert.equal(game.phase,'over');
assert.equal(game.score[4],1);
assert.match(game.result,/Pico/);

// Unequal sides alternate fairly, even with just one Tide survivor.
start({seats:5,teams:'sides',friendlyFire:false,wins:1});
assert.deepEqual(turns(8),[0,1,2,3,4,1,0,3]);
game.tanks[1].health=0;
assert.deepEqual(turns(6),[2,3,4,3,0,3]);
const ally=game.tanks[4];
explode(ally.x,ally.y-20,25,10,ally,'',2);
assert.equal(ally.health,80);
explode(ally.x,ally.y-20,25,10,ally,'gas',2);
assert.equal(ally.health,70);
explode(ally.x,ally.y-20,25,10,ally,'',4);
assert.equal(ally.health,60);
game.tanks[3].health=0;
endTurn();
assert.equal(game.phase,'over');
assert.equal(game.score[0],1);

// All four styles select living enemies and resolve deterministically with
// drag and wall interactions. The hunter approaches a target on its right.
function play(personality) {
  start({seats:4,bots:2,starter:'second',personality,drag:25,walls:'wrap',
    ceiling:'bounce',world:'ocean',fuel:0});
  game.tanks[3].x=1590;
  game.tanks[3].y=support(1590);
  game.tanks[0].health=0;
  planTurn();
  assert(game.tanks[game.plan.target].health);
  assert.notEqual(game.plan.target,1);
  if(personality==='hunter') {
    assert.equal(game.plan.target,3);
    assert.equal(current().dir,1);
    assert.equal(current().weapon,3);
  }
  if(personality==='engineer') assert.equal(current().weapon,2);
  for(let i=0;i<2400 && !game.turn && game.phase!=='round';i++) tick();
  assert(game.turn===1 || game.phase==='round');
  const state=()=>JSON.stringify([game.land,game.hazards,game.players,game.tanks.map(t=>t.health)]);
  const live=state();
  assert(beginReplay());
  for(let i=0;i<2400 && game.phase!=='replayEnd';i++) tick();
  assert.equal(game.phase,'replayEnd');
  assert.equal(state(),live);
  restoreMatch();
  assert.equal(state(),live);
  return live;
}
for(const style of ['sniper','engineer','hunter','gambler']) assert.equal(play(style),play(style));
`,{structuredClone,assert});
console.log('Multiplayer seats, teams, equipment, facing, purchases, CPU styles and replay passed.');
