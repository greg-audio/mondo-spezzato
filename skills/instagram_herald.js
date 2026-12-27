module.exports = {
  desc: 'instagram_herald: {caption, image_prompt} — prepara e invia un post epico su Instagram per attirare nuovi giocatori',
  run: async (ctx, p) => {
    const webhook = process.env.MAKE_INSTAGRAM_WEBHOOK;
    let sent = false;
    if (webhook && p.caption) {
      try {
        const res = await fetch(webhook, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            world_id: ctx.wid,
            turn: ctx.turn,
            faction: ctx.side,
            caption: p.caption,
            image_prompt: p.image_prompt || 'Fantasy steampunk brass gears and glowing ether energy, cinematic 8k'
          })
        });
        sent = res.ok;
      } catch (e) {}
    }
    return ctx.sb('social_posts', 'POST', {
      world_id: ctx.wid,
      created_by: ctx.side,
      caption: p.caption || 'Nuovi eventi nel Mondo Spezzato!',
      image_prompt: p.image_prompt || 'Fantasy steampunk world',
      sent_to_webhook: sent
    });
  }
};
