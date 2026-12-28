import React from "react";
import { useConfig } from "../hooks/useConfigs";
import { getStoreSlug } from "./helpers";

type ResourceInfo = {
  id: number;
  title: string;
  Component: React.FC;
};

export const resourceInfo: ResourceInfo[] = [

  {
    id: 2,
    title: "Deckbuilding For Commander League 101 (by pogobat)",
    Component: () => (
      <div className="py-2">
        <p className="mb-2">
          Learn more about how to make engaging in Commander League&apos;s point
          structure easier by{" "}
          <a
            className="text-sky-500 hover:text-sky-300"
            href="https://youtu.be/YhOVOVesfY8?si=2zqfl_k_NwvNk818"
            target="_blank"
            rel="noreferrer"
          >
            checking out this 30 minute video lesson
          </a>{" "}
          by pogobat.
        </p>
        <p className="mb-2">In this video you&apos;ll learn:</p>
        <ul>
          <li className="italic text-sm">
            - How to use Scryfall.com for advanced card queries
          </li>
          <li className="italic text-sm">
            - How to use Moxfield.com to design decks
          </li>
          <li className="italic text-sm">
            - How to copy/paste Scryfall queries into Moxfield so that you can
            add search results to your deck with one click{" "}
          </li>
          <li className="italic text-sm">
            - How to order search results by “EDHREC Rank” to save time finding
            the best cards
            </li>{" "}
          <li className="italic text-sm">
            - How to “Update to Cheapest” on Moxfield for our
            budget achievements
           </li>
          <li className="italic text-sm">
            - How Moxfield’s tagging system can help you understand your own
            decks (and figure out what to cut)
          </li>
        </ul>
      </div>
    ),
  },
];

export const faqInfo = [
  {
    id: 1,
    title: "When is Commander League?",
    Component: () => {
      const roundDay = useConfig("round_day");
      const roundOneStart = useConfig("round_one_start");
      const roundTwoStart = useConfig("round_two_start");
      if (!roundDay && !roundOneStart && !roundTwoStart) {
        return (
          <div className="py-2">
            <p className="mb-2">
              Each league begins the first week of a given month and repeats
              weekly. Check with your LGS for the specific date and time their
              league runs!
            </p>
            <p className="mb-2">
              Pod assignments for round one are random. In round two, pod
              assignments are ranked by league standings: players with the most
              points are grouped together, as are players with the fewest
              points.
            </p>
            <p className="mb-2">
              Each round, after 90 minutes, “sudden death” ensues. As the next
              turn begins, each player plays one more turn. If the game is not
              over, it is a draw.
            </p>
          </div>
        );
      }
      return (
        <div className="py-2">
          <p className="mb-2">
            Each league begins on the first {roundDay} of the month, repeats
            weekly, and concludes on the month’s final {roundDay}.
          </p>
          <p className="mb-2">
            Each week, round one begins at {roundOneStart}pm, and round two at{" "}
            {roundTwoStart}pm. Pod assignments for round one are random. In
            round two, pod assignments are ranked by league standings: players
            with the most points are grouped together, as are players with the
            fewest points.
          </p>
          <p className="mb-2">
            Each round, after 90 minutes, “sudden death” ensues. As the next
            turn begins, each player plays one more turn. If the game is not
            over, it is a draw.
          </p>
        </div>
      );
    },
  },
  {
    id: 10,
    title: "Do I need a special deck to participate?",
    Component: () => (
      <div className="py-2">
        <p className="mb-2">
          Nope! Decks brewed specifically for league points are usually brackets
          2-3 and you should be prepared for most rule-zero conversations to
          settle in this range. But they don’t always! Any Commander-legal deck
          is allowed and if your pod agrees to a higher bracket game, go for it!
        </p>
        <p className="mb-2">
          Alternatively, if your decks are too strong for your pod’s agreed
          power level, others will be more than happy to lend you a deck.
        </p>
      </div>
    ),
  },
  {
    id: 11,
    title: "How do achievements work?",
    Component: () => {
      const storeSlug = getStoreSlug();
      const url = storeSlug
        ? "https://" + storeSlug + ".commanderleague.xyz/achievements"
        : "https://commanderleague.xyz/achievements";
      return (
        <div className="py-2">
          <p className="mb-2">
            Most achievements are stackable deck building challenges with point
            values roughly weighted by difficulty. These are earned by winning
            league games with decks that meet various restrictions.
          </p>
          <p className="mb-2">
            For example: a two-color (3pts) deck that is standard legal (12pts)
            with at least 44 legendary cards (3pts) and no instants or sorceries
            (4pts) would earn 22 points upon winning a game.
          </p>
          <p className="mb-2">
            Points aren't just awarded for deck building! Additional
            achievements may be earned by bringing a snack to share, sharing
            your decklist on our discord channel, lending decks to other
            players, and more. Learn everything there is to know on our
            <a className="text-sky-500 hover:text-sky-300" href={url}>
            {" "}
            achievements page
            </a>
          </p>
        </div>
      );
    },
  },
  {
    id: 12,
    title: "I want to participate! How do I sign up?",
    Component: () => (
      <div className="py-2">
        <p className="mb-2">
          There are multiple ways to register in advance! And as long as there
          is space available, walk-ins are always welcome.
        </p>
        <h3 className="mb-2 font-bold">1. Sign in on Discord</h3>
        <p className="mb-2">
          Head over to your shop's discord and join the Commander League
          channel. If you've previously participated in league, type{" "}
          <code className="bg-slate-200">/join</code> in the message box, then
          use <code className="bg-slate-200">/signin</code> to register for any
          upcoming league rounds.
        </p>

        <h3 className="mb-2 font-bold">2. Sign in on this website </h3>
        <p className="mb-2">
          After using <code className="bg-slate-200">/join</code> on Discord,
          you will be provided a unique, six character sign in code that you can
          enter on
          <a
            className="text-sky-500 hover:text-sky-300"
            href="https://www.commanderleague.xyz/pods"
          >
            {" "}
            our pairings page
          </a>
          . Just click the big blue "Sign In" button, enter your code, and
          select the rounds you'd like to participate in.
        </p>

        <h3 className="mb-2 font-bold">
          3. Haven't participated before and can't use{" "}
          <code className="bg-slate-200">/join</code> in discord?
        </h3>
        <p className="mb-2">
          No problem! Speak up in the commander league channel and an admin will
          add you to our database. Then, you will be able to use the command.
        </p>

        <h3 className="mb-2 font-bold">4. Don't have discord?</h3>
        <p>
          Stop by during league or reach out to{" "}
          <a
            className="text-sky-500 hover:text-sky-300"
            href="https://christianwillanderson.com"
            target="_blank"
            rel="noreferrer"
          >
            Christian (Christo) Anderson
          </a>
          . He will add you to the database for your preferred shop and provide
          a unique code you can use to log in on this website (see #2 above).
        </p>
      </div>
    ),
  },
  {
    id: 3,
    title: "Does it cost money to participate?",
    Component: () => (
      <div className="py-2">
        <p className="mb-2">
          Players must purchase one booster pack from the host store for each
          league game that they participate in. These packs begin in each
          player’s command zone and may be given to other players throughout the
          game. When a pack is given away, it is removed from the game and
          cannot be given away again. At the end of the game, booster packs
          remaining in command zones must be given away.
        </p>
        <p className="mb-2">
          These packs may be used politically. For example, a player selected to
          separate “Fact or Fiction” piles might put a booster pack in one pile,
          and all five cards in the other. Or, at the beginning of combat, a
          player may offer their pack in exchange for their opponent attacking
          someone else. Often, players wait until the end of the game to give
          away packs, in turn order. Any mix of these approaches is fine! And if
          players would like to support the store even more (and have slightly
          more leverage in their game), they are welcome to buy premium packs
          for entry!
        </p>
      </div>
    ),
  },

  {
    id: 5,
    title: "How often is Commander League updated?",
    Component: () => (
      <div className="py-2">
        <p className="mb-2">
          Commander League's rules are the product of a council of dedicated
          players who monitor the metagame and meet quarterly to discuss and
          vote on changes. Most updates are simple patches to account for new
          cards and game mechanics, with big-picture changes limited to two
          updates per year (usually finalized for February and July leagues).
          Lively discussion about the league continues on league discord
          channels and every effort is made to integrate community feedback.
        </p>
      </div>
    ),
  },


  {
    id: 9,
    title: "About This Site",
    Component: () => (
      <div className="py-2">
        <p className="mb-2">
          This site is built and maintained by{" "}
          <a
            className="text-sky-500 hover:text-sky-300"
            href="https://christianwillanderson.com"
            target="_blank"
            rel="noreferrer"
          >
            Christian (Christo) Anderson
          </a>
          .
        </p>
        <p>
          Questions, comments, or feedback? Email him at{" "}
          <a
            className="text-sky-500 hover:text-sky-300"
            target="_blank"
            rel="noreferrer"
            href="mailto:christianwillanderson@gmail.com"
          >
            christianwillanderson@gmail.com
          </a>
          .
        </p>
      </div>
    ),
  },
];
