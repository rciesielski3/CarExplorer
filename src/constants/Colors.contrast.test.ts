import { Colors } from "../../constants/Colors";

const parse = (c: string): [number, number, number, number] => {
  const m = c.match(/^rgba?\(([^)]+)\)$/);
  if (m) {
    const [r, g, b, a = 1] = m[1].split(",").map(Number);
    return [r, g, b, a];
  }
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
};

const over = (fg: string, bg: string): string => {
  const [r, g, b, a] = parse(fg);
  const [br, bgG, bb] = parse(bg);
  const mix = (f: number, k: number) => Math.round(f * a + k * (1 - a));
  return `rgb(${mix(r, br)},${mix(g, bgG)},${mix(b, bb)})`;
};

const lum = (c: string): number => {
  const [r, g, b] = parse(c)
    .slice(0, 3)
    .map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const ratio = (a: string, b: string): number => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe("theme surface tokens", () => {
  it("light cards are darker than the page background and gradient", () => {
    const c = Colors.light;
    expect(lum(c.card)).toBeLessThan(lum(c.background));
    c.gradient.forEach((g) => expect(lum(c.card)).toBeLessThan(lum(g)));
    expect(lum(over(c.surface, c.background))).toBeLessThan(lum(c.background));
    expect(lum(c.surfaceMuted)).toBeLessThan(lum(c.background));
  });

  it("dark cards are lighter than the page background and gradient", () => {
    const c = Colors.dark;
    expect(lum(c.card)).toBeGreaterThan(lum(c.background));
    c.gradient.forEach((g) => expect(lum(c.card)).toBeGreaterThan(lum(g)));
    expect(lum(over(c.surface, c.background))).toBeGreaterThan(
      lum(c.background),
    );
    expect(lum(c.surfaceMuted)).toBeGreaterThan(lum(c.background));
  });

  it("dark cards stand out clearly, not just technically", () => {
    const c = Colors.dark;
    [c.background, ...c.gradient].forEach((bg) => {
      expect(ratio(c.card, bg)).toBeGreaterThanOrEqual(1.35);
    });
  });

  it("dark inactive tab icons stay visible on the tab bar", () => {
    const c = Colors.dark;
    expect(ratio(c.tabIconDefault, c.card)).toBeGreaterThanOrEqual(3);
  });

  it.each(["light", "dark"] as const)(
    "%s text and icon meet WCAG AA on card and background",
    (theme) => {
      const c = Colors[theme];
      [c.card, c.background, c.surfaceMuted].forEach((bg) => {
        expect(ratio(c.text, bg)).toBeGreaterThanOrEqual(4.5);
      });
      expect(ratio(c.icon, c.card)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(c.accent, c.card)).toBeGreaterThanOrEqual(3);
    },
  );
});
