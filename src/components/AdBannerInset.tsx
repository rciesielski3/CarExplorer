import React from "react";

/**
 * Lets the floating tab bar know how tall the visible ad banner is, so it can
 * sit above the banner instead of overlapping it. Heights are keyed per banner
 * instance; the largest reported height wins (0 when no banner is visible).
 */
type Registry = { height: number; report: (id: string, height: number) => void };

const AdBannerInsetContext = React.createContext<Registry | null>(null);

export const AdBannerInsetProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [heights, setHeights] = React.useState<Record<string, number>>({});

  const report = React.useCallback((id: string, height: number) => {
    setHeights((prev) => {
      if ((prev[id] ?? 0) === height) return prev;
      const next = { ...prev };
      if (height > 0) next[id] = height;
      else delete next[id];
      return next;
    });
  }, []);

  const height = Math.max(0, ...Object.values(heights));
  const value = React.useMemo(() => ({ height, report }), [height, report]);

  return (
    <AdBannerInsetContext.Provider value={value}>
      {children}
    </AdBannerInsetContext.Provider>
  );
};

/** Total height (incl. system-bar padding) of the visible banner, 0 if none. */
export const useAdBannerHeight = (): number =>
  React.useContext(AdBannerInsetContext)?.height ?? 0;

/** Reports this banner's height while mounted; reports 0 on unmount. */
export const useReportAdBannerHeight = (height: number): void => {
  const report = React.useContext(AdBannerInsetContext)?.report;
  const id = React.useId();
  React.useEffect(() => {
    report?.(id, height);
    return () => report?.(id, 0);
  }, [report, id, height]);
};
