# DungeonMaster

A tabletop Game Master played by Claude, and the Table it is played at: a window where one to six players share a
keyboard, with live character sheets, dice, maps, pictures, voices and background sound. It started with Barbarians
of Lemuria and is being widened to more games (Fate Core, Shadowrun 5).

## What is where

| Folder | What it holds |
|---|---|
| `Campaigns\` | The campaigns, one folder each: character sheets, chronicle, the Game Master's notes, pictures, transcripts and the saved evening. The Game Master's notes hold spoilers. |
| `Rules\` | Your own rulebooks as PDFs, one folder per game. They are copyrighted and are not part of this repository. |
| `rpg tools\table-app\` | The Table's program. How to play: `rpg tools\table-app\README.md`. |
| `rpg tools\GMSkill\` | The Game Master's instructions: `SKILL.md` (the core for every game), one pack per game in `systems\`, the condensed rulebook references in `reference\` and the rules quizzes in `quizzes\`. |
| `rpg tools\docs\` | For developers: `DEVELOPING.md` (where things are, how to build and test), `STATUS.md` (what is built and what is open) and `HANDOFF.md` (where the last session left off). Old plans and records are in `archive\`. |
| `Installer\` | The Setup for another PC. Not part of this repository. |

This folder is also the folder the Game Master works in, so it must keep its name and place: Claude finds the saved
evenings by it. To play, start `rpg tools\Start the Table.cmd` or the shortcut beside it.

Rules for Claude when working on the program are in `rpg tools\CLAUDE.md`. No `CLAUDE.md` may ever lie in this folder
itself: the Game Master would take it for its own instructions.
