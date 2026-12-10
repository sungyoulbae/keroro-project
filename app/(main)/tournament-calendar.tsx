"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ko } from "react-day-picker/locale";

import { Calendar } from "@/components/ui/calendar";
import { fromLocalDate, toLocalDate } from "@/lib/tournament/dates";

type Props = { selected: string; month: string; tournamentDates: string[] };

export function TournamentCalendar({ selected, month, tournamentDates }: Props) {
  const router = useRouter();
  // 달 넘김은 화면에 먼저 반영하고, 주소의 month가 바뀌면 그 값을 따른다.
  const [shown, setShown] = useState(month);
  const [prevMonth, setPrevMonth] = useState(month);
  if (month !== prevMonth) {
    setPrevMonth(month);
    setShown(month);
  }

  return (
    <Calendar
      mode="single"
      locale={ko}
      required
      selected={toLocalDate(selected)}
      month={toLocalDate(`${shown}-01`)}
      onMonthChange={(m) => {
        // 달을 넘기면 오른쪽 월 일정도 그 달로 바뀐다. 고른 날짜는 그대로 둔다.
        const next = fromLocalDate(m).slice(0, 7);
        setShown(next);
        router.push(`/?date=${selected}&month=${next}`, { scroll: false });
      }}
      onSelect={(date) => {
        if (date) router.push(`/?date=${fromLocalDate(date)}`, { scroll: false });
      }}
      modifiers={{ hasTournament: tournamentDates.map(toLocalDate) }}
      modifiersClassNames={{
        hasTournament:
          "relative after:absolute after:bottom-1 after:left-1/2 after:size-1 after:-translate-x-1/2 after:rounded-full after:bg-primary",
      }}
      className="rounded-2xl border"
    />
  );
}
