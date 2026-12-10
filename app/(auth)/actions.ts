"use server";

import { redirect } from "next/navigation";

import { errorMessage, type ActionState } from "@/lib/actions/result";
import { createClient } from "@/lib/supabase/server";

export async function signUp(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const displayName = String(formData.get("displayName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!displayName) return { error: "표시 이름을 입력해 주세요." };
  if (displayName.length > 30) return { error: "표시 이름은 30자 이하로 정해 주세요." };
  if (!email || !password) return { error: "이메일과 비밀번호를 입력해 주세요." };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: displayName } },
  });
  if (error) return { error: errorMessage(error) };
  if (!data.session) {
    return { error: "가입 확인 메일을 보냈습니다. 메일의 링크를 누른 뒤 로그인해 주세요." };
  }
  redirect("/");
}

export async function signIn(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "이메일과 비밀번호를 입력해 주세요." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: errorMessage(error) };
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
