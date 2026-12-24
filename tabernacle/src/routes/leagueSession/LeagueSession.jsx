import React, { useState, useEffect, useMemo } from "react";
import DatePicker from "react-datepicker";
import { Route, Routes, Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";

import "react-datepicker/dist/react-datepicker.css";

import RoundPage from "./RoundPage";
import SessionLobbyPage from "./SessionLobbyPage";
import ScorecardPage from "./ScorecardPage";
import PodEditorPage from "./PodEditorPage";
import LoadingSpinner from "../../components/LoadingSpinner";
import StandardButton from "../../components/Button";
import {
  useGetAllConfigsQuery,
  useGetAllSessionsQuery,
  usePostCreateSessionMutation,
} from "../../api/apiSlice";
import {
  formatMonthYear,
  formatSessionDate,
  formatSessionDateFromDate,
  formatToYYYYDDMM,
} from "../../helpers/dateHelpers";
import PageTitle from "../../components/PageTitle";
import Modal from "../../components/Modal";
import { sessionLobbyPath } from "./sessionRoundTab";
import {
  dayNumberFromName,
  defaultCreateDate,
  excludeSessionFromMonths,
  findFeaturedSession,
  findSessionByDate,
  flattenSessions,
  sessionStatus,
} from "./sessionListHelpers";

const SESSION_MONTH_PAGE_SIZE = 6;

const STATUS_STYLES = {
  Upcoming: "bg-slate-100 text-slate-700",
  "Round 1 open": "bg-sky-100 text-sky-800",
  "Round 2 open": "bg-sky-100 text-sky-800",
  Completed: "bg-emerald-100 text-emerald-800",
  "Not started": "bg-amber-100 text-amber-800",
};

function StatusChip({ status }) {
  return (
    <span
      className={`inline-flex w-fit self-start rounded px-2 py-0.5 text-xs font-semibold ${
        STATUS_STYLES[status] ?? STATUS_STYLES.Upcoming
      }`}
    >
      {status}
    </span>
  );
}

function SessionSummary({ session, featured = false }) {
  const status = sessionStatus(session);
  const dateLabel = formatSessionDate(session.session_date);

  return (
    <Link
      to={sessionLobbyPath(session.id)}
      className={
        featured
          ? "flex items-center justify-between gap-3 rounded-md px-1 py-2 hover:bg-slate-50"
          : "flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.06),0_6px_14px_rgba(15,23,42,0.10)] transition hover:border-slate-300 hover:shadow-[0_2px_4px_rgba(15,23,42,0.08),0_10px_18px_rgba(15,23,42,0.12)]"
      }
    >
      <div className="flex min-w-0 flex-col gap-1">
        <div
          className={
            featured
              ? "text-lg md:text-xl font-semibold"
              : "text-sm md:text-base"
          }
        >
          {dateLabel}
        </div>
        <StatusChip status={status} />
      </div>
      <span className="shrink-0 text-sm font-medium text-sky-700">Open</span>
    </Link>
  );
}

function FeaturedSessionCard({ session }) {
  const todayIso = formatToYYYYDDMM(new Date());
  const heading = session.session_date === todayIso ? "Today" : "Next Session";

  return (
    <div className="w-full bg-white p-4 mb-4 rounded-lg border border-sky-200 shadow-[0_2px_8px_rgba(15,23,42,0.08)]">
      <div className="text-xs font-semibold uppercase tracking-wide text-sky-700 mb-1">
        {heading}
      </div>
      <SessionSummary session={session} featured />
    </div>
  );
}

function SessionMonthList({
  sessions,
  canLoadMore,
  sessionsFetching,
  onLoadMore,
}) {
  const sessionKeys = Object.keys(sessions ?? {});

  return (
    <>
      {sessionKeys.map((month_year) => {
        const sessionList = sessions[month_year];

        return (
          <div
            className="w-full bg-slate-50 p-4 mb-4 rounded-lg border border-slate-200 shadow-[0_2px_8px_rgba(15,23,42,0.08)]"
            key={month_year}
          >
            <div className="text-base md:text-lg mb-3 font-semibold text-slate-700">
              {formatMonthYear(month_year)} Season
            </div>
            <div className="flex flex-col gap-3">
              {sessionList.map((session) => (
                <SessionSummary session={session} key={session.id} />
              ))}
            </div>
          </div>
        );
      })}
      {canLoadMore ? (
        <div className="flex justify-center mb-4">
          <StandardButton
            title={sessionsFetching ? "Loading..." : "Load more"}
            action={onLoadMore}
            disabled={sessionsFetching}
          />
        </div>
      ) : null}
    </>
  );
}

function LeagueManagementPage() {
  const navigate = useNavigate();
  const { data: configs, isLoading: configsLoading } = useGetAllConfigsQuery();
  const roundDay = configs?.byKey?.round_day?.value ?? "";
  const allowedDayNumber = useMemo(
    () => dayNumberFromName(roundDay),
    [roundDay],
  );

  const [monthCount, setMonthCount] = useState(SESSION_MONTH_PAGE_SIZE);
  const {
    data: sessions,
    isLoading: sessionsLoading,
    isFetching: sessionsFetching,
    isError: sessionsError,
    refetch: refetchSessions,
  } = useGetAllSessionsQuery(monthCount);
  const [loadedSessions, setLoadedSessions] = useState(null);

  useEffect(() => {
    if (sessions) setLoadedSessions(sessions);
  }, [sessions]);

  const visibleSessions = loadedSessions ?? sessions;
  const sessionList = flattenSessions(visibleSessions);
  const featuredSession = findFeaturedSession(
    sessionList,
    new Date(),
    allowedDayNumber,
  );
  const listedSessions = featuredSession
    ? excludeSessionFromMonths(visibleSessions ?? {}, featuredSession.id)
    : visibleSessions;

  const [isOpen, setIsOpen] = useState(false);
  const [startDate, setStartDate] = useState(new Date());
  const [allowAnyDay, setAllowAnyDay] = useState(false);
  const [postCreateSession, { isLoading: isCreating }] =
    usePostCreateSessionMutation();

  const selectedDateIso = formatToYYYYDDMM(startDate);
  const existingSession = findSessionByDate(sessionList, selectedDateIso);
  const selectedDateLabel = formatSessionDateFromDate(startDate);

  const openCreateModal = () => {
    setAllowAnyDay(false);
    setStartDate(defaultCreateDate(sessionList, allowedDayNumber));
    setIsOpen(true);
  };

  const closeCreateModal = () => {
    if (isCreating) return;
    setIsOpen(false);
  };

  const toggleAnyDay = () => {
    setAllowAnyDay((current) => {
      const next = !current;
      if (
        !next &&
        allowedDayNumber !== null &&
        startDate.getDay() !== allowedDayNumber
      ) {
        setStartDate(defaultCreateDate(sessionList, allowedDayNumber));
      }
      return next;
    });
  };

  const filterDate = useMemo(() => {
    if (allowAnyDay || allowedDayNumber === null) return () => true;
    return (date) => date.getDay() === allowedDayNumber;
  }, [allowAnyDay, allowedDayNumber]);

  const handleCreateSession = async () => {
    if (isCreating || existingSession) return;

    try {
      const created = await postCreateSession({
        session_date: selectedDateIso,
      }).unwrap();
      if (!created?.id || created.id < 1) {
        toast.error("Session was created, but it could not be opened.");
        setIsOpen(false);
        return;
      }
      setIsOpen(false);
      toast.success(`Session created for ${selectedDateLabel}.`);
      navigate(sessionLobbyPath(created.id));
    } catch (err) {
      console.error("Failed to create new league session: ", err);
    }
  };

  const openExistingSession = () => {
    if (!existingSession) return;
    setIsOpen(false);
    navigate(sessionLobbyPath(existingSession.id));
  };

  const showInitialSpinner = !visibleSessions && sessionsLoading;
  const showLoadError = sessionsError && !visibleSessions;
  const showEmptyState =
    !showInitialSpinner &&
    !showLoadError &&
    sessionList.length === 0 &&
    !sessionsFetching;
  const loadedMonthCount = Object.keys(visibleSessions ?? {}).length;
  const canLoadMore =
    loadedMonthCount >= monthCount ||
    (sessionsFetching && loadedMonthCount > 0);

  return (
    <div className="w-full max-w-6xl mx-auto p-4">
      <PageTitle title="Sessions" />
      <div className="mb-4">
        <StandardButton
          title="Create Session"
          action={openCreateModal}
          disabled={configsLoading || isCreating}
        />
      </div>

      {featuredSession ? <FeaturedSessionCard session={featuredSession} /> : null}

      {showInitialSpinner ? <LoadingSpinner /> : null}

      {showLoadError ? (
        <div className="bg-white p-4 mb-4 rounded-lg shadow-[0_2px_8px_rgba(15,23,42,0.08)]">
          <p className="mb-3 text-sm md:text-base">
            Sessions could not be loaded.
          </p>
          <StandardButton
            title={sessionsFetching ? "Retrying..." : "Retry"}
            action={() => refetchSessions()}
            disabled={sessionsFetching}
          />
        </div>
      ) : null}

      {showEmptyState ? (
        <div className="bg-white p-4 mb-4 rounded-lg shadow-[0_2px_8px_rgba(15,23,42,0.08)]">
          <p className="mb-1 text-base font-semibold">No Sessions yet</p>
          <p className="mb-3 text-sm text-slate-600">
            Create a Session to open sign-in.
          </p>
          <StandardButton
            title="Create Session"
            action={openCreateModal}
            disabled={configsLoading || isCreating}
          />
        </div>
      ) : null}

      {!showInitialSpinner && !showLoadError && listedSessions ? (
        <SessionMonthList
          sessions={listedSessions}
          canLoadMore={canLoadMore}
          sessionsFetching={sessionsFetching}
          onLoadMore={() =>
            setMonthCount((count) => count + SESSION_MONTH_PAGE_SIZE)
          }
        />
      ) : null}

      <Modal
        isOpen={isOpen}
        closeModal={closeCreateModal}
        action={() => handleCreateSession()}
        title={`Create Session for ${selectedDateLabel}?`}
        actionTitle={isCreating ? "Creating..." : "Create Session"}
        closeTitle="Cancel"
        disableConfirm={isCreating || Boolean(existingSession)}
        disableClose={isCreating}
        body={
          <div className="my-2 text-left">
            <label
              htmlFor="session-date"
              className="mb-1 block text-sm font-medium text-gray-900"
            >
              Session date
            </label>
            <DatePicker
              id="session-date"
              selected={startDate}
              onChange={(date) => {
                if (date) {
                  setStartDate(date);
                }
              }}
              filterDate={filterDate}
              disabled={isCreating}
              dateFormat="EEEE, MMMM d, yyyy"
              wrapperClassName="w-full"
              className="w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring focus:ring-blue-200 focus:ring-opacity-50 text-gray-900"
              calendarClassName="rounded-lg shadow-lg bg-white border border-gray-200"
              popperClassName="z-50"
            />
            <p className="mt-2 text-sm text-slate-600">
              {allowAnyDay
                ? "Any date can be used for a makeup Session."
                : roundDay
                  ? `Sessions are on ${roundDay}. Creating a Session also posts a sign-up announcement to Discord.`
                  : "Creating a Session also posts a sign-up announcement to Discord."}
            </p>
            {roundDay ? (
              <button
                type="button"
                className="mt-2 text-sm font-medium text-sky-700 underline disabled:text-slate-400"
                onClick={toggleAnyDay}
                disabled={isCreating}
              >
                {allowAnyDay
                  ? `Use ${roundDay} only`
                  : "Use a different day"}
              </button>
            ) : null}
            {existingSession ? (
              <div className="mt-3 rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <p className="mb-2">
                  A Session already exists for {selectedDateLabel}.
                </p>
                <StandardButton
                  title="Open existing Session"
                  action={openExistingSession}
                />
              </div>
            ) : null}
          </div>
        }
      />
    </div>
  );
}

export default function LeagueRouter() {
  return (
    <Routes>
      <Route path="/" element={<LeagueManagementPage />} />
      <Route path="/:session_id" element={<SessionLobbyPage />} />
      <Route path="/:session_id/:round_id" element={<RoundPage />} />
      <Route
        path="/:session_id/:round_id/pods"
        element={<PodEditorPage />}
      />
      <Route
        path="/:session_id/:round_id/scorecard/:pod_id"
        element={<ScorecardPage />}
      />
    </Routes>
  );
}
