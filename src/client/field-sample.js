// The sidebar shows the first round of the draft, including the real spawn
// pads, weather forecast and stamped hazards. Reuse its layers while editing.
function createFieldSample(canvas) {
  const g=canvas.getContext('2d');
  const visual=['mode','world','mapSize','terrain','relief','battlefield','objective','seats','teams',
    'starter','deployment','weather','forecastInterval','reactions','worldEffects','plumes','resonance',
    'water','lava','gas','materials','wind','steadyWind','windLimit','walls','ceiling'];
  let picture,previous,frame;
  function paint(seed,rules) {
    frame=null;
    const live=game;
    try {
      game=previewScene(seed,rules);
      const {width}=game.map;
      if(picture?.canvas.width!==width) picture=fieldPreview(width);
      picture.paint();
      const layer=picture.canvas.getContext('2d');
      if(game.objective.kind==='hill') drawObjective(layer);
      drawTactics(layer);

      // Fit both banks above the caption. Keep the distant sky in view on
      // long maps and leave headroom for the highest turret on short ones.
      const visible=Math.round(canvas.height*.79);
      const bottom=831; // The earth fades to solid here, just above the HUD.
      const span=visible*width/canvas.width;
      const top=Math.max(0,Math.min(bottom-span,...game.tanks.map(t=>t.y-160)));
      g.fillStyle='#241b29';
      g.fillRect(0,0,canvas.width,canvas.height);
      g.imageSmoothingEnabled=true;
      g.imageSmoothingQuality='high';
      g.drawImage(picture.canvas,0,top,width,bottom-top,0,0,canvas.width,visible);
    } finally {game=live;}
  }
  function cancel() {
    if(frame!=null) cancelAnimationFrame(frame);
    frame=previous=null;
  }
  function update(seed,rules) {
    const key=JSON.stringify([seed,...visual.map(k=>rules[k])]);
    if(previous?.key===key) return;
    const immediate=!previous || previous.world!==rules.world || previous.size!==rules.mapSize;
    cancel();
    previous={key,world:rules.world,size:rules.mapSize};
    if(immediate) paint(seed,rules);
    else {
      // A dragged slider can produce many draft revisions per frame.
      const snapshot={...rules};
      frame=requestAnimationFrame(()=>paint(seed,snapshot));
    }
  }
  return {update,cancel};
}
