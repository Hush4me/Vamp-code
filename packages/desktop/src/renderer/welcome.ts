const arrival = document.getElementById("arrival")!
const enter = arrival.querySelector("button")!
const root = document.getElementById("root")!
root.inert = true
const first = !localStorage.getItem("vampcode.welcome.1")
function dismiss() {
  localStorage.setItem("vampcode.welcome.1", "seen")
  root.inert = false
  arrival.classList.add("leaving")
  setTimeout(() => arrival.remove(), 310)
}
const inspect = () => {
  if (!root.querySelector("button, [contenteditable=true], [role=alert]")) return
  observer.disconnect()
  clearTimeout(recover)
  enter.disabled = false
  enter.textContent = "Enter Vampcode"
  enter.onclick = dismiss
  enter.focus()
  if (!first) setTimeout(dismiss, Math.max(0, 1650 - performance.now()))
}
const recover = setTimeout(() => {
  enter.disabled = false
  enter.textContent = "Workspace slow to start. Retry"
  enter.onclick = () => location.reload()
}, 20000)
const observer = new MutationObserver(inspect)
observer.observe(root, { childList: true, subtree: true })
inspect()
