const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run(){
  const {createRoom}=await import('../src/server/rooms.mjs');
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true,viewport:{width:1254,height:706},hasTouch:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(4000);
    const get=js=>page.evaluate(js);
    const find=selector=>page.locator(selector);
    const tap=selector=>find(selector).tap();
    const tab=name=>tap('[data-page='+name+']');
    const group=async name=>{
      const button=find('#setup [data-group='+name+']');
      if(await button.getAttribute('aria-expanded')==='false') await button.tap();
    };
    const field=name=>find('#setup [name='+name+']');
    const key=k=>page.keyboard.press(k);
    const time=new Date('2026-01-01T00:00:00Z');
    await page.clock.install({time});
    await page.clock.pauseAt(new Date(+time+5000));
    const advance=ms=>page.clock.runFor(ms);
    await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/Scorched-Land.html')).href+'?seed=54521');
    await advance(64);

    // At HUD size, check the open strokes that distinguish 2, 3 and 5
    // from 8. Switching between them must not move the rest of the text.
    const digits=await page.evaluate(async()=>{
      const font='700 40px Pixelify,monospace';
      await document.fonts.load(font,'2358');
      const g=document.createElement('canvas').getContext('2d');
      g.font=font;
      return ['2','3','5','8'].map(n=>{
        g.clearRect(0,0,40,48);
        g.fillText(n,0,48);
        const ink=(x,y)=>g.getImageData(x,y,1,1).data[3];
        return {width:g.measureText(n).width,lowerRight:ink(19,41),upperLeft:ink(4,30),upperRight:ink(19,30)};
      });
    });
    const [two,three,five,eight]=digits;
    assert(digits.every(d=>d.width===eight.width));
    assert(two.lowerRight<64 && eight.lowerRight>192);
    assert(three.upperLeft<64 && eight.upperLeft>192);
    assert(five.upperRight<64 && eight.upperRight>192);

    // The full status bar is read-only, including all five former shortcuts.
    const board=await find('main > canvas').boundingBox();
    const angle=await get('current().angle');
    for(const x of [.1,.35,.5,.66,.9]) {
      await page.touchscreen.tap(board.x+board.width*x,board.y+board.height*.04);
      assert.equal(await find('dialog[open]').count(),0);
      assert.equal(await get('current().angle'),angle);
    }
    // The sky just below the status bar still accepts aim input.
    await page.touchscreen.tap(board.x+board.width*.5,board.y+board.height*.12);
    assert.notEqual(await get('current().angle'),angle);
    await tap('#maps');
    assert(await find('#menu').isVisible());
    const paused=await get('JSON.stringify(game)');
    await tap('#p-match');
    await tap('#matchSetup');
    await tap('header [data-mode=sandbox]');
    assert.equal(await find('#setup').getAttribute('data-section'),'match');
    assert.equal(await field('deployment').inputValue(),'balanced');
    await tab('physics');
    assert.deepEqual(await find('#setup nav [data-page]').evaluateAll(tabs=>tabs.map(b=>b.dataset.page)),
      ['match','players','land','physics','tanks','arsenal']);
    await field('wind').selectOption('off');
    assert(await field('windLimit').isHidden());
    assert(await field('steadyWind').isHidden());
    await key('Escape');
    assert.equal(await get('JSON.stringify(game)'),paused);
    await tap('#resume');

    // Escape opens the same menu. World defaults follow selection until edited.
    await key('Escape');
    assert(await find('#menu').isVisible());
    await tap('#p-match');
    await tap('#worlds');
    const world=id=>tap('[data-world='+id+']');
    assert.equal(await find('[data-world] canvas').count(),10);
    await world('moon');
    await tab('physics');
    assert.equal(await field('gravity').inputValue(),'60');
    assert.equal(await field('wind').inputValue(),'off');
    await field('gravity').fill('100');
    await field('wind').selectOption('shot');
    await tab('land');
    await group('terrain');
    assert(!await field('water').isChecked());
    await field('terrain').selectOption('mesa');
    await tab('worlds');
    await world('jungle');
    await tab('land');
    await group('terrain');
    assert(await field('water').isChecked());
    await tap('label:has([name=water])');
    await tab('worlds');
    for(const [id,feature,other] of [['ocean','plumes','resonance'],['bell','resonance','plumes']]) {
      await world(id);
      await tab('land');
      await group('terrain');
      assert(await field(other).isHidden());
      assert(await field(feature).isChecked());
      await tap('label:has([name='+feature+'])');
      await tab('worlds');
    }
    await world('jungle');
    await tab('land');
    await group('terrain');
    assert(!await field('water').isChecked());
    await tab('worlds');
    await world('moon');
    await tab('presets');
    const custom=JSON.parse(await field('code').inputValue()).rules;
    assert.deepEqual([custom.world,custom.wind,custom.gravity,custom.terrain,custom.plumes,custom.resonance],
      ['moon','shot',100,'mesa',false,false]);
    await tab('worlds');
    await tap('[data-default]');
    await tap('[data-start]');
    assert.deepEqual(await get('[game.map.name,game.wind,game.rules.gravity,game.rules.terrain]'),
      ['Earthrise Array',0,60,'random']);
    await tap('#maps');
    await tap('#p-match');
    await tap('#worlds');
    assert(await find('[data-world=moon][aria-pressed=true]').isVisible());
    await world('bell');
    await tap('header [data-mode=casual]');
    const firstWorld=await find('.s-info').first().innerText();
    await tap('[data-start]');
    assert.deepEqual(await get('game.rules'),await get('casualRules(game.seed)'));
    assert(firstWorld.toLowerCase().includes((await get('WORLD_NAMES[game.rules.world]')).toLowerCase()));
    assert.deepEqual(await get('game.rules'),createRoom(await get('game.seed')).snapshot().state.rules);

    // Match setup opens in the current mode. Switch to Sandbox to edit wind.
    await key('Escape');
    await tap('#p-match');
    await tap('#matchSetup');
    assert(await find('#setup [data-mode=casual][aria-pressed=true]').isVisible());
    await tap('[data-back]');
    await tap('#resume');
    await tap('#maps');
    await tap('#p-match');
    await tap('#matchSetup');
    await tap('header [data-mode=sandbox]');
    assert.equal(await find('#setup').getAttribute('data-section'),'match');
    await tab('physics');
    assert(await field('wind').isVisible());
    // The following fixed High Mesa volley requires desert terrain.
    await tab('worlds');
    await world('desert');
    await tab('physics');
    await field('wind').selectOption('steady');
    await field('steadyWind').fill('-12');
    await field('chargeMs').fill('1000');
    await field('gravity').fill('90');
    await tap('[data-roster]');
    assert.equal(await find('#setup').getAttribute('data-section'),'players');
    await field('opponent').selectOption('local');
    await tab('match');
    await field('wins').fill('5');
    const timer=field('turnSeconds');
    assert.equal(await timer.inputValue(),'0');
    assert.equal(await find('[data-timer]').getAttribute('aria-pressed'),'false');
    for(const invalid of ['-1','1.5','301','']) {
      await timer.fill(invalid);
      await tap('[data-start]');
      assert(await timer.evaluate(input=>!input.validity.valid));
    }
    await timer.fill('37');
    await tap('[data-timer]');
    assert.equal(await timer.inputValue(),'0');
    await tap('[data-timer]');
    assert.equal(await timer.inputValue(),'37');
    await tab('land');
    await field('seed').fill('0');
    await tap('[data-start]');
    assert(await field('seed').isVisible());
    await field('seed').fill('123456');
    await tab('tanks');
    assert(await field('fallDamage').isChecked());
    await tap('label:has([name=fallDamage])');
    await field('fuel').fill('0');
    await field('hull').fill('110');
    await tap('label:has([name=abilities])');
    await tab('arsenal');
    await tap('[data-arm="1"]');
    await field('ammunition').selectOption('unlimited');
    await group('economy');
    assert.match(await find('.s-shop-note').innerText(),/limited ammunition/i);
    assert(await field('credits').isDisabled());
    await tab('land');
    await group('terrain');
    await field('terrain').selectOption('mesa');
    await field('relief').fill('75');
    for(const k of ['water','gas','slides','lava']) await tap('label:has([name='+k+'])');
    await tab('presets');
    const text=await field('code').inputValue(), save=JSON.parse(text);
    assert.equal(save.rules.deployment,'balanced');
    assert.equal(save.rules.turnSeconds,37);
    assert.equal(save.rules.fallDamage,false);
    assert.deepEqual([save.seed,save.rules.mode,save.rules.wind,save.rules.steadyWind,save.rules.weapons,save.rules.hull],
      [123456,'sandbox','steady',-12,262141,110]);
    await tap('[data-save="1"]');
    await tap('[data-recipe="1"]');
    assert.equal(await field('gravity').inputValue(),'60');
    await tab('presets');
    await tap('[data-load="1"]');
    assert.equal(await find('#setup').getAttribute('data-section'),'match');
    await tab('physics');
    assert.equal(await field('gravity').inputValue(),'90');
    await tab('match');
    assert.equal(await timer.inputValue(),'37');
    await tab('presets');
    await field('code').fill(text.replace('"version":1','"version":2'));
    await tap('[data-import]');
    assert.match(await find('#setup [role=status]').innerText(),/invalid/i);
    await field('code').fill(text.replace('"turnSeconds":37','"turnSeconds":301'));
    await tap('[data-import]');
    assert.match(await find('#setup [role=status]').innerText(),/invalid/i);
    // Older presets lack the field and must keep their original starting pads.
    const oldPreset=JSON.parse(text);
    delete oldPreset.rules.deployment;
    await field('code').fill(JSON.stringify(oldPreset));
    await tap('[data-import]');
    assert.equal(await field('deployment').inputValue(),'fixed');
    await tab('presets');
    await field('code').fill(text);
    await tap('[data-import]');
    assert.equal(await field('deployment').inputValue(),save.rules.deployment);
    await tap('[data-start]');
    assert.deepEqual(await get('game.rules'),save.rules);
    assert.deepEqual(await get('[game.cpu,game.map.name,game.wind,current().fuel,current().health,game.hazards.springs.length,game.hazards.gas.length]'),
      [false,'High Mesa',-12,0,88,0,0]);
    assert(await find('#ability').isDisabled());
    assert(await find('#left').isDisabled());
    await key('2');
    assert.equal(await get('current().weapon'),0);

    // Drive both the browser and the Node host with the same input edges.
    const host=createRoom(save.seed,save.rules);
    let seq=0;
    const send=action=>assert(host.input(0,{round:1,turn:0,seq:++seq,action}));
    await key('4');
    send({type:'weapon',index:3});
    await page.keyboard.down('Space');
    send({type:'press'});
    await advance(500);
    host.advance(60);
    await page.keyboard.up('Space');
    send({type:'release'});
    assert.deepEqual(await get('[game.clock,game.shots.length,current().power,current().ammo[3]]'),[60,3,52,-1]);
    const snapshot=({rules,clock,active,tanks,land,hazards,wind,shots,turn,phase,players})=>
      JSON.stringify({rules,clock,active,tanks,land,hazards,wind,shots,turn,phase,players});
    const compare=async()=>assert.equal(await get('('+snapshot+')(game)'),snapshot(host.snapshot().state));
    await compare();
    await get('for(let i=0;i<1000;i++)tick()');
    host.advance(1000);
    await compare();
    assert.equal(await get('game.active'),1);
    await advance(32);
    await key('Escape');
    assert.match(await find('#score').innerText(),/first to 5/i);
    await tap('#p-match');
    await tap('#reset');
    await tap('#p-ok');
    assert.deepEqual(await get('game.rules'),save.rules);
    await tap('#maps');
    await tap('#garageOpen');
    assert.equal(await find('[data-buy]').count(),0);
    await tap('[data-commit]');
    assert.deepEqual(await get('game.rules'),save.rules);
    await get('dealDamage(game.tanks[1],200);endTurn()');
    await advance(32);
    await tap('#resume');
    assert.equal(await get('game.round'),2);
    assert.deepEqual(await get('game.rules'),save.rules);

    // Changing the number of fields must not move the next tap target.
    const setupFrame=()=>find('#setup').evaluate(dialog=>{
      const anchors=dialog.querySelectorAll('header,aside canvas,[data-page],.s-title,.s-hint,footer,[data-start]');
      return [dialog,...anchors].map(el=>{
        const {x,y,width,height}=el.getBoundingClientRect();
        return [x,y,width,height];
      });
    });
    for(const viewport of [{width:1609,height:905},{width:844,height:390},{width:768,height:1024},{width:390,height:844}]) {
      await page.setViewportSize(viewport);
      await tap('#maps');
      await tap('#p-match');
      await tap('#matchSetup');
      const frame=await setupFrame();
      const pages=await find('#setup [data-page]').evaluateAll(tabs=>tabs.map(b=>b.dataset.page));
      for(const name of pages) {
        await tab(name);
        assert.deepEqual(await setupFrame(),frame,name+' moved setup at width '+viewport.width);
        if(name==='match') {
          await timer.fill('300');
          await tap('[data-timer]');
          assert.equal(await timer.inputValue(),'0');
          await tap('[data-timer]');
          assert.equal(await timer.inputValue(),'300');
        }
        assert(await find('#setup').evaluate(d=>d.scrollWidth===d.clientWidth && d.scrollHeight===d.clientHeight),name+' layout');
      }
      await tap('header [data-mode=casual]');
      assert.deepEqual(await setupFrame(),frame,'Casual moved setup at width '+viewport.width);
      await tap('[data-back]');
      await tap('#resume');
    }
    await tap('#maps');
    await tap('#home');
    await tap('#titleDaily');
    assert(await get('game.cpu && game.daily && game.rules.mode==="casual" && game.rules.wins===3'));
    assert.deepEqual(errors,[]);
    console.log('Sandbox editing, presets, offline play, mobile layout and browser/room parity passed.');
  } finally {await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
