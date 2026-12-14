import { listSources, rawBase } from './lib.js';

console.log('On userstyles.world use "Import" with these URLs and tick "mirror updates":\n');
for (const { file } of listSources()) console.log(`${rawBase()}/${file}`);
