const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run(){
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true,reducedMotion:'reduce',hasTouch:true,viewport:{width:1254,height:706}});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.setDefaultTimeout(5000);
    await page.clock.install({time:new Date(10000)});
    await page.clock.pauseAt(new Date(15000));
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href+'?seed=0');
    await page.clock.runFor(64);
    const get=code=>page.evaluate(code);
    const start=seed=>page.evaluate(seed=>newMatch(seed,{mode:'sandbox',world:'desert',wind:'pair',supplies:'off'},false),seed);
    const shoot=ticks=>page.evaluate(ticks=>{
      const seat=game.active;
      input({type:'press'});
      for(let i=0;i<ticks;i++) session.step();
      input({type:'release'});
      if(shotGuide.description()) throw Error('A previous shot was shown in flight');
      for(let i=0;i<2000 && game.active===seat;i++) session.step();
      if(game.phase!=='aim' || game.active===seat) throw Error('Expected the next aiming turn');
      refresh();
      return shotGuide.description();
    },ticks);

    await start(0);
    assert.equal(await shoot(139),''); // No hints from the other local seat.
    assert.match(await shoot(145),/short by 2 tanks.*wind changed/i);
    assert.match(await page.textContent('#status'),/short by 2 tanks.*wind changed/i);
    const saved=await get('JSON.stringify(game)');
    // At both zoom levels the crosshair must land on the recorded impact,
    // not on the bottom of the resulting crater.
    for(const zoom of [false,true]) assert(await page.evaluate(zoom=>{
      const a=current().lastAim;
      if(zoom) shotCamera.inspect(a.x,a.y);
      const {z,tx,ty}=shotCamera.view;
      const x=Math.round(tx+z*a.x),y=Math.round(ty+z*a.y);
      const fill=ctx.fillRect;
      let marker=false;
      ctx.fillRect=function(left,top,w,h) {
        if(w===6 && h===6 && left+3===x && top+3===y) marker=true;
        fill.call(this,left,top,w,h);
      };
      try {render();} finally {ctx.fillRect=fill;}
      return marker;
    },zoom));
    assert.equal(await get('JSON.stringify(game)'),saved);

    // Reversing the turret must not reverse the previous shot's reading.
    await page.keyboard.press('f');
    assert.match(await get('shotGuide.description()'),/short by 2 tanks/i);
    await start(456);
    await shoot(169);
    await shoot(169);
    assert.match(await shoot(120),/long by 1 tank/i); // Leftward shot
    await start(0);
    await shoot(160);
    assert.match(await shoot(120),/direct hit/i);
    await get('session.setCPU(true)');
    assert.equal(await shoot(120),''); // CPU has a previous shot, but no hints.

    await page.keyboard.press('Escape');
    await page.tap('#p-settings');
    const toggle=page.locator('[data-setting=shotGuide]');
    assert.equal(await toggle.getAttribute('aria-pressed'),'true');
    for(const [width,height] of [[320,568],[568,320],[390,844],[844,390],[1254,706]]) {
      await page.setViewportSize({width,height});
      assert(await page.locator('#preferences').evaluate(d=>
        d.clientHeight===d.scrollHeight && d.clientWidth===d.scrollWidth),'Settings overflow at '+width);
    }
    await toggle.tap();
    assert.equal(await toggle.getAttribute('aria-pressed'),'false');
    await page.reload();
    await page.clock.runFor(64);
    await start(0);
    await shoot(139);
    assert.equal(await shoot(145),'');
    assert(await get('current().lastAim && current().lastPower>0 && !shotGuide.enabled'));
    assert.deepEqual(errors,[]);
    console.log('Per-seat shot guide, impact projection, wind, turret direction and saved settings passed.');
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
