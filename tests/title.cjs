const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run() {
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true,viewport:{width:1254,height:706},hasTouch:true});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.setDefaultTimeout(4000);
    const get=code=>page.evaluate(code);
    const tap=id=>page.locator(id).tap();
    const esc=()=>page.keyboard.press('Escape');
    const goHome=async()=>{await esc();await tap('#home');};
    const url=pathToFileURL(path.resolve(__dirname,'../dist/Scorched-Land.html')).href;
    await page.clock.install({time:new Date(10000)});
    await page.clock.pauseAt(new Date(15000));
    await page.goto(url);
    const wait=ms=>page.clock.runFor(ms);
    await wait(300);
    assert.deepEqual(await get('[titleOpen,game.paused,game.clock,titleScene.time>0]'),[true,true,0,true]);
    await page.keyboard.press('Enter');
    assert.deepEqual(await get('[game.rules.mode,game.paused,titleOpen]'),['casual',false,false]);
    await goHome();
    for(const mode of ['hill','survival','boss','volley']) {
      await tap('#titleModes');
      await tap('[data-objective='+mode+']');
      const seed=await get('bookSeed');
      await page.selectOption('#partners','local');
      await tap('#modeStart');
      await wait(48);
      assert.deepEqual(await get('[game.objective.kind,game.seed,game.phase,game.paused]'),[mode,seed,'aim',false]);
      if(mode==='boss'||mode==='survival') {
        assert.deepEqual(await get('game.tanks.map(t=>[t.team,isBot(t.seat)])'),[[0,false],[1,true],[0,false]]);
      }
      if(mode==='volley') {
        for(let i=0;i<2;i++) {
          await page.keyboard.down('Space');
          await wait(800);
          await page.keyboard.up('Space');
          if(!i) assert.deepEqual(await get('[game.active,game.shots.length,game.objective.locks.length]'),[1,0,1]);
        }
        assert.deepEqual(await get('game.shots.map(p=>p.owner)'),[0,1]);
        await wait(128);
      }
      await goHome();
    }
    const saved=await get('JSON.stringify([game,lastShot])');
    for(const [width,height] of [[320,568],[568,320],[390,844],[844,390]]) {
      await page.setViewportSize({width,height});
      assert.ok(await get(`[...document.querySelectorAll('#title button')].every(b=>{
        const r=b.getBoundingClientRect();
        return r.left>=0 && r.top>=0 && r.bottom<=innerHeight && r.right<=innerWidth;
      })`));
      await tap('#titleModes');
      await tap('[data-objective=boss]');
      assert.ok(await get(`$('modeBook').scrollHeight===$('modeBook').clientHeight`));
      await tap('#modeCustomize');
      assert.equal(await get("document.querySelector('#setup [name=objective]').value"),'boss');
      await tap('#setup [data-back]');
      await esc();
      await wait(48);
    }
    assert.equal(await get('JSON.stringify([game,lastShot])'),saved);
    await tap('#titleResume');
    assert.equal(await get('game.phase'),'flight');
    await wait(48);
    await goHome();
    await tap('#titleSandbox');
    const held=await get('titleScene.time');
    await wait(300);
    assert.equal(await get('titleScene.time'),held,'Setup holds the background shot while hints animate');
    await tap('#setup [data-page=land]');
    await tap('#setup [data-group=weather]');
    await page.selectOption('#setup [name=weather]','dynamic');
    await tap('#setup [data-group=terrain]');
    await tap('#setup label:has([name=reactions])');
    await tap('#setup [data-start]');
    assert.deepEqual(await get('[game.rules.weather,game.rules.reactions,!!game.environment.forecast]'),['dynamic',true,true]);
    await goHome();
    await tap('#titleDaily');
    assert.match(await get('game.daily'),/^\d{4}-\d{2}-\d{2}$/);
    await page.goto(url+'?seed=0');
    await wait(64);
    assert.equal(await get('titleOpen'),false);
    const launch=async()=>{
      await page.keyboard.down('Space');
      await wait(1160);
      await page.keyboard.up('Space');
      await wait(815);
      assert.equal(await get('game.phase'),'flight');
      return get('shotCamera.zoom');
    };
    assert.ok(await launch()>1.05);
    await esc();
    await tap('#p-settings');
    await tap('[data-setting=camera]');
    await tap('#preferences .sun');
    await wait(32);
    await tap('#p-match');
    await tap('#reset');
    await tap('#p-ok');
    assert.equal(await launch(),1);
    await page.reload();
    assert.equal(await get('shotCamera.enabled'),false);
    await page.evaluate(()=>localStorage.removeItem('scorched-land.camera'));
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.goto(url);
    await wait(400);
    assert.deepEqual(await get('[shotCamera.enabled,titleScene.time]'),[false,1.1]);
    assert.deepEqual(errors,[]);
    console.log('Animated title, match previews, local co-op, volley controls, camera and reduced motion passed.');
  } finally {await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
