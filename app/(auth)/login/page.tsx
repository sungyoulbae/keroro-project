import { signIn } from "@/app/(auth)/actions";
import { AuthForm } from "@/app/(auth)/auth-form";
import { TestLoginPanel } from "@/app/(auth)/test-login-panel";
import { GATE_PASSWORD, testLoginEnabled } from "@/lib/dev/test-accounts";

export default function LoginPage() {
  return (
    <>
      <AuthForm mode="login" action={signIn} />
      {testLoginEnabled() && <TestLoginPanel gateHint={GATE_PASSWORD} />}
    </>
  );
}
