import { getTabBarBottom, getTabBarTop } from "../tabBarLayout";

describe("getTabBarBottom", () => {
  it("keeps the current position when no banner is shown", () => {
    expect(getTabBarBottom(24, 0)).toBe(36);
    expect(getTabBarBottom(0, 0)).toBe(18);
  });

  it("floats above the banner (which already includes the inset) when shown", () => {
    expect(getTabBarBottom(24, 98)).toBe(110);
  });
});

describe("getTabBarTop", () => {
  it("floating UI sits above the tab bar, banner or not", () => {
    expect(getTabBarTop(24, 0)).toBe(getTabBarBottom(24, 0) + 70);
    expect(getTabBarTop(24, 100)).toBe(getTabBarBottom(24, 100) + 70);
    expect(getTabBarTop(24, 100)).toBeGreaterThan(getTabBarTop(24, 0));
  });
});
