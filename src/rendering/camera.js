// The viewport is fixed at atlas resolution. Camera transforms, including
// manual inspection, are local to this client and never enter a room snapshot.
const shotCamera=(()=>{
  let enabled=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  try {
    const saved=localStorage.getItem('scorched-land.camera');
    if(saved!==null) enabled=saved==='on';
  } catch {}
  const fit=()=>W/fieldWidth();
  const maxZoom=2.25;
  let map,turn,level,focus,view,last,impact;
  function overview() {
    const z=fit();
    let ty=556*(1-z);
    if(z>1) {
      // Reserve the same space for every seat so a change of turn doesn't
      // swing the camera. The forecast and Kiln can mark even the highest pad.
      const {weather,objective}=game.rules;
      const warning=objective==='boss' || (weather!=='off' && weather!=='current');
      const many=game.tanks.length>2;
      const lift=many?activeTagLift+(warning?68:28)+markerLift(z):warning?216:104;
      const headroom=156+lift*z;
      let low=-Infinity,high=Infinity;
      for(const t of game.tanks) if(t.health) {
        low=Math.max(low,headroom-t.y*z);
        // Ease the lower limit in as a tank approaches the minimap.
        const distance=Math.abs(t.x*z-W/2);
        const inset=portraitLayout.matches?0:70*clamp((536-distance)/96,0,1);
        high=Math.min(high,798-inset-t.y*z);
      }
      ty=clamp(818*(1-z),low,high);
      if(current().health) ty=Math.max(ty,224-current().y*z);
    }
    return {z,tx:0,ty:Math.round(ty)};
  }
  function frame(z,centerX,centerY) {
    if(z<=fit()+.0001) return overview();
    const base=overview();
    return {z,tx:clamp(W/2-centerX*z,W-fieldWidth()*z,0),
      ty:clamp(460-centerY*z,Math.min(740-800*z,base.ty),Math.max(0,base.ty))};
  }
  function aimView() {
    if(!level) return overview();
    const t=focus||current();
    return frame(level,t.x,t.y-(focus?0:85));
  }
  function reset() {
    map=game.map;
    turn=game.turn;
    last=game.time;
    impact=-1;
    level=focus=null;
    view=overview();
  }
  function sync() {
    if(map!==game.map || game.time<last) reset();
    if(turn!==game.turn) {
      turn=game.turn;
      focus=null;
      view=aimView();
    }
  }
  function unproject(x,y) {
    sync();
    return {x:(x-view.tx)/view.z,y:(y-view.ty)/view.z};
  }
  function zoomBy(factor,x,y) {
    sync();
    const z=clamp(view.z*factor,fit(),maxZoom);
    level=z>fit()+.0001?z:null;
    if(!level) focus=null;
    else if(x!==undefined) {
      const point=unproject(x,y);
      focus={x:point.x+(W/2-x)/z,y:point.y+(460-y)/z};
    }
    view=aimView();
  }
  function inspect(x,y) {
    sync();
    level??=Math.max(1,fit()*1.5);
    focus={x,y};
    view=aimView();
  }
  function pan(dx,dy) {
    const point=unproject(W/2+dx,460+dy);
    inspect(point.x,point.y);
  }
  function track(dt) {
    const shots=game.shots, width=fieldWidth(), base=overview();
    let goal=base;
    if(shots.length) {
      let left=width,right=0,top=H,bottom=-Infinity,risingEdge=H,age=0;
      for(const p of shots) {
        left=Math.min(p.x,left);right=Math.max(p.x,right);
        top=Math.min(top,p.y);bottom=Math.max(bottom,p.y);
        // Lead the climb by roughly the camera's easing time. Otherwise
        // steep launches can cross the HUD before tracking catches up.
        risingEdge=Math.min(risingEdge,p.y+Math.min(p.vy,0)*.14);
        age=Math.max(age,p.age);
      }
      const p=shots[0], dx=Math.abs(p.x-game.tanks[p.owner??game.active].x);
      const tracking=clamp(Math.max(dx/520,age/1.35)-.24,0,1);
      const spread=Math.max((right-left)/width,(bottom-top)/H);
      const weight=tracking*clamp(1.2-spread*2,0,1)*clamp((top+360)/590,0,1);
      const lead=shots.length===1?.18:0;
      const z=base.z+(1.6-base.z)*weight;
      goal=frame(z,(left+right)*.5+p.vx*lead,(top+bottom)*.5+p.vy*lead);
      // At the apex, follow the shell beyond the illustrated sky. The
      // lowest live projectile still sets the limit for split volleys.
      const targetY=252+132*clamp(-top/480,0,1);
      const lift=clamp(targetY-risingEdge*z,0,Math.max(0,740-bottom*z));
      if(lift) goal.ty=Math.max(goal.ty,lift);
      impact=game.time;
    } else if(game.phase==='settle' && game.time-impact<.16) return;
    const gain=1-Math.exp(-dt*6.5);
    for(const k of ['tx','ty','z']) view[k]+=(goal[k]-view[k])*gain;
    // Keep ricochets and split shells in frame. A wrap can instantly
    // separate a salvo across the full width, requiring an overview.
    const z=view.z;
    let lo=W-width*z,hi=0, floor=Infinity;
    for(const p of shots) {
      lo=Math.max(lo,Math.min(0,76-p.x*z));
      hi=Math.min(hi,Math.max(W-width*z,W-76-p.x*z));
      floor=Math.min(floor,792-p.y*z);
    }
    if(lo>hi+.01) view=base;
    else {
      view.tx=clamp(view.tx,lo,hi);
      view.ty=Math.min(view.ty,floor);
    }
  }
  function apply(g) {
    sync();
    const dt=clamp(game.time-last,0,.09);
    last=game.time;
    if(game.phase==='flight' || game.phase==='settle') {
      if(enabled) track(dt);
      else view=overview();
    } else view=aimView();
    g.translate(view.tx,view.ty);
    g.scale(view.z,view.z);
  }
  return {
    apply, reset, unproject, zoomBy, inspect, pan,
    follow(){sync();focus=null;level??=Math.max(1,fit()*1.5);view=aimView();},
    get view(){sync();return view;},
    get zoom(){return view?.z??1;},
    get atFit(){return !level;},
    get atMax(){return level===maxZoom;},
    get enabled(){return enabled;},
    toggle(){
      enabled=!enabled;
      reset();
      try {localStorage.setItem('scorched-land.camera',enabled?'on':'off');} catch {}
    }
  };
})();

// Extend the sky above the illustrated frame without stretching its HUD.
const twilight={desert:'#41317a',moon:'#110f31',bell:'#293849',jungle:'#154950',ocean:'#164769',
  paper:'#207eac',hive:'#682942',forge:'#152336',pinball:'#2b1241',glacier:'#0e2955'};

// A faint trail of dust gives the eye a reference for motion above the
// horizon. Paint it once, at pixel-art scale, on the first very high shot.
let starDust;
function dustBand() {
  const g=layer(W/4,228), random=randomStream(516792);
  for(let i=0;i<19000;i++) {
    const x=Math.floor(random()*g.canvas.width);
    const ridge=146-.2*x+6*Math.sin(x/22)+2*Math.cos(x/8);
    const drift=random()+random()+random()-1.5, spread=random();
    const y=Math.floor(ridge+drift*(16+90*spread)+10*Math.sin(x/43+spread*5));
    const fade=clamp(Math.min(y,g.canvas.height-y)/32,0,1);
    const size=1+Math.floor(spread*3);
    g.globalAlpha=fade*(.04+.04*Math.sin(x/11+y/9)**2)*(1-spread*.72);
    g.fillStyle=i%3===0?'#3775ca':i%4===0?'#ae66ce':'#6d52c8';
    g.fillRect(x,y,size,size);
    if(i%11===0) {
      g.fillStyle=i%8?'#d7f0ff':'#fecca2';
      g.globalAlpha=fade*(.04+random()*.16);
      g.fillRect(x,y,1,1);
    }
  }
  return g.canvas;
}

function highSky(g,view) {
  const width=fieldWidth();
  const upper=game.map.world && upperWorldSky;
  // The illustration starts below zero on Compact, above it on wider maps.
  const top=game.map.world?skyFrame(width).top:0;
  if(upper && view.f>0) g.drawImage(upper.canvas,0,top);
  const seam=top+view.f/view.d;
  if(seam<=0) return;
  const extent=Math.ceil(seam)+2;
  const {world}=game.rules, tone=twilight[world];
  // Grow the blend as the camera rises. A narrow, fixed band makes the
  // top edge of clouds and treetops visible on long flights.
  const blend=Math.min(168,seam), join=710/(710+blend);
  const fade=g.createLinearGradient(0,top-710,0,top+blend);
  fade.addColorStop(0,'#100d26');
  fade.addColorStop(join*.38,'#211d49');
  fade.addColorStop(join,tone);
  fade.addColorStop(join+(1-join)*.23,tone+'e6');
  fade.addColorStop(1,tone+'00');
  g.save();
  // The lower Compact sky can meet a high ridge or a player-built berm.
  if(top>0 && game.land.some(y=>y<top+blend)) {
    const sky=new Path2D();
    sky.rect(0,top-extent,width,H+extent);
    game.land.forEach((y,i)=>{
      if(y<top+blend) sky.rect(i*CELL,y,CELL,H-y);
    });
    g.clip(sky,'evenodd');
  }
  g.fillStyle=fade;
  g.fillRect(0,top-extent,width,extent+blend);
  const bandHeight=Math.round(912*width/W);
  if(extent>1284-bandHeight/2) {
    starDust??=dustBand();
    g.drawImage(starDust,0,top-1284-Math.round(bandHeight/2),width,bandHeight);
  }
  // Continue the same sparse star field on long, low-gravity shots.
  // Offset each band so stars don't form vertical lines as the camera rises.
  for(let band=0;band*790<extent+8;band++) for(const {u,v,s,phase} of weatherSpecks) {
    const px=Math.floor(((u+band*.381)%1)*width),py=Math.floor(top-(band+v)*790);
    if(py+8<top-extent) continue;
    const size=s>.88?5:3;
    g.globalAlpha=.18+s*.33+.14*Math.sin(phase+game.time*2);
    g.fillStyle=world==='ocean'||world==='jungle'?'#95ffed':'#fffad9';
    g.fillRect(px,py,size,size);
    if(s>.95) {
      g.fillRect(px-6,py+1,17,2);
      g.fillRect(px+1,py-6,2,17);
    }
  }
  g.restore();
}

// At overview scale the bottom of the atlas is inside the viewport.
// Blend the cutaway into bedrock before it reaches that edge.
function deepGround(g,view) {
  if(view.f+828*view.d>=828) return;
  const width=fieldWidth(), shade=g.createLinearGradient(0,788,0,1050);
  shade.addColorStop(0,'#24192500');
  shade.addColorStop(.15,'#241925');
  shade.addColorStop(1,'#100e1a');
  g.save();
  g.fillStyle=shade;
  g.fillRect(0,788,width,950);
  for(const {u,v,s} of weatherSpecks) {
    g.fillStyle=s>.55?'#3c223442':'#08091948';
    g.fillRect(Math.floor(u*width),Math.floor(836+v*210),6+Math.floor(s*17),6);
  }
  g.restore();
}
