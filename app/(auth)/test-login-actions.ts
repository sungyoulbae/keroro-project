"use server";

import { redirect } from "next/navigation";

import { errorMessage } from "@/lib/actions/result";
import {
  isGateOpen,
  TEST_ACCOUNTS,
  testAccountPassword,
  testLoginEnabled,
  type TestAccount,
} from "@/lib/dev/test-accounts";
import { createClient } from "@/lib/supabase/server";

export type RevealState = { error: string | null; gate: string | null; accounts: TestAccount[] };


/** 목록 비밀번호가 맞을 때만 테스트 계정 목록을 돌려준다. */
export async function revealTestAccounts(_prev: RevealState, formData: FormData): Promise<RevealState> {
  if (!testLoginEnabled()) return { error: "테스트 로그인이 꺼져 있습니다.", gate: null, accounts: [] };
  const gate = String(formData.get("gate") ?? "");
  if (!isGateOpen(gate)) return { error: "비밀번호가 맞지 않습니다.", gate: null, accounts: [] };
  return { error: null, gate, accounts: TEST_ACCOUNTS };
}

/** 고른 테스트 계정으로 로그인한다. 목록 비밀번호를 다시 확인한다. */
export async function signInAsTestAccount(
  _prev: { error: string | null },
  formData: FormData
): Promise<{ error: string | null }> {
  if (!testLoginEnabled()) return { error: "테스트 로그인이 꺼져 있습니다." };
  if (!isGateOpen(String(formData.get("gate") ?? ""))) return { error: "비밀번호가 맞지 않습니다." };
  const email = String(formData.get("email") ?? "");
  if (!TEST_ACCOUNTS.some((a) => a.email === email)) return { error: "테스트 계정이 아닙니다." };
  const password = testAccountPassword();
  if (!password) return { error: "TEST_ACCOUNT_PASSWORD 환경 변수가 없습니다. .env.local이나 Vercel 환경 변수에 넣어 주세요." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: errorMessage(error) };
  redirect("/");
}
