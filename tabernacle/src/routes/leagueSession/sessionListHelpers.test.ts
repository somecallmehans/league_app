import { describe, expect, it } from "vitest";

import {
  defaultCreateDate,
  excludeSessionFromMonths,
  findFeaturedSession,
  findSessionByDate,
  getThisOrNextDateForDay,
  sessionStatus,
} from "./sessionListHelpers";
import type { Session } from "../../types/session_schemas";

function session(overrides: Partial<Session> & Pick<Session, "id">): Session {
  return {
    created_at: "2026-12-01T00:00:00Z",
    closed: false,
    month_year: "12-26",
    rounds: [
      { id: overrides.id * 10 + 1, round_number: 1, completed: false, started: false },
      { id: overrides.id * 10 + 2, round_number: 2, completed: false, started: false },
    ],
    deleted: false,
    session_date: "2026-12-23",
    ...overrides,
  };
}

describe("session list helpers", () => {
  it("keeps today when today is the league day", () => {
    const wednesday = new Date(2026, 11, 23);
    expect(getThisOrNextDateForDay(3, wednesday).getDate()).toBe(23);
  });

  it("moves to the next league day after today has passed it", () => {
    const thursday = new Date(2026, 11, 24);
    const next = getThisOrNextDateForDay(3, thursday);
    expect(next.getFullYear()).toBe(2026);
    expect(next.getMonth()).toBe(11);
    expect(next.getDate()).toBe(30);
  });

  it("features today's session ahead of a later league day", () => {
    const sessions = [
      session({ id: 2, session_date: "2026-12-30" }),
      session({ id: 1, session_date: "2026-12-23" }),
    ];
    const featured = findFeaturedSession(sessions, new Date(2026, 11, 23), 3);
    expect(featured?.id).toBe(1);
  });

  it("features the next league day when today has no session", () => {
    const sessions = [session({ id: 4, session_date: "2026-12-30" })];
    const featured = findFeaturedSession(sessions, new Date(2026, 11, 24), 3);
    expect(featured?.id).toBe(4);
  });

  it("labels round progress from started and completed", () => {
    const today = new Date(2026, 11, 23);
    expect(
      sessionStatus(
        session({
          id: 1,
          rounds: [
            { id: 11, round_number: 1, started: true, completed: false },
            { id: 12, round_number: 2, started: false, completed: false },
          ],
        }),
        today,
      ),
    ).toBe("Round 1 open");
    expect(
      sessionStatus(
        session({
          id: 1,
          rounds: [
            { id: 11, round_number: 1, started: true, completed: true },
            { id: 12, round_number: 2, started: false, completed: false },
          ],
        }),
        today,
      ),
    ).toBe("Round 2 open");
    expect(
      sessionStatus(
        session({
          id: 1,
          closed: true,
          rounds: [
            { id: 11, round_number: 1, started: true, completed: true },
            { id: 12, round_number: 2, started: true, completed: true },
          ],
        }),
        today,
      ),
    ).toBe("Completed");
  });

  it("marks a future unstarted session as upcoming", () => {
    expect(
      sessionStatus(
        session({ id: 8, session_date: "2026-12-30" }),
        new Date(2026, 11, 23),
      ),
    ).toBe("Upcoming");
  });

  it("defaults create to the following league day when that date already exists", () => {
    const sessions = [session({ id: 1, session_date: "2026-12-23" })];
    const next = defaultCreateDate(sessions, 3, new Date(2026, 11, 23));
    expect(next.getDate()).toBe(30);
  });

  it("finds the newest session when a date was created twice", () => {
    const sessions = [
      session({ id: 3, session_date: "2026-12-23" }),
      session({ id: 9, session_date: "2026-12-23" }),
    ];
    expect(findSessionByDate(sessions, "2026-12-23")?.id).toBe(9);
  });

  it("drops a featured session from the month list", () => {
    const remaining = excludeSessionFromMonths(
      {
        "12-26": [
          session({ id: 1, session_date: "2026-12-23" }),
          session({ id: 2, session_date: "2026-12-16" }),
        ],
      },
      1,
    );
    expect(remaining["12-26"].map((item) => item.id)).toEqual([2]);
  });
});
