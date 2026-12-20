// A fake transport keeps delivery under test control. Neither the browser
// nor the host can share object references across the JSON boundary.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run() {
  const {createRoom}=await import('../src/server/rooms.mjs');
  const room=createRoom(0,{wind:'steady',steadyWind:8,hull:50,gear:false,wins:2});
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.setDefaultTimeout(5000);
    await page.clock.install({time:new Date(10000)});
    await page.clock.pauseAt(new Date(15000));
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    const press=key=>page.keyboard.press(key);
    const packets=()=>page.evaluate(()=>window.outbox.splice(0));
    const snapshot=()=>JSON.stringify(room.snapshot());
    const attach=seat=>page.evaluate(({seat,json})=>{
      window.link=attachRoom(seat,packet=>window.outbox.push(packet),JSON.parse(json));
    },{seat,json:snapshot()});
    const receive=(json=snapshot())=>page.evaluate(json=>window.link.receive(JSON.parse(json)),json);
    const ready=buy=>page.evaluate(buy=>window.link.ready(buy),buy);
    async function checkState() {
      await page.clock.runFor(96);
      const actual=await page.evaluate(()=>{
        if(session.local || titleOpen || session.state!==game) throw Error('Room is not driving the browser');
        if(game.tanks.some(t=>t.ammo!==game.players[t.seat].ammo)) throw Error('Detached magazine');
        if(game.scars.some(t=>t===null)) throw Error('Lost sparse crater columns');
        return JSON.stringify({tick:session.tick,state:game});
      });
      const {tick,state}=JSON.parse(snapshot());
      assert.deepEqual(JSON.parse(actual),{tick,state});
    }
    async function leave() {
      await page.evaluate(()=>window.link.leave());
      assert(await page.evaluate(()=>titleOpen && titleCanResume && session.local &&
        !$('preferences').open && JSON.stringify([game,session.recording])===window.savedLocal));
      assert.equal(await receive(),false);
      assert.equal(await ready([]),false);
      assert.deepEqual(await packets(),[]);
    }

    // Keep an actual local game parked on the title while joining the room.
    await page.click('#quick');
    await page.clock.runFor(96);
    await press('Escape');
    await page.click('#home');
    await page.evaluate(()=>{
      window.savedLocal=JSON.stringify([game,session.recording]);
      window.outbox=[];
    });
    await attach(1);
    const initial=snapshot();
    assert(await page.isDisabled('#fire'));
    for(const key of ['ArrowUp','d','Space','q']) await press(key);
    assert.equal(await page.evaluate(()=>session.input({type:'press'},0)),false);
    assert.deepEqual(await packets(),[]);
    await press('Escape');
    assert(await page.isVisible('#preferences'));
    assert(await page.isHidden('#menu'));
    await checkState();
    room.advance(12);
    assert(await receive());
    assert.equal(await receive(initial),false);
    assert.equal(await receive(),false);
    await checkState();
    await leave();

    // Even a tap completed before the first acknowledgement sends both
    // edges. Only time on the host determines the resulting launch power.
    await attach(0);
    assert.equal(await ready([]),false);
    await press('Space');
    const pair=await packets();
    assert.deepEqual(pair,[
      {round:1,turn:0,seq:1,action:{type:'press'}},
      {round:1,turn:0,seq:2,action:{type:'release'}}
    ]);
    await checkState();
    assert(room.input(0,pair[0]));
    room.advance(165);
    const charged=snapshot();
    assert(room.input(0,pair[1]));
    assert(await receive());
    assert.equal(await receive(charged),false,'same tick with an older sequence');
    assert.equal(await page.evaluate(()=>game.tanks[0].lastPower),70);
    await checkState();
    room.advance(500);
    assert(await receive());
    await checkState();
    assert(await ready([3]));
    const [cart]=await packets();
    assert(room.input(0,cart));
    assert(await receive());
    assert.equal(await ready([3]),false);
    await leave();

    // Both purchases arrive on the same host tick.
    await attach(1);
    assert(await ready([1]));
    const [second]=await packets();
    assert(room.input(1,second));
    assert(await receive());
    assert.equal(await page.evaluate(()=>game.round),2);
    // Opening preferences must stop driving even before the first movement
    // is acknowledged. The room still owns time behind the dialog.
    await page.keyboard.down('d');
    await press('Escape');
    assert(await page.isVisible('#preferences'));
    const movement=await packets();
    assert.deepEqual(movement.map(p=>p.action),[{type:'drive',dir:1},{type:'drive',dir:0}]);
    for(const packet of movement) assert(room.input(1,packet));
    room.advance(4);
    assert(await receive());
    await checkState();
    await page.keyboard.up('d');
    await press('Escape');
    await page.locator('#preferences').waitFor({state:'hidden'});
    await press('Digit2');
    const [weapon]=await packets();
    assert(room.input(1,weapon));
    assert(await receive());
    await checkState();
    await leave();

    // Rejoin with a nonzero sequence. Delay the release in transit while
    // switching to the observer, who must not be able to cancel the shot.
    await attach(1);
    await press('Space');
    const [down,up]=await packets();
    assert.deepEqual([down.seq,up.seq],[weapon.seq+1,weapon.seq+2]);
    assert(room.input(1,down));
    await leave();
    await attach(0);
    assert(await page.isDisabled('#fire'));
    await press('Escape');
    assert(await page.isVisible('#preferences'));
    assert.deepEqual(await packets(),[]);
    room.advance(150);
    assert(room.input(1,up));
    assert(await receive());
    assert.equal(await page.evaluate(()=>game.players[1].ammo[1]),1);
    await checkState();
    await leave();
    await page.click('#titleResume');
    assert(await page.evaluate(()=>session.local && !titleOpen && !game.paused));
    assert.deepEqual(errors,[]);
    console.log('Room controls, snapshots, time ownership, reconnect, shopping and local resume passed.');
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
