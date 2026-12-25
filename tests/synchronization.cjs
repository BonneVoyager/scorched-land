// Compare the Node host with a browser that receives only match settings,
// accepted input and tick numbers. Never correct the browser from the host.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run() {
  const {createRoom,TICK_RATE}=await import('../src/server/rooms.mjs');
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true,reducedMotion:'reduce'});
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    await page.locator('#quick').waitFor();

    async function compare(seed,rules,play,builds=[]) {
      const room=createRoom(seed,rules,builds.length?builds:undefined);
      const checkpoints=[], expected=[];
      function sample(event) {
        const {tick,state}=room.snapshot();
        checkpoints.push({tick,event});
        expected.push(JSON.stringify(state));
        return state;
      }
      function send(seat,type,fields={}) {
        const {seq,state:{round,turn}}=room.snapshot();
        const event=room.input(seat,{round,turn,seq:seq[seat]+1,action:{type,...fields}});
        assert.ok(event,'host rejected '+type+' for seat '+seat);
        return sample(event);
      }
      function advance(steps) {
        room.advance(steps);
        return sample();
      }
      play(send,advance,sample());

      // One synchronous task excludes rendering, wall clocks and user input.
      // JSON round trips on both sides compare every field sent on the wire.
      const actual=await page.evaluate(json=>{
        const {seed,rules,builds,checkpoints}=JSON.parse(json);
        const saved={game,lastShot,liveMatch,emit};
        try {
          emit=()=>{};
          game={cpu:false};
          const settings=normalizeRules(rules);
          resetGame(seed,freshRoster(builds,settings),'',settings);
          let elapsed=0, carts=[];
          return checkpoints.map(({tick:until,event})=>{
            while(elapsed<until) {tick();elapsed++;}
            if(event) {
              const {seat,action,round,turn}=event;
              if(event.tick!==elapsed || game.round!==round || game.turn!==turn)
                throw Error('Wrong match position at tick '+elapsed);
              if(action.type==='ready') {
                // The local shop edits a draft until all players confirm.
                const draft=carts[seat]=structuredClone(game.players[seat]);
                for(const item of action.buy||[]) if(!changeStock(draft,item,1)) throw Error('Cart rejected');
                if(game.players.every((_,i)=>isBot(i)||carts[i])) {
                  nextRound(game.players.map((p,i)=>carts[i]||p));
                  carts=[];
                }
              } else if(!applyInput(seat,action)) throw Error('Browser rejected '+action.type+' at '+elapsed);
            }
            return JSON.stringify(game);
          });
        } finally {({game,lastShot,liveMatch,emit}=saved);}
      },JSON.stringify({seed,rules,builds,checkpoints}));
      assert.equal(actual.length,expected.length);
      for(const [i,{tick,event}] of checkpoints.entries()) {
        const label='Seed '+seed+', tick '+tick+', '+(event?.action.type||'step');
        const host=JSON.parse(expected[i]), client=JSON.parse(actual[i]);
        for(const key of new Set([...Object.keys(host),...Object.keys(client)]))
          assert.deepEqual(client[key],host[key],label+' diverged in '+key);
      }
    }

    // Both sides derive the opening pads before hazards, round clocks or input.
    for(const deployment of ['balanced','random']) {
      await compare(123456,{world:'pinball',deployment},(send,advance,initial)=>{
        assert.equal(initial.hazards.feature.bumpers.length,3);
        send(0,'press');
        advance(120);
        send(0,'release');
        advance(720);
      });
    }

    // A low-health duel with a real crater, two carts locked on the same
    // tick, a new map, a cluster split and a winning three-shell salvo.
    await compare(0,{wind:'steady',steadyWind:8,hull:50,gear:false,wins:2},(send,advance,initial)=>{
      send(0,'press'); advance(165); send(0,'release');
      assert.equal(advance(100).phase,'flight');
      assert.notDeepEqual(advance(200).land,initial.land);
      assert.equal(advance(200).phase,'round');
      send(0,'ready',{buy:[3]});
      const next=send(1,'ready',{buy:[1]});
      assert.equal(next.round,2);
      assert.deepEqual(next.players.map(p=>p.credits),[125,145]);
      send(1,'weapon',{index:1}); send(1,'press'); advance(150); send(1,'release');
      assert.equal(advance(100).shots.length,5);
      advance(410);
      send(0,'weapon',{index:3}); send(0,'press'); advance(165); send(0,'release');
      const end=advance(530);
      assert.equal(end.phase,'over');
      assert.deepEqual(end.score,[2,0]);
    });

    // Three independently simulated CPU turns, changing winds, weather,
    // moving water and collapsing terrain on a large team battlefield.
    await compare(434,{mapSize:'massive',world:'jungle',seats:4,teams:'sides',bots:14,friendlyFire:false,
      wind:'shot',weather:'dynamic',forecastInterval:2,hull:200,turnSeconds:4,stock:3,reactions:true,
      supplies:'frequent'},(send,advance,initial)=>{
      send(0,'drive',{dir:1}); advance(22); send(0,'drive',{dir:0});
      send(0,'face',{dir:-1}); send(0,'face',{dir:1}); send(0,'ability');
      send(0,'weapon',{index:2}); send(0,'aim',{angle:60});
      send(0,'press'); send(0,'cancel'); send(0,'press'); advance(154); send(0,'release');
      let state;
      for(let i=0;i<32;i++) {
        state=advance(TICK_RATE);
        if(state.turn>=4) break;
      }
      assert.equal(state.turn,4);
      assert.equal(state.active,0);
      assert.notDeepEqual(state.land,initial.land);
      assert(state.stats.every(row=>row.shots>0));
    },[{gear:3,chassis:1,ability:2},{gear:2},{paint:5},{chassis:2}]);

    // The timer locks one charge and passes the next seat. The last player
    // releases manually, launching both orders on exactly the same tick.
    await compare(8,{mapSize:'compact',world:'paper',objective:'volley',seats:3,turnSeconds:1,
      wind:'shot',walls:'bounce',weather:'storm',forecastInterval:1},(send,advance)=>{
      send(0,'press'); advance(TICK_RATE-1); advance(1); advance(TICK_RATE);
      send(2,'press'); advance(90);
      assert.equal(send(2,'release').shots.length,2);
      advance(100); advance(200);
      assert.equal(advance(170).objective.cycle,2);
    });
    console.log('Browser and room agree through destruction, purchases, CPU turns, deadlines and simultaneous fire.');
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
