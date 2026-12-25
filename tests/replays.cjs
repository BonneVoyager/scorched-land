const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run(){
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true,viewport:{width:1254,height:706},hasTouch:true,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.setDefaultTimeout(4500);
    const get=code=>page.evaluate(code);
    const tap=id=>page.tap(id);
    const wait=ms=>page.clock.runFor(ms);
    const state=()=>get('JSON.stringify(game)');
    const seek=async pos=>{
      await page.locator('#replaySeek').fill(String(pos));
      await wait(96);
    };
    await page.clock.install({time:new Date(10000)});
    await page.clock.pauseAt(new Date(15000));
    await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/Scorched-Land.html')).href);
    await wait(64);

    // Reconstruct a real two-round match including a half-minute wait,
    // a crater, both purchases and same-tick weapon + fire commands.
    const {end,round,flight,length}=await page.evaluate(()=>{
      newMatch(0,{wind:'steady',steadyWind:8,hull:50,gear:false,wins:2},false);
      const run=n=>{for(let i=0;i<n;i++) session.step();};
      const act=(type,fields={})=>{
        if(!input({type,...fields})) throw Error('Rejected '+type);
      };
      run(3600);
      act('press');run(165);act('release');run(500);
      const draft=structuredClone(game.players);
      changeStock(draft[0],3,1);
      changeStock(draft[1],1,1);
      session.next(draft);
      const round=session.recording.duration;
      act('weapon',{index:1});act('press');run(150);act('release');run(100);
      const flight=JSON.stringify(game);
      run(410);
      act('weapon',{index:3});act('press');run(165);act('release');run(530);
      const end=JSON.stringify(game),length=session.recording.duration;
      showMenu();
      return {end,round,flight,length};
    });
    assert.equal(JSON.parse(end).phase,'over');
    assert.equal(JSON.parse(flight).shots.length,5);
    const original=await state();
    const totals=await get('JSON.stringify(profiles.current().stats)');
    await tap('#p-stats');
    await tap('#watchMatch');
    await tap('#replayPlay');
    assert.equal(await get('game.clock'),0);
    await seek(round+250);
    assert.equal(await state(),flight);
    // Rotation should redraw the score even on a paused frame, without
    // advancing the replay or showing the live firing controls.
    const wide=page.viewportSize();
    await page.setViewportSize({width:320,height:568});
    await page.locator('#portraitScores').waitFor({state:'visible'});
    // CSS can reveal the canvas before the browser delivers the media
    // query change event. Wait for painted pixels with the clock frozen.
    await page.waitForFunction(()=>$('portraitScores').getContext('2d').getImageData(0,0,1,1).data[3]===255);
    assert(await page.isHidden('#fire'));
    assert((await page.locator('#replayPlay').boundingBox()).height>=44);
    await page.setViewportSize(wide);
    await page.locator('#portraitScores').waitFor({state:'hidden'});
    assert.equal(await state(),flight);
    await seek(1200);
    assert.equal(await get('game.clock'),1200);
    await tap('#replayBack');
    await wait(32);
    assert.equal(await get('game.clock'),600);
    await tap('#replayForward');
    await wait(32);
    assert.equal(await get('game.clock'),1200);
    await tap('#replaySpeed');
    await page.keyboard.press('Space');await wait(250);await page.keyboard.press('Space');
    assert.ok(await get('game.clock>=1250 && game.clock<=1264'));
    await seek(length);
    assert.equal(await state(),end);
    assert.equal(await page.textContent('#replayPlay'),'Restart');
    await page.keyboard.press('Escape');
    assert.equal(await state(),original);
    assert.equal(await get('JSON.stringify(profiles.current().stats)'),totals);
    await tap('#report-back');
    await tap('#home');

    // Replay a saved recording after a clean boot. It must not depend
    // on the live match or editor preview retained in memory.
    await page.reload();await wait(64);
    await tap('#titleReplays');
    assert.equal(await page.locator('#replayList button').count(),1);
    await tap('#replayList button');
    await seek(length-10);
    await wait(220);
    assert.equal(await state(),end);
    await tap('#replayExit');
    await page.keyboard.press('Escape');
    await tap('#quick');
    await page.keyboard.down('d');await wait(160);await page.keyboard.up('d');
    await page.keyboard.down('Space');await wait(350);await page.keyboard.up('Space');await wait(100);
    await page.keyboard.press('Escape');
    const paused=await state();
    await tap('#p-stats');await tap('#watchMatch');
    await wait(1000);
    assert.equal(await state(),JSON.stringify({...JSON.parse(paused),paused:false}));
    await tap('#replayExit');
    assert.equal(await state(),paused);
    assert.deepEqual(errors,[]);

    // The movie must reproduce CPU decisions, timed releases and weather
    // from the original settings, including mid-flight and mid-settle seeks.
    await page.evaluate(()=>{
      const saved={game,lastShot,liveMatch,emit};
      try {
        emit=()=>{};
        // Building towers changes the terrain a second time during setup.
        const towers=createLocalSession();
        towers.start(5721,{mode:'sandbox',world:'paper',mapSize:'wide',seats:6,reactions:true},{cpu:true});
        if(!game.environment.towers.length) throw Error('Expected towers on Folded Sky');
        const start=JSON.stringify(game);
        createPlayback(structuredClone(towers.recording));
        if(JSON.stringify(game)!==start) throw Error('Replay changed the starting battlefield');
        for(const objective of Object.keys(objectiveNames)) {
          const rules={mode:'sandbox',objective,seats:4,turnSeconds:2,bots:14,hull:200,
            world:objective==='classic'?'jungle':'glacier',mapSize:'massive',weather:'dynamic'};
          const local=createLocalSession();
          local.start(434,rules,{cpu:false,retainBuilds:false});
          for(let i=0;i<3200;i++) {
            if(canAim() && game.clock-game.turnStart===5) local.input({type:'press'});
            if(game.charge && game.clock-game.turnStart===145) local.input({type:'release'});
            local.step();
          }
          const expected=JSON.stringify(game);
          const movie=createPlayback(JSON.parse(JSON.stringify(local.recording)));
          while(movie.position<movie.duration) movie.move(movie.duration,true);
          if(game.turn<1 || JSON.stringify(game)!==expected) throw Error('Replay mismatch for '+objective);
        }
      } finally {({game,lastShot,liveMatch,emit}=saved);}
    });
    console.log('Replay, seek, speed, purchases, saved playback and live match isolation passed.');
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
