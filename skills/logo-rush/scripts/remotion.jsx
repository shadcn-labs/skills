import React,{useLayoutEffect,useRef} from 'react'
import {Composition,Html5Audio,registerRoot,staticFile,useCurrentFrame,useDelayRender} from 'remotion'
import {createFilm,width,height,frames,fps} from './film.mjs'

async function load(file) {
  const image=new Image()
  image.src=staticFile(file)
  await image.decode()
  return image
}

function LogoRush({brand,sound}) {
  const target=useRef(null)
  const film=useRef(null)
  const frame=useCurrentFrame()
  const {delayRender,continueRender,cancelRender}=useDelayRender()
  useLayoutEffect(()=>{
    const handle=delayRender('Prepare brand artwork')
    let active=true
    if(!film.current || film.current.brand!==brand) {
      const pending=Promise.all(['light.png','dark.png','cloud.jpg','winter.jpg'].map(load))
        .then(([light,dark,cloud,winter])=>createFilm(target.current.getContext('2d'),brand,{light,dark,cloud,winter}))
      film.current={brand,pending}
    }
    film.current.pending.then(draw=>{
      if(!active) return
      draw(frame)
      active=false
      continueRender(handle)
    }).catch(error=>{if(active) cancelRender(error)})
    return ()=>{if(active) continueRender(handle);active=false}
  },[brand,frame,delayRender,continueRender,cancelRender])
  return <>
    <canvas ref={target} width={width} height={height}/>
    {sound && <Html5Audio src={staticFile(sound)}/>}
  </>
}
function Root() {
  return <Composition id="LogoRush" component={LogoRush} width={width} height={height} fps={fps} durationInFrames={frames}/>
}
registerRoot(Root)
