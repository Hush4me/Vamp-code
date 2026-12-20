export type SessionFeedback = {
  kind: "error" | "empty" | "waiting"
  message: string
  messageID?: string
}

function object(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" ? value as Record<string, unknown> : undefined
}

// Never echo raw provider bodies, authorization headers, or configuration values.
export function providerFailure(error: unknown) {
  const root = object(error)
  const cause = object(root?.cause)
  const body = object(cause?.body) ?? root
  const data = object(body?.data)
  const status = [data?.statusCode, body?.status, body?.statusCode, cause?.status, root?.statusCode]
    .find((value): value is number => typeof value === "number" && Number.isInteger(value) && value >= 400 && value <= 599)
  const hints = [typeof error === "string" ? error : undefined, body?.name, body?.type, body?.message, data?.message]
    .filter((value): value is string => typeof value === "string")
    .join(" ")
    .toLowerCase()
  if (status === 401 || status === 403 || /unauthorized|forbidden|providerautherror|invalid api key|authentication/.test(hints))
    return "The provider denied access. Check the connection in Providers or choose another model."
  if (/provider\.free-limit|freeusagelimiterror|free usage (limit reached|exceeded)/.test(hints))
    return "You reached the free usage limit for this provider. Switch to a model with available usage or connect another provider, then resend your message."
  if (status === 402 || /insufficient.quota|payment required|billing/.test(hints))
    return "The provider rejected the request because of its quota or billing settings. Check your provider account or choose another model."
  if (status === 429 || /rate.limit|too many requests/.test(hints))
    return "The provider is rate-limiting requests. Wait and try again, or choose another model."
  if (status === 404 || /model.?not.?found|model is not available/.test(hints))
    return "This model or endpoint is unavailable. Check the model in Providers or choose another model."
  if (status === 408 || status === 504 || /timed? ?out|deadline/.test(hints))
    return "The request timed out before the model replied. Try again or choose another model."
  if (status && status >= 500)
    return "The provider returned a server error (" + status + "). Try again in a moment or choose another model."
  if (status)
    return "The provider rejected the request (" + status + "). Check the provider and model settings, then try again."
  return "The model request failed. Check the provider connection and model settings, or choose another model."
}

