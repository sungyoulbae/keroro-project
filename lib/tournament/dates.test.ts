import { expect, test } from "vitest";

import {
  formatKoreanDate,
  formatShortDate,
  fromLocalDate,
  isDateString,
  isMonthString,
  monthOf,
  monthRange,
  toLocalDate,
  todayInSeoul,
} from "@/lib/tournament/dates";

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

test("YYYY-MM 형식의 달만 받고, 그 달의 첫날과 마지막 날을 구한다", () => {
  expect(isMonthString("2026-12")).toBe(true);
  expect(isMonthString("2026-13")).toBe(false);
  expect(isMonthString("2026-1")).toBe(false);
  expect(isMonthString(undefined)).toBe(false);
  expect(monthOf("2026-12-27")).toBe("2026-12");
  expect(monthRange("2026-12")).toEqual(["2026-12-01", "2026-12-31"]);
  expect(monthRange("2028-02")).toEqual(["2028-02-01", "2028-02-29"]);
});

test("일정 목록용 짧은 날짜를 만든다", () => {
  expect(formatShortDate("2026-12-27")).toBe("12월 27일 (일)");
});
