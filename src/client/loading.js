// Count completed artwork, the font and the deferred game scripts. Cached
// and embedded images may already be ready when this script runs.
(()=>{
  const screen=document.getElementById('loading');
  const bar=screen.querySelector('[role=progressbar]');
  const caption=screen.querySelector('[role=status]');
  const retry=screen.querySelector('button');
  // A <picture> still counts as a single download. The browser selects
  // compressed scenery or the original PNG before the img fires "load".
  const artSelector='#art img';
  // Deferred on the web. In the portable file this script runs before
  // the embedded images are parsed, so the build supplies their count.
  const count=Number(document.currentScript.dataset.images) || document.querySelectorAll(artSelector).length;
  const total=count+2, finished=new WeakSet();
  let loaded=0;
  bar.style.setProperty('--step',100/total+'%');
  retry.onclick=()=>location.reload();

  function fail() {
    screen.dataset.error='';
    caption.textContent='Couldn’t load the game.';
    retry.hidden=false;
  }
  function onError(event) {
    if(event.target instanceof HTMLScriptElement || event.target===window || event.target.matches?.(artSelector)) fail();
  }
  function checkImage(image) {
    if(!image.complete || finished.has(image)) return;
    if(!image.naturalWidth) return fail();
    finished.add(image);
    // Warm up the sprite atlas while the remaining scenery streams in.
    // A failed decode hint leaves the normal drawImage path available.
    if(image.id==='atlas') image.decode?.().catch(()=>{});
    advance();
  }
  function onLoad(event) {
    if(event.target.matches?.(artSelector)) checkImage(event.target);
  }
  function advance() {
    if(!retry.hidden) return;
    const progress=100*++loaded/total;
    bar.style.setProperty('--progress',progress+'%');
    bar.setAttribute('aria-valuenow',Math.round(progress));
    caption.nextElementSibling.textContent=Math.round(progress)+'%';
    if(loaded!==total) return;
    start();
    document.querySelector('main').inert=false;
    window.removeEventListener('resize',paint);
    window.removeEventListener('error',onError,true);
    document.removeEventListener('load',onLoad,true);
    masthead.remove();
    screen.remove();
  }

  // A low-resolution sunset uses no network resources or match randomness.
  function paint() {
    const field=screen.querySelector('canvas'), g=field.getContext('2d');
    const w=field.width=Math.min(1920,Math.round(240*innerWidth/Math.max(1,innerHeight)));
    field.height=240;
    const noise=i=>Math.abs(Math.sin(i*37.37)*227.3)%1;
    const sky=g.createLinearGradient(0,0,0,220);
    sky.addColorStop(0,'#100e24');
    sky.addColorStop(.52,'#2d1d46');
    sky.addColorStop(.78,'#673359');
    sky.addColorStop(.92,'#c45b64');
    sky.addColorStop(1,'#ffb55e');
    g.fillStyle=sky;g.fillRect(0,0,w,240);
    for(let i=1;i<w*.42;i++) {
      const x=Math.floor(noise(i)*w),y=Math.floor(noise(i+430)*174);
      g.fillStyle=['#a26a94','#654376','#ffe5a7','#865c87'][i%4];
      g.fillRect(x,y,1,1);
      if(i%34===0) {
        g.fillRect(x-1,y,3,1);g.fillRect(x,y-1,1,3);
      }
    }
    const sun=Math.round(w*.77);
    for(let y=-19;y<15;y++) {
      if(y===4 || y===10 || y===11) continue;
      const r=Math.round(Math.sqrt(380-y*y));
      g.fillStyle=y<-6?'#ffe895':y<2?'#ffbf63':'#ff964e';
      g.fillRect(sun-r,202+y,2*r,1);
    }
    for(let i=1;i<w/9;i++) {
      const x=Math.round(noise(i)*w),y=178+Math.round(noise(i+70)*31);
      g.fillStyle=i%2?'#ffaf773d':'#65285347';
      g.fillRect(x,y,5+Math.round(noise(i+90)*30),1);
      g.fillRect(x+4,y-1,4+i%9,1);
    }
    for(const [layer,color] of ['#8c405c','#58294f','#321d40','#180f29'].entries()) {
      g.fillStyle=color;
      for(let x=0;x<w;x++) {
        const f=x+layer*73;
        const mesa=Math.max(0,Math.min(14,(Math.sin(f*.042)-.72)*85));
        const y=209+layer*9+5*Math.sin(f*.076)+3*Math.sin(f*.18)+noise(f)*2;
        g.fillRect(x,Math.floor(y-mesa),1,60);
      }
    }
  }
  paint();
  window.addEventListener('resize',paint);
  window.addEventListener('error',onError,true);
  if(typeof masthead==='undefined') return fail();
  screen.querySelector('.load-logo').replaceChildren(masthead);
  document.addEventListener('load',onLoad,true);
  document.addEventListener('DOMContentLoaded',()=>{
    const art=document.querySelectorAll(artSelector);
    if(art.length!==count) return fail();
    for(const image of art) checkImage(image);
    advance();
  },{once:true});
  // Request the two supplemental faces as well. If a font is unavailable,
  // the existing monospace fallback still lets the player enter the game.
  document.fonts.load('700 16px Pixelify','AC235').then(advance,advance);
  for(const image of document.querySelectorAll(artSelector)) checkImage(image);
})();
