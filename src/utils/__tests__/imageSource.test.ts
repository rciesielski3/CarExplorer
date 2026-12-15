import { getImageSource, WIKIMEDIA_USER_AGENT } from "../imageSource";
import { WIKIPEDIA_API } from "../../config/apiConfig";

describe("getImageSource", () => {
  it("adds a User-Agent for upload.wikimedia.org", () => {
    const uri = "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a1/x.jpg/500px-x.jpg";
    expect(getImageSource(uri)).toEqual({
      uri,
      headers: { "User-Agent": WIKIMEDIA_USER_AGENT },
    });
  });

  it("adds a User-Agent for wikipedia.org hosts", () => {
    const uri = "https://en.wikipedia.org/static/x.png";
    expect(getImageSource(uri).headers).toEqual({ "User-Agent": WIKIMEDIA_USER_AGENT });
  });

  it("adds a User-Agent for wikidata.org hosts", () => {
    const uri = "https://www.wikidata.org/x.png";
    expect(getImageSource(uri).headers).toEqual({ "User-Agent": WIKIMEDIA_USER_AGENT });
  });

  it("does not match look-alike hosts", () => {
    expect(getImageSource("https://evilwikimedia.org/x.jpg")).toEqual({
      uri: "https://evilwikimedia.org/x.jpg",
    });
  });

  it("returns a plain uri for other hosts", () => {
    expect(getImageSource("https://example.com/a.jpg")).toEqual({ uri: "https://example.com/a.jpg" });
  });

  it("returns a plain uri for malformed input", () => {
    expect(getImageSource("not a url")).toEqual({ uri: "not a url" });
  });

  it("has a descriptive user agent without a hardcoded version", () => {
    expect(WIKIMEDIA_USER_AGENT).toMatch(/^CarExplorer \(https:\/\/.+\)$/);
  });
});

describe("WIKIPEDIA_API.IMAGE_QUERY", () => {
  it("requests a standard Wikimedia thumbnail width", () => {
    const m = WIKIPEDIA_API.IMAGE_QUERY("Honda_Accord").match(/pithumbsize=(\d+)/);
    expect(m).not.toBeNull();
    expect([330, 500, 960]).toContain(Number(m![1]));
  });
});
