// Maps each museum's raw classification term to ~12 values the filters use.
const RULES = [
  ['painting', /^(painting|portrait miniature)/], ['print', /^(print|illustrated book|album|portfolio)/],
  ['drawing', /^(drawing|watercolor|architectural drawing)/], ['photograph', /^photograph/],
  ['sculpture', /^(sculpture|statuette|figurine|figure|animal (amulet|figure)|amulet|plaquette|medals)/],
  ['ceramic', /^(ceramic|vessel|pitcher|water |pilgrim vase|sugar bowl|plate|flask|terracotta)/],
  ['textile', /^(textile|costume|velvet|lace|coverings|hangings)/], ['glass', /^(glass|side-light|lamp|hanging light|vigil light)/],
  ['metalwork', /^(metal|silver|gold|jade|coin|jewelry|arms|armor|firearm|ax,|enamel|sealing|inr)/],
  ['furniture', /^(furniture|woodwork|music (stand|rack))/], ['manuscript', /^(manuscript|bound volume|book|codice)/],
];
export function normClass(raw) {
  const c = String(raw ?? '').toLowerCase().trim();
  if (!c) return 'other';
  return RULES.find(([, re]) => re.test(c))?.[0] ?? 'other';
}
