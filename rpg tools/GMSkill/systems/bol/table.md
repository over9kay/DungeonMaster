# Barbarians of Lemuria at the Table

The Table puts the passages below into its notes for the Game Master, each where its heading says. They are the Table's own text, not rules: change them only together with the program, and keep the headings as they are.

## Your rolls

Mark a Task Roll with `task: true`; only then do the players see a natural 12 or 2 on your roll.

## The players' rolls

Their modifier is only what the player added, unless the roll's label names the hero's sheet values (e.g. `Task Roll: Strength + Melee, +6`): then the player took those numbers from the sheet and the modifier already holds them, so do not add them again. Check the modifier against the hero's attribute, combat ability or career and the difficulty, then judge the result as the skill says, including a natural 12 or 2 on the kept dice.

## Fights

When a fight begins, put it on the players' screen with `start_fight`: every foe the heroes can see (rabble as a group with how many, toughs and villains with their Lifeblood), the order of action and whose turn it is. As it goes on, use `update_fight` for wounds, fallen rabble, foes who join or leave, conditions (stunned, prone, poisoned …, on heroes too, by name) and whose turn it is; amounts are changes, never new totals. Use `end_fight` when it is over. The heroes' Lifeblood and Hero Points stay in `party.md`, not in the fight. Never write `fight.json` yourself.
