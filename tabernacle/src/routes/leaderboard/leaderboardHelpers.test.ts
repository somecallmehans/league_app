import { describe, expect, it } from "vitest";
import { currentLeaders } from "./leaderboardHelpers";

describe("currentLeaders", () => {
  it("keeps every participant whose rank is 5 or better", () => {
    const leaderboard = [
      { id: 1, name: "A", total_points: 30, rank: 1 },
      { id: 2, name: "B", total_points: 30, rank: 1 },
      { id: 3, name: "C", total_points: 20, rank: 3 },
      { id: 4, name: "D", total_points: 18, rank: 4 },
      { id: 5, name: "E", total_points: 10, rank: 5 },
      { id: 6, name: "F", total_points: 10, rank: 5 },
      { id: 7, name: "G", total_points: 4, rank: 7 },
    ];

    expect(currentLeaders(leaderboard)).toEqual([
      { id: 1, name: "A", total_points: 30, rank: 1 },
      { id: 2, name: "B", total_points: 30, rank: 1 },
      { id: 3, name: "C", total_points: 20, rank: 3 },
      { id: 4, name: "D", total_points: 18, rank: 4 },
      { id: 5, name: "E", total_points: 10, rank: 5 },
      { id: 6, name: "F", total_points: 10, rank: 5 },
    ]);
  });
});
