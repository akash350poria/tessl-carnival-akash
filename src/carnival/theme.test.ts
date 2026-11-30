import { describe, expect, it } from 'vitest';
import { theme } from './theme';

/** The WCAG contrast ratio between two `#rrggbb` colours. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('theme', () => {
  const { colors } = theme;

  // Every pairing of text and background the overlay, the pages and the games use.
  const pairs: [string, keyof typeof colors, keyof typeof colors][] = [
    ['body text', 'text', 'background'],
    ['text on panels and keys', 'text', 'surface'],
    ['muted text', 'muted', 'background'],
    ['muted text on panels', 'muted', 'surface'],
    ['links and headings', 'accent', 'background'],
    ['links on panels', 'accent', 'surface'],
    ['the play button', 'background', 'accent'],
    ['scores on the snow', 'background', 'stripeB'],
    ['warnings and player two', 'danger', 'background'],
    ['player one', 'water', 'background'],
  ];

  it.each(pairs)('keeps %s readable', (_, text, background) => {
    expect(contrast(colors[text], colors[background])).toBeGreaterThanOrEqual(4.5);
  });
});
