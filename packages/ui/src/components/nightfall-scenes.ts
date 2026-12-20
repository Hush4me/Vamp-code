import type { AnimatedScene } from "../theme/vampcode-scenes"

export function nightfallBitmap(width: number, height: number) {
  const scale = Math.min(1, 1440 / width, 900 / height, Math.sqrt(900_000 / (width * height)))
  return { width: Math.max(1, Math.floor(width * scale)), height: Math.max(1, Math.floor(height * scale)) }
}

type Point = [number, number]
const wave = (a: number) => .5 + .5 * Math.sin(a)
const wrap = (x: number) => x - Math.floor(x)

export function paintNightfallScene(c: CanvasRenderingContext2D, scene: AnimatedScene, w: number, h: number, t: number) {
  const { trace, darkAccent: edge, night } = scene
  c.save()
  c.scale(w / 1000, h / 640)
  c.lineJoin = "bevel"
  const path = (points: Point[]) => {
    c.beginPath()
    c.moveTo(...points[0]!)
    for (let i = 1; i < points.length; i++) c.lineTo(...points[i]!)
  }
  const wire = (points: Point[], alpha: number, width = 1, color = edge) => {
    path(points)
    c.lineWidth = width
    c.globalAlpha = alpha
    c.strokeStyle = color
    c.stroke()
  }
  const plane = (points: Point[], alpha: number, color = trace) => {
    path(points)
    c.globalAlpha = alpha
    c.fillStyle = color
    c.fill()
  }
  const mirror = (draw: (side: number) => void) => {
    draw(0)
    c.save()
    c.translate(1000, 0)
    c.scale(-1, 1)
    draw(1)
    c.restore()
  }
  const pulse = wave(t * .85)
  switch (scene.motion) {
    case "ethereal":
      // Small light catches along the edge of the glass leave the composer field clear.
      for (let i = 0; i < 14; i++) {
        const progress = wrap(i * .618 + t * .035)
        const x = 710 + progress * 350
        const y = 655 - 465 * progress ** 1.7
        const alpha = .27 * Math.sin(progress * Math.PI) * wave(t * 1.5 + i * 2.4) ** 5
        const radius = 1 + wave(i) * 1.7
        c.beginPath()
        c.arc(x, y, radius, 0, Math.PI * 2)
        c.globalAlpha = alpha
        c.fillStyle = edge
        c.fill()
      }
      break
    case "vesper":
      mirror(() => {
        const tip = 505 + pulse * 44
        plane([[-40,-60],[222,-60],[148,95],[500,tip]],.74)
        plane([[148,95],[500,tip],[15,44]],.58,night)
        wire([[222,-60],[148,95],[500,tip]],.72,1.6)
        for(let i=0;i<8;i++){
          const u=wrap(t*.12+i/8)
          wire([[-30,78+u*224],[500,tip+u*224]],.43*Math.sin(u*Math.PI),1+u)
        }
      })
      break
    case "razor-silk":
      for(let i=0;i<51;i++){
        const u=i/50
        c.beginPath()
        c.moveTo(-20,30+180*u)
        c.bezierCurveTo(225,660+130*Math.sin(t*.58+u*3),362,470,641,546-98*u)
        c.lineTo(1030,50+310*wave(t*.49+u*1.9))
        c.lineWidth=i%10===0?1.6:.7
        c.strokeStyle=i%10===0?edge:trace
        c.globalAlpha=.18+.5*Math.sin(u*Math.PI)
        c.stroke()
      }
      break
    case "molten-edge":
      for(let i=0;i<14;i++){
        const x=i*82-55
        const y=485+95*Math.sin(i*1.6+t*.31)
        const z=wave(i*1.9+t*1.42)
        plane([[x,680],[x+110,y],[x+65,680]],.18+.6*z)
        wire([[x,680],[x+110,y],[x+82,y+104]],.33+.59*z,1+2*z)
        const u=wrap(t*.21+i*.618)
        wire([[x+110+35*u,y-u*325],[x+116+35*u,y-u*325-12]],Math.sin(u*Math.PI)*.78)
      }
      break
    case "obsidian":
      for(let i=0;i<12;i++){
        const x=1000-i*23
        const y=100+170*wave(i*.32+t*.52)
        plane([[x,-4],[x+68,-4],[x-112,y+220]],.83,night)
        wire([[x,-4],[x-112,y+220],[x+68,-4]],.16+.42*wave(i*.55+t),1.2)
        plane([[0,640],[0,410+i*18],[390-i*21,640]],.085)
      }
      break
    case "afterimage":
      for(let i=0;i<18;i++){
        const u=wrap(i/18+t*.094)
        const x=126+82*Math.sin(t*.66-u*3)
        const y=170+u*408
        wire([[x-252,y-350],[x,y],[x+118,y-350]],.73*Math.sin(u*Math.PI)**3,1+u*2)
        wire([[1000-x+252,990-y],[1000-x,640-y],[882-x,990-y]],.36*Math.sin(u*Math.PI),1.4,trace)
      }
      break
  }
  c.restore()
}
