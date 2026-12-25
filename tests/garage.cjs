const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run() {
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true,isMobile:true,hasTouch:true,viewport:{width:480,height:320}});
    page.setDefaultTimeout(4500);
    const tap=selector=>page.tap('#garage '+selector);
    const note=()=>page.textContent('.g-detail b');
    const wallet=()=>page.textContent('.g-wallet');
    const next=()=>page.locator('[data-commit]').boundingBox();
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href+'?seed=54521');
    await page.waitForFunction(()=>game.time>0);
    await page.evaluate(()=>{
      newMatch(2136,{mode:'sandbox',seats:8,stock:8,credits:10,income:90},false);
      game.players[0].name='WESTWOOD';
      for(const tank of game.tanks.slice(1)) dealDamage(tank,999);
      endTurn();
    });
    await page.tap('#resume');
    assert.equal(await wallet(),'100 credits');
    for(const [width,height] of [[480,320],[390,844],[320,568]]) {
      await page.setViewportSize({width,height});
      const position=await next();
      for(let i=0;i<3;i++) {
        await tap('[data-option=chassis] [data-change="1"]');
        assert.deepEqual(await next(),position,'A longer class hint moved the shop at '+width);
      }
      assert(await page.locator('#garage').evaluate(d=>d.scrollWidth===d.clientWidth && d.scrollHeight===d.clientHeight),
        'Garage overflow at '+width);
    }

    // A keyboard purchase fills the rack. A tap on an unavailable price
    // should explain the shortfall without spending any more credits.
    const buy=page.locator('[data-buy="1"]');
    await buy.press('Enter');
    assert.equal(await buy.textContent(),'Full');
    assert(await buy.isDisabled());
    assert.equal(await note(),'1 added');
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.inspect),'1');
    const cost=await page.locator('[data-buy="2"]').boundingBox();
    await page.touchscreen.tap(cost.x+cost.width/2,cost.y+cost.height/2);
    assert.equal(await note(),'5 credits short');
    assert.equal(await wallet(),'55 credits');
    await tap('[data-player="7"]');
    assert.equal(await note(),'');
    assert.equal(await wallet(),'100 credits');
    await tap('[data-player="0"]');
    assert.equal(await note(),'5 credits short');
    await page.locator('[data-refund="1"]').press('Enter');
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.inspect),'1');
    assert.equal(await note(),'');
    assert.equal(await wallet(),'100 credits');
    assert(await page.isDisabled('[data-refund="1"]'));
    await tap('[data-buy="2"]');
    await tap('[data-cancel]');
    await page.tap('#resume');
    assert.equal(await wallet(),'100 credits');
    assert(await page.isEnabled('[data-buy="2"]'));
    console.log('Garage layout, purchases, focus and per-player draft feedback passed.');
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
