// 개발용 테스트 계정 바로 로그인. 서버 코드에서만 가져다 쓴다.
// 나중에 이 파일과 app/(auth)/test-login-*.ts(x)를 지우면 기능이 통째로 사라진다.

export type TestAccount = { email: string; name: string };

const NAMED: [string, string][] = [
  ["a", "강민수"],
  ["b", "박지원"],
  ["c", "최서연"],
  ["d", "정우진"],
  ["e", "한도윤"],
  ["f", "윤하늘"],
  ["g", "임채원"],
  ["h", "오세훈"],
];

export const TEST_ACCOUNTS: TestAccount[] = [
  ...NAMED.map(([key, name]) => ({ email: `keroro.qa.${key}@example.com`, name })),
  ...Array.from({ length: 40 }, (_, i) => {
    const n = String(i + 1).padStart(2, "0");
    return { email: `keroro.qa.p${n}@example.com`, name: `선수${n}` };
  }),
];

// 목록을 여는 비밀번호(사용자 결정). 잊지 않도록 패널에 안내 문구로도 보여 준다.
export const GATE_PASSWORD = "1234qwer";

/**
 * 로컬 개발 서버(next dev)에서는 항상 켠다.
 * 배포된 사이트에서는 환경 변수 ENABLE_TEST_LOGIN=true를 넣었을 때만 켠다.
 */
export function testLoginEnabled(): boolean {
  return process.env.NODE_ENV === "development" || process.env.ENABLE_TEST_LOGIN === "true";
}

export function isGateOpen(input: string): boolean {
  return input === GATE_PASSWORD;
}

/** 테스트 계정들의 공통 비밀번호. 공개 저장소라 코드에 두지 않고 환경 변수(.env.local 또는 Vercel)에서 읽는다. */
export function testAccountPassword(): string | null {
  return process.env.TEST_ACCOUNT_PASSWORD || null;
}
