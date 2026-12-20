// Drop cadence counts resolved turns (a whole volley in simultaneous mode).
// The seed stream is independent of wind, terrain, loot collection and bots.
const SUPPLY_REACH=64, SUPPLY_HEIGHT=48;
function supplyTurn() {
  const r=game.rules;
  if(r.supplies==='off') return;
  const cycle=game.objective.kind==='volley'?game.objective.cycle-1:game.turn;
  const every=r.supplies==='frequent'?2:3;
  if(cycle%every) return;
  const random=turnRandom(77613,game.map.seed,cycle);
  const width=fieldWidth(), boxes=game.supplies;
  const living=game.tanks.filter(t=>t.health).map(t=>t.x).sort((a,b)=>a-b);
  if(living.length<2) return;
  // Choose a contested gap. The opening drop is near its midpoint, later
  // drops alternate banks so they remain reachable on very wide boards.
  const gaps=living.slice(1).map((right,i)=>[living[i],right]).filter(([a,b])=>b-a>=240);
  const [a,b]=gaps.length?gaps[Math.floor(random()*gaps.length)]:[60,width-60];
  const half=(b-a)/2;
  const fromLeft=(cycle/every+game.round)%2===0;
  const distance=cycle?Math.min(half,170+random()*84):half;
  const goal=fromLeft?a+distance:b-distance;
  let x, best=Infinity;
  for(let px=80;px<=width-80;px+=CELL) {
    const score=Math.abs(px-goal);
    if(score>=best || living.some(tx=>Math.abs(tx-px)<118) || boxes.some(c=>Math.abs(c.x-px)<110)) continue;
    if(fixedColumn(px/CELL) || game.wrecks.some(w=>Math.abs(w.x-px)<84) || touchesPool('lava',px,support(px)) ||
       Math.abs(ground(px-18)-ground(px+18))>36 || Math.abs(px-game.map.flag)<48) continue;
    best=score;
    x=px;
  }
  if(x===undefined) return;
  const ammo=weapons.map((_,i)=>i).filter(i=>i && allowedWeapon(r,i) && r.ammunition==='limited');
  const kinds=['repair'];
  if(r.fuel) kinds.push('fuel');
  if(ammo.length) kinds.push('ammo');
  const kind=kinds[(cycle/every+Math.floor(turnRandom(77614,game.map.seed,0)()*kinds.length))%kinds.length];
  const weapon=kind==='ammo'?ammo[Math.floor(random()*ammo.length)]:0;
  if(boxes.length>=3) boxes.shift();
  const y=Math.max(68,support(x)-310);
  boxes.push({x,y,kind,weapon,at:game.time,airborne:true});
}

function supplyUseful(c,t) {
  if(!t.health || t.boss) return false;
  if(c.kind==='repair') return t.health<t.maxHealth;
  if(c.kind==='fuel') return game.rules.fuel>0 && t.fuel<tankStats(t,game.rules).fuel+120;
  return t.ammo[c.weapon]>=0 && t.ammo[c.weapon]<9;
}

function takeSupply(c,t) {
  let label;
  if(c.kind==='repair') {
    const gain=Math.min(25,t.maxHealth-t.health);
    t.health+=gain;
    label='+'+gain+' HP';
  } else if(c.kind==='fuel') {
    const gain=Math.min(120,tankStats(t,game.rules).fuel+120-t.fuel);
    t.fuel+=gain;
    label='+'+Math.ceil(gain)+' FUEL';
  } else {
    t.ammo[c.weapon]++;
    label='+1 '+weapons[c.weapon].name.toUpperCase();
  }
  game.stats[t.seat].crates++;
  battleNotice(t.x,t.y-(game.tanks.length>2?180:110),label,'#adffbe');
  emit('sound','select');
}

function tickSupplies(dt) {
  if(game.notices.length && game.time-game.notices[0].at>1.55) game.notices.shift();
  if(!game.supplies.length) return;
  for(let i=game.supplies.length-1;i>=0;i--) {
    const c=game.supplies[i], floor=support(c.x);
    c.y=Math.min(floor,c.y+(c.airborne?285:600)*dt);
    if(c.y<floor) continue;
    c.airborne=false;
    if(touchesPool('lava',c.x,c.y)) {
      game.supplies.splice(i,1);
      continue;
    }
    const tank=game.tanks.find(t=>!t.fall && Math.abs(t.x-c.x)<=SUPPLY_REACH &&
      Math.abs(t.y-c.y)<SUPPLY_HEIGHT && supplyUseful(c,t));
    if(!tank) continue;
    takeSupply(c,tank);
    game.supplies.splice(i,1);
  }
}

// A Harpoon retrieves loot even across a gorge. Shockwave can push a
// crate out of reach, while a conventional blast destroys it outright.
function interactWithSupplies(x,y,r,cause,owner) {
  for(let i=game.supplies.length-1;i>=0;i--) {
    const c=game.supplies[i];
    if(Math.hypot(c.x-x,c.y-16-y)>r+12) continue;
    if((cause==='harpoon' && game.tanks[owner]?.health) || cause==='shockwave') {
      const pull=cause==='harpoon';
      const target=pull?game.tanks[owner].x:c.x+(Math.sign(c.x-x)||1)*225;
      c.from=c.x;
      c.shift=game.time;
      c.x=clamp(target,32,fieldWidth()-32);
      c.y=Math.max(60,Math.min(c.y,support(c.x))-112);
      c.airborne=true;
      battleNotice(c.x,c.y-40,pull?'REELED IN':'PUSHED',pull?'#9cf6ed':'#ffb0dd',owner);
    } else {
      game.supplies.splice(i,1);
      battleNotice(c.x,c.y-50,'CRATE LOST','#ff9965');
    }
  }
}
