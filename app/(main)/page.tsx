import Link from "next/link";

import { TournamentCalendar } from "@/app/(main)/tournament-calendar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { formatKoreanDate, isDateString, todayInSeoul } from "@/lib/tournament/dates";
import { listTournamentDates, listTournamentsOn } from "@/lib/tournament/queries";
import { STAGE_LABEL } from "@/lib/tournament/labels";

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const { date } = await searchParams;
  const selected = isDateString(date) ? date : todayInSeoul();
  const [dates, tournaments] = await Promise.all([
    listTournamentDates(),
    listTournamentsOn(selected),
  ]);

  return (
    <div className="grid gap-8 md:grid-cols-[auto_1fr]">
      <section className="flex flex-col gap-3">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">대회 달력</h1>
        <p className="text-sm text-muted-foreground">점이 있는 날에 대회가 있습니다.</p>
        <TournamentCalendar selected={selected} tournamentDates={dates} />
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-heading text-xl font-semibold">{formatKoreanDate(selected)}</h2>
          <Link
            href={`/tournaments/new?date=${selected}`}
            className={buttonVariants()}
          >
            대회 만들기
          </Link>
        </div>

        {tournaments.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>이 날에는 대회가 없습니다</EmptyTitle>
              <EmptyDescription>다른 날짜를 고르거나 새 대회를 만들어 보세요.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="flex flex-col gap-3">
            {tournaments.map((t) => (
              <li key={t.id}>
                <Link
                  href={`/tournaments/${t.id}`}
                  className="flex items-center justify-between gap-4 rounded-2xl border px-4 py-3 transition-colors hover:bg-muted"
                >
                  <div className="flex flex-col gap-1">
                    <span className="font-medium">{t.name}</span>
                    <span className="text-sm text-muted-foreground">
                      관리자 {t.adminName} · {t.teamCount}팀
                    </span>
                  </div>
                  <Badge variant="secondary">{STAGE_LABEL[t.stage]}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
