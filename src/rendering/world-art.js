// The sky and underground illustration are independent stationary layers.
// Only the live height field determines which parts of either layer survive.
const worldMaterials={
  jungle:{row:0,cap:'#eeff85',rim:'#a4dc27',face:'#598526',dark:'#1d2332',soil:'#765345'},
  moon:  {row:1,cap:'#fffdf8',rim:'#d7dfff',face:'#8387b3',dark:'#292038',soil:'#aba0bf'},
  ocean: {row:2,cap:'#bcfff1',rim:'#55ebdc',face:'#16828c',dark:'#091833',soil:'#72c5cd'},
  bell:  {row:3,cap:'#ffffff',rim:'#c4e7fc',face:'#7a9ab8',dark:'#132336',soil:'#96abb7'},
  paper:   {cap:'#fffde5',rim:'#ffdf9a',face:'#434f85',dark:'#101632',soil:'#7a8be1',
    haze:['#75bcdb60','#bde4f77d','#9bddf985','#bdefff00']},
  hive:    {cap:'#fffce6',rim:'#ffcd41',face:'#e37711',dark:'#40102c',soil:'#eb8234',
    haze:['#c36f3361','#ffc57290','#ffdb8359','#ffde8c00']},
  forge:   {cap:'#ffffff',rim:'#afdfff',face:'#4b617c',dark:'#090e28',soil:'#76849f'},
  pinball: {cap:'#f2fffc',rim:'#17fbff',face:'#0675c4',dark:'#190925',soil:'#bf3788',
    haze:['#23163a78','#45236a92','#6036a6a0','#7235ba00']},
  glacier: {cap:'#ffffff',rim:'#ccecff',face:'#40ddeb',dark:'#062e71',soil:'#23bbdf'}
};
let upperWorldSky=null;
function skyFrame(width) {
  // Scale the sky uniformly around the distant horizon. Compact fields
  // need a lower horizon because the camera fits the bottom of the map.
  const scale=width/W;
  const top=Math.round((width<W?860:410)*(1-scale));
  return {top,scale};
}
function prepareWorld(sky,map,earth) {
  const {width,world}=map;
  const {row,haze}=worldMaterials[world];
  const single=row===undefined;
  const skies=document.getElementById(single?'sky-'+world:'worldSkies');
  const sw=Math.floor(skies.naturalWidth/(single?1:2)), sh=Math.floor(skies.naturalHeight/(single?1:2));
  const {top:skyTop,scale}=skyFrame(width);
  const sx=single?3:(row%2)*sw+3, sySky=single?3:Math.floor(row/2)*sh+3;
  function paintSky(g,offset) {
    const height=Math.round(H*scale);
    // The ribbons trail downwind. Mirror both halves of a wide panorama
    // together, without changing the position of the fold below.
    g.save();
    if(world==='paper' && game.wind<0) {
      g.translate(width,0);
      g.scale(-1,1);
    }
    if(offset>0) g.drawImage(skies,sx,sySky,sw-6,1,0,0,width,offset);
    g.drawImage(skies,sx,sySky,sw-6,sh-6,0,offset,width,height);
    // Soften the kites, bees and neon rails behind the playable layer.
    // Anchor the haze to the sky so it joins across the two wide-map canvases.
    if(haze) {
      const mist=g.createLinearGradient(0,offset,0,offset+height*.72);
      haze.forEach((color,i)=>mist.addColorStop(i/(haze.length-1),color));
      g.fillStyle=mist;
      g.fillRect(0,0,width,g.canvas.height);
    }
    g.restore();
    // Only the live HUD needs a dark band behind the score.
    if(sky!==generated || offset<=-164) return;
    const shade=g.createLinearGradient(0,offset,0,offset+164);
    shade.addColorStop(0,'#100d21de');
    shade.addColorStop(.5,'#100d2199');
    shade.addColorStop(1,'#100d2100');
    g.fillStyle=shade;
    g.fillRect(0,0,width,offset+164);
  }
  paintSky(sky,skyTop);
  // Only live matches can pan above world y=0. Keep editor thumbnails
  // independent so a preview cannot change the active match's sky.
  if(sky===generated) {
    if(skyTop<0) {
      if(upperWorldSky?.canvas.width!==width) {
        upperWorldSky=layer(width);
        upperWorldSky.canvas.height=-skyTop;
        upperWorldSky.imageSmoothingEnabled=false;
      }
      paintSky(upperWorldSky,0);
    } else upperWorldSky=null;
  }

  if(single) paintExpansionEarth(earth,map);
  else paintAtlasEarth(earth,map,row);
  const fade=earth.createLinearGradient(0,751,0,831);
  fade.addColorStop(0,'#241b2900');
  fade.addColorStop(.67,'#241b2950');
  fade.addColorStop(1,'#241b29');
  earth.fillStyle=fade;
  earth.fillRect(0,751,width,90);
}

// The editor and setup cards share the same layered scenery as a match.
// Keeping their canvases separate protects the paused game's cached ground.
function fieldPreview(width) {
  const picture=layer(width),sky=layer(width),stone=layer(width);
  let world,leftward;
  function paint() {
    const {map,tanks,wind}=game;
    const reversed=map.world==='paper' && wind<0;
    if(map.world) {
      if(world!==map.world || leftward!==reversed) prepareWorld(sky,map,stone);
      paintWorld(picture,sky,map,stone);
    } else {
      drawValley(picture,map.width);
      paintMap(picture,map);
      paintRim(picture,game.land,[],false);
    }
    world=map.world;
    leftward=reversed;
    paintMaterials(picture);
    drawHazards(picture);
    if(map.world) drawWorldAtmosphere(picture);
    else drawAtmosphere(picture);
    drawEnvironment(picture);
    for(const tank of tanks) {
      if(tank.boss) drawKiln(picture,tank,false);
      picture.save();
      picture.translate(tank.x,tank.y);
      drawTankModel(picture,tank);
      picture.restore();
      if(tank.boss) drawKiln(picture,tank,true);
    }
  }
  return {canvas:picture.canvas,paint};
}

function paintAtlasEarth(g,map,row) {
  const {width,world}=map;
  const stone=document.getElementById('worldEarth');
  const w=stone.naturalWidth, h=stone.naturalHeight/4;
  const top=map.world==='ocean'?490:428, sy=Math.round(row*h)+3;
  // Keep the large fossils and lander out of the reflected edges.
  const anchor={moon:.91,jungle:.12,ocean:.07,bell:.5}[world];
  const zoom=width===mapSizes.massive?1.32:1;
  g.save();
  g.translate(0,(680-90)*(1-zoom));
  drawPanorama(g,width,()=>{
    // Extend the dark upper rock into the highest optional sandbox peaks.
    g.save();
    g.translate(0,top);
    g.scale(1,-1);
    g.drawImage(stone,0,sy,w,108,0,0,W,165);
    if(world==='ocean') g.drawImage(stone,0,sy+108,w,44,0,165,W,68);
    g.restore();
    g.drawImage(stone,0,sy,w,Math.floor(h)-6,0,top,W,860-top);
  },anchor,zoom);
  g.restore();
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
}

function paintWorld(g,sky,map,earth,first=0,end=game.land.length) {
  const {land:ridge,scars}=game;
  const {cap,rim,face,dark,soil}=worldMaterials[map.world];
  const random=randomStream(Math.imul(map.seed,0x7145da39));
  g.drawImage(sky.canvas,0,0);
  if(game.hazards.feature?.kind==='pinball') paintBumperMounts(g,game.hazards.feature.bumpers);
  g.save();
  g.beginPath();
  // One continuous contour avoids hundreds of intersecting clip rectangles.
  g.moveTo(first*CELL,H);
  for(let i=first;i<end;) {
    const y=ridge[i];
    g.lineTo(i*CELL,y);
    do {i++;} while(i<end && ridge[i]===y);
    g.lineTo(i*CELL,y);
  }
  g.lineTo(end*CELL,H);
  g.closePath();
  g.clip();
  g.drawImage(earth.canvas,0,0);
  g.restore();

  paintSurfaceDetails(g,map,first,end);
  // Draw the continuous rim last, so plants and rocks never obscure
  // the collision edge. Follow every vertical step with a dark keyline.
  // Consume the same grain sequence as a full repaint.
  for(let i=0;i<first;i++) random();
  for(let i=first;i<end;i++) {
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
    if(map.world==='pinball') {
      // Narrow the neon bands on steep steps so the dark blue edge
      // stays close to the playable surface, even on a vertical wall.
      const steep=depth>5;
      g.fillStyle=dark;
      g.fillRect(x,y,CELL,depth+23);
      g.fillStyle=face;
      g.fillRect(x,y,CELL,depth+(cut?9:15));
      g.fillStyle=rim;
      g.fillRect(x,y,CELL,depth+(cut?4:steep?6:11));
      if(!cut) {
        g.fillStyle=cap;
        g.fillRect(x,y,CELL,depth+(steep?3:5));
      }
      continue;
    }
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

function paintSurfaceDetails(g,map,first,end) {
  const {world}=map, {cap,rim,face,dark}=worldMaterials[world];
  const left=spawnX(map,0),right=spawnX(map,1);
  const random=randomStream(Math.imul(map.seed,0x1f679ab));
  const rect=(c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);};
  // Separate seeds per tuft keep surviving plants in place through a blast.
  for(let i=2;i<Math.min(end+6,game.land.length-2);i+=2+Math.floor(random()*6)) {
    const x=i*CELL,y=game.land[i], trait=random();
    if(i<first-6) continue;
    if(game.scars[i]!==undefined || bellColumn(i) || poolAt(x) ||
      Math.abs(x-left)<60 || Math.abs(x-right)<60 || Math.abs(ground(x+4)-ground(x-4))>20) continue;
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
    text(t.name.toUpperCase(),index?1495:186,32,38,cream,true,110);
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
