import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  createCustomCampusLocation,
  fetchLiveOsmFeaturesInCampus,
  reverseGeocodePoint,
} from '../services/liveGeo';

describe('liveGeo service', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('parses live Nominatim reverse geocoding data', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          name: 'Gulbarga - Devasuguru Highway',
          display_name:
            'Gulbarga - Devasuguru Highway, Rajapura, Nanduru, Kalaburagi, Karnataka, 585106, India',
          address: {
            road: 'Gulbarga - Devasuguru Highway',
            suburb: 'Rajapura',
            state_district: 'Kalaburagi',
            state: 'Karnataka',
            postcode: '585106',
          },
        }),
        { status: 200 }
      )
    );

    const res = await reverseGeocodePoint(17.288552, 76.867843);
    expect(res.primaryName).toBe('Gulbarga - Devasuguru Highway');
    expect(res.locality).toBe('Rajapura');
    expect(res.postcode).toBe('585106');
    expect(res.source).toBe('nominatim');
  });

  it('parses live Overpass OSM elements inside campus bbox', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          elements: [
            {
              type: 'way',
              id: 123,
              center: { lat: 17.2883, lon: 76.8689 },
              tags: { name: 'Shetty Institute of Technology', building: 'college' },
            },
            {
              type: 'node',
              id: 456,
              lat: 17.2885,
              lon: 76.8678,
              tags: {}, // untagged node ignored
            },
          ],
        }),
        { status: 200 }
      )
    );

    const features = await fetchLiveOsmFeaturesInCampus();
    expect(features).toHaveLength(1);
    expect(features[0].name).toBe('Shetty Institute of Technology');
    expect(features[0].category).toBe('college');
  });

  it('creates a custom CampusLocation pin from inspected satellite coordinates', () => {
    const pin = createCustomCampusLocation({
      name: 'AIML Department',
      category: 'aiml_department',
      floor: '2nd',
      latitude: 17.2884,
      longitude: 76.8691,
    });

    expect(pin.id).toMatch(/^custom-aiml-department-/);
    expect(pin.name).toBe('AIML Department');
    expect(pin.floor).toBe('2nd');
    expect(pin.isVerified).toBe(true);
  });
});
