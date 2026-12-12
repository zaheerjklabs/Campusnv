import { describe, expect, it, beforeEach } from 'vitest';
import { findRouteAStar } from '../algorithms/astar';
import { CAMPUS_LOCATION_TEMPLATES } from '../data/adminTemplates';
import { signInAdmin, signOutAdmin } from '../services/adminAuth';
import {
  buildCampusNavigationGraph,
  getGraphNodeIdForLocation,
  loadStoredLocations,
  resetStoredCampusData,
  upsertStoredLocation,
} from '../services/campusStore';

describe('Admin workflow, templates, and campus store', () => {
  beforeEach(async () => {
    resetStoredCampusData();
    await signOutAdmin();
  });

  it('rejects invalid admin credentials and accepts valid local admin credentials', async () => {
    const bad = await signInAdmin('admin', 'wrong-pass');
    expect(bad.session).toBeNull();
    expect(bad.error).toContain('Invalid');

    const good = await signInAdmin('admin', 'campusnav2026');
    expect(good.error).toBeNull();
    expect(good.session?.authenticated).toBe(true);
  });

  it('includes all requested campus buildings, offices, labs, and facilities templates', () => {
    const names = CAMPUS_LOCATION_TEMPLATES.map((t) => t.name);
    for (const expected of [
      'Main Gate',
      'Library',
      'Student Parking 1',
      'Student Parking 2',
      'Canteen',
      'Turf Cricket Ground',
      'Shetty Institute of Technology',
      'Shetty Institute of Pharmaceutical Sciences',
      'Shetty Homoeopathic Medical College & Hospital',
      'College Office (Fees & Accounts)',
      'Principal Cabin',
      'CS Department & Labs',
      'AIML Department & Labs',
      'EEE Department & Labs',
      'Civil Department & Labs',
      'EC Department & Labs',
      'Washroom',
      'Sports Room',
      'Classroom',
    ]) {
      expect(names).toContain(expected);
    }
  });

  it('persists newly added admin locations and connects them into the A* navigation graph', () => {
    const updated = upsertStoredLocation({
      id: 'custom-aiml-lab-test',
      campusId: '00000000-0000-0000-0000-000000000001',
      buildingId: 'sit-main',
      buildingName: 'Shetty Institute of Technology',
      roomNumber: 'Lab 201',
      name: 'AIML Lab',
      category: 'aiml_department',
      floor: '2nd Floor',
      latitude: 17.28828,
      longitude: 76.86895,
      aliases: ['aiml', 'aiml lab'],
      openingHours: '08:30 AM – 05:30 PM',
      description: 'AI & ML Lab',
      isVerified: true,
    });

    expect(loadStoredLocations().some((l) => l.name === 'AIML Lab')).toBe(true);

    const { nodes, edges } = buildCampusNavigationGraph(updated, []);
    const startNodeId = getGraphNodeIdForLocation('shetty-inst-ave');
    const goalNodeId = getGraphNodeIdForLocation('custom-aiml-lab-test');

    const route = findRouteAStar(nodes, edges, startNodeId, goalNodeId);
    expect(route.found).toBe(true);
    expect(route.nodeIds[route.nodeIds.length - 1]).toBe(goalNodeId);
  });
});
