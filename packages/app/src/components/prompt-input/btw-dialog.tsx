import { Show, type Accessor } from "solid-js"
import { Dialog } from "@opencode-ai/ui/dialog"

export function BtwDialog(props: { question: string; answer: Accessor<string>; error: Accessor<string> }) {
  return (
    <Dialog title="Side question">
      <div class="flex min-h-0 flex-col gap-4 overflow-auto p-4">
        <p class="whitespace-pre-wrap break-words text-14-medium">{props.question}</p>
        <Show when={props.error()} fallback={
          <div role="status" class="whitespace-pre-wrap break-words text-14-regular">
            {props.answer() || "Waiting for an answer…"}
          </div>
        }>
          {(error) => <div role="alert">{error()}</div>}
        </Show>
      </div>
    </Dialog>
  )
}
