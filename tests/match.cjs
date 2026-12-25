const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run(){
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true,viewport:{width:1254,height:706},hasTouch:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(4000);
    const get=js=>page.evaluate(js);
    const tap=id=>page.locator(id).tap();
    const key=k=>page.keyboard.press(k);
    const menu=()=>page.waitForSelector('#menu[open]');
    await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/Scorched-Land.html')).href+'?seed=54521');
    await page.waitForFunction(()=>game.time>0);
    await tap('#maps');
    const paused=await get('JSON.stringify(game)');
    const rootActions=()=>page.locator('#menu button:visible').evaluateAll(buttons=>buttons.map(b=>b.id));
    const initial=['p-stats','resume','garageOpen','p-match','p-settings','home'];
    assert.deepEqual(await rootActions(),initial);
    assert.equal(await get('document.activeElement.id'),'resume');
    assert.match(await page.innerText('#pauseLabel'),/paused/i);
    assert.match(await page.innerText('#p-scores'),/mica.*rust/is);
    for(const [width,height] of [[320,568],[568,320],[390,844],[844,390],[1254,706]]) {
      await page.setViewportSize({width,height});
      assert(await page.locator('#menu').evaluate(d=>
        d.scrollHeight===d.clientHeight && d.scrollWidth===d.clientWidth),'pause overflow at '+width);
    }

    // Esc should back out one level at a time without advancing the match.
    await tap('#p-match');
    for(const action of ['reset','newMap','classic']) {
      await tap('#'+action);
      assert(await page.isVisible('#p-ok'));
      assert.equal(await get('document.activeElement.id'),'p-cancel');
      if(action==='newMap') await tap('#p-cancel');
      else await key('Escape');
      assert.equal(await get('document.activeElement.id'),action);
    }
    await key('Escape');
    assert.deepEqual(await rootActions(),initial);
    await tap('#p-settings');
    await tap('#p-keys');
    assert.match(await page.innerText('#guide'),/space/i);
    await tap('#p-audio');
    assert(await page.isVisible('#preferences [data-setting=sound]'));
    await key('Escape');
    await menu();
    assert.equal(await get('JSON.stringify(game)'),paused);
    await tap('#p-match');
    await tap('#mode');
    await tap('#p-back');
    await tap('#garageOpen');
    await tap('[data-paint="2"]');
    await tap('[data-buy="1"]');
    await tap('[data-option="chassis"] [data-change="1"]');
    await tap('[data-option="ability"] [data-change="1"]');
    await tap('[data-player="1"]');
    await tap('[data-buy="5"]');
    await tap('[data-commit]');
    assert.deepEqual(await get('[game.cpu,current().fuel,current().color,game.players.map(p=>p.credits)]'),[false,440,'#56dcf6',[55,50]]);
    await key('e');
    assert.equal(await get('current().fuel'),560);
    const beforeDrive=await get('current().x');
    await page.keyboard.down('d');
    await page.waitForFunction(x=>current().x>x+25,beforeDrive);
    await page.keyboard.up('d');
    assert(await get('current().fuel<560'));
    await key('2');
    await page.keyboard.down('Space');
    await page.waitForFunction(()=>current().power>=30);
    await page.keyboard.up('Space');
    // Advance the fixed-step simulation to avoid a wall-clock wait for shots.
    await get('for(let i=0;i<1400 && game.turn===0;i++)tick()');
    assert.equal(await get('game.players[0].ammo[1]'),1);
    const state='JSON.stringify([game.players,game.score,game.tanks,game.land,game.hazards])';
    await key('Escape');
    const before=await get(state);
    assert.deepEqual(await rootActions(),['p-stats','resume','replay','p-match','p-settings','home']);
    await tap('#p-match');
    assert(await page.isVisible('#garageOpen'));
    await tap('#p-back');
    await tap('#replay');
    assert(await get('game.replaying'));
    await get('for(let i=0;i<1400 && game.replaying;i++)tick()');
    await menu();
    assert.equal(await get(state),before);
    await tap('#resume');
    // Exercise each round boundary via a lethal hit, including replay/restore.
    for(let i=1;i<=3;i++) {
      await get('dealDamage(game.tanks[1],200);endTurn()');
      await menu();
      assert.equal(await get('game.score[0]'),i);
      assert.match(await page.innerText('#resume'),i<3?/shop.*next round/i:/rematch/i);
      await key('Escape');
      assert(await page.isVisible('#resume'),'Escape must not skip the result screen');
      if(i<3) {
        const seed=await get('game.map.seed');
        await tap('#resume');
        await tap('[data-buy="3"]');
        await tap('[data-commit]');
        assert.equal(await get('game.round'),i+1);
        assert.equal(await get('game.active'),i%2);
        assert.notEqual(await get('game.map.seed'),seed);
        assert.equal(await get('game.players[0].credits'),55+25*i);
      }
    }
    await tap('#resume');
    assert.deepEqual(await get('[game.score,game.round,game.map.seed]'),[[0,0],1,54521]);
    await page.setViewportSize({width:844,height:390});
    await tap('#maps');
    await tap('#home');
    await tap('#titleDaily');
    assert(await get('game.cpu && game.daily'));
    const daily=await get(state);
    await tap('#maps');
    await tap('#p-match');
    assert(await page.isHidden('#mode'));
    await tap('#p-back');
    await tap('#home');
    await tap('#titleDaily');
    assert.equal(await get(state),daily);
    assert.deepEqual(errors,[]);
    console.log('Garage, two-player inventory, replay, shop, rematch and daily duel passed.');
  } finally {await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
