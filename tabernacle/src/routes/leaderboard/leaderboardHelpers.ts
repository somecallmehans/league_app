type RankedRow = {
  rank: number;
};

export function currentLeaders<T extends RankedRow>(leaderboard: T[]): T[] {
  return leaderboard.filter((row) => row.rank <= 5);
}
