/**
 * Deep-link builders — the single source of entity URLs ("everything clickable",
 * FR-015). Every workspace renders entities through these so navigation is uniform
 * and reaches any entity (or its events) in ≤ 3 clicks (SC-001).
 */

export type EntityKind =
  | "workflow"
  | "agent"
  | "prompt"
  | "session"
  | "model"
  | "provider"
  | "event";

export function hrefFor(kind: EntityKind, id: string): string {
  const q = encodeURIComponent(id);
  switch (kind) {
    case "workflow":
      return `/replay?type=workflow&id=${q}`;
    case "session":
      return `/replay?type=session&id=${q}`;
    case "agent":
      return `/explorer?view=agent&node=${q}`;
    case "prompt":
      return `/analytics?tab=prompt&entity=${q}`;
    case "model":
      return `/analytics?tab=model&entity=${q}`;
    case "provider":
      return `/analytics?tab=provider&entity=${q}`;
    case "event":
      return `/replay?event=${q}`;
    default:
      return "/";
  }
}

/** Map a runtime ActiveEntity kind to a nav EntityKind. */
export function activeKindToEntity(kind: "workflow" | "agent" | "session" | "model"): EntityKind {
  return kind;
}
