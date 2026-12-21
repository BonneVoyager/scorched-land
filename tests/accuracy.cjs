const assert=require('node:assert/strict');
const measure=require('../tools/accuracy.cjs');

// Count direct shell contacts, not splash, shield loss or unrelated falls.
// One scripted player input on 100 fields, up to six replies per field.
const results=measure(100,1);
for(const [level,min,max] of [
  ['rookie',20,35],['standard',40,55],['veteran',60,75],['nightmare',80,95]
]) {
  const {worlds,openers,hitPct}=results[level];
  assert.equal(worlds,10);
  assert.equal(openers,100);
  assert(hitPct>=min && hitPct<=max,level+' direct hit rate '+hitPct+'% outside '+min+'–'+max+'%');
}
assert(results.rookie.firstHitPct<35);
assert(results.rookie.firstLossPct<60);
console.log('Casual openers and shot accuracy passed across ten worlds and four skills.');
