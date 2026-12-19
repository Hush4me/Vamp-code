import type { SessionMessageInfo } from "@opencode-ai/client/promise"
import type { Part } from "@opencode-ai/sdk/v2"

type TraceState = "pending" | "running" | "completed" | "error"

export type ThinkingTraceNode = {
  id: string
  kind: "status" | "summary" | "tool" | "skill"
  label: string
  state?: TraceState
  detail?: string
}

export type ThinkingSkillActivation = { id: string; name: string; at: number }

const toolLabels = new Map([
  ["apply_patch", "Apply patch"],
  ["bash", "Run command"],
  ["codesearch", "Search code"],
  ["edit", "Edit file"],
  ["glob", "Find files"],
  ["grep", "Search files"],
  ["list", "List files"],
  ["lsp", "Check code symbols"],
  ["multiedit", "Edit files"],
  ["question", "Ask a question"],
  ["read", "Read file"],
  ["skill", "Load skill"],
  ["task", "Run agent task"],
  ["todoread", "Read task list"],
  ["todowrite", "Update task list"],
  ["webfetch", "Open web page"],
  ["websearch", "Search the web"],
  ["write", "Write file"],
])

const credential = /(?:\bsk-(?:proj-)?[a-z\d_-]{16,}|\bgh[pousr]_[a-z\d]{20,}|\bgithub_pat_[a-z\d_]{20,}|\b(?:AKIA|ASIA)[A-Z\d]{16}\b|\bBearer\s+[\w.+/=-]{12,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/i

function skillName(value: unknown) {
  return typeof value === "string" && /^[a-z\d][a-z\d._-]{0,63}$/i.test(value) && !credential.test(value)
    ? value
    : undefined
}

export function collectThinkingSkills(messages: readonly SessionMessageInfo[]) {
  const turns = new Map<string, ThinkingSkillActivation[]>()
  let userID: string | undefined
  for (const item of messages) {
    if (item.type === "user") {
      userID = item.id
      continue
    }
    if (item.type === "shell") {
      userID = undefined
      continue
    }
    if (item.type !== "skill" || !userID) continue
    const name = skillName(item.name)
    if (!name) continue
    const skills = turns.get(userID) ?? []
    skills.push({ id: item.id, name, at: item.time.created })
    turns.set(userID, skills)
  }
  return turns
}

export function collectActivatedSkills(messages: readonly SessionMessageInfo[]) {
  return new Map(
    Array.from(collectThinkingSkills(messages), ([id, skills]) => [id, new Set(skills.map((skill) => skill.name))] as const),
  )
}

function publicSummary(part: Extract<Part, { type: "reasoning" }>) {
  // The engine's generic reasoning text mixes public summaries and private reasoning.
  // Only a separately labeled provider metadata field is safe to display.
  const provider = part.metadata?.openai
  if (!provider || typeof provider !== "object" || Array.isArray(provider)) return
  const value = (provider as Record<string, unknown>).reasoningSummary
  if (typeof value !== "string" || value.length > 2000 || credential.test(value)) return
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, "").trim() ||
    undefined
}

function toolState(part: Extract<Part, { type: "tool" }>): TraceState | undefined {
  const status = part.state?.status
  if (status === "pending" || status === "running" || status === "completed" || status === "error") return status
}

export function hasThinkingTrace(
  parts: readonly Part[],
  showSummaries: boolean,
  activatedSkills?: ReadonlySet<string>,
) {
  return (
    !!activatedSkills?.size ||
    parts.some((part) =>
      part.type === "tool"
        ? !!toolState(part)
        : part.type === "reasoning" &&
          (Number.isFinite(part.time?.start) || (showSummaries && !!publicSummary(part))),
    )
  )
}

export function collectThinkingTrace(
  parts: readonly Part[],
  showSummaries: boolean,
  activatedSkills: Iterable<string | ThinkingSkillActivation> = [],
): ThinkingTraceNode[] {
  const nodes: ThinkingTraceNode[] = []
  const names = new Set<string>()
  const skills = Array.from(activatedSkills, (item): ThinkingSkillActivation | undefined => {
    const name = skillName(typeof item === "string" ? item : item.name)
    if (!name || names.has(name)) return
    names.add(name)
    return typeof item === "string" ? { id: name, name, at: Infinity } : { ...item, name }
  })
    .filter((item): item is ThinkingSkillActivation => !!item)
    .sort((left, right) => left.at - right.at)
  const partIDs = new Set<string>()
  let skillIndex = 0
  let reply: ThinkingTraceNode | undefined

  function addSkillsBefore(time: number) {
    while (skillIndex < skills.length && (time === Infinity || skills[skillIndex]!.at < time)) {
      const item = skills[skillIndex++]!
      nodes.push({ id: "skill:" + item.id, kind: "skill", label: item.name, state: "completed" })
    }
  }

  // A tool can be projected before an earlier reasoning event finishes streaming.
  const ordered = parts.map((part) => {
    const start = part.type === "tool"
      ? part.state.status === "pending" ? undefined : part.state.time?.start
      : part.type === "reasoning" || part.type === "text" ? part.time?.start : undefined
    return { part, start }
  })
  const timed = ordered.filter(({ start }) => Number.isFinite(start)).sort((a, b) => a.start! - b.start!)
  let cursor = 0
  for (const entry of ordered) {
    const part = Number.isFinite(entry.start) ? timed[cursor++]!.part : entry.part
    if (partIDs.has(part.id)) continue
    partIDs.add(part.id)
    if (part.type === "reasoning") {
      const summary = showSummaries ? publicSummary(part) : undefined
      if (!summary && !Number.isFinite(part.time?.start)) continue
      if (Number.isFinite(part.time?.start)) addSkillsBefore(part.time.start)
      const done = Number.isFinite(part.time?.end)
      nodes.push({
        id: "reasoning:" + part.id,
        kind: summary ? "summary" : "status",
        label: summary ? "Reasoning summary" : done ? "Thought" : "Thinking",
        state: done ? "completed" : "running",
        ...(summary ? { detail: summary } : {}),
      })
      continue
    }
    if (part.type === "tool") {
      const state = toolState(part)
      if (!state) continue
      const startedAt = part.state.status === "pending" ? undefined : part.state.time?.start
      if (typeof startedAt === "number" && Number.isFinite(startedAt)) addSkillsBefore(startedAt)
      nodes.push({ id: "tool:" + part.id, kind: "tool", label: toolLabels.get(part.tool) ?? "Tool call", state })
      continue
    }
    if (part.type !== "text" || part.synthetic || part.ignored) continue
    if (!reply) {
      const startedAt = part.time?.start
      if (typeof startedAt === "number" && Number.isFinite(startedAt)) addSkillsBefore(startedAt)
      reply = { id: "reply", kind: "status", label: "Started reply" }
      nodes.push(reply)
    }
  }
  addSkillsBefore(Infinity)
  return nodes
}

export function hasVisibleTurnOutput(parts: readonly Part[], deltas?: Readonly<Record<string, string | undefined>>) {
  return parts.some((part) => {
    if (part.type === "text") return !part.synthetic && !part.ignored && !!(deltas?.[part.id] ?? part.text ?? "").trim()
    // Finished user-facing tools already render an output row even without assistant prose.
    if (part.type === "tool") return part.tool !== "todowrite" && part.state?.status === "completed"
    return false
  })
}
