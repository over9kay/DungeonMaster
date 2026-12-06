# Rulebook reference: what replaces the Rules/ PDFs

These files are meant to let a GM (human or the GM skill) run each ruleset without the original books. They keep every **number, table, threshold, test, procedure and game term** exactly as printed. The prose is condensed.

| Folder | System | Files |
|---|---|---|
| `bol/` | Barbarians of Lemuria, **Mythic+ edition** (plus a page on the 2009 first edition) | world, heroes/origins/careers, magic/alchemy/advancement, battles/ships/gear, bestiary/NPCs, saga generator/tables/adventures, first-edition differences |
| `fate/` | Fate Core System (+ Very Large Monsters, FAE↔Core conversion, Achievements, licensing guide) | core rules, characters/skills/advancement, GM/opposition/scenarios/extras |
| `sr5/` | Shadowrun, Fifth Edition core rulebook + errata + Beginner Box | core mechanics & characters, combat, magic, Matrix & rigging, gear, GM/NPCs/world, quick start & errata |

`systems/<id>/` (the in-play packs) stays the short version. These files are the full detail behind it.

## Sources and page numbers

Page refs are the **printed** page numbers of each book. To find the PDF page:
- **BoL Mythic+** (the "ilide.info-barbarians-of-lemuria-explicit…" PDF): PDF page = printed + 2.
- **BoL first edition** ("Barbarians of Lemuria Rulebook v1.pdf"): the PDF's own page numbers.
- **Fate Core** ("Fate_Core_Electronic.pdf"): PDF page ≈ printed + 8. The German Fate Core PDF, ePub and Kindle copies are the same book and are not summarised separately.
- **SR5 Core Rulebook** (CAT27000, 2nd printing): PDF page = printed + 2. The errata is CAT27000E (current as of 02/09/2014) and is folded into every sr5 file. The full list is in `sr5/quick-start-and-errata.md`.

## Licensing
- **Fate Core** and the other Fate SRD material are CC-BY 3.0. Near-verbatim text is allowed with attribution, which is at the end of each fate file.
- **Barbarians of Lemuria** and **Shadowrun** are copyrighted. These files keep exact game terms, numbers and tables (needed for play) and short quotes where wording matters. Everything else is summarised. They are for this group's private use. Don't publish them.

## Scope: what is NOT covered
Without the PDFs, nothing below survives. Back up the folder before deleting it.
- **Shadowrun supplements:**
  - SR5: Run & Gun, Street Grimoire, Run Faster, Bullets & Bandages, Aetherology, Shadow Spells, Stolen Souls, Splintered State, Sioux Nation, Digital Grimoire, the Alphaware box content.
  - The whole **SR4** library and the **SR1–3** sourcebooks.
  - The adventures, DLC missions, fiction, cards and "SRx - Generic Stuff".
  - Only the SR5 core rulebook, its errata and the Beginner Box Quick-Start Rules are condensed here.
- **Art, maps and handouts** from any book, plus the BoL sample-adventure maps.
- The **Ms. Myth** booklet from the SR5 Beginner Box.

## Before deleting Rules/
- The table-app's **Rulebooks page** indexes the BoL Mythic+ PDF, and a text cache lives in `Rules/.text/`. Both stop working once the PDFs are gone.
- `Rules/` is gitignored, so the PDFs are **not** in GitHub or any backup the repo provides.
- `GMSkill/SKILL.md` and `books.json` hold page references into those PDFs. The page numbers in these files are the same printed pages, so they remain valid citations.
