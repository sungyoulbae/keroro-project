import { CreateTournamentForm } from "@/app/(main)/tournaments/new/create-form";
import { isDateString, todayInSeoul } from "@/lib/tournament/dates";

export default async function NewTournamentPage({ searchParams }: PageProps<"/tournaments/new">) {
  const { date } = await searchParams;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">대회 만들기</h1>
        <p className="text-sm text-muted-foreground">
          대회를 만든 사람이 이 대회의 관리자가 되어 조편성과 본선 대진을 맡습니다.
        </p>
      </div>
      <CreateTournamentForm defaultDate={isDateString(date) ? date : todayInSeoul()} />
    </div>
  );
}
