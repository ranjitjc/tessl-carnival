# Hook a Duck

Rubber ducks float round a stream in a loop. Lower the hook on your rod to catch
one as it passes.

## How to play

- Move the mouse to aim: the dashed ring shows where the hook will land.
- Click to cast. The hook drops to the water, and if a duck is inside the ring
  when it gets there, the hook lifts it out.
- Ducks keep floating while the hook drops, so aim a little ahead of the duck you want.
- You have 8 casts. The round ends when the last cast is back up.
- Click again on the game over screen to play another round.

## Scoring

Each duck has a number on its base, hidden until you lift it out of the water.
That number is what the catch scores. There are ten ducks on the stream:

| Number | Ducks |
| ------ | ----- |
| 5      | 5     |
| 10     | 3     |
| 25     | 1     |
| 50     | 1     |

A caught duck goes back in the stream, so you can catch it again. A cast that
misses scores nothing.

Your final score is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `cast`, `step`, `duckAt`, `duckPosition`)
  and the `hookADuck` entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic.
