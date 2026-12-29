// The band and how it plays. Instruments, levels and sampler are adapted from muse-film (MIT); the recordings are CC0,
// see ../audio/CREDITS.md. An event is {name, at, seconds, pitch, db}: strokes have no pitch.
import {join} from 'node:path'
import {chance} from '../motion.mjs'
import {decibels,decode,excerpt,RATE,silence} from './clip.mjs'
import {attack,bell,bend,fade,highpass,highshelf,lowpass,mix,pump,repitch,reverb,ride} from './dsp.mjs'

const FOLDER=join(import.meta.dirname,'..','audio','instruments')
const MOOG=['c1','f1','as1','ds2','gs2'],GUITAR=['e3','fs3','as3','d4','fs4','a4','cs5','f5','a5']
const BAND={
  // Starts three octaves up, lightly, and has landed within a twentieth of a second.
  kick:{group:'drums',strokes:[1],level:-13.4,attack:.011,glide:[[0,3.6],[.01,2.6],[.02,1.75],[.032,1.25],[.051,.95],[.087,.78],[.145,.69]],weight:[[0,-5],[.013,-5],[.024,0]]},
  knock:{group:'drums',strokes:[1],level:-11,highpass:330,tune:2,ring:.02},
  tak:{group:'drums',folder:'knock',strokes:[1],level:-14,ring:.02},
  slap:{group:'drums',strokes:[2],level:-17,tune:7,ring:.025},
  palms:{group:'drums',strokes:[1],level:-24.5,tune:-4,ring:.05},
  clap:{group:'drums',strokes:[1,2,3,4],level:-27,highpass:700,ring:.065,wide:25,width:.8,hall:-10},
  tip:{group:'drums',strokes:[1],level:-23,tune:-2,ring:.14},
  hat:{group:'drums',strokes:[3],level:-21,tune:2},
  closed:{group:'drums',folder:'hat',strokes:[1,2,3],level:-27.5,highpass:5000,pan:-.15,hall:-8},
  shaker:{group:'drums',strokes:[1,2,3,4,5,6,7,8],level:-25,highpass:3500,pan:.25,hall:-8},
  rim:{group:'drums',strokes:[1,2],level:-23,highpass:400,pan:.2,hall:-10},
  sub:{group:'bass',folder:'bass',notes:MOOG,level:-10.5,lowpass:60,attack:.02,release:.06,pump:24},
  bass:{group:'bass',notes:MOOG,level:-12,lowpass:220,highpass:60,attack:.012,release:.06,pump:18},
  room:{group:'chords',strokes:[1,2],level:-14.5,highpass:300,lowpass:9000,bright:[1000,4],wide:0,width:1},
  flute:{group:'chords',notes:['d3','fs3','as3','d4','fs4','as4','d5'],level:-14.4,lowpass:2600,bright:[260,-3],bell:[880,-5],attack:.03,release:.25,wide:3,width:1,pump:4,hall:-12},
  pad:{group:'chords',notes:['c3','fs3','c4','fs4','c5','fs5'],level:-18.5,highpass:850,lowpass:9000,bright:[2000,2],attack:.05,release:.3,wide:9,width:1,pump:3,hall:-9},
  pluck:{group:'chords',notes:['cs3','e3','g3','as3','cs4','e4','g4','as4','cs5','e5','g5'],level:-34,highpass:160,bright:[1500,6],release:.12,wide:4,width:.7,pump:2,hall:-10},
  guitar:{group:'chords',notes:GUITAR,level:-28.5,highpass:330,bright:[1100,11],ring:.19,strum:.01,hall:-8},
  mute:{group:'chords',folder:'guitar',notes:GUITAR,level:-37,highpass:330,bright:[1100,11],ring:.12,strum:.014,wide:6,width:.45,hall:-8},
  chime:{group:'chords',notes:['e4','gs4','c5','e5','fs5','gs5','c6','e6'],level:-21,highpass:300,ring:.5,wide:5,width:.4,hall:-5}
}
const NAMES={c:0,d:2,e:4,f:5,g:7,a:9,b:11}
export const midi=note=>12*(+note.at(-1)+1)+NAMES[note[0]]+(note[1]==='s' ? 1 : 0)

const tapes=new Map()
function recording(name,file) {
  const key=`${name}/${file}`
  if(!tapes.has(key)) {
    const {folder=name,lowpass:above,highpass:below,bright}=BAND[name],clip=decode(join(FOLDER,folder,file+'.ogg'))
    if(above) lowpass(clip,above)
    if(below) highpass(clip,below)
    if(bright) highshelf(clip,...bright)
    tapes.set(key,clip)
  }
  return tapes.get(key)
}

const voices=new Map()
function voice(name,{pitch,seconds},turn,cents) {
  const {notes,strokes,tune=0,ring,glide,weight,attack:into=0,release=.02}=BAND[name]
  const stroke=strokes?.[turn%strokes.length],key=[name,pitch??stroke,ring ? '' : seconds?.toFixed(3),cents].join()
  if(voices.has(key)) return voices.get(key)
  let clip
  if(strokes) {
    const tape=recording(name,stroke)
    if(glide) {
      clip=bend(tape,[glide,glide],tape.left.length/RATE)
      fade(clip,into,0)
      ride(clip,weight)
    } else {
      clip=repitch(excerpt(tape,0,ring ? attack(tape)+Math.round(ring*RATE) : tape.left.length),tune+cents/100)
      if(ring) fade(clip,0,ring*.7)
    }
  } else {
    const root=notes.reduce((best,n)=>Math.abs(midi(n)-pitch)<Math.abs(midi(best)-pitch) ? n : best)
    const tape=repitch(recording(name,root),pitch-midi(root)+cents/100)
    clip=excerpt(tape,0,Math.min(tape.left.length,Math.round((ring ?? seconds+release)*RATE)))
    fade(clip,into,ring ? ring*.6 : release)
  }
  voices.set(key,clip)
  return clip
}

const HALL={seconds:1.3,damping:4200}
/** Plays the events and returns one clip for drums, bass and chords. */
export function perform(events,samples) {
  const groups=['drums','bass','chords'],stems=Object.fromEntries(groups.map(g=>[g,silence(samples)])),halls=Object.fromEntries(groups.map(g=>[g,silence(samples)]))
  const kicks=events.filter(e=>e.name==='kick').map(e=>e.at).sort((a,b)=>a-b)
  for(const [index,[name,make]] of Object.entries(BAND).entries()) {
    const own=events.filter(e=>e.name===name)
    if(!own.length) continue
    const tape=silence(samples),{group,level,hall,pump:depth,bell:overtone,wide,width=1,pan=0,strum=0,strokes}=make
    let turn=0,string=0
    own.forEach((event,i)=>{
      string=own[i-1]?.at===event.at ? string+1 : 0
      // The kick is a machine; everyone else strays a little.
      const stray=name==='kick' ? 0 : (chance(index,i,1)-.5)*.004,db=event.db+(name==='kick' ? 0 : (chance(index,i,2)-.5)*1.4)
      const lay=(cents,late,side)=>{
        const clip=voice(name,event,turn++,cents)
        mix(tape,clip,Math.round((event.at+stray+string*strum+late)*RATE)-(strokes ? attack(clip) : 0),decibels(db),side)
      }
      if(wide===undefined) lay(0,0,pan)
      else { lay(-wide,0,-width);lay(wide,strokes ? .003 : .011,width) }
    })
    if(overtone) bell(tape,...overtone)
    if(depth && kicks.length) pump(tape,kicks,depth)
    mix(stems[group],tape,0,decibels(level))
    if(hall!==undefined) mix(halls[group],tape,0,decibels(level+hall))
  }
  for(const g of ['drums','chords']) mix(stems[g],reverb(halls[g],HALL),0)
  return stems
}
