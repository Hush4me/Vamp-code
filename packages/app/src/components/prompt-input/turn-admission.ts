/**
 * Serialize admission per chat. An admitted send consumes the first turn even
 * if its provider later fails; a rejected submission leaves first-turn eligibility intact.
 */
export function createTurnAdmission() {
  const lanes = new WeakMap<object, Map<string, Promise<void>>>()
  const admitted = new WeakMap<object, Set<string>>()
  return async <T>(
    owner: object,
    sessionID: string,
    checkHistory: (() => Promise<boolean>) | undefined,
    send: (first: boolean) => Promise<T>,
  ): Promise<T> => {
    let bySession = lanes.get(owner)
    if (!bySession) lanes.set(owner, (bySession = new Map()))
    let seen = admitted.get(owner)
    if (!seen) admitted.set(owner, (seen = new Set()))
    const previous = bySession.get(sessionID)
    let release!: () => void
    const tail = new Promise<void>((resolve) => (release = resolve))
    bySession.set(sessionID, tail)
    try {
      await previous
      let first = false
      if (checkHistory && !seen.has(sessionID)) {
        // If saved history cannot be verified, do not append duplicate instructions.
        first = !(await checkHistory().catch(() => true))
      }
      const output = await send(first)
      // Authoritative history covers evicted entries after a long app session.
      if (seen.size >= 2048) {
        const oldest = seen.values().next().value
        if (oldest !== undefined) seen.delete(oldest)
      }
      seen.add(sessionID)
      return output
    } finally {
      release()
      if (bySession.get(sessionID) === tail) bySession.delete(sessionID)
    }
  }
}
