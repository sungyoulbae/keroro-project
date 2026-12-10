export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-16">
      <p className="font-heading text-lg font-semibold tracking-tight">테니스 대회 기록</p>
      {children}
    </main>
  );
}
