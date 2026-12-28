import React, {useLayoutEffect, useMemo, useRef} from 'react'
import {Composition, Html5Audio, registerRoot, staticFile, useCurrentFrame, useDelayRender} from 'remotion'
import {createFilm, plateIndex} from './film.mjs'

function createCanvas(width,height) {
  return Object.assign(document.createElement('canvas'),{width,height})
}
async function loadImage(file) {
  if(!file) return undefined
  const image=new Image()
  image.src=staticFile(file)
  await image.decode()
  return image
}
async function prepare(brand,post,website) {
  if(brand.font) {
    const face=new FontFace('PostFont',`url("${staticFile(brand.font)}")`)
    document.fonts.add(await face.load())
  }
  const [logo,avatar,capture]=await Promise.all([brand.logo,post.avatar,post.header].map(loadImage))
  return createFilm({brand,post,website},{createCanvas,Path2D,logo,avatar,capture})
}

function PostJump({brand,post,website,plates,sound}) {
  const frame=useCurrentFrame()
  const canvas=useRef(null)
  const {delayRender,continueRender,cancelRender}=useDelayRender()
  const film=useMemo(()=>prepare(brand,post,website),[brand,post,website])
  useLayoutEffect(()=>{
    const handle=delayRender(`Painting frame ${frame}`)
    const index=plateIndex(frame,plates)
    let active=true
    Promise.all([film,index===null ? null : loadImage(`${index}.png`)]).then(([draw,plate])=>{
      if(!active) return
      canvas.current.getContext('2d').drawImage(draw(frame,plate),0,0)
      active=false
      continueRender(handle)
    }).catch(error=>{if(active) cancelRender(error)})
    return ()=>{
      if(active) continueRender(handle)
      active=false
    }
  },[frame,film,plates,delayRender,continueRender,cancelRender])
  return <>
    <canvas ref={canvas} width={1080} height={1080}/>
    {sound && <Html5Audio src={staticFile(sound)}/>}
  </>
}

function Root() {
  return <Composition id="PostJump" component={PostJump} durationInFrames={528} fps={60} width={1080} height={1080}/>
}
registerRoot(Root)
