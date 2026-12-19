import { describe, expect, test } from "bun:test"
import type { Part } from "@opencode-ai/sdk/v2"
import {
  collectActivatedSkills,
  collectThinkingSkills,
  collectThinkingTrace,
  hasThinkingTrace,
  hasVisibleTurnOutput,
} from "./timeline-activity-data"

const raw = "PRIVATE_REASONING_SENTINEL"
const tool = (id: string, tool: string, status: "pending" | "running" | "completed" | "error", start = 1) =>
  ({
    id,
    type: "tool",
    tool,
    state: {
      status,
      input: { name: "TOOL_ARGUMENT_SENTINEL" },
      raw: "RAW_INPUT_SENTINEL",
      output: "TOOL_OUTPUT_SENTINEL",
      error: "PRIVATE_ERROR_SENTINEL",
      title: "PRIVATE_TITLE_SENTINEL",
      metadata: { name: "TOOL_METADATA_SENTINEL", sessionId: "PRIVATE_SESSION_SENTINEL" },
      time: { start, end: start + 1 },
    },
  }) as Part

const reasoning = {
  id: "reason",
  sessionID: "session",
  messageID: "message",
  type: "reasoning",
  text: raw,
  time: { start: 1 },
} satisfies Part

const text = { id: "text", sessionID: "session", messageID: "message", type: "text", text: "answer" } satisfies Part

describe("Thinking trace", () => {
  test("orders late reasoning by start time and keeps equal timestamps stable", () => {
    const parts = [tool("a", "read", "completed", 3), reasoning, tool("b", "bash", "running", 3)]
    expect(collectThinkingTrace(parts, false).map(node => node.id)).toEqual(["reasoning:reason", "tool:a", "tool:b"])
  })

  test("shows observed tool events in part order with a fixed label and explicit state", () => {
    expect(
      collectThinkingTrace([
        tool("a", "read", "running"),
        tool("b", "task", "pending"),
        tool("c", "TOOL_NAME_SENTINEL", "error"),
        tool("d", "skill", "completed"),
      ], true),
    ).toEqual([
      { id: "tool:a", kind: "tool", label: "Read file", state: "running" },
      { id: "tool:b", kind: "tool", label: "Run agent task", state: "pending" },
      { id: "tool:c", kind: "tool", label: "Tool call", state: "error" },
      { id: "tool:d", kind: "tool", label: "Load skill", state: "completed" },
    ])
  })

  test("never exposes generic reasoning, arbitrary metadata, or secret-shaped public summaries", () => {
    const withSummary = {
      ...reasoning,
      metadata: {
        openai: { reasoningSummary: "Provider-approved summary", raw, reasoningEncryptedContent: raw },
        reasoningSummary: "UNSCOPED_METADATA_SENTINEL",
      },
    } satisfies Part
    const unscoped = { ...reasoning, metadata: { reasoningSummary: raw } } satisfies Part
    const withSecret = {
      ...reasoning,
      metadata: { openai: { reasoningSummary: "Authorization: Bearer abcdefghijklmnopqrstuvwxyz" } },
    } satisfies Part
    const expectedNode = { id: "reasoning:reason", kind: "status", label: "Thinking", state: "running" }
    expect(collectThinkingTrace([reasoning], true)).toEqual([expectedNode])
    expect(collectThinkingTrace([unscoped], true)).toEqual([expectedNode])
    expect(collectThinkingTrace([withSecret], true)).toEqual([expectedNode])
    expect(collectThinkingTrace([withSummary], false)).toEqual([expectedNode])
    expect(collectThinkingTrace([withSummary], true)).toEqual([
      { id: "reasoning:reason", kind: "summary", label: "Reasoning summary", state: "running", detail: "Provider-approved summary" },
    ])
    const serial = JSON.stringify(collectThinkingTrace([withSummary, tool("a", "skill", "completed")], true))
    expect(serial).not.toContain("SENTINEL")
  })

  test("keeps an observed thought's ID after completion and writes only one answer step", () => {
    const ended = { ...reasoning, time: { start: 1, end: 2 } } satisfies Part
    expect(collectThinkingTrace([reasoning], false).map((node) => node.id)).toEqual(["reasoning:reason"])
    expect(collectThinkingTrace([ended, { ...text, id: "skip", synthetic: true }, text, { ...text, id: "other" }], false)).toEqual([
      { id: "reasoning:reason", kind: "status", label: "Thought", state: "completed" },
      { id: "reply", kind: "status", label: "Started reply" },
    ])
  })

  test("anchors native skill metadata to the real turn and inserts it by event time", () => {
    const turns = collectThinkingSkills([
      { id: "orphan", type: "skill", skill: "orphan-id", name: "private-orphan", text: raw, time: { created: 0 } },
      { id: "u1", type: "user", text: "first", time: { created: 1 } },
      { id: "s1", type: "skill", skill: "first-id", name: "layout", text: raw, time: { created: 3 } },
      { id: "s1-repeat", type: "skill", skill: "first-id", name: "layout", text: raw, time: { created: 4 } },
      { id: "s1-bad", type: "skill", skill: "secret-id", name: "Bearer abcdefghijklmnopqrstuvwxyz", text: raw, time: { created: 4 } },
      { id: "u2", type: "user", text: "second", time: { created: 5 } },
      { id: "s2", type: "skill", skill: "second-id", name: "testing", text: raw, time: { created: 6 } },
    ])
    expect(collectThinkingTrace([reasoning, tool("a", "read", "running", 5)], true, turns.get("u1"))).toEqual([
      { id: "reasoning:reason", kind: "status", label: "Thinking", state: "running" },
      { id: "skill:s1", kind: "skill", label: "layout", state: "completed" },
      { id: "tool:a", kind: "tool", label: "Read file", state: "running" },
    ])
    expect(collectThinkingTrace([], false, turns.get("u2")).map((node) => node.label)).toEqual(["testing"])
    expect(collectThinkingTrace([], false, turns.get("orphan"))).toEqual([])
  })

  test("historical activity includes observed reasoning and does not infer activity from reply text", () => {
    const withSummary = { ...reasoning, time: { start: NaN }, metadata: { openai: { reasoningSummary: "Public" } } } satisfies Part
    expect(hasThinkingTrace([text], true)).toBe(false)
    expect(hasThinkingTrace([reasoning], false)).toBe(true)
    expect(hasThinkingTrace([withSummary], false)).toBe(false)
    expect(hasThinkingTrace([withSummary], true)).toBe(true)
    expect(hasThinkingTrace([tool("a", "bash", "completed")], false)).toBe(true)
    const turns = collectActivatedSkills([
      { id: "u1", type: "user", text: "first", time: { created: 1 } },
      { id: "s1", type: "skill", skill: "first-id", name: "layout", text: raw, time: { created: 2 } },
    ])
    expect(hasThinkingTrace([], false, turns.get("u1"))).toBe(true)
  })
})

test("recognizes buffered assistant text and completed visible tools as non-empty", () => {
  const blank = { ...text, text: " " } satisfies Part
  expect(hasVisibleTurnOutput([blank])).toBe(false)
  expect(hasVisibleTurnOutput([blank], { text: "visible streamed reply" })).toBe(true)
  expect(hasVisibleTurnOutput([{ ...blank, synthetic: true }], { text: "hidden" })).toBe(false)
  expect(hasVisibleTurnOutput([tool("a", "todowrite", "completed")])).toBe(false)
  expect(hasVisibleTurnOutput([tool("a", "read", "completed")])).toBe(true)
})
