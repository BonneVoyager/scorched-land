// Exercise the portable copy offline and compare each volley with a room
// that receives only aim, press and release commands at the same ticks.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run() {
  const {createRoom}=await import('../src/server/rooms.mjs');
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true,viewport:{width:1024,height:576}});
    const url=pathToFileURL(path.resolve(__dirname,'../dist/Scorched-Land.html')).href;
    const time=new Date('2026-01-01T00:00:00Z'),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(4000);
    await page.clock.install({time});
    await page.clock.pauseAt(new Date(+time+5000));
    for(const [world,volleys] of [
      ['jungle',[[30,20]]], ['moon',[[68,74]]], ['ocean',[[25,65]]],
      ['ocean',[[10,35]]], ['bell',[[20,50],[20,50]]]
    ]) {
      await page.goto(url+'?world='+world+'&seed=123');
      await page.clock.runFor(64);
      assert.equal(await page.evaluate(()=>game.map.world),world);
      if(world==='ocean' && volleys[0][0]===25) {
        // Isolate the pixels contributed by vents well above the physics
        // region. A destroyed vent should release its last bubbles gradually.
        const [live,broken,clear]=await page.evaluate(()=>{
          const h=game.hazards, vents=h.vents;
          const g=new OffscreenCanvas(W,H).getContext('2d',{willReadFrequently:true});
          function upper(age) {
            h.vents=age===null?[]:age===0?vents:
              vents.map(v=>({...v,active:false,brokenAt:game.time-age}));
            g.clearRect(0,0,W,H);
            drawWorldAtmosphere(g);
            return g.getImageData(500,100,650,Math.min(...vents.map(v=>v.top))-130).data;
          }
          try {
            const base=upper(null);
            return [0,.25,8].map(age=>upper(age).reduce((n,c,i)=>n+(c!==base[i]),0));
          } finally {h.vents=vents;}
        });
        assert(live>100 && broken>100 && clear===0,JSON.stringify({live,broken,clear}));
      }
      await page.click('#maps');
      await page.click('#p-match');
      await page.click('#matchSetup');
      await page.click('[data-page=physics]');
      await page.selectOption('#setup [name=wind]','off');
      await page.click('[data-roster]');
      await page.selectOption('#setup [name=opponent]','local');
      await page.click('[data-start]');
      const host=createRoom(123,{world,wind:'off'});
      for(const [turn,[angle,power]] of volleys.entries()) {
        const held=Math.ceil((power-5)*240/95);
        const commands=[{type:'aim',angle},{type:'press'},{type:'release'}];
        const actual=await page.evaluate(({commands,held})=>{
          let offscreen=false;
          function advance(steps) {
            for(let i=0;i<steps;i++) {
              tick();
              fx.update(STEP);
              if(i%12===0) {
                render();
                if(game.shots.some(s=>s.y<0)) offscreen=true;
              }
            }
          }
          for(const action of commands) {
            if(!input(action)) throw Error('Rejected '+action.type);
            if(action.type==='press') advance(held);
          }
          advance(900);
          render();
          const {clock,turn,land,tanks,hazards,phase}=game;
          return {clock,turn,land,tanks,hazards,phase,offscreen};
        },{commands,held});
        for(const [index,action] of commands.entries()) {
          assert(host.input(turn%2,{turn,round:1,seq:index+1,action}));
          if(action.type==='press') host.advance(held);
        }
        host.advance(900);
        const expected=host.snapshot().state;
        for(const key of ['clock','turn','land','tanks','hazards','phase'])
          assert.deepEqual(actual[key],expected[key],world+' '+key);
        assert.equal(actual.turn,turn+1);
        assert.equal(actual.tanks[turn].lastPower,power);
        if(world==='moon') assert(actual.offscreen);
        if(world==='jungle') assert(actual.hazards.reservoirs[0].broken);
        if(world==='bell') assert.equal(actual.hazards.bell.hits,turn+1);
        if(world==='ocean' && angle===10) assert(!actual.hazards.vents[0].active);
        if(world==='ocean' && angle===25) assert(actual.tanks[1].health<80);
      }
    }
    assert.deepEqual(errors,[]);
    console.log('Offline world selection and shot outcomes agree with the room host.');
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
