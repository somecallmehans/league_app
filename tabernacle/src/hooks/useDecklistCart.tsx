import { useMemo } from "react";
import { useGetAchievementsListQuery } from "../api/apiSlice";
import useScorecardAchievementOptions, {
  type ScorecardAchievementPickerOption,
} from "./useScorecardAchievementOptions";
import type { GetAchievement } from "../types/achievement_schemas";

export type DecklistCartOption = ScorecardAchievementPickerOption & {
  type_id: number | null;
};

function achievementIdForOption(option: ScorecardAchievementPickerOption) {
  return "id" in option ? option.id : option.achievement_id;
}

export function resolveAchievementTypeId(
  achievement: GetAchievement | undefined,
  byId: Record<number, GetAchievement>,
): number | null {
  if (!achievement) return null;
  if (achievement.type_id != null) return achievement.type_id;
  if (achievement.parent_id != null) {
    return byId[achievement.parent_id]?.type_id ?? null;
  }
  return null;
}

export default function useDecklistCart() {
  const { data: achievements, isLoading: achievementsLoading } =
    useGetAchievementsListQuery();
  const { options: pickerOptions, isLoading: optionsLoading } =
    useScorecardAchievementOptions();

  const loading = achievementsLoading || optionsLoading;

  const achievementsById = useMemo(() => {
    const byId: Record<number, GetAchievement> = {};
    for (const achievement of achievements ?? []) {
      byId[achievement.id] = achievement;
    }
    return byId;
  }, [achievements]);

  const pointLookup = useMemo(() => {
    if (!achievements) return {};
    const byId: Record<number, number> = {};
    for (const a of achievements) {
      byId[a.id] = a.points ?? 0;
    }
    return byId;
  }, [achievements]);

  const cartOptions = useMemo<DecklistCartOption[]>(() => {
    return pickerOptions.map((option) => ({
      ...option,
      type_id: resolveAchievementTypeId(
        achievementsById[achievementIdForOption(option)],
        achievementsById,
      ),
    }));
  }, [pickerOptions, achievementsById]);

  if (loading) {
    return { achievements: [], lookup: {} };
  }

  return { achievements: cartOptions, lookup: pointLookup };
}
