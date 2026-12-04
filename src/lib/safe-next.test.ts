import { describe, expect, it } from "vitest";
import { safeNext } from "./safe-next";

describe("safeNext", () => {
  it("aceita caminhos internos", () => {
    expect(safeNext("/w/abc/painel?x=1")).toBe("/w/abc/painel?x=1");
  });
  it("recusa destinos externos", () => {
    for (const bad of ["//evil.com", "/\\evil.com", "/\\/evil.com", "https://evil.com", "/\tevil", " /x", "", null, undefined]) {
      expect(safeNext(bad as string)).toBe("/inicio");
    }
  });
});
