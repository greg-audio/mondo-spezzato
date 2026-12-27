const fs = require('fs');
const path = require('path');
module.exports = {
  desc: 'read_world_code: {target:"bible|skills|world|index"} — legge la Bibbia scritta o i file del mondo',
  run: async (ctx, p) => {
    const map = { bible: 'skills/BIBLE_SUMMARY.md', skills: 'skills/index.js', world: 'world.js', index: 'index.html' };
    const file = map[p.target] || 'skills/BIBLE_SUMMARY.md';
    const content = fs.readFileSync(path.join(process.cwd(), file), 'utf8').slice(0, 1500);
    return ctx.sb('divine_logs', 'POST', { world_id: ctx.wid, turn_number: ctx.turn, speaker: ctx.side, message: `[LETTURA ${file}]: Memoria consultata (${content.length} caratteri).` });
  }
};
