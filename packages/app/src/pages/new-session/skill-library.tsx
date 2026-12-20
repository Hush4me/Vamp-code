import { createMemo, createSignal, For, Show } from "solid-js"
import { usePrompt } from "@/context/prompt"
import { promptLength } from "@/components/prompt-input/history"
import { requestSkill } from "@/components/prompt-input/workflow-shortcuts"
import "./skill-library.css"

type Guide = { name: string; description: string; body: string; group: string }
const chunks = import.meta.glob<Guide[]>([
  "../../../../../vampcode/safe-skills/guides.json",
  "../../../../../vampcode/catalog/*.json",
  "../../../../../vampcode/clippy.json",
], { import: "default" })
let loaded: Guide[] | undefined
const favoriteKey = "vampcode.skills.favorites"
function readFavorites(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(favoriteKey) ?? "[]")
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []
  } catch {
    return []
  }
}
const [favorites, setFavorites] = createSignal(readFavorites())

export function SkillLibrary(props: { focus: () => void }) {
  const prompt = usePrompt()
  let modal!: HTMLDialogElement
  let search!: HTMLInputElement
  const [items, setItems] = createSignal<Guide[]>([])
  const [query, setQuery] = createSignal("")
  const [group, setGroup] = createSignal("")
  const [choice, select] = createSignal<Guide>()
  const [error, setError] = createSignal(false)
  const [onlyFavorites, setOnlyFavorites] = createSignal(false)
  const favorite = (name: string) => favorites().includes(name)
  function toggleFavorite(name: string) {
    const names = favorite(name) ? favorites().filter((entry) => entry !== name) : [...favorites(), name]
    setFavorites(names)
    try { localStorage.setItem(favoriteKey, JSON.stringify(names)) } catch {}
  }
  const groups = createMemo(() => [...new Set(items().map(item => item.group))].sort())
  const results = createMemo(() => {
    const terms = query().toLowerCase().replaceAll("_","-").trim().split(/\s+/)
    return items().filter(item => {
      if ((group() && group() !== item.group) || (onlyFavorites() && !favorite(item.name))) return false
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
    const content = (start ? "\n\n" : "") + requestSkill(item.name) + "\n\n"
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
        <label class="vc-skill-favorites"><input type="checkbox" checked={onlyFavorites()}
          onChange={(event) => setOnlyFavorites(event.currentTarget.checked)} /> Favorites only</label>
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
              <footer>
                <button type="button" aria-pressed={favorite(item.name)} onClick={() => toggleFavorite(item.name)}>
                  {favorite(item.name) ? "Remove favorite" : "Save favorite"}
                </button>
                <button type="button" onClick={() => insert(item)}>Use skill in chat</button>
              </footer>
            </article>
          }</Show>
        </div>
      </Show>
    </dialog>
  </>
}
