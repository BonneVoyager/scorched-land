// Fixed Casual openings on every shuffled world. The human holds Fire at
// the default angle for one second without driving. Use this to compare
// CPU direct hits and splash damage, never as a proxy for human win rates.
const {compileFunction}=require('node:vm');
const source=require('../src/simulation/source.cjs');

function measure(count,firstSeed) {
  function resolve(turn) {
    for(let i=0;i<30*TICK_RATE && game.turn===turn && game.phase!=='round';i++) tick();
    if(game.turn===turn && game.phase!=='round') throw Error('Stalled turn '+turn+' at seed '+game.seed);
  }
  const scores=()=>({shots:0,hits:0,losses:0});
  const result={};
  for(const difficulty of ruleFields.difficulty.choices) {
    const opening=scores(), all=scores(), worlds=new Set();
    game.cpu=true;
    for(let seed=firstSeed;seed<firstSeed+count;seed++) {
      resetGame(seed,undefined,'',{...CASUAL,difficulty});
      worlds.add(game.rules.world);
      for(let attempt=0;attempt<6 && game.phase==='aim';attempt++) {
        const turn=game.turn;
        if(!applyInput(0,{type:'press'})) throw Error('Press rejected');
        for(let i=0;i<TICK_RATE;i++) tick();
        if(!applyInput(0,{type:'release'})) throw Error('Release rejected');
        resolve(turn);
        if(game.phase==='round') break;
        const t=game.tanks[0], before=t.health+t.shield;
        const {hits,shots}=game.stats[1];
        resolve(turn+1);
        for(const row of attempt?[all]:[opening,all]) {
          row.shots+=game.stats[1].shots-shots;
          row.hits+=game.stats[1].hits-hits;
          row.losses+=Number(t.health+t.shield<before);
        }
      }
    }
    const percent=(x,n)=>Number((100*x/n).toFixed(1));
    result[difficulty]={worlds:worlds.size,openers:opening.shots,
      firstHitPct:percent(opening.hits,opening.shots),firstLossPct:percent(opening.losses,opening.shots),
      shots:all.shots,hitPct:percent(all.hits,all.shots),lossPct:percent(all.losses,all.shots)};
  }
  return result;
}

const run=compileFunction(source+'\nreturn ('+measure.toString()+')(count,firstSeed);',['count','firstSeed']);
module.exports=run;
if(require.main===module) {
  const count=Number(process.argv[2]||100),firstSeed=Number(process.argv[3]||1);
  if(!Number.isInteger(count) || count<1 || !Number.isInteger(firstSeed) || firstSeed<1 || firstSeed+count>1000000)
    throw Error('Expected a positive seed count and seed range within 1–999999');
  console.table(run(count,firstSeed));
}
