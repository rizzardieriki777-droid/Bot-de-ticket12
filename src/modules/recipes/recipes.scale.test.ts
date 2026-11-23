import { describe, expect, it } from "vitest";
import { scaleHousehold } from "./scale";

describe("scaleHousehold", () => {
  it("escala números, frações e plural", () => {
    expect(scaleHousehold("2 colheres de sopa", 2)).toBe("4 colheres de sopa");
    expect(scaleHousehold("1 colher de sopa", 3)).toBe("3 colheres de sopa");
    expect(scaleHousehold("1/2 lata (aprox.)", 2)).toBe("1 lata (aprox.)");
    expect(scaleHousehold("1 pote", 0.5)).toBe("1/2 pote");
    expect(scaleHousehold("1 copo grande (250 ml)", 1)).toBe("1 copo grande (250 ml)");
    expect(scaleHousehold("a gosto", 2)).toBe("a gosto");
    expect(scaleHousehold(null, 2)).toBeNull();
  });
});
