import React from "react";

import { useMonthYear } from "../../hooks";
import { useConfig } from "../../hooks/useConfigs";
import { useGetLeaderboardQuery, useGetStoreQuery } from "../../api/apiSlice";
import { LeaderboardGrid } from "../leaderboard/Leaderboard";
import { currentLeaders } from "../leaderboard/leaderboardHelpers";
import { getStoreSlug } from "../../helpers/helpers";
import Tooltip from "../../components/Tooltip";

const storeSlug = getStoreSlug();

const HomeSection = ({ title, children }) => (
  <section className="bg-white bg-opacity-10 backdrop-blur-md rounded-lg p-6 mb-4 shadow-lg border">
    <h2
      className="text-2xl font-bold text-sky-500 mb-4"
      style={{ textShadow: "2px 2px 4px rgba(0, 0, 0, 0.1)" }}
    >
      {title}
    </h2>
    {children}
  </section>
);

const CodeOfConduct = () => (
  <HomeSection title="Be Excellent to Each Other">
    <p className="leading-relaxed mt-4">
      League participants are required to be kind and respectful to all other
      league participants at all times. Bigotry in any form will not be
      tolerated, nor will cheating.
    </p>
    <p className="leading-relaxed mt-4">
      Respecting fellow participants also means maintaining a basic standard of
      cleanliness. A little preparation goes a long way toward making the table
      comfortable for everyone!
    </p>
  </HomeSection>
);

const SuddenDeathContent = () => (
  <div className="flex flex-col p-2">
    <span>
      After 90 minutes, as the next turn begins, each player plays one more
      turn. If the game is not over, it is a draw.
    </span>
  </div>
);

const LeagueSchedule = () => {
  const roundDay = useConfig("round_day");
  const roundOneStart = useConfig("round_one_start");
  const roundTwoStart = useConfig("round_two_start");

  return (
    <HomeSection title="League Schedule">
      {roundDay && roundOneStart && roundTwoStart ? (
        <>
          <p className="leading-relaxed">
            Each league begins on the first {roundDay} of the month, repeats
            weekly, and concludes on the month’s final {roundDay}.
          </p>
          <ul className="list-disc pl-5 mt-4">
            <li>
              <b className="text-sky-500">Round One:</b> {roundOneStart} PM
            </li>
            <li>
              <b className="text-sky-500">Round Two:</b> {roundTwoStart} PM
            </li>
          </ul>
          <p className="leading-relaxed mt-4">
            Pod assignments for round one are random. In round two, pod
            assignments are ranked by league standings.
          </p>
          <Tooltip content={<SuddenDeathContent />} direction="top">
            <div className="text-sky-400 text-black text-center py-2 mt-4 rounded-lg font-bold">
              Sudden Death Rules Apply After 90 Minutes
            </div>
          </Tooltip>
        </>
      ) : (
        <p>
          Check with your LGS for their league schedule- if they don't have one,
          reach out and let's get one started!
        </p>
      )}
    </HomeSection>
  );
};

const Description = () => (
  <HomeSection title="What is Commander League?">
    <div className="flex justify-center my-4">
      <iframe
        width="560"
        height="315"
        src="https://www.youtube.com/embed/Wl2qk6uLB0c?si=S-tHH5b_2lLtMW3c"
        title="Commander League Overview"
        frameBorder="0"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
      ></iframe>
    </div>
    <p className="leading-relaxed text-sm sm:text-base ">
      During each month’s league, players earn points by winning official games
      with decks that meet criteria for “achievements.” The more restrictive the
      criteria, the more points an achievement is worth. Essentially, Commander
      League is a month-long tournament of deck building challenges roughly
      weighted by difficulty.
    </p>
    <p className="leading-relaxed mt-4 text-sm sm:text-base">
      Commander League offers a fun and challenging experience for intermediate
      and advanced players. Beginners are welcome too and will have fun! But
      note:{" "}
      <span className="underline decoration-blue-800">
        players are empowered to use any and all strategies in pursuit of league
        points.
      </span>
    </p>
  </HomeSection>
);

const HomeHeader = () => (
  <header className="text-center mb-4">
    <h1
      className="text-3xl sm:text-5xl font-extrabold bg-clip-text text-transparent bg-gradient-to-b from-sky-600 to-sky-400 py-2"
      style={{ textShadow: "2px 2px 4px rgba(0, 0, 0, 0.2)" }}
    >
      Greetings Elder Dragons
    </h1>
    <p className="text-xl font-bold mt-4">Welcome to Commander League!</p>
    <p className="text-sm mt-2">
      A unique play environment for “Elder Dragon Highlander” games of Magic:
      The Gathering!
    </p>
  </header>
);

const HomeLeaderboard = () => {
  const { selectedMonth } = useMonthYear();

  const { data: leaderboard } = useGetLeaderboardQuery(selectedMonth, {
    skip: !selectedMonth || !storeSlug,
  });

  if (!leaderboard || leaderboard.length == 0) return null;

  return (
    <div className="mb-4">
      <div
        className="text-xl sm:text-2xl font-bold text-sky-500 mb-1 text-center"
        style={{ textShadow: "2px 2px 4px rgba(0, 0, 0, 0.1)" }}
      >
        Current Leaders
      </div>
      <LeaderboardGrid leaderboard={currentLeaders(leaderboard)} />
    </div>
  );
};

export default function Home() {
  const { data: store } = useGetStoreQuery(undefined, { skip: !storeSlug });
  const isActiveStore = !!storeSlug && store?.is_active !== false;

  return (
    <div className="min-h-screen text-black px-4 sm:px-8 py-4">
      <div className="max-w-4xl mx-auto">
        <HomeHeader />
        {isActiveStore && <HomeLeaderboard />}
        <Description />
        {isActiveStore && <LeagueSchedule />}
        <CodeOfConduct />
      </div>
    </div>
  );
}
