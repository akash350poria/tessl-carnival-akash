# Goldfish Scoop

A Japanese festival classic, kingyo-sukui, dressed for Christmas. Goldfish swim
in a shallow tub under a string of paper lanterns, with a few red-and-white
candy cane fish and the odd gold fish among them. Scoop up as many as you can
with a paper poi before the paper tears.

## How to play

- Move the poi with the mouse or your finger, or with the arrow keys.
- Press and hold the mouse button, your finger or `Space` to dip the poi into
  the water. Let go to lift it.
- Every fish over the poi when it lifts is caught and goes into your bowl, and
  a new fish swims into the tub.
- The paper wears while the poi is in the water, and faster while it moves.
  The paper bar shows how much is left. When it tears, the round ends, and
  whatever was over the poi swims away.
- The round also ends after 60 seconds.
- Click, tap or press Space on the game over screen to play another round.

## Scoring

| You catch       | Points |
| --------------- | ------ |
| Orange goldfish | 1      |
| Candy cane fish | 3      |
| Gold fish       | 10     |

About three in four fish are orange, one in five a candy cane fish and one in
twenty a gold fish. Gold fish are smaller and swim fastest.

Your final score is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `step`, `swim`, `spawnFish`, `pickKind`, `movePoiTo`,
  `dip`, `lift`, `isOverPoi`, `paperWear`, `seededRandom`) and the `goldfishScoop` entry, the
  default export the midway finds.
- `game.test.ts`: tests for the game logic.
