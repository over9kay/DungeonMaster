import { createSdkMcpServer, tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { composeScene } from "../pictures/prompt.ts";
import { DOOR_KINDS, FEATURE_KINDS, FIGURES, SIDES, TERRAINS, TOKEN_KINDS } from "../../shared/map.ts";
import type { DiceDef } from "../../shared/dice.ts";
import { makeRollDiceTool, type GmRollArgs, type RollResult } from "./dice.ts";
import type { GmFightCall } from "../fightBoard.ts";
import { SCENE_IDS, sceneLabel, type SceneId } from "../../shared/ambience.ts";

export interface PaintArgs {
  description: string;
  caption: string;
  heroes: string[];
  shape?: "square" | "wide" | "tall";
  /** The description says how the scene is lit. */
  ownLight?: boolean;
  /** False: the heroes are painted from their written looks, without their portraits. */
  closeUp?: boolean;
  quality?: "normal" | "fine";
}
export interface DescribeHeroArgs {
  hero: string;
  label: string;
  looks: string;
}
/** `instead`: not a failure to tell the players about, but a pointer to the tool to use instead. */
export type PictureOutcome = { ok: true; caption: string } | { ok: false; message: string; instead?: boolean };

export interface PictureHooks {
  paint?: (args: PaintArgs) => Promise<PictureOutcome>;
  describeHero?: (args: DescribeHeroArgs) => Promise<PictureOutcome>;
  /** The arguments are passed on as the GM wrote them; the table cleans them up. */
  drawMap?: (map: unknown) => Promise<PictureOutcome>;
  updateMap?: (change: unknown) => Promise<PictureOutcome>;
  /** Draws a sheet of what the heroes carry, from the GM's own little drawings. */
  drawInventory?: (sheet: unknown) => Promise<PictureOutcome>;
  /** Draws a scene from the GM's own shapes. */
  drawPicture?: (drawing: unknown) => Promise<PictureOutcome>;
  /** Hears of every roll the GM makes, to show it to the players. */
  onRoll?: (result: RollResult, args: GmRollArgs) => void;
  /** What the game's pack says about its dice: the dice tool is made from it. */
  dice?: DiceDef;
  /** Changes the fight on the players' screen; the text answers the GM (the whole fight, or why not). */
  fight?: (call: GmFightCall) => Promise<{ ok: boolean; text: string }>;
  /** Sets the background sound the players hear; null for silence. */
  scene?: (scene: SceneId | null) => void;
}

export const SET_SOUND_DESCRIPTION =
  "Sets the background sound the players hear: the place or mood of the scene. Call it without being asked whenever the scene moves somewhere that sounds different " +
  "(a tavern, a forest, a storm, a fight breaking out), and with `none` for silence. One call per change; it is not shown in the story.";

/** set_sound: the background sound for the scene, always offered (it costs nothing). */
function makeSetSoundTool(onScene?: (scene: SceneId | null) => void) {
  return tool(
    "set_sound",
    SET_SOUND_DESCRIPTION,
    { scene: z.enum([...SCENE_IDS, "none"]).describe("The kind of place or mood, or none for silence.") },
    async (args) => {
      const scene = args.scene === "none" ? null : args.scene;
      onScene?.(scene);
      return { content: [{ type: "text" as const, text: scene ? `Background sound: ${sceneLabel(scene)}.` : "Background sound off." }] };
    },
  );
}

const answer = (out: PictureOutcome, done: string) => ({
  content: [{ type: "text" as const, text: out.ok ? `${done} Caption: "${out.caption}".` : out.instead ? out.message : `No picture: ${out.message} Carry on with the story in words.` }],
  isError: !out.ok,
});

/** The GM's own tools at the Table: dice and the background sound always, pictures when the table offers them. */
export function makeTableToolServer(hooks: PictureHooks) {
  const tools: any[] = [makeRollDiceTool(hooks.onRoll, hooks.dice), makeSetSoundTool(hooks.scene)];

  if (hooks.fight) {
    const fight = hooks.fight;
    const said = (out: { ok: boolean; text: string }) => ({ content: [{ type: "text" as const, text: out.text }], isError: !out.ok });
    const foe = z.object({
      name: z.string().min(1).max(40).describe("As the players call them, e.g. 'Goblins', 'Skull-Priest'"),
      kind: z.enum(["rabble", "tough", "villain"]),
      count: z.number().int().min(1).max(60).optional().describe("Rabble only: how many"),
      lifeblood: z.number().int().min(1).max(99).optional().describe("Toughs and villains: their Lifeblood"),
      conditions: z.array(z.string().max(24)).max(6).optional(),
    });
    const order = z.array(z.string().max(40)).max(20).optional().describe("Who acts in what order, heroes and foes by name");
    const condition = z.object({ who: z.string().max(40).describe("A foe, or a hero or companion by name"), condition: z.string().max(24) });
    tools.push(
      tool(
        "start_fight",
        "Puts a fight on the players' screen, replacing any earlier one: the foes, their wounds, the order of action and whose turn it is. " +
          "Call it when a fight begins. List only foes the heroes can see. Rabble are counted as a group (how many); toughs and villains have Lifeblood. " +
          "The heroes' Lifeblood and Hero Points are not set here; they stay in party.md.",
        {
          foes: z.array(foe).min(1).max(12),
          order,
          turn: z.string().max(40).optional().describe("Whose turn it is now"),
        },
        async (args) => said(await fight({ op: "start", args })),
      ),
      tool(
        "update_fight",
        "Changes the fight on screen. Send only what changed. Amounts are changes, never new totals: the players may have clicked too. " +
          "Use it as blows land, rabble fall, foes join or leave, conditions (stunned, prone, poisoned …, on heroes too, by name) come and go and the turn passes. " +
          "Conditions on heroes and companions stay after a fight; without a fight on screen, only conditions_on and conditions_off for them work. " +
          "The answer shows the whole fight as it now stands, including the players' own clicks; trust it.",
        {
          add_foes: z.array(foe).max(12).optional(),
          damage: z.array(z.object({ foe: z.string().max(44), amount: z.number().int().min(1).max(99) })).optional().describe("Lifeblood a tough or villain lost"),
          heal: z.array(z.object({ foe: z.string().max(44), amount: z.number().int().min(1).max(99) })).optional().describe("Lifeblood a tough or villain regained"),
          fall: z.array(z.object({ foe: z.string().max(44), count: z.number().int().min(1).max(60) })).optional().describe("Rabble taken out"),
          remove_foes: z.array(z.string().max(44)).optional().describe("Fled, surrendered or gone"),
          conditions_on: z.array(condition).optional(),
          conditions_off: z.array(condition).optional(),
          order,
          turn: z.string().max(40).optional().describe("Whose turn it is now"),
          next_turn: z.boolean().optional().describe("Pass the turn to the next in the order"),
          round: z.number().int().min(1).max(99).optional(),
        },
        async (args) => said(await fight({ op: "update", args })),
      ),
      tool(
        "end_fight",
        "Takes the fight off the screen when it is over. Hero conditions stay unless cleared.",
        { clear_hero_conditions: z.boolean().optional() },
        async (args) => said(await fight({ op: "end", args })),
      ),
    );
  }

  if (hooks.paint) {
    const paint = hooks.paint;
    tools.push(
      tool(
        "paint",
        "Paints an illustration and shows it to the players in the chat: a scene, a place, a creature, a character, gear. " +
          "Use it when the players ask for a picture, and on your own whenever you introduce a new important character, a notable item or a new area (one picture per reply for that); there is a daily allowance. " +
          "It takes about 15 seconds. The painter is simple-minded: it paints the first few things it reads and loses the rest, so give it the scene in pieces, each one short and concrete. " +
          "Write only what the eye would SEE at this one moment: things, people, positions, colours. No story, no names of places, no feelings, no sounds, nothing that happened before or will happen next, and nothing that is NOT there. " +
          "Three or four important things are plenty; leave out the rest. The art style is added for you. " +
          "You may use the heroes' names: their stored looks are filled in for them. Describe everyone else by looks. " +
          "When the players say a picture missed, paint it again with the missed thing moved into `subject` and less around it. " +
          "Writing inside pictures comes out garbled, so never ask for labels, signs or text in the picture; put names in the caption or your reply instead. " +
          "Do not use it for maps or floor plans that must be accurate.",
        {
          subject: z
            .string()
            .min(10)
            .max(320)
            .describe("The main thing in the picture and what it is doing, in one sentence, most important first. E.g. 'A giant green serpent rears out of a square pool, towering over Bear, who raises his shield.'"),
          setting: z.string().max(260).optional().describe("Where it is: the kind of place and its two or three most telling features. E.g. 'A stone temple hall with two pillars and an altar with candles at the back.'"),
          others: z.string().max(260).optional().describe("Anyone or anything else that must be seen, by looks and position. E.g. 'Two guards in bronze helmets lie on the floor at the left.'"),
          view: z.string().max(140).optional().describe("From where it is seen and how close. E.g. 'Seen from behind the hero, wide view' or 'Close-up of the face'."),
          light: z.string().max(140).optional().describe("Time of day and what lights the scene. E.g. 'Cold moonlight through a hole in the roof', 'Bright noon sun', 'One torch'."),
          mood: z.string().max(100).optional().describe("One or two words. E.g. 'tense', 'triumphant'."),
          close_up: z
            .boolean()
            .optional()
            .describe("true when a hero is the main subject and seen close (a portrait, a duel up close): their stored portrait is then used for the face. Leave false for wider scenes, where it would get in the way."),
          quality: z
            .enum(["normal", "fine"])
            .optional()
            .describe("fine uses a better painter that follows the scene more closely, but only four are possible in an evening. Use it when the players ask for a fine, important or better picture, or for the one great moment of the evening. Otherwise leave it out."),
          caption: z.string().min(1).max(80).describe("Short caption shown under the picture, in the players' language."),
          heroes: z.array(z.string()).max(6).optional().describe("Names of the heroes who appear in the picture."),
          shape: z.enum(["wide", "square", "tall"]).optional().describe("wide for scenes (default), square for portraits and objects, tall for towers and full figures."),
        },
        async (args) =>
          answer(
            await paint({
              description: composeScene(args),
              caption: args.caption,
              heroes: args.heroes ?? [],
              shape: args.shape,
              ownLight: Boolean(args.light?.trim()),
              closeUp: args.close_up === true,
              quality: args.quality,
            }),
            "The picture is painted and the players see it now.",
          ),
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

  if (hooks.drawInventory) {
    const drawInventory = hooks.drawInventory;
    const shape = z.object({
      shape: z.enum(["rect", "ellipse", "circle", "line", "polygon"]),
      x: z.number().optional().describe("rect, ellipse, circle: left edge of the box it fills. line: where it starts."),
      y: z.number().optional().describe("rect, ellipse, circle: top edge. line: where it starts."),
      w: z.number().optional().describe("rect, ellipse: width. circle: its diameter."),
      h: z.number().optional().describe("rect, ellipse: height."),
      x2: z.number().optional().describe("line: where it ends."),
      y2: z.number().optional().describe("line: where it ends."),
      points: z.array(z.array(z.number()).length(2)).optional().describe("polygon: its corners, e.g. [[50,5],[60,70],[40,70]]."),
      fill: z
        .string()
        .optional()
        .describe("A colour word (steel, iron, silver, gold, bronze, copper, wood, darkwood, leather, bone, parchment, stone, cloth, fur, glass, water, flame, red, blue, green, purple, yellow, orange, brown, black, white, grey), a #rrggbb colour, or none."),
      stroke: z.string().optional().describe("Outline colour, the same words. Default dark ink; none for no outline."),
      width: z.number().optional().describe("Thickness of the outline, or of a line (default 2, lines 4)."),
      rotate: z.number().optional().describe("rect and ellipse: degrees to turn it around its own middle."),
    });
    const item = z.object({
      name: z.string().min(1).max(40).describe("What it is, as the players call it."),
      note: z.string().max(110).optional().describe("A few words of description: what it does, its damage or protection, what is special. Written out on the sheet."),
      count: z.number().int().min(1).optional().describe("How many (default 1)."),
      turn: z.number().optional().describe("Degrees to tilt the whole finished drawing, e.g. 45 for a sword lying at a slant. Draw the thing upright and tilt it with this, rather than turning single shapes."),
      shapes: z
        .array(shape)
        .max(16)
        .describe(
          "Your own little drawing of the thing, built from 3 to 10 basic shapes on a square that runs from 0,0 (top left) to 100,100 (bottom right). Later shapes lie on top of earlier ones. " +
            "E.g. a sword, drawn upright: a long thin steel rect for the blade (x 46, y 6, w 8, h 58), a short bronze rect across it for the guard (x 34, y 62, w 32, h 6), a leather rect for the grip (x 46, y 68, w 8, h 18), a gold circle for the pommel (x 44, y 84, w 12); then turn 45 on the item.",
        ),
    });
    tools.push(
      tool(
        "draw_inventory",
        "Draws a sheet of what the heroes carry and shows it to the players: every thing as a small drawing you make yourself out of basic shapes, with its name and a few words of description in real, readable writing. " +
          "Use it whenever the players ask to see, draw or picture their inventory, gear, equipment, loot or treasure. Never use `paint` for that (its writing comes out garbled) and never `draw_map`. " +
          "Take the things from party.md and the chronicle; list only what the heroes really have. It costs nothing and has no daily limit.",
        {
          title: z.string().max(60).describe("Heading of the sheet, in the players' language."),
          groups: z
            .array(
              z.object({
                name: z.string().max(40).describe("Whose things these are (a hero's name), or e.g. 'Shared' or 'On the pack mule'."),
                items: z.array(item).describe("That hero's things."),
              }),
            )
            .min(1)
            .max(8),
        },
        async (args) => answer(await drawInventory(args), "The inventory sheet is drawn and the players see it now."),
      ),
    );
  }

  if (hooks.drawPicture) {
    const drawPicture = hooks.drawPicture;
    const colours =
      "A colour word or #rrggbb. Words: sky, night, dusk, dawn, moon, sun, cloud, sand, grass, jungle, earth, mud, snow, sea, water, lava, flame, stone, darkstone, marble, wood, darkwood, " +
      "skin, paleskin, darkskin, leather, fur, cloth, bone, parchment, steel, iron, silver, gold, bronze, copper, rust, blood, shadow, red, blue, green, purple, yellow, orange, brown, black, white, grey.";
    const sceneShape = z.object({
      shape: z
        .enum(["rect", "ellipse", "circle", "line", "polygon", "curve", "blob"])
        .describe("polygon: straight-edged outline through `points`. blob: the same but softly rounded (bodies, heads of beasts, hills, clouds, cloaks). curve: a soft open line through `points` (serpents, tentacles, ropes, rivers, arms; make it thick with `width`)."),
      x: z.number().optional().describe("rect, ellipse, circle: left edge of the box it fills. line: where it starts."),
      y: z.number().optional().describe("rect, ellipse, circle: top edge. line: where it starts."),
      w: z.number().optional().describe("rect, ellipse: width. circle: its diameter."),
      h: z.number().optional().describe("rect, ellipse: height."),
      x2: z.number().optional().describe("line: where it ends."),
      y2: z.number().optional().describe("line: where it ends."),
      points: z.array(z.array(z.number()).length(2)).max(40).optional().describe("polygon, blob, curve: the points it runs through, e.g. [[10,90],[40,60],[80,90]]."),
      fill: z.string().optional().describe(`Inside colour, or none. ${colours}`),
      stroke: z.string().optional().describe("Outline colour (default dark ink), or none. For line and curve this is their colour."),
      width: z.number().optional().describe("Thickness of the outline (default 0.6), or of a line or curve (default 1.5; a serpent's body may be 8)."),
      rotate: z.number().optional().describe("rect and ellipse: degrees to turn it around its own middle."),
      opacity: z.number().optional().describe("0.1 to 1. Low values for glows, mist, shadows and light falling in."),
    });
    tools.push(
      tool(
        "draw_picture",
        "Draws a picture yourself and shows it to the players: a scene, a place, a creature, a person, a thing, built by you from basic shapes in a clear storybook style. It appears at once, costs nothing and has no limit. " +
          "Use it when the players ask you to draw or sketch something yourself, and for every picture while the table's pictures are switched to your own drawings, also the ones you show on your own when a new important character, item or area appears. " +
          "The canvas is 160 wide and 100 high (format wide), 100 x 100 (square) or 100 wide and 140 high (tall); x runs to the right and y DOWN, from 0,0 at the top left. Shapes may run off the edge. " +
          "Later shapes lie on top of earlier ones, so work from the back to the front: sky (the background), far things, the ground, the middle, then the figures in front, then small details and highlights. " +
          "Build each figure from a handful of shapes: a body blob, a head circle, hair, limbs as thick lines or curves, a weapon as a line, a shield as a circle. Make the main subject big, a third of the picture or more. " +
          "40 to 90 shapes make a good picture; a glow is a big faint circle (opacity 0.15) behind a light. Unlike the painter, you can write: use `labels` for names or signs when that helps. " +
          "Not for maps (draw_map) or for what the heroes carry (draw_inventory).",
        {
          title: z.string().min(1).max(80).describe("Caption written under the picture, in the players' language."),
          format: z.enum(["wide", "square", "tall"]).optional().describe("wide for scenes (default), square for portraits and things, tall for towers and standing figures."),
          background: z
            .object({ top: z.string().describe("Colour at the top."), bottom: z.string().optional().describe("Colour at the bottom; the two blend into each other.") })
            .optional()
            .describe("What fills the picture behind everything: a sky from top to bottom, or a wall colour. E.g. top night, bottom dusk."),
          shapes: z.array(sceneShape).min(3).max(160).describe("The picture, back to front."),
          labels: z
            .array(z.object({ x: z.number(), y: z.number(), text: z.string().max(40), size: z.number().optional().describe("Height of the writing, 2.5 to 9 (default 4)."), colour: z.string().optional() }))
            .max(10)
            .optional()
            .describe("Real, readable writing in the picture, centred on x,y: a name under a figure, a word on a sign."),
        },
        async (args) => answer(await drawPicture(args), "The picture is drawn and the players see it now."),
      ),
    );
  }

  if (hooks.drawMap && hooks.updateMap) {
    const drawMap = hooks.drawMap;
    const updateMap = hooks.updateMap;
    const area = z.object({
      id: z.string().describe("Short id. Rectangles that share an id are ONE room (use that for L-shapes); no wall is drawn between them."),
      name: z.string().optional().describe("Name written in the room, e.g. 'Guardroom'."),
      terrain: z.enum(TERRAINS).optional().describe("Ground. stone (default), wood and cave get walls; grass, sand, water, dirt and street are open country without walls."),
      walls: z.boolean().optional().describe("Override: true to wall in open ground (a walled garden), false for a room without walls."),
      x: z.number().int().describe("Left column, from 0."),
      y: z.number().int().describe("Top row, from 0."),
      w: z.number().int().min(1).describe("Width in squares."),
      h: z.number().int().min(1).describe("Height in squares."),
    });
    const door = z.object({
      x: z.number().int(),
      y: z.number().int(),
      side: z.enum(SIDES).describe("Which side of square (x,y) the door is on: n, e, s or w."),
      kind: z.enum(DOOR_KINDS).optional().describe("door (default), open (an archway or gap), locked, secret (only once the heroes found it)."),
    });
    const feature = z.object({
      x: z.number().int(),
      y: z.number().int(),
      kind: z.enum(FEATURE_KINDS).describe("What stands on that square. Use 'other' with a label for anything not listed."),
      label: z.string().optional().describe("A word or two written under it."),
    });
    const token = z.object({
      id: z.string().optional().describe("Short id to move it by later, e.g. 'bear', 'guard-1'."),
      name: z.string().optional().describe("Name shown in the legend. Needed for a new token."),
      kind: z.enum(TOKEN_KINDS).optional().describe("hero, ally, foe or neutral (the colour of the figure and its base)."),
      figure: z
        .enum(FIGURES)
        .optional()
        .describe(
          "The little figure it is drawn as; pick the closest. People: person (default), warrior (sword and shield), guard (spear), archer, rogue (cloak and daggers), sorcerer (also alchemists, witches), priest (also druids), noble, brute (giants, ogres, big thugs). " +
            "Creatures: beast (anything on four legs), mount (horses and riding beasts), flyer (birds, bats, winged things), serpent, insect (spiders, scorpions, giant bugs), undead, demon (also other monsters). Give each hero the figure that fits their main career.",
        ),
      x: z.number().int().optional().describe("Needed for a new token and to move one. Leave x and y out to change only what a token looks like."),
      y: z.number().int().optional(),
    });

    tools.push(
      tool(
        "draw_map",
        "Draws an accurate map and shows it to the players: a dungeon level, a building, a street, a ship's deck, a clearing. " +
          "The map is drawn exactly from what you give: squares on a grid, x to the right and y downwards, both from 0, one square about 2 metres. " +
          "Rooms and corridors are rectangles (`areas`); walls are drawn automatically around each room and between different rooms, so every way through a wall needs a door (kind 'open' for a plain opening). " +
          "Put in ONLY what the heroes have seen or been told; leave out undiscovered rooms, secret doors and hidden enemies, and add them later with update_map. " +
          "Use it when the players ask for a map, and at the start of a fight where positions matter. This replaces the current map; to change the current map use update_map instead.",
        {
          title: z.string().describe("Name of the place, in the players' language."),
          width: z.number().int().min(3).max(40).describe("Squares across. Leave a little room to grow."),
          height: z.number().int().min(3).max(40).describe("Squares down."),
          areas: z.array(area).describe("Rooms, corridors, open ground."),
          doors: z.array(door).optional(),
          features: z.array(feature).optional().describe("Stairs, tables, chests, crates, bookshelves, coffins, treasure, bones, tents, boats, carts, trees and so on, each drawn as a small picture."),
          tokens: z.array(token).optional().describe("Where each hero, companion and visible enemy stands."),
        },
        async (args) => answer(await drawMap(args), "The map is drawn and the players see it now."),
      ),
      tool(
        "update_map",
        "Changes the current map in place: move heroes and enemies as a fight goes on, add or remove tokens, and add rooms, doors and features the heroes have just discovered. " +
          "Send only what changes. A token is found by its id or name; give x and y to move it. A token that is not on the map yet is added (it then needs a name).",
        {
          tokens: z.array(token).optional().describe("Tokens to move or add."),
          remove_tokens: z.array(z.string()).optional().describe("Ids or names of tokens to take off the map (fallen, fled, out of sight)."),
          add_areas: z.array(area).optional().describe("Newly discovered rooms and corridors."),
          add_doors: z.array(door).optional(),
          add_features: z.array(feature).optional(),
          title: z.string().optional(),
          width: z.number().int().min(3).max(40).optional().describe("Only to make the map bigger."),
          height: z.number().int().min(3).max(40).optional(),
        },
        async (args) => answer(await updateMap(args), "The map is updated and the players see the change."),
      ),
    );
  }

  return createSdkMcpServer({ name: "table", tools });
}
