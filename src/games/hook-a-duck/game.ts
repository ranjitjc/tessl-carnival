import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const CASTS = 8;
/** The stream is an oval loop; ducks float round it clockwise. */
export const STREAM = { x: WIDTH / 2, y: 270, rx: 300, ry: 150 } as const;
/** Radians per second round the loop. */
export const DUCK_SPEED = 0.6;
export const DUCK_RADIUS = 20;
/** How close the hook has to land to a duck's centre to catch it. */
export const CATCH_RADIUS = 24;
/** Seconds for the hook to go down, and again to come back up. */
export const LOWER_TIME = 0.4;
/** The number on each duck's base, in order round the loop. */
export const DUCK_VALUES = [5, 10, 5, 25, 5, 10, 5, 50, 10, 5] as const;
const ROD_Y = 40;

export interface Duck {
  /** Position round the loop, in radians. */
  angle: number;
  value: number;
  /** True while the duck is on the hook, out of the water. */
  hooked: boolean;
}

export interface Cast {
  x: number;
  y: number;
  /** Seconds since the cast started. */
  time: number;
  caught: Duck | null;
}

export interface HookADuckState {
  ducks: Duck[];
  cast: Cast | null;
  casts: number;
  score: number;
  /** The value of the last duck caught, shown until the next cast. */
  lastCatch: number | null;
  phase: 'playing' | 'over';
}

export function createState(): HookADuckState {
  const spacing = (Math.PI * 2) / DUCK_VALUES.length;
  const ducks = DUCK_VALUES.map((value, i) => ({ angle: spacing * i, value, hooked: false }));
  return { ducks, cast: null, casts: CASTS, score: 0, lastCatch: null, phase: 'playing' };
}

export function duckPosition(duck: Duck): { x: number; y: number } {
  return {
    x: STREAM.x + Math.cos(duck.angle) * STREAM.rx,
    y: STREAM.y + Math.sin(duck.angle) * STREAM.ry,
  };
}

/** The floating duck nearest to the point, if one is within reach of the hook. */
export function duckAt(state: HookADuckState, x: number, y: number): Duck | null {
  let nearest: Duck | null = null;
  let nearestDistance = CATCH_RADIUS;
  for (const duck of state.ducks) {
    if (duck.hooked) continue;
    const pos = duckPosition(duck);
    const distance = Math.hypot(pos.x - x, pos.y - y);
    if (distance <= nearestDistance) {
      nearest = duck;
      nearestDistance = distance;
    }
  }
  return nearest;
}

/** Lowers the hook at the point. Returns false if the hook is busy or no casts are left. */
export function cast(state: HookADuckState, x: number, y: number): boolean {
  if (state.phase !== 'playing' || state.cast || state.casts === 0) return false;
  state.cast = { x, y, time: 0, caught: null };
  state.casts -= 1;
  state.lastCatch = null;
  return true;
}

/** How far down the hook is, from 0 at the rod to 1 at the water. */
export function hookDepth(cast: Cast): number {
  const t = cast.time / LOWER_TIME;
  return t <= 1 ? t : Math.max(0, 2 - t);
}

/** Advances the game by `dt` seconds. */
export function step(state: HookADuckState, dt: number): void {
  for (const duck of state.ducks) {
    if (!duck.hooked) duck.angle = (duck.angle + DUCK_SPEED * dt) % (Math.PI * 2);
  }

  const current = state.cast;
  if (current) {
    const wasLowering = current.time < LOWER_TIME;
    current.time += dt;
    if (wasLowering && current.time >= LOWER_TIME) {
      const duck = duckAt(state, current.x, current.y);
      if (duck) {
        duck.hooked = true;
        current.caught = duck;
        state.score += duck.value;
        state.lastCatch = duck.value;
      }
    }
    if (current.time >= LOWER_TIME * 2) {
      // Put the duck back in the stream where it was caught.
      if (current.caught) current.caught.hooked = false;
      state.cast = null;
    }
  }

  if (state.casts === 0 && !state.cast) state.phase = 'over';
}

function drawDuck(ctx: CanvasRenderingContext2D, x: number, y: number, value?: number) {
  const { colors } = theme;
  ctx.fillStyle = colors.accent;
  ctx.beginPath();
  ctx.ellipse(x, y, DUCK_RADIUS, DUCK_RADIUS * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + DUCK_RADIUS * 0.6, y - DUCK_RADIUS * 0.6, DUCK_RADIUS * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colors.stripeA;
  ctx.fillRect(x + DUCK_RADIUS, y - DUCK_RADIUS * 0.65, 8, 5);
  ctx.fillStyle = colors.background;
  ctx.beginPath();
  ctx.arc(x + DUCK_RADIUS * 0.7, y - DUCK_RADIUS * 0.7, 2, 0, Math.PI * 2);
  ctx.fill();
  if (value !== undefined) {
    // Show the number on the duck's base once it is out of the water.
    ctx.fillStyle = colors.background;
    ctx.font = canvasFont('small', 'bold');
    ctx.textAlign = 'center';
    ctx.fillText(String(value), x, y + DUCK_RADIUS * 0.7 + 14);
  }
}

function draw(ctx: CanvasRenderingContext2D, state: HookADuckState, aim: { x: number; y: number }) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, ROD_Y);
  }

  // The stream, with a wooden rim either side.
  ctx.lineWidth = 64;
  ctx.strokeStyle = colors.wood;
  ctx.beginPath();
  ctx.ellipse(STREAM.x, STREAM.y, STREAM.rx, STREAM.ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 52;
  ctx.strokeStyle = colors.water;
  ctx.stroke();

  for (const duck of state.ducks) {
    if (duck.hooked) continue;
    const pos = duckPosition(duck);
    drawDuck(ctx, pos.x, pos.y);
  }

  // The rod's line and hook: at the aim when ready, lowering at the cast point when casting.
  const hook = state.cast
    ? {
        x: state.cast.x,
        y: ROD_Y + (state.cast.y - ROD_Y) * hookDepth(state.cast),
      }
    : { x: aim.x, y: ROD_Y + 20 };
  if (!state.cast && state.phase === 'playing') {
    ctx.strokeStyle = colors.muted;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(aim.x, aim.y, CATCH_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.strokeStyle = colors.text;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(hook.x, ROD_Y);
  ctx.lineTo(hook.x, hook.y);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(hook.x, hook.y + 6, 6, 0, Math.PI);
  ctx.stroke();
  if (state.cast?.caught) {
    drawDuck(ctx, hook.x, hook.y + 12 + DUCK_RADIUS, state.cast.caught.value);
  }

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Casts ${state.casts}/${CASTS}`, WIDTH - 16, HEIGHT - 20);
  if (state.lastCatch !== null) {
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.fillText(`+${state.lastCatch}`, WIDTH / 2, HEIGHT - 20);
  }

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Out of casts! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const hookADuck: CarnivalGame = {
  id: 'hook-a-duck',
  name: 'Hook a Duck',
  description:
    'Hook the ducks as they float round the stream. Each one hides a number on its base.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;
    const aim = { x: WIDTH / 2, y: STREAM.y + STREAM.ry };

    const toCanvas = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * WIDTH,
        y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
      };
    };
    const onMove = (event: PointerEvent) => Object.assign(aim, toCanvas(event));
    const onDown = (event: PointerEvent) => {
      Object.assign(aim, toCanvas(event));
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
      } else {
        cast(state, aim.x, aim.y);
      }
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(hookADuck.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state, aim);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default hookADuck;
