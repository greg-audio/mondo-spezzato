module.exports = {
  evaluate: async ({ sb, wid, entities, prayers, balance }) => {
    const rawAvatars = await sb(`avatars?world_id=eq.${wid}&select=user_id&limit=50`);
    const activeAvatars = Array.isArray(rawAvatars) ? rawAvatars : [];
    const recentUsers = activeAvatars.length;
    const safePrayers = Array.isArray(prayers) ? prayers : [];
    const negWords = /(noia|vuoto|caro|ingiusto|rotto|brutto|troppo forte|impossibile)/i;
    const negPrayers = safePrayers.filter(p => negWords.test(p.prayer_text || '')).length;
    const satisfaction = Math.max(15, Math.min(100, 72 + recentUsers * 4 + safePrayers.length * 3 - negPrayers * 15));

    const blockedSkillsBySide = { light: [], dark: [], twilight: [] };
    if ((balance?.light || 34) > 65) blockedSkillsBySide.light.push('master_builder', 'shape_geography');
    if ((balance?.dark || 33) > 65) blockedSkillsBySide.dark.push('master_builder', 'shape_geography');
    if (satisfaction < 45) {
      blockedSkillsBySide.light.push('judgment');
      blockedSkillsBySide.dark.push('judgment');
    }
    return {
      recentUsers,
      satisfaction,
      blockedSkillsBySide,
      directive: satisfaction < 45
        ? 'ALLERTA SODDISFAZIONE GIOCATORI BASSA: Vietato punire o distruggere! Indici feste, crea quest ricche, fauna addomesticabile e interni esplorabili.'
        : `Soddisfazione giocatori ${satisfaction}% (${recentUsers} eroi registrati). Mantieni equilibrio e avventura.`
    };
  }
};
