import { expect, test } from "@playwright/test";

test("로그인하지 않아도 첫 화면은 대회 달력이고, 머리글에서 로그인 화면으로 갈 수 있다", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("테니스 대회 기록");
  await expect(page.getByRole("heading", { name: "대회 달력" })).toBeVisible();

  await page.getByRole("banner").getByRole("link", { name: "로그인" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("link", { name: "가입하기" })).toBeVisible();
});

test("로그인이 필요한 화면은 로그인 화면으로 보낸다", async ({ page }) => {
  await page.goto("/clubs");
  await expect(page).toHaveURL(/\/login$/);

  await page.goto("/tournaments/new");
  await expect(page).toHaveURL(/\/login$/);
});
