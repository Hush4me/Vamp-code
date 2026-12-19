import { createMemo, For, Show } from "solid-js"
import type { ThinkingTraceNode } from "./timeline-activity-data"
import "./timeline-activity.css"

export function ReplyStatus(props: { text: string; kind: "waiting" | "error" }) {
  return (
    <p class="vamp-reply-status" data-kind={props.kind} role={props.kind === "error" ? "alert" : "status"}>
      {props.text}
    </p>
  )
}

type ThinkingTreeData = {
  thinking: boolean
  nodes: readonly ThinkingTraceNode[]
}

const stateLabel = {
  pending: "Queued",
  running: "Running",
  completed: "Done",
  error: "Failed",
  unfinished: "Unfinished",
} satisfies Record<NonNullable<ThinkingTraceNode["state"]> | "unfinished", string>

function ThinkingBranches(props: ThinkingTreeData) {
  // Keep already painted branches keyed by event ID. A state update must not replay their motion.
  const initial = new Set(props.nodes.map((node) => node.id))
  const byID = createMemo(() => new Map(props.nodes.map((node) => [node.id, node] as const)))
  const ids = createMemo(() => [...byID().keys()])
  const hasSummary = () => props.nodes.some((node) => node.kind === "summary")
  return (
    <div class="vamp-thinking-branches">
      <Show
        when={ids().length}
        fallback={
          <p class="vamp-thinking-note">
            {props.thinking
              ? "Waiting for the model to respond."
              : "No public summary or tool activity was shared."}
          </p>
        }
      >
        <ol role="list" class="vamp-thinking-list" aria-label="Activity steps">
          <For each={ids()}>
            {(id) => {
              const node = () => byID().get(id)
              const state = () => {
                const current = node()?.state
                if (!props.thinking && (current === "running" || current === "pending")) return "unfinished"
                return current
              }
              return (
                <li
                  class="vamp-thinking-node"
                  classList={{ "vamp-thinking-node-new": !initial.has(id) }}
                  data-vamp-thinking-node
                  data-kind={node()?.kind}
                  data-state={state()}
                >
                  <div class="vamp-thinking-bubble">
                    <span>{node()?.label}</span>
                    <Show when={state()}>
                      {(state) => <span class="vamp-thinking-state">{stateLabel[state()]}</span>}
                    </Show>
                  </div>
                  <Show when={node()?.detail}>
                    {(detail) => <p class="vamp-thinking-detail">{detail()}</p>}
                  </Show>
                </li>
              )
            }}
          </For>
        </ol>
        <Show when={!props.thinking && !hasSummary()}>
          <p class="vamp-thinking-note vamp-thinking-note-after">The model didn’t share a public summary.</p>
        </Show>
      </Show>
    </div>
  )
}

export function ThinkingTree(
  props: ThinkingTreeData & { open: boolean; label: string; onOpenChange: (open: boolean) => void },
) {
  return (
    <details
      class="vamp-thinking-tree"
      data-vamp-thinking-tree
      data-state={props.thinking ? "running" : "finished"}
      open={props.open}
      onToggle={(event) => {
        if (event.currentTarget.open !== props.open) props.onOpenChange(event.currentTarget.open)
      }}
    >
      <summary class="vamp-thinking-summary">
        <span class="vamp-reply-sigil" aria-hidden="true" />
        <span>{props.label}</span>
        <svg class="vamp-thinking-chevron" aria-hidden="true" width="14" height="14" viewBox="0 0 14 14">
          <path d="m4 5.5 3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </summary>
      <span class="sr-only" role="status">{props.thinking ? props.label : ""}</span>
      <Show when={props.open}>
        <ThinkingBranches thinking={props.thinking} nodes={props.nodes} />
      </Show>
    </details>
  )
}
