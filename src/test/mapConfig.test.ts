import { describe, expect, it } from 'vitest';
import { resolveMapStyle } from '../services/mapConfig';

describe('mapConfig', () => {
  it('uses licensed MapTiler hybrid/satellite URLs when API key is configured', () => {
    const withLabels = resolveMapStyle(
      'satellite',
      {
        provider: 'maptiler',
        mapTilerApiKey: 'test-key-123',
        mapboxAccessToken: '',
        customSatelliteTileUrl: '',
        customSatelliteAttribution: '',
      },
      true
    );

    expect(withLabels.isLicensedSatelliteActive).toBe(true);
    expect(withLabels.fallbackNotice).toBeNull();
    expect(withLabels.style).toBe(
      'https://api.maptiler.com/maps/hybrid/style.json?key=test-key-123'
    );

    const withoutLabels = resolveMapStyle(
      'satellite',
      {
        provider: 'maptiler',
        mapTilerApiKey: 'test-key-123',
        mapboxAccessToken: '',
        customSatelliteTileUrl: '',
        customSatelliteAttribution: '',
      },
      false
    );

    expect(withoutLabels.style).toBe(
      'https://api.maptiler.com/maps/satellite/style.json?key=test-key-123'
    );
  });

  it('uses Esri World Imagery satellite tiles (with live labels overlay) when no API key is provided', () => {
    const resolved = resolveMapStyle('satellite', {
      provider: 'maptiler',
      mapTilerApiKey: '',
      mapboxAccessToken: '',
      customSatelliteTileUrl: '',
      customSatelliteAttribution: '',
    });

    expect(resolved.isLicensedSatelliteActive).toBe(true);
    expect(resolved.styleId).toBe('satellite');
    expect(resolved.attributionText).toContain('Esri');
    expect(typeof resolved.style).toBe('object');
  });
});
