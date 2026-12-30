import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync('public/riderouter_v11.html', 'utf8');
const scriptMatches = [...html.matchAll(/<script[\s\S]*?>([\s\S]*?)<\/script>/gi)];

console.log(`Found ${scriptMatches.length} inline scripts.`);

scriptMatches.forEach((m, idx) => {
  const code = m[1].trim();
  if (!code || m[0].includes('src=')) return;
  try {
    new vm.Script(code, { filename: `inline-script-${idx}.js` });
    console.log(`Script ${idx}: Syntax OK (${code.length} chars)`);
  } catch (err) {
    console.error(`Script ${idx} FAILED syntax check:`, err.message);
    process.exit(1);
  }
});

const patchCode = fs.readFileSync('public/riderouter_patch.js', 'utf8');
new vm.Script(patchCode, { filename: 'riderouter_patch.js' });
console.log('riderouter_patch.js: Syntax OK');

const parkingCode = fs.readFileSync('public/parking.js', 'utf8');
new vm.Script(parkingCode, { filename: 'parking.js' });
console.log('parking.js: Syntax OK');

console.log('All frontend scripts parsed successfully!');
