import { describe, expect, it } from 'vitest';
import * as turf from '@turf/turf';
import { findRouteAStar } from '../algorithms/astar';
import { findRouteDijkstra } from '../algorithms/dijkstra';
import {
  buildTurnInstructions,
  classifyTurnAngle,
  evaluateNavigationProgress,
} from '../algorithms/directions';
import {
  CAMPUS_LOCATIONS,
  CAMPUS_NAV_EDGES,
  CAMPUS_NAV_NODES,
  getNodeForLocation,
  matchLocationFromVoice,
  searchCampusLocations,
} from '../data/campusLocations';
import {
  findNearestCampusNode,
  getDistanceFromRouteMeters,
} from '../services/gps';
import {
  formatLiveNavigationCallout,
  formatTurnInstruction,
  parseVoiceCommand,
} from '../services/voice';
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

  it('formats Google Maps-style live callouts (100 metres ahead, approach, now, overview, reroute)', () => {
    expect(
      formatLiveNavigationCallout({
        type: 'turn_left',
        phase: 'ahead',
        language: 'en',
        distanceMeters: 100,
        targetLabel: 'Office',
      })
    ).toBe('100 metres ahead, turn left towards Office.');

    expect(
      formatLiveNavigationCallout({
        type: 'turn_right',
        phase: 'approach',
        language: 'en',
        distanceMeters: 30,
        targetLabel: 'Main Building',
      })
    ).toBe('In 30 metres, turn right towards Main Building.');

    expect(
      formatLiveNavigationCallout({
        type: 'turn_left',
        phase: 'now',
        language: 'en',
        targetLabel: 'Canteen',
      })
    ).toBe('Turn left now towards Canteen.');

    expect(
      formatLiveNavigationCallout({
        type: 'start',
        phase: 'overview',
        language: 'en',
        targetLabel: 'Auditorium',
        totalDistanceMeters: 141,
      })
    ).toBe('Starting navigation to Auditorium, 141 metres, about 2 minutes walk.');

    expect(
      formatLiveNavigationCallout({
        type: 'straight',
        phase: 'rerouting',
        language: 'en',
      })
    ).toBe('Off route. Rerouting...');
  });

  it('parses Google Maps-style voice commands for from-to routes and navigation controls', () => {
    const fromTo = parseVoiceCommand('From Shetty Inst Ave Gate to Office', CAMPUS_LOCATIONS);
    expect(fromTo.kind).toBe('route_from_to');
    if (fromTo.kind === 'route_from_to') {
      expect(fromTo.fromLocation.id).toBe('shetty-inst-ave');
      expect(fromTo.toLocation.id).toBe('office');
    }

    const navTo = parseVoiceCommand('Take me to Canteen', CAMPUS_LOCATIONS);
    expect(navTo.kind).toBe('navigate_to');
    if (navTo.kind === 'navigate_to') {
      expect(navTo.location.id).toBe('canteen');
    }

    expect(parseVoiceCommand('Next step', CAMPUS_LOCATIONS).kind).toBe('next_step');
    expect(parseVoiceCommand('Repeat', CAMPUS_LOCATIONS).kind).toBe('repeat');
    expect(parseVoiceCommand('Mute voice', CAMPUS_LOCATIONS).kind).toBe('mute');
    expect(parseVoiceCommand('Unmute', CAMPUS_LOCATIONS).kind).toBe('unmute');
    expect(parseVoiceCommand('Recenter', CAMPUS_LOCATIONS).kind).toBe('recenter');
    expect(parseVoiceCommand('Stop navigation', CAMPUS_LOCATIONS).kind).toBe('stop');
  });

  it('triggers live Google Maps announcements at 100m ahead, 30m approach, turn now, arrival, and reroute', () => {
    const nodes: NavigationNode[] = [
      {
        id: 'n-start',
        locationId: null,
        name: 'Start Gate',
        latitude: 17.288,
        longitude: 76.868,
        nodeType: 'main_entrance',
        floor: 'Ground',
        isVerified: true,
      },
      {
        id: 'n-turn',
        locationId: null,
        name: 'Junction',
        latitude: 17.289, // ~111m north
        longitude: 76.868,
        nodeType: 'road_junction',
        floor: 'Ground',
        isVerified: true,
      },
      {
        id: 'n-goal',
        locationId: null,
        name: 'Canteen',
        latitude: 17.289,
        longitude: 76.8686, // ~64m east
        nodeType: 'checkpoint',
        floor: 'Ground',
        isVerified: true,
      },
    ];
    const geometry: [number, number][] = [
      [76.868, 17.288],
      [76.868, 17.289],
      [76.8686, 17.289],
    ];
    const steps = buildTurnInstructions(nodes, 'en');
    const announced = new Set<string>();

    // ~100m before turn node (11m north of n-start along line)
    const pt100 = turf.along(turf.lineString(geometry), 11, { units: 'meters' });
    const eval100 = evaluateNavigationProgress({
      steps,
      routeGeometry: geometry,
      latitude: pt100.geometry.coordinates[1],
      longitude: pt100.geometry.coordinates[0],
      currentStepIndex: 1,
      announcedKeys: announced,
      language: 'en',
    });
    expect(eval100.announcement?.phase).toBe('ahead');
    expect(eval100.announcement?.text).toContain('metres ahead, turn right');
    announced.add(eval100.announcement!.key);

    // ~30m before turn node
    const pt30 = turf.along(turf.lineString(geometry), 81, { units: 'meters' });
    const eval30 = evaluateNavigationProgress({
      steps,
      routeGeometry: geometry,
      latitude: pt30.geometry.coordinates[1],
      longitude: pt30.geometry.coordinates[0],
      currentStepIndex: 1,
      announcedKeys: announced,
      language: 'en',
    });
    expect(eval30.announcement?.phase).toBe('approach');
    expect(eval30.announcement?.text).toMatch(/^In \d+ metres, turn right/);
    announced.add(eval30.announcement!.key);

    // <= 12m at turn node -> triggers 'now' and advances to final step
    const ptNow = turf.along(turf.lineString(geometry), 105, { units: 'meters' });
    const evalNow = evaluateNavigationProgress({
      steps,
      routeGeometry: geometry,
      latitude: ptNow.geometry.coordinates[1],
      longitude: ptNow.geometry.coordinates[0],
      currentStepIndex: 1,
      announcedKeys: announced,
      language: 'en',
    });
    expect(evalNow.announcement?.phase).toBe('now');
    expect(evalNow.announcement?.text).toBe('Turn right now towards Canteen.');
    expect(evalNow.activeStepIndex).toBe(2);
    announced.add(evalNow.announcement!.key);

    // <= 10m at destination -> arrives
    const evalArrive = evaluateNavigationProgress({
      steps,
      routeGeometry: geometry,
      latitude: 17.289,
      longitude: 76.86858,
      currentStepIndex: 2,
      announcedKeys: announced,
      language: 'en',
    });
    expect(evalArrive.arrived).toBe(true);
    expect(evalArrive.announcement?.phase).toBe('arrive');
    expect(evalArrive.announcement?.text).toBe('You have arrived at Canteen.');

    // Off-route (>30m away from route line) -> triggers rerouting
    const evalReroute = evaluateNavigationProgress({
      steps,
      routeGeometry: geometry,
      latitude: 17.2885,
      longitude: 76.8674, // ~64m west of line
      currentStepIndex: 1,
      announcedKeys: new Set<string>(),
      language: 'en',
    });
    expect(evalReroute.shouldReroute).toBe(true);
    expect(evalReroute.announcement?.phase).toBe('rerouting');

    // Nearest node & route distance helpers
    const nearest = findNearestCampusNode(17.28899, 76.86766, CAMPUS_NAV_NODES);
    expect(nearest?.node.id).toBe('node-canteen');
    expect(getDistanceFromRouteMeters(17.2885, 76.868, geometry)).toBe(0);
  });
});
