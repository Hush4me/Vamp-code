import { createSignal, For, onMount, onCleanup, createEffect, Show, type ComponentProps } from "solid-js"

const fang = "M12 22L49 32L64 74L79 32L116 22L94 82L94 53L64 111L34 53L34 82Z"

function ridge(depth: number) {
  const points = Array.from({ length: 481 }, (_, i) => {
    const x = i / 480
    const t = 15 * x + depth * 4
    const peaks = Math.abs(2 * x - 1) ** 2
    const detail = Math.sin(t * 4) * 12 + Math.sin(t * 11) * 5 + Math.sin(t * 41) * 3
    const y = 622 + depth * 40 - peaks * (238 - depth * 25) + Math.sin(t) * 34 + detail
    return [i * 3, Math.round(y)].join(",")
  })
  return "M0 800 L" + points.join(" ") + " L1440 800Z"
}

const mountains = ["#631226", "#420b1c", "#270b15", "#140911", "#09080b"].map((fill,i) => ({fill, d:ridge(i)}))

const [paused, pause] = createSignal(true)
export function Nightfall(props: {controls?: boolean}) {
  let sky!: HTMLCanvasElement
  let elapsed = 0
  onMount(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)")
    const sync = () => {
      const pref = localStorage.getItem("vampcode.motion")
      pause(pref ? pref === "off" : media.matches)
    }
    sync()
    media.addEventListener("change", sync)
    onCleanup(() => media.removeEventListener("change",sync))
  })
  createEffect(() => {
    const stop = paused()
    const ctx = sky.getContext("2d")
    if (!ctx) return
    let frame = 0, previous = 0
    const draw = (now: number) => {
      if (!stop) frame = requestAnimationFrame(draw)
      if (previous && now - previous < 30) return
      elapsed += previous ? Math.min(now - previous, 75) / 1000 : 0
      previous = now
      const w = sky.clientWidth, h = sky.clientHeight
      if (!w || !h) return
      if (sky.width !== w || sky.height !== h) { sky.width=w; sky.height=h }
      ctx.clearRect(0,0,w,h)
      for (let i=0; i<104; i++) {
        const t = (elapsed*(.055+i%6*.012)+i*.61803)%1
        const x = (w*((i*.38197)%1)+t*134+22*Math.sin(t*8+i))%(w+30)
        const y = h*(1-t)
        const alpha = Math.sin(t*Math.PI)*(.52+.32*Math.sin(i+elapsed*3))
        ctx.globalAlpha = alpha * (Math.abs(x/w-.5)<.27 ? .28 : 1)
        ctx.fillStyle = i%4 ? "#ff3456" : "#ffb18a"
        ctx.beginPath()
        ctx.ellipse(x,y,1+i%3*.4,2+i%5,-2.73,0,Math.PI*2)
        ctx.fill()
      }
      for(let i=0;i<9;i++){
        const t=(elapsed*.093+i*.113)%1
        const x=w*(1.08-t*1.16)
        const y=h*(.14+.055*Math.cos(t*9+i)+.036*(i%4))+10*Math.sin(elapsed*2+i)
        const wing=11*Math.sin(elapsed*10+i)
        ctx.save()
        ctx.translate(x,y)
        ctx.scale(.65+i%4*.22,.65+i%4*.22)
        ctx.rotate(.14*Math.cos(elapsed+i))
        ctx.globalAlpha=.96
        ctx.fillStyle="#08050c"
        ctx.beginPath()
        ctx.moveTo(-2,0)
        ctx.quadraticCurveTo(-9,wing-4,-19,wing)
        ctx.quadraticCurveTo(-13,wing+2,-11,6)
        ctx.quadraticCurveTo(-5,3,0,10)
        ctx.quadraticCurveTo(5,3,11,6)
        ctx.quadraticCurveTo(13,wing+2,19,wing)
        ctx.quadraticCurveTo(9,wing-4,2,0)
        ctx.lineTo(2,-3);ctx.lineTo(0,-1);ctx.lineTo(-2,-3)
        ctx.fill()
        ctx.restore()
      }
    }
    draw(performance.now())
    onCleanup(()=>cancelAnimationFrame(frame))
  })
  return <>
    <div class="nightfall" aria-hidden="true" data-paused={paused()}>
      <div class="blood-moon" />
      <svg width="100%" height="100%" viewBox="0 0 1440 800" preserveAspectRatio="none">
        <For each={Array.from({length:130}, (_,i)=>i+1)}>{i =>
          <circle cx={(i*i*31.29)%1440} cy={(i*137.71)%640} r={i%4===0?1.15:0.65} opacity={0.19+(i%7)*0.07} fill="#ffc3ba"/>
        }</For>
        <For each={mountains}>{layer => <path {...layer}/>}</For>
      </svg>
      <div class="vamp-mist" />
      <canvas ref={sky} style={{position:"absolute",inset:"0",width:"100%",height:"100%"}} />
    </div>
    <Show when={props.controls}>
      <button type="button" class="night-control" title={paused() ? "Play background" : "Pause background"}
        aria-label={paused() ? "Play background" : "Pause background"}
        onClick={() => {
          pause(!paused())
          localStorage.setItem("vampcode.motion", paused() ? "off" : "on")
        }}>
        <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true">
          <path d={paused() ? "M5 3L17 10L5 17Z" : "M5 4H8V16H5ZM12 4H15V16H12Z"}/>
        </svg>
      </button>
    </Show>
  </>
}

export const Mark = (props: { class?: string }) => (
  <svg data-component="logo-mark" class={props.class} viewBox="0 0 128 128" role="img" aria-label="Vampcode">
    <path d={fang} fill="#f42042" />
  </svg>
)

export const Splash = (props: Pick<ComponentProps<"svg">, "ref" | "class">) => (
  <svg
    ref={props.ref}
    data-component="logo-splash"
    class={props.class?.replace(/\b(animate-pulse|opacity-50)\b/g, "")}
    viewBox="0 0 128 128"
    role="img"
    aria-label="Vampcode"
  >
    <path d={fang} fill="#f42042" />
    <path data-slot="trace" d={fang} pathLength="1" fill="none" stroke="#ffadb7" stroke-width="2" />
  </svg>
)

export const Logo = (props: { class?: string }) => (
  <svg data-component="vampcode" class={props.class} viewBox="0 0 234 42" role="img" aria-label="Vampcode">
    <g transform="scale(.328125)">
      <path d={fang} fill="#f42042" />
    </g>
    <g fill="var(--v2-text-text-base, var(--icon-strong-base))" fill-rule="evenodd">
      <path d="M43 10H49L54 26L59 10H65L57 32H51Z" />
      <path d="M63 32L71 10H78L86 32H80L78.6 27H70.4L69 32ZM72 22H77L74.5 14Z" />
      <path d="M89 32V10H95L101 21L107 10H113V32H108V19L101 31L94 19V32Z" />
      <path d="M118 32V10H134L138 14V22L134 26H123.5V32ZM123.5 15V21H131L132.5 19.5V16.5L131 15Z" />
      <path d="M160 10L158 15H148L146.5 16.5V25.5L148 27H158L160 32H145L141 28V14L145 10Z" />
      <path d="M167 10H180L184 14V28L180 32H167L163 28V14ZM170 15L168.5 16.5V25.5L170 27H177L178.5 25.5V16.5L177 15Z" />
      <path d="M189 10H204L210 16V26L204 32H189ZM194.5 15V27H202L204.5 24.5V17.5L202 15Z" />
      <path d="M215 10H234L232 15H220.5V18.5H231V23.5H220.5V27H234L232 32H215Z" />
    </g>
  </svg>
)
