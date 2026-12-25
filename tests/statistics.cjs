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
    const tap=id=>page.tap(id);
    const get=code=>page.evaluate(code);
    const wait=ms=>page.clock.runFor(ms);
    await page.clock.install({time:new Date(10000)});
    await page.clock.pauseAt(new Date(15000));
    await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/Scorched-Land.html')).href+'?seed=401&world=desert');
    await wait(64);

    await tap('#maps');
    await tap('#p-match');
    await tap('#matchSetup');
    await tap('[data-page=players]');
    await page.selectOption('#setup [name=difficulty]','veteran');
    await tap('[data-page=land]');
    await page.selectOption('#setup [name=supplies]','frequent');
    await tap('[data-group=terrain]');
    await tap('label:has([name=wrecks])');
    await tap('[data-page=presets]');
    const code=page.locator('#setup [name=code]');
    const {rules}=JSON.parse(await code.inputValue());
    assert.deepEqual([rules.difficulty,rules.supplies,rules.wrecks],['veteran','frequent',false]);
    async function start(seats) {
      await code.fill(JSON.stringify({seed:401,rules:{...rules,terrain:'canyon',relief:75,seats,bots:0,wins:2,
        ammunition:'unlimited',gear:false,shop:false,gas:false,water:false,lava:false,wind:'off'}}));
      await tap('[data-import]');
      await tap('[data-start]');
      await wait(48);
    }
    await start(4);
    assert.deepEqual(await get('[game.rules.difficulty,game.rules.supplies,game.rules.wrecks]'),['veteran','frequent',false]);
    await page.keyboard.down('Space');
    await wait(600);
    await page.keyboard.up('Space');
    const settle=async()=>{
      await get("for(let i=0;i<1800 && ['flight','settle'].includes(game.phase);i++)tick()");
      await wait(48);
    };
    await settle();
    const snapshot=()=>get('JSON.stringify([game.stats,game.supplies,game.wrecks,game.tanks,game.land])');
    await tap('#maps');
    const stable=await snapshot();
    await tap('#p-stats');
    assert.equal(await page.locator('#report-list button').count(),4);
    const mica=page.locator('#report-list [data-seat="0"]');
    assert.deepEqual(await mica.locator('span').allTextContents(),['Mica','1/1','100%','45','0']);
    await mica.tap();
    assert.match(await page.innerText('#report-detail'),/365 px/i);
    await page.keyboard.press('Escape');
    assert.equal(await get('document.activeElement.id'),'p-stats');
    await tap('#replay');
    await settle();
    assert.equal(await snapshot(),stable);
    await tap('#resume');

    for(let i=1;i<=2;i++) {
      await get("for(const t of game.tanks.slice(1)) dealDamage(t,999,'',0);endTurn()");
      await wait(48);
      assert.equal(await get('game.phase'),i===1?'round':'over');
      await tap('#p-stats');
      assert.equal(await mica.locator('span').last().textContent(),String(3*i));
      await tap('#report-back');
      await tap('#resume');
      await wait(48);
    }
    assert(await get('game.stats.every(s=>s.shots===0 && s.kills===0 && s.damage===0)'));
    await tap('#maps');
    await tap('#p-match');
    await tap('#matchSetup');
    await tap('[data-page=presets]');
    await start(8);
    await tap('#maps');
    for(const [width,height] of [[320,568],[568,320],[390,844],[844,390],[1254,706]]) {
      await page.setViewportSize({width,height});
      await tap('#p-stats');
      assert.equal(await page.locator('#report-list button').count(),8);
      await tap('#report-list [data-seat="7"]');
      assert.match(await page.innerText('#report-detail h3'),/flux/i);
      assert(await page.locator('#menu').evaluate(el=>el.clientWidth>=el.scrollWidth && el.clientHeight>=el.scrollHeight),
        'Only the roster should scroll when viewing match stats at '+width);
      await tap('#report-back');
      assert(await page.locator('#menu').evaluate(el=>el.clientWidth>=el.scrollWidth && el.clientHeight>=el.scrollHeight),'pause overflow at '+width);
    }
    assert.deepEqual(errors,[]);
    console.log('Offline skill and field presets, statistics, replay, rematch and eight-seat scorecards passed.');
  } finally {await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
