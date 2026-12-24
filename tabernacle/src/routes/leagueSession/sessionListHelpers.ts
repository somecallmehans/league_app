import { formatToYYYYDDMM, localDateFromISO } from "../../helpers/dateHelpers";
import type { Session, SessionObjectResponse } from "../../types/session_schemas";
import type { Round } from "../../types/round_schemas";

export const DAY_NAME_TO_NUMBER: Record<string, number> = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
};

export type SessionStatus =
  | "Upcoming"
  | "Round 1 open"
  | "Round 2 open"
  | "Completed"
  | "Not started";

export function dayNumberFromName(dayName: string): number | null {
  if (!dayName) return null;
  return DAY_NAME_TO_NUMBER[dayName] ?? null;
}

export function getThisOrNextDateForDay(
  targetDayNumber: number,
  from: Date = new Date(),
): Date {
  const currentDay = from.getDay();
  let daysUntil = targetDayNumber - currentDay;
  if (daysUntil < 0) daysUntil += 7;
  const next = new Date(from);
  next.setHours(0, 0, 0, 0);
  next.setDate(from.getDate() + daysUntil);
  return next;
}

export function flattenSessions(
  sessions: SessionObjectResponse | null | undefined,
): Session[] {
  if (!sessions) return [];
  return Object.values(sessions).flat();
}

export function findSessionByDate(
  sessions: Session[],
  sessionDate: string,
): Session | null {
  const matches = sessions.filter(
    (session) => session.session_date === sessionDate,
  );
  if (matches.length === 0) return null;
  return matches.reduce((latest, session) =>
    session.id > latest.id ? session : latest,
  );
}

export function findFeaturedSession(
  sessions: Session[],
  today: Date = new Date(),
  leagueDayNumber: number | null = null,
): Session | null {
  const todayIso = formatToYYYYDDMM(today);
  const todaySession = findSessionByDate(sessions, todayIso);
  if (todaySession) return todaySession;

  if (leagueDayNumber === null) return null;

  const nextLeagueDate = formatToYYYYDDMM(
    getThisOrNextDateForDay(leagueDayNumber, today),
  );
  return findSessionByDate(sessions, nextLeagueDate);
}

export function excludeSessionFromMonths(
  sessions: SessionObjectResponse,
  sessionId: number,
): SessionObjectResponse {
  const next: SessionObjectResponse = {};
  for (const [monthYear, sessionList] of Object.entries(sessions)) {
    const remaining = sessionList.filter((session) => session.id !== sessionId);
    if (remaining.length > 0) next[monthYear] = remaining;
  }
  return next;
}

function liveRounds(rounds: Round[] | undefined): Round[] {
  return (rounds ?? []).filter((round) => round.deleted !== true);
}

function roundByNumber(rounds: Round[], roundNumber: 1 | 2): Round | undefined {
  return rounds.find((round) => round.round_number === roundNumber);
}

export function sessionStatus(
  session: Pick<Session, "session_date" | "rounds" | "closed">,
  today: Date = new Date(),
): SessionStatus {
  const rounds = liveRounds(session.rounds);
  const roundOne = roundByNumber(rounds, 1);
  const roundTwo = roundByNumber(rounds, 2);

  if (session.closed || (roundOne?.completed && roundTwo?.completed)) {
    return "Completed";
  }
  if (roundTwo?.started || roundOne?.completed) {
    return "Round 2 open";
  }
  if (roundOne?.started) {
    return "Round 1 open";
  }

  const sessionDate = session.session_date
    ? localDateFromISO(session.session_date)
    : null;
  if (sessionDate) {
    const todayStart = new Date(today);
    todayStart.setHours(0, 0, 0, 0);
    if (sessionDate < todayStart) return "Not started";
  }

  return "Upcoming";
}

export function defaultCreateDate(
  sessions: Session[],
  leagueDayNumber: number | null,
  today: Date = new Date(),
): Date {
  const start =
    leagueDayNumber === null
      ? new Date(today)
      : getThisOrNextDateForDay(leagueDayNumber, today);
  start.setHours(0, 0, 0, 0);

  if (!findSessionByDate(sessions, formatToYYYYDDMM(start))) {
    return start;
  }

  const followingWeek = new Date(start);
  followingWeek.setDate(start.getDate() + 7);
  return followingWeek;
}
