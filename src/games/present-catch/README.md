# Present Catch

A sleigh glides back and forth under a string of paper lanterns, dropping
presents. Catch them in your furoshiki-wrapped basket, and keep clear of the
coal.

## How to play

- Move the basket left and right with the arrow keys or `A` and `D`, or move
  the mouse or your finger over the game.
- You have three lives. Catching a lump of coal costs one.
- Presents fall faster, and the sleigh drops them more often, as the round goes on.
- The round ends after 60 seconds, or when you have lost all three lives.
- Click, tap or press Space on the game over screen to play another round.

## Scoring

| You catch     | Points | Lives |
| ------------- | ------ | ----- |
| Small present | +1     |       |
| Big present   | +3     |       |
| Gold present  | +10    |       |
| Lump of coal  | -5     | -1    |

Your score never drops below 0. About half of what falls is small presents, a
quarter big presents, a fifth coal, and one in twenty a rare gold present.

Your final score is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `step`, `drop`, `pickKind`, `isCaught`, `catchItem`,
  `moveBasketTo`, `fallSpeed`, `dropGap`, `seededRandom`) and the `presentCatch` entry, the
  default export the midway finds.
- `game.test.ts`: tests for the game logic.
