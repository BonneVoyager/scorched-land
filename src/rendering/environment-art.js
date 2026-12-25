// Cosmetic details are indexed by position and simulation time. The editor
// can render the same silhouettes into a separate canvas without advancing a turn.
function warningCeiling(x,view) {
  if(!view) return -Infinity;
  // On wide screens both outer edges are clear below the score cards.
  const sx=x*view.a+view.e;
  const hudBottom=!portraitLayout.matches && (sx<560 || sx>1472)?96:156;
  return Math.ceil((hudBottom-view.f)/view.d);
}
function weatherBadge(x,y,mortars,view,tags=[]) {
  const many=game.tanks.length>2;
  const floor=warningCeiling(x,view)+20;
  let top=Math.max(floor,y-(many?211:191)-(tags.length?markerLift():0));
  let badge=x;
  // The target stays put. Route the badge above a nearby name or beside
  // it if the scoreboard leaves too little sky on a high ridge.
  function beside(cx,gap) {
    const left=cx>fieldWidth()-gap-22 || (cx>=gap+22 && x<=cx);
    return cx+(left?-gap:gap);
  }
  for(const tag of tags) if(tag) {
    if(Math.abs(badge-tag.x)>=tag.w+23 || top+26<=tag.top || top-22>=tag.top+tag.h) continue;
    if(tag.top-30>=floor) top=tag.top-30;
    else badge=beside(tag.x,tag.w+25);
  }
  const mortar=mortars.find(m=>Math.abs(m.x-badge)<46 && Math.abs(m.top-top)<54);
  if(mortar) badge=beside(mortar.x,48);
  return {x:badge,top};
}

function drawEnvironment(g,mortars=[],bounds,tags) {
  const {environment:e,time,wind,hazards,land}=game;
  if(!e) return;
  const field=fieldWidth();
  const f=e.forecast;
  // Start rain and lightning above the extended sky on wider fields.
  const weatherTop=field>W?skyFrame(field).top-120:85;
  const rect=(color,x,y,w,h,opacity=1)=>{
    if(h<=0 || w<=0 || opacity<=0) return;
    if(bounds && (x>bounds.right || x+w<bounds.left || y>bounds.bottom || y+h<bounds.top)) return;
    g.globalAlpha=clamp(opacity,0,1);
    g.fillStyle=color;
    g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
  };
  const line=(color,x,y,u,v,size,opacity=1)=>{
    if(opacity<=0) return;
    if(bounds && (Math.max(x,u)+size<bounds.left || Math.min(x,u)-size>bounds.right ||
                  Math.max(y,v)+size<bounds.top || Math.min(y,v)-size>bounds.bottom)) return;
    const steps=Math.max(1,Math.ceil(Math.max(Math.abs(x-u),Math.abs(y-v))/3));
    // Keep the overlapping pixel steps of each streak, but set its ink once.
    g.globalAlpha=clamp(opacity,0,1);
    g.fillStyle=color;
    for(let i=0;i<=steps;i++) {
      g.fillRect(Math.round(x+(u-x)*i/steps-size/2),Math.round(y+(v-y)*i/steps-size/2),size,size);
    }
  };
  const arc=(ax,ay,bx,by,alpha)=>{
    const n=Math.max(2,Math.ceil(Math.hypot(ax-bx,ay-by)/18));
    let px=ax,py=ay;
    for(let i=1;i<=n;i++) {
      const sway=i===n?0:Math.sin(i*42.1+Math.floor(time*15));
      const x=ax+(bx-ax)*i/n+sway*12,y=ay+(by-ay)*i/n+sway*7;
      line('#9a72ff',px,py,x,y,10,alpha*.58);
      line('#99f9ff',px,py,x,y,6,alpha);
      line('#fffdd5',px,py,x,y,3,alpha);
      if(i%5===3) line('#c8faff',px,py,px+sway*42,py+23,4,alpha*.7);
      px=x;py=y;
    }
  };

  g.save();
  if(f) {
    // Match the altitude of the current in stepBallistic. Tracers are
    // brightest in the fastest band and dissipate close to the ridge.
    const storm=f.kind==='storm', lava=f.kind==='eruption';
    const color=lava?'#ff8b3c':storm?'#6478c5':'#3be5ea';
    // A high shot can expose the upper edge of the weather layer.
    const start=weatherTop-144;
    const shade=g.createLinearGradient(0,start,0,365);
    shade.addColorStop(0,color+'00');
    shade.addColorStop((weatherTop-start)/(365-start),color+(storm?'56':'26'));
    shade.addColorStop(1,color+'00');
    rect(shade,0,start,field,365-start);
    const particles=lava?weatherSpecks:fieldSpecks[field];
    const height=835-weatherTop;
    for(const {u,v,s,phase} of particles) {
      if(lava) {
        const rise=(v+time*(.17+s*.15))%1;
        const x=f.x+(u-.5)*(140+rise*270)+Math.sin(time+phase)*18;
        const y=ground(f.x)-rise*310;
        if(y<ground(x)) rect(s>.6?'#ffec82':'#ff763b',x,y,3+s*3,4+s*4,(1-rise)*s);
      } else {
        const sample=storm?weatherTop+5+(v*height+time*(630+390*s))%height:
          weatherTop+29+v*(385-weatherTop)+Math.sin(phase+time)*8;
        const drift=storm?sample*wind*.012:time*e.flow*(1.2+s);
        const x=((u*field+drift)%field+field)%field;
        if(sample>=ground(x)) continue;
        const visibility=clamp((sample-weatherTop-18)/64,0,1);
        if(storm) {
          const length=8+s*14;
          line('#abdbff',x,sample,x-wind*.012*length,sample-length,3,(.14+.24*s)*visibility);
        } else if(s>.57) {
          const strength=clamp((418-sample)/150,0,1)*s*visibility, dir=Math.sign(e.flow);
          rect('#befbff',x,sample,20+s*34,3,.37*strength);
          const tip=x+(dir>0?20+s*34:0);
          rect('#e8fffe',tip,sample-1,5,5,.7*strength);
          if(s>.95) for(const dy of [-1,1]) {
            line('#ccffff',tip,sample,tip-dir*8,sample+dy*6,3,.72*strength);
          }
        }
      }
    }
  }

  for(const t of e.towers) {
    const {x,top,a,b}=t;
    if(t.fallen!==null) {
      const p=(time-t.fallen)/.67;
      if(p<1) for(let j=0;j<20;j++) {
        const dx=(j%7-3)*p*32,dy=p*p*165-42*Math.sin(p*Math.PI)*(j%3);
        rect(j%2?'#e7b662':'#5a586c',x+dx+Math.sin(9*j)*36,top+dy,11,7,1-p);
      }
      continue;
    }
    const hot=t.fuse!==null;
    // The upper strip is the exact collision surface, with high contrast
    // against exposed sky. Cross-bracing indicates the vulnerable support.
    for(let i=a;i<=b;i++) {
      const floor=t.feet[i-a];
      rect('#21182f',i*CELL,Math.max(top,land[i]),CELL,floor-Math.max(top,land[i]));
    }
    for(const offset of [-32,0,32]) {
      const floor=t.feet[offset/CELL+10];
      rect('#69435b',x+offset-5,top+15,12,floor-top-10);
      rect('#bd7360',x+offset-5,top+17,4,floor-top-16);
      rect('#361f3f',x+offset-8,floor-8,20,10);
      rect('#bc7163',x+offset-6,floor-8,16,4);
      if(!offset) continue;
      line('#88505b',x,top+19,x+offset,floor-9,6);
      line('#cc8c67',x+offset,top+19,x,top+52,6);
    }
    rect('#271b33',x-40,top,84,20);
    rect(hot?'#ff5266':'#f6ae45',x-40,top+4,84,10);
    for(let k=0;k<6;k++) {
      rect('#432a3b',x-39+k*14,top+4,7,5);
      rect('#432a3b',x-36+k*14,top+9,7,5);
    }
    rect('#ffefad',x-40,top,84,4);
    for(const d of [-1,1]) {
      rect('#231931',x+d*32-4,top-23,9,23);
      rect('#ffc865',x+d*32-3,top-15,4,10);
      rect('#2b1938',x+d*32-7,top-29,15,15);
      rect(hot?'#ff453d':'#49e9ff',x+d*32-4,top-26,9,9,.78+.22*Math.sin(time*5));
      rect('#fff8d9',x+d*32-3,top-25,5,4);
    }
  }

  for(const tree of e.trees) {
    const x=tree.x, y=ground(x), crop=tree.spent;
    if(poolAt(x)) continue;
    if(crop) {
      rect('#301931',x-6,y-12,12,12);
      rect('#a95640',x-3,y-10,5,10);
      continue;
    }
    const sway=Math.sin(time*2+x)*2+wind*.18;
    const sprite=groveSprites[game.rules.world];
    const h=12+Math.floor(Math.sin(x*5)*3)+((x>>2)%4),mirror=Math.sin(x)>.1?-1:1;
    g.save();
    g.imageSmoothingEnabled=false;
    g.globalAlpha=1;
    g.translate(x,Math.round(y));
    g.transform(mirror,0,-sway/(4*h),1,0,0);
    const width=(x>>2)%3===1?52:44;
    g.drawImage(sprite,-width/2,-4*h,width,4*h);
    g.restore();
    if(tree.lit===null) continue;
    for(let i=0;i<3;i++) {
      const tx=x+sway+(i-1)*11,ty=y-3*h+(i===1?-8:0);
      const rise=24+14*Math.sin(i*8+x+time*11);
      for(let j=0;j<6;j++) {
        const width=21-j*3;
        const dx=wind*.14*j+Math.sin(time*12+j+i)*5;
        rect(j<2?'#ff4924':'#ff822d',tx+dx-width/2,ty+10-rise*j/5,width,10);
        rect('#ffe257',tx+dx-width/4,ty+13-rise*j/5,width/2,6);
      }
      const ash=(time*1.35+i*.31)%1;
      rect('#ffc54b',tx+ash*wind*1.8,ty-rise-ash*32,4,5,1-ash);
    }
  }

  if(f && f.x && !e.resolved) {
    const storm=f.kind==='storm',x=f.x, y=ground(x)-Math.abs(hazards.depth[Math.floor(x/CELL)]);
    const c=storm?'#b4ebff':'#ff945d', r=storm?74:88;
    const pulse=.68+.24*Math.sin(time*4);
    // Mark the exact strike line and the danger radius on the ridge.
    for(let i=0;i<14;i++) rect(c,x-2,y-14-i*12,4,6,pulse*(1-i*.04));
    for(let dx=-r;dx<r;dx+=12) {
      const px=clamp(x+dx,0,field-1);
      rect(c,px,ground(px)-7,7,5,pulse);
    }
    const view=tags && game.phase==='aim' && shotCamera.atFit?g.getTransform():null;
    const {x:badge,top:ly}=weatherBadge(x,y,mortars,view,tags);
    if(badge!==x) line(c,badge,ly+12,x,y-170,3,pulse);
    for(let j=-5;j<=5;j++) {
      const width=40-6*Math.abs(j);
      rect('#21162e',badge-width/2,ly+j*4,width,5);
      if(width>9) rect(c,badge-width/2+4,ly+j*4,width-8,5);
    }
    if(storm) {
      for(let j=0;j<6;j++) rect('#2e1d53',badge+(j<3?2-j*2:8-j*2)-4,ly-10+j*4,7,4);
    } else {
      rect('#662537',badge-3,ly-10,6,12);
      rect('#662537',badge-3,ly+5,6,5);
    }
  }
  if(e.strike) {
    const {kind,x,y,at}=e.strike,p=(time-at)/.92;
    if(kind==='storm' && p<.58) {
      arc(x+wind*3,weatherTop-5,x,y,1-p/.58);
      rect('#beeaff',x-14,y-12,28,21,1-p/.58);
    } else if(kind==='eruption' && p<1) {
      for(let i=0;i<62;i++) {
        const {u,s,v}=weatherSpecks[i];
        const rise=(4*p*(1-p))*(50+212*s);
        const px=x+(u-.5)*(58+285*p), py=y-rise+v*22;
        const d=6+8*s;
        rect('#862439',px-2,py-2,d+4,d+4,1-p);
        rect(i%3?'#ff6427':'#ffc02d',px,py,d,d,1-p);
        rect('#ffffb1',px+2,py,5,4,1-p);
      }
    }
  }
  if(e.arcs && time-e.arcs.at<.72) {
    const alpha=1-(time-e.arcs.at)/.72;
    for(const link of e.arcs.links) arc(...link,alpha);
    for(const [a,b] of e.arcs.pools) for(let i=a;i<=b;i++) {
      rect(i%3?'#fffca4':'#98f8ff',i*CELL,land[i]-hazards.depth[i]-5+5*Math.sin(i+time*30),4,8,alpha);
    }
  }
  g.restore();
}

function drawWeatherHUD(g,stacked) {
  const e=game.environment,f=e?.forecast;
  if(!f) return;
  const {kind,remaining}=f;
  const delay=remaining===1?'THIS TURN':'IN '+remaining+' TURNS';
  const air=e.flow? (e.flow>0?'+':'')+(e.flow/8)+' M/S':'';
  const label=kind==='current'?'CURRENT '+air+' · SHIFT '+remaining:
    kind==='storm'?'STORM '+air+' · '+delay:'ERUPTION · '+delay;
  const color=kind==='eruption'?'#ffaf6f':'#a2edff';
  if(stacked) return portraitNotice(g,label,color,true);
  g.save();
  g.fillStyle='#151026df';
  g.fillRect(1064,109,365,31);
  g.fillStyle=color;
  g.fillRect(1064,109,4,31);
  text(label,1247,125,21,color);
  g.restore();
}


// One 13-pixel-wide silhouette per world. Stamp into small offscreen sprites
// once so groves can sway independently without repainting every leaf.
const groveSprites={};
for(const [world,colors,glyph] of [
  ['paper',['#1b1033','#273a80','#c82042','#ff6957','#fff2c5','#753b47'],
   '      1/     151/    15431/   1543331/  154333321/ 15433332221/  11211311/  154344331/ 15443333221/1111332211111/   133321/     161/     161/     161/    16611'],
  ['hive',['#321037','#953041','#ffa62e','#ffeb5d','#fff4d6','#884126'],
   '     111/    15541/   154431/111154331111/155543333451/ 14332223441/  112332111/   144341/  15434331/  14331321/   111611/    161/  14161 11/   166141/    161'],
  ['forge',['#141733','#434c65','#7c8797','#fc8639','#fff1ad','#a64925'],
   '      1/     151  1/     141 151/     141 141/ 11 13331141/ 15113221131/ 14113221131/ 13113221321/ 13113221321/  1313221321/  133322221/   1113211/    1321/    1321/   133221'],
  ['pinball',['#270a42','#78158e','#ff318c','#fca5c5','#fff5dc','#38f8ff'],
   '      1/     161/     161/    15431/    14321/1111433321111/1644433333361/ 14433333321/  143333321/   1333321/  143332321/ 13321112221/16111 61 1161/     161/    16661'],
  ['glacier',['#112b5a','#084585','#1c92b5','#7beff7','#f7feff','#4f7b9b'],
   '      1/     151/    15431/    14321/   1544321/  155444321/   1443321/  154433221/ 15555444321/  143333221/ 15444333221/1555444332221/1111133211111/     161/     161'],
  ['desert',['#191c36','#12565a','#29924f','#8dd553','#ff7583','#ffe868'],
   '      55/     1561/    144321/    143321/ 11 143321 11/1431142321143/1431143321143/1431143321132/1433143333321/ 12214332221/  11142321/    143321/    143321/    143221/    132221'],
  ['jungle',['#172039','#115543','#428f41','#a5d244','#ffde51','#9f533f'],
   '     111/   1144431/  1444333311/ 143333244431/1133253444331/1443223333221/143322235221/132221622121/ 1121162111/  12 161 1/   11661/    161/    161/    161/   16611'],
  ['moon',['#1d173c','#423984','#8f69ed','#5ec1f0','#c8fcff','#fff8af'],
   '      1/     151/     1541/  1  1431/ 141 1431  1/ 15311431 141/  14314311451/  1431431431/1  131331431/141 1331331/ 143143131/  14343131/   132231/    13221/    12221'],
  ['ocean',['#231941','#672e88','#ba3dc4','#ff83c8','#ffe2d3','#fff6bd'],
   '       14/     1 151/    151141/ 14 141431 1/151  1431 151/141  1431 141/13114131 1431/ 13451311431/ 1243134431/  12213221 4/    143111151/    14333331/     232221/    13221/    13221'],
  ['bell',['#171b34','#163948','#326065','#82b5c5','#d2f9fa','#ac694c'],
   '      1/     151/     141/    15431/   1544321/    14321/   1543321/  154333221/   1433321/  154333321/ 15443223321/1533222222321/ 11112221111/     161/     161']
]) {
  const sprite=document.createElement('canvas'),rows=glyph.split('/');
  sprite.width=13;sprite.height=rows.length;
  const g=sprite.getContext('2d');
  rows.forEach((row,j)=>{
    for(let i=0;i<row.length;i++) if(row[i]!==' ') {
      g.fillStyle=colors[Number(row[i])-1];
      g.fillRect(i,j,1,1);
    }
  });
  groveSprites[world]=sprite;
}
