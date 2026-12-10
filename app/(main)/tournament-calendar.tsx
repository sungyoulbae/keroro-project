"use client";

import { useRouter } from "next/navigation";
import { ko } from "react-day-picker/locale";

import { Calendar } from "@/components/ui/calendar";
import { fromLocalDate, toLocalDate } from "@/lib/tournament/dates";

type Props = { selected: string; tournamentDates: string[] };

export function TournamentCalendar({ selected, tournamentDates }: Props) {
  const router = useRouter();

  return (
    <Calendar
      mode="single"
      locale={ko}
      required
      selected={toLocalDate(selected)}
      defaultMonth={toLocalDate(selected)}
      onSelect={(date) => {
        if (date) router.push(`/?date=${fromLocalDate(date)}`);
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
