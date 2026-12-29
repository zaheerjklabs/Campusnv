import * as turf from '@turf/turf';
import { getDistanceFromRouteMeters } from '../services/gps';
import {
  formatLiveNavigationCallout,
  formatTurnInstruction,
  type NavigationAnnouncementPhase,
  type TurnInstructionType,
} from '../services/voice';
import type { LanguageCode, NavigationNode } from '../types/campus';

export interface RouteStepInstruction {
  nodeId: string;
  type: TurnInstructionType;
  distanceMeters: number;
  text: string;
  latitude?: number;
  longitude?: number;
  targetName?: string;
  cumulativeDistanceMeters?: number;
  bearing?: number | null;
}

export function classifyTurnAngle(prevBearing: number, nextBearing: number): TurnInstructionType {
  let delta = nextBearing - prevBearing;
  while (delta > 180) delta -= 360;
  while (delta < -180) delta += 360;

  if (Math.abs(delta) < 25) return 'straight';
  return delta > 0 ? 'turn_right' : 'turn_left';
}

export function buildTurnInstructions(
  orderedNodes: NavigationNode[],
  language: LanguageCode
): RouteStepInstruction[] {
  if (orderedNodes.length === 0) return [];
  if (orderedNodes.length === 1) {
    return [
      {
        nodeId: orderedNodes[0].id,
        type: 'arrive',
        distanceMeters: 0,
        text: formatTurnInstruction('arrive', language, 0, orderedNodes[0].name),
        latitude: orderedNodes[0].latitude,
        longitude: orderedNodes[0].longitude,
        targetName: orderedNodes[0].name,
        cumulativeDistanceMeters: 0,
        bearing: null,
      },
    ];
  }

  let cumulative = 0;
  const firstBearing = turf.bearing(
    turf.point([orderedNodes[0].longitude, orderedNodes[0].latitude]),
    turf.point([orderedNodes[1].longitude, orderedNodes[1].latitude])
  );

  const steps: RouteStepInstruction[] = [
    {
      nodeId: orderedNodes[0].id,
      type: 'start',
      distanceMeters: 0,
      text: formatTurnInstruction('start', language, 0, orderedNodes[1].name),
      latitude: orderedNodes[0].latitude,
      longitude: orderedNodes[0].longitude,
      targetName: orderedNodes[1].name,
      cumulativeDistanceMeters: 0,
      bearing: firstBearing,
    },
  ];

  for (let i = 1; i < orderedNodes.length - 1; i++) {
    const prev = orderedNodes[i - 1];
    const curr = orderedNodes[i];
    const next = orderedNodes[i + 1];

    const segDist = turf.distance(
      turf.point([prev.longitude, prev.latitude]),
      turf.point([curr.longitude, curr.latitude]),
      { units: 'meters' }
    );
    cumulative += Math.round(segDist);

    const bearingIn = turf.bearing(
      turf.point([prev.longitude, prev.latitude]),
      turf.point([curr.longitude, curr.latitude])
    );
    const bearingOut = turf.bearing(
      turf.point([curr.longitude, curr.latitude]),
      turf.point([next.longitude, next.latitude])
    );

    const turnType = classifyTurnAngle(bearingIn, bearingOut);
    steps.push({
      nodeId: curr.id,
      type: turnType,
      distanceMeters: Math.round(segDist),
      text: formatTurnInstruction(turnType, language, segDist, next.name),
      latitude: curr.latitude,
      longitude: curr.longitude,
      targetName: next.name,
      cumulativeDistanceMeters: cumulative,
      bearing: bearingOut,
    });
  }

  const last = orderedNodes[orderedNodes.length - 1];
  const prev = orderedNodes[orderedNodes.length - 2];
  const finalDist = turf.distance(
    turf.point([prev.longitude, prev.latitude]),
    turf.point([last.longitude, last.latitude]),
    { units: 'meters' }
  );
  cumulative += Math.round(finalDist);

  steps.push({
    nodeId: last.id,
    type: 'arrive',
    distanceMeters: Math.round(finalDist),
    text: formatTurnInstruction('arrive', language, finalDist, last.name),
    latitude: last.latitude,
    longitude: last.longitude,
    targetName: last.name,
    cumulativeDistanceMeters: cumulative,
    bearing: null,
  });

  return steps;
}

export interface NavigationProgressEvaluation {
  activeStepIndex: number;
  distanceToNextTurnMeters: number;
  remainingDistanceMeters: number;
  etaMinutes: number;
  distanceFromRouteMeters: number;
  shouldReroute: boolean;
  arrived: boolean;
  announcement: {
    key: string;
    phase: NavigationAnnouncementPhase;
    text: string;
  } | null;
}

export function evaluateNavigationProgress(params: {
  steps: RouteStepInstruction[];
  routeGeometry: [number, number][];
  latitude: number;
  longitude: number;
  currentStepIndex: number;
  announcedKeys: Set<string>;
  language: LanguageCode;
}): NavigationProgressEvaluation {
  const {
    steps,
    routeGeometry,
    latitude,
    longitude,
    currentStepIndex,
    announcedKeys,
    language,
  } = params;

  if (steps.length === 0) {
    return {
      activeStepIndex: 0,
      distanceToNextTurnMeters: 0,
      remainingDistanceMeters: 0,
      etaMinutes: 1,
      distanceFromRouteMeters: 0,
      shouldReroute: false,
      arrived: false,
      announcement: null,
    };
  }

  const safeIdx = Math.min(
    Math.max(steps.length > 1 ? 1 : 0, currentStepIndex),
    steps.length - 1
  );
  const userPt = turf.point([longitude, latitude]);
  const distanceFromRouteMeters = getDistanceFromRouteMeters(
    latitude,
    longitude,
    routeGeometry
  );

  // Reroute only if user drifted > 30m off route while still near campus (< 500m)
  const shouldReroute =
    distanceFromRouteMeters > 30 && distanceFromRouteMeters < 500;

  let activeIdx = safeIdx;
  const distToStep = (idx: number): number => {
    const step = steps[idx];
    if (step?.latitude === undefined || step?.longitude === undefined) {
      return step?.distanceMeters ?? 0;
    }
    return Math.round(
      turf.distance(userPt, turf.point([step.longitude, step.latitude]), {
        units: 'meters',
      })
    );
  };

  let distToTarget = distToStep(activeIdx);
  let announcement: NavigationProgressEvaluation['announcement'] = null;
  let arrived = false;

  if (shouldReroute) {
    const rerouteKey = `reroute:${activeIdx}`;
    if (!announcedKeys.has(rerouteKey)) {
      announcement = {
        key: rerouteKey,
        phase: 'rerouting',
        text: formatLiveNavigationCallout({
          type: 'straight',
          phase: 'rerouting',
          language,
        }),
      };
    }
  } else if (distToTarget <= 12) {
    const reachedStep = steps[activeIdx];
    if (activeIdx === steps.length - 1) {
      arrived = true;
      const arriveKey = `${activeIdx}:arrive`;
      if (!announcedKeys.has(arriveKey)) {
        announcement = {
          key: arriveKey,
          phase: 'arrive',
          text: formatLiveNavigationCallout({
            type: 'arrive',
            phase: 'arrive',
            language,
            targetLabel: reachedStep.targetName,
          }),
        };
      }
    } else {
      const nowKey = `${activeIdx}:now`;
      if (!announcedKeys.has(nowKey)) {
        announcement = {
          key: nowKey,
          phase: 'now',
          text: formatLiveNavigationCallout({
            type: reachedStep.type,
            phase: 'now',
            language,
            targetLabel: reachedStep.targetName,
          }),
        };
      }
      activeIdx = Math.min(activeIdx + 1, steps.length - 1);
      distToTarget = distToStep(activeIdx);
    }
  } else {
    const targetStep = steps[activeIdx];
    if (distToTarget >= 65 && distToTarget <= 140) {
      const aheadKey = `${activeIdx}:ahead`;
      if (!announcedKeys.has(aheadKey)) {
        announcement = {
          key: aheadKey,
          phase: 'ahead',
          text: formatLiveNavigationCallout({
            type: targetStep.type,
            phase: 'ahead',
            language,
            distanceMeters: distToTarget,
            targetLabel: targetStep.targetName,
          }),
        };
      }
    } else if (distToTarget >= 16 && distToTarget <= 50) {
      const approachKey = `${activeIdx}:approach`;
      if (!announcedKeys.has(approachKey)) {
        announcement = {
          key: approachKey,
          phase: 'approach',
          text: formatLiveNavigationCallout({
            type: targetStep.type,
            phase: 'approach',
            language,
            distanceMeters: distToTarget,
            targetLabel: targetStep.targetName,
          }),
        };
      }
    }
  }

  let remainingMeters = distToTarget;
  for (let i = activeIdx + 1; i < steps.length; i++) {
    remainingMeters += steps[i].distanceMeters;
  }

  return {
    activeStepIndex: activeIdx,
    distanceToNextTurnMeters: distToTarget,
    remainingDistanceMeters: arrived ? 0 : Math.max(0, Math.round(remainingMeters)),
    etaMinutes: arrived ? 0 : Math.max(1, Math.round(remainingMeters / 75)),
    distanceFromRouteMeters,
    shouldReroute,
    arrived,
    announcement,
  };
}
