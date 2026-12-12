import * as turf from '@turf/turf';
import type { NavigationEdge, NavigationNode } from '../types/campus';

export interface RoutePathResult {
  found: boolean;
  algorithm: 'astar' | 'dijkstra';
  nodeIds: string[];
  edges: NavigationEdge[];
  totalDistanceMeters: number;
  geometry: [number, number][];
  reason?: string;
}

function heuristicMeters(a: NavigationNode, b: NavigationNode): number {
  return turf.distance(
    turf.point([a.longitude, a.latitude]),
    turf.point([b.longitude, b.latitude]),
    { units: 'meters' }
  );
}

/**
 * Graph-based A* pedestrian pathfinding over verified campus nodes and edges.
 * Never fabricates straight-line routes when pathways are missing or disconnected.
 */
export function findRouteAStar(
  nodes: NavigationNode[],
  edges: NavigationEdge[],
  startNodeId: string,
  goalNodeId: string,
  options: { accessibleOnly?: boolean } = {}
): RoutePathResult {
  if (nodes.length === 0 || edges.length === 0) {
    return {
      found: false,
      algorithm: 'astar',
      nodeIds: [],
      edges: [],
      totalDistanceMeters: 0,
      geometry: [],
      reason: 'No verified walking pathways have been configured yet.',
    };
  }

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const startNode = nodeMap.get(startNodeId);
  const goalNode = nodeMap.get(goalNodeId);

  if (!startNode || !goalNode) {
    return {
      found: false,
      algorithm: 'astar',
      nodeIds: [],
      edges: [],
      totalDistanceMeters: 0,
      geometry: [],
      reason: 'Selected start or destination node is not registered.',
    };
  }

  if (startNodeId === goalNodeId) {
    return {
      found: true,
      algorithm: 'astar',
      nodeIds: [startNodeId],
      edges: [],
      totalDistanceMeters: 0,
      geometry: [[startNode.longitude, startNode.latitude]],
    };
  }

  const adjacency = new Map<string, Array<{ nextId: string; edge: NavigationEdge }>>();
  for (const edge of edges) {
    if (!edge.isVerified) continue;
    if (options.accessibleOnly && (!edge.accessibility || edge.hasStairs)) continue;

    if (!adjacency.has(edge.sourceNodeId)) adjacency.set(edge.sourceNodeId, []);
    adjacency.get(edge.sourceNodeId)!.push({ nextId: edge.targetNodeId, edge });

    if (edge.walkingDirection === 'bidirectional') {
      if (!adjacency.has(edge.targetNodeId)) adjacency.set(edge.targetNodeId, []);
      adjacency.get(edge.targetNodeId)!.push({ nextId: edge.sourceNodeId, edge });
    }
  }

  const openSet = new Set<string>([startNodeId]);
  const cameFrom = new Map<string, { prevId: string; edge: NavigationEdge }>();
  const gScore = new Map<string, number>([[startNodeId, 0]]);
  const fScore = new Map<string, number>([
    [startNodeId, heuristicMeters(startNode, goalNode)],
  ]);

  while (openSet.size > 0) {
    let currentId: string | null = null;
    let lowestF = Infinity;
    for (const id of openSet) {
      const f = fScore.get(id) ?? Infinity;
      if (f < lowestF) {
        lowestF = f;
        currentId = id;
      }
    }

    if (!currentId) break;
    if (currentId === goalNodeId) {
      const nodeIds: string[] = [currentId];
      const usedEdges: NavigationEdge[] = [];
      let cursor = currentId;
      while (cameFrom.has(cursor)) {
        const step = cameFrom.get(cursor)!;
        usedEdges.unshift(step.edge);
        nodeIds.unshift(step.prevId);
        cursor = step.prevId;
      }

      const geometry: [number, number][] = [];
      for (const edge of usedEdges) {
        for (const coord of edge.geometry) {
          const last = geometry[geometry.length - 1];
          if (!last || last[0] !== coord[0] || last[1] !== coord[1]) {
            geometry.push(coord);
          }
        }
      }

      return {
        found: true,
        algorithm: 'astar',
        nodeIds,
        edges: usedEdges,
        totalDistanceMeters: Math.round(gScore.get(goalNodeId) ?? 0),
        geometry,
      };
    }

    openSet.delete(currentId);
    const neighbors = adjacency.get(currentId) ?? [];
    for (const { nextId, edge } of neighbors) {
      const nextNode = nodeMap.get(nextId);
      if (!nextNode) continue;

      const tentativeG = (gScore.get(currentId) ?? Infinity) + edge.distanceMeters;
      if (tentativeG < (gScore.get(nextId) ?? Infinity)) {
        cameFrom.set(nextId, { prevId: currentId, edge });
        gScore.set(nextId, tentativeG);
        fScore.set(nextId, tentativeG + heuristicMeters(nextNode, goalNode));
        openSet.add(nextId);
      }
    }
  }

  return {
    found: false,
    algorithm: 'astar',
    nodeIds: [],
    edges: [],
    totalDistanceMeters: 0,
    geometry: [],
    reason: 'No verified walkable route connects the selected locations.',
  };
}
