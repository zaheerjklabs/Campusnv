import * as turf from '@turf/turf';
import { formatTurnInstruction, type TurnInstructionType } from '../services/voice';
import type { LanguageCode, NavigationNode } from '../types/campus';

export interface RouteStepInstruction {
  nodeId: string;
  type: TurnInstructionType;
  distanceMeters: number;
  text: string;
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
      },
    ];
  }

  const steps: RouteStepInstruction[] = [
    {
      nodeId: orderedNodes[0].id,
      type: 'start',
      distanceMeters: 0,
      text: formatTurnInstruction('start', language, 0, orderedNodes[1].name),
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
    });
  }

  const last = orderedNodes[orderedNodes.length - 1];
  const prev = orderedNodes[orderedNodes.length - 2];
  const finalDist = turf.distance(
    turf.point([prev.longitude, prev.latitude]),
    turf.point([last.longitude, last.latitude]),
    { units: 'meters' }
  );

  steps.push({
    nodeId: last.id,
    type: 'arrive',
    distanceMeters: Math.round(finalDist),
    text: formatTurnInstruction('arrive', language, finalDist, last.name),
  });

  return steps;
}
