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


function noise1D(random, spacing) {
  const values=Array.from({length:Math.ceil(W/spacing)+2},()=>2*random()-1);
  return x=>{
    const i=Math.floor(x/spacing), t=x/spacing-i;
    return values[i]+(values[i+1]-values[i])*t*t*(3-2*t);
  };
}

const mapNames=['Sunset Duel','Split Canyon','High Mesa','Twin Peaks','Red Dunes'];
const terrainProfiles=['classic','canyon','mesa','peaks','dunes'];
function makeMap(seed,{terrain='random',relief=100,world='desert'}={}) {
  if(world!=='desert') return makeWorldMap(seed||1,world,terrain,relief);
  const profile=terrainProfiles.indexOf(terrain);
  if(profile===0 || (!seed && profile<0)) {
    // The illustrated playfield has a hand-traced, fixed collision ridge.
    return {seed:0,name:mapNames[0],ridge:original.slice()};
  }
  // Zero selects classic art, so a forced procedural map needs a nonzero seed.
  if(!seed) seed=1;
  const random=randomStream(seed*0x9e3779b1);
  const type=profile>0?profile:1+(seed%4);
  const center=710+random()*240, span=180+random()*110;
  const left=444+random()*160, right=444+random()*160;
  const swell=noise1D(random,212), bluff=noise1D(random,77), rocks=noise1D(random,19);
  const bell=(x,width)=>Math.exp(-((x/width)**2));
  const ridge=original.map((_,i)=>{
    const x=i*CELL, offset=x-center;
    let y;
    switch(type) {
      case 1: y=493+210*bell(offset,span*1.28); break;
      case 2: y=610-225*bell(offset,span); break;
      case 3: y=622-192*bell(offset+233,137)-210*bell(offset-214,153); break;
      case 4: y=551+85*Math.sin(offset*.013)+23*Math.sin(offset*.026); break;
    }
    y+=swell(x)*70+bluff(x)*27+rocks(x)*5;
    // Keep a level platform under the full track and clear the muzzle.
    const distance=Math.min(Math.abs(x-225),Math.abs(x-1419));
    const t=clamp((distance-75)/203,0,1);
    const platform=x<W/2?left:right;
    y=platform+(y-platform)*t*t*(3-2*t);
    // Scale after blending to keep the spawn platforms level at every relief.
    if(relief!==100) y=540+(y-540)*relief/100;
    return CELL*Math.round(clamp(y,334,721)/CELL);
  });
  // Plant the windsock on a crest with enough clearance either way.
  let flag, best=Infinity;
  for(let i=170;i<310;i++) {
    const rise=ridge[i]-Math.min(...ridge.slice(i-20,i+21));
    const score=Math.abs(i*CELL-1129)+Math.max(0,rise-22)*18;
    if(score<best) {flag=i*CELL;best=score;}
  }
  return {seed,name:mapNames[type],ridge,flag};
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
function makeWorldMap(seed,world,terrain,relief) {
  const rng=randomStream(Math.imul(seed,0x68e31da4));
  const rough=noise1D(rng,42), broad=noise1D(rng,168);
  const left=475+rng()*57, right=475+rng()*57, mid=836+(rng()-.5)*96;
  const width=475+rng()*60;
  const smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u);};
  const snap=y=>CELL*Math.round(y/CELL);
  const ridge=terrain!=='random'?makeMap(seed,{terrain,relief}).ridge:original.map((_,i)=>{
    const x=i*CELL, distance=Math.abs(x-mid), spawn=x<mid?225:1419;
    const platform=x<mid?left:right;
    const clearance=smooth((Math.abs(x-spawn)-75)/130);
    const noise=rough(x)*7+broad(x)*22;
    let y;
    if(world==='moon') {
      // The rounded bowl has a steep rim and two slightly raised landing pads.
      const u=Math.min(1,distance/width);
      y=platform+(745-platform)*(1-u**2.55)+noise*.65-21*Math.exp(-(((distance-width)/50)**2));
    } else if(world==='jungle') {
      const first=width-110;
      y=platform+noise+74*smooth((first-distance)/54)+77*smooth((first-98-distance)/62)+
        84*smooth((first-197-distance)/78);
    } else if(world==='ocean') {
      y=platform+(638-platform)*smooth((width+65-distance)/470)+noise;
    } else {
      y=platform+noise+191*smooth((width+41-distance)/302);
    }
    const base=platform+clearance*(y-platform);
    return snap(clamp(525+(base-525)*relief/100,354,748));
  });
  const map={seed,world,name:WORLD_NAMES[world],ridge,flag:1128};
  if(world==='ocean') {
    for(const [center,height] of [[720,59],[954,88]]) {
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
    const b=map.bell={left:556,right:1116,top:272,bottom:736};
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
function placeRoster() {
  const {map,land,tanks,hazards:h}=game;
  const bankCount=Math.ceil(tanks.length/2);
  let lineup=bankCount===2?[225,590]:bankCount===3?[225,560,748]:[225,76,560,748];
  if(map.bell) lineup=bankCount===2?[225,440]:bankCount===3?[225,76,440]:[208,68,344,480];
  if(map.world==='ocean' && bankCount>2) lineup=bankCount===3?[225,486,634]:[225,76,486,634];
  map.formation=true;
  const base=land.slice();
  for(const [seat,t] of tanks.entries()) {
    const pos=lineup[Math.floor(seat/2)];
    t.x=seat%2 ? (pos===225?1419:W-pos) : pos;
    // The original pads are already part of the seeded ridge.
    if(pos===225) continue;
    const center=Math.floor(t.x/CELL);
    let height=Math.min(740,base[center]-4);
    // Both turret directions need clearance. Keep the extra pads above
    // the waterline even when a wide seed puts two pads in the same pool.
    for(let i=center-20;i<=center+20;i++) {
      if(i<0 || i>=base.length || bellColumn(i)) continue;
      height=Math.min(height,base[i]+36);
      if(h.depth[i]) height=Math.min(height,base[i]-Math.abs(h.depth[i])-64);
    }
    const y=CELL*Math.floor(height/CELL);
    for(let i=center-18;i<=center+18;i++) {
      if(i<0 || i>=land.length || bellColumn(i)) continue;
      const d=Math.abs(i-center);
      const blend=clamp((18-d)/5,0,1);
      const floor=Math.round((base[i]+(y-base[i])*blend)/CELL)*CELL;
      land[i]=map.ridge[i]=floor;
    }
  }
  // Preserve every displaced unit, then let it drain around the new pads.
  if(h.depth.some(Boolean)) settlePools(land,h.depth);
  // An extra firing position may sit over a geode or uncover its roof.
  h.gas=h.gas.filter(g=>tanks.every(t=>Math.abs(t.x-g.x)>80) &&
    g.y>Math.max(...land.slice(g.x/CELL-7,g.x/CELL+8))+32);
}

// Seeded bands of hard rock and loose sand are shared by the collision
// solver and the cutaway renderer. Classic duels keep the original rock.
function materialAt(i) {
  const built=game.hazards.cover[i];
  if(built && game.land[i]<built.bottom) return built.kind;
  if(!game.rules.materials || !game.map.seed || bellColumn(i)) return 'earth';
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
