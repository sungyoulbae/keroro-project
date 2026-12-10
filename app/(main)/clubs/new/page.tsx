import Link from "next/link";

import { CreateClubForm } from "@/app/(main)/clubs/new/create-club-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requirePlayer } from "@/lib/auth";
import { getOperatingClubId, listClubs } from "@/lib/club/queries";

export default async function NewClubPage() {
  const me = await requirePlayer();
  const operatingId = await getOperatingClubId(me.id);
  const operating = operatingId ? (await listClubs()).find((c) => c.id === operatingId) : undefined;

  return (
    <div className="flex max-w-xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">클럽 만들기</h1>
        <p className="text-sm text-muted-foreground">
          만든 사람이 클럽 운영자가 됩니다. 한 사람은 동시에 한 클럽만 운영할 수 있습니다.
        </p>
      </div>
      {operatingId ? (
        <Alert>
          <AlertTitle>이미 운영 중인 클럽이 있습니다</AlertTitle>
          <AlertDescription>
            <Link href={`/clubs/${operatingId}`} className="font-medium underline underline-offset-4">
              {operating?.name ?? "내 클럽"}
            </Link>
            의 운영자를 다른 회원에게 넘기면 새 클럽을 만들 수 있습니다.
          </AlertDescription>
        </Alert>
      ) : (
        <CreateClubForm />
      )}
    </div>
  );
}
