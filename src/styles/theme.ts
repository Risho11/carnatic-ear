export function readTheme() {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => css.getPropertyValue(`--color-${name}`).trim();
  return {
    surface: v('surface'), ink: v('ink'), muted: v('muted'), saffron: v('saffron'),
    voice: v('voice'), clay: v('clay'), slate: v('slate'),
  };
}
