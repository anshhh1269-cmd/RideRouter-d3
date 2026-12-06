const fs = require('fs');
const html = fs.readFileSync('/home/project/public/riderouter_v11.html', 'utf8');
const blocks = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).filter(s => s.trim());
let ok = 0;
for (let i = 0; i < blocks.length; i++) {
  try { new Function(blocks[i]); ok++; }
  catch (e) { console.error('Script block ' + (i + 1) + ' FAILED: ' + e.message); process.exit(1); }
}
console.log('Parsed ' + ok + ' script blocks successfully');
