import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import type { FetchBaseQueryError } from "@reduxjs/toolkit/query";

import { toast } from "react-toastify";

import auth, { getTokenRaw, isTokenExpired } from "../helpers/authHelpers";
import getRoutes from "./getRoutes";
import postRoutes from "./postRoutes";
import authRoutes from "./authRoutes";
import { BaseBQ } from "./baseApiTypes";
import { getStoreSlug } from "../helpers/helpers";

const storeSlug = getStoreSlug();

const urlResolver = () => {
  const slug = getStoreSlug();
  if (slug) return `${import.meta.env.VITE_API_URL}/s/${storeSlug}/`;
  return import.meta.env.VITE_API_URL;
};

const baseQuery = fetchBaseQuery({
  baseUrl: urlResolver(),
  credentials: "include",
  prepareHeaders: (headers) => {
    const token = getTokenRaw();
    // Expired access tokens cause JWT auth to 401 even on public endpoints.
    if (token && !isTokenExpired(token)) {
      headers.set("authorization", `Bearer ${token}`);
    }
    return headers;
  },
});

const refreshBaseQuery = fetchBaseQuery({
  baseUrl: urlResolver(),
  credentials: "include",
});

type MaybeRTKQError = FetchBaseQueryError | { error: string } | unknown;

export function getErrorMessage(err: MaybeRTKQError): string {
  if (!err) return "Unknown error";
  if (
    typeof err === "object" &&
    err !== null &&
    "error" in err &&
    typeof (err as any).error === "string"
  ) {
    return (err as any).error;
  }

  if (typeof err === "object" && err !== null && "data" in err) {
    const data = (err as any).data;

    if (typeof data === "string") return data;

    if (data?.detail) return data.detail;
    if (Array.isArray(data?.problems) && data.problems.length > 0) {
      return data.problems.join(" ");
    }
    if (data?.message) return data.message;

    if (data?.errors) {
      try {
        return JSON.stringify(data.errors);
      } catch {
        return "Request failed with validation errors.";
      }
    }

    try {
      return JSON.stringify(data);
    } catch {
      return "Request failed.";
    }
  }

  return "Unknown error";
}

let refreshInFlight: Promise<boolean> | null = null;
let sessionExpiryToastShown = false;

const shouldSkipRefresh = (extraOptions: unknown) =>
  typeof extraOptions === "object" &&
  extraOptions !== null &&
  "skipRefresh" in extraOptions &&
  !!(extraOptions as { skipRefresh?: boolean }).skipRefresh;

const notifySessionExpired = () => {
  if (sessionExpiryToastShown) return;
  sessionExpiryToastShown = true;
  toast.error("Your session has expired. Please log in again.");
  window.setTimeout(() => {
    sessionExpiryToastShown = false;
  }, 4000);
};

const refreshAccessToken = async (
  api: Parameters<BaseBQ>[1],
  extraOptions: Parameters<BaseBQ>[2],
): Promise<boolean> => {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const refresh = auth.getRefreshToken();
    if (!refresh || isTokenExpired(refresh)) {
      return false;
    }

    const refreshResult = await refreshBaseQuery(
      {
        url: "api/token/refresh/",
        method: "POST",
        body: { refresh },
      },
      api,
      extraOptions,
    );

    const access = (refreshResult.data as { access?: string } | undefined)
      ?.access;
    if (!access) return false;

    auth.setToken(access, refresh);
    return true;
  })().finally(() => {
    refreshInFlight = null;
  });

  return refreshInFlight;
};

const endSession = (api: Parameters<BaseBQ>[1]) => {
  const hadSession = !!(getTokenRaw() || auth.getRefreshToken());
  auth.removeToken();
  api.dispatch({ type: "auth/logout" });
  if (hadSession) notifySessionExpired();
};

const baseQueryWithReauth: BaseBQ = async (args, api, extraOptions) => {
  const skipRefresh = shouldSkipRefresh(extraOptions);

  if (
    !skipRefresh &&
    auth.getRefreshToken() &&
    (!getTokenRaw() || isTokenExpired(getTokenRaw()))
  ) {
    const refreshed = await refreshAccessToken(api, extraOptions);
    if (!refreshed) {
      endSession(api);
    }
  }

  let result = await baseQuery(args, api, extraOptions);

  if (result.error?.status === 401 && !skipRefresh) {
    const refreshed = await refreshAccessToken(api, extraOptions);
    if (refreshed) {
      result = await baseQuery(args, api, extraOptions);
    } else {
      endSession(api);
    }
  }

  if (result?.error) {
    const isHandledAuthFailure =
      result.error.status === 401 && !skipRefresh && !auth.hasUsableSession();
    if (!isHandledAuthFailure) {
      toast.error(getErrorMessage(result.error));
    }
  }

  return result;
};

export const apiSlice = createApi({
  reducerPath: "api",
  baseQuery: baseQueryWithReauth,
  tagTypes: [
    "Sessions",
    "Pods",
    "Participants",
    "Aversions",
    "Achievements",
    "Earned",
    "PodsAchievements",
    "Rounds",
    "SignedIn",
    "Configs",
    "Scoresheet",
    "Decklists",
    "PersonalDecklists",
    "AdminDecklists",
  ] as const,
  endpoints: (builder) => ({
    ...getRoutes(builder),
    ...postRoutes(builder),
    ...authRoutes(builder),
  }),
});

export const {
  // GETS
  useGetAchievementsQuery,
  useGetAllSessionsQuery,
  useGetParticipantsQuery,
  useGetParticipantAversionsQuery,
  useGetPodsQuery,
  useGetAllColorsQuery,
  useGetLeaderboardQuery,
  useGetUniqueMonthsQuery,
  useGetMetricsQuery,
  // useGetPodsAchievementsQuery,
  useGetAchievementRoundQuery,
  useGetRoundsByMonthQuery,
  useGetIndividualMetricsQuery,
  useGetCommandersQuery,
  useGetRoundParticipantsQuery,
  useGetAllRoundsQuery,
  useGetParticipantPodsQuery,
  useGetAchievementsListQuery,
  useGetAchievementRaritiesQuery,
  useGetMostEarnedAchievementsQuery,
  useGetScorecardAchievementOptionsQuery,
  useGetScalableTermsQuery,
  useGetScalableTermTypesQuery,
  // Not currently in use but will be needed
  // when we add the crud for this
  useGetAchievementTypesQuery,
  useGetLeagueWinnersQuery,
  useGetLeagueWinnerQuery,
  useGetSigninsQuery,
  useGetAllConfigsQuery,
  useGetParticipantBadgesQuery,
  useGetPodParticipantsQuery,
  useGetScoresheetsQuery,
  useGetRoundsBySessionQuery,
  useGetDecklistSubmittersQuery,
  useGetDecklistsQuery,
  useGetDecklistQuery,
  useLazyGetDecklistQuery,
  useVerifyDecklistSessionQuery,
  useGetParticipantDecklistsQuery,
  useGetDecklistByIdQuery,
  useGetAdminDecklistsQuery,
  useGetAdminDecklistByIdQuery,
  useGetStoreQuery,
  useGetStoresQuery,

  // POSTS
  usePostCreateSessionMutation,
  usePostBeginRoundMutation,
  usePostUpsertParticipantMutation,
  usePostParticipantAversionMutation,
  useDeleteAversionMutation,
  usePostUpsertAchievementsMutation,
  usePostInsertCommandersMutation,
  usePostUpsertParticipantAchievementMutation,
  usePostSignupMutation,
  useUpdateConfigMutation,
  useDeleteLobbySignInMutation,
  usePostLobbySignInMutation,
  usePostPodParticipantMutation,
  useSavePodEditorMutation,
  useDeletePodParticipantMutation,
  useDeleteSessionMutation,
  useInsertScoresheetMutation,
  useUpdateScoresheetMutation,
  usePostDecklistMutation,
  useExchangeTokensMutation,
  useUpdateDecklistMutation,
  useAdminUpdateDecklistMutation,
  useUpsertScalableTermMutation,
  useCreateScalableTermTypeMutation,

  // AUTH
  useLoginMutation,
  useRefreshMutation,
  useChangePasswordMutation,
} = apiSlice;
