import { notFound } from "next/navigation";

import { ActionButton } from "@/app/(main)/clubs/action-button";
import {
  cancelJoinRequest,
  leaveClub,
  removeMember,
  requestJoin,
  respondJoinRequest,
  transferOperator,
} from "@/app/(main)/clubs/actions";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requirePlayer } from "@/lib/auth";
import { getClub } from "@/lib/club/queries";
import { formatKoreanDate, todayInSeoul } from "@/lib/tournament/dates";

const dateOf = (timestamp: string) => todayInSeoul(new Date(timestamp));

export default async function ClubPage({ params }: PageProps<"/clubs/[id]">) {
  const { id } = await params;
  const me = await requirePlayer();
  const club = await getClub(id);
  if (!club) notFound();

  const isOperator = club.operator.id === me.id;
  const isMember = club.members.some((m) => m.id === me.id);
  const myRequest = club.requests.find((r) => r.id === me.id);

  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-heading text-2xl font-semibold tracking-tight">{club.name}</h1>
          {isOperator ? (
            <Badge>내가 운영하는 클럽</Badge>
          ) : isMember ? (
            <Badge variant="secondary">내 클럽</Badge>
          ) : myRequest ? (
            <Badge variant="outline">가입 신청 대기 중</Badge>
          ) : null}
        </div>
        <p className="text-sm text-muted-foreground">
          운영자 {club.operator.displayName} · 회원 {club.members.length}명 · {formatKoreanDate(dateOf(club.createdAt))}{" "}
          {club.createdBy.displayName} 만듦
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {!isMember && !myRequest && (
            <ActionButton
              action={requestJoin.bind(null, club.id)}
              label="가입 신청"
              pendingLabel="신청 중…"
              variant="default"
            />
          )}
          {myRequest && (
            <>
              <span className="text-sm text-muted-foreground">운영자의 승인을 기다리고 있습니다.</span>
              <ActionButton
                action={cancelJoinRequest.bind(null, club.id)}
                label="신청 취소"
                pendingLabel="취소 중…"
              />
            </>
          )}
          {isMember && !isOperator && (
            <ActionButton
              action={leaveClub.bind(null, club.id)}
              label="클럽 탈퇴"
              pendingLabel="탈퇴 중…"
              variant="destructive"
              confirm={{
                title: "클럽에서 탈퇴할까요?",
                description: `${club.name}에서 나갑니다. 다시 들어오려면 가입 신청을 하고 운영자의 승인을 받아야 합니다.`,
                confirmLabel: "탈퇴",
              }}
            />
          )}
        </div>
      </header>

      {isOperator && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-heading text-xl font-semibold">가입 신청</h2>
            <p className="text-sm text-muted-foreground">클럽 운영자만 볼 수 있습니다.</p>
          </div>
          {club.requests.length === 0 ? (
            <p className="text-sm text-muted-foreground">대기 중인 가입 신청이 없습니다.</p>
          ) : (
            <ul className="flex flex-col divide-y rounded-2xl border">
              {club.requests.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-medium">{r.displayName}</span>
                    <span className="text-sm text-muted-foreground">{formatKoreanDate(dateOf(r.requestedAt))} 신청</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <ActionButton
                      action={respondJoinRequest.bind(null, club.id, r.id, false)}
                      label="거절"
                      pendingLabel="거절 중…"
                      variant="ghost"
                    />
                    <ActionButton
                      action={respondJoinRequest.bind(null, club.id, r.id, true)}
                      label="승인"
                      pendingLabel="승인 중…"
                      variant="default"
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="flex flex-col gap-4">
        <h2 className="font-heading text-xl font-semibold">회원 {club.members.length}명</h2>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>이름</TableHead>
              <TableHead>가입일</TableHead>
              {isOperator && <TableHead className="text-right">관리</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {club.members.map((m) => {
              const memberIsOperator = m.id === club.operator.id;
              return (
                <TableRow key={m.id} data-state={m.id === me.id ? "selected" : undefined}>
                  <TableCell>
                    <span className="inline-flex items-center gap-2">
                      <span className={m.id === me.id ? "font-semibold" : undefined}>{m.displayName}</span>
                      {memberIsOperator && <Badge>운영자</Badge>}
                    </span>
                  </TableCell>
                  <TableCell className="text-muted-foreground tabular-nums">{dateOf(m.joinedAt)}</TableCell>
                  {isOperator && (
                    <TableCell className="text-right">
                      {!memberIsOperator && (
                        <span className="inline-flex flex-wrap justify-end gap-2">
                          <ActionButton
                            action={transferOperator.bind(null, club.id, m.id)}
                            label="운영자로 정하기"
                            pendingLabel="넘기는 중…"
                            confirm={{
                              title: `${m.displayName}님에게 운영자를 넘길까요?`,
                              description: `넘기면 ${m.displayName}님이 ${club.name}의 운영자가 되고, 나는 일반 회원이 됩니다. 되돌리려면 새 운영자가 다시 넘겨 주어야 합니다.`,
                              confirmLabel: "운영자 넘기기",
                            }}
                          />
                          <ActionButton
                            action={removeMember.bind(null, club.id, m.id)}
                            label="내보내기"
                            pendingLabel="내보내는 중…"
                            variant="destructive"
                            confirm={{
                              title: `${m.displayName}님을 내보낼까요?`,
                              description: "클럽 회원에서 빠집니다. 다시 들어오려면 가입 신청을 해야 합니다.",
                              confirmLabel: "내보내기",
                            }}
                          />
                        </span>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </section>
    </div>
  );
}
