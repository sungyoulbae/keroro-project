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
import {
  formatKoreanDate,
  formatShortDate,
  isDateString,
  isMonthString,
  monthOf,
  todayInSeoul,
} from "@/lib/tournament/dates";
import {
  listTournamentDates,
  listTournamentsInMonth,
  type MonthlyTournament,
} from "@/lib/tournament/queries";
import { STAGE_LABEL } from "@/lib/tournament/labels";
import { scheduleStatus } from "@/lib/tournament/view";

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const { date, month: monthParam } = await searchParams;
  const selected = isDateString(date) ? date : todayInSeoul();
  const month = isMonthString(monthParam) ? monthParam : monthOf(selected);
  const selectedMonth = monthOf(selected);
  const [dates, monthly, selectedMonthly] = await Promise.all([
    listTournamentDates(),
    listTournamentsInMonth(month),
    // 달력을 다른 달로 넘겼을 때만 고른 날짜의 달을 따로 읽는다.
    selectedMonth === month ? null : listTournamentsInMonth(selectedMonth),
  ]);
  const tournaments = (selectedMonthly ?? monthly).filter((t) => t.heldOn === selected);

  return (
    <div className="grid gap-8 md:grid-cols-[auto_1fr]">
      <section className="flex flex-col gap-3">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">대회 달력</h1>
        <p className="text-sm text-muted-foreground">점이 있는 날에 대회가 있습니다.</p>
        <TournamentCalendar selected={selected} month={month} tournamentDates={dates} />
      </section>

      <div className="flex min-w-0 flex-col gap-10">
        <MonthSchedule month={month} selected={selected} tournaments={monthly} />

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
              {tournaments.map((t) => {
                const status = scheduleStatus(t.stage, t.championName !== null);
                return (
                  <li key={t.id}>
                    <Link
                      href={`/tournaments/${t.id}`}
                      className="flex items-center justify-between gap-4 rounded-2xl border px-4 py-3 transition-colors hover:bg-muted"
                    >
                      <div className="flex flex-col gap-1">
                        <span className="font-medium">{t.name}</span>
                        <span className="text-sm text-muted-foreground">
                          관리자 {t.adminName} · {t.teamCount}팀 · {STAGE_LABEL[t.stage]}
                        </span>
                        {t.championName && (
                          <span className="text-sm">
                            우승 <span className="font-medium text-primary">{t.championName}</span>
                          </span>
                        )}
                      </div>
                      <Badge variant={status.variant}>{status.label}</Badge>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function MonthSchedule({
  month,
  selected,
  tournaments,
}: {
  month: string;
  selected: string;
  tournaments: MonthlyTournament[];
}) {
  const [, m] = month.split("-").map(Number);

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="font-heading text-xl font-semibold">{m}월 일정</h2>
        <p className="text-sm text-muted-foreground">
          이 달의 모든 대회입니다. 끝난 대회는 우승 팀을 함께 보여 줍니다.
        </p>
      </div>

      {tournaments.length === 0 ? (
        <p className="text-sm text-muted-foreground">이 달에는 대회가 없습니다.</p>
      ) : (
        <ul className="flex flex-col divide-y rounded-2xl border">
          {tournaments.map((t) => {
            const status = scheduleStatus(t.stage, t.championName !== null);
            return (
              <li key={t.id}>
                <Link
                  href={`/tournaments/${t.id}`}
                  data-selected={t.heldOn === selected || undefined}
                  className="grid grid-cols-[6.5rem_1fr_auto] items-center gap-3 px-4 py-3 transition-colors first:rounded-t-2xl last:rounded-b-2xl hover:bg-muted data-selected:bg-muted/60"
                >
                  <span className="text-sm whitespace-nowrap text-muted-foreground tabular-nums">{formatShortDate(t.heldOn)}</span>
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate font-medium">{t.name}</span>
                    <span className="truncate text-sm text-muted-foreground">
                      {t.championName ? (
                        <>
                          우승 <span className="font-medium text-primary">{t.championName}</span>
                        </>
                      ) : t.stage === "registration" ? (
                        `${t.teamCount}팀 신청`
                      ) : (
                        `${t.teamCount}팀 · ${STAGE_LABEL[t.stage]}`
                      )}
                    </span>
                  </div>
                  <Badge variant={status.variant}>{status.label}</Badge>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
