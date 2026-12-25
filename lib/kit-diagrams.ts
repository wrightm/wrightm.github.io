import fs from "node:fs";
import path from "node:path";

/** Said once above the kit's diagrams. */
export const INVENTED =
  "The sportsbook in these diagrams is invented: an example operator, not a real company or product.";

const BY_HAND = "Drawn by hand from an invented design, not recorded from a running system.";

export type KitDiagram = {
  /** The file in fixtures/diagrams, without .mmd: the diagram's level, in lower case. */
  name: string;
  /** The sentence before the diagram, saying what to look for. */
  before: string;
  /** What each shape and line means. */
  key: string;
  /** The diagram as text, for a reader who cannot see it. */
  words: string;
};

/** One diagram of each type in the learning repo's standard, all of the same invented sportsbook. */
export const KIT_DIAGRAMS: KitDiagram[] = [
  {
    name: "context",
    before: "Start at the outside: who uses the sportsbook, and which other systems it depends on.",
    key: `rounded box, a person; plain box, software that is part of the sportsbook; dashed box, software outside it. A solid arrow happens while the customer waits, a dotted arrow happens in the background. ${BY_HAND}`,
    words:
      "A customer sends a bet slip to the sportsbook. The sportsbook reserves the stake with a payments provider. Separately, an odds feed publishes price changes to the sportsbook.",
  },
  {
    name: "containers",
    before: "One level in: the sportsbook opens into the programs and stores it runs, inside its frame.",
    key: `rounded box, a person; plain box, software that is part of the sportsbook; dashed box, software outside it; hexagon, a queue of messages; cylinder, a data store. The large frame is the edge of the sportsbook. A solid arrow happens while the customer waits, a dotted arrow happens in the background. ${BY_HAND}`,
    words:
      "A customer sends a bet slip to the Bet API. The Bet API asks the price service for the current price, reserves the stake with the payments provider and writes the accepted bet to the bets database. In the background, the odds feed publishes price changes to a Kafka topic, which the price service reads.",
  },
  {
    name: "components",
    before: "Inside one container: the parts of the Bet API that handle a bet slip.",
    key: `rounded box, a person; plain box, software that is part of the Bet API or the sportsbook; dashed box, software outside the sportsbook; cylinder, a data store. The large frame is the edge of the Bet API. ${BY_HAND}`,
    words:
      "A customer sends a bet slip to the bet controller. The controller hands the slip to the price checker, which asks the price service for the current price. The controller then hands the priced bet to the bet placer, which reserves the stake with the payments provider and writes the bet to the bets database.",
  },
  {
    name: "code",
    before: "Down to the classes: only the methods the bet slip passes through.",
    key: `each box is a class, with only the methods that place a bet. A solid arrow means the class on the left holds the one on the right; a dashed arrow means it uses it. Read each label from left to right. ${BY_HAND}`,
    words:
      "BetController checks each slip with PriceChecker and hands the priced bet to BetPlacer. BetPlacer saves the bet with BetRepository.",
  },
  {
    name: "sequence",
    before: "The same bet slip in time order, so the order of the calls and their replies shows.",
    key: `each column is a person or a piece of software, with time running down the page. A solid arrow is a request and a dashed arrow is its reply; the numbers give the order. ${BY_HAND}`,
    words:
      "The customer sends a bet slip, a stake of 10 at 2.50, to the Bet API. The Bet API asks the price service for the current price, which returns 2.50. The Bet API reserves the stake of 10 with the payments provider, which confirms it. The Bet API returns the accepted bet to the customer.",
  },
  {
    name: "states",
    before: "A bet over its life: the states it can be in, and what moves it from one to the next.",
    key: `each rounded box is a state a bet can be in; an arrow is a change of state, labelled with what causes it. The black dots are where a bet starts and ends. ${BY_HAND}`,
    words:
      "A bet starts pending. It becomes accepted when the stake is reserved, or rejected when the price has moved. An accepted bet is settled when the result of the event arrives. A rejected or settled bet is finished.",
  },
];

/** The Mermaid source of a kit diagram, from fixtures/diagrams/<name>.mmd. */
export function readDiagram(name: string): string {
  return fs.readFileSync(path.join(process.cwd(), "fixtures", "diagrams", `${name}.mmd`), "utf8");
}
