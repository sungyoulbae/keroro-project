import { expect, test } from "vitest";

import { clubName, GYEONGGI_REGIONS, validateShortName } from "@/lib/club/rules";

test("경기도 시·군은 31개이고 겹치지 않는다", () => {
  expect(GYEONGGI_REGIONS).toHaveLength(31);
  expect(new Set(GYEONGGI_REGIONS).size).toBe(31);
  expect(GYEONGGI_REGIONS).toContain("수원");
  expect(GYEONGGI_REGIONS).toContain("연천");
});

test("클럽 이름은 시·군_이름_Club으로 만든다", () => {
  expect(clubName("수원", " 케로로 ")).toBe("수원_케로로_Club");
});

test("클럽 이름 부분은 1–20자이고 밑줄을 쓸 수 없다", () => {
  expect(validateShortName("케로로")).toBeNull();
  expect(validateShortName("   ")).toBe("클럽 이름을 입력해 주세요.");
  expect(validateShortName("가".repeat(21))).toBe("클럽 이름은 20자 이하로 정해 주세요.");
  expect(validateShortName("케_로로")).toBe("클럽 이름에는 밑줄(_)을 쓸 수 없습니다.");
});
