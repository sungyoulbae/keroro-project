import Link from "next/link";

import { signOut } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { requirePlayer } from "@/lib/auth";

export default async function MainLayout({ children }: LayoutProps<"/">) {
  const player = await requirePlayer();

  return (
    <>
      <header className="border-b">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-5">
            <Link href="/" className="font-heading font-semibold tracking-tight">
              테니스 대회 기록
            </Link>
            <nav className="flex items-center gap-4 text-sm">
              <Link href="/" className="text-muted-foreground hover:text-foreground">
                대회
              </Link>
              <Link href="/clubs" className="text-muted-foreground hover:text-foreground">
                클럽
              </Link>
            </nav>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-muted-foreground">{player.displayName}</span>
            <form action={signOut}>
              <Button type="submit" variant="ghost" size="sm">
                로그아웃
              </Button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-4 py-8">
        {children}
      </main>
    </>
  );
}
