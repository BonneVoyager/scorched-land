// After node build.mjs, run node tests/charge.cjs with Playwright available.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

async function run() {
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' });
  try {
    const page = await browser.newPage({ offline: true, hasTouch: true });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const { clock, keyboard, mouse } = page;
    const start = new Date('2026-01-01T00:00:00Z');
    await clock.install({ time: start });
    await clock.pauseAt(new Date(start.getTime() + 5000));
    const url = pathToFileURL(path.resolve(__dirname, '../dist/Scorched-Land.html'));
    await page.goto(url.href + '?seed=0');
    await clock.runFor(64);

    const power = () => page.evaluate(() => current().power);
    const speed = () => page.evaluate(() => Math.hypot(game.shots[0].vx, game.shots[0].vy));
    const expectState = async (phase, count) => assert.deepEqual(
      await page.evaluate(() => [game.phase, game.shots.length]), [phase, count]
    );
    const restart = async () => {
      if (!await page.locator('#menu').isVisible()) await keyboard.press('Escape');
      await page.locator('#p-match').click();
      await page.locator('#reset').click();
      await page.locator('#p-ok').click();
      await clock.runFor(32);
      await expectState('aim', 0);
    };

    assert.equal(await page.locator('#blast').count(), 0);
    const initial = await power();
    await keyboard.press('ArrowRight');
    assert.equal(await power(), initial);
    await keyboard.down('Space');
    await clock.runFor(1000);
    assert.ok(Math.abs(await power() - 52.5) <= 2, 'half charge after one second');
    await keyboard.down('Space'); // OS key repeat must not restart the charge.
    await clock.runFor(1250);
    assert.equal(await power(), 100);
    await expectState('aim', 0);
    await keyboard.up('Space');
    await expectState('flight', 1);
    const fullSpeed = await speed();
    await keyboard.press('Space');
    await expectState('flight', 1);
    await restart();

    const fire = page.locator('#fire');
    const { x, y, width, height } = await fire.boundingBox();
    const holdFire = async () => {
      await mouse.move(x + width / 2, y + height / 2);
      await mouse.down();
    };
    await holdFire();
    await clock.runFor(500);
    await keyboard.press('Space'); // Only the input that began a hold may release it.
    await expectState('aim', 0);
    await mouse.up();
    await expectState('flight', 1);
    assert.ok(Math.abs(await power() - 29) <= 2, 'short hold sets lower power');
    assert.ok(Math.abs(await speed() / fullSpeed - await power() / 100) < .001, 'power sets muzzle velocity');
    await restart();

    await holdFire();
    await clock.runFor(250);
    await fire.dispatchEvent('pointercancel', { pointerId: 1, pointerType: 'mouse' });
    await mouse.up();
    await expectState('aim', 0);
    assert.equal(await power(), initial);
    for (const cancel of ['blur', 'Escape']) {
      await keyboard.down('Space');
      await clock.runFor(250);
      if (cancel === 'blur') await page.evaluate(() => window.dispatchEvent(new Event('blur')));
      else await keyboard.press('Escape');
      await keyboard.up('Space');
      await expectState('aim', 0);
      assert.equal(await power(), initial);
    }
    await restart();
    // A classic 70% shot lands in the 8 m/s tailwind. The shield absorbs 15 of 45.
    await keyboard.down('Space');
    await clock.runFor(1380);
    await keyboard.up('Space');
    assert.equal(await power(), 70);
    await page.evaluate(() => {
      for (let i=0; i<600 && game.phase==='flight'; i++) tick(1/120);
    });
    assert.equal(await page.evaluate(() => game.tanks[1].health), 50);
    await restart();

    // Release outside the button on a touch screen. All three Salvo shells
    // must use the single charge and leave the muzzle together.
    await keyboard.press('4');
    const session = await page.context().newCDPSession(page);
    const touch = (type, touchPoints=[]) => session.send('Input.dispatchTouchEvent', {type, touchPoints});
    await touch('touchStart', [{x:x+width/2, y:y+height/2}]);
    await clock.runFor(800);
    await touch('touchMove', [{x:x-80, y:y-80}]);
    await touch('touchEnd');
    await expectState('flight', 3);
    assert.equal(await power(), 43);
    assert.ok(await page.evaluate(() => game.shots.every(p=>Math.abs(Math.hypot(p.vx,p.vy)-43*10.1)<.01)));
    // One impact can be fading while the other shells are still in flight.
    const visibility=await page.evaluate(()=>{
      game.shake=0; // Pin the sample to the shell despite randomized recoil.
      const sample=()=>{
        render();
        const p=game.shots[0], {tx,ty,z}=shotCamera.view;
        return Array.from(ctx.getImageData(Math.round(p.x*z+tx),Math.round(p.y*z+ty),1,1).data);
      };
      const before=sample();
      game.labels.push({x:1200,y:500,age:1.31,loss:12});
      return [before,sample()];
    });
    assert.deepEqual(visibility[0],visibility[1],'A fading label must not fade live shells');
    // At the top of a high arc the cluster shares a reading. Once the
    // shells spread out each should have enough space for its own label.
    const altitudes=await page.evaluate(()=>{
      resetGame(123,undefined,'',{world:'moon',mapSize:'compact',wind:'off'});
      shotCamera.reset();
      Object.assign(current(),{weapon:1,angle:88,power:92});
      fire();
      function advance(steps) {
        for(let i=0;i<steps;i++) {tick();if(i%4===3) render();}
        const labels=[], fill=ctx.fillText;
        ctx.fillText=function(value,...args) {
          if(/^\d+ M$/.test(value)) labels.push(value);
          fill.call(this,value,...args);
        };
        try {render();} finally {ctx.fillText=fill;}
        return labels;
      }
      const peak=advance(416);
      const highest=Math.ceil(-Math.min(...game.shots.map(p=>p.y))/10)+' M';
      return {peak,highest,separate:advance(116)};
    });
    assert.deepEqual(altitudes.peak,[altitudes.highest]);
    assert.equal(altitudes.separate.length,5);
    assert.deepEqual(errors, []);
    console.log('Charge, release, cancellation and reset passed.');
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
