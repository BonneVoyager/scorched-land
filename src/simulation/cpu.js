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
    if(game.rules.objective==='hill' && Math.abs(p.x-game.objective.x)<=game.objective.radius) return distance-fieldWidth();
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

// Include follow-up turns in the solver's longest power band. Maximum
// drag and gravity can keep a target out of reach even after advancing.
const distantDuel=(t,target)=>fieldWidth()>W && Math.abs(target.x-t.x)>=850;

// Check the actual impact before spending a Blink on a shot that falls
// far short. Reject any site where Blink would have to search for a pad.
function safeBlink(t,target,angle,power) {
  if(!t.ammo[17] || t.boss || game.rules.objective!=='classic') return false;
  if(game.rules.turnSeconds && remainingTicks()<chargeTicks()+.6*TICK_RATE) return false;
  const p=launch(t,angle,power);
  for(let i=0;i<960;i++) {
    if(stepBallistic(p)) return false;
    if(game.tanks.some(u=>u.health && u!==t && Math.abs(u.x-p.x)<46 && p.y>u.y-50 && p.y<u.y+2)) return false;
    if(p.y<ground(p.x)) continue;
    const x=Math.round(p.x), y=support(x);
    if((x-t.x)*t.dir<400 || (target.x-x)*t.dir<280 || bellColumn(Math.floor(x/CELL))) return false;
    if(game.tanks.some(u=>u.health && Math.abs(u.x-x)<150)) return false;
    if(Math.abs(y-ground(x-34))>24 || Math.abs(y-ground(x+34))>24) return false;
    if(hammerThreat(x,y) || touchesPool('water',x,y) || touchesPool('lava',x,y)) return false;
    if(game.hazards.mines.some(m=>Math.abs(m.x-x)<110)) return false;
    if(game.environment?.trees.some(tree=>tree.lit!==null && !tree.spent && Math.abs(tree.x-x)<90)) return false;
    const warning=game.environment?.forecast;
    return !warning || warning.remaining>1 || Math.abs(warning.x-x)>155;
  }
  return false;
}

function botWeapon(t,target,style,error,random) {
  if(style==='gambler') {
    const options=weapons.map((_,i)=>i).filter(i=>t.ammo[i] && !(i===17 && (t.boss || distantDuel(t,target))));
    return options[Math.floor(random()*options.length)];
  }
  const protectedHull=target.reflect || target.deflect;
  if(protectedHull && t.ammo[3]) return 3;
  if(target.boss) {
    if(target.health<=weapons[0].damage && error<18) return 0;
    if(target.health*2<=target.maxHealth && !target.disabled && t.ammo[14]) return 14;
  }
  if(style==='mixed' && game.turn<2) return 0;
  // Use the same pool connectivity and friendly fire rules as the shot.
  if((style==='engineer' || style==='mixed') && t.ammo[13]) {
    const pool=connectedWater(poolContact('water',target.x,target.y));
    if(pool && !game.tanks.some(other=>other.health && other.team===t.team &&
       canHit(other,t.seat) && poolContact('water',other.x,other.y,...pool)>=0)) return 13;
  }
  const braced=hasClass(target,2) && !target.unbraced;
  if(t.ammo[15] && !braced && game.rules.objective==='hill' &&
      Math.abs(target.x-game.objective.x)<=game.objective.radius) return 15;
  if(style==='engineer') {
    if(t.ammo[15] && !braced && isIcy(target.x)) return 15;
    // Invest a turn in flooding a basin only if the follow-up shot is stocked.
    if(t.ammo[12] && t.ammo[13] && !touchesPool('water',target.x,target.y) &&
       Math.max(ground(target.x-150),ground(target.x+150))<target.y-18) return 12;
    return [2,5,11,8].find(i=>t.ammo[i])??0;
  }
  if(error>170 && t.ammo[5]) return 5;
  if(style==='sniper') return (target.shield || protectedHull) && t.ammo[14]?14:0;
  if(style==='hunter') return [3,9,8,1].find(i=>t.ammo[i] && !(braced && i===9))??0;
  // Save limited ammunition when an accurate free hit should finish a tank.
  const lethal=Math.floor(weapons[0].damage*(target.gear===1?.8:1));
  if(!protectedHull && error<18 && target.health+target.shield<=lethal) return 0;
  // Aim control weapons at ground the opponent can actually be forced onto.
  const toward=Math.sign(t.x-target.x);
  const trap=x=>poolAt(x)==='lava' || (game.rules.fallDamage && !target.chute && support(x)-target.y>75);
  if(!braced && t.ammo[9] && trap(target.x+toward*140)) return 9;
  if(!braced && t.ammo[15] && (isIcy(target.x) || trap(target.x-toward*170))) return 15;
  const options=[0,1,2,3,4,5,8].filter(i=>t.ammo[i]);
  if(t.ammo[11] && !poolAt(target.x) && Math.max(ground(target.x-90),ground(target.x+90))<target.y)
    options.push(11);
  if(t.ammo[16] && target.fuel && !hasClass(target,1) && !game.hazards.mines.some(m=>Math.abs(m.x-target.x)<120))
    options.push(16);
  return options[Math.floor(random()*options.length)];
}

function planTurn(canAdvance=false) {
  const random=turnRandom(721), style=botStyle(game.active);
  const t=current(), target=botTarget(style);
  t.dir=target.x<t.x?-1:1;
  const obstacles=game.tanks.filter(p=>p.health && p!==t && p!==target && canHit(p));
  const distance=Math.abs(target.x-t.x);
  const distant=distantDuel(t,target);
  // A mixed pilot can range the first reply using the previous shot in
  // unchanged wind. Hidden volley orders and rerolled winds give no hint.
  const observed=game.turn===1 && target.lastPower && game.rules.wind!=='shot' && game.rules.objective!=='volley';
  const spread={sniper:26,engineer:85,hunter:68,gambler:300,mixed:observed?110:game.turn<3?325:185};
  const aimX=target.x+(random()-.5)*Math.min(spread[style],distance*.65);
  const plumes=game.hazards.vents.some(v=>v.active);
  const {drag,walls,ceiling}=game.rules;
  const feature=game.hazards.feature;
  const stepped=plumes || game.environment?.flow || drag>0 || walls!=='open' || ceiling!=='open' ||
    feature?.kind==='forge' || feature?.kind==='pinball';
  const budget={steps:32000};
  let angle=plumes?20+Math.floor(random()*23):40+Math.floor(random()*17);
  if(style==='hunter') angle=24;
  if(style==='gambler') angle=50+Math.floor(random()*28);
  let power=76, best=Infinity;
  const minPower=distance<500?8:distance<850?20:36;
  const elevations=[angle,38,33,49,56,60,64,68,24,15,76];
  if(distant) elevations.splice(1,0,43,30);
  // A low arc can thread the hammer opening. A tall arc can clear the press.
  if(feature?.kind==='forge') elevations.unshift(15,10,19,66,73);
  for(const elevation of elevations) {
    const tryPower=n=>{
      // Very short charges can skip individual percentages at 120 Hz.
      if(chargePower(Math.ceil((n-5)*chargeTicks()/95))!==n) return;
      const p=launch(t,elevation,n);
      const error=stepped?traceError(p,aimX,target.y-25,obstacles,budget):
        arcError(p,aimX,target,obstacles,best);
      if(error<best) { best=error; power=n; angle=elevation; }
    };
    // At long range the most useful shots are near full charge. Stepping
    // upwards from 36 in threes would also miss 100 on the coarse pass.
    if(distant && stepped) {
      for(let n=100;n>=minPower && budget.steps;n-=3) tryPower(n);
    } else for(let n=minPower;n<=100 && budget.steps;n+=stepped?3:1) tryPower(n);
    if(stepped && angle===elevation) {
      const center=power;
      for(let n=Math.max(minPower,center-2);n<=Math.min(100,center+2) && budget.steps;n++) tryPower(n);
    }
    if(best<18 || !budget.steps) break;
  }
  // Subtract the pilot's deliberate aim offset before spending fuel.
  // The second plan after driving cannot request another move.
  const shortfall=best-(aimX-target.x)*t.dir;
  if(distant && best>40 && shortfall>64 && canAdvance) {
    const travel=clamp(shortfall/chassis[t.chassis].speed,.5,game.rules.turnSeconds?1:1.6);
    game.plan={travel,dir:t.dir,style,target:target.seat};
    return;
  }
  game.plan={start:game.clock,angle,power,startAngle:t.angle,style,target:target.seat};
  t.weapon=distant && shortfall>350 && safeBlink(t,target,angle,power)?17:botWeapon(t,target,style,best,random);
}

function cpuShop(seat=1) {
  if(!shopOpen(game.rules)) return;
  const p=game.players[seat], style=botStyle(seat), random=turnRandom(1441+seat);
  // Replace exhausted payloads before buying duplicates. A conservative
  // pilot should not keep stocking a teleport it will never launch.
  const preferred={
    sniper:[14,5,3], engineer:[2,13,12,15,5,11,8,3], hunter:[3,9,8,1,5],
    mixed:[2,3,4,5,1,8,9,15,16,11,13], gambler:weapons.map((_,i)=>i).slice(1)
  }[style];
  if(game.rules.objective==='boss' && !preferred.includes(14)) preferred.unshift(14);
  if(game.rules.objective==='hill' && !preferred.includes(15)) preferred.unshift(15);
  for(;;) {
    const choices=preferred.filter(i=>allowedWeapon(game.rules,i) && p.ammo[i]<3 && p.credits>=weapons[i].price);
    if(!choices.length) break;
    const i=style==='gambler'?choices[Math.floor(random()*choices.length)]:
      choices.reduce((best,n)=>p.ammo[n]<p.ammo[best]?n:best);
    if(!changeStock(p,i,1)) break;
  }
}

function prepareCPU() {
  const t=current(), rand=turnRandom(351), style=botStyle(game.active);
  if(!t.used && (t.health<t.maxHealth-15 || t.ability!==0)) useAbility();
  const lava=touchesPool('lava',t.x,t.y), target=botTarget(style);
  const timeToDrive=!game.rules.turnSeconds || remainingTicks()>chargeTicks()+1.6*TICK_RATE;
  if(timeToDrive && t.fuel>10 && hammerThreat(t.x,t.y)) {
    const press=game.hazards.feature;
    const dir=Math.sign(t.x-press.x) || -t.dir;
    const travel=Math.min(game.rules.turnSeconds?1:2,(press.radius+60-Math.abs(t.x-press.x))/chassis[t.chassis].speed);
    game.plan={travel,dir,style,target:target.seat};
    return;
  }
  if(game.rules.objective==='hill' && game.objective && planHillMove(t,style,target,timeToDrive)) return;
  const warning=game.environment?.forecast;
  if(timeToDrive && t.fuel>10 && warning?.remaining===1 && warning.kind!=='current' && Math.abs(t.x-warning.x)<80) {
    const dir=Math.sign(t.x-warning.x) || t.dir;
    game.plan={travel:.9,dir,style,target:target.seat};
    return;
  }
  const approach=style==='hunter' && Math.abs(target.x-t.x)>300;
  if(distantDuel(t,target) && !lava && !approach) return planTurn(timeToDrive && t.fuel>10);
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
    const mined=!hasClass(t,1) && game.hazards.mines.some(m=>canHit(t,m.owner) &&
      Math.hypot(m.x-ahead,m.y-support(ahead))<84);
    if(mined || (!touchesPool('lava',t.x,t.y) && touchesPool('lava',ahead,support(ahead)))) {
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
