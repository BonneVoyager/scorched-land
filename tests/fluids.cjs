const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');

const engine=require('../src/simulation/source.cjs');
const {start,crater,hit,settle,breach,step}=vm.runInNewContext(engine+`
({
  start(seed,settings) {
    game.cpu=false;
    resetGame(seed,undefined,'',settings);
    return game;
  },
  crater(i,r) { onCrater(i*CELL,game.land[i],r); },
  hit(x) { explode(x,ground(x),weapons[0].radius,weapons[0].damage); },
  breach() {
    Object.assign(current(),{angle:30,power:20});
    fire();
    for(let i=0;i<1200 && !game.hazards.reservoirs[0].broken;i++) tick();
  },
  step() {tick();tick();},
  settle() {
    game.phase='settle';
    for(let delay=1.22;delay>0;delay-=STEP) {
      game.time+=STEP;
      stepHazards(STEP);
    }
  }
})
`,{structuredClone});

const volume=depth=>depth.reduce((total,d)=>total+d,0);

// Keep both springs enabled and buried outside the hand-built test basins.
// Larger terrain coordinates are lower. Each column spans four pixels.
function fixture() {
  const {land,hazards:{depth}}=start(0,{gas:false,slides:false});
  land.fill(360);
  depth.fill(0);
  return {land,depth};
}

function drain({land,depth},center,radius) {
  const before=land.slice(), total=volume(depth);
  crater(center,radius);
  settle();
  assert.deepEqual(land,before,'slides are disabled');
  assert.equal(volume(depth),total,'signed fluid volume changed');
}

// Permit one pixel of rounding on a discretized free surface.
function checkPool(depth,first,count,expected) {
  for(let i=first;i<first+count;i++) {
    assert(Math.abs(depth[i]-expected)<=1,
      'expected depth '+expected+' at column '+i+', got '+depth[i]);
  }
}

test('High Mesa HE crater has no water left on a downhill slope after one turn',()=>{
  const {land,hazards:{depth}}=start(1,{gas:false,lava:false});
  hit(448);
  const total=volume(depth);
  assert(total>0);
  settle();
  assert.equal(volume(depth),total);
  let worst=0, column;
  for(let i=1;i<land.length-1;i++) {
    if(depth[i]<2) continue;
    const surface=land[i]-depth[i];
    for(const j of [i-1,i+1]) {
      const drop=land[j]-depth[j]-surface;
      if(drop>worst) { worst=drop; column=i; }
    }
  }
  assert(worst<=1,'water at column '+column+' could still drop '+worst+' px');
});

test('a water pocket drains down a steep stepped bank',()=>{
  const basin=fixture();
  const {land,depth}=basin;
  for(let i=0;i<16;i++) land[180+i]=400+16*i;
  depth.fill(40,180,188);
  land.fill(700,196,216);
  drain(basin,188,48);
  checkPool(depth,180,16,0);
  checkPool(depth,196,20,16);
});

for(const direction of [1,-1]) {
  test(direction>0?'water runs down a long slope':'lava runs down a mirrored slope',()=>{
    const basin=fixture();
    const {land,depth}=basin;
    const start=direction>0?140:277;
    for(let n=0;n<118;n++) {
      const i=start+n*direction;
      land[i]=400+2*n;
      if(n<20) depth[i]=16*direction;
    }
    const bottom=direction>0?258:140;
    land.fill(700,bottom,bottom+20);
    drain(basin,start+10*direction,70);
    checkPool(depth,bottom,20,16*direction);
    for(let n=0;n<118;n++) assert(Math.abs(depth[start+n*direction])<=1);
  });
}

test('a level lake drains across its floor into a fresh crater',()=>{
  const basin=fixture();
  const {land,depth}=basin;
  land.fill(560,150,270);
  depth.fill(10,150,270);
  land.fill(680,246,270);
  drain(basin,258,48);
  checkPool(depth,150,96,0);
  checkPool(depth,246,24,50);
});

test('a breached reservoir starts filling the lower basin promptly, without a final jump',()=>{
  const game=start(123,{world:'jungle',wind:'off'});
  const {depth,reservoirs}=game.hazards;
  const total=volume(depth), lower=()=>volume(depth.slice(132,278));
  const before=lower();
  breach();
  assert(reservoirs[0].broken);
  let prev=depth.slice(),last=lower(),peak=0;
  for(let frame=1;frame<=60;frame++) {
    step();
    assert.equal(volume(depth),total,'signed volume at frame '+frame);
    const now=lower();
    assert(now>=last,'water moved back uphill');
    peak=Math.max(peak,now-last);
    if(frame===24) assert(now>before+64,'still waiting for the first trickle after 400 ms');
    if(frame>40) assert.deepEqual(depth,prev,'fluid moved after the settling window');
    last=now;
    prev=depth.slice();
  }
  assert(last>before+400,'breach failed to drain');
  assert(peak<(last-before)/8,'too much water transferred in a single frame');
});

test('a new crater interrupts a draining lake without losing water',()=>{
  const game=start(0,{gas:false,slides:false,water:false,lava:false});
  const {land,hazards:{depth}}=game;
  land.fill(360);
  land.fill(560,150,270);
  depth.fill(10,150,270);
  land.fill(680,246,270);
  const total=volume(depth);
  crater(258,48);
  game.phase='settle';
  game.delay=1.22;
  for(let i=0;i<24;i++) step();
  const received=volume(depth.slice(246,270));
  assert(received>total/3 && received<total,'the lake should be draining gradually');
  land.fill(760,222,246);
  crater(234,48);
  settle();
  assert.equal(volume(depth),total);
  checkPool(depth,222,24,50);
  checkPool(depth,246,24,0);
});

for(const overflow of [false,true]) {
  test(overflow?'only excess water crosses the sill':'a dry sill separates two lakes',()=>{
    const basin=fixture();
    const {land,depth}=basin;
    land.fill(620,160,180);
    land.fill(600,180,184);
    land.fill(660,184,204);
    depth.fill(overflow?24:12,160,180);
    depth.fill(8,184,204);
    drain(basin,182,96);
    checkPool(depth,160,20,overflow?20:12);
    checkPool(depth,180,4,0);
    checkPool(depth,184,20,overflow?12:8);
  });
}

test('downhill water quenches lava in equal amounts',()=>{
  const basin=fixture();
  const {land,depth}=basin;
  land.fill(500,180,190);
  land.fill(600,190,200);
  depth.fill(24,180,190);
  depth.fill(-8,190,200);
  drain(basin,190,48);
  assert(depth.every(d=>d>=0),'unquenched lava in the lower basin');
  checkPool(depth,190,10,16);
});
