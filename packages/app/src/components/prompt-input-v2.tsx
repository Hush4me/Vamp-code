import { ImagePreview } from "@opencode-ai/ui/image-preview"
import { useDialog } from "@opencode-ai/ui/context/dialog"
import { For, createSignal, onCleanup } from "solid-js"
import "./vamp-picker.css"
import { effortDialogLimits, effortDialogPlacement } from "./prompt-input/effort-dialog-layout"
import { active, toggle, workflow, readGuide, saveGuide } from "./prompt-input/vampcode-modes"
import type { ReferenceInfo } from "@opencode-ai/sdk/v2/client"
import { createEffect, createMemo, on, Show } from "solid-js"
import { DialogConnectProvider } from "@/components/dialog-connect-provider"
import type { PromptInputProps } from "@/components/prompt-input/contracts"
import { normalizePromptHistoryEntry, promptLength, type PromptHistoryComment } from "@/components/prompt-input/history"
import { createPersistedPromptInputHistory } from "@/components/prompt-input/history-store"
import { promptDesignPlaceholder, promptPlaceholder } from "@/components/prompt-input/placeholder"
import { createPromptSubmit } from "@/components/prompt-input/submit"
import { BtwDialog } from "@/components/prompt-input/btw-dialog"
import { workflowShortcuts } from "@/components/prompt-input/workflow-shortcuts"
import { selectionFromLines, type SelectedLineRange, useFile } from "@/context/file"
import { useComments } from "@/context/comments"
import { useCommand } from "@/context/command"
import { useLanguage } from "@/context/language"
import { useLayout } from "@/context/layout"
import { usePermission } from "@/context/permission"
import { type ImageAttachmentPart, usePrompt } from "@/context/prompt"
import { usePlatform } from "@/context/platform"
import { useSDK } from "@/context/sdk"
import { useSync } from "@/context/sync"
import { createSessionTabs } from "@/pages/session/helpers"
import { showToast } from "@/utils/toast"
import { PromptInputV2, type PromptInputV2Suggestion } from "@opencode-ai/session-ui/v2/prompt-input"
import {
  createPromptInputV2Controller,
  createPromptInputV2State,
  type PromptInputV2Interaction,
} from "@opencode-ai/session-ui/v2/prompt-input/interaction"

export type PromptInputV2ComposerProps = {
  class?: string
  controller: PromptInputV2ComposerController
  borderUnderlay?: boolean
}

export type PromptInputV2ControllerProps = Omit<PromptInputProps, "class" | "submission">
export type PromptInputV2ComposerController = PromptInputV2Interaction & {
  readonly model: PromptInputProps["controls"]["model"]
}

export function PromptInputV2Composer(props: PromptInputV2ComposerProps) {
  const dialog = useDialog()
  const command = useCommand()
  const language = useLanguage()

  return (
    <div class="flex flex-col gap-3">
      <PromptInputV2
        controller={props.controller}
        borderUnderlay={props.borderUnderlay}
        class={props.class}
        variantControlVisible={false}
        attachKeybind={command.keybindParts("file.attach")}
        attachShortcut={command.keybind("file.attach")}
        modelControl={
          <PromptInputV2ModelControl
            loading={props.controller.model.loading}
            paid={props.controller.model.paid}
            title={language.t("command.model.choose")}
            keybind={command.keybindParts("model.choose")}
            model={props.controller.model.selection}
            providerID={props.controller.model.selection.current()?.provider?.id}
            modelName={props.controller.model.selection.current()?.name ?? language.t("dialog.model.select.title")}
            onClose={props.controller.restoreFocus}
            onUnpaidClick={() =>
              dialog.show(() => <DialogConnectProvider />)
            }
          />
        }
      />
    </div>
  )
}

export function usePromptInputV2Controller(props: PromptInputV2ControllerProps): PromptInputV2ComposerController {
  const sdk = useSDK()
  const sync = useSync()
  const files = useFile()
  const layout = useLayout()
  const comments = useComments()
  const dialog = useDialog()
  const command = useCommand()
  const permission = usePermission()
  const language = useLanguage()
  const platform = usePlatform()
  const prompt = props.state ?? usePrompt()
  let editor: HTMLDivElement | undefined

  const interaction = createPromptInputV2State()
  const mode = () => interaction[0].mode
  const history = props.history ?? createPersistedPromptInputHistory()
  const tabs = () => props.controls.session.tabs
  const activeFileTab = createSessionTabs({
    tabs,
    pathFromTab: files.pathFromTab,
    normalizeTab: (tab) => (tab.startsWith("file://") ? files.tab(tab) : tab),
  }).activeFileTab
  const recent = createMemo(() => {
    const all = tabs().all()
    const active = activeFileTab()
    const order = active ? [active, ...all.filter((tab) => tab !== active)] : all
    return order.reduce<string[]>((result, tab) => {
      const path = files.pathFromTab(tab)
      if (!path || result.includes(path)) return result
      return [...result, path]
    }, [])
  })
  const info = createMemo(() => (props.controls.session.id ? sync().session.get(props.controls.session.id) : undefined))
  const working = createMemo(() => sync().data.session_working(props.controls.session.id ?? ""))
  const attachments = createMemo(() =>
    prompt.current().filter((part): part is ImageAttachmentPart => part.type === "image"),
  )
  const commentCount = createMemo(() => {
    if (mode() === "shell") return 0
    return prompt.context.items().filter((item) => !!item.comment?.trim()).length
  })
  const blank = createMemo(() => {
    const text = prompt
      .current()
      .map((part) => ("content" in part ? part.content : ""))
      .join("")
    return text.trim().length === 0 && attachments().length === 0 && commentCount() === 0
  })
  const stopping = createMemo(() => working() && blank())
  const placeholder = createMemo(() =>
    promptPlaceholder({
      mode: mode(),
      commentCount: commentCount(),
      example: mode() === "shell" ? "git status" : "",
      suggest: false,
      t: (key, params) => language.t(key as Parameters<typeof language.t>[0], params as never),
    }),
  )
  const designPlaceholder = () =>
    promptDesignPlaceholder(mode(), placeholder(), (key, params) =>
      language.t(key as Parameters<typeof language.t>[0], params as never),
    )

  const historyComments = () => {
    const byID = new Map(comments.all().map((item) => [`${item.file}\n${item.id}`, item] as const))
    return prompt.context.items().flatMap((item) => {
      const comment = item.comment?.trim()
      if (!comment) return []
      const selection = item.commentID ? byID.get(`${item.path}\n${item.commentID}`)?.selection : undefined
      const nextSelection =
        selection ??
        (item.selection
          ? ({ start: item.selection.startLine, end: item.selection.endLine } satisfies SelectedLineRange)
          : undefined)
      if (!nextSelection) return []
      return [
        {
          id: item.commentID ?? item.key,
          path: item.path,
          selection: { ...nextSelection },
          comment,
          time: item.commentID ? (byID.get(`${item.path}\n${item.commentID}`)?.time ?? Date.now()) : Date.now(),
          origin: item.commentOrigin,
          preview: item.preview,
        } satisfies PromptHistoryComment,
      ]
    })
  }
  const restoreHistoryComments = (items: PromptHistoryComment[]) => {
    comments.replace(
      items.map((item) => ({
        id: item.id,
        file: item.path,
        selection: { ...item.selection },
        comment: item.comment,
        time: item.time,
      })),
    )
    prompt.context.replaceComments(
      items.map((item) => ({
        type: "file",
        path: item.path,
        selection: selectionFromLines(item.selection),
        comment: item.comment,
        commentID: item.id,
        commentOrigin: item.origin,
        preview: item.preview,
      })),
    )
  }

  const accepting = createMemo(() => {
    const id = props.controls.session.id
    if (!id) return permission.isAutoAcceptingDirectory(sdk().directory)
    return permission.isAutoAccepting(id, sdk().directory)
  })
  const submission = createPromptSubmit({
    prompt,
    info,
    imageAttachments: attachments,
    commentCount,
    autoAccept: accepting,
    mode,
    working,
    editor: () => editor,
    queueScroll: () => requestAnimationFrame(() => editor?.scrollIntoView({ block: "nearest" })),
    promptLength,
    addToHistory: (value, mode) => controller.addHistory(value, mode),
    resetHistoryNavigation: () => controller.resetHistory(),
    setMode: (next) => controller.dispatch({ type: next === "shell" ? "mode.shell" : "mode.normal" }),
    setPopover: (popover) => {
      if (!popover) controller.dispatch({ type: "popover.close" })
    },
    newSessionWorktree: () => props.newSessionWorktree,
    onNewSessionWorktreeReset: props.onNewSessionWorktreeReset,
    shouldQueue: props.shouldQueue,
    onQueue: props.onQueue,
    onAbort: props.onAbort,
    onSubmit: props.onSubmit,
    model: props.controls.model.selection,
    openSideQuestion: (state) => dialog.show(() => <BtwDialog {...state} />),
  })

  const referenceDescription = (reference: ReferenceInfo) =>
    reference.source.type === "git" ? reference.source.repository : reference.source.path
  const references = createMemo(() =>
    sync()
      .data.reference.filter((reference) => !reference.hidden)
      .map((reference) => ({
        id: `reference:${reference.name}`,
        kind: "reference" as const,
        label: `@${reference.name}`,
        path: reference.path,
        description: reference.description ?? referenceDescription(reference),
        mention: {
          type: "file" as const,
          path: reference.path,
          content: `@${reference.name}`,
          start: 0,
          end: 0,
          mime: "application/x-directory",
          filename: reference.name,
        },
      })),
  )
  const resources = createMemo(() =>
    Object.values(sync().data.mcp_resource).map((resource) => ({
      id: `resource:${resource.server}:${resource.uri}`,
      kind: "resource" as const,
      label: `@${resource.name}`,
      path: resource.uri,
      description: resource.description,
      mention: {
        type: "file" as const,
        path: resource.uri,
        content: `@${resource.name}`,
        start: 0,
        end: 0,
        mime: resource.mimeType ?? "text/plain",
        filename: resource.name,
        url: resource.uri,
        source: {
          type: "resource" as const,
          text: { value: `@${resource.name}`, start: 0, end: resource.name.length + 1 },
          clientName: resource.server,
          uri: resource.uri,
        },
      },
      resource,
    })),
  )
  const context = createMemo<PromptInputV2Suggestion[]>(() => [
    ...references(),
    ...props.controls.agents.available
      .filter((agent) => !agent.hidden && agent.mode !== "primary")
      .map((agent) => ({
        id: `agent:${agent.name}`,
        kind: "agent" as const,
        label: `@${agent.name}`,
        mention: { type: "agent" as const, name: agent.name, content: `@${agent.name}`, start: 0, end: 0 },
      })),
    ...resources(),
    ...recent().map((path) => ({
      id: `file:${path}`,
      kind: "file" as const,
      label: path,
      path,
      recent: true,
      mention: { type: "file" as const, path, content: `@${path}`, start: 0, end: 0 },
    })),
  ])
  const slashCommands = createMemo(() => [
    { id: "builtin.btw", trigger: "btw", title: "Side question", description: "Ask without adding a turn to this conversation", type: "custom" as const },
    ...workflowShortcuts.filter((shortcut) => !sync().data.command.some((item) => item.name === shortcut.trigger))
      .map((shortcut) => ({ ...shortcut, id: "workflow." + shortcut.trigger, description: "Load a native Vampcode skill", type: "custom" as const })),
    ...sync().data.command.filter((item) => item.name.toLowerCase() !== "btw").map((item) => ({
      id: `custom.${item.name}`,
      trigger: item.name,
      title: item.name,
      description: item.description,
      type: "custom" as const,
    })),
    ...command.options
      .filter((item) => !item.disabled && !item.id.startsWith("suggested.") && item.slash)
      .map((item) => ({
        id: item.id,
        trigger: item.slash!,
        title: item.title,
        description: item.description,
        type: "builtin" as const,
      })),
  ])
  const commands = createMemo<PromptInputV2Suggestion[]>(() =>
    slashCommands().map((item) => ({
      id: item.id,
      kind: "command",
      label: `/${item.trigger}`,
      trigger: item.trigger,
      title: item.title,
      description: item.description,
      keybind: command.keybindParts(item.id),
    })),
  )
  const variants = createMemo(() => ["default", ...props.controls.model.selection.variant.list()])
  const controller = createPromptInputV2Controller({
    store: () => prompt.capture().store,
    state: interaction,
    identity: () => prompt.capture(),
    history: {
      entries: (mode) =>
        history.entries(mode).map((value) => {
          const entry = normalizePromptHistoryEntry(value)
          return { prompt: entry.prompt, metadata: entry.comments }
        }),
      add: (value, mode) => history.add(value, mode, mode === "shell" ? [] : historyComments()),
      capture: historyComments,
      restore: (metadata) => restoreHistoryComments(metadata as PromptHistoryComment[]),
    },
    commands,
    context,
    searchContextFiles: async (query) =>
      (await files.searchFilesAndDirectories(query)).map((path) => ({
        id: `file:${path}`,
        kind: "file",
        label: path,
        path,
        mention: { type: "file", path, content: `@${path}`, start: 0, end: 0 },
      })),
    onContextRemove(item) {
      if (item?.commentID) comments.remove(item.path, item.commentID)
    },
    openAttachment: (attachment) =>
      dialog.show(() => <ImagePreview src={attachment.blob.url} alt={attachment.filename} />),
    openContext(key) {
      const item = controller.contextItem(key)
      if (item) openComment(item, props, sync, layout, files, comments)
    },
    onEditor(element) {
      editor = element as HTMLDivElement
      props.ref?.(editor)
    },
    onSuggestionSelect(item) {
      if (item.kind !== "command") return
      const selected = slashCommands().find((entry) => entry.id === item.id)
      if (!selected || selected.type === "custom") return
      return () => command.trigger(selected.id, "slash")
    },
    attachments: {
      picker: platform.openAttachmentPickerDialog,
      directory: () => sdk().directory,
      isDialogActive: () => !!dialog.active,
      warn: () =>
        showToast({
          title: language.t("prompt.toast.pasteUnsupported.title"),
          description: language.t("prompt.toast.pasteUnsupported.description"),
        }),
      duplicate: () => showToast({ title: language.t("prompt.toast.attachmentDuplicate.title") }),
      onError: (error) =>
        showToast({
          variant: "error",
          title: language.t("common.requestFailed"),
          description: error instanceof Error ? error.message : String(error),
        }),
      readClipboardImage: platform.readClipboardImage,
      getPathForFile: platform.getPathForFile,
      store: platform.draftStore?.putBlob,
    },
    view: {
      placeholder: designPlaceholder,
      get agent() {
        return props.controls.agents.visible && props.controls.agents.options.length > 0
          ? {
              options: () => props.controls.agents.options.map((name) => ({ id: name, label: name })),
              current: () => props.controls.agents.current,
              onSelect: (value: string) => props.controls.agents.select(value),
              keybind: () => command.keybindParts("agent.cycle"),
            }
          : undefined
      },
      variant: {
        options: () => variants().map((value) => ({ id: value, label: value })),
        current: () => props.controls.model.selection.variant.current() ?? "default",
        onSelect: (value) => props.controls.model.selection.variant.set(value === "default" ? undefined : value),
        keybind: () => command.keybindParts("model.variant.cycle"),
      },
      submit: {
        stopping,
        working,
        onSubmit: () => void submission.handleSubmit(new Event("submit")),
        onStop: () => void submission.abort(),
      },
    },
  })
  Object.defineProperty(controller, "model", { get: () => props.controls.model })

  command.register("prompt-input", () => [
    {
      id: "file.attach",
      title: language.t("prompt.action.attachFile"),
      category: language.t("command.category.file"),
      keybind: "mod+u",
      disabled: controller.state.mode !== "normal",
      onSelect: () => controller.attach(),
    },
    {
      id: "prompt.mode.shell",
      title: language.t("command.prompt.mode.shell"),
      category: language.t("command.category.session"),
      keybind: "mod+shift+x",
      disabled: controller.state.mode === "shell",
      onSelect: () => controller.dispatch({ type: "mode.shell" }),
    },
    {
      id: "prompt.mode.normal",
      title: language.t("command.prompt.mode.normal"),
      category: language.t("command.category.session"),
      keybind: "mod+shift+e",
      disabled: controller.state.mode === "normal",
      onSelect: () => controller.dispatch({ type: "mode.normal" }),
    },
  ])

  createEffect(
    on(
      () => props.edit?.id,
      (id) => {
        const edit = props.edit
        if (!id || !edit) return
        prompt.context.items().forEach((item) => prompt.context.remove(item.key))
        edit.context.forEach((item) =>
          prompt.context.add({
            type: item.type,
            path: item.path,
            selection: item.selection,
            comment: item.comment,
            commentID: item.commentID,
            commentOrigin: item.commentOrigin,
            preview: item.preview,
          }),
        )
        controller.dispatch({ type: "mode.normal" })
        controller.resetHistory()
        prompt.set(edit.prompt, promptLength(edit.prompt))
        controller.restoreFocus()
        props.onEditLoaded?.()
      },
      { defer: true },
    ),
  )

  return controller as PromptInputV2ComposerController
}

function PromptInputV2ModelControl(props: {
  loading: boolean
  paid: boolean
  title: string
  keybind: string[]
  model: PromptInputV2ComposerController["model"]["selection"]
  providerID?: string
  modelName: string
  onClose: () => void
  onUnpaidClick: () => void
}) {
  let panel!: HTMLDialogElement
  let filter!: HTMLInputElement
  const [query, setQuery] = createSignal("")
  const models = createMemo(() => props.model.list().filter(m =>
    [m.name, m.provider.name, m.id].join(" ").toLowerCase().includes(query().toLowerCase().trim())))
  const order = ["none","minimal","low","medium","high","xhigh","max"]
  const levels = createMemo(() => ["default", ...props.model.variant.list().filter(v => v !== "default")
    .sort((a,b)=>(order.includes(a)?order.indexOf(a):99)-(order.includes(b)?order.indexOf(b):99))])
  const level = () => props.model.variant.current() ?? "default"
  const index = () => Math.max(0,levels().indexOf(level()))
  let effort!: HTMLDialogElement
  let effortBody!: HTMLDivElement
  const workspace = useSDK()
  const dir = () => workspace().directory
  const [draft, edit] = createSignal("")
  const [notice, report] = createSignal("")
  let file!: HTMLInputElement
  let options!: HTMLDetailsElement
  async function importGuide() {
    const source = file.files?.[0]
    if (!source) return
    file.value = ""
    if (source.size>512*1024) return report("Choose a Markdown file under 512 KB.")
    try {
      const value=await source.text()
      if (!value.trim() || value.includes("\0")) return report("Choose a nonempty UTF-8 Markdown file.")
      edit(value)
      report("Imported "+source.name+". Review and save to apply.")
    } catch { report("Unable to read this file.") }
  }
  let stopPositioning: (() => void) | undefined
  onCleanup(() => stopPositioning?.())

  function openEffort(anchor: HTMLButtonElement) {
    if (effort.open) return effort.close()
    stopPositioning?.()
    options.open = false
    edit(readGuide(dir()))
    report("")
    effort.showModal()
    effortBody.scrollTop = 0
    const viewport = window.visualViewport
    let frame = 0
    let opening: Animation | undefined
    let openingScale: readonly [number, number] | undefined
    const openingFrames = ({ scaleX, scaleY }: ReturnType<typeof effortDialogPlacement>): Keyframe[] => [
      { opacity: 0, transform: "scale(.24,.08)" },
      { opacity: 1, transform: "scale(" + scaleX + "," + scaleY + ")", offset: 0.76 },
      { opacity: 1, transform: "scale(1)" },
    ]
    const position = () => {
      if (!effort.open) return
      const limits = effortDialogLimits({
        left: viewport?.offsetLeft ?? 0,
        top: viewport?.offsetTop ?? 0,
        width: viewport?.width ?? document.documentElement.clientWidth,
        height: viewport?.height ?? document.documentElement.clientHeight,
      })
      effort.style.setProperty("--vc-orbit-max-width", limits.width + "px")
      effort.style.setProperty("--vc-orbit-max-height", limits.height + "px")
      effort.toggleAttribute("data-compact", limits.height < 300)
      const placement = effortDialogPlacement(limits, anchor.getBoundingClientRect(), effort.offsetWidth, effort.offsetHeight)
      effort.style.left = placement.left + "px"
      effort.style.top = placement.top + "px"
      effort.style.transformOrigin = placement.originX + "px " + placement.originY + "px"
      if ((opening?.playState === "running" || opening?.playState === "paused") &&
          opening.effect instanceof KeyframeEffect &&
          (openingScale?.[0] !== placement.scaleX || openingScale?.[1] !== placement.scaleY)) {
        opening.effect.setKeyframes(openingFrames(placement))
        openingScale = [placement.scaleX, placement.scaleY]
      }
      return placement
    }
    const schedule = () => {
      if (frame || !effort.open) return
      frame = requestAnimationFrame(() => {
        frame = 0
        position()
      })
    }
    const observer = new ResizeObserver(schedule)
    observer.observe(anchor)
    observer.observe(effort)
    window.addEventListener("resize", schedule)
    viewport?.addEventListener("resize", schedule)
    viewport?.addEventListener("scroll", schedule)
    const stop = () => {
      cancelAnimationFrame(frame)
      opening?.cancel()
      observer.disconnect()
      window.removeEventListener("resize", schedule)
      viewport?.removeEventListener("resize", schedule)
      viewport?.removeEventListener("scroll", schedule)
      effort.removeEventListener("close", onEffortClose)
      if (stopPositioning === stop) stopPositioning = undefined
    }
    const onEffortClose = () => { if (!effort.open) stop() }
    stopPositioning = stop
    effort.addEventListener("close", onEffortClose)
    const placement = position()
    if (!placement) return
    openingScale = [placement.scaleX, placement.scaleY]
    opening = effort.animate(openingFrames(placement), { duration: 335, easing: "cubic-bezier(.21,.76,.27,1)" })
  }
  const amount = () => index()/Math.max(1,levels().length-1)
  const choose = (i:number) => props.model.variant.set(i ? levels()[i] : undefined)
  return <>
    <button type="button" class="vc-choose" data-action="prompt-model" aria-label="Choose model and effort"
      onClick={() => { panel.showModal(); filter.focus() }}>
      {props.model.current() ? props.model.current()!.provider.name + " / " + props.model.current()!.name : "Choose model"} ▾
    </button>
    <button class="vc-level" type="button" aria-haspopup="dialog" aria-label="Adjust effort"
      onClick={e => openEffort(e.currentTarget)}>
      <svg width="20" height="16" viewBox="0 0 20 16" aria-hidden="true">
        <For each={[0,1,2,3]}>{n => <path d={`M${n*5+1} 15l2 -${4+n*3}`} stroke-width="3" stroke={n<=amount()*3?"var(--vc-flare, #ff3758)":"#786570"} />}</For>
      </svg>
      {levels().length===1?"Fixed":level()}
      <Show when={active(dir(),"auto")}> · Auto</Show>
      <Show when={active(dir(),"persistent")}> · Persistent</Show>
    </button>
    <dialog class="vc-orbit" ref={effort} aria-label="Reasoning effort" onClose={() => { if (!effort.open) props.onClose() }}
      onClick={e => {
        const r=effort.getBoundingClientRect()
        if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) {
          if (e.target===effort) effort.close()
        }
      }}
      style={{"--heat":String(amount()),"--lit":amount()*100+"%"}}>
      <header>Reasoning effort<button type="button" onClick={()=>effort.close()}>Done</button></header>
      <div class="vc-orbit-body" ref={effortBody}>
      <div class="vc-eclipse">
        <svg viewBox="0 0 680 248" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          <circle cx="340" cy="124" r="85" fill="#0c060e" stroke="var(--vc-flare, #ff3758)" stroke-width="2"/>
          <For each={Array.from({length:72},(_,i)=>i)}>{i=>
            <path transform={`rotate(${i*5} 340 124)`} d={`M340 28 v-${i%6===0?17:6}`}
              stroke={i<amount()*72?"var(--vc-flare, #ff3758)":"#854053"} stroke-width="2"/>
          }</For>
          <For each={[-1,1]}>{side=>
            <g transform={`translate(340 124) scale(${side} 1)`}>
              <For each={Array.from({length:16},(_,i)=>i)}>{i=>
                <path class="vc-plume" style={{"animation-delay":-i*.13+"s"}} d={`M119 ${i*2-14} Q170 ${i*5-85} 219 ${i*6-36} T370 ${i*11-98}`}
                  fill="none" stroke="var(--vc-flare, #ff3758)" stroke-width="1.4"/>
              }</For>
            </g>
          }</For>
        </svg>
        <Show when={levels().length===1?"Fixed":level()} keyed>{v=><strong>{v}</strong>}</Show>
      </div>
      <footer>
        <Show when={levels().length>1} fallback={<p>This model has no adjustable effort. Choose a model with reasoning options.</p>}>
          <input type="range" aria-label="Reasoning effort" min="0" max={levels().length-1} step="1"
            value={index()} aria-valuetext={level()} onInput={e=>choose(e.currentTarget.valueAsNumber)} />
          <nav aria-label="Effort levels"><For each={levels()}>{(v,i)=>
            <button type="button" aria-pressed={level()===v} onClick={()=>choose(i())}>{v}</button>
          }</For></nav>
        </Show>
          <div class="vc-modes">
            <button type="button" title="Ask the model to retry and verify within this turn" aria-pressed={active(dir(),"persistent")} onClick={()=>toggle(dir(),"persistent")}>Persistent</button>
            <button type="button" aria-pressed={active(dir(),"auto")} onClick={()=>toggle(dir(),"auto")}>Auto</button>
          </div>
          <details ref={options}>
            <summary>Auto · Customize AGENTS.md</summary>
            <p>Auto adds these instructions to the first message in each new chat. Leave secrets out.</p>
            <input ref={file} type="file" hidden accept=".md,.markdown,.txt" onChange={importGuide}/>
            <button type="button" onClick={()=>file.click()}>Import AGENTS.md</button>
            <button type="button" onClick={()=>{edit(workflow);report("Save to restore the default.")}}>Use default</button>
            <textarea aria-label="Auto instructions" spellcheck={false} value={draft()}
              onInput={e=>{edit(e.currentTarget.value);report("Unsaved changes")}}
              onKeyDown={e=>{if(e.key!=="Escape")e.stopPropagation()}} />
            <button type="button" class="vc-save" disabled={!draft().trim()} onClick={()=>{
              try {
                saveGuide(dir(),draft())
                report(active(dir(),"auto")?"Saved. Auto is on.":"Saved. Turn on Auto to use it.")
              }catch {report("Could not save. Check local storage space.")}
            }}>Save instructions</button>
            <span role="status">{notice()}</span>
          </details>
      </footer>
      </div>
    </dialog>
    <dialog ref={panel} class="vc-picker" aria-label="Model and effort" onClose={props.onClose}>
        <header><strong>Choose model</strong><button type="button" onClick={() => panel.close()}>Done</button></header>
      <input type="search" ref={filter} aria-label="Search models" placeholder="Search models and providers" onInput={e => setQuery(e.currentTarget.value)} />
      <section>
        <For each={models()} fallback={<p>{query() ? "No matching models." : props.loading ? "Loading models…" : "Connect a provider to choose a model."}</p>}>{m =>
          <button type="button" aria-pressed={m.id === props.model.current()?.id && m.provider.id === props.model.current()?.provider.id}
            onClick={() => props.model.set({ providerID: m.provider.id, modelID: m.id }, {recent:true})}>
            {m.name}<small>{m.provider.name}</small>
          </button>
        }</For>
      </section>
      <button type="button" onClick={() => { panel.close(); props.onUnpaidClick() }}>Connect provider</button>
    </dialog>
  </>
}

function openComment(
  item: { path: string; commentID?: string; commentOrigin?: "review" | "file" },
  props: PromptInputV2ControllerProps,
  sync: ReturnType<typeof useSync>,
  layout: ReturnType<typeof useLayout>,
  files: ReturnType<typeof useFile>,
  comments: ReturnType<typeof useComments>,
) {
  if (!item.commentID) return
  const focus = { file: item.path, id: item.commentID }
  comments.setActive(focus)
  const queueFocus = (attempts = 6) => {
    requestAnimationFrame(() => {
      comments.setFocus({ ...focus })
      if (attempts <= 0) return
      requestAnimationFrame(() => {
        const current = comments.focus()
        if (current?.file === focus.file && current.id === focus.id) queueFocus(attempts - 1)
      })
    })
  }
  const diffs = props.controls.session.id ? sync().data.session_diff[props.controls.session.id] : undefined
  const review =
    item.commentOrigin === "review" || (item.commentOrigin !== "file" && diffs?.some((diff) => diff.file === item.path))
  if (!props.controls.session.reviewPanel.opened()) props.controls.session.reviewPanel.open()
  if (review) {
    layout.fileTree.setTab("changes")
    props.controls.session.tabs.setActive("review")
    queueFocus()
    return
  }
  layout.fileTree.setTab("all")
  const tab = files.tab(item.path)
  void props.controls.session.tabs.open(tab)
  props.controls.session.tabs.setActive(tab)
  void Promise.resolve(files.load(item.path)).finally(() => queueFocus())
}
