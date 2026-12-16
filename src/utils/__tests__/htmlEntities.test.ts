import { decodeHtmlEntities } from "../htmlEntities";

describe("decodeHtmlEntities", () => {
  it("decodes quotes", () => {
    expect(decodeHtmlEntities("&quot;Beetle&quot;")).toBe('"Beetle"');
  });

  it("decodes apostrophes (decimal and hex)", () => {
    expect(decodeHtmlEntities("Ford&#039;s")).toBe("Ford's");
    expect(decodeHtmlEntities("Ford&#x27;s")).toBe("Ford's");
  });

  it("decodes ampersand, lt and gt", () => {
    expect(decodeHtmlEntities("Land &amp; Rover &lt;4x4&gt;")).toBe(
      "Land & Rover <4x4>",
    );
  });

  it("decodes accented letters", () => {
    expect(decodeHtmlEntities("Citro&euml;n Pi&egrave;ce")).toBe(
      "Citroën Pièce",
    );
  });

  it("decodes numeric entities", () => {
    expect(decodeHtmlEntities("&#169; 2020 &#x41;")).toBe("© 2020 A");
  });

  it("does not double decode", () => {
    expect(decodeHtmlEntities("&amp;quot;")).toBe("&quot;");
  });

  it("leaves plain text and unknown entities unchanged", () => {
    expect(decodeHtmlEntities("Plain text 100%")).toBe("Plain text 100%");
    expect(decodeHtmlEntities("&unknownthing; &#99999999;")).toBe(
      "&unknownthing; &#99999999;",
    );
  });

  it("decodes the rest of the Latin-1 set", () => {
    expect(
      decodeHtmlEntities("&Icirc;le &aelig; &Oslash;re &AElig; &eth; &thorn;"),
    ).toBe("Île æ Øre Æ ð þ");
    expect(
      decodeHtmlEntities("&Agrave;&Acirc;&Atilde;&Aring;&Ecirc;&Euml;"),
    ).toBe("ÀÂÃÅÊË");
    expect(
      decodeHtmlEntities("&iexcl;&iquest;&frac12;&times;&middot;&pound;"),
    ).toBe("¡¿½×·£");
    expect(decodeHtmlEntities("&nbsp;&yuml;&Yacute;")).toBe("\u00a0ÿÝ");
  });

  it("decodes common symbols and punctuation", () => {
    expect(decodeHtmlEntities("&euro;5 &trade; &bull; &ndash; &hellip;")).toBe(
      "€5 ™ • – …",
    );
  });

  it("accepts an uppercase X in hex references", () => {
    expect(decodeHtmlEntities("&#X41;")).toBe("A");
  });

  it("leaves surrogate code points unchanged", () => {
    expect(decodeHtmlEntities("&#xD800; &#55357;")).toBe("&#xD800; &#55357;");
  });
});
