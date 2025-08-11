import { normalizeEvaluation } from '../services/analysisService';

describe('normalizeEvaluation()', () => {
  it('handles centipawn scores', () => {
    const r1 = normalizeEvaluation({ cp: 0 });
    expect(r1.display).toBe('+0.0');
    expect(r1.normalized).toBeCloseTo(0.5, 3);

    const r2 = normalizeEvaluation({ cp: 100 }); // +1.0
    expect(r2.display).toBe('+1.0');
    expect(r2.normalized).toBeGreaterThan(0.5);

    const r3 = normalizeEvaluation({ cp: -300 }); // -3.0
    expect(r3.display).toBe('-3.0');
    expect(r3.normalized).toBeLessThan(0.5);
  });

  it('clamps extreme values', () => {
    const r = normalizeEvaluation({ cp: 5000 }); // +50 pawns clamped to +10
    expect(r.display).toBe('+50.0'); // display reflects raw pawns
    expect(r.normalized).toBeCloseTo(1.0, 5);
  });

  it('handles mate scores', () => {
    const rMate = normalizeEvaluation({ mate: 3 });
    expect(rMate.display).toBe('Mate in 3');
    expect(rMate.normalized).toBe(1.0);

    const rMated = normalizeEvaluation({ mate: -2 });
    expect(rMated.display).toBe('Mated in 2');
    expect(rMated.normalized).toBe(0.0);
  });

  it('handles undefined input', () => {
    const r = normalizeEvaluation(undefined);
    expect(r.display).toBe('+0.0');
    expect(r.normalized).toBe(0.5);
  });
});
