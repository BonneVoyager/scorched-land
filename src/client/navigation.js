// Inspection changes only the local view. Aiming still sends a world angle.
const pointers=new Map();
let navigating=false;
function cancelNavigation() {
  pointers.clear();
  navigating=false;
}
function navigateKey(key) {
  switch(key) {
    case '0': shotCamera.reset();break;
    case '+': case '=': shotCamera.zoomBy(1.35);break;
    case '-': shotCamera.zoomBy(1/1.35);break;
    case 'c': shotCamera.follow();break;
    case '[': case ']': shotCamera.pan(key==='['?-W/5:W/5,0);break;
    default: return false;
  }
  return true;
}

function initNavigation() {
  const overview=$('minimap');
  for(const [id,key] of [['zoomIn','+'],['zoomOut','-'],['fitView','0'],['focusView','c']]) {
    $(id).onclick=()=>{if(canControl()) navigateKey(key);};
  }
  function inspect(e) {
    if(!canControl()) return;
    const rect=overview.getBoundingClientRect();
    const x=clamp((e.clientX-rect.left)/rect.width,0,1)*fieldWidth();
    shotCamera.inspect(x,ground(x)-80);
  }
  overview.onpointerdown=e=>{
    overview.setPointerCapture(e.pointerId);
    inspect(e);
  };
  overview.onpointermove=e=>{if(overview.hasPointerCapture(e.pointerId)) inspect(e);};
  function point(e) {
    const b=canvas.getBoundingClientRect();
    return {x:(e.clientX-b.left)*W/b.width,y:(e.clientY-b.top)*H/b.height};
  }
  canvas.onwheel=e=>{
    if(!canControl() || e.ctrlKey || !picker.hidden || !adjust.hidden) return;
    const {x,y}=point(e);
    if(y<90 || y>=828) return;
    e.preventDefault();
    shotCamera.zoomBy(Math.exp(clamp(-e.deltaY*.003,-.45,.45)),x,y);
  };
  canvas.onpointerdown=e=>{
    if(!canControl() || pointers.size>=2) return;
    if(!picker.hidden || !adjust.hidden) {closeTools();return;}
    const pos=point(e);
    if(pos.y<90 || pos.y>=828) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    if(e.pointerType==='touch') pos.start={x:e.clientX,y:e.clientY};
    pointers.set(e.pointerId,pos);
    navigating=e.button!==0 || pointers.size>1;
    // A touch becomes a tap on release, leaving a second finger free to zoom.
    if(!navigating && e.pointerType!=='touch') aimAt(e);
  };
  canvas.onpointermove=e=>{
    const a=pointers.get(e.pointerId);
    if(!a || !canControl()) return;
    const b=point(e);
    if(pointers.size===2) {
      const other=[...pointers.values()].find(p=>p!==a);
      const distance=p=>Math.max(8,Math.hypot(p.x-other.x,p.y-other.y));
      shotCamera.zoomBy(distance(b)/distance(a),(a.x+other.x)/2,(a.y+other.y)/2);
      if(!shotCamera.atFit) shotCamera.pan((a.x-b.x)/2,(a.y-b.y)/2);
    } else if(navigating) {
      if(e.pointerType!=='touch' || !shotCamera.atFit) shotCamera.pan(a.x-b.x,a.y-b.y);
    } else {
      // Allow a little first-finger drift while the second finger lands.
      // Once a drag starts, even a one-pixel adjustment should aim.
      if(a.start && Math.hypot(e.clientX-a.start.x,e.clientY-a.start.y)<6) b.start=a.start;
      else aimAt(e);
    }
    pointers.set(e.pointerId,b);
  };
  canvas.onpointerup=e=>{
    if(pointers.has(e.pointerId) && !navigating && e.pointerType==='touch' && canControl()) aimAt(e);
    pointers.delete(e.pointerId);
  };
  canvas.onpointercancel=canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
  // A release from the old layout mustn't aim at a different world point.
  window.addEventListener('resize',cancelNavigation);
}

// Camera movement and live markers don't change the cutaway. Check the
// samples themselves because fluid can move without a terrain revision.
let minimapBase;
function minimapTerrain(w,h,sy) {
  if(minimapBase?.w!==w || minimapBase.h!==h) {
    minimapBase={w,h,g:layer(w,h),floors:new Float64Array(w),depths:new Float64Array(w)};
  }
  const {g,floors,depths}=minimapBase;
  const fresh=minimapBase.map!==game.map;
  if(fresh) g.clearRect(0,0,w,h);
  for(let x=0;x<w;x++) {
    const i=Math.floor(x*game.land.length/w), floor=game.land[i], depth=game.hazards.depth[i];
    if(!fresh && floors[x]===floor && depths[x]===depth) continue;
    floors[x]=floor;
    depths[x]=depth;
    const y=sy(floor);
    if(!fresh) g.clearRect(x,0,1,h);
    g.fillStyle='#594057';g.fillRect(x,y,1,h-y);
    g.fillStyle='#bd9290';g.fillRect(x,y,1,2);
    if(Math.abs(depth)<2) continue;
    const top=sy(floor-Math.abs(depth));
    g.fillStyle=depth>0?'#318dac':'#c73b1c';g.fillRect(x,top,1,y-top+1);
    g.fillStyle=depth>0?'#80efff':'#ff9b40';g.fillRect(x,top,1,2);
  }
  minimapBase.map=game.map;
  return g.canvas;
}

function drawNavigator() {
  const tools=$('viewTools'), width=fieldWidth();
  const show=canControl() && (width!==W || !shotCamera.atFit) && adjust.hidden;
  if(tools.hidden===show) tools.hidden=!show;
  if(!show) return;
  const {tx,z}=shotCamera.view;
  if($('zoomOut').disabled!==shotCamera.atFit) $('zoomOut').disabled=$('fitView').disabled=shotCamera.atFit;
  if($('zoomIn').disabled!==shotCamera.atMax) $('zoomIn').disabled=shotCamera.atMax;
  const c=$('minimap'), g=c.getContext('2d'), w=c.width, h=c.height;
  g.clearRect(0,0,w,h);
  const sx=x=>Math.round(x*w/width), sy=y=>clamp(Math.round((y-150)*h/690),4,h-1);
  g.drawImage(minimapTerrain(w,h,sy),0,0);
  if(game.objective.kind==='hill') {
    const {x,radius}=game.objective;
    g.fillStyle='#ffcb4644';g.fillRect(sx(x-radius),0,sx(2*radius),h);
  }
  // Mark the landing spot even while the parachute is above the minimap.
  for(const c of game.supplies) {
    const x=sx(c.x), y=Math.max(11,sy(support(c.x)));
    g.fillStyle='#130b22';g.fillRect(x-5,y-10,10,10);
    g.fillStyle=cargoColors[c.kind];g.fillRect(x-3,y-8,6,6);
    g.fillStyle='#130b22';g.fillRect(x-1,y-6,2,2);
  }
  for(const t of game.tanks) if(t.health) {
    const x=sx(t.x),y=Math.max(10,sy(t.y));
    if(t===current()) {
      // Move the pointer below high ridges rather than clip the active marker.
      const high=y<18;
      g.fillStyle='#fff5bd';g.fillRect(x-5,high?y+5:y-16,10,2);g.fillRect(x-3,high?y+3:y-14,6,2);
    }
    g.fillStyle='#130b22';g.fillRect(x-8,y-6,16,7);g.fillRect(x-5,y-10,10,5);
    g.fillStyle=t.color;g.fillRect(x-6,y-4,12,3);g.fillRect(x-3,y-7,6,3);
    g.fillRect(x+2*t.dir,y-8,t.dir*5,2);
  }
  const left=sx(-tx/z),right=sx((W-tx)/z);
  g.fillStyle='#1009228c';g.fillRect(0,0,left,h);g.fillRect(right,0,w-right,h);
  g.strokeStyle=shotCamera.atFit?'#937484':'#ffd644';g.lineWidth=2;
  g.strokeRect(left+1,1,right-left-2,h-2);
}
