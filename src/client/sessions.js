// The controls submit intentions. Only a local session advances the engine.
// A hosted session consumes authoritative snapshots supplied by its transport.
function createLocalSession() {
  let owner,log,elapsed,finished;
  function start(seed,rules,{players,daily='',cpu=game.cpu,retainBuilds=true}={}) {
    const previous=players?game:null;
    if(!daily && !players) {
      rules=normalizeRules(rules);
      players=profiles.roster(freshRoster(retainBuilds?game.players:[],rules),rules);
    }
    game.cpu=cpu;
    resetGame(seed,players,daily,rules);
    owner=game;
    elapsed=0;
    finished=false;
    log={version:1,seed,rules:game.rules,cpu:game.cpu,daily,players:structuredClone(game.initial),
      revision:game.revision-1,events:[],duration:0};
    profiles.bind(game,previous);
  }
  function record(seat,action) {
    if(game!==owner || finished) return;
    log.duration=elapsed+game.clock;
    log.events.push({tick:log.duration,seat,action:structuredClone(action)});
  }
  function complete() {
    if(game!==owner || finished || game.phase!=='over') return;
    finished=true;
    log.duration=elapsed+game.clock;
    if(!game.daily) profiles.record(game);
    matchReplays.save(log,game);
  }
  return {
    local:true,
    get state(){return owner;},
    get recording(){
      if(game!==owner) return null;
      log.duration=elapsed+game.clock;
      return log;
    },
    start,
    controls(seat){return seat===game.active && !auto();},
    input(action,seat=game.active) {
      if(!applyInput(seat,action)) return false;
      record(seat,action);
      return true;
    },
    step() {
      tick();
      if(game.phase==='over') complete();
    },
    complete,
    pause(value){game.paused=value;},
    setCPU(cpu) {
      record(null,{type:'opponent',cpu});
      switchOpponent(cpu);
    },
    next(players) {
      if(game.phase!=='round') return;
      // The local garage can change chassis as well as purchase ammo.
      // Capture the committed roster before CPU shopping runs.
      record(null,{type:'round',players});
      elapsed+=game.clock;
      nextRound(players);
    }
  };
}

function switchOpponent(cpu) {
  game.cpu=cpu;
  if(auto() && game.phase==='aim') prepareCPU();
}

// send(packet) is provided by the caller. The host binds the seat outside
// the packet. Even a quick press/release pair can precede the first reply.
function createRoomSession(seat,send) {
  let latest,sequence=0,driveSeq=0;
  function controls(i) {
    return !!latest && seat===i && !(latest.state.rules.bots & (1<<seat));
  }
  return {
    local:false,
    get state(){return latest?.state;},
    get tick(){return latest?.tick;},
    get drivePending(){return driveSeq>latest.seq[seat];},
    controls,
    step(){}, // A background tab, pause or slow frame cannot change host time.
    pause(){},
    input(action,i=seat) {
      if(!controls(i)) return false;
      const {round,turn,active,phase}=latest.state;
      if(action.type==='ready' ? phase!=='round'||latest.ready[seat] : active!==seat||phase!=='aim') return false;
      const seq=++sequence;
      if(action.type==='drive') driveSeq=action.dir?seq:0;
      return send({round,turn,seq,action:structuredClone(action)})!==false;
    },
    receive(snapshot) {
      if(!snapshot) return false;
      const {tick,seq,state,ready}=snapshot;
      if(!Number.isSafeInteger(tick) || tick<0 || !Number.isInteger(seat) ||
        !state?.tanks?.[seat] || !Array.isArray(seq) || !Array.isArray(ready) ||
        seq.length!==state.tanks.length || ready.length!==seq.length ||
        seq.some(n=>!Number.isSafeInteger(n) || n<0)) return false;
      // Several accepted actions can share a host tick. Never rewind an
      // acknowledgement or replace newer state with a delayed packet.
      if(latest && (tick<latest.tick || latest.seq.some((n,i)=>n>seq[i]) ||
         (tick===latest.tick && latest.seq.every((n,i)=>n===seq[i])))) return false;
      if(latest && (state.round!==latest.state.round || state.turn!==latest.state.turn)) driveSeq=0;
      latest=structuredClone(snapshot);
      sequence=Math.max(sequence,seq[seat]);
      const copy=latest.state;
      // JSON loses identity. Players and tanks share a single magazine.
      for(const tank of copy.tanks) tank.ammo=copy.players[tank.seat].ammo;
      // Sparse array holes become null in JSON. A zero is a genuine
      // crater at time zero, while a hole means the column is untouched.
      for(let i=0;i<copy.scars.length;i++) if(copy.scars[i]===null) delete copy.scars[i];
      Object.freeze(copy.rules);
      return true;
    }
  };
}

const localSession=createLocalSession();
let session=localSession;
const canControl=()=>!matchReplays.active && session.controls(game.active) && canAim();

// Bind a trusted room feed to the existing browser UI. This deliberately
// takes callbacks, not a URL: matchmaking and sockets belong to a transport.
function attachRoom(seat,send,initial) {
  if(!session.local || !titleOpen || document.querySelector('dialog[open]')) throw Error('Return to the title first');
  const remote=createRoomSession(seat,send);
  if(!remote.receive(initial)) throw Error('Invalid initial room snapshot');
  const saved={game,lastShot,liveMatch};
  session=remote;
  game=remote.state;
  lastShot=liveMatch=null;
  emit('clear');
  resume();

  return {
    receive(snapshot) {
      if(session!==remote || !remote.receive(snapshot)) return false;
      const next=remote.state;
      const changed=next.round!==game.round || next.turn!==game.turn;
      if(changed) {
        closeTools();
        holdSource=null;
      }
      if(next.round===game.round) {
        // The map's starting ridge is immutable within a round. Keep its
        // identity for the camera and rendering caches. Live land is separate.
        next.map=game.map;
      } else emit('clear');
      game=next;
      lastTurn=game.turn;
      lastPhase=game.phase;
      refresh();
      return true;
    },
    ready(buy=[]) {
      return session===remote && remote.input({type:'ready',buy});
    },
    leave() {
      if(session!==remote) return;
      stopControls();
      $('preferences').close();
      session=localSession;
      ({game,lastShot,liveMatch}=saved);
      emit('clear');
      titleMenu(titleCanResume);
    }
  };
}
