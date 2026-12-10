import { describe, expect, test } from "vitest";

import {
  assignRandomGroups,
  buildRandomKnockout,
  computeStandings,
  roundRobinPairs,
  selectQualifiers,
  validateScore,
  type MatchResult,
} from "@/lib/tournament/rules";

// 결정적인 테스트를 위한 간단한 시드 난수
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

function match(
  t1: string,
  t2: string,
  s1: number | null,
  s2: number | null
): MatchResult {
  return { team1Id: t1, team2Id: t2, score1: s1, score2: s2 };
}

function rankOf(rows: ReturnType<typeof computeStandings>, id: string) {
  return rows.find((r) => r.teamId === id)!.rank;
}

describe("랜덤 조편성", () => {
  test("팀 수가 그룹 간에 최대 한 팀까지만 차이 나게 나눈다", () => {
    const teams = ["a", "b", "c", "d", "e", "f", "g"];
    for (let seed = 1; seed < 20; seed++) {
      const groups = assignRandomGroups(teams, 3, seeded(seed));
      const sizes = [1, 2, 3].map(
        (g) => Object.values(groups).filter((v) => v === g).length
      );
      expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
      expect(Object.keys(groups).sort()).toEqual([...teams].sort());
    }
  });

  test("모든 그룹에 두 팀 이상 들어갈 수 없는 그룹 수는 거절한다", () => {
    expect(() => assignRandomGroups(["a", "b", "c"], 2, seeded(1))).toThrow();
    expect(() => assignRandomGroups(["a", "b"], 0, seeded(1))).toThrow();
  });
});

describe("예선 리그 대진", () => {
  test("그룹 안의 모든 팀 쌍마다 경기를 한 번씩 만든다", () => {
    const pairs = roundRobinPairs(["a", "b", "c", "d"]);
    expect(pairs).toHaveLength(6);
    const keys = pairs.map(([x, y]) => [x, y].sort().join("-"));
    expect(new Set(keys).size).toBe(6);
  });
});

describe("점수 검증", () => {
  test("0 이상의 서로 다른 정수만 받는다", () => {
    expect(validateScore(6, 4)).toBeNull();
    expect(validateScore(0, 6)).toBeNull();
    expect(validateScore(6, 6)).not.toBeNull();
    expect(validateScore(-1, 6)).not.toBeNull();
    expect(validateScore(6.5, 4)).not.toBeNull();
    expect(validateScore(Number.NaN, 4)).not.toBeNull();
  });
});

describe("그룹 순위표", () => {
  test("승수, 득실차 순으로 순위를 매긴다", () => {
    const rows = computeStandings(
      ["a", "b", "c"],
      [match("a", "b", 6, 4), match("a", "c", 6, 2), match("b", "c", 6, 0)]
    );
    expect(rows.map((r) => [r.teamId, r.rank, r.wins, r.gameDiff])).toEqual([
      ["a", 1, 2, 6],
      ["b", 2, 1, 4],
      ["c", 3, 0, -10],
    ]);
  });

  test("승수와 득실차가 같은 두 팀은 둘 사이 경기의 승자가 앞선다", () => {
    // a와 b: 2승, 득실 +6으로 같고 a가 b를 이겼다.
    // c와 d: 1승, 득실 -6으로 같고 d가 c를 이겼다.
    const rows = computeStandings(
      ["a", "b", "c", "d"],
      [
        match("a", "b", 6, 4),
        match("a", "c", 4, 6),
        match("b", "c", 6, 4),
        match("a", "d", 6, 0),
        match("b", "d", 6, 0),
        match("c", "d", 0, 6),
      ]
    );
    expect(rows.map((r) => [r.teamId, r.rank])).toEqual([
      ["a", 1],
      ["b", 2],
      ["d", 3],
      ["c", 4],
    ]);
  });

  test("세 팀 이상이 같으면 같은 순위로 둔다", () => {
    const rows = computeStandings(
      ["a", "b", "c"],
      [match("a", "b", 6, 5), match("b", "c", 6, 5), match("c", "a", 6, 5)]
    );
    expect(rows.map((r) => r.rank)).toEqual([1, 1, 1]);
  });

  test("같은 순위 다음 순위는 그 수만큼 건너뛴다", () => {
    // a는 3승, b·c·d는 서로 한 번씩 이겨 1승 2패 득실 -6으로 같다.
    const rows = computeStandings(
      ["a", "b", "c", "d"],
      [
        match("a", "b", 6, 0),
        match("a", "c", 6, 0),
        match("a", "d", 6, 0),
        match("b", "c", 6, 5),
        match("c", "d", 6, 5),
        match("d", "b", 6, 5),
      ]
    );
    expect(rankOf(rows, "a")).toBe(1);
    expect(["b", "c", "d"].map((id) => rankOf(rows, id))).toEqual([2, 2, 2]);
  });

  test("결과가 없는 경기는 계산에서 빠진다", () => {
    const rows = computeStandings(["a", "b"], [match("a", "b", null, null)]);
    expect(rows.map((r) => [r.played, r.rank])).toEqual([
      [0, 1],
      [0, 1],
    ]);
  });
});

describe("본선 진출 팀 고르기", () => {
  test("경계에 동률이 없으면 상위 팀이 확정된다", () => {
    const standings = computeStandings(
      ["a", "b", "c"],
      [match("a", "b", 6, 4), match("a", "c", 6, 2), match("b", "c", 6, 0)]
    );
    expect(selectQualifiers(standings, 2)).toEqual({
      locked: ["a", "b"],
      candidates: [],
      need: 0,
    });
  });

  test("경계에 같은 순위 팀이 걸리면 그중에서 고를 수를 알려준다", () => {
    const standings = computeStandings(
      ["a", "b", "c", "d"],
      [
        match("a", "b", 6, 0),
        match("a", "c", 6, 0),
        match("a", "d", 6, 0),
        match("b", "c", 6, 5),
        match("c", "d", 6, 5),
        match("d", "b", 6, 5),
      ]
    );
    const result = selectQualifiers(standings, 2);
    expect(result.locked).toEqual(["a"]);
    expect([...result.candidates].sort()).toEqual(["b", "c", "d"]);
    expect(result.need).toBe(1);
  });

  test("진출 수가 팀 수 이상이면 모두 확정된다", () => {
    const standings = computeStandings(["a", "b"], [match("a", "b", 6, 4)]);
    expect(selectQualifiers(standings, 3).locked).toEqual(["a", "b"]);
  });
});

describe("랜덤 본선 대진", () => {
  const qualifiers = [
    { teamId: "a1", groupNo: 1 },
    { teamId: "a2", groupNo: 1 },
    { teamId: "b1", groupNo: 2 },
    { teamId: "b2", groupNo: 2 },
  ];

  test("가능하면 같은 그룹 팀끼리 첫 경기에서 만나지 않는다", () => {
    for (let seed = 1; seed < 30; seed++) {
      const pairs = buildRandomKnockout(qualifiers, seeded(seed));
      for (const [x, y] of pairs) {
        const gx = qualifiers.find((q) => q.teamId === x)!.groupNo;
        const gy = qualifiers.find((q) => q.teamId === y)!.groupNo;
        expect(gx).not.toBe(gy);
      }
    }
  });

  test("진출 팀 수가 2의 거듭제곱이 아니면 첫 라운드에 부전승을 둔다", () => {
    const six = [
      ...qualifiers,
      { teamId: "c1", groupNo: 3 },
      { teamId: "c2", groupNo: 3 },
    ];
    const pairs = buildRandomKnockout(six, seeded(3));
    expect(pairs).toHaveLength(4);
    expect(pairs.filter(([, y]) => y === null)).toHaveLength(2);
    const placed = pairs.flat().filter((x): x is string => x !== null);
    expect(placed.sort()).toEqual(six.map((q) => q.teamId).sort());
  });

  test("두 팀 미만이면 대진을 만들 수 없다", () => {
    expect(() => buildRandomKnockout([qualifiers[0]], seeded(1))).toThrow();
  });
});
