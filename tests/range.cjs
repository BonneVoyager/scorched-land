const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run(){
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true,viewport:{width:1254,height:706},hasTouch:true,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(4000);
    const get=code=>page.evaluate(code);
    const tap=id=>page.tap('#'+id);
    const press=key=>page.keyboard.press(key);
    const wait=ms=>page.clock.runFor(ms);
    const shoot=async()=>{
      await page.keyboard.down('Space');
      await wait(600);
      await page.keyboard.up('Space');
      await wait(32);
      assert.equal(await get('game.phase'),'flight');
    };
    const settle=async()=>{
      await get("for(let i=0;i<1400 && game.phase!=='aim' && !roundDone();i++)tick()");
      await wait(48);
      assert.deepEqual(await get('[game.phase,game.active,canAim()]'),['aim',0,true]);
    };
    await page.clock.install({time:new Date(10000)});
    await page.clock.pauseAt(new Date(15000));
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    await wait(64);
    await tap('titleRange');
    await tap('rangeExit');
    assert(await page.isHidden('#titleResume'));

    // A real match, even in mid-flight, must survive a visit to practice.
    await tap('quick');
    await shoot();
    await press('Escape');
    await tap('home');
    const snapshot=()=>get('JSON.stringify([game,lastShot,liveMatch])');
    const saved=await snapshot();
    await tap('titleRange');
    await wait(32);
    assert(await get('game.practice && !game.cpu && game.tanks.length===4 && game.rules.supplies==="off"'));
    const targets=()=>get('game.tanks.slice(1).map(t=>[t.x,t.y,t.health])');
    const initial=await targets();
    await wait(100);
    assert.deepEqual(await targets(),initial);
    await press('q');
    assert.equal(await page.locator('#rack button:enabled:visible').count(),18);
    await tap('closePicker');

    // With no wind the opening angle and a 600 ms hold strike the near target.
    await shoot();
    assert(await page.isDisabled('#rangeWind'));
    await settle();
    assert.equal(await get('game.stats[0].hits'),1);
    assert((await get('game.stats[0].damage'))>0);
    assert.notDeepEqual(await targets(),initial);
    await tap('rangeReset');
    assert.deepEqual(await targets(),initial);
    await tap('maps');
    assert(await page.isVisible('#rangePause'));
    await tap('freshTargets');
    await press('Escape');
    await shoot();
    await settle();
    assert.deepEqual(await targets(),initial);
    assert.match(await page.innerText('.range-score'),/1 \/ 1 hits/i);
    assert.match(await get('shotGuide.description()'),/direct hit/i);

    await page.fill('#rangeWind','-24');
    assert.match(await get('shotGuide.description()'),/wind changed/i);
    await page.fill('#rangeGravity','140');
    await press('4');
    await shoot();
    assert.deepEqual(await get('[game.shots.length,game.shots[0].ax,gravity(),current().ammo[3]]'),[3,-192,700,-1]);
    await settle();
    assert.match(await page.innerText('.range-score'),/\/ 2 hits/i);
    await press('r');
    assert.equal(await get('shotGuide.description()'),'');
    assert.deepEqual(await get('[game.wind,game.rules.gravity,current().weapon]'),[-24,140,3]);
    assert.match(await page.innerText('.range-score'),/0 \/ 0 hits/i);
    for(const [width,height] of [[320,568],[568,320],[390,844],[844,390],[1254,706]]) {
      await page.setViewportSize({width,height});
      assert(await get(`[...document.querySelectorAll('#rangeBar,#rangeBar button,#rangeBar input')].every(b=>{
        const r=b.getBoundingClientRect();
        return r.left>=0 && r.top>=0 && r.bottom<=innerHeight && r.right<=innerWidth && b.scrollWidth<=b.clientWidth;
      })`),'range controls overflow at '+width);
    }
    await press('Escape');
    await tap('rangeHome');
    assert.equal(await snapshot(),saved);
    await tap('titleResume');
    assert(await get('!game.practice && game.phase==="flight" && !game.paused'));
    assert(await page.isHidden('#rangeBar'));
    assert.deepEqual(errors,[]);
    console.log('Firing range, stationary targets, shot resets, conditions and suspended match restoration passed.');
  } finally {await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
