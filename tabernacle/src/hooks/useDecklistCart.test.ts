import { describe, expect, it } from "vitest";

import { resolveAchievementTypeId } from "./useDecklistCart";
import type { GetAchievement } from "../types/achievement_schemas";

const parent: GetAchievement = {
  id: 10,
  name: "Parent",
  full_name: "Parent",
  type_id: 3,
};

const child: GetAchievement = {
  id: 11,
  name: "Child",
  full_name: "Parent Child",
  parent_id: 10,
  type_id: null,
};

describe("resolveAchievementTypeId", () => {
  it("uses the achievement type when present", () => {
    expect(resolveAchievementTypeId(parent, { 10: parent })).toBe(3);
  });

  it("falls back to the parent type for child achievements", () => {
    expect(resolveAchievementTypeId(child, { 10: parent, 11: child })).toBe(3);
  });
});
