// 서버 함수가 폼에 돌려주는 결과
export type ActionState = { error: string | null; message?: string | null };

export const initialActionState: ActionState = { error: null };

// Supabase/Postgres 오류를 화면에 보여 줄 문구로 바꾼다.
export function errorMessage(error: unknown): string {
  if (error && typeof error === "object") {
    const e = error as { code?: string; message?: string };
    const byCode: Record<string, string> = {
      invalid_credentials: "이메일 또는 비밀번호가 맞지 않습니다.",
      user_already_exists: "이미 가입된 이메일입니다.",
      email_exists: "이미 가입된 이메일입니다.",
      weak_password: "비밀번호는 6자 이상으로 정해 주세요.",
      email_address_invalid: "이메일 형식이 올바르지 않습니다.",
      validation_failed: "입력한 값을 다시 확인해 주세요.",
      over_email_send_rate_limit: "잠시 후 다시 시도해 주세요.",
      over_request_rate_limit: "잠시 후 다시 시도해 주세요.",
      "23505": "이미 이 대회에 신청한 플레이어가 있습니다.",
    };
    if (e.code && byCode[e.code]) return byCode[e.code];
    // DB 함수가 raise한 안내 문구(P0001)는 그대로 보여 준다.
    if (e.code === "P0001" && e.message) return e.message;
  }
  return "요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.";
}
