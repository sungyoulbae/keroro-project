import { describe, expect, test } from "vitest";

import type { Match, Team } from "@/lib/tournament/types";
import {
  canAdminEditResult,
  canSubmitResult,
  champion,
  scheduleStatus,
  knockoutTeamIds,
  roundLabel,
} from "@/lib/tournament/view";

function m(partial: Partial<Match>): Match {
  return {
    id: "m",
    stage: "knockout",
    groupNo: null,
    round: 1,
    position: 0,
    team1Id: "t1",
    team2Id: "t2",
    score1: null,
    score2: null,
    isBye: false,
    ...partial,
  };
}

const p = (id: string) => ({ id, displayName: id });
const teams: Team[] = [
  { id: "t1", player1: p("u1"), player2: p("u2"), groupNo: 1 },
  { id: "t2", player1: p("u3"), player2: p("u4"), groupNo: 2 },
];

describe("라운드 이름", () => {
  test("마지막 라운드는 결승, 그 전은 준결승, 나머지는 N강이다", () => {
    expect(roundLabel(3, 3)).toBe("결승");
    expect(roundLabel(2, 3)).toBe("준결승");
    expect(roundLabel(1, 3)).toBe("8강");
    expect(roundLabel(1, 4)).toBe("16강");
  });
});

describe("결과 입력", () => {
  test("결과가 없는 경기는 그 경기의 네 플레이어만 입력할 수 있다", () => {
    const match = m({ stage: "group", groupNo: 1, round: null });
    expect(canSubmitResult(match, teams, "u1")).toBe(true);
    expect(canSubmitResult(match, teams, "u4")).toBe(true);
    expect(canSubmitResult(match, teams, "x")).toBe(false);
    expect(canSubmitResult({ ...match, score1: 6, score2: 4 }, teams, "u1")).toBe(false);
  });

  test("두 팀이 정해지지 않은 경기는 입력할 수 없다", () => {
    expect(canSubmitResult(m({ team2Id: null }), teams, "u1")).toBe(false);
  });
});

describe("관리자 결과 수정", () => {
  test("본선이 시작되면 예선 결과는 고칠 수 없다", () => {
    const g = m({ stage: "group", groupNo: 1, round: null, score1: 6, score2: 4 });
    expect(canAdminEditResult(g, [g], "group_stage")).toBe(true);
    expect(canAdminEditResult(g, [g], "knockout")).toBe(false);
  });

  test("본선 결과는 다음 라운드 경기에 결과가 없을 때만 고칠 수 있다", () => {
    const first = m({ id: "a", round: 1, position: 1, score1: 6, score2: 3 });
    const next = m({ id: "b", round: 2, position: 0 });
    expect(canAdminEditResult(first, [first, next], "knockout")).toBe(true);
    const nextScored = { ...next, score1: 6, score2: 2 };
    expect(canAdminEditResult(first, [first, nextScored], "knockout")).toBe(false);
  });

  test("부전승 경기는 고칠 대상이 아니다", () => {
    const bye = m({ isBye: true, team2Id: null });
    expect(canAdminEditResult(bye, [bye], "knockout")).toBe(false);
  });
});

describe("우승 팀", () => {
  test("결승 결과가 있으면 이긴 팀을 돌려준다", () => {
    const semi = m({ id: "s", round: 1, position: 0, score1: 6, score2: 1 });
    const final = m({ id: "f", round: 2, position: 0, score1: 2, score2: 6 });
    expect(champion([semi, final])).toBe("t2");
    expect(champion([semi, { ...final, score1: null, score2: null }])).toBeNull();
    expect(champion([])).toBeNull();
  });
});

describe("knockoutTeamIds", () => {
  test("본선 첫 라운드에 들어간 팀만 진출 팀으로 본다", () => {
    const matches = [
      m({ stage: "group", groupNo: 1, team1Id: "t1", team2Id: "t9" }),
      m({ id: "k1", round: 1, position: 0, team1Id: "t1", team2Id: "t2" }),
      m({ id: "k2", round: 1, position: 1, team1Id: "t3", team2Id: null, isBye: true }),
      m({ id: "k3", round: 2, position: 0, team1Id: "t3", team2Id: null }),
    ];
    expect([...knockoutTeamIds(matches)].sort()).toEqual(["t1", "t2", "t3"]);
  });

  test("본선이 없으면 비어 있다", () => {
    expect(knockoutTeamIds([m({ stage: "group", groupNo: 1 })]).size).toBe(0);
  });
});

describe("scheduleStatus", () => {
  test("신청 중이면 모집 중, 우승 팀이 정해지면 종료, 그 사이는 진행 중이다", () => {
    expect(scheduleStatus("registration", false).label).toBe("모집 중");
    expect(scheduleStatus("group_stage", false).label).toBe("진행 중");
    expect(scheduleStatus("knockout", false).label).toBe("진행 중");
    expect(scheduleStatus("knockout", true).label).toBe("종료");
  });
});
