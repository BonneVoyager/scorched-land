// A single Web Audio graph for cues, score and atmosphere. This clock only
// reads the match. Audio hardware and frame rates never drive the simulation.
window.sfx = (() => {
  const key='scorched-land.audio';
  const prefs={muted:false,music:true,ambience:true};
  try {
    const saved=JSON.parse(localStorage.getItem(key));
    for(const k in prefs) if(typeof saved?.[k]==='boolean') prefs[k]=saved[k];
  } catch {} // File URLs and private tabs can disable storage.

  let ctx, output, score, soundscape, noise, lastTick=-1;
  let paused=false, theme, beat=0, nextNote=0, nextAir=0, nextCall=0, blastUntil=0;
  const bursts=new Map();

  function mix() {
    if(!ctx) return;
    const now=ctx.currentTime;
    output.gain.setTargetAtTime(prefs.muted || document.hidden?0:.46,now,.008);
    score.gain.setTargetAtTime(!paused && prefs.music?1:0,now,.045);
    soundscape.gain.setTargetAtTime(!paused && prefs.ambience?1:0,now,.065);
  }
  function toggle(k) {
    prefs[k]=!prefs[k];
    try { localStorage.setItem(key,JSON.stringify(prefs)); } catch {}
    if(!prefs.muted) unlock();
    mix();
    return prefs[k];
  }
  document.addEventListener('visibilitychange',mix);

  function unlock() {
    if (prefs.muted) return;
    try {
      if (!ctx) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        ctx = new Audio();
        output = ctx.createGain();
        output.gain.value = 0.46;
        output.connect(ctx.destination);
        score=ctx.createGain();
        soundscape=ctx.createGain();
        score.connect(output);
        soundscape.connect(output);
        mix();
        noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
    } catch {
      ctx = null;
    }
  }

  // Pitch sweeps on tones become filter sweeps on the sand and blast layers.
  function strike(bus, start, type, from, to, length, volume, attack=.004) {
    const end = start + length;
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(volume, start + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    envelope.connect(bus);
    let source, pitch;
    if (type === 'noise') {
      source = ctx.createBufferSource();
      source.buffer = noise;
      source.loop = length>=1;
      const filter = ctx.createBiquadFilter();
      source.connect(filter).connect(envelope);
      pitch = filter.frequency;
    } else {
      source = ctx.createOscillator();
      source.type = type;
      source.connect(envelope);
      pitch = source.frequency;
    }
    pitch.setValueAtTime(from, start);
    pitch.exponentialRampToValueAtTime(to, end);
    source.start(start);
    source.stop(end);
  }

  function play(name, power) {
    if (prefs.muted || !ctx || document.hidden || ctx.state === 'closed') return;
    const now = ctx.currentTime;
    const voice=(type,from,to,length,volume,delay=0)=>
      strike(output,now+delay,type,from,to,length,volume);
    if(['impact','fire','shockwave','thunder','eruption','collapse','hammer','fracture'].includes(name)) {
      // Simultaneous salvos can otherwise stack eight phase-aligned kicks.
      if(now-bursts.get(name)<.046) return;
      bursts.set(name,now);
      blastUntil=now+.65;
    }
    switch (name) {
      case 'thunder':
        voice('noise',7800,150,.29,.49);
        voice('noise',470,90,2.1,.62,.1);
        voice('sine',85,31,1.3,.48,.12);
        voice('noise',280,80,1.48,.5,.5);
        break;
      case 'eruption':
        voice('noise',230,2100,1.2,.72);
        voice('sine',49,24,1.18,.56);
        for(let i=0;i<5;i++) voice('triangle',110+i*34,46,.41,.13,.09*i);
        break;
      case 'burn':
        voice('noise',2100,450,.7,.23);
        for(let i=0;i<4;i++) voice('noise',5100,360,.05,.14,.08*i);
        break;
      case 'collapse':
        for(const hz of [523,960,1174]) voice('triangle',hz,hz*.7,.6,.095);
        voice('noise',2700,80,.72,.44,.12);
        break;
      case 'fold': // flap, then a short, dry crease
        voice('noise',560,4200,.32,.36);
        voice('noise',5800,720,.16,.29,.17);
        voice('triangle',480,180,.1,.095,.17);
        break;
      case 'honey':
        voice('noise',1700,220,.19,.33);
        for(let i=0;i<4;i++) voice('sine',175-i*23,430-i*47,.2,.16,.05+i*.105);
        break;
      case 'hammer':
        voice('noise',5500,160,.26,.56);
        voice('sine',135,34,.52,.52);
        for(const hz of [294,742,1030]) voice('sine',hz,hz*.996,1.05,.113,.025);
        break;
      case 'bumper':
        voice('sine',190,53,.12,.27);
        voice('square',740,988,.11,.08);
        voice('triangle',1480,1480,.21,.115,.05);
        break;
      case 'fracture':
        voice('sine',480,72,.72,.23);
        voice('noise',640,98,.93,.35);
        for(const delay of [0,.063,.17,.34]) {
          voice('noise',8200,900,.095,.31,delay);
          voice('triangle',1640,190,.18,.086,delay);
        }
        break;
      case 'charge': {
        const pitch = 275 * 2 ** (power / 60);
        voice('triangle', pitch, pitch, .075, .13);
        if (power===100) voice('triangle', pitch*1.5, pitch*1.5, .2, .14, .06);
        break;
      }
      case 'aim':
        if (now - lastTick < 0.055) break;
        lastTick = now;
        voice('triangle', 790, 370, 0.043, 0.12);
        break;
      case 'select':
        voice('square', 392, 392, 0.08, 0.065);
        voice('square', 587, 587, 0.11, 0.055, 0.045);
        break;
      case 'fire':
        voice('noise', 5800, 340, 0.24, 0.55);
        voice('sine', 175, 37, 0.36, 0.72);
        voice('triangle', 760, 1450, 0.36, 0.06, 0.04);
        break;
      case 'split':
        [830, 1108, 1480].forEach((hz, i) =>
          voice('square', hz, hz / 2, 0.12, 0.05, i * 0.045));
        break;
      case 'shockwave':
        voice('sine', 195, 32, .64, .75);
        voice('noise', 115, 1450, .45, .39);
        break;
      case 'tactical':
        switch(power) {
          case 6: case 7: // Soil heave or paving stones
            voice('noise',1250,95,.56,.45);
            for(let i=0;i<3;i++) voice('triangle',139,53,.18,.27,i*.08);
            break;
          case 10: // Ice cracking outward
            [1568,1976,2349,3136].forEach((hz,i)=>voice('sine',hz,hz*.97,.31,.12,.045*i));
            break;
          case 11: case 12:
            voice('noise',power===11?620:4200,160,.8,.46);
            for(let i=0;i<5;i++) voice('sine',115+i*40,power===11?64:670,.14,.18,.057*i);
            break;
          case 13: case 14:
            voice('sawtooth',power===13?1750:850,60,.32,.12);
            voice('noise',6600,200,.25,.32);
            break;
          case 16:
            voice('noise',1850,90,.16,.34);
            voice('square',960,960,.13,.06,.12);
            break;
          case 17:
            voice('triangle',1175,196,.23,.22);
            voice('triangle',196,1175,.31,.2,.11);
            break;
        }
        break;
      case 'impact':
        voice('noise', 3600, 85, 0.8, 0.72);
        voice('sine', 105, 30, 0.69, 0.75);
        voice('noise', 850, 110, 0.72, 0.55, 0.08);
        break;
      case 'bell':
        for(const [hz,gain,duration] of [[110,.38,3],[220,.25,2.4],[267,.14,1.8],[441,.12,1.3],[598,.1,.7]]) {
          voice('sine',hz,hz*.998,duration,gain);
          voice('sine',hz*1.5,hz*1.5,duration*.8,gain*.65,.31);
        }
        break;
      case 'hit':
        voice('square', 300, 75, 0.22, 0.13);
        voice('triangle', 675, 130, 0.27, 0.14, 0.05);
        break;
      case 'turn':
        voice('triangle', 523, 523, 0.16, 0.19);
        voice('triangle', 784, 784, 0.24, 0.14, 0.09);
        break;
      case 'win':
        [392, 494, 587, 784].forEach((hz, i) => {
          voice('square', hz, hz, i === 3 ? 0.78 : 0.28, 0.085, i * 0.12);
          voice('triangle', hz / 2, hz / 2, 0.5, 0.21, i * 0.12);
        });
        break;
    }
  }

  // Eighth-note steps. Each tune specifies a tonic (MIDI), tempo, lead,
  // four chord roots and a pair of phrases in relative scale degrees.
  // Empty steps let sustained notes and the battlefield come through.
  const minor=[0,2,3,5,7,8,10], major=[0,2,4,5,7,9,11];
  const tunes={
    title: [57,94,'square',  [0,-2,-3,-1], [4,,7,8,9,,7,, 4,,2,,0,,1,]],
    desert:[55,88,'square',  [0,-2,2,-1],  [2,,4,,,7,6,, 4,,2,1,0,,,]],
    jungle:[57,106,'triangle',[0,3,-1,0], [0,2,,4,,6,,4, ,2,4,5,,7,,6]],
    moon:  [60,73,'sine',    [0,2,3,-2],  [7,,,8,4,,,2, ,,5,,4,,,]],
    ocean: [53,78,'triangle',[0,-2,-3,3], [4,,,2,0,,2,, 4,5,,7,,,9,]],
    bell:  [57,84,'sine',    [0,-3,3,-1], [7,,,4,,2,0,, ,1,2,,4,,,]],
    paper: [62,96,'sine',    [0,4,5,0],   [4,5,7,,,8,7,, 4,,2,1,,2,,,],major],
    hive:  [58,115,'triangle',[0,5,3,4],  [0,,2,4,,2,1,, 2,4,,5,4,,2,1],major],
    forge: [47,80,'square',  [0,1,0,-1],  [0,,,0,1,,,4, ,3,,1,0,,,],[0,1,3,5,7,8,10]],
    pinball:[57,132,'square',[0,3,-1,4],  [7,,4,7,9,,4,5, 6,4,,2,4,7,,8],[0,2,4,5,7,9,10]],
    glacier:[63,68,'sine',   [0,3,2,-2],  [9,,,,5,,4,, ,7,,,2,,,],[0,2,3,5,7,9,10]]
  };
  function stepMusic(game,title,at) {
    const [tonic,bpm,lead,roots,melody,scale=minor]=tunes[theme];
    const mode=game.rules.objective;
    const forecast=game.environment?.forecast;
    const tank=game.tanks[game.active];
    const urgent=!title && (tank?.health<=tank?.maxHealth*.28 ||
      (game.rules.turnSeconds>0 && remainingTicks()<=4*TICK_RATE) ||
      (forecast?.kind!=='current' && forecast?.remaining===1));
    const action=!title && (game.phase==='flight' || game.charge || at<blastUntil);
    const battle=!title && (mode==='boss' || mode==='survival');
    const step=30/(bpm+(battle?10:0)+(urgent?8:0));
    const bar=Math.floor(beat/8), slot=beat%8, chord=roots[bar%4];
    function note(voice,degree,duration,level,attack) {
      const semi=scale[(degree%7+7)%7]+12*Math.floor(degree/7);
      const hz=440*2**((tonic+semi-69)/12);
      strike(score,at,voice,hz,hz,duration*step,level,attack);
    }
    const leadNote=melody[beat%16];
    if(leadNote!==undefined && (bar%8<6 || title || urgent)) {
      const degree=chord+leadNote+(bar%8>=4?2:0);
      note(lead,degree,lead==='square'?1.65:3.3,(lead==='square' ? .035 : .105)*(action ? .46 : 1),.012);
      if(lead==='sine') note('sine',degree+7,1.65,.028);
    }
    if(slot%4===0 || (action && slot%2===0)) {
      note('triangle',chord-7+(slot===4?4:0),3.7,.125);
    }
    if(!slot) {
      note('sine',chord+2,8,.054,.14);
      note('sine',chord+4,7.5,.04,.16);
    }
    if(!slot || ((urgent || battle) && slot===4) || (action && slot===5)) {
      strike(score,at,'sine',128,44,.22,.14);
    }
    if(slot===2 || slot===6) strike(score,at,'noise',1800,390,.15,.062);
    if((action || urgent || (mode==='volley' && !title)) && slot%2) {
      strike(score,at,'noise',7200,5200,.059,.046);
      if(action) note('triangle',chord+[0,2,4,7][slot>>1],.8,.08);
    }
    if(!title && mode==='hill' && slot===7) note('sine',chord+11,1.7,.045);
    beat=(beat+1)%64;
    nextNote=at+step;
  }

  // Overlapping noise swells form the wind, rain, surf and distant furnaces.
  // Each world also has a sparse non-musical call on an independent clock.
  function atmosphere(game,world,now) {
    const weather=theme!=='title' && game.environment?.forecast?.kind;
    if(now>=nextAir) {
      const wind=theme==='title' ? 1/3 : Math.abs(game.wind || 0)/24;
      const hz={desert:780,jungle:1540,moon:184,ocean:350,bell:660,
        paper:1240,hive:530,forge:260,pinball:405,glacier:930}[world];
      const gust=weather==='current' ? .16 : .09;
      strike(soundscape,now,'noise',hz*(.6+Math.random()+wind),hz*.64,3.8,gust+wind*.07,1);
      if(weather==='storm') strike(soundscape,now,'noise',4100,2400,3.8,.085,1.2);
      if(weather==='eruption') strike(soundscape,now,'sine',55,36,3.8,.075,1);
      nextAir=now+1.35;
    }
    if(now<nextCall) return;
    const call=(i,from,to,duration,level=.046,voice='sine')=>
      strike(soundscape,now+i,voice,from,to,duration,level,Math.min(.3,duration*.3));
    switch(world) {
      case 'jungle': // paired bird calls
        call(0,1280,1930,.16,.03);
        call(.18,2050,1370,.26,.026);
        call(.91,1720,1260,.34,.018);
        break;
      case 'ocean': // whale and air escaping from a vent
        call(0,114,221,2.85,.069);
        call(1.44,235,118,2.1);
        for(let i=0;i<4;i++) call(.13*i,420+i*75,980,.1,.036);
        break;
      case 'moon': // radio beacon
        call(0,880,881,.3,.034);
        call(.39,1320,1319,.58,.019);
        break;
      case 'bell': // distant, inharmonic resonance
        for(const hz of [220,331,448]) call(0,hz,hz*.993,3.7,.029);
        break;
      case 'paper': // windsock flutter and a bamboo chime
        for(let i=0;i<5;i++) call(i*.14,2550-i*140,660,.19,.082,'noise');
        call(.51,1175,1175,1.27,.022);
        call(.79,1568,1567,1.1,.014);
        break;
      case 'hive': // a passing bee, with the wing harmonics beating against one another
        for(const hz of [238,241,476]) call(0,hz,hz*.7,1.72,.016,'triangle');
        call(1.82,180,520,.13,.034);
        break;
      case 'forge': // relief valve, chain and pulley
        call(0,3110,340,1.74,.125,'noise');
        call(.54,71,55,1.22,.065);
        for(let i=0;i<3;i++) call(.7+i*.26,606,588,.39,.025,'triangle');
        break;
      case 'pinball': // cabinet relay clicks and a coin rolling down a chute
        for(let i=0;i<4;i++) call(i*.2,2900,860,.075,.086,'noise');
        call(.9,1976,1976,.4,.018);
        call(1.09,1480,1480,.48,.022);
        break;
      case 'glacier': // a deep ice groan with a high, fading echo
        call(0,133,61,3.21,.061);
        for(let i=0;i<3;i++) call(.78+i*.49,1109,370,.96,.036/(i+1));
        break;
      default: // sand hiss and dust whistle
        call(0,880,1660,2.45,.065,'noise');
        call(.22,490,300,1.74,.021);
    }
    nextCall=now+5+Math.random()*6;
  }

  function update(game,onTitle=false) {
    if(!ctx || prefs.muted || document.hidden || ctx.state!=='running') return;
    const pause=!!game.paused && !onTitle;
    if(paused!==pause) {
      paused=pause;
      mix();
    }
    if(paused) return;
    const now=ctx.currentTime, world=onTitle?'desert':game.rules.world;
    const track=onTitle?'title':world;
    if(theme!==track) {
      theme=track;
      beat=0;
      nextNote=nextCall=nextAir=now;
    }
    // A small audio-clock lookahead covers uneven frames without ever
    // trying to play missed bars after a background tab resumes.
    if(prefs.music && nextNote<=now+.1) stepMusic(game,onTitle,Math.max(nextNote,now+.004));
    if(prefs.ambience) atmosphere(game,world,now);
  }

  return {
    unlock, play, update,
    get muted() {return prefs.muted;},
    get music() {return prefs.music;},
    get ambience() {return prefs.ambience;},
    toggle:()=>toggle('muted'),
    toggleMusic:()=>toggle('music'),
    toggleAmbience:()=>toggle('ambience')
  };
})();
