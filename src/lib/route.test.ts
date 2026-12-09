import { describe, expect, it } from 'vitest';

import { parseRoute, roomPath } from '@/lib/route';

describe('route utilities', () => {
  it('parses landing and normalized room paths', () => {
    expect(parseRoute('/')).toEqual({ kind: 'landing' });
    expect(parseRoute('/unknown')).toEqual({ kind: 'landing' });
    expect(parseRoute('/room/velvet-42')).toEqual({
      kind: 'room',
      code: 'VELVET-42',
    });
    expect(parseRoute('/room/velvet%2042/')).toEqual({
      kind: 'room',
      code: 'VELVET-42',
    });
  });

  it('builds normalized room paths', () => {
    expect(roomPath('velvet 42')).toBe('/room/VELVET-42');
  });
});
