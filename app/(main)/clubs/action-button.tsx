"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { ActionState } from "@/lib/actions/result";

type Props = {
  /** 인자를 미리 묶어 둔 서버 함수 */
  action: () => Promise<ActionState>;
  label: string;
  pendingLabel: string;
  variant?: "default" | "outline" | "ghost" | "destructive" | "secondary";
  /** 되돌리기 어려운 일은 대화상자로 한 번 더 묻는다. */
  confirm?: { title: string; description: string; confirmLabel: string };
};

export function ActionButton({ action, label, pendingLabel, variant = "outline", confirm }: Props) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const run = () =>
    startTransition(async () => {
      const result = await action();
      setError(result.error);
      if (!result.error) setOpen(false);
    });

  if (!confirm) {
    return (
      <span className="inline-flex flex-wrap items-center justify-end gap-2">
        {error && <span className="text-sm text-destructive">{error}</span>}
        <Button size="sm" variant={variant} disabled={pending} onClick={run}>
          {pending ? pendingLabel : label}
        </Button>
      </span>
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setError(null);
      }}
    >
      <DialogTrigger render={<Button size="sm" variant={variant} />}>{label}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{confirm.title}</DialogTitle>
          <DialogDescription>{confirm.description}</DialogDescription>
        </DialogHeader>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>취소</DialogClose>
          <Button variant={variant === "destructive" ? "destructive" : "default"} disabled={pending} onClick={run}>
            {pending ? pendingLabel : confirm.confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
