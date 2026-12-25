// Hand-traced collision ridge. Flora and flames above the ridge are cosmetic.
const ridge = [
  [0,565],[26,565],[38,558],[100,558],[113,566],[147,566],[173,557],
  [289,557],[295,548],[330,544],[372,545],[383,550],[420,551],[446,539],
  [520,539],[531,555],[548,613],[568,620],[586,630],[604,677],[626,704],
  [678,731],[710,743],[731,758],[759,757],[823,743],[894,726],[923,696],
  [954,650],[980,647],[1016,624],[1054,617],[1071,584],[1081,558],[1204,558],
  [1221,566],[1258,568],[1287,558],[1318,532],[1338,495],[1350,493],
  [1536,493],[1548,506],[1571,512],[1616,511],[1672,509]
];
const original = Array.from({length: W / CELL}, (_,i) => {
  const x = i * CELL;
  const j = ridge.findIndex(point => point[0] > x);
  const [a,y] = ridge[j-1], [b,z] = ridge[j];
  return Math.round(y + (z-y) * (x-a)/(b-a));
});
// A seed fixes both the collision ridge and its rock texture for rematches.
function randomStream(seed) {
  let n=seed|0;
  return () => {
    n ^= n << 13;
    n ^= n >>> 17;
    n ^= n << 5;
    return (n>>>0)/4294967296;
  };
}


function noise1D(random, spacing, width=W) {
  const values=Array.from({length:Math.ceil(width/spacing)+2},()=>2*random()-1);
  return x=>{
    const i=Math.floor(x/spacing), t=x/spacing-i;
    return values[i]+(values[i+1]-values[i])*t*t*(3-2*t);
  };
}

// Positions in the original illustration are deliberately asymmetric.
// On larger fields leave extra space behind the tanks for manoeuvring
// so the opening duel still fits within a full-power shot in calm air.
function spawnX({width},seat) {
  if(width===W) return seat%2?1419:225;
  const edge=width===mapSizes.compact?192:Math.max(296,width/2-900);
  return seat%2?width-edge:edge;
}

function bellBounds(width) {
  const center=CELL*Math.round(width/(2*CELL)), half=width===mapSizes.compact?108:280;
  return {left:center-half,right:center+half};
}

function ventCenters(width) {
  if(width===W) return [720,954];
  const center=CELL*Math.round(width/(2*CELL)), gap=width===mapSizes.compact?88:116;
  return [center-gap,center+gap];
}

const mapNames=['Sunset Duel','Split Canyon','High Mesa','Twin Peaks','Red Dunes'];
const terrainProfiles=['classic','canyon','mesa','peaks','dunes'];
function makeMap(seed,{terrain='random',relief=100,world='desert',mapSize='standard'}={}) {
  if(world!=='desert') return makeWorldMap(seed||1,world,terrain,relief,mapSize);
  const width=mapSizes[mapSize];
  const a=spawnX({width},0), b=spawnX({width},1);
  const profile=terrainProfiles.indexOf(terrain);
  if(profile===0 || (!seed && profile<0)) {
    // The illustrated playfield has a hand-traced, fixed collision ridge.
    if(width===W) return {width,seed:0,name:mapNames[0],ridge:original.slice()};
    const ridge=Array.from({length:width/CELL},(_,i)=>{
      const x=i*CELL;
      const source=original[Math.floor(i*W/width)];
      const blend=clamp((Math.min(Math.abs(a-x),Math.abs(b-x))-80)/72,0,1);
      const pad=x<width/2?557:493;
      return Math.round(pad+(source-pad)*blend);
    });
    return {width,seed:0,name:mapNames[0],ridge,formation:true,flag:Math.round(width*.675/CELL)*CELL};
  }
  // Zero selects classic art, so a forced procedural map needs a nonzero seed.
  if(!seed) seed=1;
  const random=randomStream(seed*0x9e3779b1);
  const type=profile>0?profile:1+(seed%4);
  const scale=width===W?1:(b-a)/1200;
  const center=width/2-126+random()*240, span=(180+random()*110)*scale;
  const left=444+random()*160, right=444+random()*160;
  const swell=noise1D(random,212,width), bluff=noise1D(random,77,width), rocks=noise1D(random,19,width);
  const bell=(x,width)=>Math.exp(-((x/width)**2));
  const ridge=Array.from({length:width/CELL},(_,i)=>{
    const x=i*CELL, offset=x-center;
    let y;
    switch(type) {
      case 1: y=493+210*bell(offset,span*1.28); break;
      case 2: y=610-225*bell(offset,span); break;
      case 3: y=622-192*bell(offset+233*scale,137*scale)-210*bell(offset-214*scale,153*scale); break;
      case 4: y=551+85*Math.sin(offset*.013)+23*Math.sin(offset*.026); break;
    }
    y+=swell(x)*70+bluff(x)*27+rocks(x)*5;
    // Keep a level platform under the full track and clear the muzzle.
    const distance=Math.min(Math.abs(x-a),Math.abs(x-b));
    const t=clamp((distance-75)/203,0,1);
    const platform=x<width/2?left:right;
    y=platform+(y-platform)*t*t*(3-2*t);
    // Scale after blending to keep the spawn platforms level at every relief.
    if(relief!==100) y=540+(y-540)*relief/100;
    return CELL*Math.round(clamp(y,334,721)/CELL);
  });
  // Plant the windsock on a crest with enough clearance either way.
  let flag, best=Infinity;
  for(let i=Math.round(170*width/W);i<Math.round(310*width/W);i++) {
    const rise=ridge[i]-Math.min(...ridge.slice(i-20,i+21));
    const score=Math.abs(i*CELL-1129*width/W)+Math.max(0,rise-22)*18;
    if(score<best) {flag=i*CELL;best=score;}
  }
  return {width,seed,name:mapNames[type],ridge,flag};
}


// The two flanks of the illustrated bell have slightly different slopes.
// Trace them separately in sheet coordinates. The crown loop is solid.
const bellAtlas={x:1076,y:576,w:365,h:301};
const bellProfile=[
  [1076,869],[1090,848],[1102,833],[1120,811],[1140,775],[1150,741],
  [1158,700],[1161,679],[1172,660],[1190,645],[1210,635],[1231,628],
  [1233,595],[1240,590],[1245,582],[1255,576],[1265,579],[1275,586],
  [1279,595],[1285,599],[1286,628],[1309,637],[1326,647],[1343,667],
  [1350,682],[1355,713],[1362,745],[1378,782],[1398,807],[1420,831],
  [1434,850],[1441,869]
];
function bellSurface(b,x) {
  const d=bellAtlas.x+(x-b.left)*bellAtlas.w/(b.right-b.left);
  const i=bellProfile.findIndex(([u],j)=>j>0 && u>=d);
  const [u0,h0]=bellProfile[i-1],[u1,h1]=bellProfile[i];
  const h=(h0+(h1-h0)*(d-u0)/(u1-u0)-bellAtlas.y)/bellAtlas.h;
  return CELL*Math.round((b.top+h*(b.bottom-b.top))/CELL);
}

// Signature ridges vary with seed and relief. Explicit ridge choices use
// the same terrain generator as the desert, then add physical landmarks.
function makeWorldMap(seed,world,terrain,relief,mapSize='standard') {
  if(Object.hasOwn(featureWorlds,world)) return makeFeatureMap(seed,world,terrain,relief,mapSize);
  const width=mapSizes[mapSize];
  const a=spawnX({width},0), b=spawnX({width},1);
  const scale=width===W?1:(b-a)/1200;
  const rng=randomStream(Math.imul(seed,0x68e31da4));
  const rough=noise1D(rng,42,width), broad=noise1D(rng,168,width);
  const left=475+rng()*57, right=475+rng()*57, mid=width/2+(rng()-.5)*96;
  const radius=475+rng()*60;
  const smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u);};
  const snap=y=>CELL*Math.round(y/CELL);
  const ridge=terrain!=='random'?makeMap(seed,{terrain,relief,mapSize}).ridge:Array.from({length:width/CELL},(_,i)=>{
    const x=i*CELL, distance=Math.abs(x-mid)/scale, spawn=x<mid?a:b;
    const platform=x<mid?left:right;
    const clearance=smooth((Math.abs(x-spawn)-75)/130);
    const noise=rough(x)*7+broad(x)*22;
    let y;
    if(world==='moon') {
      // The rounded bowl has a steep rim and two slightly raised landing pads.
      const u=Math.min(1,distance/radius);
      y=platform+(745-platform)*(1-u**2.55)+noise*.65-21*Math.exp(-(((distance-radius)/50)**2));
    } else if(world==='jungle') {
      const first=radius-110;
      y=platform+noise+74*smooth((first-distance)/54)+77*smooth((first-98-distance)/62)+
        84*smooth((first-197-distance)/78);
    } else if(world==='ocean') {
      y=platform+(638-platform)*smooth((radius+65-distance)/470)+noise;
    } else {
      y=platform+noise+191*smooth((radius+41-distance)/302);
    }
    const base=platform+clearance*(y-platform);
    return snap(clamp(525+(base-525)*relief/100,354,748));
  });
  const map={width,seed,world,name:WORLD_NAMES[world],ridge,flag:Math.round(1128*width/W/CELL)*CELL};
  if(world==='ocean') {
    for(const [index,center] of ventCenters(width).entries()) {
      const height=index?88:59;
      const floor=ridge[Math.floor(center/CELL)];
      for(let i=0;i<ridge.length;i++) {
        const d=Math.abs(i*CELL-center);
        if(d>94) continue;
        const t=smooth((94-d)/79);
        ridge[i]=snap(ridge[i]*(1-t)+Math.max(302,floor-height)*t);
      }
    }
  }
  if(world==='bell') {
    const b=map.bell={...bellBounds(width),top:width===mapSizes.compact?528:272,bottom:736};
    for(let i=0;i<ridge.length;i++) {
      const x=i*CELL;
      const outside=Math.max(b.left-x,x-b.right);
      if(outside<=0) ridge[i]=bellSurface(b,x);
      else if(outside<130) {
        const t=smooth(outside/130);
        ridge[i]=snap(ridge[i]*t+(b.bottom-25)*(1-t));
      }
    }
  }
  return map;
}

// Alternate banks by seat. The two special silhouettes need clear space
// for the bell mouth and thermal vents. Platforms never share a track.
function bankPositions(map,count) {
  const {width,world,bell}=map;
  const first=spawnX(map,0);
  if(Object.hasOwn(featureWorlds,world)) {
    // Keep an open firing lane around the hammer, crease and bumpers.
    if(width===mapSizes.compact) return [first,432,72,312];
    if(width===W) return [first,440,76,560];
    if(width===mapSizes.wide) return [first,660,108,492];
    return [first,1112,544,1280];
  }
  if(width===mapSizes.compact) {
    // Keep an extra space between the inner pair on the shortest maps.
    if(bell || world==='ocean') return [first,432,72,312];
    return [first,448,72,564];
  }
  if(width===mapSizes.wide) return bell?[first,660,108,492]:[first,680,108,world==='ocean'?820:876];
  if(width===mapSizes.massive) return [first,1112,544,bell?1280:1420];
  if(bell) return count===2?[225,440]:count===3?[225,76,440]:[208,68,344,480];
  if(world==='ocean' && count>2) return count===3?[225,486,634]:[225,76,486,634];
  return count===2?[225,590]:count===3?[225,560,748]:[225,76,560,748];
}

// Work in distances from a bank's outside edge. Reserve the central
// landmark and leave even the closest duel room for an opening shot.
function deploymentPositions(field) {
  const {map,tanks,rules}=game;
  const {width,world,bell}=map, half=width/2;
  const paired=rules.deployment==='balanced', duel=tanks.length===2;
  const perSide=Math.ceil(tanks.length/2);
  const min=duel?Math.max(112,half-900):68;
  // Keep a firing lane between sides. Larger rosters use some of it
  // for extra tracks, but nobody starts inside the scoring zone.
  const lane=duel?(half-spawnX(map,0))*.55:CELL*Math.floor((half-120*(perSide-1))*.3/CELL);
  let max=half-Math.max(lane,rules.objective==='hill'?160:64);
  if(bell) max=Math.min(max,bell.left-88);
  if(world==='ocean') max=Math.min(max,ventCenters(width)[0]-88);
  if(Object.hasOwn(featureWorlds,world)) max=Math.min(max,half-anvilRadius(width)-88);
  if(world==='pinball' && perSide<=2) {
    // Keep the side bumpers in play. In duels, leave room for a second
    // of driving at Medium speed before the muzzle can reach a bumper.
    const side=sideBumper(width);
    max=Math.min(max,half-side.gap-side.rx-88-(duel?chassis[0].speed:0));
  }
  const reservoirs=world==='jungle' && !field?tanks.slice(0,2).map(reservoirX):[];
  const buffer=width===mapSizes.compact?108:128;
  const random=turnRandom(paired?72191:0x5ca7a81d,game.seed,game.round-1);
  const slots=[];
  for(let d=Math.ceil(min/CELL)*CELL;d<=max;d+=CELL) slots.push(d);

  function bank(count,right) {
    const pads=d=>paired?[{x:d},{x:width-d}]:[{x:right?width-d:d}];
    const dry=reservoirs.length?slots.filter(d=>pads(d).every(p=>
      reservoirs.every(cx=>Math.abs(p.x-cx)>=buffer))):slots;
    const spread=Math.max(116,Math.floor((max-min)*.8/count/CELL)*CELL);
    const draw=options=>drawBank(options,count,spread,random) || drawBank(options,count,116,random);
    const row=draw(dry);
    if(!field?.stamps.length) return row;
    // Painting a legal stamp in the editor should never move the tanks.
    // Only search for a different row if e.g. a larger roster needs it.
    const clear=d=>field.stamps.every(s=>canStampField(world,[],pads(d),s.kind,s.x,width));
    return row.every(clear)?row:draw(dry.filter(clear)) || row;
  }
  const left=bank(perSide);
  const right=paired?left:bank(Math.floor(tanks.length/2),true);
  return tanks.map((_,i)=>i%2?width-right[i>>1]:left[i>>1]);
}

function drawBank(options,count,gap,random) {
  // Reserve room from the inside out. This always terminates, even
  // with four tanks and a strip of water on a compact bank.
  const latest=[];
  for(let i=options.length-1;i>=0 && latest.length<count;i--) {
    if(!latest.length || options[i]<=latest[0]-gap) latest.unshift(options[i]);
  }
  if(latest.length<count) return null;
  const row=[];
  let low=0;
  for(const high of latest) {
    const valid=options.filter(d=>d>=low && d<=high);
    // Take the outermost of one draw per remaining tank, so a long row
    // doesn't bunch up at the inside edge. Shuffle seats within the row.
    let pick=random();
    for(let i=row.length+1;i<count;i++) pick=Math.min(pick,random());
    const distance=valid[Math.floor(pick*valid.length)];
    low=distance+gap;
    row.splice(Math.floor(random()*(row.length+1)),0,distance);
  }
  return row;
}

function placeRoster() {
  const {map,land,tanks,hazards:h}=game;
  const varied=!!map.starts;
  const lineup=varied?null:bankPositions(map,Math.ceil(tanks.length/2));
  map.formation=true;
  const base=land.slice(), pads=[], standard=!varied && map.width===W && !Object.hasOwn(featureWorlds,map.world);
  for(const [seat,t] of tanks.entries()) {
    const pos=lineup?.[Math.floor(seat/2)];
    const primary=seat<2 && pos===spawnX(map,0);
    if(primary && standard) continue;
    if(!varied && !primary) t.x=seat%2?map.width-pos:pos;
    const center=Math.floor(t.x/CELL);
    let height=primary?base[center]:Math.min(740,base[center]-4);
    if(varied && map.anvil && !game.rules.battlefield && game.rules.lava) height=Math.min(height,map.channelY-12);
    // Both turret directions need clearance. Keep the extra pads above
    // the waterline even when a wide seed puts two pads in the same pool.
    const clearance=standard?20:22;
    for(let i=center-clearance;i<=center+clearance;i++) {
      if(i<0 || i>=base.length || bellColumn(i)) continue;
      height=Math.min(height,base[i]+36);
      if(h.depth[i]) height=Math.min(height,base[i]-Math.abs(h.depth[i])-64);
    }
    pads.push({center,height:CELL*Math.floor(height/CELL)});
  }
  // On tight banks, a neighbouring pad can sit under the end of a
  // barrel. Limit height changes along each connected row of pads.
  if(!standard) {
    pads.sort((a,b)=>a.center-b.center);
    for(const row of [pads,pads.slice().reverse()]) {
      for(let j=1;j<row.length;j++) {
        const previous=row[j-1], pad=row[j];
        if(Math.abs(pad.center-previous.center)<=40) pad.height=Math.min(pad.height,previous.height+32);
      }
    }
  }
  const radius=varied?16:18;
  for(const {center,height:y} of pads) {
    for(let i=center-radius;i<=center+radius;i++) {
      if(i<0 || i>=land.length || bellColumn(i)) continue;
      const d=Math.abs(i-center);
      const blend=clamp((radius-d)/(varied?4:5),0,1);
      const floor=Math.round((base[i]+(y-base[i])*blend)/CELL)*CELL;
      land[i]=map.ridge[i]=floor;
    }
  }
  // Join adjacent pads on a generated bank. Separate blends can leave
  // a one-column ravine between the tracks on steep slopes.
  if(varied && !game.rules.battlefield) {
    for(let j=1;j<pads.length;j++) {
      const a=pads[j-1], b=pads[j];
      if(b.center-a.center>40 || a.center<land.length/2 && b.center>=land.length/2) continue;
      const left=a.center+12,right=b.center-12;
      for(let i=left+1;i<right;i++) {
        const height=a.height+(b.height-a.height)*(i-left)/(right-left);
        land[i]=map.ridge[i]=Math.round(height/CELL)*CELL;
      }
    }
  }
  // Preserve every displaced unit, then let it drain around the new pads.
  if(h.depth.some(Boolean)) settlePools(land,h.depth);
  // An extra firing position may sit over a geode or uncover its roof.
  h.gas=h.gas.filter(g=>tanks.every(t=>Math.abs(t.x-g.x)>80) &&
    g.y>=Math.max(...land.slice(g.x/CELL-7,g.x/CELL+8))+(standard?33:36));
  if(varied && h.bell) {
    h.bell.shelves=tanks.slice(0,2).map((t,i)=>{
      const x=i?clamp(t.x,map.bell.right+100,map.width-100):clamp(t.x,100,map.bell.left-100);
      return {left:x-100,right:x+100};
    });
  }
}

// Seeded bands of hard rock and loose sand are shared by the collision
// solver and the cutaway renderer. Classic duels keep the original rock.
function materialAt(i) {
  const built=game.hazards.cover[i];
  if(built && game.land[i]<built.bottom) return built.kind;
  if(!game.rules.materials || !game.map.seed || fixedColumn(i)) return 'earth';
  const x=i*CELL;
  const strata=(x+Math.imul(game.map.seed,31)%281+562)%562;
  return strata<102?'rock':strata>=300 && strata<418?'sand':'earth';
}
const isIcy=x=>materialAt(clamp(Math.floor(x/CELL),0,game.land.length-1))==='ice';
function terrainGrip(t,x) {
  const material=materialAt(Math.floor(x/CELL));
  return material==='sand' && t.gear!==2 ? 1.4 : material==='road' ? .65 : 1;
}
function craterFloor(i,y,r,dx) {
  const top=game.land[i], surface=y+Math.sqrt(r*r-dx*dx);
  if(surface<=top) return top;
  const kind=materialAt(i);
  const factor=kind==='rock'?.56:kind==='sand'?1.25:1;
  const floor=Math.min(793,CELL*Math.round((top+(surface-top)*factor)/CELL));
  if(floor>top) erodeCover(i,top,floor);
  return floor;
}

// Remove only the layers cut away by a blast or landslide. When the last
// cell of an ice layer breaks, release any remaining rounding fraction.
function erodeCover(i,top,floor) {
  const h=game.hazards;
  for(let layer=h.cover[i];layer && top<floor;layer=h.cover[i]) {
    const gone=floor>=layer.bottom;
    const thaw=gone?layer.frozen:Math.min(layer.frozen,floor-top);
    h.depth[i]+=thaw;
    layer.frozen-=thaw;
    if(!gone) break;
    top=layer.bottom;
    h.cover[i]=layer.under;
  }
}
