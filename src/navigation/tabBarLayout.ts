const TAB_BAR_GAP = 12;
const TAB_BAR_MIN_BOTTOM = 18;
export const TAB_BAR_HEIGHT = 70;

/**
 * Bottom offset of the floating tab bar. Without a banner it floats above the
 * system bar inset. With a banner (its height already includes the inset
 * padding) it floats above the banner instead of overlapping it.
 */
export const getTabBarBottom = (
  safeAreaBottom: number,
  adBannerHeight: number,
): number =>
  adBannerHeight > 0
    ? adBannerHeight + TAB_BAR_GAP
    : Math.max(safeAreaBottom + TAB_BAR_GAP, TAB_BAR_MIN_BOTTOM);

/** Y offset (from screen bottom) of the tab bar's top edge; floating UI sits above it. */
export const getTabBarTop = (
  safeAreaBottom: number,
  adBannerHeight: number,
): number => getTabBarBottom(safeAreaBottom, adBannerHeight) + TAB_BAR_HEIGHT;
