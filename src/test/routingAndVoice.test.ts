import { describe, expect, it } from 'vitest';
import { findRouteAStar } from '../algorithms/astar';
import { findRouteDijkstra } from '../algorithms/dijkstra';
import { buildTurnInstructions, classifyTurnAngle } from '../algorithms/directions';
import {
  CAMPUS_NAV_EDGES,
  CAMPUS_NAV_NODES,
  getNodeForLocation,
  matchLocationFromVoice,
  searchCampusLocations,
} from '../data/campusLocations';
import { formatTurnInstruction } from '../services/voice';
import type { NavigationEdge, NavigationNode } from '../types/campus';

describe('routing and multilingual voice instructions', () => {
  it('never fabricates straight-line routes when no verified pathways exist', () => {
    const result = findRouteAStar([], [], 'n1', 'n2');
    expect(result.found).toBe(false);
    expect(result.geometry).toEqual([]);
    expect(result.reason).toContain('No verified walking pathways');
  });

  it('routes along Shetty Institute of Technology campus graph from Gate to Central Courtyard', () => {
    const startNode = getNodeForLocation('shetty-inst-ave')!;
    const goalNode = getNodeForLocation('central-courtyard')!;

    const route = findRouteAStar(
      CAMPUS_NAV_NODES,
      CAMPUS_NAV_EDGES,
      startNode.id,
      goalNode.id
    );

    expect(route.found).toBe(true);
    expect(route.nodeIds).toEqual([
      'node-gate',
      'node-junction',
      'node-parking',
      'node-main-entrance',
      'node-courtyard',
    ]);
    expect(route.totalDistanceMeters).toBe(161);
    expect(route.geometry.length).toBeGreaterThan(2);
  });

  it('finds verified shortest path with A* and Dijkstra and generates turns', () => {
    const nodes: NavigationNode[] = [
      {
        id: 'n1',
        locationId: null,
        name: 'Start Gate',
        latitude: 17.288,
        longitude: 76.868,
        nodeType: 'main_entrance',
        floor: 'Ground',
        isVerified: true,
      },
      {
        id: 'n2',
        locationId: null,
        name: 'Path Junction',
        latitude: 17.2885,
        longitude: 76.868,
        nodeType: 'road_junction',
        floor: 'Ground',
        isVerified: true,
      },
      {
        id: 'n3',
        locationId: null,
        name: 'East Entrance',
        latitude: 17.2885,
        longitude: 76.8686,
        nodeType: 'building_entrance',
        floor: 'Ground',
        isVerified: true,
      },
    ];

    const edges: NavigationEdge[] = [
      {
        id: 'e1',
        sourceNodeId: 'n1',
        targetNodeId: 'n2',
        distanceMeters: 55,
        geometry: [
          [76.868, 17.288],
          [76.868, 17.2885],
        ],
        walkingDirection: 'bidirectional',
        accessibility: true,
        restrictions: null,
        hasStairs: false,
        isVerified: true,
      },
      {
        id: 'e2',
        sourceNodeId: 'n2',
        targetNodeId: 'n3',
        distanceMeters: 64,
        geometry: [
          [76.868, 17.2885],
          [76.8686, 17.2885],
        ],
        walkingDirection: 'bidirectional',
        accessibility: true,
        restrictions: null,
        hasStairs: false,
        isVerified: true,
      },
    ];

    const astar = findRouteAStar(nodes, edges, 'n1', 'n3');
    const dijkstra = findRouteDijkstra(nodes, edges, 'n1', 'n3');

    expect(astar.found).toBe(true);
    expect(astar.nodeIds).toEqual(['n1', 'n2', 'n3']);
    expect(astar.totalDistanceMeters).toBe(119);
    expect(dijkstra.nodeIds).toEqual(['n1', 'n2', 'n3']);

    expect(classifyTurnAngle(0, 90)).toBe('turn_right');
    expect(classifyTurnAngle(90, 0)).toBe('turn_left');
    expect(classifyTurnAngle(0, 10)).toBe('straight');

    const steps = buildTurnInstructions(nodes, 'en');
    expect(steps.map((s) => s.type)).toEqual(['start', 'turn_right', 'arrive']);
  });

  it('supports location search and voice command matching', () => {
    expect(searchCampusLocations('courtyard')[0]?.id).toBe('central-courtyard');
    expect(matchLocationFromVoice('Take me to Main Building')?.id).toBe('main-building');
    expect(matchLocationFromVoice('Navigate to parking')?.id).toBe('parking-area');
    expect(matchLocationFromVoice('Take me to Canteen')?.id).toBe('canteen');
    expect(matchLocationFromVoice('Navigate to office')?.id).toBe('office');
    expect(matchLocationFromVoice('Go to principal cabin')?.id).toBe('principal-cabin');
    expect(matchLocationFromVoice('Find computer science department')?.id).toBe(
      'computer-science-department'
    );
    expect(matchLocationFromVoice('Show auditorium')?.id).toBe('auditorium');
  });

  it('routes to all newly added Kusnur campus locations from Shetty Inst Ave Gate', () => {
    const startNode = getNodeForLocation('shetty-inst-ave')!;
    for (const locId of [
      'canteen',
      'office',
      'principal-cabin',
      'computer-science-department',
      'auditorium',
    ]) {
      const goalNode = getNodeForLocation(locId);
      expect(goalNode).toBeDefined();
      const route = findRouteAStar(
        CAMPUS_NAV_NODES,
        CAMPUS_NAV_EDGES,
        startNode.id,
        goalNode!.id
      );
      expect(route.found).toBe(true);
      expect(route.nodeIds[route.nodeIds.length - 1]).toBe(goalNode!.id);
    }
  });

  it('formats multilingual turn templates in English, Kannada, Hindi, and Urdu', () => {
    expect(formatTurnInstruction('turn_left', 'en', 30)).toBe('Turn left in 30 metres.');
    expect(formatTurnInstruction('turn_left', 'kn', 30)).toBe('30 ಮೀಟರ್ ನಂತರ ಎಡಕ್ಕೆ ತಿರುಗಿ.');
    expect(formatTurnInstruction('turn_left', 'hi', 30)).toBe('30 मीटर बाद बाएं मुड़ें।');
    expect(formatTurnInstruction('turn_left', 'ur', 30)).toBe('30 میٹر کے بعد بائیں مڑیں۔');
  });
});
