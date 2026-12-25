// Two tiny, palette-coloured layers per paint. Drawing these directly keeps
// the offline build independent of pixel reads from file:// artwork.
const tankArt=new Map();
function makeTankArt(paint) {
  const edge='#170f20', steel='#524957', bright='#fff2ca';
  function sprite(w,h,draw) {
    const g=layer(w,h);
    const rect=(color,x,y,w,h)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
    const plate=(color,x,y,w,h,step=1)=>{
      rect(color,x+step,y,w-step*2,h);
      rect(color,x,y+step,w,h-step*2);
    };
    draw(rect,plate);
    return g.canvas;
  }
  const hull=sprite(50,31,(r,plate)=>{
    // Continuous belt, four recessed road wheels and a moving tread below.
    plate(edge,0,15,50,16,4);
    plate(edge,1,16,48,14,2);
    plate('#342c39',2,18,46,11,2);
    r(edge,4,20,42,7);
    for(const x of [4,15,26,37]) {
      plate(steel,x,20,9,9,2);
      plate('#a29087',x+1,20,7,8,2);
      r('#ddc9ae',x+3,20,3,1);
      plate(edge,x+2,22,5,5);
      r('#736674',x+3,23,3,3);
      r('#cdb6a0',x+3,23,2,1);
    }
    // Hatch, sloped turret and fender. The highlights follow the paint.
    r(edge,20,0,11,4);r(paint,22,1,7,2);r(bright,22,1,4,1);
    plate(edge,11,3,31,13,4);
    plate(edge,12,4,29,11,2);
    plate(paint,13,5,27,10,3);
    plate(paint,15,5,23,10,1);
    r('#ffffff69',16,5,21,1);r(bright,17,5,9,1);
    r('#ffffff44',15,6,2,2);
    r('#57133045',36,8,4,5);r('#52143042',14,12,25,2);
    r('#47193277',15,13,23,1);
    r('#3f203c',17,8,5,2);r('#fff0c4',17,8,3,1);
    r(edge,4,14,42,5);r(edge,2,15,46,4);r(edge,0,17,50,3);
    r(paint,5,15,40,3);r(paint,3,16,44,2);
    r(paint,2,17,3,3);r(paint,45,17,3,3);
    r('#ffffff66',5,15,40,1);r(bright,6,15,11,1);
    r('#48132966',5,17,40,1);
    for(const x of [4,44]) r('#fff0c4',x,16,2,1);
  });
  const gun=sprite(38,12,(r,plate)=>{
    r(edge,0,2,38,8);
    r(paint,1,3,36,6);
    r('#ffffff6b',2,3,34,1);r('#45153064',1,7,36,2);
    for(const x of [6,30]) {
      plate(edge,x,1,7,10);
      r(paint,x+1,2,5,8);r('#57133060',x+1,8,5,2);
      r(bright,x+1,2,4,1);
      r('#ffffff5e',x+1,3,1,2);
    }
    r(edge,37,2,1,8);
  });
  return {hull,gun};
}

const hullScale=t=>t.boss?1.27:[1,.85,1.14][t.chassis];

function drawTankModel(g,t) {
  if(!tankArt.has(t.color)) tankArt.set(t.color,makeTankArt(t.color));
  const {hull,gun}=tankArt.get(t.color);
  g.save();
  g.imageSmoothingEnabled=false;
  g.scale(t.dir,1);
  g.save();
  // The original pin sits slightly off the gun's axis. Align the open
  // end with the simulated muzzle and the barrel with the launch angle.
  const muzzle=barrel(t);
  g.translate((muzzle.x-t.x)*t.dir,muzzle.y-t.y);
  g.rotate(-t.angle*RAD);
  g.drawImage(gun,-76-Math.round(12*(t.recoil||0)),-12,76,24);
  g.restore();
  g.scale(hullScale(t),1);
  g.drawImage(hull,-50,-62,100,62);
  if(t.gear===1) {
    for(let j=-38;j<=35;j+=13){
      g.fillStyle='#82718b';g.fillRect(j,-34,11,11);
      g.fillStyle='#ecc692';g.fillRect(j,-34,11,3);
    }
  }
  const offset=Math.floor(t.x/2)%9;
  g.fillStyle=t.gear===2?'#f2c56a':'#a3988d';
  for(let j=-44;j<=35;j+=9) g.fillRect(j+offset,-5,5,3);
  g.restore();
}

// Face inward with a steady pose, even while the live gun is recoiling.
function tankPortrait(g,t,side,x,y,scale) {
  g.save();
  g.translate(x,y);
  g.scale(scale,scale);
  drawTankModel(g,{x:0,y:0,dir:side?-1:1,angle:52,color:t.color,chassis:t.chassis});
  g.restore();
}
