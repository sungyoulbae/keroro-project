import { expect, test } from "@playwright/test";

test("로그인하지 않으면 로그인 화면으로 보낸다", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveURL(/\/login$/);
  await expect(page).toHaveTitle("테니스 대회 기록");
  await expect(page.getByText("로그인", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "가입하기" })).toBeVisible();
});
