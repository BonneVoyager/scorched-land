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
      // Compact crops the sky. Leave room for raised barrels on high
      // pads, but keep the deepest occupied crater above the controls.
      let low=-Infinity,high=Infinity;
      for(const t of game.tanks) if(t.health) {
        low=Math.max(low,268-t.y*z);
        const aboveStrip=Math.abs(t.x*z-W/2)<440;
        high=Math.min(high,(aboveStrip?728:798)-t.y*z);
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
      let left=width,right=0,top=H,bottom=-Infinity,age=0;
      for(const p of shots) {
        left=Math.min(p.x,left);right=Math.max(p.x,right);
        top=Math.min(top,p.y);bottom=Math.max(bottom,p.y);
        age=Math.max(age,p.age);
      }
      const p=shots[0], dx=Math.abs(p.x-game.tanks[p.owner??game.active].x);
      const tracking=clamp(Math.max(dx/520,age/1.35)-.24,0,1);
      const spread=Math.max((right-left)/width,(bottom-top)/H);
      const weight=tracking*clamp(1.2-spread*2,0,1)*clamp((top+360)/590,0,1);
      const lead=shots.length===1?.18:0;
      const z=base.z+(1.6-base.z)*weight;
      goal=frame(z,(left+right)*.5+p.vx*lead,(top+bottom)*.5+p.vy*lead);
      const lift=clamp(252-top*z,0,Math.max(0,Math.min(660,740-bottom*z)));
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
const twilight={desert:'#41317a',moon:'#110f31',bell:'#293849',jungle:'#123d46',ocean:'#164769',
  paper:'#12487b',hive:'#57203b',forge:'#152336',pinball:'#2b1241',glacier:'#0e2955'};
function highSky(g,view) {
  const upper=game.map.world && upperWorldSky;
  const top=upper?-upper.canvas.height:game.map.world?0:90;
  if(upper && view.f>0) g.drawImage(upper.canvas,0,top);
  if(view.f+top*view.d<=0 || (!upper && view.f+90*view.d<=90)) return;
  const {world}=game.rules, tone=twilight[world], width=fieldWidth();
  const fade=g.createLinearGradient(0,top-710,0,top+55);
  fade.addColorStop(0,'#100d26');
  fade.addColorStop(.72,'#211d49');
  fade.addColorStop(.93,tone);
  fade.addColorStop(1,tone+'00');
  g.save();
  g.fillStyle=fade;
  g.fillRect(0,top-1540,width,1595);
  for(const {u,v,s,phase} of weatherSpecks) {
    const px=Math.floor(u*width),py=Math.floor(top-v*790);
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
