// Master index of all 50 handcrafted levels across 6 chapters
const CHAPTER_PALETTES = {
  1: { // False Paradise
    skyTop: '#38bdf8', skyBot: '#bae6fd',
    far: '#7dd3fc', mid: '#34d399', near: '#10b981',
    tileMain: '#4d7c0f', tileTop: '#84cc16', tileDark: '#365314', tileBorder: '#1a2e05',
    accent: '#fde047', particle: '#fef08a', particleType: 'pollen'
  },
  2: { // Eerie Forest
    skyTop: '#0f172a', skyBot: '#134e4a',
    far: '#115e59', mid: '#0f766e', near: '#064e3b',
    tileMain: '#1e3a2f', tileTop: '#2dd4bf', tileDark: '#0f241d', tileBorder: '#042f2e',
    accent: '#5eead4', particle: '#a7f3d0', particleType: 'firefly'
  },
  3: { // Clockwork Castle
    skyTop: '#1c1917', skyBot: '#44403c',
    far: '#292524', mid: '#57534e', near: '#3f3f46',
    tileMain: '#52525b', tileTop: '#a1a1aa', tileDark: '#27272a', tileBorder: '#18181b',
    accent: '#f59e0b', particle: '#fbbf24', particleType: 'dust'
  },
  4: { // Frost & Flame
    skyTop: '#0c4a6e', skyBot: '#7c2d12',
    far: '#1e3a8a', mid: '#9a3412', near: '#431407',
    tileMain: '#334155', tileTop: '#7dd3fc', tileDark: '#1e293b', tileBorder: '#0f172a',
    accent: '#fb923c', particle: '#e0f2fe', particleType: 'snow_ember'
  },
  5: { // Chaos Dimension
    skyTop: '#09090b', skyBot: '#3b0764',
    far: '#581c87', mid: '#7e22ce', near: '#1e1b4b',
    tileMain: '#312e81', tileTop: '#e879f9', tileDark: '#1e1b4b', tileBorder: '#09090b',
    accent: '#22d3ee', particle: '#f0abfc', particleType: 'glitch'
  },
  6: { // Collapse of Trust
    skyTop: '#0a0a0a', skyBot: '#450a0a',
    far: '#7f1d1d', mid: '#991b1b', near: '#27272a',
    tileMain: '#27272a', tileTop: '#f43f5e', tileDark: '#18181b', tileBorder: '#09090b',
    accent: '#fbbf24', particle: '#fda4af', particleType: 'shard'
  }
};
const ALL_LEVELS = [
  ...buildChapter1(),
  ...buildChapter2(),
  ...buildChapter3(),
  ...buildChapter4(),
  ...buildChapter5(),
  ...buildChapter6()
];
