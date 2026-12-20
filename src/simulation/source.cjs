// Node loads the same classic scripts, in the same order, as index.html.
// Each room or test evaluates this source in a separate VM context.
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const scripts = ['rules','weapons','physics','terrain','hazards','battlefields','environment','duel','cpu','classes','modes','worlds',
  'statistics','supplies','wrecks'];
module.exports = scripts.map(name => readFileSync(join(__dirname, name+'.js'), 'utf8')).join('\n');
