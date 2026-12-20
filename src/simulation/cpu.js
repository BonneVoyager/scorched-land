const botStyles=['sniper','engineer','hunter','gambler'];
function botStyle(seat) {
  const {seats,personality}=game.rules;
  // Preserve the familiar all-round opponent in a two-tank duel.
  return personality==='mixed' && seats>2 ? botStyles[(seat-1)%botStyles.length] : personality;
}

function botTarget(style) {
  const t=current(), enemies=game.tanks.filter(p=>p.health && p.team!==t.team);
  if(style==='gambler') return enemies[Math.floor(turnRandom(2129)()*enemies.length)];
  function rank(p) {
    const distance=Math.abs(p.x-t.x);
    if(style==='sniper') return p.health+p.shield+distance*.015;
    if(style==='engineer') return p.y+distance*.08; // undermine a high perch
    return distance;
  }
  return enemies.reduce((best,p)=>rank(p)<rank(best)?p:best);
}

// A closed-form parabola cannot see plumes, drag or bouncing boundaries.
// Cap the work per turn even for custom maps with very long return arcs.
function traceError(p,x,y,obstacles,budget) {
  let closest=Infinity;
  for(let i=0;i<960 && budget.steps>0 && p.y<ground(p.x);i++) {
    budget.steps--;
    const d=(p.x-x)**2+(p.y-y)**2;
    if(d<closest) closest=d;
    if(i%2===0) for(const t of obstacles) {
      if(Math.abs(p.x-t.x)<46 && p.y>t.y-50 && p.y<t.y+2) {
        return Math.sqrt(closest)+(t.team===current().team?180:0);
      }
    }
    if(stepBallistic(p)) break;
  }
  return Math.sqrt(closest);
}

function arcError(p,aimX,target,obstacles,best) {
  const g=gravity(), det=p.vy*p.vy+2*g*(target.y-25-p.y);
  if(det<0) return Infinity;
  const time=(Math.sqrt(det)-p.vy)/g;
  const error=Math.abs(p.x+p.vx*time+p.ax*time*time/2-aimX);
  if(error>=best) return error;
  const dir=current().dir;
  for(let s=0;s<time;s+=.04) {
    const x=p.x+p.vx*s+p.ax*s*s/2;
    if(dir*(target.x-x)<70) break;
    const y=p.y+p.vy*s+g*s*s/2;
    if(y>=ground(x)) return error+Math.abs(x-target.x);
    for(const t of obstacles) {
      if(Math.abs(x-t.x)<46 && y>t.y-50 && y<t.y+2) {
        return error+Math.abs(x-target.x)+(t.team===current().team?180:0);
      }
    }
  }
  return error;
}

function botWeapon(t,target,style,error,random) {
  if(style==='mixed' && game.turn<2) return 0;
  const protectedHull=target.reflect || target.deflect;
  if(style!=='gambler' && protectedHull && t.ammo[3]) return 3;
  // Use the same pool connectivity and friendly fire rules as the shot.
  if((style==='engineer' || style==='mixed') && t.ammo[13]) {
    const pool=connectedWater(poolContact('water',target.x,target.y));
    if(pool && !game.tanks.some(other=>other.health && other.team===t.team &&
       canHit(other,t.seat) && poolContact('water',other.x,other.y,...pool)>=0)) return 13;
  }
  if(style==='engineer') {
    if(t.ammo[15] && isIcy(target.x)) return 15;
    // Invest a turn in flooding a basin only if the follow-up shot is stocked.
    if(t.ammo[12] && t.ammo[13] && !touchesPool('water',target.x,target.y) &&
       Math.max(ground(target.x-150),ground(target.x+150))<target.y-18) return 12;
    return [2,15,5,11,8].find(i=>t.ammo[i])??0;
  }
  if(error>170 && t.ammo[5]) return 5;
  if(style==='sniper') return (target.shield || protectedHull) && t.ammo[14]?14:0;
  if(style==='hunter') return [3,9,8,1].find(i=>t.ammo[i])??0;
  // An enemy hull is a poor aim point for a road, a wall or a teleport.
  const options=(style==='gambler'?weapons.map((_,i)=>i):[0,1,2,3,4,5,8,9,11,15,16]).filter(i=>t.ammo[i]);
  return options[Math.floor(random()*options.length)];
}

function planTurn() {
  const random=turnRandom(721), style=botStyle(game.active);
  const t=current(), target=botTarget(style);
  t.dir=target.x<t.x?-1:1;
  const obstacles=game.tanks.filter(p=>p.health && p!==t && p!==target && canHit(p));
  const distance=Math.abs(target.x-t.x);
  const spread={sniper:26,engineer:85,hunter:68,gambler:300,mixed:game.turn<3?325:185};
  const aimX=target.x+(random()-.5)*Math.min(spread[style],distance*.65);
  const plumes=game.hazards.vents.some(v=>v.active);
  const {drag,walls,ceiling}=game.rules;
  const stepped=plumes || drag>0 || walls!=='open' || ceiling!=='open';
  const budget={steps:32000};
  let angle=plumes?20+Math.floor(random()*23):40+Math.floor(random()*17);
  if(style==='hunter') angle=24;
  if(style==='gambler') angle=50+Math.floor(random()*28);
  let power=76, best=Infinity;
  const minPower=distance<500?8:distance<850?20:36;
  const elevations=[angle,38,33,49,56,60,64,68,24,15,76];
  for(const elevation of elevations) {
    const tryPower=n=>{
      // Very short charges can skip individual percentages at 120 Hz.
      if(chargePower(Math.ceil((n-5)*chargeTicks()/95))!==n) return;
      const p=launch(t,elevation,n);
      const error=stepped?traceError(p,aimX,target.y-25,obstacles,budget):
        arcError(p,aimX,target,obstacles,best);
      if(error<best) { best=error; power=n; angle=elevation; }
    };
    for(let n=minPower;n<=100 && budget.steps;n+=stepped?3:1) tryPower(n);
    if(stepped && angle===elevation) {
      const center=power;
      for(let n=Math.max(minPower,center-2);n<=Math.min(100,center+2) && budget.steps;n++) tryPower(n);
    }
    if(best<18 || !budget.steps) break;
  }
  game.plan={start:game.clock,angle,power,startAngle:t.angle,style,target:target.seat};
  t.weapon=botWeapon(t,target,style,best,random);
}

function cpuShop(seat=1) {
  if(!shopOpen(game.rules)) return;
  const p=game.players[seat], random=turnRandom(1441+seat);
  const preferred={sniper:[14,5],engineer:[2,15,13,5],hunter:[3,9,8]}[botStyle(seat)];
  for(;;) {
    const choices=weapons.map((_,i)=>i).filter(i=>i>0 && allowedWeapon(game.rules,i) &&
      p.ammo[i]<3 && p.credits>=weapons[i].price);
    if(!choices.length) break;
    const i=preferred?.find(i=>choices.includes(i))??choices[Math.floor(random()*choices.length)];
    if(!changeStock(p,i,1)) break;
  }
}

function prepareCPU() {
  const t=current(), rand=turnRandom(351), style=botStyle(game.active);
  if(!t.used && (t.health<t.maxHealth-15 || t.ability!==0)) useAbility();
  const lava=touchesPool('lava',t.x,t.y), target=botTarget(style);
  const timeToDrive=!game.rules.turnSeconds || remainingTicks()>chargeTicks()+1.6*TICK_RATE;
  const approach=style==='hunter' && Math.abs(target.x-t.x)>300;
  const reposition=style!=='sniper' && (game.turn>1 || game.wind>9);
  if(timeToDrive && t.fuel>10 && (lava || approach || reposition)) {
    const toward=target.x<t.x?-1:1;
    const travel=lava ? 1 : approach ? .65 : .32+rand()*.45;
    const dir=approach || rand()<.8?toward:-toward;
    game.plan={travel,dir,style,target:target.seat};
  } else planTurn();
}
function stepCPU(dt,expired) {
  const a=game.plan, t=current();
  if(t.fall || t.slide) return;
  if(a.travel) {
    // Avoid parking in lava if a clear firing position is available.
    const ahead=t.x+a.dir*20;
    if(!touchesPool('lava',t.x,t.y) && touchesPool('lava',ahead,support(ahead))) {
      planTurn();
      return;
    }
    a.travel-=dt;
    if(a.travel<=0 || !driveTank(a.dir,dt)) planTurn();
    return;
  }
  const aimTime=game.rules.turnSeconds?Math.min(.6,game.rules.turnSeconds*.15):.6;
  const elapsed=game.clock-a.start, aimTicks=Math.round(aimTime*TICK_RATE);
  t.angle=Math.round(a.startAngle+(a.angle-a.startAngle)*Math.min(1,elapsed/aimTicks));
  if(elapsed<aimTicks) return;
  t.power=chargePower(elapsed-aimTicks);
  if(t.power>=a.power || expired) fire();
}
