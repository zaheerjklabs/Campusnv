import type { NavigationEdge, NavigationNode } from '../types/campus';
import type { RoutePathResult } from './astar';

/**
 * Dijkstra alternative over verified campus navigation graph.
 */
export function findRouteDijkstra(
  nodes: NavigationNode[],
  edges: NavigationEdge[],
  startNodeId: string,
  goalNodeId: string,
  options: { accessibleOnly?: boolean } = {}
): RoutePathResult {
  if (nodes.length === 0 || edges.length === 0) {
    return {
      found: false,
      algorithm: 'dijkstra',
      nodeIds: [],
      edges: [],
      totalDistanceMeters: 0,
      geometry: [],
      reason: 'No verified walking pathways have been configured yet.',
    };
  }

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  if (!nodeMap.has(startNodeId) || !nodeMap.has(goalNodeId)) {
    return {
      found: false,
      algorithm: 'dijkstra',
      nodeIds: [],
      edges: [],
      totalDistanceMeters: 0,
      geometry: [],
      reason: 'Selected start or destination node is not registered.',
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

  const unvisited = new Set<string>(nodes.map((n) => n.id));
  const dist = new Map<string, number>([[startNodeId, 0]]);
  const prev = new Map<string, { prevId: string; edge: NavigationEdge }>();

  while (unvisited.size > 0) {
    let currentId: string | null = null;
    let smallest = Infinity;
    for (const id of unvisited) {
      const d = dist.get(id) ?? Infinity;
      if (d < smallest) {
        smallest = d;
        currentId = id;
      }
    }

    if (!currentId || smallest === Infinity) break;
    if (currentId === goalNodeId) break;
    unvisited.delete(currentId);

    for (const { nextId, edge } of adjacency.get(currentId) ?? []) {
      if (!unvisited.has(nextId)) continue;
      const alt = smallest + edge.distanceMeters;
      if (alt < (dist.get(nextId) ?? Infinity)) {
        dist.set(nextId, alt);
        prev.set(nextId, { prevId: currentId, edge });
      }
    }
  }

  if (!prev.has(goalNodeId) && startNodeId !== goalNodeId) {
    return {
      found: false,
      algorithm: 'dijkstra',
      nodeIds: [],
      edges: [],
      totalDistanceMeters: 0,
      geometry: [],
      reason: 'No verified walkable route connects the selected locations.',
    };
  }

  const nodeIds: string[] = [goalNodeId];
  const usedEdges: NavigationEdge[] = [];
  let cursor = goalNodeId;
  while (prev.has(cursor)) {
    const step = prev.get(cursor)!;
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
    algorithm: 'dijkstra',
    nodeIds,
    edges: usedEdges,
    totalDistanceMeters: Math.round(dist.get(goalNodeId) ?? 0),
    geometry,
  };
}
