// Canonical, JSON-safe match rules. The same schema is used by the setup
// dialog and headless rooms. Only flat primitives cross the match boundary.
const RULE_VERSION=1;
const ALL_WEAPONS=(1<<18)-1;
// New games use mirrored banks. Omitted settings on existing Sandbox
// presets and room configurations must retain their original pads.
const DEFAULT_DEPLOYMENT='balanced';
// Widths are whole terrain cells. These keys travel with presets and rooms.
const mapSizes=Object.freeze({compact:1256,standard:1672,wide:2092,massive:3344});
const featureWorlds=Object.freeze({
  paper:'Folded Sky',hive:'Amber Vault',forge:'Hammerfall',pinball:'Tilt City',glacier:'Deep Freeze'
});
const WORLD_NAMES=Object.freeze({
  desert:'Sunset Duel',jungle:'Monsoon Steps',moon:'Earthrise Array',ocean:'Whalefall',bell:'The Last Bell',
  ...featureWorlds
});
// Only supply missing settings. Explicit lobby rules and saved presets win.
const WORLD_DEFAULTS=Object.freeze({
  desert:{wind:'pair',gravity:100,gas:true,water:true,lava:true,slides:true},
  jungle:{wind:'pair',gravity:100,gas:false,water:true,lava:false,slides:true},
  moon:{wind:'off',gravity:60,gas:false,water:false,lava:false,slides:true},
  ocean:{wind:'pair',gravity:100,gas:false,water:false,lava:false,slides:true},
  bell:{wind:'pair',gravity:100,gas:false,water:false,lava:false,slides:false},
  paper:{wind:'shot',gravity:100,gas:false,water:false,lava:false,slides:false},
  hive:{wind:'pair',gravity:100,gas:false,water:false,lava:false,slides:false},
  forge:{wind:'pair',gravity:100,gas:false,water:false,lava:true,slides:false},
  pinball:{wind:'pair',gravity:100,gas:false,water:false,lava:false,slides:false},
  glacier:{wind:'pair',gravity:100,gas:false,water:false,lava:false,slides:false}
});
const ruleFields=Object.freeze({
  objective:  {value:'classic',choices:['classic','hill','survival','volley','boss']},
  holdTurns:  {value:2,min:1,max:6},
  waves:      {value:3,min:2,max:6},
  weather:    {value:'off',choices:['off','dynamic','storm','current','eruption']},
  forecastInterval:{value:3,min:1,max:6},
  reactions:  {value:false},
  classPowers:{value:true},
  wrecks:     {value:true},
  supplies:   {value:'standard',choices:['off','standard','frequent']},
  mapSize:    {value:'standard',choices:Object.keys(mapSizes)},
  battlefield:{value:''},
  seats:      {value:2,min:2,max:8},
  teams:      {value:'ffa',choices:['ffa','sides']},
  friendlyFire:{value:true},
  bots:       {value:0,min:0,max:254,step:2},
  personality:{value:'mixed',choices:['mixed','sniper','engineer','hunter','gambler','survivor','rookie']},
  difficulty: {value:'standard',choices:['rookie','standard','veteran','nightmare']},
  wins:       {value:3,min:1,max:5},
  starter:    {value:'alternate',choices:['alternate','first','second']},
  deployment: {value:'fixed',choices:['fixed','balanced','random']},
  turnSeconds:{value:0,min:0,max:300}, // Zero disables the turn timer.
  wind:       {value:'pair',choices:['off','steady','round','pair','shot']},
  steadyWind: {value:8,min:-24,max:24},
  windLimit:  {value:18,min:1,max:24},
  gravity:    {value:100,min:60,max:140,step:5},
  walls:      {value:'open',choices:['open','solid','bounce','wrap']},
  ceiling:    {value:'open',choices:['open','solid','bounce']},
  drag:       {value:0,min:0,max:100,step:5},
  knockback:  {value:0,min:0,max:200,step:5},
  materials:  {value:true},
  chargeMs:   {value:2000,min:750,max:4000,step:250},
  fuel:       {value:100,min:0,max:200,step:10},
  hull:       {value:100,min:50,max:200,step:10},
  gear:       {value:true},
  abilities:  {value:true},
  fallDamage: {value:true},
  ammunition: {value:'limited',choices:['limited','unlimited']},
  weapons:    {value:ALL_WEAPONS,min:1,max:ALL_WEAPONS,step:2},
  stock:      {value:1,min:0,max:9},
  shop:       {value:true},
  credits:    {value:100,min:0,max:500,step:10},
  income:     {value:90,min:0,max:300,step:10},
  world:      {value:'desert',choices:Object.keys(WORLD_NAMES)},
  plumes:     {value:true},
  resonance:  {value:true},
  worldEffects:{value:true},
  terrain:    {value:'random',choices:['random','classic','canyon','mesa','peaks','dunes']},
  relief:     {value:100,min:50,max:150,step:5},
  gas:        {value:true},
  slides:     {value:true},
  water:      {value:true},
  lava:       {value:true}
});
const sandboxDefaults=Object.freeze({version:RULE_VERSION,mode:'sandbox',
  ...Object.fromEntries(Object.entries(ruleFields).map(([k,s])=>[k,s.value]))});
const CASUAL=Object.freeze({...sandboxDefaults,mode:'casual',difficulty:'rookie',deployment:DEFAULT_DEPLOYMENT});
const casualWorlds=Object.fromEntries(Object.entries(WORLD_DEFAULTS).map(([world,defaults])=>
  [world,Object.freeze({...CASUAL,...defaults,world})]));

// Use a dedicated stream so shooting, shopping and weather never affect the
// rotation. Each world occurs once per shuffle, even in matches with draws.
function casualRules(seed,round=1,difficulty=CASUAL.difficulty,deployment=CASUAL.deployment) {
  const worlds=Object.keys(casualWorlds);
  const random=randomStream(Math.imul(seed+1,0x9e3779b1));
  const first=seed===0?1:0; // Seed zero always opens on the illustrated desert.
  for(let i=worlds.length-1;i>first;i--) {
    const j=first+Math.floor(random()*(i+1-first));
    [worlds[i],worlds[j]]=[worlds[j],worlds[i]];
  }
  const rules=casualWorlds[worlds[(round-1)%worlds.length]];
  if(seed===0) deployment='fixed';
  return difficulty===rules.difficulty && deployment===rules.deployment?rules:
    Object.freeze({...rules,difficulty,deployment});
}

function normalizeRules(input={}) {
  if(!input || typeof input!=='object' || Array.isArray(input)) throw new TypeError('Expected match settings');
  for(const key of Object.keys(input)) if(!Object.hasOwn(CASUAL,key)) throw new Error('Unknown rule '+key);
  if(Object.hasOwn(input,'world') && !ruleFields.world.choices.includes(input.world))
    throw new RangeError('Invalid setting for world');
  // Casual snapshots carry the exact defaults of their current world. A
  // caller explicitly choosing a world or size pins it in Sandbox.
  if(input.mode===undefined && !Object.keys(input).length) return CASUAL;
  const casual=input.mode==='casual';
  const r=casual?{...CASUAL,...input}:{...sandboxDefaults,...WORLD_DEFAULTS[input.world],...input};
  // Versioned Casual recordings made before deployment used fixed pads.
  if(casual && input.version===RULE_VERSION && !Object.hasOwn(input,'deployment')) r.deployment='fixed';
  // Earlier version 1 Casual saves used all six original weapon slots.
  if(input.mode==='casual' && r.weapons===63) r.weapons=ALL_WEAPONS;
  if(r.version!==RULE_VERSION) throw new Error('Unsupported settings version');
  if(!['casual','sandbox'].includes(r.mode)) throw new Error('Unknown mode');
  for(const [key,field] of Object.entries(ruleFields)) {
    const n=r[key];
    const valid=key==='battlefield' ? typeof n==='string' && (!n || validateBattlefield(n,r.world,r.mapSize))
      : field.choices ? field.choices.includes(n)
      : typeof field.value==='boolean' ? typeof n==='boolean'
      : Number.isInteger(n) && n>=field.min && n<=field.max && (n-field.min)%(field.step||1)===0;
    if(!valid) throw new RangeError('Invalid setting for '+key);
    if(casual && key!=='difficulty' && !(key==='deployment' && n==='fixed') &&
       n!==casualWorlds[r.world][key]) throw new Error('Casual rules are fixed');
  }
  if(r.bots>=1<<r.seats) throw new RangeError('Bot assigned to a missing seat');
  if(isCoop(r)) {
    r.teams='sides';
    r.bots|=2;
  }
  return Object.freeze(r);
}

function tankStats(player,rules) {
  const spec=chassis[player.chassis];
  return {health:Math.round(spec.health*rules.hull/100),
    fuel:Math.round(spec.fuel*rules.fuel/100),speed:spec.speed};
}
function shopOpen(rules) {
  return rules.shop && rules.ammunition==='limited' && rules.weapons!==1;
}
const allowedWeapon=(rules,i)=>Number.isInteger(i) && i>=0 && i<weapons.length && !!(rules.weapons & (1<<i));
