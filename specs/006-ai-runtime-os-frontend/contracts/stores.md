# Contract: Client Stores (Zustand)

Each store exposes a typed state slice + actions. Stores hold **derived projections and UI state
only** — never an authoritative aggregate. Shapes are the contract that components and tests depend on.

## runtimeStore
```ts
{
  status: 'idle'|'connecting'|'connected'|'reconnecting',
  buffer: ObservationEvent[],        // bounded ring (e.g., last N)
  activity: RuntimeActivity | null,  // derived via deriveActive(...)
  liveAvailable: boolean,
  // actions
  connect(): void, disconnect(): void,
  ingest(ev: ObservationEvent): void,   // from SSE; updates buffer + re-derives activity
  loadSnapshot(): Promise<void>,        // GET /api/runtime
}
```

## replayStore
```ts
{
  selection: { type:'session'|'workflow', id:string } | null,
  events: ObservationEvent[],   // sorted (timestamp, event_id)
  position: number,             // -1..events.length-1
  playing: boolean, speed: number,
  load(sel): Promise<void>, play(): void, pause(): void,
  step(n: 1|-1): void, jump(index: number): void, setSpeed(s:number): void,
  // selectors
  current(): ObservationEvent|null, runningTotals(): Summary /* via lib/analytics */, timeline(): TimelineNode[],
}
```
**Invariant**: `load(sel)` twice ⇒ identical `events` order & identical end `runningTotals()` (SC-002).

## selectionStore
```ts
{
  activeWorkflowId?: string, activeSessionId?: string,
  pinnedWorkflowId?: string, pinnedSessionId?: string,   // persisted
  inspector?: InspectorTarget,
  breadcrumb: { kind:string, key:string, href:string }[],
  select(target): void, pin(kind, id): void, openInspector(t: InspectorTarget): void,
}
```
**Persistence**: pinned ids → localStorage; survives workspace switches (FR-016).

## graphStore
```ts
{
  view: 'workflow'|'agent'|'prompt'|'session'|'model',
  collapsed: Set<string>, selectedNodeId?: string, selectedEdgeId?: string,
  viewport: { x:number,y:number,zoom:number },
  setView(v): void, toggleCollapse(id): void, selectNode(id): void,
}
```

## searchStore
```ts
{
  open: boolean, query: string, results: SearchResult[], recents: string[] /* persisted */,
  openPalette(): void, setQuery(q): void, run(): Promise<void> /* GET /api/search, <500ms */,
}
```

## alertStore  (lifecycle via existing lib/alert-state — never mutates events)
```ts
{ alerts: Alert[], acknowledge(id): Promise<void>, resolve(id): Promise<void> }
```

## recommendationStore
```ts
{ recommendations: Recommendation[], dismissed: Set<string> /* persisted */, dismiss(id): void }
```

## settingsStore  (all persisted)
```ts
{
  theme: 'light'|'dark'|'system',
  activeWindowMinutes: number,   // default 5 (FR-004)
  density: 'comfortable'|'compact',
  setTheme(t): void, setActiveWindow(m:number): void,
}
```

## Global rules
- No store imports a charting/graph lib; presentation reads stores, never the reverse.
- Any number a store exposes for display is computed by a `lib/analytics` function (so it reconciles),
  or is a raw `ObservationEvent` field — never a hand-rolled sum.
- Stores are initializable from a fixture event array for offline tests (no network).
