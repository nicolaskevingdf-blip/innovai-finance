import { describe, expect, it } from "vitest";
import { gaps, latestAverage, offers, quadrant } from "./model";

describe("Innovai Radar", () => {
  it("matriz impacto × esforço", () => {
    expect(quadrant(5, 3)).toBe("fazer");
    expect(quadrant(4, 5)).toBe("planejar");
    expect(quadrant(3, 1)).toBe("avaliar");
    expect(quadrant(2, 4)).toBe("evitar");
  });
  it("premium e parcial contam como oferecido; não confirmado não", () => {
    expect([offers("yes"), offers("premium"), offers("partial"), offers("unconfirmed"), offers("no")]).toEqual([true, true, true, false, false]);
  });
  it("média usa só a nota mais recente de cada avaliador", () => {
    const r = latestAverage([
      { criterion: "ux", score: 4, rater: "Ana", rated_at: "2026-01-01" },
      { criterion: "ux", score: 8, rater: "ana", rated_at: "2026-02-01" },
      { criterion: "ux", score: 6, rater: "Bruno", rated_at: "2026-01-15" },
    ]);
    expect(r.ux).toEqual({ avg: 7, n: 2 });
  });
  it("lacunas: só recursos que a Innovai não tem e algum concorrente oferece, ordenados", () => {
    const f = [{ id: "a", innovai: "no" as const }, { id: "b", innovai: "yes" as const }, { id: "c", innovai: "partial" as const }, { id: "d", innovai: "no" as const }];
    const g = gaps(f, [{ feature_id: "a", status: "yes" }, { feature_id: "c", status: "premium" }, { feature_id: "c", status: "yes" }, { feature_id: "b", status: "yes" }, { feature_id: "d", status: "unconfirmed" }]);
    expect(g.map((x) => [x.feature.id, x.competitors])).toEqual([["c", 2], ["a", 1]]);
  });
});
