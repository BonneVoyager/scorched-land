const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run() {
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true,viewport:{width:844,height:390},hasTouch:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const time=new Date('2026-01-01T00:00:00Z');
    await page.clock.install({time});
    await page.clock.pauseAt(new Date(+time+5000));
    const advance=ms=>page.clock.runFor(ms);
    const get=js=>page.evaluate(js);
    const warning=()=>get("document.querySelector('#fuel').classList.contains('empty')");
    const center=async id=>{
      const {x,y,width,height}=await page.locator(id).boundingBox();
      return [x+width/2,y+height/2];
    };
    await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/Scorched-Land.html')).href+'?seed=0');
    await advance(64);
    await get(`
      const rules=normalizeRules({fuel:10});
      resetGame(0,freshRoster([{ability:1}],rules),'',rules);
      resume();
    `);
    const {keyboard,mouse,touchscreen}=page;
    await keyboard.down('d');
    await advance(400);
    await keyboard.up('d');
    assert.deepEqual(await get('[current().fuel,game.drive]'),[0,0]);
    assert.equal(await page.locator('#fuel b').textContent(),'0');
    assert(await page.locator('#left').isDisabled());
    assert(await page.locator('#right').isDisabled());
    assert(await warning());
    assert.equal(await get("getComputedStyle($('fuel')).animationIterationCount"),'2');
    const x=await get('current().x');

    // Repeated attempts during the warning must not restart it.
    await advance(500);
    await keyboard.press('ArrowLeft');
    await advance(500);
    assert(!await warning());
    await keyboard.press('a');
    assert(await warning());
    await advance(1050);
    await mouse.click(...await center('#right'));
    assert(await warning());
    assert.equal(await get('current().x'),x);

    // Boost restores movement immediately, including pointer capture.
    await keyboard.press('e');
    assert(!await warning());
    assert.equal(await page.locator('#fuel b').textContent(),'120');
    await mouse.move(...await center('#left'));
    await mouse.down();
    await advance(64);
    await mouse.move(400,200);
    await mouse.up();
    assert(await get('current().x')<x);
    assert.equal(await get('game.drive'),0);

    // Starting without fuel stays quiet until a tap. Reduced motion uses a static cue.
    await page.emulateMedia({reducedMotion:'reduce'});
    await get("newMatch(0,normalizeRules({fuel:0}))");
    await advance(32);
    assert(!await warning());
    await touchscreen.tap(...await center('#left'));
    assert(await warning());
    assert.equal(await get("getComputedStyle($('fuel')).animationName"),'none');
    assert.equal(await get('game.drive'),0);
    await advance(1050);
    assert(!await warning());
    assert.deepEqual(errors,[]);
    console.log('Fuel depletion, keyboard, mouse, Boost, touch and reduced motion passed.');
  } finally {await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
