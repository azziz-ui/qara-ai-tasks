import {useLayoutEffect} from 'react'
import {City} from './City.tsx'

// Keep the original illustration static. Only composite the sky and skyline on scroll.
export function Landscape(){
  useLayoutEffect(()=>{
    const root=document.getElementById('root')!
    const hero=root.querySelector<HTMLElement>('.hero')!
    const reduced=matchMedia('(prefers-reduced-motion: reduce)')
    let frame=0, travel=1
    function render(){
      frame=0
      let fraction=Math.min(1,Math.max(0,scrollY/travel))
      if(reduced.matches)fraction=fraction>.5?1:0
      root.style.setProperty('--dusk',String(fraction))
      root.classList.toggle('night',fraction>=.55)
    }
    function update(){if(!frame)frame=requestAnimationFrame(render)}
    function measure(){travel=Math.max(220,hero.offsetTop+hero.offsetHeight*.93);render()}
    const resize=new ResizeObserver(measure)
    resize.observe(hero)
    measure()
    addEventListener('scroll',update,{passive:true})
    reduced.addEventListener('change',update)
    return ()=>{
      removeEventListener('scroll',update)
      reduced.removeEventListener('change',update)
      resize.disconnect()
      cancelAnimationFrame(frame)
      root.style.removeProperty('--dusk')
      root.classList.remove('night')
    }
  },[])
  return <div aria-hidden="true" className="landscape"><City/></div>
}
