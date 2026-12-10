import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { requirePlayer } from "@/lib/auth";
import { listClubs } from "@/lib/club/queries";

export default async function ClubsPage() {
  const me = await requirePlayer();
  const clubs = await listClubs();
  const operating = clubs.find((c) => c.operator.id === me.id);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight">클럽</h1>
          <p className="text-sm text-muted-foreground">
            클럽을 골라 가입 신청을 하면 클럽 운영자가 승인합니다.
          </p>
        </div>
        {!operating && (
          <Link href="/clubs/new" className={buttonVariants()}>
            클럽 만들기
          </Link>
        )}
      </div>

      {clubs.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>아직 클럽이 없습니다</EmptyTitle>
            <EmptyDescription>첫 클럽을 만들어 보세요.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="flex flex-col divide-y rounded-2xl border">
          {clubs.map((c) => {
            const isOperator = c.operator.id === me.id;
            const isMember = c.memberIds.includes(me.id);
            return (
              <li key={c.id}>
                <Link
                  href={`/clubs/${c.id}`}
                  className="flex items-center justify-between gap-4 px-4 py-3 transition-colors first:rounded-t-2xl last:rounded-b-2xl hover:bg-muted"
                >
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate font-medium">{c.name}</span>
                    <span className="text-sm text-muted-foreground">
                      운영자 {c.operator.displayName} · 회원 {c.memberCount}명
                    </span>
                  </div>
                  {isOperator ? (
                    <Badge>운영 중</Badge>
                  ) : isMember ? (
                    <Badge variant="secondary">회원</Badge>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
