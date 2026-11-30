# Snowball Daruma Toss

Red daruma dolls stand on three shelves at the back of a lantern-lit stall,
some of them wearing little Santa hats, with a small gold daruma on the top
shelf. Knock them off with snowballs.

## How to play

- Move the mouse (or your finger) to aim, and click (or tap) to throw a snowball
  at that spot.
- You have 10 snowballs. One flies at a time: wait for it to land before you
  throw the next.
- A snowball that lands on a daruma knocks it off the shelf.
- The round ends when your last snowball has landed, or when every daruma is down.
- Click again on the game over screen to play another round.

## Scoring

| Daruma                | Points |
| --------------------- | ------ |
| Plain red             | 1      |
| Wearing a Santa hat   | 3      |
| Small gold, top shelf | 5      |

Knocking the last daruma off a shelf adds a +5 bonus for clearing it.

| Shelf  | Darumas                              |
| ------ | ------------------------------------ |
| Top    | plain, gold, plain                   |
| Middle | plain, hat, plain, hat, plain        |
| Bottom | hat, plain, plain, plain, plain, hat |

Your final score is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `throwSnowball`, `step`, `darumaAt`, `knockDown`,
  `pointsFor`, `isShelfCleared`, `snowballPosition`) and the `darumaToss` entry, the default
  export the midway finds.
- `game.test.ts`: tests for the game logic.
