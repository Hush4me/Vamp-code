export const workflowShortcuts = [
  { trigger: "plan", skill: "engineering-implementation-plan", title: "Implementation plan" },
  { trigger: "debug", skill: "engineering-systematic-debugging", title: "Systematic debugging" },
  { trigger: "review", skill: "engineering-code-review", title: "Code review" },
  { trigger: "test", skill: "engineering-vertical-tdd", title: "Test-driven development" },
  { trigger: "handoff", skill: "engineering-context-handoff", title: "Session handoff" },
  { trigger: "verify", skill: "engineering-verification-evidence", title: "Verification before delivery" },
]

export function findWorkflow(text: string) {
  const match = /^\/([a-z]+)(?:\s+([\s\S]*))?$/i.exec(text.trim())
  if (!match) return
  const shortcut = workflowShortcuts.find((item) => item.trigger === match[1]?.toLowerCase())
  if (shortcut) return { ...shortcut, task: match[2]?.trim() }
}

export function requestSkill(name: string) {
  return 'Load the native skill "' + name + '" using the skill tool and apply it to this task.'
}
