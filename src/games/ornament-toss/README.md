# Ornament Ring Toss

A tall Christmas tree stands at the back of the booth, hung with paper lanterns,
with pegs sticking out of its branches. Toss rings onto the pegs and they hang
there as ornaments.

## How to play

- **Mouse or touch:** press anywhere on the booth, drag back and release, like a
  slingshot. The ring flies the opposite way to your drag, and the further you
  pull, the harder you throw. Dots show where the throw starts to go.
- **Keyboard:** `←` and `→` aim left and right, `↑` and `↓` throw harder or
  softer, and `Space` throws.
- You have 8 rings, thrown one at a time. A ring hooks on a peg when it falls
  onto it. A ring that misses falls into the snow.
- Each peg holds one ring. A ring that falls onto a peg that already has one
  passes it by.
- The round ends when the last ring lands. Click or press `Space` on the game
  over screen to play another round.

## Scoring

| Where the ring hangs | Points |
| -------------------- | ------ |
| A low branch         | 1      |
| A middle branch      | 3      |
| A top branch         | 5      |
| The star on top      | 10     |

A ring in the snow scores nothing. Your final score is saved to the carnival's
score board when the round ends, and your best shows on the midway.

## Files

- `game.ts`: the game logic (`createState`, `throwRing`, `step`, `catches`,
  `pointsFor`, `arcPoint`, `aimFromDrag`, `nudgeAim`) and the `ornamentToss`
  entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic.
