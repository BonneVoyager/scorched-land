const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run() {
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
  try {
    const page=await browser.newPage({offline:true,viewport:{width:844,height:390}});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    const url=pathToFileURL(path.resolve(__dirname,'../dist/Scorched-Land.html')).href;
    await page.goto(url+'?world=paper&seed=123');
    await page.waitForFunction(()=>game.clock>0);
    const failures=await page.evaluate(()=>{
      const problems=[];
      const expect=(condition,detail)=>{
        if(!condition) problems.push([game.rules.world,game.rules.mapSize,detail]);
      };
      // The koi, bee and arcade star cross this part of each panorama.
      // Keep them visible but softer than the original full-contrast art.
      function checkScenery(world,width) {
        const {top,scale}=skyFrame(width), height=Math.round(H*scale);
        const row=Math.floor(height*.2), y=top+row;
        const art=document.getElementById('sky-'+world);
        const raw=new OffscreenCanvas(width,1).getContext('2d');
        raw.imageSmoothingEnabled=false;
        raw.drawImage(art,3,3,art.naturalWidth-6,art.naturalHeight-6,0,-row,width,height);
        function spread(ctx,line) {
          const pixels=ctx.getImageData(0,line,width,1).data;
          let min=765,max=0;
          for(let i=0;i<pixels.length;i+=4) {
            const value=pixels[i]+pixels[i+1]+pixels[i+2];
            min=Math.min(min,value);
            max=Math.max(max,value);
          }
          return max-min;
        }
        const visible=y<0?spread(upperWorldSky,row):spread(generated,y);
        const ratio=visible/spread(raw,0);
        expect(ratio>.2 && ratio<.7,'background contrast '+ratio);
      }
      game.cpu=false;
      for(const world of Object.keys(featureWorlds)) {
        for(const kind of ['sky','concept']) {
          const image=document.getElementById(kind+'-'+world);
          expect(image.src.startsWith('data:image/png;') && image.naturalWidth===W,world+' '+kind);
        }
        // Housekeeping in the renderer must never leak to the match,
        // even in crowded custom games with groves and other landmarks.
        for(const mapSize of Object.keys(mapSizes)) {
          resetGame(123,undefined,'',{world,mapSize,reactions:true,seats:8,weather:'storm'});
          const before=JSON.stringify(game);
          render();
          expect(before===JSON.stringify(game),'render mutated match');
          expect(land.canvas.width===mapSizes[mapSize],'wrong terrain width');
          expect((upperWorldSky?.canvas.height||0)===Math.max(0,-skyFrame(fieldWidth()).top),'sky gap');
          if(['paper','hive','pinball'].includes(world)) checkScenery(world,fieldWidth());
        }
        resetGame(123,undefined,'',{world,wind:'steady',steadyWind:12});
        render();
        // Compare a live landmark with the same frame and particles when
        // disabled, and then with its triggered or discharged appearance.
        const g=new OffscreenCanvas(W,H).getContext('2d',{willReadFrequently:true});
        const f=game.hazards.feature;
        function pixels(feature) {
          game.hazards.feature=feature;
          g.clearRect(0,0,W,H);
          drawWorldAtmosphere(g);
          return g.getImageData(0,0,W,H).data;
        }
        const rest=pixels(f);
        function changed(frame) {
          let count=0;
          for(let i=0;i<frame.length;i+=4) if(frame[i]!==rest[i] || frame[i+3]!==rest[i+3]) count++;
          return count>200;
        }
        expect(changed(pixels(null)),'no landmark');
        if(world==='forge') {f.at=game.time-.32;f.remaining=1;}
        if(world==='hive') for(const cell of f.cells) cell.brokenAt=game.time;
        if(world==='paper') {
          f.foldedAt=game.time;
          f.dir=1;
          const before=generated.getImageData(0,165,W,1).data;
          game.wind=-12;
          render();
          const mirrored=generated.getImageData(0,165,W,1).data;
          // The browser dithers gradients in screen space, which can move
          // a mirrored channel by one level even for a perfect reflection.
          let matches=0;
          for(let x=0;x<W;x++) {
            if([0,1,2].every(c=>Math.abs(before[4*x+c]-mirrored[4*(W-1-x)+c])<=1)) matches++;
          }
          expect(matches>W*.95,'kite tails did not reverse with wind');
        }
        if(world==='pinball') for(const bumper of f.bumpers) bumper.hitAt=game.time-.45;
        if(world==='glacier') for(const fault of f.faults) fault.brokenAt=game.time;
        expect(changed(pixels(f)),'unchanged after trigger');
      }
      // Following a high shot exposes the area above the Compact illustration.
      // Cover the stretched sky there, but leave a player-built bank visible.
      resetGame(123,undefined,'',{world:'glacier',mapSize:'compact',weather:'storm'});
      render();
      const strip=new OffscreenCanvas(fieldWidth(),240).getContext('2d',{willReadFrequently:true});
      game.land.fill(160,0,10);
      highSky(strip,strip.getTransform());
      const alpha=x=>strip.getImageData(x,184,1,1).data[3];
      expect(alpha(180)===255 && alpha(16)===0,'compact sky or covered bank');
      // Average across the field so an individual raindrop cannot fail the check.
      strip.clearRect(0,0,fieldWidth(),240);
      drawEnvironment(strip);
      const data=strip.getImageData(0,84,fieldWidth(),2).data;
      let jump=0;
      for(let i=3;i<data.length/2;i+=4) jump+=data[i+data.length/2]-data[i];
      expect(Math.abs(jump)/fieldWidth()<5,'visible storm boundary');

      // A transparent sky exposes gaps in a post. The bright ridge must
      // also remain visible when a bank rises through a bumper cap.
      for(const mapSize of Object.keys(mapSizes)) {
        resetGame(40,undefined,'',{world:'pinball',mapSize,relief:150});
        render();
        const width=fieldWidth(), sky=new OffscreenCanvas(width,H).getContext('2d');
        const g=new OffscreenCanvas(width,H).getContext('2d',{willReadFrequently:true});
        const bumpers=game.hazards.feature.bumpers;
        const [center,left]=bumpers;
        function checkMounts(stage) {
          g.clearRect(0,0,width,H);
          paintWorld(g,sky,game.map,earthLayer);
          paintMaterials(g);
          drawWorldAtmosphere(g);
          for(const {x,y,rx,ry} of bumpers) {
            const span=2*rx, pixels=g.getImageData(x-rx,0,span,H).data;
            let solid=true, visible=true;
            for(let row=y+ry;row<ground(x);row++) {
              if(pixels[(row*span+rx)*4+3]<255) solid=false;
            }
            for(let col=0;col<span;col++) {
              const edge=(ground(x-rx+col)*span+col)*4;
              if(pixels[edge+1]<230 || pixels[edge+2]<230) visible=false;
            }
            expect(solid,stage+' gap under bumper '+x);
            expect(visible,stage+' obscured rail at bumper '+x);
          }
        }
        checkMounts('intact');
        explode(left.x-48,ground(left.x-48)+24,86,0);
        game.time+=10;
        game.land.fill(center.y,Math.floor((center.x-center.rx)/CELL),Math.ceil((center.x+center.rx)/CELL));
        checkMounts('crater and raised bank');
      }
      // Mark the sky with a test color. Every setup crop must contain the
      // marked sky and some untouched foreground, even on a cached redraw.
      const worlds=['paper','hive','pinball'];
      for(const id of worlds) worldMaterials[id].haze=['#00ff00','#00ff00'];
      const original=game, earth=earthLayer, upper=upperWorldSky;
      newCasualSeed=()=>Array.from({length:100},(_,i)=>i+1).find(n=>casualRules(n).world==='hive');
      openSetup(()=>{},()=>{},'sandbox','worlds');
      const find=selector=>document.querySelector('#setup '+selector);
      function checkPreview(selector,name) {
        const c=find(selector), {width,height}=c;
        const data=c.getContext('2d').getImageData(0,0,width,height).data;
        let sky=0;
        for(let i=0;i<data.length;i+=4) if(data[i]<10 && data[i+1]>245 && data[i+2]<10) sky++;
        expect(sky>width*height*.05 && sky<width*height*.95,'sky or foreground missing in '+name);
      }
      for(const id of worlds) {
        const button='[data-world='+id+']';
        if(!find(button)) find('[data-page=worlds]').click();
        checkPreview(button+' canvas',id+' thumbnail');
        find(button).focus();
        checkPreview('aside canvas',id+' hover');
        find(button).click();
        find('[data-page=land]').click();
        checkPreview('aside canvas',id+' sidebar');
        const terrain=find('[data-group=terrain]');
        if(terrain.getAttribute('aria-expanded')==='false') terrain.click();
        find('[name=worldEffects]').focus();
        checkPreview('.s-hint canvas',id+' hint');
      }
      find('[data-mode=casual]').click();
      checkPreview('aside canvas','Casual');
      find('[data-back]').click();
      expect(game===original && earthLayer===earth && upperWorldSky===upper,'preview replaced live layers');
      return problems;
    });
    assert.deepEqual(errors,[]);
    assert.deepEqual(failures,[]);
    console.log('Offline skies and textures, wind cues, landmark states and render isolation passed.');
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
