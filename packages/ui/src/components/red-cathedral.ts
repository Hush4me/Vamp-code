export function cathedral(c: CanvasRenderingContext2D, w: number, h: number, t: number) {
  c.save()
  const width = Math.max(w, h * 1.35)
  c.translate((w-width)/2, 0)
  c.scale(width/1672, h/905)
  c.translate(0,-36)
  c.globalCompositeOperation = "screen"
  function light(x:number,y:number,rx:number,ry:number,color:string) {
    c.save()
    c.translate(x,y)
    c.scale(rx,ry)
    const g=c.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,color)
    g.addColorStop(1,"transparent")
    c.fillStyle=g
    c.fillRect(-1,-1,2,2)
    c.restore()
  }
  const pulse = .5+.35*Math.sin(t*1.6)+.15*Math.sin(t*3.1)
  c.globalAlpha=.24+pulse*.65
  light(837,238,65,168,"#ff160d")
  light(837,741,118,32,"#ff210b")
  for(let i=0;i<45;i++){
    c.globalAlpha=.14+.13*Math.sin(t*3+i*15)
    light(837+Math.sin(i*27+t*.8)*(12+i*2),751+i*4.25,18+i%7*5,1+i%3,"#ff9070")
  }
  for(let i=0;i<22;i++){
    c.globalAlpha=.115
    light(i*81+90*Math.sin(t*.22+i),688+46*Math.cos(i*17+t*.36),204,54+i%4*12,"#ad615c")
  }
  for(let i=0;i<178;i++){
    const p=(i*.618+t*(.032+i%7*.007))%1
    const x=(i*391)%1672+24*Math.sin(i+t*.7)+p*48
    c.globalAlpha=Math.sin(p*Math.PI)*(.6+.35*Math.sin(i+t*4))
    c.fillStyle=i%4?"#ff4929":"#ffc691"
    c.fillRect(x,920-p*820,1+i%2,1+i%4)
  }
  c.globalCompositeOperation="source-over"
  c.fillStyle="#12090c"
  for(let i=0;i<6;i++){
    const p=((t+4+i*.57)%29)/29
    const x=236+p*1210
    const y=146-62*Math.sin(p*Math.PI)+29*Math.sin(i*7+t*.5)+i*6
    const wing=5*Math.sin(t*6+i*8)-2
    c.globalAlpha=Math.min(1,p*10,(1-p)*10)
    c.beginPath()
    c.moveTo(x-10,y+wing)
    c.quadraticCurveTo(x-4,y-3,x,y)
    c.quadraticCurveTo(x+4,y-3,x+10,y+wing)
    c.quadraticCurveTo(x+4,y-1,x,y+3)
    c.quadraticCurveTo(x-4,y-1,x-10,y+wing)
    c.fill()
  }
  c.restore()
}
