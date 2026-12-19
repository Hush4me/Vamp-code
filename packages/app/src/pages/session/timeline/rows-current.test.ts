import { describe, expect, mock, test } from "bun:test"
import type { SessionMessageInfo } from "@opencode-ai/client/promise"
import { normalizeSessionMessages } from "@/utils/session-message"

mock.module("@opencode-ai/session-ui/message-part", () => ({
  renderable: () => true,
  groupParts: (refs: Array<{ messageID: string; part: { id: string } }>) =>
    refs.map((ref) => ({
      type: "part" as const,
      key: ref.part.id,
      ref: { messageID: ref.messageID, partID: ref.part.id },
    })),
}))

const { Timeline, TimelineRow } = await import("./rows")
const { reuseTimelineRows } = await import("./row-reconciliation")

describe("current session timeline rows", () => {
  test("derives turns and tagged rows from chronological current messages", () => {
    const source = [
      { id: "msg_1", type: "user", text: "first", time: { created: 1 } },
      {
        id: "msg_2",
        type: "assistant",
        agent: "build",
        model: { id: "model", providerID: "provider" },
        content: [{ type: "text", text: "answer" }],
        time: { created: 2, completed: 3 },
      },
      { id: "msg_3", type: "user", text: "second", time: { created: 4 } },
      {
        id: "msg_4",
        type: "assistant",
        agent: "build",
        model: { id: "model", providerID: "provider" },
        content: [{ type: "reasoning", text: "working" }],
        time: { created: 5 },
      },
    ] satisfies SessionMessageInfo[]
    const normalized = normalizeSessionMessages("ses_1", source)
    const messages = new Map(normalized.messages.map((message) => [message.id, message]))

    const result = Timeline.constructSessionMessageRows(
      source,
      (messageID) => messages.get(messageID),
      (messageID) => normalized.parts.get(messageID) ?? [],
      true,
      "busy",
      true,
      normalized.messages.filter((message) => message.role === "user"),
    )

    expect(result.activeMessageID).toBe("msg_3")
    expect(result.rows.map(TimelineRow.key)).toEqual([
      "user-message:msg_1",
      "assistant-part:msg_1:msg_2:text:0",
      "turn-gap:msg_3",
      "user-message:msg_3",
      "assistant-part:msg_3:msg_4:reasoning:0",
    ])
  })

  test("renders a current shell message as a standalone turn", () => {
    const source = [
      {
        id: "msg_shell",
        type: "shell",
        shellID: "shell_1",
        command: "pwd",
        status: "exited",
        exit: 0,
        output: { output: "/repo", cursor: 5, size: 5, truncated: false },
        time: { created: 1, completed: 2 },
      },
    ] satisfies SessionMessageInfo[]
    const normalized = normalizeSessionMessages("ses_1", source)
    const messages = new Map(normalized.messages.map((message) => [message.id, message]))

    const result = Timeline.constructSessionMessageRows(
      source,
      (messageID) => messages.get(messageID),
      (messageID) => normalized.parts.get(messageID) ?? [],
      true,
      "idle",
      true,
      normalized.messages.filter((message) => message.role === "user"),
    )

    expect(result.activeMessageID).toBe("msg_shell")
    expect(result.rows.map(TimelineRow.key)).toEqual([
      "user-message:msg_shell",
      "assistant-part:msg_shell:msg_shell:tool",
    ])
  })

  test("keeps a projected parent missing from the source page before newer turns", () => {
    const source = [
      { id: "msg_user_1", type: "user", text: "first question", time: { created: 1 } },
      {
        id: "msg_assistant_1",
        type: "assistant",
        agent: "build",
        model: { id: "model", providerID: "provider" },
        content: [{ type: "text", text: "first answer" }],
        time: { created: 2, completed: 3 },
      },
      { id: "msg_user_2", type: "user", text: "second question", time: { created: 4 } },
      {
        id: "msg_assistant_2",
        type: "assistant",
        agent: "build",
        model: { id: "model", providerID: "provider" },
        content: [{ type: "text", text: "second answer" }],
        time: { created: 5, completed: 6 },
      },
    ] satisfies SessionMessageInfo[]
    const normalized = normalizeSessionMessages("ses_1", source)
    const messages = new Map(normalized.messages.map((message) => [message.id, message]))

    const result = Timeline.constructSessionMessageRows(
      source.slice(1),
      (messageID) => messages.get(messageID),
      (messageID) => normalized.parts.get(messageID) ?? [],
      true,
      "idle",
      true,
      normalized.messages.filter((message) => message.role === "user"),
    )

    expect(result.rows.map(TimelineRow.key)).toEqual([
      "user-message:msg_user_1",
      "assistant-part:msg_user_1:msg_assistant_1:text:0",
      "turn-gap:msg_user_2",
      "user-message:msg_user_2",
      "assistant-part:msg_user_2:msg_assistant_2:text:0",
    ])
  })

  test("renders an optimistic user turn and thinking before the protocol message arrives", () => {
    const source = [
      { id: "msg_z", type: "user", text: "existing", time: { created: 1 } },
    ] satisfies SessionMessageInfo[]
    const normalized = normalizeSessionMessages("ses_1", source)
    const optimistic = {
      id: "msg_a",
      sessionID: "ses_1",
      role: "user" as const,
      time: { created: 2 },
      agent: "build",
      model: { modelID: "model", providerID: "provider" },
    }
    const result = Timeline.constructSessionMessageRows(
      source,
      (messageID) =>
        messageID === optimistic.id ? optimistic : normalized.messages.find((message) => message.id === messageID),
      () => [],
      true,
      "busy",
      true,
      [...normalized.messages.filter((message) => message.role === "user"), optimistic],
    )

    expect(result.activeMessageID).toBe(optimistic.id)
    expect(result.rows.map(TimelineRow.key)).toEqual([
      "user-message:msg_z",
      "turn-gap:msg_a",
      "user-message:msg_a",
      "thinking:msg_a",
    ])
  })

  test("removes a failed assistant error when the turn continues streaming", () => {
    const source = [
      { id: "msg_user", type: "user", text: "recover", time: { created: 1 } },
      {
        id: "msg_failed",
        type: "assistant",
        agent: "build",
        model: { id: "model", providerID: "provider" },
        content: [],
        error: { type: "ProviderError", message: "temporary failure" },
        time: { created: 2, completed: 3 },
      },
      {
        id: "msg_recovery",
        type: "assistant",
        agent: "build",
        model: { id: "model", providerID: "provider" },
        content: [{ type: "text", text: "streaming again" }],
        time: { created: 4 },
      },
    ] satisfies SessionMessageInfo[]
    const normalized = normalizeSessionMessages("ses_1", source)
    const messages = new Map(normalized.messages.map((message) => [message.id, message]))

    const result = Timeline.constructSessionMessageRows(
      source,
      (messageID) => messages.get(messageID),
      (messageID) => normalized.parts.get(messageID) ?? [],
      true,
      "busy",
      true,
      normalized.messages.filter((message) => message.role === "user"),
    )

    expect(result.rows.map((row) => row._tag)).toEqual(["UserMessage", "AssistantPart"])
  })
})

test("anchors integrated Thinking below the same prompt throughout pending, streaming, and completion", () => {
  const source = [
    { id: "user", type: "user", text: "hi", time: { created: 1 } },
    {
      id: "assistant", type: "assistant", agent: "build", model: { id: "model", providerID: "provider" },
      content: [{ type: "reasoning", text: "generic trace" }, { type: "text", text: "visible reply" }],
      time: { created: 2, completed: 3 },
    },
  ] satisfies SessionMessageInfo[]
  const projected = normalizeSessionMessages("session", source)
  const messages = new Map(projected.messages.map((message) => [message.id, message]))
  const rows = (phase: "pending" | "streaming" | "retry" | "complete") =>
    Timeline.constructSessionMessageRows(
      phase === "pending" || phase === "retry" ? source.slice(0, 1) : source,
      (id) => messages.get(id),
      (id) => projected.parts.get(id) ?? [],
      true,
      phase === "complete" ? "idle" : phase === "retry" ? "retry" : "busy",
      true,
      projected.messages.filter((message) => message.role === "user"),
      true,
    ).rows

  expect(rows("pending").map(TimelineRow.key)).toEqual(["user-message:user", "thinking:user"])
  expect(rows("retry").map(TimelineRow.key)).toEqual(["user-message:user", "thinking:user", "retry:user"])
  const settled = ["user-message:user", "thinking:user", "assistant-part:user:assistant:text:0"]
  expect(rows("streaming").map(TimelineRow.key)).toEqual(settled)
  expect(rows("complete").map(TimelineRow.key)).toEqual(settled)
  const pending = rows("pending")
  const reconciled = reuseTimelineRows(pending, rows("complete"))
  expect(reconciled[1]).toBe(pending[1])
})

test("older integrated Thinking rows only persist for actual visible activity and follow their own prompt", () => {
  const model = { id: "model", providerID: "provider" }
  const source = [
    { id: "quiet", type: "user", text: "first", time: { created: 1 } },
    {
      id: "quiet-answer", type: "assistant", agent: "build", model,
      content: [{ type: "text", text: "first answer" }],
      time: { created: 2, completed: 3 },
    },
    { id: "with-skill", type: "user", text: "second", time: { created: 4 } },
    { id: "skill", type: "skill", skill: "layout", name: "layout", text: "private implementation", time: { created: 5 } },
    {
      id: "skill-answer", type: "assistant", agent: "build", model,
      content: [{ type: "text", text: "second answer" }],
      time: { created: 6, completed: 7 },
    },
    {
      id: "local-shell", type: "shell", shellID: "shell", command: "pwd", status: "exited", exit: 0,
      output: { output: "/repo", cursor: 5, size: 5, truncated: false },
      time: { created: 8, completed: 9 },
    },
  ] satisfies SessionMessageInfo[]
  const projected = normalizeSessionMessages("session", source)
  const messages = new Map(projected.messages.map((message) => [message.id, message]))
  const { rows } = Timeline.constructSessionMessageRows(
    source,
    (id) => messages.get(id),
    (id) => projected.parts.get(id) ?? [],
    true,
    "idle",
    true,
    projected.messages.filter((message) => message.role === "user"),
    true,
  )
  expect(rows.map(TimelineRow.key)).toEqual([
    "user-message:quiet", "assistant-part:quiet:quiet-answer:text:0",
    "turn-gap:with-skill", "user-message:with-skill", "thinking:with-skill", "assistant-part:with-skill:skill-answer:text:0",
    "turn-gap:local-shell", "user-message:local-shell", "assistant-part:local-shell:local-shell:tool",
  ])
})

test("a late assistant for a recovered older parent cannot steal the newest prompt's Thinking row", () => {
  const source = [
    { id: "older", type: "user", text: "older prompt", time: { created: 9 } },
    {
      id: "older-answer", type: "assistant", agent: "build", model: {id: "model", providerID: "provider"},
      content: [{type: "text", text: "earlier reply"}], time: { created: 10, completed: 11 },
    },
    { id: "latest", type: "user", text: "latest prompt", time: { created: 12 } },
  ] satisfies SessionMessageInfo[]
  const projected = normalizeSessionMessages("session", source)
  const messages = new Map(projected.messages.map((message) => [message.id, message]))
  const { activeMessageID, rows } = Timeline.constructSessionMessageRows(
    [source[2], source[1]],
    (id) => messages.get(id),
    (id) => projected.parts.get(id) ?? [],
    true,
    "busy",
    true,
    projected.messages.filter((message) => message.role === "user"),
    true,
  )
  expect(activeMessageID).toBe("latest")
  expect(rows.map(TimelineRow.key)).toEqual([
    "user-message:older", "assistant-part:older:older-answer:text:0",
    "turn-gap:latest", "user-message:latest", "thinking:latest",
  ])
})

test("timestamps keep real completed Thinking activity without exposing generic reasoning text", () => {
  const source = [
    { id: "observed", type: "user", text: "earlier", time: { created: 1 } },
    {
      id: "observed-answer", type: "assistant", agent: "build", model: { id: "model", providerID: "provider" },
      content: [{ type: "reasoning", text: "don't render this" }, { type: "text", text: "earlier answer" }],
      time: { created: 2, completed: 3 },
    },
    { id: "latest", type: "user", text: "latest", time: { created: 4 } },
  ] satisfies SessionMessageInfo[]
  const projected = normalizeSessionMessages("session", source)
  const messages = new Map(projected.messages.map((message) => [message.id, message]))
  const { rows } = Timeline.constructSessionMessageRows(
    source,
    (id) => messages.get(id),
    (id) => projected.parts.get(id) ?? [],
    false,
    "idle",
    true,
    projected.messages.filter((message) => message.role === "user"),
    true,
  )
  expect(rows.map(TimelineRow.key)).toEqual([
    "user-message:observed", "thinking:observed", "assistant-part:observed:observed-answer:text:0",
    "turn-gap:latest", "user-message:latest",
  ])
  expect(rows.find((row) => row._tag === "Thinking")).toEqual(
    new TimelineRow.Thinking({ userMessageID: "observed" }),
  )
})
