// The guide reads a settled shot. It never simulates the next one.
const shotGuide=(()=>{
  const key='scorched-land.shot-guide';
  let enabled=true;
  try {enabled=localStorage.getItem(key)!=='off';} catch {}

  function previous() {
    if(!enabled || game.phase!=='aim' || game.replaying || matchReplays.active ||
       !session.controls(game.active) || !current().health) return;
    return current().lastAim;
  }

  function result(a) {
    if(a.hit) return 'DIRECT HIT';
    if(a.x==null) return 'OUT OF PLAY';
    // Practice offers three targets, each already labelled in pixels.
    if(game.practice) return 'RANGE  '+Math.round(Math.abs(a.x-a.originX))+' PX';
    // Bank shots, terrain work and traps may be aimed well away from a tank.
    if(a.targetX==null || ![0,1,3].includes(a.weapon) || game.rules.walls!=='open') return 'LAST IMPACT';
    // Compare with the target at launch. A subsequent drive, crater or
    // change of facing should never change the reading for this shot.
    const delta=(a.x-a.targetX)*a.dir;
    const n=Math.round(Math.abs(delta)/92); // Tank collision width
    if(!n) return 'WITHIN HALF A TANK';
    const distance=n+(n===1?' TANK':' TANKS');
    if(game.tanks.length>2) {
      const name=game.tanks[a.target].name.toUpperCase();
      return distance+(delta<0?' SHORT OF ':' PAST ')+name;
    }
    return (delta<0?'SHORT BY ':'LONG BY ')+distance;
  }

  const marks=[[-1,-6,2,3],[-1,3,2,3],[-6,-1,3,2],[3,-1,3,2],[-1,-1,2,2],
    [-4,-4,1,1],[3,-4,1,1],[-4,3,1,1],[3,3,1,1]];
  function crosshair(x,y,size,color,outline=0) {
    ctx.fillStyle=color;
    for(const [dx,dy,w,h] of marks) {
      ctx.fillRect(x+dx*size-outline,y+dy*size-outline,w*size+outline*2,h*size+outline*2);
    }
  }

  function draw(view,stacked) {
    const a=previous();
    if(!a) return;
    ctx.save();
    // Keep an off-screen impact behind the fixed score and controls.
    ctx.beginPath();
    ctx.rect(0,90,W,828-90);
    ctx.clip();
    const color=a.hit?'#88f6be':'#ffdc62';
    if(a.x!=null && a.y!=null) {
      const x=Math.round(a.x*view.a+view.e),y=Math.round(a.y*view.d+view.f);
      ctx.globalAlpha=.85;
      crosshair(x,y,3,'#1b1129',3);
      crosshair(x,y,3,color);
      ctx.globalAlpha=1;
    }
    const label=result(a), changed=game.wind!==a.wind;
    const y=game.objective.kind==='classic'?123:167;
    if(stacked) {
      const top=game.objective.kind==='classic' && !game.environment?.forecast?90:152;
      ctx.translate(W/2,top+35);
      ctx.scale(1.8,1.8);
      ctx.translate(-W/2,-y);
    }
    ctx.font='700 22px Pixelify,monospace';
    const w=Math.min(!stacked && changed && game.environment?.forecast?186:360,Math.ceil(ctx.measureText(label).width));
    const width=54+w+(changed?188:0), left=Math.round((W-width)/2);
    ctx.fillStyle='#191126e6';
    ctx.fillRect(left,y-19,width,38);
    crosshair(left+21,y,2,color);
    text(label,left+39+w/2,y,22,cream,false,w);
    if(changed) {
      ctx.fillStyle='#73627d';
      ctx.fillRect(left+54+w,y-10,2,20);
      text('WIND CHANGED',left+148+w,y,22,'#95ecff',false,164);
    }
    ctx.restore();
  }

  return {
    draw,
    description(){
      const a=previous();
      return a?' · Last shot, '+result(a).toLowerCase()+(game.wind!==a.wind?' · Wind changed':''):'';
    },
    get enabled(){return enabled;},
    toggle(){
      enabled=!enabled;
      try {localStorage.setItem(key,enabled?'on':'off');} catch {}
    }
  };
})();
