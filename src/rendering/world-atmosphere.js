// Cosmetic particles have their own fixed distribution. Rewinding a shot
// needs only the simulation clock and the hazard state to reproduce a frame.
const fieldSpecks=Object.fromEntries(Object.values(mapSizes).map(width=>{
  const random=randomStream(0x24ad8fc7);
  const length=Math.round(192*width/W);
  return [width,Array.from({length},()=>({u:random(),v:random(),s:random(),phase:random()*Math.PI*2}))];
}));
const weatherSpecks=fieldSpecks[W];

function drawWorldAtmosphere(ctx,bounds) {
  const {map,hazards,scars,wind,time,rules:{world}}=game;
  const width=fieldWidth(), particles=fieldSpecks[width];
  const {top,scale}=skyFrame(width), skyLine=Math.round(top+85*scale);
  const surface=x=>ground(x)-Math.abs(hazards.depth[clamp(Math.floor(x/CELL),0,game.land.length-1)]);
  const wrap=x=>x-width*Math.floor(x/width);
  function block(color,x,y,w,h,alpha=1) {
    if(bounds && w>=0 && h>=0 && (x>bounds.right || x+w<bounds.left || y>bounds.bottom || y+h<bounds.top)) return;
    ctx.globalAlpha=clamp(alpha,0,1);
    ctx.fillStyle=color;
    ctx.fillRect(Math.round(x),Math.round(y),w,h);
  }
  function glint(x,y,color,a) {
    block(color,x-5,y-1,10,2,a*.8);
    block(color,x-1,y-6,2,12,a*.8);
    block('#ffffeb',x-2,y-2,4,4,a);
  }
  function rain(tropical) {
    const color=tropical?'#d7ffec':'#d7f0e2';
    const count=tropical?Math.round(112*width/W):particles.length;
    for(let i=0;i<count;i++) {
      const {u,v,s}=particles[i];
      const span=825-skyLine;
      const y=skyLine+(v*span+time*(490+260*s))%span;
      const slope=wind*(.014+.006*s);
      const x=wrap(u*width+slope*y), floor=surface(x);
      if(y>=floor) continue;
      const alpha=.10+.24*s;
      if(floor-y<8) {
        block(color,x-4,floor-7,3,3,alpha);
        block(color,x+3,floor-5,3,2,alpha);
        continue;
      }
      const h=Math.round(4+5*s);
      block(color,x,y-h,2,h,alpha);
      block(color,x-h*slope,y-h*2,2,h,alpha*.65);
    }
  }

  function frond(x,length,phase) {
    const sway=wind*1.6+Math.sin(time*1.7+phase)*4;
    for(let i=0;i<length;i++) {
      const t=i/length, y=skyLine+1+i*5;
      const stem=x+sway*t*t+Math.sin(4*t+phase)*9;
      block('#103e36',stem,y,4,6);
      if(i%3) continue;
      const side=i%2?1:-1;
      for(let j=0;j<5;j++) {
        const px=stem+side*j*4+(sway*j*.09);
        const py=y+Math.floor(j*j*.7);
        block('#0b4637',px,py,6,11-j);
        block(j<3?'#287342':'#65a34c',px,py,5,4);
      }
      if(i+3>=length) {
        const drop=(time*.58+phase)%1;
        block('#b3fff0',stem+side*16+sway*.36,y+17+drop*drop*66,3,5,1-drop);
      }
    }
  }

  function spillway(pool) {
    const {lip,dir,broken,left,right}=pool;
    let full=false;
    for(let x=left;x<right;x+=CELL) {
      if(hazards.depth[Math.floor(x/CELL)]>=4) {full=true;break;}
    }
    const wet=full && !broken;
    // The stone facing follows the surviving bank. Never paint a bridge
    // across a hole where a shot has cut away the original spillway.
    const cap=pool.surface-4;
    for(let j=-6;j<=8;j+=2) {
      const x=lip+j;
      for(let row=0;row<5;row++) {
        const y=cap+14+row*11;
        if(y<ground(x)+10) continue;
        const joint=(j+8+row*6)%14===0;
        block(joint?'#172e2c':row%2?'#285149':'#315750',x,y,2,10);
        if(!joint) block(wet?'#93ac74':'#45826b',x,y,2,2,.75);
      }
    }
    for(let j=0;j<10;j++) {
      const x=lip+dir*(j%4-2)*2;
      const y=cap+14+4*j;
      if(y<ground(x)+10) continue;
      block('#102527',x-2,y,7,5);
      block(wet?'#8cfcec':'#207276',x,y,3,5);
    }
    if(!wet) return;
    block('#f1fff0',lip-6,cap+15,14,4);
    const out=lip+dir*12;
    // Short, broken trickle, distinct from the flood after a breach.
    const drop=Math.min(94,surface(out+dir*8)-cap-15);
    for(let k=0;k<8 && drop>8;k++) {
      const t=(time*2.7+k/8)%1;
      const x=out+dir*t*9+wind*t*t*.46;
      const y=cap+6+t*t*drop;
      if(y+5<surface(x)) block(k%2?'#55dacf':'#c3fff4',x,y,3,5,1-t*.58);
    }
    const sparkle=(time*.61+lip/124)%1;
    const px=left+(right-left)*sparkle;
    if(hazards.depth[Math.floor(px/CELL)]>4) {
      glint(px,surface(px)-1,'#eaffff',Math.sin(sparkle*Math.PI)*.82);
    }
  }

  function moon() {
    for(let i=0;i<Math.round(40*width/W);i++) {
      const {u,v,phase}=particles[i];
      const x=u*width, y=top+(96+v*215)*scale;
      if(x>600*scale && x<1100*scale) continue;
      const light=Math.sin(phase+time*1.1);
      if(light>.83) glint(x,y,'#b2d8ff',(light-.83)*3.3);
    }
    if(!wind) return;
    // A powered beacon reports custom wind even on the airless map.
    const x=map.flag??1129, dir=Math.sign(wind), base=ground(x);
    let y=base-59;
    for(let dx=0;dx<65;dx+=CELL) y=Math.min(y,surface(x+dir*dx)-24);
    block('#181631',x-4,y-8,8,base-y+8);
    block('#afa8c9',x-2,y,3,base-y);
    block('#403864',x-11,base-8,22,8);
    block('#fb6373',x-3,y-14,6,6,.76+.24*Math.cos(6*time));
    for(let n=0;n<3;n++) {
      const pulse=(time*(1+Math.abs(wind)/12)+1-n/3)%1;
      for(let j=-3;j<=3;j++) {
        const px=x+dir*(12+n*17+10-Math.abs(j)*4);
        block('#101732',px-5,y+j*4-3,10,7);
      }
      for(let j=-3;j<=3;j++) {
        const px=x+dir*(12+n*17+10-Math.abs(j)*4);
        block('#65eafb',px-3,y+j*4-2,6,5,1-.48*pulse);
      }
    }
  }

  function bubble(x,y,r,alpha) {
    block('#44d6cd',x-r,y-r+2,r*2,r*2-4,alpha*.42);
    block('#65ffd4',x-r+2,y-r,r*2-4,2,alpha);
    block('#31a6a7',x-r+2,y+r-2,r*2-4,2,alpha);
    block('#c3fff0',x-r,y-r+2,3,r-1,alpha);
    if(r>4) block('#eefff0',x-r+2,y-r,4,3,alpha);
  }
  function vent(v) {
    const {x,left,right,top,bottom,active,brokenAt}=v;
    const age=active?0:time-brokenAt;
    const level=skyLine-5;
    if(!active && (brokenAt==null || age>=(bottom-level+20)/110)) return;
    const width=right-left,height=bottom-top;
    // The bright jet marks the lifting current. Bubbles keep their buoyancy
    // above it and spread into the light at the ocean surface.
    const count=Math.ceil(68*(bottom-level)/height);
    for(let i=0;i<count;i++) {
      const {u,v:offset,s,phase}=particles[(i+Math.floor(x))%particles.length];
      const speed=110+136*s, waterline=level+16*Math.sin(phase);
      const distance=bottom-waterline;
      const rise=(offset+time*speed/distance+x*.042)%1*distance;
      // On a broken vent only bubbles emitted before the impact survive.
      if(rise<age*speed) continue;
      const py=bottom-rise, jet=i%10<3;
      const plume=Math.min(1,rise/height), drift=Math.max(0,top-py);
      const spread=jet ? 12+plume*48 : width-12;
      const px=x+(u-.5)*(spread+drift*.95)
        +Math.sin(time*2.7+phase+5*plume)*(6+drift*.055);
      const r=3+Math.floor(s*(jet?7:5));
      // Include the full wake below a rising bubble.
      if(bounds && (px+10<bounds.left || px-10>bounds.right || py+20<bounds.top || py-10>bounds.bottom)) continue;
      if(py+r>=surface(px)) continue;
      const lift=clamp((py-top)/48,0,1)*clamp(1-age/.6,0,1);
      const opacity=(.55+.45*s)*(.56+.44*lift)*clamp((py-waterline)/64,0,1);
      if(jet && lift) block('#2af3c9',px-6,py+4,12,16,opacity*lift*.15);
      bubble(px,py,r,opacity);
    }
    if(!active) return;
    // Hot mineral veins beneath the edge and sparks at the vent mouth.
    for(let j=-4;j<=4;j++) {
      const px=(Math.floor(x/CELL)+j)*CELL,y=ground(px)+11;
      const heat=.7+.28*Math.sin(6*time+j);
      block('#ff5f38',px,y,4,Math.abs(j)%2?12:6,heat);
      block('#ffd569',px,y,4,4,heat);
      if(!(j%2)) continue;
      const count=Math.abs(j)===1?11:5;
      for(let k=0;k<count;k++) {
        const dx=4*Math.round(k*j*.24+Math.sin(j*2+k));
        block('#fa542b',px+dx,y+9+k*4,4,5,heat*(1-k/count));
      }
      const rise=(time*1.6+j*.31+2)%1;
      block('#ffa95b',px+j*rise*4,bottom-5-26*rise,3,4,1-rise);
    }
  }
  function ocean() {
    for(let i=0;i<Math.round(108*width/W);i++) {
      const {u,v,s,phase}=particles[i];
      const x=wrap(u*width+time*wind*(1+1.8*s)+8*Math.sin(time+phase));
      const y=skyLine+11+v*(645-skyLine)+5*Math.sin(phase+time*.86);
      if(y+6>=surface(x)) continue;
      const size=s>.86?4:2;
      block('#89ffe0',x,y,size,size,.33+.23*Math.sin(time*1.7+phase));
    }
    for(const v of hazards.vents) vent(v);
  }

  function shelf(s,state) {
    const lit=state.hits>0;
    const pulse=.76+.24*Math.sin(time*6);
    const seam=lit?'#ff8b23':'#bc7544';
    for(let x=s.left;x<s.right;x+=CELL) {
      const i=Math.round((x-s.left)/CELL);
      const col=x/CELL;
      if(state.hits===2 && scars[col]>=state.struckAt) {
        const age=time-scars[col];
        if(age<.64 && i%3===0) {
          const {s:shine,u,v}=weatherSpecks[i%weatherSpecks.length];
          const y=map.ridge[col]+10+32*v+age*age*510;
          if(y<ground(x)-10) {
            const px=x+(u-.5)*age*54;
            block('#334351',px,y,8,7);
            block(shine>.45?'#ffc472':'#a2bdc7',px,y,7,3);
          }
        }
        continue;
      }
      const y=ground(x)+30+4*Math.round(Math.sin(i*.83)+.7*Math.sin(i*1.8));
      block('#2b1d29',x,y-3,4,12);
      if(lit) block('#ff5c1a',x,y-8,4,22,pulse*.36);
      block(seam,x,y,4,6);
      if(lit) block('#fff493',x,y,4,3,pulse);
      if(i%12!==4) continue;
      for(let j=0;j<7;j++) {
        const px=x+4*(j%3)+Math.floor(j/3)*4;
        if(y+4*j<ground(px)+12) break;
        block('#432333',px-1,y+4*j,7,5);
        block(seam,px,y+4*j,4,4);
      }
      if(lit) {
        const t=(time*.96+x*.407)%1;
        block('#ffcb6e',x+8,y+28+48*t*t,4,5,1-t);
      }
    }
  }
  function bell() {
    const state=hazards.bell;
    if(!state || !map.bell) return;
    for(const s of state.shelves) shelf(s,state);
    const {left,right,top,bottom}=map.bell;
    const w=right-left, h=bottom-top;
    const age=state.struckAt==null?Infinity:time-state.struckAt;
    const flash=Math.max(0,1-age/.74);
    for(let x=left+8;x<right-8;x+=4) {
      const t=(x-left)/w;
      const y=bottom-h*(.03+.132*Math.sqrt(1-(2*t-1)**2));
      if(ground(x)>y) continue;
      if(flash) {
        block('#ffb325',x,y-8,4,24,flash*.68);
        block('#fff5b0',x,y,4,7,flash);
      }
      const sweep=(time*.25)%1;
      if(Math.abs(sweep-t)<.006) glint(x,y+3,'#ffec93',.76);
    }
    if(!state.hits) return;
    // Trace the engraved crack on the sprite sheet every four source pixels.
    const crack=[1236,1234,1234,1234,1233,1231,1229,1229,1225,1223,
      1220,1216,1215,1213,1212,1211,1205,1200,1199,1194,1196,1194,1190,
      1188,1185,1182,1183,1181,1179,1177,1175,1173,1170,1169,1170,1170,1170];
    for(let j=0;j<crack.length;j++) {
      const x=left+w*(crack[j]-1074)/366;
      const y=top+h*(126+j*4)/300;
      block('#ff7636',x-5,y,12,Math.ceil(h*.015),.24+.32*flash);
      block('#fff38c',x-2,y,5,Math.ceil(h*.014),.73+.24*Math.sin(6*time+j*.3));
    }
    if(!flash) return;
    for(let i=0;i<28;i++) {
      const {u,v,s}=weatherSpecks[i];
      const x=left+w*u+(u-.5)*age*175;
      const y=bottom-h*.14-age*(65+170*v)+age*age*300;
      block(s>.5?'#ffbb35':'#fff496',x,y,4,6,flash);
    }
  }

  function impacts() {
    for(let i=0;i<scars.length;i+=2) {
      const age=time-scars[i];
      if(!(age>=0 && age<1.6)) continue;
      const {u,v,s}=weatherSpecks[i%weatherSpecks.length];
      const source=i*CELL;
      if(world==='ocean') {
        const x=source+age*(wind*2+9*Math.sin(time*4+i));
        const y=surface(source)-age*(75+85*u);
        if(y<surface(x)-5) bubble(x,y,3+Math.round(3*s),1-age/1.6);
        continue;
      }
      const flight=.56+v;
      if(age>=flight) continue;
      const x=source+(u-.5)*age*162+wind*age*age*4;
      const y=surface(source)-.5*gravity()*age*(flight-age);
      if(y>surface(x)-6) continue;
      const a=1-age/flight;
      if(world==='moon') {
        const size=s>.65?5:3;
        block('#c8cbec',x,y,size,size,a);
      } else {
        block(world==='jungle'?'#d7fff1':'#ffe6b7',x,y,4,5,a);
        if(i%6===0) {
          block('#cde6e7',x-8,y+5,18,11,a*.19);
          block('#cde6e7',x-3,y-1,10,18,a*.16);
        }
      }
    }
  }

  ctx.save();
  if(world==='jungle') {
    rain(true);
    frond(42*scale,24,.6);
    frond(width-57*scale,31,2.1);
    for(const pool of hazards.reservoirs) spillway(pool);
  } else if(world==='moon') moon();
  else if(world==='ocean') ocean();
  else if(world==='bell') {rain(false);bell();}
  else drawExpansionAtmosphere(ctx,{particles,block,glint,surface,wrap,skyLine,scale});
  impacts();
  ctx.restore();
}
