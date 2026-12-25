// One pixel-art atlas for the shop, field selector and barrel readout.
// Each silhouette lives in a 12×12 grid inside a 14×14 tile.
const weaponMarks=[
  '      +++/     +***+/    +#***+/   +##**+/  +##**+/ +##**+/+****+/++**+/ +++',
  '    +**+/    *#**/    ****/     **/         / +**  +**/*#** *#**/**** ****/ **   **',
  '**  *  ****/ ** * **/  ***#   */    ## **/   +#* */  ** *+*/ **  **/**   * /     *',
  '    +#+/    #**/    *** / +  ***  +/+**  *  +**/***  +  ***/***     ***/ *       */ +       +',
  '    +####+/     ****/     *** /    ** */  +**   / +**  +**+/+**   *#**/     +****+/      ****/###########',
  '        +++/      **##+/    **####+/  **##**#*/ **##**#*/ ***##**/  ****/ +**/ *',
  '     +/    +*+/   +**#+/  +**#**+/ +*#****#+/++*******++/***********/#**###**#**',
  '+##+   +##+/***********/#*##*##*##*/ **     **/ **     **/ **     **/+##     ##+',
  '   +****+/  ***##**/ +**   **+/ **  +  **/ ** +** **/ +** + **+/  ***#***/   +***+/+#########+',
  '      +++++/      *****/       *##*/      *#* */     *#*  */    *#*/   *#*/  *#*/ **/+',
  '     +/  *  *  */   * * */    *#*/ ** #+# **/ +**###**+/    *#*/   * * */  *  *  */     *',
  '    + /    **  +/   **** */ + *##***/ *#**##**+/***##**#**/**##++##**/ **####**/   ****',
  '     +/    +*/    +**/   +****/  +#*****/ +##******/ *#*******/ *********/  *******/   +***+',
  '      +**/     +**/    +**/   +**/  +####**/  ****#*/    ***/   **/  **/ +',
  '   +***+/ +*     *+/*   ***   */*  *   *  */* *  +  * */* * +#+ * */*  * + *  */ +*  *  *+/   + * +/     *',
  '    * */  + * * +/ *  * *  */ * +   + */  * +#+ */  * +#+ */ * +   + */ *  * *  */  + * * +/    * *',
  '   +  +/    **/    ##/  +****+/ **####**/**********/+**+**+**+/+**+**+**+',
  '  +*    +*/ *      */*   +   **/*    *   */* +###*  */*    *   */*   +   **/ *      */  +*    +*'
].map(icon=>icon.split('/'));
// Each HUD and menu size has its own strip so the shared edges snap to
// actual pixels. Reuse those pixels when the HUD repaints every frame.
const weaponStrips=new Map();
function drawWeaponIcon(g,index,x,y,size) {
  let strip=weaponStrips.get(size);
  if(!strip) {
    strip=layer(weaponMarks.length*size,size);
    for(let i=0;i<weaponMarks.length;i++) paintWeaponIcon(strip,i,size);
    weaponStrips.set(size,strip);
  }
  g.drawImage(strip.canvas,index*size,0,size,size,x,y,size,size);
}
function paintWeaponIcon(g,index,size) {
  const rows=weaponMarks[index], c=weapons[index].color;
  const w=Math.max(...rows.map(r=>r.length));
  const ox=Math.floor((14-w)/2), oy=Math.floor((14-rows.length)/2);
  // Snap shared edges so fractional tile scales leave no seams between pixels.
  const edge=n=>Math.round(n*size/14);
  g.save();
  g.translate(index*size,0);
  for(const border of [1,0]) rows.forEach((row,j)=>{
    const top=edge(j+oy-border), bottom=edge(j+oy+1+border);
    for(let i=0;i<row.length;i++) if(row[i]!==' ') {
      const left=edge(i+ox-border), right=edge(i+ox+1+border);
      g.fillStyle=border?'#171226':row[i]==='+'?'#fff9c8':row[i]==='#'?'#ffde87':c;
      g.fillRect(left,top,right-left,bottom-top);
    }
  });
  g.restore();
}

// Painted seams show the material that will take the next hit. Keep the
// unbroken pale lip and its dark backing across every step of the ridge.
function paintMaterials(g,first=0,end=game.land.length) {
  const {land:ridge,hazards:{cover}}=game;
  for(let i=first;i<end;i++) {
    if(bellColumn(i)) continue;
    const kind=materialAt(i),x=i*CELL,y=ridge[i];
    if(kind==='earth') continue;
    const wall=Math.max(y,ridge[i-1]??y,ridge[i+1]??y);
    const built=cover[i] && y<cover[i].bottom;
    const ice=kind==='ice', road=kind==='road',rock=kind==='rock';
    const grain=(i*57^i*i*3)%11;
    if(built) {
      const bottom=Math.max(y+17,cover[i].bottom);
      g.fillStyle=ice?'#178fae':road?'#4b4358':rock?'#474762':'#8d503d';
      g.fillRect(x,y,CELL,bottom-y);
      g.fillStyle=ice?'#67d5e0':road?'#7b7685':rock?'#7c7c97':'#c47b4c';
      g.fillRect(x,y+6,CELL,Math.floor((bottom-y)*(.21+.025*grain)));
      for(let j=y+20+grain;j<bottom-5;j+=19) {
        g.fillStyle=ice?'#b5faff88':'#26172d55';
        g.fillRect(x,j,4,grain%6+2);
      }
      g.fillStyle='#192134';
      g.fillRect(x,y,4,wall-y+13);
      g.fillStyle=ice?'#c5fcff':road?'#f6d794':rock?'#c6c5ea':'#ffc075';
      g.fillRect(x,y,4,wall-y+5);
      if(ice || road && (i%6)<3) {
        g.fillStyle=ice?'#60ddff':'#e6a658';
        g.fillRect(x,y+6,4,4);
      }
    } else if(game.map.world==='pinball') {
      // Silver and gold inlays mark the material beneath the neon rail.
      g.fillStyle=rock?'#94a4c7':'#ffc068';
      g.fillRect(x,wall+17,CELL,3);
    } else {
      const base=wall+18;
      g.fillStyle=rock?'#1e2134':'#67393c';
      g.fillRect(x,base,4,rock?9+grain%6:7);
      g.fillStyle=rock?'#7b87a3':'#f1b666';
      if(rock && i%4!==0) g.fillRect(x,base+2,4,6);
      if(!rock) g.fillRect(x,base+2+grain%3,4,3);
      if(grain<5) {
        g.fillStyle=rock?'#b3c0db':'#e7a65a';
        g.fillRect(x,base+16+grain,4,3);
      }
    }
  }
}

function pixelRing(g,x,y,r,color,amount=1) {
  g.fillStyle=color;
  const n=Math.max(24,Math.round(r*.8));
  for(let j=0;j<n*amount;j++) {
    const a=2*Math.PI*j/n;
    g.fillRect(Math.round(x+r*Math.cos(a))-2,Math.round(y+r*Math.sin(a))-2,5,5);
  }
}
function tankGear(t) {
  const g=ctx, time=game.time;
  if(t.chuteOpen) {
    for(let x=-78;x<79;x+=6) {
      const y=-142-Math.round(44*Math.sqrt(1-(x/80)**2));
      g.fillStyle='#201626';
      g.fillRect(x,y-4,6,6-y-132);
      g.fillStyle=Math.floor((x+78)/24)%2?t.color:'#fff3cb';
      g.fillRect(x,y,6,-133-y);
      g.fillStyle='#583249';
      g.fillRect(x,-135,6,4);
    }
    for(const dir of [-1,1]) for(let i=0;i<28;i++) {
      g.fillStyle=i%2?'#e7e1ca':'#948d9e';
      g.fillRect(dir*Math.round(21+2*i),-49-3*i,3,4);
    }
  } else if(t.chute) {
    g.fillStyle='#54405c';g.fillRect(-t.dir*35-9,-52,19,21);
    g.fillStyle='#f1d4ae';g.fillRect(-t.dir*35-7,-50,15,12);
    g.fillStyle='#ad6655';g.fillRect(-t.dir*35-2,-50,4,14);
  }
  if(t.reflect || t.deflect || time-t.guardAt<.6) {
    const trigger=time-t.guardAt<.6;
    const color=t.reflect || t.guardKind==='reflect'?'#f5a2ff':'#66f8ec';
    const r=73+(trigger?Math.floor(42*(time-t.guardAt)):0);
    g.save();
    g.globalAlpha=trigger?1-(time-t.guardAt)/.6:.85;
    for(let n=0;n<64;n++) {
      if((n+Math.floor(time*6))%8===0) continue;
      const a=-Math.PI*n/63;
      const x=Math.round(Math.cos(a)*r),y=Math.round(Math.sin(a)*r)-15;
      g.fillStyle='#241835';
      g.fillRect(x-3,y-3,7,8);
      g.fillStyle=n%8===0?'#fff2e1':color;
      g.fillRect(x-2,y-2,5,6);
    }
    g.restore();
  }
  if(t.disabled) {
    g.fillStyle='#4b236a';g.fillRect(-40,-63,23,23);
    g.fillStyle='#edb3ff';
    for(let i=0;i<5;i++){
      g.fillRect(-39+4*i,-62+4*i,5,5);g.fillRect(-23-4*i,-62+4*i,5,5);
    }
  }
}

function drawTactics(g) {
  const {time,rules,hazards:h,wave}=game;
  const width=fieldWidth();
  g.save();
  const colors={solid:'#fa986d',bounce:'#ffdb73',wrap:'#75fafa'};
  // The actual ceiling is world y=0. When it is above the screen, keep
  // the rule indicator just under the scoreboard as in the original view.
  const view=g.getTransform();
  const visibleTop=Math.ceil((91-view.f)/view.d);
  const ceiling=Math.max(0,visibleTop);
  if(rules.walls!=='open') {
    const top=rules.ceiling==='open'?visibleTop:ceiling;
    for(const dir of [-1,1]) {
      const edge=dir===1?0:width-5;
      const bottom=ground(edge);
      for(let y=top+14;y<bottom;y+=22) {
        g.fillStyle='#23192d';g.fillRect(edge,y,5,15);
        g.fillStyle=colors[rules.walls];g.fillRect(edge,y+2,5,10);
      }
      const arrow=Math.min(bottom-22,top+151);
      if(arrow<top+16) continue;
      for(let j=-3;j<=3;j++) {
        const s=rules.walls==='wrap'?3-Math.abs(j):Math.abs(j);
        g.fillStyle=colors[rules.walls];
        g.fillRect(edge+dir*(8+4*s),arrow+4*j,5,5);
      }
    }
  }
  if(rules.ceiling!=='open') {
    g.fillStyle=colors[rules.ceiling];
    for(let x=0;x<width;x+=24) g.fillRect(x,ceiling,14,3);
  }
  for(const m of h.mines) if(!m.spent) {
    const x=Math.round(m.x), y=m.y;
    g.fillStyle='#191321';g.fillRect(x-19,y-13,38,13);g.fillRect(x-12,y-19,24,7);
    g.fillStyle=game.tanks[m.owner].color;g.fillRect(x-15,y-10,30,6);
    g.fillStyle=m.turn===game.turn?'#efecbc':Math.floor(time*4)%2?'#ff433e':'#ffb239';
    g.fillRect(x-5,y-21,10,8);
    if(isIcy(x)) {
      g.fillStyle='#73ddffde';g.fillRect(x-21,y-20,42,20);g.fillRect(x-15,y-27,30,7);
      g.fillStyle='#edffff';g.fillRect(x-15,y-28,30,4);g.fillRect(x-21,y-21,6,6);
      g.fillRect(x-7,y-14,14,3);g.fillRect(x-2,y-19,4,14);
    }
  }
  for(const t of game.tanks) if(time-t.pullAt<.48) {
    const n=Math.ceil(Math.abs(t.pullFrom-t.x)/7);
    const y=ground(t.pullFrom);
    g.fillStyle='#9df4e9';
    for(let i=0;i<n;i++) g.fillRect(t.x+(t.pullFrom-t.x)*i/n,t.y+(y-t.y)*i/n-26,5,3);
  }
  if(wave && time-wave.at<.62) {
    const p=(time-wave.at)/.62;
    g.globalAlpha=1-p;
    for(const n of [1,.75]) pixelRing(g,wave.x,wave.y,wave.r*n*Math.sqrt(p),'#ffe0f0');
    g.globalAlpha=1;
  }
  const a=h.pulse;
  if(a && time-a.at<1.12) {
    const progress=(time-a.at)/1.12, w=weapons[a.index];
    g.globalAlpha=Math.min(1,2*(1-progress));
    const r=Math.max(34,a.r)*Math.min(1,progress*3);
    pixelRing(g,a.x,a.y,r,w.color);
    if(a.from) pixelRing(g,a.from.x,a.from.y,65*(1-progress),w.color);
    if(a.pool) {
      for(let i=a.pool[0];i<=a.pool[1];i++) {
        const y=game.land[i]-h.depth[i];
        g.fillStyle=i%3?'#fffbd9':'#ffdc29';
        g.fillRect(i*4,y-Math.round(9*Math.sin(i+time*75)),5,9);
      }
    }
    text(a.missed?'NO SPACE':w.name.toUpperCase(),clamp(a.x,100,width-100),
      clamp(a.y-74-50*progress,138,770),26,w.color,true);
  }
  g.restore();
}

const sideColors=['#ffcf41','#79f3ff'];
function controlLabel(seat) {
  return isBot(seat)?'CPU':'P'+(seat+1);
}
function controlBadge(g,seat,x) {
  const bot=isBot(seat), color=bot?'#b4eaff':'#ffdc62';
  g.fillStyle='#171329';
  g.fillRect(x-32,19,64,28);
  g.fillRect(x-29,16,58,34);
  g.fillStyle=color;
  g.fillRect(x-29,19,58,28);
  drawText(g,controlLabel(seat),x,34,23,'#20162e');
}
function rosterHUD(g) {
  // Compact score strips leave the center clear for the shared wind.
  const sides=game.rules.teams==='sides';
  const seats=game.tanks.length, columns=seats>4?Math.ceil(seats/2):seats;
  if(g===ctx) {
    const shade=g.createLinearGradient(0,0,0,114);
    shade.addColorStop(.76,'#110e23'); shade.addColorStop(1,'#110e2300');
    g.fillStyle=shade;g.fillRect(0,0,W,114);
  }
  game.tanks.forEach((t,i)=>{
    g.save();
    let x;
    if(g===ctx) {
      const offset=Math.floor(i/2)*155;
      x=i%2?W-155-offset:10+offset;
    } else {
      // Centre each row independently, including five- and seven-seat games.
      const second=i>=columns, count=second?seats-columns:columns;
      x=Math.round((g.canvas.width+10-count*155)/2)+i%columns*155;
      if(second) g.translate(0,82);
    }
    const c=t.health?t.color:'#8b7b92';
    const active=t===current() && t.health;
    g.fillStyle=active?'#4b3549':'#241b37';g.fillRect(x,10,145,67);
    g.fillStyle=active?c:'#5b506b';g.fillRect(x,9,145,4);
    if(active) {
      g.fillRect(x,76,145,3);
      g.fillRect(x,12,3,65);g.fillRect(x+142,12,3,65);
    }
    drawText(g,t.name.toUpperCase(),x+43,31,24,c,false,76);
    drawText(g,t.health?String(t.health):'OUT',x+111,31,23,t.health?cream:c);
    g.fillStyle='#59475e';g.fillRect(x+10,47,125,7);
    g.fillStyle=c;g.fillRect(x+10,47,Math.ceil(125*t.health/t.maxHealth),7);
    if(t.shield){g.fillStyle='#9ff7ff';g.fillRect(x+10,47,Math.round(t.shield*1.6),7);}
    if(sides) drawText(g,teamName(t.team).toUpperCase(),x+28,65,16,sideColors[t.team]);
    drawText(g,controlLabel(i),x+(sides?67:27),65,16,isBot(i)?'#b4eaff':'#ffdc62');
    for(let n=0;n<game.rules.wins;n++) {
      g.fillStyle=n<game.score[t.team]?(sides?sideColors[t.team]:c):'#6d5973';
      g.fillRect(x+127-n*10,61,7,8);
    }
    g.restore();
  });
}
const tagClearance=126, activeTagLift=tagClearance+50;
// Keep names at a readable size when the camera fits a long battlefield.
// The portrait canvas displays the same battlefield across a much smaller width.
function markerScale(zoom=shotCamera.zoom) {
  return Math.max(1,(portraitLayout.matches?1.55:1)/zoom);
}
function markerLift(zoom) {
  return game.tanks.length>2?Math.ceil(50*(markerScale(zoom)-1)):0;
}
function tagPosition(t) {
  const y=Math.round(t.y), x=Math.round(t.x);
  if(game.practice && t.seat) return {x:clamp(x,70,fieldWidth()-70),top:y-135,w:65,h:38};
  const active=t===current() && game.phase==='aim';
  // Share each gap at the midpoint. A steep shot can slide the name away
  // from the barrel within that space without moving the pointer.
  const target=markerScale();
  let left=x-5, right=fieldWidth()-x-5;
  for(const other of game.tanks) if(t!==other && other.health) {
    const gap=Math.round(other.x)-x;
    if(gap<0) left=Math.min(left,-gap/2-5*target);
    else right=Math.min(right,gap/2-5*target);
  }
  const w=clamp(Math.floor(Math.min(left,right)),47,Math.round(47*target));
  const scale=w/47, h=(active?50:33)*scale;
  const offset=active?clamp((t.angle-68)*2,0,36)*t.dir:0;
  const center=clamp(x-offset,x-Math.max(0,left-w),x+Math.max(0,right-w));
  const top=Math.max(104,Math.round(y-(t.chuteOpen?200:tagClearance)-h));
  return {x:Math.round(center),top,w,h,active,scale};
}
function tankTag(t,{x:tagX,top,active,scale}) {
  if(game.practice && t.seat) return firingRange.target(t,tagX,top);
  const c=t.color, sides=game.rules.teams==='sides';
  ctx.save();
  ctx.translate(tagX,top);
  ctx.scale(scale,scale);
  ctx.fillStyle='#1b1529e6';ctx.fillRect(-47,0,94,29);
  ctx.fillStyle=sides?sideColors[t.team]:c;ctx.fillRect(-47,29,94,4);
  text(t.name.toUpperCase(),0,15,22,c,false,86);
  if(active) {
    const x=(Math.round(t.x)-tagX)/scale;
    ctx.fillStyle='#ffcf32';
    for(let j=0;j<5;j++)ctx.fillRect(x-14+j*3,35+j*3,28-j*6,3);
  }
  ctx.restore();
}
