# Basketball Shootout

A two-player shootout at the winter festival. Two friends share one keyboard,
each with a ball and a hoop side by side, under backboards hung with paper
lanterns and dusted with snow.

## How to play

Both players play at the same time.

| Player   | Aim left | Aim right | Shoot    |
| -------- | -------- | --------- | -------- |
| Player 1 | `A`      | `D`       | hold `W` |
| Player 2 | `←`      | `→`       | hold `↑` |

- The arrow at your feet shows your aim. Hold the aim keys to turn it.
- Hold your shoot key to fill the power meter beside you. It is full after one
  second, and stays full. Release the key to shoot.
- The ball flies in an arc set by your aim and power. It drops through the
  hoop, bounces off the rim or the backboard, or misses.
- You have one ball. You can shoot again once it has left your half of the
  court.
- A round lasts 45 seconds. A ball still in the air at the buzzer doesn't
  count. When the round ends the screen shows both scores and who won, or a
  draw. Press Space or Enter, or click, to play again.

## Scoring

- A basket scores 2 points.
- Three baskets in a row put you on a hot streak: every further basket scores
  3 points (2 plus a bonus point) until you miss.
- A shot that leaves your half of the court without going in is a miss, and
  ends your streak.

When the round ends, the higher of the two scores is saved to the carnival's
score board, so the midway shows the best winning score.

## Files

- `game.ts`: the game logic (`createState`, `startCharge`, `release`, `step`,
  `moveBall`, `pointsForBasket`, `scoreBasket`, `winner`, `winningScore`) and
  the `basketballShootout` entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic.
