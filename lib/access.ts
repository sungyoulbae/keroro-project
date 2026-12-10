// 로그인하지 않아도 볼 수 있는 화면: 메인 화면과 대회 상세. 나머지는 로그인이 필요하다.
const TOURNAMENT_DETAIL = /^\/tournaments\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/?$/i;

export function isPublicPath(path: string): boolean {
  return path === "/" || TOURNAMENT_DETAIL.test(path);
}
