import catalog from './capture-categories.json' with { type: 'json' };

// Old journals and stored entries must still resolve even after their menus have been retired.
const legacy = [
  ['lio_journal', 'Jahseh · Journal', 'lio', 'TikTok 1, Instagram 1', 'Fidélisation', 'Facecam'],
  ['lio_clip', 'Jahseh · Clip sans visage', 'lio', 'TikTok 2, Instagram 2', 'Découverte', 'Texte sur B-roll'],
  ['lio_edit', 'Jahseh · Montage', 'lio', 'TikTok 3', 'Découverte', 'Montage'],
  ['lio_demo', 'Jahseh · Démo', 'lio', 'Instagram 1', 'Expertise', 'Capture écran'],
  ['chanel_journal', 'Chanel · Une heure après le travail', 'chanel', 'TikTok', 'Fidélisation', 'Journal'],
  ['chanel_pov', 'Chanel · Situation vécue', 'chanel', 'TikTok', 'Proximité', 'Facecam'],
  ['chanel_demo', 'Chanel · Tuto sans visage', 'chanel', 'Instagram', 'Expertise', 'Voix off'],
  ['chanel_offer', 'Chanel · Vente ou objection', 'chanel', 'Instagram', 'Conversion', ''],
  ['both_format', 'Les deux · Structure à adapter', 'both', '', '', ''],
  ['both_ad', 'Les deux · Offre à étudier', 'both', '', 'Conversion', ''],
  ['ad_review', 'Publicité · Offre à étudier', 'self', '', 'Conversion', ''],
  ['inbox', 'À trier', 'self', '', '', ''],
].map(([code, label, avatar, account, goal, format]) => ({
  code,
  label,
  avatar,
  account,
  goal,
  format,
  legacy: avatar !== 'self',
}));

export const categories = Object.entries(catalog.profiles).flatMap(([avatar, name]) =>
  catalog.categories
    .filter(([, , , owner]) => !owner || avatar === owner)
    .map(([slug, label, goal]) => ({
      code: avatar + '_' + slug,
      label: name + ' · ' + label,
      avatar,
      account: '',
      goal,
      format: '',
      ad: slug === 'ads',
    })),
);
export const defaults = [...categories, ...legacy];
export const techniques = catalog.techniques;
export const goals = ['', ...catalog.goals];
export const oldGoals = ['Découverte', 'Proximité', 'Preuve'];
export function categoryLabel(code) {
  return defaults.find((p) => p.code === code)?.label;
}
