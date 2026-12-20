// Fixed seed pairs. Each side fires first on the same ridge with the same wind.
// Only load a source.cjs from a trusted checkout. This tool runs game code.
const {compileFunction}=require('node:vm');
const {resolve}=require('node:path');
const simulation=require(process.argv[2]?resolve(process.argv[2]):'../src/simulation/source.cjs');
const count=Number(process.argv[3]||20), first=Number(process.argv[4]||1);
if(!Number.isInteger(count)||!Number.isInteger(first)||first<1||count<1||first+count>1000000)
  throw Error('Expected a positive count and seed range within 1–999999');

function measure(sampleCount,firstSeed) {
  // Seat 0 is human in ordinary play. Isolate this override in the benchmark.
  isBot=()=>true;
  const byWeapon=weapons.map(w=>({weapon:w.name,price:w.price,shots:0,hits:0,loss:0,bought:0}));
  const row=()=>({rounds:0,first:0,second:0,draw:0,capped:0,turns:0,spent:0});
  const all=row(),worlds={};
  let shot;
  const fireNormally=fire;
  fire=()=>{
    const t=current();
    fireNormally();
    if(game.phase!=='flight') return;
    shot={w:byWeapon[t.weapon],target:game.tanks[1-t.seat]};
    shot.hp=shot.target.health+shot.target.shield;
    shot.w.shots++;
  };
  for(const world of Object.keys(WORLD_NAMES)) {
    const stats=worlds[world]=row();
    for(let i=firstSeed;i<firstSeed+sampleCount;i++) for(const starter of ['first','second']) {
      const match={mode:'sandbox',world,starter,wins:2,personality:'mixed'};
      // Compare tuning on the original battlefield, without new modifiers.
      if('classPowers' in CASUAL) match.classPowers=false;
      if('weather' in CASUAL) match.weather='off';
      if('reactions' in CASUAL) match.reactions=false;
      resetGame(i,undefined,'',match);
      const opener=game.active;
      let turns=0;
      while(game.phase==='aim' && turns<36) {
        const start=game.turn;
        shot=null;
        for(let ticks=0;ticks<30*TICK_RATE && game.turn===start && game.phase!=='round';ticks++) tick();
        if(game.turn===start && game.phase!=='round') throw Error('Stalled turn '+world+' '+i+' '+turns);
        turns++;
        if(shot) {
          const loss=Math.max(0,shot.hp-shot.target.health-shot.target.shield);
          shot.w.hits+=Number(loss>0);
          shot.w.loss+=loss;
        }
      }
      const result=game.phase!=='round'?'capped':game.score[opener]?'first':game.score[1-opener]?'second':'draw';
      if(result!=='capped') {
        // Inspect both carts after normal income. Start fresh on the next seed.
        for(const [seat,p] of game.players.entries()) {
          const previous=p.ammo.slice(),credits=p.credits;
          cpuShop(seat);
          byWeapon.forEach((w,index)=>w.bought+=p.ammo[index]-previous[index]);
          stats.spent+=credits-p.credits;
          all.spent+=credits-p.credits;
        }
      }
      for(const totals of [stats,all]) {
        totals.rounds++;
        totals[result]++;
        totals.turns+=turns;
      }
    }
  }
  return {firstSeed,sampleCount,all,worlds,byWeapon};
}

const collect=compileFunction(simulation+'\nreturn ('+measure.toString()+')(count,first);',['count','first']);
const result=collect(count,first);
console.log(JSON.stringify(result,null,2));
