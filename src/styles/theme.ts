export function readTheme() {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => css.getPropertyValue(`--color-${name}`).trim();
  return {
    surface: v('surface'), ink: v('ink'), muted: v('muted'), saffron: v('saffron'),
    voice: v('voice'), clay: v('clay'), slate: v('slate'),
    bg: v('bg'), pillar: v('pillar'), raised: v('raised'), good: v('good'),
    fontSans: css.getPropertyValue('--font-sans').trim(), fontDisplay: css.getPropertyValue('--font-display').trim(),
  };
}
