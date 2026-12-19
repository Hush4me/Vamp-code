import { createMemo, createSignal, For, Show } from "solid-js"
import { usePrompt } from "@/context/prompt"
import { promptLength } from "@/components/prompt-input/history"
import "./skill-library.css"

type Guide = { name: string; description: string; body: string; group: string }
const chunks = import.meta.glob<Guide[]>([
  "../../../../../vampcode/safe-skills/guides.json",
  "../../../../../vampcode/catalog/*.json",
  "../../../../../vampcode/clippy.json",
], { import: "default" })
let loaded: Guide[] | undefined

export function SkillLibrary(props: { focus: () => void }) {
  const prompt = usePrompt()
  let modal!: HTMLDialogElement
  let search!: HTMLInputElement
  const [items, setItems] = createSignal<Guide[]>([])
  const [query, setQuery] = createSignal("")
  const [group, setGroup] = createSignal("")
  const [choice, select] = createSignal<Guide>()
  const [error, setError] = createSignal(false)
  const groups = createMemo(() => [...new Set(items().map(item => item.group))].sort())
  const results = createMemo(() => {
    const terms = query().toLowerCase().replaceAll("_","-").trim().split(/\s+/)
    return items().filter(item => {
      if (group() && group() !== item.group) return false
      const text = [item.name, item.description, item.group].join(" ").toLowerCase()
      return terms.every(term => text.includes(term))
    })
  })
  const selected = createMemo(() => results().find(item => item === choice()) ?? results()[0])
  async function open() {
    modal.showModal()
    search.focus()
    setError(false)
    try {
      const ordered = Object.keys(chunks).sort((a,b) => Number(b.includes("safe-skills")) - Number(a.includes("safe-skills")))
      loaded ??= (await Promise.all(ordered.map(key => chunks[key]!()))).flat()
      if (!loaded.length) throw Error("Missing library")
      setItems(loaded)
    } catch {
      setError(true)
    }
  }
  function insert(item: Guide) {
    const draft = prompt.current()
    const start = promptLength(draft)
    const content = (start ? "\n\n" : "") + "Use this guide (" + item.name + "):\n" + item.body + "\n\n"
    const end = start + content.length
    prompt.set([...draft, { type: "text", start, end, content }], end)
    modal.close()
    props.focus()
  }
  return <>
    <button class="vc-skills" type="button" onClick={open} aria-haspopup="dialog">
      <svg aria-hidden="true" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
        <path d="M2 2v12M5 2v12M8 2v12M11 3l3 11"/>
      </svg>
      Skills
    </button>
    <dialog ref={modal} class="vc-library" aria-label="Skill library">
      <header>
        <h2>Skills</h2>
        <span aria-live="polite">{results().length} of {items().length}</span>
        <button type="button" onClick={() => modal.close()}>Close</button>
      </header>
      <div class="vc-filter">
        <input ref={search} type="search" aria-label="Search skills" placeholder="Search by task, API or language"
          value={query()} onInput={e => setQuery(e.currentTarget.value)} />
        <select aria-label="Category" value={group()} onChange={e => setGroup(e.currentTarget.value)}>
          <option value="">All categories</option>
          <For each={groups()}>{category => <option value={category}>{category}</option>}</For>
        </select>
      </div>
      <Show when={selected()} fallback={<p class="vc-status">{error() ? "Could not load the bundled skills. Close and reopen to retry." : items().length ? "No matches. Try a shorter search or another category." : "Loading skills…"}</p>}>
        <div class="vc-browser">
          <nav aria-label="Matching skills">
            <For each={results()}>{item =>
              <button type="button" aria-pressed={item === selected()} onClick={() => select(item)}>{item.name}</button>
            }</For>
          </nav>
          <Show when={selected()} keyed>{item =>
            <article>
              <div tabindex="0">
                <strong>{item.description}</strong>
                <pre>{item.body}</pre>
              </div>
              <footer><button type="button" onClick={() => insert(item)}>Add to prompt</button></footer>
            </article>
          }</Show>
        </div>
      </Show>
    </dialog>
  </>
}
