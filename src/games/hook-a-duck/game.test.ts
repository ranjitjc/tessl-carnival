import { describe, expect, it } from 'vitest';
import {
  CASTS,
  CATCH_RADIUS,
  DUCK_VALUES,
  LOWER_TIME,
  cast,
  createState,
  duckAt,
  duckPosition,
  hookDepth,
  step,
} from './game';

/** A state with one duck, standing still, so the hook knows where it is. */
function oneDuck(value = 25) {
  const state = createState();
  state.ducks = [{ angle: Math.PI / 2, value, hooked: false }];
  return state;
}

describe('hook a duck', () => {
  it('starts with every cast left and no score', () => {
    const state = createState();
    expect(state.casts).toBe(CASTS);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
    expect(state.ducks.map((d) => d.value)).toEqual([...DUCK_VALUES]);
  });

  it('floats the ducks round the loop', () => {
    const state = createState();
    const before = duckPosition(state.ducks[0]);
    step(state, 0.5);
    expect(duckPosition(state.ducks[0])).not.toEqual(before);
  });

  it('uses one cast per cast, and only one hook at a time', () => {
    const state = createState();
    expect(cast(state, 400, 420)).toBe(true);
    expect(state.casts).toBe(CASTS - 1);
    expect(cast(state, 400, 420)).toBe(false);
    expect(state.casts).toBe(CASTS - 1);
  });

  it('cannot cast once the casts run out', () => {
    const state = createState();
    state.casts = 0;
    expect(cast(state, 400, 420)).toBe(false);
    expect(state.cast).toBeNull();
  });

  it("scores the number on a duck's base when the hook lands on it", () => {
    const state = oneDuck(25);
    const duck = state.ducks[0];
    const { x, y } = duckPosition(duck);
    cast(state, x, y);
    // Jump to just before the hook reaches the water, so the duck has barely moved.
    state.cast!.time = LOWER_TIME - 0.001;
    step(state, 0.001);
    expect(state.score).toBe(25);
    expect(state.lastCatch).toBe(25);
    expect(duck.hooked).toBe(true);
  });

  it('misses when the hook lands away from every duck', () => {
    const state = oneDuck();
    const { x, y } = duckPosition(state.ducks[0]);
    cast(state, x + CATCH_RADIUS * 3, y);
    step(state, LOWER_TIME * 2);
    expect(state.score).toBe(0);
    expect(state.cast).toBeNull();
  });

  it('puts the duck back in the stream when the hook comes up', () => {
    const state = oneDuck();
    const { x, y } = duckPosition(state.ducks[0]);
    cast(state, x, y);
    state.cast!.time = LOWER_TIME - 0.001;
    step(state, 0.001);
    expect(state.ducks[0].hooked).toBe(true);
    step(state, LOWER_TIME);
    expect(state.ducks[0].hooked).toBe(false);
    expect(state.cast).toBeNull();
  });

  it('ends the round once the last cast is back up', () => {
    const state = oneDuck();
    state.casts = 1;
    cast(state, 10, 10);
    step(state, LOWER_TIME);
    expect(state.phase).toBe('playing');
    step(state, LOWER_TIME);
    expect(state.phase).toBe('over');
    expect(cast(state, 10, 10)).toBe(false);
  });

  it('hooks the nearest duck in reach, and skips a duck already on the hook', () => {
    const state = createState();
    state.ducks = [
      { angle: 0, value: 5, hooked: false },
      { angle: 0.05, value: 50, hooked: false },
    ];
    const near = duckPosition(state.ducks[1]);
    expect(duckAt(state, near.x, near.y)?.value).toBe(50);
    state.ducks[1].hooked = true;
    expect(duckAt(state, near.x, near.y)?.value).toBe(5);
  });

  it('lowers the hook to the water, then raises it back to the rod', () => {
    const c = { x: 0, y: 0, time: 0, caught: null };
    expect(hookDepth(c)).toBe(0);
    expect(hookDepth({ ...c, time: LOWER_TIME })).toBe(1);
    expect(hookDepth({ ...c, time: LOWER_TIME * 2 })).toBe(0);
  });
});
