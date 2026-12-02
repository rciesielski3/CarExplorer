import React from "react";
import { Text } from "react-native";
import { render, act } from "@testing-library/react-native";

import {
  AdBannerInsetProvider,
  useAdBannerHeight,
  useReportAdBannerHeight,
} from "../AdBannerInset";

const Reporter = ({ height }: { height: number }) => {
  useReportAdBannerHeight(height);
  return null;
};
const Reader = () => <Text testID="h">{String(useAdBannerHeight())}</Text>;

const read = (r: ReturnType<typeof render>) => r.getByTestId("h").props.children;

describe("AdBannerInset", () => {
  it("is 0 without a provider or banners", () => {
    expect(read(render(<Reader />))).toBe("0");
    expect(
      read(render(<AdBannerInsetProvider><Reader /></AdBannerInsetProvider>)),
    ).toBe("0");
  });

  it("reports the largest visible banner and returns to 0 on unmount", () => {
    const r = render(
      <AdBannerInsetProvider>
        <Reporter height={90} />
        <Reporter height={140} />
        <Reader />
      </AdBannerInsetProvider>,
    );
    expect(read(r)).toBe("140");
    act(() => {
      r.rerender(
        <AdBannerInsetProvider>
          <Reporter height={90} />
          <Reader />
        </AdBannerInsetProvider>,
      );
    });
    expect(read(r)).toBe("90");
    act(() => {
      r.rerender(
        <AdBannerInsetProvider>
          <Reader />
        </AdBannerInsetProvider>,
      );
    });
    expect(read(r)).toBe("0");
  });

  it("drops to 0 when a banner reports 0 (ad failed or hidden)", () => {
    const r = render(
      <AdBannerInsetProvider>
        <Reporter height={120} />
        <Reader />
      </AdBannerInsetProvider>,
    );
    expect(read(r)).toBe("120");
    act(() => {
      r.rerender(
        <AdBannerInsetProvider>
          <Reporter height={0} />
          <Reader />
        </AdBannerInsetProvider>,
      );
    });
    expect(read(r)).toBe("0");
  });
});
