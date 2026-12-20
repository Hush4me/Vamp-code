import { createSignal, For, Show, onMount, onCleanup, type ComponentProps } from "solid-js"
import { cathedral } from "./red-cathedral"
import { animatedScene } from "../theme/vampcode-scenes"
import { nightfallBitmap, paintNightfallScene } from "./nightfall-scenes"
import etherealConcept from "./ethereal-concept.png"

const fang = "M12 22L49 32L64 74L79 32L116 22L94 82L94 53L64 111L34 53L34 82Z"

function ridge(depth: number) {
  const points = Array.from({ length: 481 }, (_, i) => {
    const x = i / 480
    const t = 15 * x + depth * 4
    const peaks = Math.abs(2 * x - 1) ** 2
    const detail = Math.sin(t * 4) * 12 + Math.sin(t * 11) * 5 + Math.sin(t * 41) * 3
    const y = 622 + depth * 40 - peaks * (238 - depth * 25) + Math.sin(t) * 34 + detail
    const point = [i * 3, Math.round(y)].join(",")
    if (depth < 2 || i % 3 || peaks < 0.12) return point
    const height = Math.round((12 + 28 * peaks) * (1 + 0.46 * Math.sin(i * 37 + depth)))
    return point + "l-5,1 4,-8 -2,1 3,-8 -2,1 3,-" + height + " 3," + height + " -2,-1 3,8 -2,-1 4,8 -5,-1 L" + point
  })
  return "M0 800 L" + points.join(" ") + " L1440 800Z"
}

const mountains = ["#581429", "#350d20", "#1e0a18", "#100911", "#070609"].map((fill,i) => ({fill, d:ridge(i)}))

export function Nightfall() {
  let sky!: HTMLCanvasElement
  onMount(() => {
    const ctx = sky.getContext("2d")
    if (!ctx) return
    let frame = 0
    let previous = 0
    let elapsed = 0
    let w = 0
    let h = 0
    let intersecting = false
    const visible = () => intersecting && !document.hidden && !!w && !!h
    const draw = (now: number) => {
      if (!visible()) {
        frame = 0
        return
      }
      frame = requestAnimationFrame(draw)
      elapsed += previous ? Math.max(0, Math.min(now - previous, 50)) / 1000 : 0
      previous = now
      ctx.globalAlpha = 1
      ctx.clearRect(0,0,w,h)
      const theme = document.documentElement.dataset.theme
      if (theme === "vampcode" || !theme) return cathedral(ctx,w,h,elapsed)
      const scene = animatedScene(theme)
      if (scene) {
        paintNightfallScene(ctx, scene, w, h, elapsed)
        return
      }
      const rain = theme === "vampcode-rain"
      const polar = theme === "vampcode-aurora"
      const eclipse = theme === "vampcode-eclipse"
      const pigment = rain ? "#8bd3ff" : polar ? "#65ffcf" : eclipse ? "#d1a1ff" : "#ff4365"
      const softEdge = (x: number) => .25 + .75 * Math.min(1, Math.abs(x / w - .5) * 2.7) ** 2
      ctx.save()
      ctx.strokeStyle = pigment
      if (rain) {
        for (let i=0; i<28; i++) {
          const age = (elapsed*.56+i*.618)%1
          const x = w*((i*.75488)%1)
          ctx.globalAlpha = .42*softEdge(x)*Math.sin(Math.PI*age)*(1-age)
          ctx.beginPath()
          ctx.ellipse(x,h*(.78+.22*((i*.37)%1)),1+age*46,1+age*7,0,0,2*Math.PI)
          ctx.stroke()
        }
      } else if (eclipse) {
        ctx.translate(w*.79,h*.26)
        ctx.rotate(-.37)
        for(let i=0;i<6;i++){
          const r = Math.min(w,h)*(.16+.009*i)
          ctx.globalAlpha=.24+.12*Math.sin(elapsed+i)
          ctx.beginPath()
          const a=elapsed*(.13+i*.024)+i
          ctx.ellipse(0,0,r*1.6,r*.35,0,a,a+4.7)
          ctx.stroke()
        }
      } else {
        const count=polar?44:18
        for(let i=0;i<count;i++){
          const phase=elapsed*.35+i*.035
          const offset=h*i/count*.18
          ctx.lineWidth=polar?3:1
          ctx.globalAlpha=(polar?.085:.13)*Math.sin(Math.PI*i/count)
          ctx.beginPath()
          ctx.moveTo(0,h*.12+offset)
          ctx.bezierCurveTo(w*.37,h*(.6+.25*Math.sin(phase)),w*.54,h*(-.32+.19*Math.cos(phase)),w,h*.17+offset)
          ctx.stroke()
        }
      }
      ctx.restore()
      if (rain) {
        ctx.strokeStyle = "#a6e2ff"
        for (let i = 0; i < 230; i++) {
          const t = (elapsed * (0.54 + i % 5 * 0.12) + i * 0.617) % 1
          const x = ((i * 0.75488 + 1 - t * 0.1) % 1) * w
          const y = t * (h + 36) - 18
          ctx.globalAlpha = (0.09 + i % 6 * 0.038) * softEdge(x)
          ctx.beginPath()
          ctx.moveTo(x, y)
          ctx.lineTo(x - 2, y + 9 + i % 14)
          ctx.stroke()
        }
        return
      }
      if (theme === "vampcode-aurora" || theme === "vampcode-eclipse") {
        const snow = theme === "vampcode-aurora"
        ctx.fillStyle = snow ? "#dbfff4" : "#f3ddff"
        for (let i = 0; i < 145; i++) {
          const t = (elapsed * (0.034 + i % 7 * 0.009) + i * 0.61803) % 1
          const x = w * ((i * 0.38197) % 1) + 30 * Math.sin(t * 2 * Math.PI + i)
          const y = snow ? h * t : h * (0.46 + 0.39 * Math.sin(i * 19 + elapsed * 0.12))
          ctx.globalAlpha = (0.52 + 0.35 * Math.cos(elapsed * 2 + i)) * softEdge(x)
          ctx.beginPath()
          ctx.arc(x, y, 0.65 + (i % 5) * 0.38, 0, Math.PI * 2)
          ctx.fill()
        }
        if (!snow) {
          const t = (elapsed % 3.6) / 1.6
          if (t < 1) {
            const x = w * (0.92 - 0.35 * t - (Math.floor(elapsed / 3.6) % 3) * 0.25)
            const y = h * (0.04 + 0.29 * t)
            const tail = ctx.createLinearGradient(x, y, x+110, y-52)
            tail.addColorStop(0, "#fff")
            tail.addColorStop(1, "#b988ff00")
            ctx.globalAlpha = Math.sin(t * Math.PI)
            ctx.strokeStyle = tail
            ctx.beginPath()
            ctx.moveTo(x,y)
            ctx.lineTo(x+110,y-52)
            ctx.stroke()
          }
        }
        return
      }
      for (let i=0; i<104; i++) {
        const t = (elapsed*(.055+i%6*.012)+i*.61803)%1
        const x = (w*((i*.38197)%1)+t*134+22*Math.sin(t*8+i))%(w+30)
        const y = h*(1-t)
        const alpha = Math.sin(t*Math.PI)*(.52+.32*Math.sin(i+elapsed*3))
        ctx.globalAlpha = alpha * softEdge(x)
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
    const refresh = () => {
      cancelAnimationFrame(frame)
      previous = 0
      frame = 0
      if (visible()) frame = requestAnimationFrame(draw)
    }
    const size = new ResizeObserver(() => {
      w = sky.clientWidth
      h = sky.clientHeight
      if (w && h) {
        const bitmap = nightfallBitmap(w, h)
        if (sky.width !== bitmap.width) sky.width = bitmap.width
        if (sky.height !== bitmap.height) sky.height = bitmap.height
        ctx.setTransform(bitmap.width / w, 0, 0, bitmap.height / h, 0, 0)
        if (visible()) {
          cancelAnimationFrame(frame)
          previous = 0
          draw(performance.now())
          return
        }
      }
      refresh()
    })
    const intersection = new IntersectionObserver(([entry]) => {
      intersecting = entry?.isIntersecting ?? false
      refresh()
    })
    window.addEventListener("pageshow", refresh)
    document.addEventListener("visibilitychange", refresh)
    size.observe(sky)
    intersection.observe(sky)
    onCleanup(() => {
      intersection.disconnect()
      window.removeEventListener("pageshow", refresh)
      document.removeEventListener("visibilitychange", refresh)
      size.disconnect()
      cancelAnimationFrame(frame)
    })
  })
  return (
    <div class="nightfall" aria-hidden="true">
      <div class="vc-curtain" />
      <div class="blood-moon">
        <svg viewBox="0 0 100 100" width="100%" height="100%">
          <path fill="#750528" opacity=".2" d="M4 31 17 18 25 21 30 18 42 23 38 31 44 35 40 42 29 44 24 52 13 50 9 42ZM57 28 66 24 72 31 79 28 90 34 87 45 80 48 77 58 71 59 64 51 67 43 60 39ZM36 55 43 51 54 53 57 64 66 68 61 79 47 76 44 67 34 64Z"/>
          <For each={Array.from({length: 180}, (_, i) => i + 1)}>{i =>
            <circle cx={i * 61.81 % 100} cy={i * i * 7.19 % 100} r={0.24 + (i % 9) ** 2 / 36}
              fill={i % 3 ? "#600625" : "#ffe0bb"} opacity={0.04 + i % 5 * 0.02} />
          }</For>
        </svg>
      </div>
      <svg width="100%" height="100%" viewBox="0 0 1440 800" preserveAspectRatio="none">
        <For each={Array.from({length:130}, (_,i)=>i+1)}>{i =>
          <circle cx={(i*i*31.29)%1440} cy={(i*137.71)%640} r={i%4===0?1.15:0.65} opacity={0.19+(i%7)*0.07} fill="#ffc3ba"/>
        }</For>
        <g fill="#310b1c">
          <path d="M0 530 50 468 89 453 119 426 144 434 176 423 196 452 226 461 272 503 320 611H0Z"/>
          <For each={[[86,388,14],[107,360,18],[132,327,24],[154,373,15],[172,351,16],[192,403,12]]}>
            {([x,y,width]) => (
              <g transform={`translate(${x} ${y})`}>
                <path d={`M0 120V8L-2 4V0L${width/2} ${-width*2.4}L${width+2} 0V4L${width} 8V120Z`}/>
                <path stroke="#ff805c" stroke-width="2" d="M5 12v7m0 10v4"/>
              </g>
            )}
          </For>
        </g>
        <For each={mountains}>{layer => <path {...layer}/>}</For>
      </svg>
      <div class="vamp-mist" />
      <canvas ref={sky} style={{position:"absolute",inset:"0",width:"100%",height:"100%"}} />
    </div>
  )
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

const VampcodeLogo = (props: { class?: string; arrivalTarget?: boolean }) => (
  <svg data-component="vampcode" class={props.class} viewBox="0 0 217 42" role="img" aria-label="Vampcode">
    <g transform="scale(.328125)">
      <path data-slot="wordmark-initial" data-arrival-target={props.arrivalTarget ? "" : undefined} d={fang} fill="#f42042" />
    </g>
    <g transform="translate(-20 0)" fill="var(--v2-text-text-base, var(--icon-strong-base))" fill-rule="evenodd">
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

export const Logo = (props: { class?: string; arrivalTarget?: boolean }) => {
  if (!props.arrivalTarget) return <VampcodeLogo {...props} />
  const [ethereal, setEthereal] = createSignal(false)
  const [red, setRed] = createSignal(false)
  onMount(() => {
    const root = document.documentElement
    const sync = () => {
      setEthereal(root.dataset.theme === "vampcode-ethereal")
      setRed(root.dataset.theme === "vampcode")
    }
    const observer = new MutationObserver(sync)
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] })
    sync()
    onCleanup(() => observer.disconnect())
  })
  return <Show when={ethereal()} fallback={<Show when={red()} fallback={<VampcodeLogo {...props} />}>
    <svg class={props.class} data-component="cathedral-mark" viewBox="0 0 600 130" role="img" aria-label="Vampcode" fill="white" fill-rule="evenodd">
      <path data-slot="wordmark-initial" data-arrival-target="" fill="#ed001d" d="M2 1L45 31L72 89L98 31L142 1L72 129Z"/>
      <path d="M108 98L140 44H154L187 98H173L166 87H129L122 98ZM135 76H160L147 55Z"/>
      <path d="M193 98V44H205L228 68L251 44H263V98H251V61L228 85L205 61V98Z"/>
      <path d="M273 98V44H321L332 55V70L321 81H285V98ZM285 55V70H316L320 66V59L316 55Z"/>
      <path d="M397 44L388 55H354L350 59V83L354 87H388L397 98H349L338 87V55L349 44Z"/>
      <path d="M413 44H447L458 55V87L447 98H413L402 87V55ZM418 55L414 59V83L418 87H442L446 83V59L442 55Z"/>
      <path d="M468 44H511L527 60V82L511 98H468ZM480 55V87H506L515 78V64L506 55Z"/>
      <path d="M537 44H597L588 55H549V65H590L582 76H549V87H588L597 98H537Z"/>
    </svg>
  </Show>}>
    <svg class={props.class} data-component="ethereal-wordmark" viewBox="494 324 686 93" role="img" aria-label="Ethereal">
      <image href={etherealConcept} x="0" y="0" width="1672" height="941" />
      <path data-slot="wordmark-initial" data-arrival-target="" fill="transparent" d="M494 324H577V417H494Z" />
    </svg>
  </Show>
}



