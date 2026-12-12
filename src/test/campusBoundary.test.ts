import { describe, expect, it } from 'vitest';
import {
  CAMPUS_BOUNDARY_CORNERS,
  CAMPUS_BOUNDARY_GEOJSON,
  getCampusAreaSqMeters,
  getCampusBounds,
  getCampusCenter,
  getCampusMaxBounds,
  isPointInsideCampusBoundary,
} from '../data/campusBoundary';

describe('campusBoundary', () => {
  it('stores all eight exact Kusnur campus boundary coordinates', () => {
    expect(CAMPUS_BOUNDARY_CORNERS).toHaveLength(8);
    expect(CAMPUS_BOUNDARY_CORNERS.map((c) => c.id)).toEqual([
      'P1',
      'P2',
      'P3',
      'P4',
      'P5',
      'P6',
      'P7',
      'P8',
    ]);

    const ring = CAMPUS_BOUNDARY_GEOJSON.geometry.coordinates[0];
    expect(ring).toHaveLength(9);
    // Longitude first, latitude second, closed polygon
    expect(ring[0]).toEqual([76.867461, 17.289885]);
    expect(ring[1]).toEqual([76.868486, 17.289941]);
    expect(ring[2]).toEqual([76.869445, 17.289884]);
    expect(ring[3]).toEqual([76.869735, 17.288638]);
    expect(ring[4]).toEqual([76.86964, 17.287889]);
    expect(ring[5]).toEqual([76.868921, 17.287823]);
    expect(ring[6]).toEqual([76.868213, 17.287761]);
    expect(ring[7]).toEqual([76.867843, 17.288552]);
    expect(ring[8]).toEqual(ring[0]);
  });

  it('computes tight campus bounds, maxBounds, center, and containment', () => {
    const [[minLng, minLat], [maxLng, maxLat]] = getCampusBounds();
    expect(minLng).toBeCloseTo(76.867461, 5);
    expect(maxLng).toBeCloseTo(76.869735, 5);
    expect(minLat).toBeCloseTo(17.287761, 5);
    expect(maxLat).toBeCloseTo(17.289941, 5);

    const [[maxMinLng, maxMinLat], [maxMaxLng, maxMaxLat]] = getCampusMaxBounds();
    expect(maxMinLng).toBeLessThan(minLng);
    expect(maxMaxLng).toBeGreaterThan(maxLng);
    expect(maxMinLat).toBeLessThan(minLat);
    expect(maxMaxLat).toBeGreaterThan(maxLat);

    const [centerLng, centerLat] = getCampusCenter();
    expect(isPointInsideCampusBoundary(centerLng, centerLat)).toBe(true);
    expect(isPointInsideCampusBoundary(76.8, 17.2)).toBe(false);
    expect(getCampusAreaSqMeters()).toBeGreaterThan(10000);
  });
});
