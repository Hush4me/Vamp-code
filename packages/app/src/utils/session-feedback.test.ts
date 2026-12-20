import { test, expect } from "bun:test"
import { providerFailure } from "./session-feedback"

test("distinguishes a V2 free allowance from temporary throttling without echoing provider content", () => {
  const error = {type:"provider.free-limit", status:429, message:"private", response:{body:"secret"}}
  expect(providerFailure(error)).toContain("free usage limit")
  expect(providerFailure(error)).not.toMatch(/private|secret/)
  expect(providerFailure({status:429})).toContain("rate-limiting")
  expect(providerFailure({cause:{body:error}})).toContain("free usage limit")
})
