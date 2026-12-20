// Sample the cached ground layer before smoke, fire or tanks can obscure it.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run() {
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true,viewport:{width:844,height:390}});
    await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/Scorched-Land.html')).href+'?seed=1');
    await page.waitForFunction(()=>game.clock>0);
    const failures=await page.evaluate(()=>{
      const failures=[];
      function inspect(stage) {
        render();
        const pixels=land.getImageData(0,0,W,H).data;
        let count=0,worst;
        const linear=byte=>byte<=10?byte/3294.6:((byte/255+.055)/1.055)**2.4;
        function luminance(x,y) {
          const c=4*(W*y+x);
          return .2126*linear(pixels[c])+.7152*linear(pixels[c+1])+.0722*linear(pixels[c+2]);
        }
        for(const [i,y] of game.land.entries()) {
          if(!game.map.seed && game.scars[i]===undefined) continue;
          const x=i*CELL+CELL/2;
          const wall=Math.max(y,game.land[i-1]??y,game.land[i+1]??y);
          // The highlight must connect down each vertical step. Its shadow
          // should be close enough to read as one edge on a small screen.
          let lip=luminance(x,y+2), shadow=lip;
          for(let j=y;j<=wall;j++) lip=Math.min(lip,luminance(x,j));
          for(let j=wall+2;j<=Math.max(y+16,wall+6);j++) shadow=Math.min(shadow,luminance(x,j));
          const ratio=(lip+.05)/(shadow+.05);
          if(ratio<3) {
            count++;
            if(!worst || ratio<worst.ratio) worst={x,y,wall,ratio};
          }
        }
        if(count) failures.push({world:game.rules.world,seed:game.seed,stage,count,worst});
      }
      game.cpu=false;
      for(const world of ['desert','jungle','moon','ocean','bell']) {
        const seeds=world==='desert'?[0,1,2,3,4,54521]:[1,54521];
        for(const seed of seeds) {
          resetGame(seed,undefined,'',{world,gas:false,lava:false,slides:false});
          if(seed) inspect('intact');
          // Cut through both banks and overlap the two central craters.
          // On the bell map the solid bronze between the banks survives.
          for(const x of [448,789,912,1200]) explode(x,ground(x)+30,135,0);
          game.phase='settle';
          game.delay=1.22;
          for(let i=0;i<150;i++) tick();
          game.time+=8;
          fx.clear();
          inspect('cooled');
        }
      }
      return failures;
    });
    assert.deepEqual(failures,[]);
    console.log('Terrain edges, vertical walls and cooled craters passed in all five worlds.');
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
