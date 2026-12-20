// Transport-independent host. A trusted scheduler calls advance() at 120 Hz.
// Authenticate the seat outside the room; never derive it from a message.
import { Script } from 'node:vm';
import source from '../simulation/source.cjs';

// Compile only checked-in game code. Each room has its own globals, random
// streams and replay state. Input messages are always data, never source.
const engine = new Script(source + `
  ;({
    tickRate:TICK_RATE,
    choices:{chassis:chassis.length, gear:gear.length, ability:abilities.length, paint:paints.length},
    rules: normalizeRules,
    isBot,
    start(seed, settings, builds) {
      game.cpu = false;
      resetGame(seed, freshRoster(builds,settings), '', settings);
    },
    get state() { return game; },
    step: tick,
    input: applyInput,
    buy: changeStock,
    next: nextRound
  })
`, {filename: 'scorched-land-engine.js'});

export const TICK_RATE = engine.runInNewContext({ structuredClone }).tickRate;
const fields = {drive:'dir', face:'dir', aim:'angle', weapon:'index', ready:'buy',
  ability:null, press:null, release:null, cancel:null};

export function createRoom(seed, rules = {}, builds) {
  const sim = engine.runInNewContext({ structuredClone });
  const settings = sim.rules(structuredClone(rules));
  const seats = settings.seats;
  if (builds === undefined) builds = Array.from({length:seats},()=>({}));
  // Only garage choices come from players. The simulation derives health,
  // fuel, starting inventory and credits from the approved match settings.
  if (!Array.isArray(builds) || builds.length !== seats) throw new RangeError('Expected one build per seat');
  for (const build of builds) {
    if (!build || typeof build !== 'object' || Array.isArray(build)) throw new TypeError('Invalid build');
    for (const [key,index] of Object.entries(build)) {
      if (!Object.hasOwn(sim.choices,key) || !Number.isInteger(index) || index < 0 || index >= sim.choices[key])
        throw new RangeError('Invalid build choice for '+key);
    }
  }
  sim.start(seed, settings, structuredClone(builds));
  let tick = 0;
  const seq = Array(seats).fill(0), pending = Array(seats).fill(null);
  const bots = builds.map((_,i)=>sim.isBot(i));

  // Seats lock purchases independently. An invalid cart never partially
  // spends credits. Bots buy automatically once all human seats are ready.
  function ready(seat, buy) {
    const maxCart = 9*(sim.state.players[seat].ammo.length-1);
    if (sim.state.phase !== 'round' || pending[seat] || !Array.isArray(buy) || buy.length > maxCart) return false;
    const player = structuredClone(sim.state.players[seat]);
    for (const index of buy) {
      if (!Number.isInteger(index) || index < 1 || index >= player.ammo.length ||
          !sim.buy(player,index,1,0)) return false;
    }
    pending[seat] = player;
    if (pending.every((cart,i)=>cart || bots[i])) {
      sim.next(pending.map((cart,i)=>cart || sim.state.players[i]));
      pending.fill(null);
    }
    return true;
  }

  return {
    advance(steps = 1) {
      if (!Number.isSafeInteger(steps) || steps < 0) throw new RangeError('Invalid step count');
      for (let i=0; i<steps; i++) {
        sim.step();
        tick++;
      }
      return tick;
    },
    input(seat, packet) {
      if (!Number.isInteger(seat) || seat<0 || seat>=seats || bots[seat] || !packet || typeof packet !== 'object' ||
          Object.keys(packet).some(k => !['round','turn','seq','action'].includes(k))) return false;
      const { round, turn, seq: id, action } = packet;
      if (!Number.isSafeInteger(id) || id <= seq[seat] ||
          round !== sim.state.round || turn !== sim.state.turn ||
          !action || typeof action !== 'object' || Array.isArray(action)) return false;
      // The server timestamps receipt. Clients submit press/release edges,
      // never power, duration, coordinates, a rule change or a target tick.
      if (typeof action.type !== 'string' || !Object.hasOwn(fields,action.type) ||
          Object.keys(action).some(k => k !== 'type' && k !== fields[action.type])) return false;
      const ok = action.type === 'ready'
        ? ready(seat, action.buy === undefined ? [] : action.buy)
        : sim.state.active === seat && sim.state.phase === 'aim' && sim.input(seat, action);
      if (!ok) return false;
      seq[seat] = id;
      return { seat, round, turn, seq:id, tick, action:structuredClone(action) };
    },
    snapshot() {
      const ready=pending.map((cart,i)=>!!cart || (sim.state.phase==='round' && bots[i]));
      return structuredClone({tick, seq, ready, state:sim.state});
    }
  };
}
