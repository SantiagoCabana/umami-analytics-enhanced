import { describe, expect, test } from 'vitest';
import { replayConfigInputSchema } from './request-schema';

describe('replayConfigInputSchema', () => {
  test('accepts only boolean automatic activity settings', () => {
    expect(replayConfigInputSchema.parse({ autoActivity: true })).toEqual({ autoActivity: true });
    expect(replayConfigInputSchema.parse({ autoActivity: false })).toEqual({ autoActivity: false });
    expect(replayConfigInputSchema.safeParse({ autoActivity: 'true' }).success).toBe(false);
  });
});
