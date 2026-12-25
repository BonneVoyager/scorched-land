const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run() {
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true,isMobile:true,hasTouch:true,viewport:{width:320,height:568}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(5000);
    const get=code=>page.evaluate(code), wait=ms=>page.clock.runFor(ms);
    const tap=async id=>{await page.tap('#'+id);await wait(48);};
    const resize=async(width,height)=>{await page.setViewportSize({width,height});await wait(80);};
    const bounds=id=>page.locator('#'+id).boundingBox();
    await page.clock.install({time:new Date(10000)});
    await page.clock.pauseAt(new Date(15000));
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    await wait(80);
    // Keep pixel comparisons on a single rasterizer. Chrome can otherwise
    // switch after a readback and antialias unchanged lettering differently.
    await get("!!$('portraitScores').getContext('2d',{willReadFrequently:true})");
    await tap('titleRange');
    assert.equal(await bounds('portraitScores'),null);
    assert.ok((await bounds('rangeBar')).y>=0);
    assert.ok((await bounds('rangeExit')).height>=44);
    assert.ok((await bounds('rangeWind')).height>=32);
    await tap('rangeExit');
    await tap('quick');
    await get(`session.start(123,{mode:'sandbox',world:'moon',mapSize:'wide',seats:8,
      weather:'storm',turnSeconds:24,objective:'volley'},{cpu:false});resume()`);
    for(const [w,h] of [[320,568],[405,540],[450,600],[768,1024],[390,844]]) {
      await resize(w,h);
      const scores=await bounds('portraitScores'), tools=await bounds('viewTools');
      assert.ok(scores.y>=0 && tools.y+tools.height<=h,'Fit scores and minimap at '+w);
      for(const id of ['left','right','weapon','angle','maps','fire','zoomIn']) {
        const {height,width}=await bounds(id);
        assert.ok(height>=44 && width>=44,id+' target size at '+w);
      }
    }
    await get("document.addEventListener('touchstart',e=>window.scoreHold=e.defaultPrevented,{once:true})");
    await tap('portraitScores');
    assert.equal(await get('window.scoreHold'),true,'Suppress native long press on the score canvas');
    await tap('angle');
    assert((await bounds('adjust')).y>=(await bounds('hud')).y-1);
    const before=await get('current().angle');
    await tap('plus');
    await tap('adjustDone');
    assert.equal(await page.textContent('#angle span'),before+1+'°');
    // On a short window the Arsenal has to scroll. Its current item
    // should stay in view when reopening the list.
    await resize(375,390);
    await page.locator('#portraitScores').waitFor({state:'hidden'});
    await page.keyboard.press('Shift+9');
    await tap('weapon');
    const rack=await bounds('rack'), blink=await page.locator('#rack [aria-pressed=true]').boundingBox();
    assert.equal(await get('current().weapon'),17);
    assert(blink.y>=rack.y-1 && blink.y+blink.height<=rack.y+rack.height+1);
    await tap('closePicker');
    await resize(390,844);
    await page.locator('#portraitScores').waitFor({state:'visible'});
    await tap('weapon');
    await page.tap('[data-weapon="3"]');
    await wait(48);
    assert.equal(await page.textContent('#weapon span'),'Salvo');
    assert.equal(await get('fireButton.dataset.action'),'LOCK IN');

    // A held shot belongs to the same pointer even as the layout changes.
    const cdp=await page.context().newCDPSession(page);
    const {x,y,width,height}=await bounds('fire');
    const touch=(type,touchPoints=[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    const fill=()=>get('getComputedStyle(fireButton).backgroundColor');
    await page.mouse.move(x+width/2,y+height/2);
    await page.mouse.down();
    await wait(180);
    const held=await fill();
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await touch('touchStart',[{x:x+width/2,y:y+height/2}]);
    await wait(550);
    assert.equal(await fill(),held,'A pressed mouse should keep the same charging colour as touch');
    assert.equal(await get('fireButton.dataset.action'),'RELEASE');
    assert.equal(await page.textContent('#powerGauge b'),await get("current().power+'%'"));
    await resize(844,390);
    await page.locator('#portraitScores').waitFor({state:'hidden'});
    assert.equal(await bounds('powerGauge'),null);
    await touch('touchEnd');
    await wait(48);
    assert.deepEqual(await get('[game.objective.locks.length,game.active,!!game.charge]'),[1,1,false]);
    await resize(390,844);
    await page.locator('#portraitScores').waitFor({state:'visible'});
    assert.equal(await page.textContent('#weapon span'),await get('weapons[current().weapon].name'));
    assert.equal(await get('fireButton.dataset.action'),'LOCK IN');
    await page.evaluate(()=>{
      const g=$('portraitScores').getContext('2d'), fill=g.fillRect;
      const pixels=()=>new Uint32Array(g.getImageData(0,0,g.canvas.width,g.canvas.height).data.buffer);
      let paints=0;
      g.fillRect=function(...args) { paints++;fill.apply(this,args); };
      try {
        for(const seats of [2,8]) {
          newMatch(123,{mode:'sandbox',seats,turnSeconds:20,starter:'first'},false);
          render();
          paints=0;
          render();
          if(paints) throw Error('Unchanged portrait scores repainted');
          for(const change of [
            ()=>game.clock+=TICK_RATE, ()=>current().shield=4, ()=>current().health--,
            ()=>game.score[0]++, ()=>game.cpu=true, ()=>game.active=1,
            ()=>current().name='ROCKY', ()=>game.wind=-13
          ]) {
            change();
            render();
            const actual=pixels();
            hud(true);
            const fresh=pixels();
            if(actual.some((px,i)=>px!==fresh[i])) throw Error('Stale portrait board after '+change);
          }
        }
      } finally { g.fillRect=fill; }
    });
    assert.deepEqual(errors,[]);
    console.log('Portrait controls, range, volleys and rotation during a held shot passed.');
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
