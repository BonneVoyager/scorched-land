const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run() {
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true,viewport:{width:1254,height:706}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.clock.install({time:new Date(10000)});
    await page.clock.pauseAt(new Date(15000));
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href+'?seed=0');
    await page.clock.runFor(64);

    // A real Salvo lands twice on Rust while the camera follows the third
    // shell. Damage combines on screen, but the score still counts one hit.
    const salvo=await page.evaluate(()=>{
      newMatch(0,{mode:'sandbox',wind:'off',supplies:'off'},false);
      input({type:'weapon',index:3});
      input({type:'press'});
      for(let i=0;i<172;i++) session.step();
      input({type:'release'});
      for(let i=0;i<330;i++) session.step();
      return {health:game.tanks[1].health,damage:game.stats[0].damage,
        hits:game.stats[0].hits,losses:game.labels.map(l=>l.loss)};
    });
    assert.deepEqual(salvo,{health:73,damage:7,hits:1,losses:[7]});

    const readings=await page.evaluate(()=>{
      newMatch(14,{mode:'sandbox',seats:4,world:'forge',mapSize:'compact',weather:'storm'},false);
      const t=game.tanks[0];
      dealDamage(t,10);
      dealDamage(t,9);
      dealDamage(t,6,'fall');
      battleNotice(t.x,t.y-190,'CRATE LOST','#ff9965');
      const g=layer(), recorded=[];
      g.fillText=(label,x,y)=>recorded.push({label,x,y});
      const before=JSON.stringify(game);
      // Push all four readouts up against the forecast.
      drawNotices(g,{a:1,d:1,e:0,f:-t.y+200},true);
      if(JSON.stringify(game)!==before) throw Error('Readouts changed simulation');
      return recorded;
    });
    assert.deepEqual(readings.map(r=>r.label),['BLOCK','−4','FALL  −6','CRATE LOST']);
    for(const [i,r] of readings.entries()) {
      assert(r.y>=225 && r.y<805,'Feedback clears the tracks at y=200 and stays inside the field');
      for(const other of readings.slice(0,i)) assert(Math.abs(other.y-r.y)>45,'Separate stacked labels');
    }

    // On the high Compact launching pad, the name and scoreboard used to
    // cover all but one sample of the path at full power.
    const visible=await page.evaluate(()=>{
      newMatch(3,{mode:'sandbox',wind:'off',mapSize:'compact',seats:4},false);
      setAngle(87);
      input({type:'press'});
      for(let i=0;i<240;i++) session.step();
      shotCamera.reset();
      const {z,ty}=shotCamera.view;
      const tag=tagPosition(current());
      let dots=0;
      const fill=ctx.fillRect;
      ctx.fillRect=function(x,y,w,h) {
        if(this.fillStyle!==cream || w!==h || y*z+ty<96) return;
        if(y+h<tag.top || y>tag.top+tag.h || x>tag.x+tag.w || x+w<tag.x-tag.w) dots++;
      };
      try {guide(current(),{d:z,f:ty});} finally {ctx.fillRect=fill;}
      return dots;
    });
    assert(visible>=4,'Steep shots leave a visible guide');

    // Measure both warnings at the same live target. The cyan badge
    // should stay beside the mortar, with the strike itself unmoved.
    const warnings=await page.evaluate(()=>{
      newMatch(14,{mode:'sandbox',world:'forge',seats:4,mapSize:'compact',
        objective:'boss',weather:'storm',forecastInterval:1,wind:'off'},false);
      const {x}=game.environment.forecast;
      const g=layer(), icons=[];
      g.fillRect=function(left,top,w,h) {
        if(this.fillStyle==='#b4ebff' && w===32 && h===5) icons.push(left+w/2);
      };
      const targets=mortarWarnings();
      drawEnvironment(g,targets);
      game.tanks[1].disabled=true;
      drawEnvironment(g,mortarWarnings());
      return {x,target:targets[0].x,icons};
    });
    assert.equal(warnings.x,warnings.target);
    assert(Math.abs(warnings.icons[0]-warnings.target)>42);
    assert.equal(warnings.icons[1],warnings.x,'Weather badge returns when the mortar is jammed');

    // At full-map scale, names should remain legible without taking a
    // neighbour's space. Check a steep barrel and the highest warning pads.
    for(const viewport of [{width:1254,height:706},{width:390,height:844}]) {
      await page.setViewportSize(viewport);
      await page.clock.runFor(64);
      await page.evaluate(()=>{
        for(const [world,mapSize,seed] of [['ocean','massive',390],['moon','compact',18],['jungle','compact',5]]) {
          newMatch(seed,{mode:'sandbox',world,mapSize,weather:'storm',seats:8,objective:'hill'},false);
          setAngle(88);
          render();
          const {z,ty}=shotCamera.view, tags=game.tanks.map(tagPosition);
          const x=game.environment.forecast.x;
          const badge=weatherBadge(x,ground(x),[],{a:z,d:z,e:0,f:ty},tags);
          for(const [i,t] of tags.entries()) {
            if(t.top*z+ty<150 || t.x<t.w || t.x+t.w>fieldWidth()) throw Error('Clipped name on '+world);
            if(tags.slice(i+1).some(n=>Math.abs(n.x-t.x)<n.w+t.w)) throw Error('Names overlap on '+world);
            if(Math.abs(t.x-badge.x)<t.w+20 && badge.top+25>t.top && badge.top-20<t.top+t.h)
              throw Error('Hidden strike warning on '+world);
          }
          if(mapSize==='massive' && Math.max(...tags.map(t=>t.w*z))<46) throw Error('Tiny overview names');
        }
        newMatch(123,{mode:'sandbox',mapSize:'massive',seats:4,objective:'volley',starter:'first'},false);
        const first=current();
        input({type:'press'});
        input({type:'release'});
        let locked;
        const fill=ctx.fillText;
        ctx.fillText=function(label,x,y,...args) {
          if(label==='LOCKED') locked=y;
          fill.call(this,label,x,y,...args);
        };
        try { render(); } finally { ctx.fillText=fill; }
        if(!(locked+12<tagPosition(first).top)) throw Error('Volley status obscures a name');

        newMatch(42,{mode:'sandbox',world:'desert',mapSize:'standard',seats:8,objective:'boss',
          deployment:'balanced',weather:'storm',reactions:true},false);
        setAngle(88);
        render();
        const view=shotCamera.view;
        const [warning]=mortarWarnings({a:view.z,d:view.z,e:view.tx,f:view.ty});
        const highest=warning.top-(warning.beside?5:32);
        if(highest*view.z+view.ty<(portraitLayout.matches?151:141)) throw Error('Clipped mortar warning');
        if(warning.top+(warning.beside?22:26)>tagPosition(current()).top) throw Error('Mortar over a name');
      });
    }
    await page.setViewportSize({width:1254,height:706});
    await page.clock.runFor(64);

    // Both basins have the same surface despite their different floor depths.
    const basins=await page.evaluate(()=>{
      newMatch(123,{mode:'sandbox',mapSize:'massive',supplies:'off'},false);
      shotCamera.reset();
      const map=document.getElementById('minimap'), g=map.getContext('2d');
      const xs=[110,130,180,200];
      xs.forEach((x,n)=>{
        const i=Math.floor(x*game.land.length/map.width), depth=n%2?144:96;
        game.land[i]=500+depth;
        game.hazards.depth[i]=n<2?depth:-depth;
      });
      drawNavigator();
      return xs.map(x=>{
        const row=n=>Array.from(g.getImageData(x,n,1,1).data);
        const top=Math.round((500-150)*map.height/690);
        return {above:row(top-1)[3],surface:row(top),inside:row(top+4)};
      });
    });
    assert.deepEqual(basins[0],basins[1]);
    assert.deepEqual(basins[2],basins[3]);
    for(const [i,pool] of basins.entries()) {
      assert.equal(pool.above,0);
      assert.notDeepEqual(pool.surface,pool.inside);
      for(const [r,,b,a] of [pool.surface,pool.inside]) assert(a && (i<2?b>r:r>b));
    }

    const flight=await page.evaluate(()=>{
      newMatch(888,{mode:'sandbox',world:'forge',mapSize:'compact',weather:'storm',
        gravity:60,wind:'off',supplies:'off'},false);
      selectWeapon(1);
      setAngle(88);
      input({type:'press'});
      for(let i=0;i<242;i++) session.step();
      input({type:'release'});
      const launch=[];
      for(let i=0;i<100;i++) {
        session.step();
        if(i%4===3) {
          render();
          const {ty,z}=shotCamera.view;
          launch.push(game.shots[0].y*z+ty);
        }
      }
      newMatch(123,{mode:'sandbox',world:'moon',wind:'off'},false);
      setAngle(88);
      input({type:'press'});
      for(let i=0;i<240;i++) session.step();
      input({type:'release'});
      const sample=()=>{
        render();
        const {ty,z}=shotCamera.view;
        return game.shots[0].y*z+ty;
      };
      const heights=[];
      for(let i=0;i<500;i++) {
        session.step();
        if(i%6===5) {
          const y=sample();
          if(game.shots[0].y<-600) heights.push(y);
        }
      }
      shotCamera.toggle();
      return {launch,heights,fixed:sample()};
    });
    assert(flight.launch.every(y=>y>100),'Steep launches stay below the scoreboard');
    assert(flight.heights.length>40 && flight.heights.every(y=>y>100 && y<810));
    assert(flight.fixed<0,'Fixed camera still leaves high shells off screen');
    assert.deepEqual(errors,[]);
    console.log('Salvo totals, stacked feedback, overlapping hazards, minimap pools and high shot tracking passed.');
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
