import { describe, expect, test } from "bun:test"
import { createTurnAdmission } from "./turn-admission"

describe("Auto guide admission", () => {
  test("only the first of concurrently admitted prompts gets the guide", async () => {
    const admit = createTurnAdmission()
    const owner = {}
    const release = Promise.withResolvers<void>()
    const decisions: boolean[] = []
    const first = admit(owner, "a", async () => false, async (include) => {
      decisions.push(include)
      await release.promise
    })
    const second = admit(owner, "a", async () => false, async (include) => { decisions.push(include) })
    await Bun.sleep(1)
    expect(decisions).toEqual([true])
    release.resolve()
    await Promise.all([first, second])
    expect(decisions).toEqual([true, false])
  })

  test("a rejected request keeps first-turn eligibility for the retry", async () => {
    const admit = createTurnAdmission()
    const owner = {}
    await expect(admit(owner, "a", async () => false, async (include) => {
      expect(include).toBe(true)
      throw new Error("not admitted")
    })).rejects.toThrow("not admitted")
    await expect(admit(owner, "a", async () => false, async (include) => include)).resolves.toBe(true)
  })

  test("saved chat history, unavailable history, and prior Auto-off admission prevent re-injection", async () => {
    const admit = createTurnAdmission()
    const owner = {}
    const decide = async (include: boolean) => include
    expect(await admit(owner, "reopened", async () => true, decide)).toBe(false)
    expect(await admit(owner, "offline", async () => { throw new Error("no history") }, decide)).toBe(false)
    expect(await admit(owner, "was-off", undefined, decide)).toBe(false)
    expect(await admit(owner, "was-off", async () => false, decide)).toBe(false)
    expect(await admit(owner, "new-chat", async () => false, decide)).toBe(true)
  })
})
