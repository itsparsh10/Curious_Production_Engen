// Writes studio/palettes.json from engine2/web/sets_v15.js (the JS file is the source of truth; the Python checks read the JSON).
const fs = require('fs'), path = require('path');
global.window = {}; global.U = 1; global.SETKIT = {};
eval(fs.readFileSync(path.join(__dirname, '..', '..', 'engine2', 'web', 'sets_v15.js'), 'utf8'));
fs.writeFileSync(path.join(__dirname, '..', 'palettes.json'), JSON.stringify(window.V15.PALETTES, null, 1));
// V16 plans are painted with the V17 palettes (same names and roles)
global.SETS = { backdrop() { } }; global.SCENEKIT = { register() { } };
eval('var V15 = window.V15, SETS = global.SETS, SCENEKIT = global.SCENEKIT;\n' + fs.readFileSync(path.join(__dirname, '..', '..', 'engine2', 'web', 'sets_v17.js'), 'utf8'));
fs.writeFileSync(path.join(__dirname, '..', 'palettes_v17.json'), JSON.stringify(window.V17.PALETTES, null, 1));
console.log(Object.keys(window.V15.PALETTES).length + ' palettes -> studio/palettes.json, palettes_v17.json');
