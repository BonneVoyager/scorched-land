// Standard maps keep the original SL1 format. SL2 names the size so a
// truncated ridge can never silently load as a smaller battlefield.
const stampKinds = ['water','lava','gas','tree','tower'];
const fieldMinY=332, fieldMaxY=736;
const fieldCodeLimit=1800; // 836 base-36 pairs, 24 stamps and the header

function encodeBattlefield({world,seed,ridge,stamps,mapSize='standard'}) {
  const pair=n=>n.toString(36).padStart(2,'0');
  const header=mapSize==='standard'?['SL1',world,seed]:['SL2',world,seed,mapSize];
  return [...header,ridge.map(y=>pair(y/CELL)).join(''),
    stamps.map(({kind,x})=>stampKinds.indexOf(kind)+pair(x/CELL)).join('')].join('.');
}

function decodeBattlefield(code) {
  if(typeof code!=='string' || code.length>fieldCodeLimit) return null;
  const [version,world,number,...data]=code.split('.');
  const mapSize=version==='SL1'?'standard':version==='SL2'?data.shift():null;
  if(!Object.hasOwn(mapSizes,mapSize)) return null;
  const width=mapSizes[mapSize], [columns,points]=data;
  if(!Object.hasOwn(WORLD_NAMES,world) || !/^[1-9]\d{0,5}$/.test(number) ||
      columns?.length!==2*width/CELL || !/^[a-z0-9]+$/.test(columns) || data.length!==2 ||
      points===undefined || points.length>72 || !/^(?:[0-4][a-z0-9]{2})*$/.test(points)) return null;
  const ridge=[];
  for(let i=0;i<columns.length;i+=2) {
    const y=CELL*parseInt(columns.slice(i,i+2),36);
    if(y<fieldMinY || y>fieldMaxY) return null;
    ridge.push(y);
  }
  const stamps=[];
  for(let i=0;i<points.length;i+=3) {
    const x=CELL*parseInt(points.slice(i+1,i+3),36);
    const kind=stampKinds[points[i]];
    if(!canStampField(world,stamps,[],kind,x,width)) return null;
    stamps.push({kind,x});
  }
  return {seed:Number(number),world,mapSize,ridge,stamps};
}

function validateBattlefield(code,world,mapSize) {
  const field=decodeBattlefield(code);
  return !!field && (world===undefined || field.world===world) &&
    (mapSize===undefined || field.mapSize===mapSize);
}

// Reserve enough space for each stamp to be placed without overwriting a
// previous stamp, the fixed bell or a firing platform. Extra seats can be
// added to a shared map. In this case only stamps under new pads are skipped.
function canStampField(world,stamps,tanks,kind,x,width=W) {
  const radius=k=>({tree:66,tower:64,water:48,lava:48,gas:32})[k];
  const r=radius(kind);
  const bell=world==='bell' && bellBounds(width);
  return x>=r && x<width-r && stamps.length<24 &&
    (!bell || x+r<bell.left || x-r>bell.right) &&
    (world!=='ocean' || kind!=='tower' || ventCenters(width).every(vent=>Math.abs(vent-x)>=70)) &&
    (world!=='forge' || kind!=='tower' || Math.abs(width/2-x)>anvilRadius(width)+r) &&
    tanks.every(t=>Math.abs(t.x-x)>r+84) &&
    stamps.every(s=>Math.abs(s.x-x)>r+radius(s.kind));
}

// Resample horizontally in map units. Height, brush widths and stamp sizes
// never scale. Keep both roofs lined up with the fixed edges of the bell.
function resizeBattlefield(field,mapSize) {
  if(!Object.hasOwn(mapSizes,mapSize)) return null;
  const {world,ridge}=field, width=mapSizes[mapSize], old=ridge.length*CELL;
  if(old===width) return field;
  const project=(x,from,to)=>{
    if(world!=='bell') return x*to/from;
    const a=bellBounds(from), b=bellBounds(to);
    if(x<a.left) return x*b.left/a.left;
    if(x>a.right) return to-(from-x)*(to-b.right)/(from-a.right);
    return b.left+(x-a.left)*(b.right-b.left)/(a.right-a.left);
  };
  const columns=Array.from({length:width/CELL},(_,i)=>{
    const at=project(i*CELL,width,old)/CELL;
    const a=Math.floor(at), b=Math.min(a+1,ridge.length-1);
    return CELL*Math.round((ridge[a]+(at-a)*(ridge[b]-ridge[a]))/CELL);
  });
  // Leave the two starting pads clear even when their relative position
  // changes. Decline the entire resize if a stamp would be lost.
  const pads=[0,1].map(seat=>({x:spawnX({width},seat)})), stamps=[];
  for(const stamp of field.stamps) {
    const center=CELL*Math.round(project(stamp.x,old,width)/CELL);
    const valid=x=>canStampField(world,stamps,pads,stamp.kind,x,width);
    let d=0;
    while(d<width && !valid(center-d) && !valid(center+d)) d+=CELL;
    if(d>=width) return null;
    stamps.push({kind:stamp.kind,x:valid(center-d)?center-d:center+d});
  }
  return {...field,mapSize,ridge:columns,stamps};
}

// A brush preview and a live round must protect exactly the same pads.
function prepareBattlefield(field=decodeBattlefield(game.rules.battlefield)) {
  const {tanks,map,rules}=game;
  if(rules.deployment!=='fixed') map.starts=deploymentPositions(field);
  initHazards();
  if(field) applyBattlefield(field);
  // Keep the original stamping order on fixed fields. Variable pads
  // check barrel clearance against the finished pond rims and footings.
  if(map.starts) tanks.forEach((t,i)=>{t.x=map.starts[i];});
  else if(tanks.length>2) placeRoster();
  if(field) placeBattlefieldHazards(field);
  if(map.starts) placeRoster();
  if((field && !map.world) || (map.starts && (!map.world || map.world==='moon'))) placeFieldFlag();
  for(const t of tanks) t.y=support(t.x);
}

function applyBattlefield(field=decodeBattlefield(game.rules.battlefield)) {
  const {map,hazards:h}=game;
  map.name='Custom · '+WORLD_NAMES[field.world];
  map.seed=field.seed;
  const land=field.ridge.slice();
  if(map.bell) {
    for(let i=0;i<land.length;i++) if(bellColumn(i)) land[i]=map.ridge[i];
  }
  // Protected start pads move vertically with the brush. Keep room for
  // both turret directions and blend into the player's contour at each end.
  const fixedPads=map.starts?[]:[spawnX(map,0),spawnX(map,1)];
  for(const x of fixedPads) {
    const middle=Math.floor(x/CELL);
    for(let d=-26;d<=26;d++) {
      if(middle+d<0 || middle+d>=land.length) continue;
      const blend=clamp((Math.abs(d)-22)/4,0,1);
      const y=land[middle]+(land[middle+d]-land[middle])*blend;
      land[middle+d]=CELL*Math.round(y/CELL);
    }
  }
  game.land=land;
  map.ridge=land.slice();
  map.placements=[];
  h.depth.fill(0);
  h.springs=[];
  h.reservoirs=[];
  h.gas=[];
}

// Stamp ponds with a level waterline and a closed rim even on slopes.
// The fluid joins the normal downhill simulation when a bank is breached.
function placeBattlefieldHazards(field=decodeBattlefield(game.rules.battlefield)) {
  const {land,tanks,map,hazards:h}=game;
  for(const {kind,x} of field.stamps) {
    if(!canStampField(field.world,[],tanks,kind,x,map.width)) continue;
    const i=x/CELL;
    if(kind==='water' || kind==='lava') {
      const lip=land[i]-4;
      for(let d=-12;d<=12;d++) {
        const col=i+d;
        const depth=CELL*Math.max(0,Math.round(9*(1-(d/10)**2)));
        land[col]=map.ridge[col]=lip+depth;
        if(depth) h.depth[col]=kind==='lava'?-depth:depth;
      }
    } else if(kind==='gas') {
      h.gas.push({x,y:Math.max(...land.slice(i-7,i+8))+44,spent:false});
    } else {
      // Bring the footings within the scaffold's reach on hand-drawn cliffs.
      if(kind==='tower') {
        const base=Math.min(...land.slice(i-10,i+11));
        for(let col=i-10;col<=i+10;col++) {
          land[col]=map.ridge[col]=Math.min(base+128,land[col]);
        }
      }
      map.placements.push({kind,x});
    }
  }
  for(const vent of h.vents) {
    vent.bottom=ground(vent.x);
    vent.top=Math.max(108,vent.bottom-324);
  }
}

// Keep the windsock or beacon on a clear crest after moving the pads.
function placeFieldFlag() {
  const {land,tanks,map,hazards:h}=game;
  let best=Infinity;
  const scale=map.width/W;
  const first=map.starts?18:Math.round(120*scale);
  const end=map.starts?land.length-18:Math.round(310*scale);
  for(let i=first;i<end;i++) {
    const x=i*CELL;
    const clearance=Math.min(...tanks.map(t=>Math.abs(t.x-x)));
    if(map.starts && clearance<80) continue;
    const occupied=clearance<112 ||
      map.placements?.some(p=>Math.abs(p.x-x)<85) || h.depth[i];
    const score=Math.abs(x-1128*scale)+24*(land[i]-Math.min(...land.slice(i-18,i+19)))+
      (occupied?3000:0);
    if(score<best) {best=score;map.flag=i*CELL;}
  }
}
