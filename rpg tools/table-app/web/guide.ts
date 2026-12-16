// The "How to play" guide: a short first-evening help for players, kept as data so the tests
// can check it against the real window (button labels) and the real keys (talkKeys.ts).
//
// Two marks inside the text: **Label** is a button or menu the player sees in the window,
// [Key] is a key on the keyboard. Everything else is plain text.

import { laneOfCode, sendsRound } from "./talkKeys.ts";

export type GuideBlock = { kind: "text"; text: string } | { kind: "list"; items: string[] };

export interface GuideSection {
  id: string;
  heading: string;
  blocks: GuideBlock[];
}

/** One paragraph or list line may be at most this long: players read it during play. */
export const MAX_TEXT_LENGTH = 300;

const p = (text: string): GuideBlock => ({ kind: "text", text });
const list = (...items: string[]): GuideBlock => ({ kind: "list", items });

export const GUIDE: GuideSection[] = [
  {
    id: "what",
    heading: "What the Table is",
    blocks: [
      p("Up to six people play a roleplaying game together at one screen and one keyboard. An AI is the Game Master (GM), Claude or, if you choose it, Google's Gemini or ChatGPT: it tells the story, plays everyone you meet and runs the rules of the game the campaign is played with."),
      p("You say what your characters do, by typing or by speaking. The GM answers, and shows pictures and maps along the way."),
      p("Write or speak in German or English, and the GM answers in your language."),
    ],
  },
  {
    id: "start",
    heading: "Starting an evening",
    blocks: [
      p("The start page shows every campaign as a card, with its game, its characters and when it was last played."),
      list(
        "**Resume** carries on exactly where you stopped. It is there only when an evening was left unfinished.",
        "**New evening** asks who is playing tonight, and then begins with a short recap of the story so far.",
        "**+ New campaign** takes three steps: its name, its rule system, and who is playing. The rule system cannot be changed afterwards.",
      ),
      p("Tick the characters who play tonight. Someone without one types their name and presses **Add player**; the GM makes the character with them. Then press **Start the evening**. (For a new campaign the button is named after the game, for example \"Begin the saga\".)"),
      p("The bar at the top (**Mic**, **GM voice**, **Settings**) works on the start page too, so everything can be set before you begin."),
    ],
  },
  {
    id: "boxes",
    heading: "Your box, and sending a round",
    blocks: [
      p("At the table every player has a box with their name and number. Type what your character says or does."),
      list(
        "[Tab] moves to the next player's box.",
        "[Shift+Enter] starts a new line.",
        "The Everyone box at the bottom is for what the whole table says or does together.",
        "[Enter] sends the round: everything in all the boxes goes to the GM at once. **Send to GM** does the same.",
      ),
      p("A Table can also be set to send each player's line on its own, as soon as they press [Enter] or finish speaking."),
      p("After sending, the keyboard leaves the box by itself, so the talk keys work at once. **Help** at the top of the table has **Keys**, the list of every key."),
    ],
  },
  {
    id: "talking",
    heading: "Talking instead of typing",
    blocks: [
      p("Switch **Mic** on in the top bar. Then hold your number key, [1] to [6], while you speak, and let go when you are done. The top row and the number pad both work."),
      p("Hold [Space] to speak for the whole table. The words land in the Everyone box, and the GM works out who does what."),
      p("What you said appears in your box first. Correct it if needed, then press [Enter]."),
      list(
        "While you type in a box, the number keys type numbers. Press [Esc] to leave the box, and they are talk keys again.",
        "With the mouse, hold the small number next to your name instead.",
        "If you are asked whether the Table may use the microphone, allow it.",
        "If **Mic** is greyed out, speech is not ready yet or not installed. Point at it to see why. Typing always works.",
      ),
    ],
  },
  {
    id: "voice",
    heading: "The GM's voice",
    blocks: [
      p("**GM voice** in the top bar makes the GM read the story aloud, in German or English to match the text. Under **Settings**, the slider sets how fast it speaks, and **Voices** chooses the narrator."),
      p("Holding a talk key pauses the GM's voice; it carries on when you let go."),
    ],
  },
  {
    id: "pictures",
    heading: "Pictures, maps and drawings",
    blocks: [
      p("The GM shows important people, places and things by itself, and draws a map where positions matter. You can always ask in your own words: \"show us the monster\", \"draw a map of this place\"."),
      p("They appear in the story and in the Map & pictures panel on the right. Click one to see it large; the arrow keys go through them, and [Esc] closes it. In a narrow window, **Pictures** at the top opens them."),
      p("If a picture misses the scene, say what is wrong and the GM makes it again. Maps are drawn by the Table itself, cost nothing and have no limit."),
      p("**Pictures** under **Settings** chooses who paints:"),
      list(
        "**GM's own drawings**: the GM draws simple storybook pictures itself. Always there, at once, no limit.",
        "**Automatic**: the painters that are set up on this PC (see **Accounts & keys**).",
        "Choices that are greyed out are not set up on this PC.",
      ),
    ],
  },
  {
    id: "goBack",
    heading: "Going back to an earlier moment",
    blocks: [
      p("Move the mouse over a message in the story and press **↶ Go back to here**. The story returns to that point: everything after it is undone, also in the GM's memory."),
      p("On one of your own messages, its words are put back into your boxes, to change and send again."),
      p("The Table asks once more before it goes back. While the GM is answering it waits: press **Stop** first. What was undone is written down in the campaign's folder, so nothing is lost for good."),
    ],
  },
  {
    id: "sheets",
    heading: "Character sheets",
    blocks: [
      p("Click a character's name in their box to open their character sheet. [Esc] closes it."),
      p("The sheet and the numbers beside each name update by themselves when the GM changes them. Which numbers those are depends on the game. Move the mouse over a number to show its − and + buttons (on a touch screen tap the number; with the keyboard, Tab reaches them)."),
      p("**Roll** in your box rolls the game's usual dice. The arrow beside it opens a tray next to the box with everything else the game rolls."),
    ],
  },
  {
    id: "stop",
    heading: "Stopping the GM",
    blocks: [p("While the GM is answering, a **Stop** button appears under the players' boxes. Press it to interrupt the reply. It can take up to ten seconds to react.")],
  },
  {
    id: "ending",
    heading: "Ending the evening",
    blocks: [
      p("Everything is saved while you play, so nothing is lost, even in the middle of a scene."),
      list(
        "**Leave table** goes back to the start page. Next time press **Resume** on the campaign's card.",
        "**Quit** on the start page closes the Table. In the Table's own window, closing the window does the same. When the Table runs in a web browser instead, use **Quit**: closing the browser tab leaves the Table running.",
      ),
    ],
  },
  {
    id: "sagas",
    heading: "Where your campaigns are kept",
    blocks: [
      p("Each campaign has its own folder inside the campaigns folder you chose when the Table first started. It holds the characters, the chronicle, the pictures and a transcript of every evening."),
      p("To remove a campaign, open the menu at the top of its card (the three dots) and press **Delete…**. Its folder is moved aside, not destroyed, in case you want it back. The same menu changes the campaign's **Look**."),
    ],
  },
  {
    id: "rulebooks",
    heading: "Your rulebooks",
    blocks: [
      p("The GM knows the rules from its own summary. With your rulebook at hand it can also look things up in the book, and then names the page."),
      p("Put the rulebook's PDF into the rulebooks folder. On the start page press **Rulebooks**, then **Choose the PDF** for that book. The Table reads the book once, which takes a moment."),
      p("The text stays on this PC, and your PDF is never changed. The Table takes only the edition it knows, because the page numbers must match. A scanned book that is only pictures cannot be read."),
      p("**Take it away from the Game Master** undoes it. Rulebooks are changed between evenings, not during one."),
    ],
  },
  {
    id: "accounts",
    heading: "Accounts & keys",
    blocks: [
      p("**Accounts & keys** on the start page shows every sign-in and key the Table uses, and whether each one works right now."),
      list(
        "Claude, the Game Master, uses this PC's Claude sign-in. If it is not signed in, sign in there.",
        "Google can play the Game Master too, on your Google AI plan: install Google's Antigravity CLI and sign in to it from there. Then choose a Google model in the **GM** menu under **Settings**.",
        "ChatGPT can play the Game Master too, on your ChatGPT plan: install OpenAI's Codex and sign in to it with your ChatGPT account from there. Then choose a ChatGPT model in the **GM** menu under **Settings**.",
        "For Google and ChatGPT, the page also shows how much of your plan is left, and when it is full again.",
        "Keys for extra services, such as quick pictures or more natural voices, are typed in there too. A stored key stays on this PC and is never shown again.",
      ),
    ],
  },
  {
    id: "limits",
    heading: "Usage limits",
    blocks: [
      p("The GM runs on this PC's Claude plan (or your Google AI or ChatGPT plan), which has a usage limit. If the limit is reached, the Table says so in the story. Everything is saved; continue when the limit resets, or choose another AI in the **GM** menu and play on: it starts with a short recap."),
      p("In the **GM** menu under **Settings**, bigger models tell richer stories but use the limit up faster; smaller ones are quicker and use less."),
    ],
  },
];

export type GuidePiece = { kind: "text" | "control" | "key"; text: string };

/** "Press **Stop** or hold [Space]" -> text, a button, text, a key, text. */
export function splitGuideText(text: string): GuidePiece[] {
  const pieces: GuidePiece[] = [];
  const mark = /\*\*([^*]+)\*\*|\[([^\]]+)\]/g;
  let at = 0;
  for (const m of text.matchAll(mark)) {
    if (m.index! > at) pieces.push({ kind: "text", text: text.slice(at, m.index) });
    pieces.push(m[1] !== undefined ? { kind: "control", text: m[1] } : { kind: "key", text: m[2] });
    at = m.index! + m[0].length;
  }
  if (at < text.length) pieces.push({ kind: "text", text: text.slice(at) });
  return pieces;
}

/** Every paragraph and list line of the guide. */
export function guideTexts(sections: GuideSection[] = GUIDE): string[] {
  return sections.flatMap((s) => s.blocks.flatMap((b) => (b.kind === "text" ? [b.text] : b.items)));
}

const marked = (kind: GuidePiece["kind"], sections: GuideSection[]) => [
  ...new Set(guideTexts(sections).flatMap((t) => splitGuideText(t).filter((piece) => piece.kind === kind).map((piece) => piece.text))),
];

/** The keys the guide names, e.g. "Space", "1", "Shift+Enter". */
export function guideKeys(sections: GuideSection[] = GUIDE): string[] {
  return marked("key", sections);
}

/** The buttons and menus the guide names, e.g. "Leave table". */
export function guideControls(sections: GuideSection[] = GUIDE): string[] {
  return marked("control", sections);
}

// Keys the browser and the panels handle themselves, not talkKeys.ts: Tab moves between the
// boxes (the browser's own), Esc leaves a box and closes a picture, a sheet or a panel.
const HANDLED_ELSEWHERE = new Set(["Tab", "Esc"]);

/** True when the key does what the guide says, checked against the Table's own key rules. */
export function keyExists(name: string): boolean {
  if (HANDLED_ELSEWHERE.has(name)) return true;
  if (name === "Space") return laneOfCode("Space") === 0;
  if (/^\d$/.test(name)) return laneOfCode(`Digit${name}`) === Number(name) && laneOfCode(`Numpad${name}`) === Number(name);
  const enter = { key: "Enter", shift: false, ctrl: false, alt: false, composing: false, repeat: false, targetTag: "TEXTAREA", targetType: "" };
  if (name === "Enter") return sendsRound(enter);
  // Shift+Enter is a new line: it must not send.
  if (name === "Shift+Enter") return !sendsRound({ ...enter, shift: true });
  return false;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The guide's buttons that are not a whole label anywhere in `source` (the components' code).
 * A label counts when it stands on its own: after a tag or a quote, and before a tag, a quote,
 * or a ":", "{" or "(" that starts a changing part such as "Mic: on" or "Pictures (3)".
 */
export function unknownControls(source: string, controls: string[] = guideControls()): string[] {
  const text = source.replace(/&amp;/g, "&");
  return controls.filter((label) => !new RegExp(`[>"'\`]\\s*${escape(label)}\\s*[<"'\`:{(]`).test(text));
}
