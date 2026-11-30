import { theme } from '../carnival';

const { colors } = theme;

/**
 * The midway map's palette: a winter festival at dawn. Tent reds, creams and
 * golds come from the carnival theme; the sky, snow, lanterns and other
 * scenery shades only the map uses live here.
 */
export const palette = {
  skyHigh: '#34407a',
  skyMid: '#8f86c0',
  sky: '#f2a9b8',
  horizonGlow: '#ffd2a0',
  sun: 'rgba(255, 226, 170, 0.55)',
  sunHalo: 'rgba(255, 200, 160, 0)',
  cloud: '#f8d6df',
  cloudShade: '#d7a7c2',
  haze: '#f2e2ec',
  mist: 'rgba(244, 232, 242, 0.75)',
  mistClear: 'rgba(244, 232, 242, 0)',
  dawnTop: 'rgba(255, 170, 190, 0.08)',
  dawnBottom: 'rgba(90, 120, 200, 0.1)',

  grass: '#8da78a',
  grassDark: '#738f74',
  grassEdge: '#647f68',
  grassLight: '#9db79a',
  path: '#d8cdb8',
  pathShade: '#c3b69c',
  hedge: '#3f6b55',
  hedgeDark: '#2f5444',
  hedgeLight: '#558269',
  shadow: 'rgba(50, 60, 120, 0.25)',

  snow: '#f6f8ff',
  snowShade: '#d3ddf0',
  snowFlake: 'rgba(255, 255, 255, 0.85)',
  steam: 'rgba(255, 255, 255, 0.7)',

  fire: '#ff8a2a',
  fireCore: '#ffe08a',
  ember: '#ff5a2a',
  iron: '#3a3340',
  ironLight: '#5c5366',
  warmth: 'rgba(255, 150, 60, 0.18)',
  warmthCore: 'rgba(255, 190, 100, 0.3)',

  lantern: '#e2412f',
  lanternLit: '#ff9a5c',
  lanternCap: '#2a1f22',
  lanternGlow: 'rgba(255, 170, 90, 0.22)',

  red: colors.stripeA,
  redShade: '#b8283a',
  cream: colors.stripeB,
  creamShade: '#e3d9c2',
  gold: colors.accent,
  goldShade: '#e0a91c',
  blue: '#2b8ccc',
  blueShade: '#1f6aa0',
  sky2: colors.water,
  pink: '#f59ac0',
  pinkShade: '#e076a4',
  purple: '#c084fc',
  wood: colors.wood,
  woodDark: '#6b4429',
  woodLight: '#b7834f',
  board: '#c8955b',
  metal: '#e9e4f2',
  metalShade: '#b9b0cc',
  ink: colors.background,
  opening: '#4a2a28',
  closed: '#a99cc4',
  closedShade: '#8a7daa',
  white: '#ffffff',

  skins: ['#f1c27d', '#c68642', '#8d5524', '#e0ac69', '#ffdbac'],
  hairs: ['#3b2219', '#1b1035', '#a55728', '#e6c35c', '#6b4429'],
  kimonos: ['#34407a', '#8e4a7a', colors.stripeA, '#2f7d78', '#c9932b', '#3f6b55'],
  obis: [colors.accent, colors.stripeB, '#d65d7a', '#2a2f55'],
  haoris: ['#2a2f55', '#5a3a2e', '#6b5a8e', '#7a2e36'],
  scarves: [colors.stripeA, colors.stripeB, '#f2a7b8', '#9ecbe8', colors.accent],
  tabi: '#f4f1ea',
  bunting: [colors.stripeA, colors.accent, '#2b8ccc', colors.stripeB],
  balloons: [colors.stripeA, colors.accent, '#2b8ccc', colors.water, '#f59ac0'],
  fireworks: {
    festival: [colors.stripeA, colors.accent, '#4cd67a', '#f59ac0', colors.water, '#ff5a8a'],
    willow: '#ffc85a',
    tree: '#3fcf6a',
    star: colors.accent,
    crackle: '#ffffff',
  },
} as const;
