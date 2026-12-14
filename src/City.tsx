import { useEffect, useRef } from 'react'

// A tiny, deterministic pixel landscape. No external images or animation loop.
function paint(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d')
  if (!c) return
  const W = canvas.width, H = canvas.height
  let seed = 1723
  function rand(n: number) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((seed / 4294967296) * n)
  }
  const [sky, shadow, dark, pine, moss, leaf, light, sun] =
    ['#101211','#080b09','#1a271e','#31442c','#52744b','#86af58','#b8e873','#c1ff53']
  const rect = (x:number,y:number,w:number,h:number,color:string) => {
    c.fillStyle = color
    c.fillRect(Math.round(x), Math.round(y), w, h)
  }
  function line(x:number,y:number,xx:number,yy:number,color:string,w=1) {
    const n = Math.max(Math.abs(xx-x), Math.abs(yy-y),1)
    for(let i=0;i<=n;i++) rect(x+(xx-x)*i/n,y+(yy-y)*i/n,w,w,color)
  }
  function disk(x:number,y:number,r:number,color:string) {
    for(let i=-r;i<=r;i++) {
      const j=Math.round(Math.sqrt(r*r-i*i))
      rect(x-j,y+i,j*2+1,1,color)
    }
  }
  rect(0,0,W,H,sky)
  for(let i=0;i<92;i++){
    const x=rand(W), y=rand(78)
    rect(x,y,1,1,rand(4)?pine:leaf)
    if(i%17===0){ rect(x-1,y,3,1,leaf);rect(x,y-1,1,3,leaf);rect(x,y,1,1,sun) }
  }
  disk(205,58,40,sun)
  for(let i=0;i<9;i++) rect(155,55+i*5,100,1+(i>>2),i%2?pine:sky)
  for(const [x,y,n] of [[76,42,28],[145,32,40],[222,50,27],[321,24,35],[120,62,48],[372,48,48]]) {
    rect(x-n/2,y,n,1,pine)
    for(let j=0;j<6;j++) rect(x+rand(14)-15,y-rand(5),rand(n/2)+8,2,j%2?dark:pine)
  }
  for(let k=0;k<3;k++){
    let walk=0
    for(let x=0;x<W;x++){
      walk=Math.max(-4,Math.min(4,walk+rand(3)-1))
      const y=75+k*13+Math.round(7*Math.sin(x/23+k*3)+5*Math.sin(x/10+k)+walk*0.55)
      rect(x,y,1,H-y,[moss,pine,dark][k])
      if(rand(3))rect(x,y,1,1,[leaf,moss,pine][k])
      for(let i=0;i<3;i++)rect(x,y+rand(7)+1,1,1,[pine,dark,sky][k])
    }
  }
  function building(x:number,y:number,w:number,color:string) {
    rect(x,y,w,H-y,color)
    rect(x,y,w,1,moss)
    rect(x+2,y-2,4,2,color)
    for(let i=2;i<w-1;i+=4)for(let j=y+3;j<111;j+=5)
      rect(x+i,j,2,2,rand(5)?pine:light)
  }
  for(let x=32;x<W;x+=10+rand(8))building(x,79+rand(18),10+rand(16),dark)
  // District heating stacks and the stepped silhouette of the works.
  for(const [x,y] of [[100,62],[111,55],[332,54],[344,46],[356,59]]) {
    rect(x,y,5,45,shadow);rect(x,y,1,42,leaf)
    for(let j=0;j<3;j++)rect(x,y+j*5,5,2,moss)
    rect(x-1,y-1,7,2,dark);rect(x,y-2,1,1,sun)
  }
  for(const [x,y,w] of [[63,94,34],[89,82,42],[120,90,36],[296,87,54],[319,79,31],[348,84,36]])building(x,y,w,sky)
  function pylon(x:number,y:number,s:number){
    for(const side of [-1,1]) {
      line(x,y,x+side*s,111,shadow)
      for(let i=0;i<4;i++){
        const hy=y+7+i*8
        line(x+side*i,hy,x-side*(i+1),hy+8,shadow)
        if(i<2) line(x,hy,x+side*(i+6),hy,shadow)
      }
    }
  }
  pylon(55,68,7);pylon(152,56,8)
  for(const y of [63,71]) for(let x=0;x<207;x++){
    const d=(x-55)/97
    rect(x,y+(d<0?12-d*9:d>1?10*(d-1):12*(1-d)+Math.sin(d*Math.PI)*9),1,1,shadow)
  }
  // Karaganda pithead, two sheaves, braced legs, cables and catwalk.
  for(let i=0;i<2;i++){
    const x=253+i*17
    disk(x,24,11,shadow);disk(x,24,9,leaf);disk(x,24,8,sky)
    for(let j=0;j<8;j++) line(x,24,x+Math.round(8*Math.cos(j*.785)),24+Math.round(8*Math.sin(j*.785)),moss)
    disk(x,24,2,shadow)
  }
  for(let j=0;j<2;j++){
    line(252,13+j*3,162,91+j*3,shadow)
    line(270,13+j*3,332,83+j*3,shadow)
    line(251+j*19,25,248+j*25,110,shadow,4)
    line(251+j*19,30,206+j*105,109,shadow,4)
    line(251+j*19,31,206+j*105,109,moss)
  }
  for(let y=35;y<108;y+=13) {
    line(249,y,273,y,shadow,3)
    line(249,y,273,y+13,shadow,2)
    line(273,y,249,y+13,shadow,2)
    rect(246,y,31,1,leaf)
  }
  rect(240,30,43,7,shadow);rect(240,30,43,1,leaf)
  for(let i=0;i<9;i++)rect(242+i*5,32,2,2,i%3?moss:sun)
  line(240,26,283,26,shadow)
  for(let x=240;x<285;x+=6)rect(x,26,1,5,shadow)
  for(let x=0;x<W;x++) {
    const y=112+Math.floor(3*Math.cos(x/27))+rand(3)
    rect(x,y,1,H-y,shadow)
    if(rand(4)===0)rect(x,y-2,2,2,pine)
  }
  building(234,94,47,shadow);building(278,101,30,shadow)
  line(70,117,235,102,shadow,3)
  line(70,116,235,101,leaf)
  for(let x=110;x<235;x+=9)rect(x,Math.round(116-(x-70)*15/165),2,19,shadow)
  for (let i=0;i<560;i++) rect(rand(W),117+rand(12),rand(3)+1,1,rand(6)?dark:pine)
  // Dither into the text side without gradient filters.
  for(let x=0;x<115;x++)for(let y=0;y<H;y++) if(x<15+rand(100))rect(x,y,1,1,sky)
}
export function City(){
  const ref=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{ if(ref.current) paint(ref.current) },[])
  return <canvas aria-hidden="true" ref={ref} width="384" height="128" className="city" />
}
