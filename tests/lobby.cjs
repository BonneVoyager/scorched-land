// Exercise the source UI directly. The room and simulation suites cover match rules.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run() {
  const {createRoom}=await import('../src/server/rooms.mjs');
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true,viewport:{width:1254,height:706},hasTouch:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(4000);
    const tap=selector=>page.locator(selector).tap();
    const field=name=>page.locator('#setup [name='+name+']');
    const tab=name=>tap('[data-page='+name+']');
    const get=js=>page.evaluate(js);
    const badges=()=>page.evaluate(()=>{
      const board=$('portraitScores').clientWidth?$('portraitScores').getContext('2d'):ctx;
      const labels=[], fill=board.fillText;
      board.fillText=function(value,...args) {
        if(/^(CPU|P[1-8])$/.test(value)) labels.push(value);
        fill.call(this,value,...args);
      };
      try {hud();} finally {board.fillText=fill;}
      return labels;
    });
    const fit=async selector=>{
      assert(await page.locator(selector).evaluate(d=>d.scrollWidth===d.clientWidth && d.scrollHeight===d.clientHeight),
        selector+' overflow at '+JSON.stringify(page.viewportSize()));
    };
    const screens=[{width:844,height:390},{width:390,height:844},{width:568,height:320},{width:320,height:568}];
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href+'?seed=54521');
    await page.waitForFunction(()=>game.time>0);
    await tap('#maps');
    await tap('#p-match');
    await tap('#matchSetup');
    await tap('header [data-mode=sandbox]');
    await tab('presets');
    const preset=async()=>JSON.parse(await field('code').inputValue());
    // A duel shares the CPU seat with rooms, but its local menu can still
    // switch Rust to a human. Presets predating the mask keep the local choice.
    const legacy=await preset();
    assert.equal(legacy.rules.bots,2);
    delete legacy.rules.bots;
    await field('code').fill(JSON.stringify(legacy));
    await tap('[data-import]');
    await tap('[data-start]');
    assert.deepEqual(await get('[game.cpu,game.rules.bots,isBot(1)]'),[true,0,true]);
    assert.deepEqual(await badges(),['P1','CPU']);
    await tap('#maps');
    await tap('#p-match');
    await tap('#mode');
    assert(!await get('isBot(1)'));
    assert.deepEqual(await badges(),['P1','P2']);
    await tap('#matchSetup');
    await tab('presets');
    await tap('[data-recipe="3"]');
    const roster=()=>page.innerText('#setup [data-roster]');
    assert.match(await roster(),/1 human.*3 cpu/is);
    await tap('[data-roster]');
    assert.equal(await field('seats').inputValue(),'4');
    assert.equal(await field('opponent').inputValue(),'cpu');
    assert.equal(await page.locator('[data-bot][aria-pressed=true]:visible').count(),3);
    await tab('presets');
    const crossfire=await preset(), r=crossfire.rules;
    assert.deepEqual([r.bots,r.world,r.gas,r.water,r.lava,r.teams,r.friendlyFire,r.knockback,r.walls],
      [14,'jungle',false,true,false,'sides',false,100,'bounce']);
    await tap('[data-save="1"]');
    await tap('[data-roster]');
    await field('opponent').selectOption('local');
    assert.match(await roster(),/4 humans.*0 cpu/is);
    await tab('presets');
    const humans=await preset();
    assert.equal(humans.rules.bots,0);
    await tap('[data-roster]');
    await field('opponent').selectOption('cpu');
    await tab('presets');
    assert.deepEqual(await preset(),crossfire);
    await tap('[data-roster]');
    await field('opponent').selectOption('local');
    // Seat 1 acts in the local room but cannot issue input in the bot room.
    for(const save of [crossfire,humans]) {
      const room=createRoom(save.seed,{...save.rules,starter:'second'});
      const accepted=room.input(1,{round:1,turn:0,seq:1,action:{type:'press'}});
      assert.equal(!!accepted,save===humans);
    }
    await tab('presets');
    await tap('[data-load="1"]');
    assert.match(await roster(),/1 human.*3 cpu/is);
    await tap('[data-roster]');
    assert.equal(await field('opponent').inputValue(),'cpu');
    await tap('[data-start]');
    assert.deepEqual(await get('game.rules'),crossfire.rules);
    assert.deepEqual(await get('game.players.map((_,i)=>isBot(i))'),[false,true,true,true]);
    await tap('#maps');
    await tap('#p-match');
    await tap('#mode');
    await tab('presets');
    await field('code').fill(JSON.stringify(humans));
    await tap('[data-import]');
    await tap('[data-roster]');
    assert.equal(await field('opponent').inputValue(),'local');
    await tap('[data-start]');
    assert.deepEqual(await get('game.rules'),humans.rules);
    assert(!await get('game.players.some((_,i)=>isBot(i))'));

    await tap('#maps');
    await tap('#p-match');
    await tap('#mode');
    await field('opponent').selectOption('cpu');
    await tap('[data-default]');
    assert.equal(await field('opponent').inputValue(),'local');
    await field('opponent').selectOption('cpu');
    await field('seats').fill('8');
    await tab('presets');
    assert.equal((await preset()).rules.bots,254);
    await tab('players');
    await field('teams').selectOption('sides');
    await tap('label:has([name=friendlyFire])');
    await field('personality').selectOption('engineer');
    assert(await page.locator('[data-bot="0"]').isDisabled());
    await tap('[data-bot="2"]');
    assert.equal(await field('opponent').inputValue(),'mixed');
    assert.match(await roster(),/2 humans.*6 cpu/is);
    await field('seats').fill('4');
    await tab('presets');
    assert.equal(JSON.parse(await field('code').inputValue()).rules.bots,10);
    await tab('players');
    await field('seats').fill('8');
    await tab('physics');
    await tap('[data-group=advanced]');
    await field('walls').selectOption('wrap');
    await field('ceiling').selectOption('bounce');
    await field('drag').fill('35');
    await field('knockback').fill('150');
    await tap('label:has([name=materials])');
    await tab('arsenal');
    // Each setting carries the same art as its in-game weapon button.
    const icons=page.locator('.s-weapons canvas');
    assert.equal(await icons.count(),18);
    assert(await icons.evaluateAll(list=>list.every(icon=>{
      const tile=icon.closest('label');
      const index=tile.querySelector('[data-arm]').dataset.arm;
      const weapon=document.querySelector('#rack [data-weapon="'+index+'"] canvas');
      return tile.textContent===weapons[index].name && icon.toDataURL()===weapon.toDataURL();
    })));
    await tap('[data-mask="1"]');
    assert.equal(await page.locator('[data-arm]:checked').count(),1);
    await tap('[data-mask=all]');
    assert.equal(await page.locator('[data-arm]:checked').count(),18);
    await tap('.s-weapons label:has([data-arm="16"]) canvas');
    assert(!await page.locator('[data-arm="16"]').isChecked());
    assert.equal(await page.locator('[data-arm]:checked').count(),17);
    for(const viewport of screens) {
      await page.setViewportSize(viewport);
      for(const name of ['players','physics','arsenal','presets']) {
        await tab(name);
        await fit('#setup');
        if(name==='arsenal') {
          assert.equal(await page.locator('.s-weapons canvas:visible').count(),18);
          assert(await page.locator('.s-weapons label').evaluateAll(tiles=>tiles.every(
            tile=>tile.scrollWidth<=tile.clientWidth && tile.scrollHeight<=tile.clientHeight)));
        }
      }
    }

    // A custom roster in a preset overrides the local choice of all CPU opponents.
    await tab('presets');
    await tap('[data-save="2"]');
    await tap('[data-roster]');
    await field('opponent').selectOption('cpu');
    await tab('presets');
    await tap('[data-load="2"]');
    await tap('[data-start]');
    assert.deepEqual(await get('[game.cpu,game.rules.seats,game.rules.bots,game.rules.teams,game.rules.friendlyFire,game.rules.personality]'),
      [false,8,10,'sides',false,'engineer']);
    assert.deepEqual(await get('[game.rules.walls,game.rules.ceiling,game.rules.drag,game.rules.knockback,game.rules.materials]'),
      ['wrap','bounce',35,150,false]);
    assert.deepEqual(await badges(),['P1','CPU','P3','CPU','P5','P6','P7','P8']);

    await tap('#maps');
    await tap('#garageOpen');
    assert.deepEqual(await page.locator('[data-player]').evaluateAll(list=>list.map(b=>+b.dataset.player)),[0,2,4,5,6,7]);
    await tap('[data-player="7"]');
    await tap('[data-paint="6"]');
    for(let i=0;i<5;i++) await tap('[data-option=gear] [data-change="1"]');
    await tap('[data-weapon-page="2"]');
    assert.equal(await page.locator('[data-buy="16"]').count(),0);
    await tap('[data-inspect="17"]');
    assert.match(await page.locator('.g-detail').textContent(),/teleport/i);
    await tap('[data-buy="17"]');
    await tap('[data-refund="17"]');
    await tap('[data-buy="17"]');
    await tap('[data-commit]');
    assert.deepEqual(await get('[game.players[7].paint,game.tanks[7].deflect,game.players[7].credits,game.tanks[7].ammo[17]]'),
      [6,true,40,2]);
    assert.deepEqual(await get('game.players.map(p=>p.paint)'),[0,1,2,3,4,5,7,6]);
    assert(await get('game.players.slice(0,7).every(p=>p.credits===100 && p.ammo[17]===1)'));

    // All eight local players need access to the shop between rounds.
    await tap('#maps');
    await tap('#p-match');
    await tap('#mode');
    await field('opponent').selectOption('local');
    await tap('[data-start]');
    await get('for(const t of game.tanks) if(t.team===1) dealDamage(t,999); endTurn()');
    await tap('#resume');
    assert.equal(await page.locator('[data-player]').count(),8);
    assert.match(await page.locator('.g-result').textContent(),/Sun 1.*Tide 0/i);
    for(const viewport of screens) {
      await page.setViewportSize(viewport);
      for(let i=0;i<3;i++) {
        await tap('[data-weapon-page="'+i+'"]');
        await fit('#garage');
      }
    }
    await tap('[data-commit]');
    assert.equal(await get('game.round'),2);
    assert.deepEqual(errors,[]);
    console.log('Mixed teams, physics, eight-player Garage, gear, arsenal pages and small screens passed.');
  } finally {await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
