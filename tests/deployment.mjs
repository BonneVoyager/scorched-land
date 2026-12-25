import assert from 'node:assert/strict';
import {compileFunction} from 'node:vm';
import {createRoom} from '../src/server/rooms.mjs';
import source from '../src/simulation/source.cjs';

const sim=compileFunction(source+`
  const positions=()=>game.tanks.map(t=>t.x);
  return {
    start(seed,rules) {
      game.cpu=false;
      resetGame(seed,undefined,'',rules);
      return positions();
    },
    next() {
      game.phase='round';
      nextRound(game.players);
      return positions();
    },
    get state(){return game;},
    field:(stamps,ridge=Array(W/CELL).fill(540))=>encodeBattlefield({seed:71,world:'desert',ridge,stamps}),
    muzzleClear(seat) {
      const p=launch(game.tanks[seat],2);
      return p.y<ground(p.x);
    },
    legacy() {
      const old={...casualRules(71)};
      delete old.deployment;
      return old;
    }
  };
`)();

const fixed=[225,1419];
assert.deepEqual(sim.start(0),fixed);
assert.deepEqual(sim.start(71,sim.legacy()),fixed);
assert.deepEqual(sim.next(),fixed);
assert.deepEqual(sim.start(71,{mode:'sandbox'}),fixed);
assert.deepEqual(sim.start(71,{deployment:'fixed'}),fixed);
assert.deepEqual(sim.next(),fixed);
sim.start(71);
assert.equal(sim.state.rules.deployment,'balanced');
assert.throws(()=>createRoom(71,{deployment:'anywhere'}),/deployment/);

// Round draws depend on the match seed, even on a ridge with no terrain RNG.
for(const deployment of ['balanced','random']) {
  const rules={deployment,seats:6,terrain:'classic',teams:'sides'};
  const first=sim.start(71,rules), second=sim.next();
  assert.notDeepEqual(first,second);
  assert.notDeepEqual(first,sim.start(72,rules));
  assert.deepEqual(first,sim.start(71,{...rules,weather:'storm',wind:'off',difficulty:'veteran'}));
  assert.deepEqual(second,sim.next());
  const room=createRoom(71,rules).snapshot().state;
  assert.deepEqual(room.tanks.map(t=>t.x),first);
  assert.equal(room.rules.deployment,deployment);

  // The same layout repeats on restart. A new round can move the pads
  // without covering authored hazards when there's room to avoid them.
  const bare=sim.start(71,{deployment,battlefield:sim.field([])});
  const stamp={kind:'water',x:bare[0]>300?80:496};
  assert.deepEqual(sim.start(71,{deployment,battlefield:sim.field([stamp])}),bare);
  const custom={deployment,battlefield:sim.field([{kind:'water',x:280},{kind:'tower',x:1000}])};
  const start=sim.start(71,custom);
  for(let i=0;i<5;i++) {
    assert(sim.state.hazards.depth[70]>0);
    assert.deepEqual(sim.state.map.placements,[{kind:'tower',x:1000}]);
    sim.next();
  }
  assert.notDeepEqual(sim.state.map.starts,start);
  assert.deepEqual(sim.start(71,custom),start);
}

// The outermost column of a stamped pond can reach the muzzle at 2°.
const cliff=Array(1672/4).fill(736);
const custom={deployment:'balanced',battlefield:sim.field([],cliff)};
const positions=sim.start(71,custom), pond=positions[1]-136;
cliff[pond/4]=332;
custom.battlefield=sim.field([{kind:'water',x:pond}],cliff);
assert.deepEqual(sim.start(71,custom),positions);
assert(sim.state.hazards.depth[pond/4]>0);
assert(sim.muzzleClear(1));

// Detect correlated first samples from accidentally using adjacent RNG salts.
const seen=new Set(), offsets=[];
for(let seed=1;seed<=60;seed++) {
  const [a,b]=sim.start(seed,{deployment:'balanced'});
  assert.equal(a+b,1672);
  seen.add(a);
  const [x,y]=sim.start(seed,{deployment:'random'});
  offsets.push(x+y-1672);
}
assert(seen.size>25);
assert(offsets.some(d=>d>150) && offsets.some(d=>d< -150));
console.log('Seeded tank placement, restarts, rooms, legacy rules and hand-drawn maps passed.');
