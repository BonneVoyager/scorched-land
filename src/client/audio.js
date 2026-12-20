// Short, synthesized cues. Call unlock from a key or pointer gesture.
window.sfx = (() => {
  let ctx, output, noise, muted = false, lastTick = -1;

  function unlock() {
    if (muted) return;
    try {
      if (!ctx) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        ctx = new Audio();
        output = ctx.createGain();
        output.gain.value = 0.46;
        output.connect(ctx.destination);
        noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
    } catch {
      ctx = null;
    }
  }

  function play(name, power) {
    if (muted || !ctx || ctx.state === 'closed') return;
    const now = ctx.currentTime;

    // Pitch sweeps on tones become filter sweeps on the sand and blast layers.
    function voice(type, from, to, length, volume, delay = 0) {
      const start = now + delay, end = start + length;
      const envelope = ctx.createGain();
      envelope.gain.setValueAtTime(0, start);
      envelope.gain.linearRampToValueAtTime(volume, start + 0.004);
      envelope.gain.exponentialRampToValueAtTime(0.0001, end);
      envelope.connect(output);
      let source, pitch;
      if (type === 'noise') {
        source = ctx.createBufferSource();
        source.buffer = noise;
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

    switch (name) {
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

  return {
    unlock, play,
    get muted() { return muted; },
    toggle() {
      muted = !muted;
      if (!muted) unlock();
      if (ctx) output.gain.setTargetAtTime(muted ? 0 : 0.46, ctx.currentTime, 0.006);
      return muted;
    }
  };
})();
