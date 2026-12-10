// 클럽 이름 규칙. DB의 clubs.region 검사, private.create_club과 같은 값을 쓴다.

/** 경기도 31개 시·군. '시'와 '군'을 뺀 이름, 가나다순. */
export const GYEONGGI_REGIONS = [
  "가평", "고양", "과천", "광명", "광주", "구리", "군포", "김포", "남양주", "동두천",
  "부천", "성남", "수원", "시흥", "안산", "안성", "안양", "양주", "양평", "여주",
  "연천", "오산", "용인", "의왕", "의정부", "이천", "파주", "평택", "포천", "하남", "화성",
] as const;

export type GyeonggiRegion = (typeof GYEONGGI_REGIONS)[number];

export function isGyeonggiRegion(value: string): value is GyeonggiRegion {
  return (GYEONGGI_REGIONS as readonly string[]).includes(value);
}

export function clubName(region: string, shortName: string): string {
  return `${region}_${shortName.trim()}_Club`;
}

/** 클럽 이름 부분의 문제를 돌려준다. 문제가 없으면 null. */
export function validateShortName(shortName: string): string | null {
  const name = shortName.trim();
  if (name.length === 0) return "클럽 이름을 입력해 주세요.";
  if ([...name].length > 20) return "클럽 이름은 20자 이하로 정해 주세요.";
  if (name.includes("_")) return "클럽 이름에는 밑줄(_)을 쓸 수 없습니다.";
  return null;
}
