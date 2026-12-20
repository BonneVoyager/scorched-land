// Stable indices are shared by the rules bitmask, inventories and replays.
// Prices reward situational play. All utility effects cost one full shot.
const weapons = [
  {name:'HE Shell', family:'Strike', color:'#ffd32c', price:0, damage:45,radius:98,
    hint:'Reliable direct hit',detail:'Free and unlimited. Aim at the hull for full damage.'},
  {name:'Cluster', family:'Strike',color:'#ff8250',price:45,damage:17,radius:57,
    hint:'Five bomblets at apex',detail:'Splits at the top of the arc. Low arcs keep the spread tight.'},
  {name:'Quake', family:'Terrain',color:'#f9ba44',price:60,damage:30,radius:150,
    hint:'Collapse a platform',detail:'Excavates a wide crater. Aim just below the tracks to cause a fall.'},
  {name:'Salvo', family:'Strike',color:'#65dafa',price:65,damage:21,radius:64,
    hint:'Three launch angles',detail:'Fires a tight fan from the muzzle. Strip a guard with the first hit.'},
  {name:'Bounce', family:'Strike',color:'#a9ec5d',price:50,damage:48,radius:86,
    hint:'Two ricochets',detail:'Bank off slopes twice. A direct hull hit detonates immediately.'},
  {name:'Drill', family:'Terrain',color:'#c79bff',price:50,damage:40,radius:115,
    hint:'Burrow under cover',detail:'Cuts through a ridge before exploding. Good for buried gas and bunkers.'},
  {name:'Berm', family:'Terrain',color:'#df9960',price:35,damage:0,radius:96,
    hint:'Raise a dirt wall',detail:'Builds a breakable ridge to block flat shots or dam a stream.'},
  {name:'Paver', family:'Terrain',color:'#ffe9ad',price:30,damage:0,radius:168,
    hint:'Fill a gap or ramp',detail:'Fills low ground between two banks. Drive over the road for 35% less fuel.'},
  {name:'Roller', family:'Strike',color:'#ff9f3c',price:45,damage:37,radius:78,
    hint:'Chase tanks downhill',detail:'Lands on a slope and follows the ground into cover. Aim uphill of a target.'},
  {name:'Harpoon', family:'Control',color:'#a3f6eb',price:35,damage:18,radius:50,
    hint:'Pull a tank or crate',detail:'Drag a tank off a ledge or reel a supply crate across a gap.'},
  {name:'Frost', family:'Terrain',color:'#9deeff',price:40,damage:0,radius:154,
    hint:'Freeze pools and mines',detail:'Freeze water, cool lava to stone and put mines to sleep until the ice breaks.'},
  {name:'Magma', family:'Control',color:'#ff5f32',price:35,damage:0,radius:68,
    hint:'Deny low ground',detail:'Pour lava down the slope. Tanks in it take damage each turn. Water quenches it.'},
  {name:'Deluge', family:'Control',color:'#5eb4ff',price:35,damage:0,radius:80,
    hint:'Flood a valley',detail:'Douse lava or flood a route to double fuel costs and set up an Arc shot.'},
  {name:'Arc', family:'Strike',color:'#fff987',price:50,damage:34,radius:56,
    hint:'Electrify one pool',detail:'Shock tanks and trigger mines through connected water. Dry hits deal 12 damage.'},
  {name:'EMP', family:'Control',color:'#df94ff',price:40,damage:0,radius:168,
    hint:'Disable equipment',detail:'Jams class powers, gear and abilities this round. Clears shields and nearby mines.'},
  {name:'Shockwave', family:'Control',color:'#ff95bd',price:35,damage:6,radius:200,
    hint:'Push tanks off ledges',detail:'Push tanks and crates away. Break frozen pools without digging a crater.'},
  {name:'Mine', family:'Utility',color:'#fb654f',price:35,damage:41,radius:106,
    hint:'Trap a route',detail:'Arms next turn. Drive near it and lose the rest of your turn. EMP clears it safely.'},
  {name:'Blink', family:'Utility',color:'#75f3b5',price:60,damage:0,radius:0,
    hint:'Move to impact',detail:'Teleport to the nearest unoccupied landing spot. Avoid lava and live mines.'}
];

function onSurface(x,r,visit) {
  const first=Math.max(0,Math.ceil((x-r)/CELL)), last=Math.min(game.land.length-1,Math.floor((x+r)/CELL));
  for(let i=first;i<=last;i++) if(!fixedColumn(i)) visit(i,(i*CELL-x)/r);
}

// The height field never contains an overhang. Raised ground displaces
// liquid onto the new surface before the normal downhill flow runs.
function buildSurface(x,r,index) {
  const h=game.hazards;
  const left=ground(x-r), right=ground(x+r);
  onSurface(x,r,(i,u)=>{
    const y=game.land[i], depth=h.depth[i];
    let top=y, kind, frozen=0;
    if(index===6) {
      kind='soil';
      top=y-116*(1-u*u)**2;
    } else if(index===7) {
      kind='road';
      top=Math.min(y,left+(right-left)*(u+1)/2)-4;
      top=Math.max(y-190,top);
    } else {
      kind=depth<0?'rock':'ice';
      frozen=Math.max(0,depth);
      top=y-Math.max(8,Math.abs(depth));
    }
    top=Math.max(144,CELL*Math.round(top/CELL));
    if(top>=y) return;
    if(index===10) h.depth[i]=0;
    const prev=h.cover[i];
    // Keep the underlying road or earthwork when a coating melts away.
    h.cover[i]=prev?.kind===kind ? {...prev,frozen:frozen+prev.frozen} :
      {kind,bottom:y,frozen,under:prev};
    game.land[i]=top;
    h.loose[i]=0;
    game.scars[i]=game.time;
  });
  checkSources();
  h.steps=48;
  game.revision++;
}

function connectedWater(from) {
  const {depth}=game.hazards;
  if(from<0 || depth[from]<2) return null;
  let lo=from,hi=from;
  while(lo>0 && depth[lo-1]>=2) lo--;
  while(hi<depth.length-1 && depth[hi+1]>=2) hi++;
  return [lo,hi];
}

// Shatter load-bearing ice, keeping the slick coating on dry slopes.
// erodeCover returns the exact frozen volume and exposes the layer below.
function shatterPool(x,y,r,owner) {
  let broken=false;
  const h=game.hazards;
  onSurface(x,r,i=>{
    const ice=h.cover[i];
    if(ice?.kind!=='ice' || !ice.frozen || Math.hypot(i*CELL-x,game.land[i]-y)>r) return;
    erodeCover(i,game.land[i],ice.bottom);
    game.land[i]=ice.bottom;
    game.scars[i]=game.time;
    broken=true;
  });
  if(!broken) return;
  h.steps=48;
  game.revision++;
  checkSources();
  battleNotice(x,y-95,'ICE BREAK','#b0faff',owner);
}

function conduct(p,direct,pulse) {
  // A direct hit conducts through the tracks. A miss must land in the
  // water itself. A nearby puddle behind a dry sill is a separate circuit.
  const i=clamp(Math.floor(p.x/CELL),0,game.land.length-1);
  const from=direct?poolContact('water',direct.x,direct.y):
    p.y>=ground(p.x)-game.hazards.depth[i]?i:-1;
  pulse.pool=connectedWater(from);
  let chained=false;
  for(const t of game.tanks) {
    if(!t.health || !canHit(t,p.owner)) continue;
    const connected=pulse.pool && poolContact('water',t.x,t.y,...pulse.pool)>=0;
    if(connected) {
      dealDamage(t,weapons[13].damage,'arc',p.owner);
      if(t.team!==game.tanks[p.owner]?.team) chained=true;
    }
    else if(t===direct || Math.hypot(t.x-p.x,t.y-24-p.y)<pulse.r) dealDamage(t,12,'arc',p.owner);
  }
  // Follow the original pool, even if the first blast opens a spillway.
  // A dry sill or an ice plug separates the circuits.
  if(!pulse.pool) return;
  const [lo,hi]=pulse.pool;
  const mines=game.hazards.mines.filter(m=>!m.spent && !isIcy(m.x) && m.x>=lo*CELL && m.x<(hi+1)*CELL);
  for(const mine of mines) detonateMine(mine);
  if(mines.length || chained) battleNotice(p.x,p.y-108,mines.length?'CHAIN FUSE':'CONDUCTION','#fff987',p.owner);
}

function blink(p,pulse) {
  const t=game.tanks[p.owner??game.active];
  if(!t?.health) return;
  for(let d=0;d<=220;d+=CELL) for(const sign of [1,-1]) {
    const x=clamp(Math.round(p.x+d*sign),54,fieldWidth()-54);
    if(bellColumn(Math.floor(x/CELL)) || game.tanks.some(other=>other!==t && other.health && Math.abs(other.x-x)<115)) continue;
    const floor=support(x);
    if(Math.abs(floor-ground(x-34))>52 || Math.abs(floor-ground(x+34))>52) continue;
    pulse.from={x:t.x,y:t.y};
    pulse.x=t.x=x;
    clearWrecksAt(x);
    pulse.y=t.y=floor;
    t.slide=t.fall=0;
    t.chuteOpen=false;
    t.dropFrom=null;
    return;
  }
  pulse.missed=true;
}

function tacticalImpact(p,direct) {
  const {hazards:h}=game, w=weapons[p.weapon];
  // Only Arc and EMP can discharge in midair against a solid boundary.
  if(!direct && p.y<ground(p.x) && p.weapon!==13 && p.weapon!==14) {
    emit('muzzle',p.x,p.y,Math.atan2(-p.vy,-p.vx));
    emit('sound','aim');
    return true;
  }
  const pulse={x:p.x,y:p.y,at:game.time,index:p.weapon,r:w.radius};
  switch(p.weapon) {
    case 6: case 7:
      buildSurface(p.x,w.radius,p.weapon);
      break;
    case 10: {
      const live=h.mines.filter(m=>!m.spent && !isIcy(m.x));
      buildSurface(p.x,w.radius,p.weapon);
      if(live.some(m=>isIcy(m.x))) battleNotice(p.x,p.y-86,'MINE FROZEN','#bcfaff',p.owner);
      break;
    }
    case 11: case 12: {
      const sign=p.weapon===11?-1:1;
      let melted=false;
      // Weapon payloads work even on maps with no natural springs.
      onSurface(p.x,w.radius,(i,u)=>{
        const amount=Math.round((1-u*u)*(sign<0?35:51));
        if(sign<0 && amount && materialAt(i)==='ice') {
          const ice=h.cover[i];
          game.land[i]=ice.bottom;
          h.depth[i]+=ice.frozen;
          h.cover[i]=ice.under;
          game.scars[i]=game.time;
          melted=true;
        }
        h.depth[i]+=sign*amount;
      });
      if(melted) {
        game.revision++;
        checkSources();
      }
      h.steps=48;
      break;
    }
    case 13:
      conduct(p,direct,pulse);
      break;
    case 14: {
      for(const t of game.tanks) {
        if(!t.health || !canHit(t,p.owner) || Math.hypot(t.x-p.x,t.y-24-p.y)>w.radius) continue;
        t.shield=0;
        t.gear=-1;
        t.chute=t.reflect=t.deflect=t.anchored=t.boosted=false;
        t.used=true;
        t.disabled=true;
      }
      const removed=h.mines.filter(m=>!m.spent && Math.hypot(m.x-p.x,m.y-p.y)<=w.radius);
      h.mines=h.mines.filter(m=>!removed.includes(m));
      const row=game.stats[p.owner??game.active];
      if(row) row.disarmed+=removed.length;
      break;
    }
    case 16:
      h.mines.push({x:p.x,y:ground(p.x),owner:p.owner??game.active,turn:game.turn,spent:false,
        parked:game.tanks.map(t=>t.x)});
      break;
    case 17:
      blink(p,pulse);
      break;
    default: return false;
  }
  h.pulse=pulse;
  environmentalPayload(p,pulse);
  emit('sound','tactical',p.weapon);
  return true;
}

function detonateMine(mine) {
  if(mine.spent) return;
  mine.spent=true;
  const w=weapons[16];
  explode(mine.x,mine.y,w.radius,w.damage,null,'',mine.owner);
}
function tickTactics() {
  const h=game.hazards;
  if(!h.mines.length) return;
  for(const mine of h.mines) {
    if(mine.spent) continue;
    mine.y=ground(mine.x);
    if(mine.turn===game.turn || isIcy(mine.x)) continue;
    // A mine under a stationary tank threatens its next move. It must
    // never detonate on the unrelated player whose turn starts next.
    const victim=game.tanks.find(t=>t.health && canHit(t,mine.owner) &&
      (game.phase!=='aim' || t===current()) && t.x!==mine.parked[t.seat] &&
      Math.hypot(t.x-mine.x,t.y-mine.y)<64);
    for(const t of game.tanks) mine.parked[t.seat]=t.x;
    if(!victim) continue;
    detonateMine(mine);
    if(game.phase==='aim') {
      game.charge=null;
      game.drive=0;
      game.phase='settle';
      game.delay=1.22;
    }
  }
  if(h.mines.some(m=>m.spent)) h.mines=h.mines.filter(m=>!m.spent);
}
