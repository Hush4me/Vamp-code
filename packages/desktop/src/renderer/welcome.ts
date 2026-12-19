const arrival = document.getElementById("arrival")!
const mark = arrival.querySelector("svg")!
const enter = arrival.querySelector("button")!
const root = document.getElementById("root")!
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches
root.inert = true
const start = performance.now()
function finish() {
  root.inert = false
  arrival.remove()
}
function land() {
  const target = [...root.querySelectorAll<SVGPathElement>('[data-slot="wordmark-initial"][data-arrival-target]')]
    .find(node => node.getBoundingClientRect().width > 0)
  if (!target && !root.querySelector('[role="alert"]') && performance.now()-start < 8000) return
  clearInterval(timer)
  if (reduced) return finish()
  const dest = target?.getBoundingClientRect()
  const source = mark.querySelector("path")!.getBoundingClientRect()
  const scale = dest ? dest.width/source.width : .06
  const origin = mark.getBoundingClientRect()
  const x = dest ? dest.left - origin.left - (source.left - origin.left) * scale : innerWidth * .47
  const y = dest ? dest.top - origin.top - (source.top - origin.top) * scale : innerHeight * .46
  mark.style.transformOrigin = "0 0"
  if (target) target.style.visibility = "hidden"
  arrival.classList.add("flying")
  const flight = mark.animate([
    {transform:"translate(0,0) scale(1)"},
    {transform:`translate(${x}px,${y}px) scale(${scale})`,opacity:dest?1:0},
  ],{duration:950,easing:"cubic-bezier(.68,0,.14,1)",fill:"forwards"})
  function reveal() {
    window.removeEventListener("resize", resize)
    if (target) target.style.visibility = ""
    finish()
  }
  const resize = () => {
    flight.cancel()
    reveal()
  }
  window.addEventListener("resize", resize)
  flight.onfinish = reveal
}
const timer = setInterval(() => {
  const elapsed = performance.now()-start
  if (elapsed>16000) {
    enter.disabled=false
    enter.textContent="Retry opening Vampcode"
    enter.onclick=()=>location.reload()
  }
  if (!root.querySelector("button,[contenteditable=true],[role=alert]")) return
  if (reduced || elapsed>1450) land()
},65)
