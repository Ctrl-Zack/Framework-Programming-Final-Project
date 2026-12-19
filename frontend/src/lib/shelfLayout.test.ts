import { describe, expect, it } from 'vitest';
import { SHELF_CAMERA_Z, SHELF_VIEW, slotLabelBox } from './shelfLayout';

const pct = (value: string) => Number.parseFloat(value);

describe('slotLabelBox', () => {
  it('spreads six labels evenly across each rail, edge to edge inside the shelf sides', () => {
    const row = [0, 1, 2, 3, 4, 5].map(slotLabelBox);
    const step = pct(row[1].left) - pct(row[0].left);
    row.forEach((box, i) => expect(pct(box.left)).toBeCloseTo(pct(row[0].left) + step * i));
    expect(pct(row[0].width)).toBeCloseTo(step);
    // Symmetric around the middle of the view.
    expect(pct(row[0].left) + pct(row[5].left) + pct(row[5].width)).toBeCloseTo(100);
  });

  it('puts the bottom row below the top row, both inside the view', () => {
    const top = pct(slotLabelBox(0).top);
    const bottom = pct(slotLabelBox(6).top);
    expect(bottom).toBeGreaterThan(top);
    expect(bottom + pct(slotLabelBox(6).height)).toBeLessThan(100);
    expect(slotLabelBox(7).left).toBe(slotLabelBox(1).left);
  });

  it('places the camera so the rail plane fills the view height', () => {
    const half = Math.tan(((SHELF_VIEW.fov / 2) * Math.PI) / 180) * (SHELF_CAMERA_Z - 2.8);
    expect(half * 2).toBeCloseTo(SHELF_VIEW.height);
  });
});
