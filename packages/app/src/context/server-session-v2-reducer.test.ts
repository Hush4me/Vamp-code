import { describe, expect, test } from "bun:test"
import type { OpenCodeEvent, SessionMessageInfo } from "@opencode-ai/client/promise"
import { createV2SessionReducer } from "./server-session-v2-reducer"
import { normalizeSessionMessages } from "@/utils/session-message"
import { collectThinkingTrace } from "@/pages/session/timeline/timeline-activity-data"

const event = (input: object) => input as OpenCodeEvent
const base = { created: 1, location: { directory: "/repo" }, durable: { aggregateID: "ses_1", seq: 1, version: 1 } }

describe("v2 session reducer", () => {
  test("projects real v2.6.4 inbox, reasoning and distinct tool branches before a final reply", () => {
    const reducer = createV2SessionReducer()
    let messages: SessionMessageInfo[] = []
    const checked = (type: string, data: Record<string, unknown>) => {
      const result = reducer.reduce(messages, event({
        ...base,
        id: "evt_fixture",
        type,
        data: { sessionID: "ses_1", ...data },
      }))
      if (result) messages = result.messages
      return result
    }

    checked("session.inbox.enqueued", {
      inboxID: "msg_user",
      item: { type: "user", delivery: "steer", payload: { text: "Review a file" } },
    })
    expect(messages).toEqual([])
    checked("session.inbox.delivered", { inboxID: "msg_user" })

    const step = { assistantMessageID: "msg_assistant" }
    checked("session.step.started", { ...step, agent: "build", model: { id: "model", providerID: "provider" } })
    checked("session.reasoning.started", { ...step, ordinal: 0, native: {} })
    checked("session.reasoning.ended", { ...step, ordinal: 0, text: "PRIVATE_REASONING_SENTINEL", native: {} })
    checked("session.tool.input.started", { ...step, id: "call_read", name: "read" })
    checked("session.tool.input.started", { ...step, id: "call_search", name: "grep" })
    checked("session.tool.input.delta", { ...step, id: "call_read", delta: '{"filePath":"fixture"}' })
    checked("session.tool.input.ended", { ...step, id: "call_read", text: '{"filePath":"fixture"}' })
    checked("session.tool.called", { ...step, id: "call_read", input: { filePath: "fixture" }, executed: true })
    checked("session.tool.success", {
      ...step, id: "call_read", executed: true, content: [{ type: "text", text: "PRIVATE_RESULT_SENTINEL" }],
    })

    const normalized = normalizeSessionMessages("ses_1", messages)
    expect(normalized.messages).toMatchObject([
      { id: "msg_user", role: "user" },
      { id: "msg_assistant", role: "assistant", parentID: "msg_user" },
    ])
    const trace = collectThinkingTrace(normalized.parts.get("msg_assistant") ?? [], true)
    expect(trace).toMatchObject([
      { label: "Thought", state: "completed" },
      { id: "tool:call_read", label: "Read file", state: "completed" },
      { id: "tool:call_search", label: "Search files", state: "pending" },
    ])
    expect(JSON.stringify(trace)).not.toContain("SENTINEL")
  })


  test("projects promoted input and streaming assistant content", () => {
    const reducer = createV2SessionReducer()
    let messages: SessionMessageInfo[] = []
    const apply = (input: object) => {
      const result = reducer.reduce(messages, event(input))
      if (result) messages = result.messages
      return result
    }

    apply({
      ...base,
      id: "evt_admitted",
      type: "session.input.admitted",
      data: {
        sessionID: "ses_1",
        inputID: "msg_user",
        input: { type: "user", delivery: "steer", data: { text: "hello" } },
      },
    })
    apply({
      ...base,
      id: "evt_promoted",
      type: "session.input.promoted",
      data: { sessionID: "ses_1", inputID: "msg_user" },
    })
    apply({
      ...base,
      id: "evt_step",
      type: "session.step.started",
      data: {
        sessionID: "ses_1",
        assistantMessageID: "msg_assistant",
        agent: "build",
        model: { id: "model", providerID: "provider" },
      },
    })
    apply({
      ...base,
      id: "evt_text_start",
      type: "session.text.started",
      data: { sessionID: "ses_1", assistantMessageID: "msg_assistant", ordinal: 0 },
    })
    apply({
      ...base,
      id: "evt_text_delta",
      type: "session.text.delta",
      data: { sessionID: "ses_1", assistantMessageID: "msg_assistant", ordinal: 0, delta: "hel" },
    })
    apply({
      ...base,
      id: "evt_text_end",
      type: "session.text.ended",
      data: { sessionID: "ses_1", assistantMessageID: "msg_assistant", ordinal: 0, text: "hello" },
    })

    expect(messages[0]).toMatchObject({ id: "msg_user", type: "user", text: "hello" })
    expect(messages[1]).toMatchObject({
      id: "msg_assistant",
      type: "assistant",
      content: [{ type: "text", text: "hello" }],
    })
  })

  test("folds tool, retry, and completion events", () => {
    const reducer = createV2SessionReducer()
    let messages: SessionMessageInfo[] = []
    const apply = (input: object) => {
      const result = reducer.reduce(messages, event(input))
      if (result) messages = result.messages
    }

    apply({
      ...base,
      id: "evt_step",
      type: "session.step.started",
      data: {
        sessionID: "ses_1",
        assistantMessageID: "msg_assistant",
        agent: "build",
        model: { id: "model", providerID: "provider" },
      },
    })
    apply({
      ...base,
      id: "evt_tool_start",
      type: "session.tool.input.started",
      data: { sessionID: "ses_1", assistantMessageID: "msg_assistant", callID: "call_1", name: "bash" },
    })
    apply({
      ...base,
      id: "evt_tool_delta",
      type: "session.tool.input.delta",
      data: { sessionID: "ses_1", assistantMessageID: "msg_assistant", callID: "call_1", delta: "{}" },
    })
    apply({
      ...base,
      id: "evt_tool_called",
      type: "session.tool.called",
      data: { sessionID: "ses_1", assistantMessageID: "msg_assistant", callID: "call_1", input: {}, executed: true },
    })
    apply({
      ...base,
      id: "evt_tool_success",
      type: "session.tool.success",
      data: {
        sessionID: "ses_1",
        assistantMessageID: "msg_assistant",
        callID: "call_1",
        metadata: {},
        content: [{ type: "text", text: "done" }],
        executed: true,
      },
    })
    apply({
      ...base,
      id: "evt_retry",
      type: "session.retry.scheduled",
      data: {
        sessionID: "ses_1",
        assistantMessageID: "msg_assistant",
        attempt: 2,
        at: 10,
        error: { type: "ProviderError", message: "retry" },
      },
    })
    apply({ ...base, id: "evt_done", type: "session.execution.succeeded", data: { sessionID: "ses_1" } })

    expect(messages[0]).toMatchObject({
      type: "assistant",
      retry: undefined,
      content: [{ type: "tool", id: "call_1", state: { status: "completed", content: [{ text: "done" }] } }],
    })
  })

  test("requests hydration when promotion admission was missed", () => {
    const result = createV2SessionReducer().reduce(
      [],
      event({
        ...base,
        id: "evt_promoted",
        type: "session.input.promoted",
        data: { sessionID: "ses_1", inputID: "msg_user" },
      }),
    )

    expect(result).toMatchObject({ sessionID: "ses_1", missing: "msg_user", touched: [] })
  })
})
