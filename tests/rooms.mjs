import assert from 'node:assert/strict';
import { createRoom, TICK_RATE } from '../src/server/rooms.mjs';

const packet = (seq, action, turn=0, round=1) => ({round, turn, seq, action});
const press = {type:'press'}, release = {type:'release'};

assert.equal(TICK_RATE, 120);
assert.throws(() => createRoom(-1), /seed/);
assert.throws(() => createRoom(0, {wind:'storm'}), /wind/);
assert.throws(() => createRoom(0, {damage:999}), /damage/);
for(const bad of [[{}],[null,{}],[{ammo:[99]},{}],[{credits:999},{}],[{chassis:3},{}],[{paint:-1},{}]])
  assert.throws(()=>createRoom(0,{},bad),/build/);
const custom=createRoom(24,{hull:200,fuel:0,gear:false,credits:50},[{chassis:1,ability:1},{chassis:2,paint:3}]);
assert.deepEqual(custom.snapshot().state.tanks.map(t=>[t.health,t.fuel,t.shield,t.ability]),
  [[130,0,0,0],[200,0,0,0]]);
assert.deepEqual(custom.snapshot().state.players.map(p=>p.credits),[50,50]);
const rules = {mode:'sandbox', wind:'steady', steadyWind:-6, chargeMs:1000, weapons:9};
const a = createRoom(91, rules), b = createRoom(91, rules);
const original = b.snapshot();
assert.equal(original.state.cpu, false);
assert.equal(original.state.wind, -6);
assert.equal(original.state.rules.version, 1);
rules.steadyWind = 4;
const detached = a.snapshot();
detached.state.rules.wind = 'off';
detached.state.tanks[0].ammo[3] = 50;
detached.seq[1] = 10;
assert.deepEqual(a.snapshot(), original);

for (const action of [null, {type:{}}, {type:'replay'}, {type:'reset'}, {type:'ready'},
    {type:'aim',angle:99}, {type:'drive',dir:2}, {type:'weapon',index:1},
    {...press,power:100}, release]) {
  assert.equal(a.input(0,packet(1,action)), false);
}
for (const seat of [-1,1,'0']) assert.equal(a.input(seat,packet(1,press)), false);
assert.equal(a.input(0,{...packet(1,press),tick:3}), false);
assert.equal(a.input(0,{...packet(1,press),seat:0}), false);
assert.equal(a.input(0,packet(0,press)), false);
assert.deepEqual(a.snapshot(), original);

// Host tick stamps suffice to replay accepted input in order on a fresh room.
const log = [];
function accept(seq, action) {
  const event = a.input(0,packet(seq,action));
  assert.ok(event);
  log.push(event);
}
accept(1,{type:'weapon',index:3});
assert.equal(a.input(0,packet(1,press)), false);
accept(2,press);
a.advance(60);
assert.equal(a.input(1,packet(1,release)), false);
assert.equal(a.input(0,packet(3,{...release,power:100})), false);
accept(3,release);
assert.equal(log[2].tick,60);
const volley = JSON.parse(JSON.stringify(a.snapshot())).state;
assert.equal(volley.phase,'flight');
assert.equal(volley.shots.length,3);
assert.ok(volley.shots.every(p => Math.abs(Math.hypot(p.vx,p.vy) - 52*10.1)<.01));
assert.equal(a.input(0,packet(4,press)),false);
a.advance(1000);
assert.equal(a.snapshot().state.active,1);
assert.equal(a.input(1,packet(1,press)),false); // stale turn
assert.deepEqual(b.snapshot(), original);
for (const {tick,seat,...input} of log) {
  b.advance(tick-b.snapshot().tick);
  assert.ok(b.input(seat,input));
}
b.advance(1000);
assert.deepEqual(a.snapshot(),b.snapshot());

// Both seats get a full aiming window. A held shot fires on the final tick.
const untimed = createRoom(9,{turnSeconds:0});
untimed.advance(301*TICK_RATE);
assert.equal(untimed.snapshot().state.turn,0);
for (const turnSeconds of [1,15,37,300]) {
  const timed = createRoom(9,{turnSeconds});
  const ticks=turnSeconds*TICK_RATE;
  timed.advance(ticks-1);
  assert.equal(timed.snapshot().state.active,0);
  timed.advance();
  assert.equal(timed.snapshot().state.active,1);
  assert.ok(timed.input(1,packet(1,press,1)));
  timed.advance(ticks-1);
  assert.equal(timed.snapshot().state.phase,'aim');
  timed.advance();
  assert.equal(timed.snapshot().state.phase,'flight');
  assert.equal(timed.snapshot().state.tanks[1].lastPower,turnSeconds===1?52:100);
  assert.equal(timed.input(1,packet(2,release,1)),false);
}

// A 70% shot on the classic ridge ends this low-health round.
const duel = createRoom(0,{wind:'steady',steadyWind:8,hull:50,gear:false,wins:2});
assert.ok(duel.input(0,packet(1,press)));
duel.advance(165);
assert.ok(duel.input(0,packet(2,release)));
duel.advance(1000);
const end = duel.snapshot();
assert.equal(end.state.phase,'round');
const ready = buy => ({type:'ready',buy});
assert.equal(duel.input(0,packet(3,ready([3,3,3]))),false);
assert.deepEqual(duel.snapshot(),end);
assert.ok(duel.input(0,packet(3,ready([3]))));
assert.equal(duel.input(0,packet(4,ready([]))),false);
assert.deepEqual(duel.snapshot().ready,[true,false]);
assert.deepEqual(duel.snapshot().state.players,end.state.players);
assert.ok(duel.input(1,packet(1,ready([1]))));
const next = duel.snapshot();
assert.deepEqual(next.ready,[false,false]);
assert.equal(next.tick,1165);
assert.equal(next.state.clock,0);
assert.equal(next.state.round,2);
assert.equal(next.state.active,1);
assert.deepEqual(next.state.players.map(p=>p.credits),[125,145]);
assert.equal(next.state.tanks[0].ammo[3],2);
assert.equal(next.state.tanks[1].ammo[1],2);
assert.equal(duel.input(1,packet(2,press)),false); // stale round
assert.equal(duel.input(1,packet(1,press,0,2)),false); // stale sequence
assert.ok(duel.input(1,packet(2,press,0,2)));
console.log('Room isolation, authoritative input, deterministic playback and round purchases passed.');
