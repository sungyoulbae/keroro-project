const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// 대회 날짜는 한국 시간 기준 달력 날짜(YYYY-MM-DD)로 다룬다.
export function todayInSeoul(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function isDateString(value: unknown): value is string {
  if (typeof value !== "string" || !DATE_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function toLocalDate(value: string): Date {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function fromLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatKoreanDate(value: string): string {
  const [y, m, d] = value.split("-").map(Number);
  const weekday = ["일", "월", "화", "수", "목", "금", "토"][toLocalDate(value).getDay()];
  return `${y}년 ${m}월 ${d}일 (${weekday})`;
}
