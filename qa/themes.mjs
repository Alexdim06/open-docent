// The 16 lesson requests every wall check uses.
export const prompts = [
  "Plan a 45-minute lesson on water in art for 12-year-olds",
  "Plan a 30-minute lesson on animals in art for 8-year-olds",
  "Plan a 60-minute visit about portraits for adults",
  "Plan a 40-minute lesson on music in art for 15-year-olds",
  ...["light", "city", "war", "mythology", "everyday life", "landscape", "the sea", "women artists", "japan", "ancient egypt", "renaissance", "impressionism"]
    .map((t) => `Plan a 45-minute lesson on ${t} for 10-year-olds`),
];
