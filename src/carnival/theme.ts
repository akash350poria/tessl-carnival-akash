/**
 * The carnival's colours, fonts and sizes. Games draw with these rather than
 * their own values, so every booth on the midway looks like it belongs.
 */
export const theme = {
  colors: {
    // A Christmas night market in Taishō style: deep indigo night, vermilion,
    // warm gold, sakura pink, jade green and lantern orange, with crisp white text.
    background: '#141238',
    surface: '#26206a',
    text: '#ffffff',
    muted: '#d4cdf5',
    accent: '#ffc83d',
    danger: '#ff5a47',
    stripeA: '#e8381e',
    stripeB: '#fff7ea',
    water: '#4fd1e8',
    wood: '#8a4a2b',
    sakura: '#ff8fc4',
    jade: '#1fb586',
    lantern: '#ff8a1f',
  },
  font: {
    family: '"Trebuchet MS", "Segoe UI", system-ui, sans-serif',
    small: 14,
    body: 18,
    title: 32,
  },
  radius: 12,
  canvas: {
    width: 800,
    height: 500,
  },
} as const;

/** Canvas font string, e.g. canvasFont('title') → 'bold 32px "Trebuchet MS", …'. */
export function canvasFont(size: 'small' | 'body' | 'title', weight: 'normal' | 'bold' = 'normal') {
  return `${weight} ${theme.font[size]}px ${theme.font.family}`;
}

/** Exposes the theme to CSS as custom properties, e.g. --color-accent. */
export function applyTheme(root: HTMLElement = document.documentElement) {
  for (const [name, value] of Object.entries(theme.colors)) {
    root.style.setProperty(`--color-${name}`, value);
  }
  root.style.setProperty('--font-family', theme.font.family);
  root.style.setProperty('--radius', `${theme.radius}px`);
}
