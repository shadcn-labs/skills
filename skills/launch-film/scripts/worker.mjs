// Paints the frames it is sent and hands back raw pixels.
import {createCanvas} from '@napi-rs/canvas'
import {parentPort,workerData} from 'node:worker_threads'
import {openFilm} from './film.mjs'
import {H,Stage,W} from './stage.mjs'

const {brief,root,scale}=workerData
const canvas=createCanvas(Math.round(W*scale),Math.round(H*scale)),ctx=canvas.getContext('2d')
ctx.scale(scale,scale)
const stage=new Stage(ctx),film=await openFilm(brief,root)
parentPort.on('message',async frame=>{
  await film.paint(stage,frame)
  const pixels=Uint8Array.from(canvas.data())
  parentPort.postMessage({frame,pixels},[pixels.buffer])
})
