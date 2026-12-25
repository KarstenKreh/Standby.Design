import type { Step } from './palette';

export const INPUT_STEPS = {
  light: { rest: 400, hover: 500 },
  dark: { rest: 400, hover: 300 },
} as const satisfies Record<'light' | 'dark', { rest: Step; hover: Step }>;
