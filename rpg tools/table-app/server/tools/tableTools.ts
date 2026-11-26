import { createSdkMcpServer, tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { rollDiceTool } from "./dice.ts";

export interface PaintArgs {
  description: string;
  caption: string;
  heroes: string[];
  shape?: "square" | "wide" | "tall";
}
export interface DescribeHeroArgs {
  hero: string;
  label: string;
  looks: string;
}
export type PictureOutcome = { ok: true; caption: string } | { ok: false; message: string };

export interface PictureHooks {
  paint?: (args: PaintArgs) => Promise<PictureOutcome>;
  describeHero?: (args: DescribeHeroArgs) => Promise<PictureOutcome>;
}

const answer = (out: PictureOutcome, done: string) => ({
  content: [{ type: "text" as const, text: out.ok ? `${done} Caption: "${out.caption}".` : `No picture: ${out.message} Carry on with the story in words.` }],
  isError: !out.ok,
});

/** The GM's own tools at the Table: dice always, pictures when the table offers them. */
export function makeTableToolServer(hooks: PictureHooks) {
  const tools: any[] = [rollDiceTool];

  if (hooks.paint) {
    const paint = hooks.paint;
    tools.push(
      tool(
        "paint",
        "Paints an illustration and shows it to the players in the chat: a scene, a place, a creature, a character, gear. " +
          "Use it when the players ask for a picture, and at most once in a while on your own for a big moment; there is a daily allowance. " +
          "It takes about 15 seconds. Describe what is SEEN in plain visual terms (who, where, light, mood, composition); the art style is added for you. " +
          "You may use the heroes' names: their stored looks are filled in for them. Describe everyone else by looks. " +
          "Writing inside pictures comes out garbled, so never ask for labels, signs or text in the picture; put names in the caption or your reply instead. " +
          "Do not use it for maps or floor plans that must be accurate.",
        {
          description: z.string().min(10).max(1500).describe("What the picture shows, in visual terms."),
          caption: z.string().min(1).max(80).describe("Short caption shown under the picture, in the players' language."),
          heroes: z.array(z.string()).max(6).optional().describe("Names of the heroes who appear in the picture."),
          shape: z.enum(["wide", "square", "tall"]).optional().describe("wide for scenes (default), square for portraits and objects, tall for towers and full figures."),
        },
        async (args) => answer(await paint({ ...args, heroes: args.heroes ?? [] }), "The picture is painted and the players see it now."),
      ),
    );
  }

  if (hooks.describeHero) {
    const describeHero = hooks.describeHero;
    tools.push(
      tool(
        "describe_hero",
        "Stores how a hero looks and paints their reference portrait, so the hero looks the same in every later picture. " +
          "Use it once when a hero is created, or when a player asks to change their hero's looks. Agree the looks with the player first.",
        {
          hero: z.string().min(1).max(60).describe("The hero's name exactly as in party.md."),
          label: z
            .string()
            .min(3)
            .max(40)
            .describe("A short nameless handle for prompts, e.g. 'the bearded giant' or 'the red-haired archer'. Must NOT contain the hero's name."),
          looks: z
            .string()
            .min(20)
            .max(400)
            .describe("Build, age, hair, face, skin, clothing, gear. Say 'human' (or the hero's people). Do NOT use the hero's name: a name like 'Bear' would be painted as the animal."),
        },
        async (args) => answer(await describeHero(args), "The look is stored and the portrait is painted; the players see it now."),
      ),
    );
  }

  return createSdkMcpServer({ name: "table", tools });
}
