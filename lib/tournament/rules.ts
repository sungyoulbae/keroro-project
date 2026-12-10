// 대회 규칙 계산. DB나 화면에 의존하지 않는 순수 함수만 둔다.

export type Rng = () => number;

export type MatchResult = {
  team1Id: string;
  team2Id: string;
  score1: number | null;
  score2: number | null;
};

export type StandingRow = {
  teamId: string;
  rank: number;
  played: number;
  wins: number;
  losses: number;
  gamesFor: number;
  gamesAgainst: number;
  gameDiff: number;
};

export type Qualifier = { teamId: string; groupNo: number };

/** 첫 라운드 경기 목록. 두 번째 자리가 null이면 부전승이다. */
export type KnockoutPair = [string, string | null];

function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * 팀을 groupCount개 그룹(1부터 번호)에 고르게 무작위로 나눈다.
 * 모든 그룹에 두 팀 이상 들어갈 수 없으면 예외를 던진다.
 */
export function assignRandomGroups(
  teamIds: readonly string[],
  groupCount: number,
  rng: Rng = Math.random
): Record<string, number> {
  if (!Number.isInteger(groupCount) || groupCount < 1) {
    throw new Error("그룹 수는 1 이상이어야 합니다.");
  }
  if (teamIds.length < groupCount * 2) {
    throw new Error("모든 그룹에 두 팀 이상 들어갈 수 있도록 그룹 수를 줄여 주세요.");
  }
  const result: Record<string, number> = {};
  shuffle(teamIds, rng).forEach((id, i) => {
    result[id] = (i % groupCount) + 1;
  });
  return result;
}

/** 그룹 안의 모든 팀 쌍을 한 번씩 만든다. */
export function roundRobinPairs(teamIds: readonly string[]): [string, string][] {
  const pairs: [string, string][] = [];
  for (let i = 0; i < teamIds.length; i++) {
    for (let j = i + 1; j < teamIds.length; j++) {
      pairs.push([teamIds[i], teamIds[j]]);
    }
  }
  return pairs;
}

/** 1세트 게임 점수를 검증한다. 문제가 없으면 null, 있으면 안내 문구를 돌려준다. */
export function validateScore(score1: number, score2: number): string | null {
  if (!Number.isInteger(score1) || !Number.isInteger(score2)) {
    return "점수는 정수로 입력해 주세요.";
  }
  if (score1 < 0 || score2 < 0) {
    return "점수는 0 이상이어야 합니다.";
  }
  if (score1 === score2) {
    return "두 팀의 점수가 같을 수 없습니다.";
  }
  return null;
}

/**
 * 그룹 순위표를 계산한다.
 * 순서: 승수 → 득실차 → (두 팀만 같을 때) 맞대결 승자. 그래도 같으면 같은 순위.
 */
export function computeStandings(
  teamIds: readonly string[],
  matches: readonly MatchResult[]
): StandingRow[] {
  const rows = new Map<string, StandingRow>(
    teamIds.map((id) => [
      id,
      {
        teamId: id,
        rank: 0,
        played: 0,
        wins: 0,
        losses: 0,
        gamesFor: 0,
        gamesAgainst: 0,
        gameDiff: 0,
      },
    ])
  );

  const finished = matches.filter(
    (m) => m.score1 !== null && m.score2 !== null
  ) as (MatchResult & { score1: number; score2: number })[];

  for (const m of finished) {
    const r1 = rows.get(m.team1Id);
    const r2 = rows.get(m.team2Id);
    if (!r1 || !r2) continue;
    r1.played++;
    r2.played++;
    r1.gamesFor += m.score1;
    r1.gamesAgainst += m.score2;
    r2.gamesFor += m.score2;
    r2.gamesAgainst += m.score1;
    if (m.score1 > m.score2) {
      r1.wins++;
      r2.losses++;
    } else {
      r2.wins++;
      r1.losses++;
    }
  }
  for (const r of rows.values()) r.gameDiff = r.gamesFor - r.gamesAgainst;

  const headToHeadWinner = (a: string, b: string): string | null => {
    const m = finished.find(
      (x) =>
        (x.team1Id === a && x.team2Id === b) ||
        (x.team1Id === b && x.team2Id === a)
    );
    if (!m) return null;
    return m.score1 > m.score2 ? m.team1Id : m.team2Id;
  };

  // 승수·득실차가 같은 팀끼리 묶는다.
  const buckets = new Map<string, StandingRow[]>();
  for (const r of rows.values()) {
    const key = `${r.wins}:${r.gameDiff}`;
    buckets.set(key, [...(buckets.get(key) ?? []), r]);
  }
  const ordered = [...buckets.values()].sort(
    (x, y) => y[0].wins - x[0].wins || y[0].gameDiff - x[0].gameDiff
  );

  const result: StandingRow[] = [];
  let position = 1;
  for (const bucket of ordered) {
    if (bucket.length === 2) {
      const winner = headToHeadWinner(bucket[0].teamId, bucket[1].teamId);
      if (winner) {
        const [first, second] =
          winner === bucket[0].teamId ? bucket : [bucket[1], bucket[0]];
        result.push({ ...first, rank: position });
        result.push({ ...second, rank: position + 1 });
        position += 2;
        continue;
      }
    }
    const keepOrder = [...bucket].sort(
      (x, y) => teamIds.indexOf(x.teamId) - teamIds.indexOf(y.teamId)
    );
    for (const r of keepOrder) result.push({ ...r, rank: position });
    position += bucket.length;
  }
  return result;
}

/**
 * 그룹당 진출 수 perGroup에 따라 확정 진출 팀과,
 * 경계에서 같은 순위라 관리자가 골라야 하는 후보와 고를 수를 돌려준다.
 */
export function selectQualifiers(
  standings: readonly StandingRow[],
  perGroup: number
): { locked: string[]; candidates: string[]; need: number } {
  if (perGroup >= standings.length) {
    return { locked: standings.map((r) => r.teamId), candidates: [], need: 0 };
  }
  const boundaryRank = standings[perGroup - 1]?.rank;
  const locked = standings
    .filter((r) => r.rank < boundaryRank)
    .map((r) => r.teamId);
  const tied = standings
    .filter((r) => r.rank === boundaryRank)
    .map((r) => r.teamId);
  const need = perGroup - locked.length;
  if (tied.length === need) {
    return { locked: [...locked, ...tied], candidates: [], need: 0 };
  }
  return { locked, candidates: tied, need };
}

function nextPowerOfTwo(n: number) {
  let size = 1;
  while (size < n) size *= 2;
  return size;
}

/**
 * 첫 라운드 대진을 무작위로 만든다. 부전승은 앞쪽 경기부터 두고,
 * 가능하면 같은 그룹 팀끼리 첫 경기에서 만나지 않게 한다.
 */
export function buildRandomKnockout(
  qualifiers: readonly Qualifier[],
  rng: Rng = Math.random
): KnockoutPair[] {
  if (qualifiers.length < 2) {
    throw new Error("본선에는 두 팀 이상이 필요합니다.");
  }
  const size = nextPowerOfTwo(qualifiers.length);
  const matchCount = size / 2;
  const byes = size - qualifiers.length;
  const groupOf = new Map(qualifiers.map((q) => [q.teamId, q.groupNo]));

  const arrange = (order: Qualifier[]): KnockoutPair[] => {
    const ids = order.map((q) => q.teamId);
    const pairs: KnockoutPair[] = [];
    let i = 0;
    for (let m = 0; m < matchCount; m++) {
      if (m < byes) {
        pairs.push([ids[i++], null]);
      } else {
        pairs.push([ids[i++], ids[i++]]);
      }
    }
    return pairs;
  };
  const conflicts = (pairs: KnockoutPair[]) =>
    pairs.filter(([x, y]) => y !== null && groupOf.get(x) === groupOf.get(y))
      .length;

  let best = arrange(shuffle(qualifiers, rng));
  for (let attempt = 0; attempt < 200 && conflicts(best) > 0; attempt++) {
    const candidate = arrange(shuffle(qualifiers, rng));
    if (conflicts(candidate) < conflicts(best)) best = candidate;
  }
  return best;
}
