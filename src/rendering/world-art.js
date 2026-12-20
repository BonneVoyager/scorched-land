// The sky and underground illustration are independent stationary layers.
// Only the live height field determines which parts of either layer survive.
const worldMaterials={
  jungle:{row:0,cap:'#eeff85',rim:'#a4dc27',face:'#598526',dark:'#1d2332',soil:'#765345'},
  moon:  {row:1,cap:'#fffdf8',rim:'#d7dfff',face:'#8387b3',dark:'#292038',soil:'#aba0bf'},
  ocean: {row:2,cap:'#bcfff1',rim:'#55ebdc',face:'#16828c',dark:'#091833',soil:'#72c5cd'},
  bell:  {row:3,cap:'#ffffff',rim:'#c4e7fc',face:'#7a9ab8',dark:'#132336',soil:'#96abb7'}
};
let earthLayer;
function prepareWorld(sky,map) {
  const {row}=worldMaterials[map.world];
  const skies=document.getElementById('worldSkies');
  const sw=Math.floor(skies.naturalWidth/2), sh=Math.floor(skies.naturalHeight/2);
  sky.drawImage(skies,(row%2)*sw+3,Math.floor(row/2)*sh+3,sw-6,sh-6,0,0,W,H);
  const shade=sky.createLinearGradient(0,0,0,164);
  shade.addColorStop(0,'#100d21de');
  shade.addColorStop(.5,'#100d2199');
  shade.addColorStop(1,'#100d2100');
  sky.fillStyle=shade;
  sky.fillRect(0,0,W,164);

  const stone=document.getElementById('worldEarth');
  const w=stone.naturalWidth, h=stone.naturalHeight/4;
  const g=earthLayer??=layer();
  const top=map.world==='ocean'?490:428, sy=Math.round(row*h)+3;
  // Extend the dark upper rock into the highest optional sandbox peaks.
  g.save();
  g.translate(0,top);
  g.scale(1,-1);
  g.drawImage(stone,0,sy,w,108,0,0,W,165);
  g.restore();
  g.drawImage(stone,0,sy,w,Math.floor(h)-6,0,top,W,860-top);
  if(map.bell) {
    // The girdle, crown and engraved crack are from the approved sprite.
    // The bell's profile is also used by the collision solver in terrain.js.
    const {left,right,top,bottom}=map.bell;
    // Include the rubble across the mouth so it meets the buried gears.
    const {x,y,w,h}=bellAtlas;
    g.save();
    g.translate(left,top);
    g.scale((right-left+CELL)/w,(bottom-top)/h);
    g.translate(-x,-y);
    cut(g,'M1076 576H1441V880L1412 886L1399 899L1378 908L1364 901L1340 914L1311 916L1290 911L1267 919L1242 911L1213 918L1187 901L1162 909L1141 902L1106 899L1092 887L1076 885Z',
      ()=>g.drawImage(document.getElementById('worldSheet'),x,y,w,h+44,x,y,w,h+44));
    g.restore();
  }
  const fade=g.createLinearGradient(0,751,0,831);
  fade.addColorStop(0,'#241b2900');
  fade.addColorStop(.67,'#241b2950');
  fade.addColorStop(1,'#241b29');
  g.fillStyle=fade;
  g.fillRect(0,751,W,90);
}

function paintWorld(g,sky,map) {
  const {land:ridge,scars}=game;
  const {cap,rim,face,dark,soil}=worldMaterials[map.world];
  const random=randomStream(Math.imul(map.seed,0x7145da39));
  g.drawImage(sky.canvas,0,0);
  g.save();
  g.beginPath();
  for(let i=0;i<ridge.length;i++) g.rect(i*CELL,ridge[i],CELL,H-ridge[i]);
  g.clip();
  g.drawImage(earthLayer.canvas,0,0);
  g.restore();

  paintSurfaceDetails(g,map);
  // Draw the continuous rim last, so plants and rocks never obscure
  // the collision edge. Follow every vertical step with a dark keyline.
  for(let i=0;i<ridge.length;i++) {
    const x=i*CELL,y=ridge[i],grain=random();
    const high=Math.max(y,ridge[i-1]??y,ridge[i+1]??y);
    const depth=high-y;
    if(bellColumn(i)) {
      g.fillStyle='#522d20';
      g.fillRect(x,y,CELL,depth+8);
      g.fillStyle=grain>.6?'#ffe697':'#ffb945';
      g.fillRect(x,y,CELL,depth+4);
      continue;
    }
    const cut=scars[i]!==undefined;
    const thickness=cut?5:8+Math.round(grain*4);
    const skirt=Math.max(thickness+(cut?4:9),depth+6,(ridge[i-2]??y)-y,(ridge[i+2]??y)-y);
    g.fillStyle=dark;
    g.fillRect(x,y,CELL,skirt+4);
    g.fillStyle=cut?soil:face;
    g.fillRect(x,y,CELL,thickness+Math.round(grain*6));
    if(!cut && grain>.74) {
      g.fillStyle=face;
      g.fillRect(x,y+thickness,CELL,4+Math.floor(15*grain));
    }
    g.fillStyle=dark;
    g.fillRect(x,y+Math.max(depth+3,thickness+3),CELL,4);
    g.fillStyle=rim;
    g.fillRect(x,y,CELL,cut?depth+4:Math.max(depth+3,thickness));
    if(!cut) {
      g.fillStyle=cap;
      g.fillRect(x,y,CELL,4+Math.floor(grain*3));
    }
  }
}

function paintSurfaceDetails(g,map) {
  const {world}=map, {cap,rim,face,dark}=worldMaterials[world];
  const random=randomStream(Math.imul(map.seed,0x1f679ab));
  const rect=(c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);};
  // Separate seeds per tuft keep surviving plants in place through a blast.
  for(let i=2;i<game.land.length-2;i+=2+Math.floor(random()*6)) {
    const x=i*CELL,y=game.land[i], trait=random();
    if(game.scars[i]!==undefined || bellColumn(i) || poolAt(x) ||
      Math.abs(x-225)<60 || Math.abs(x-1419)<60 || Math.abs(ground(x+4)-ground(x-4))>20) continue;
    if(world==='jungle') {
      for(let j=-2;j<=2;j++) {
        const height=2+Math.round(4*(.5+.5*Math.sin(i+j*3.1+trait*17)));
        for(let k=0;k<height;k++) {
          const px=x+j*3+Math.round(j*k*.78);
          rect(k===height-1?cap:j%2?rim:face,px,y-k*3,4,4);
        }
      }
      if(trait>.77) {
        rect('#f46a42',x+2,y-19,9,7);
        rect('#ffb842',x+6,y-23,5,7);
      }
    } else if(world==='ocean' && trait>.46) {
      const color=trait>.7?'#e354bc':'#1099a7';
      for(let j=-1;j<=1;j++) {
        const length=3+Math.floor((1+Math.cos(i+j*7.9))*4);
        for(let k=0;k<length;k++) rect(color,x+j*(4+k),y-k*3,3,4);
        rect(trait>.7?'#ffa3ea':cap,x+j*(4+length)-1,y-length*3,5,5);
      }
    } else if(world==='moon' && trait>.5) {
      const width=6+Math.round(12*trait);
      rect(dark,x-3,y-3,width+4,6);
      rect(face,x,y-6,width-2,7);
      rect(rim,x+3,y-8,width-8,4);
      rect(cap,x+2,y-7,4,4);
    } else if(world==='bell') {
      rect(rim,x,y+5,4,10+Math.round(18*trait));
      rect(face,x+1,y+14,2,9+Math.round(12*trait));
    }
  }
}

// Let each sky run behind the score. Only the small tank sprites come
// from the original desert illustration.
function worldHUD(g) {
  game.tanks.forEach((t,index)=>{
    const sprite=sprites[index], sheet=tankSheet(t,index);
    g.save();
    g.translate(index?1606:65,78);
    g.scale(.65,.65);
    g.translate(-sprite.x,-sprite.y);
    for(const part of ['body','gun']) {
      const box=sprite[part+'Patch'];
      cut(g,sprite[part],()=>g.drawImage(sheet,...box,...box));
    }
    g.restore();
    text(t.name.toUpperCase(),index?1495:186,32,38,cream,true);
  });
  worldWind(g);
}
function worldWind(g) {
  const w=game.wind;
  if(!w) text('CALM',836,39,39,cream,true);
  else {
    g.save();
    g.translate(759,39);
    g.scale(Math.sign(w),1);
    g.fillStyle=cream;
    g.fillRect(-33,-4,54,9);
    for(let i=0;i<5;i++) g.fillRect(12+i*4,-18+i*4,5,36-i*8);
    g.restore();
    text(Math.abs(w)+' m/s',885,39,39,cream,true);
  }
}
