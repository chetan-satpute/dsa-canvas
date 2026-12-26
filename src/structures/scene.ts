import type { Point } from '../canvas/camera';
import { type Rect, rectAt } from '../canvas/style/geometry';
import { NODE_SIZE, type NodeState } from '../canvas/style/nodes';

/** A value a structure can hold; `null` is a missing value (drawn as `-`). */
export type Value = string | number | null;

/** One node as the canvas draws it. */
export type SceneNode = {
  /** Stable for the node's lifetime, so scenes can be matched up later. */
  id: string;
  center: Point;
  value: string | null;
  state: NodeState;
  /** Labels above the node, nearest first. */
  above: string[];
  /** Labels below the node, nearest first. */
  below: string[];
};

/** A directed edge between two nodes of the same scene, by id. */
export type SceneEdge = { from: string; to: string };

/**
 * A plain snapshot of a structure, ready to draw: no behaviour, no
 * references back into the structure.
 */
export type Scene = { nodes: SceneNode[]; edges: SceneEdge[] };

/** The rect a scene node occupies. */
export function nodeRect(node: SceneNode): Rect {
  return rectAt(node.center, NODE_SIZE.w, NODE_SIZE.h);
}

/** A value as node text: `null` stays missing, everything else a string. */
export function displayValue(value: Value): string | null {
  return value === null ? null : String(value);
}
