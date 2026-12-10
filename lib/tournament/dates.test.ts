import { expect, test } from "vitest";

import { formatKoreanDate, fromLocalDate, isDateString, toLocalDate, todayInSeoul } from "@/lib/tournament/dates";

test("한국 시간 기준으로 오늘 날짜를 만든다", () => {
  // UTC 12월 9일 16시 = 한국 12월 10일 1시
  expect(todayInSeoul(new Date("2026-12-09T16:00:00Z"))).toBe("2026-12-10");
});

test("YYYY-MM-DD 형식의 실제 날짜만 받는다", () => {
  expect(isDateString("2026-12-10")).toBe(true);
  expect(isDateString("2026-02-30")).toBe(false);
  expect(isDateString("2026-1-1")).toBe(false);
  expect(isDateString(undefined)).toBe(false);
});

test("달력 날짜와 문자열을 오간다", () => {
  expect(fromLocalDate(toLocalDate("2026-03-05"))).toBe("2026-03-05");
  expect(formatKoreanDate("2026-12-10")).toBe("2026년 12월 10일 (목)");
});
