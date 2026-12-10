import { expect, test } from "vitest";

import { isPublicPath } from "@/lib/access";

test("메인 화면과 대회 상세만 로그인 없이 볼 수 있다", () => {
  expect(isPublicPath("/")).toBe(true);
  expect(isPublicPath("/tournaments/7c731321-8428-4bc6-b063-6f6e3e9be2f4")).toBe(true);
  expect(isPublicPath("/tournaments/new")).toBe(false);
  expect(isPublicPath("/clubs")).toBe(false);
  expect(isPublicPath("/clubs/76fea127-6ba9-4e01-b0f9-c6ae0b0f386b")).toBe(false);
  expect(isPublicPath("/tournaments/7c731321-8428-4bc6-b063-6f6e3e9be2f4/edit")).toBe(false);
});
