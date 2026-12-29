// Every sound effect by name, and the final mix. The recipes and recordings come from muse-film (code MIT, audio CC0).
import {join} from 'node:path'
import {chance} from '../motion.mjs'
import {perform} from './band.mjs'
import {decibels,decode,RATE,silence} from './clip.mjs'
import {attack,bend,fade,highpass,limit,loudness,lowpass,mix,pass,peak,repitch,reverb,ride,scale} from './dsp.mjs'
import {compose} from './score.mjs'

const FOLDER=join(import.meta.dirname,'..','audio')
const TAKES={
  pop:{file:'mouth-plop',takes:[0],length:.09,tone:700},
  air:{file:'wind-gust',takes:[2.4],length:1.2,fadeIn:.02,fadeOut:.06},
  bead:{file:'wood-block',takes:[0,1,2],length:.08,highpass:200},
  drip:{file:'water-droplet',takes:[0,1,2],length:.1,highpass:300},
  plip:{file:'water-drip',takes:[0,1,2,3,4],length:.12},
  speck:{file:'glass-beads',takes:[0],length:.05,highpass:600},
  jingle:{file:'glass-beads',takes:[0],length:.2,fadeOut:.12,lowpass:9000},
  down:{file:'mouse-click',takes:[0],length:.05,highpass:120},
  key:{file:'laptop-keys',takes:[0,.2,.4,.6,.8,1,1.2,1.4],length:.07,highpass:100},
  card:{file:'playing-card',takes:[0,1],length:.08,highpass:200},
  riffle:{file:'card-riffle',takes:[0],length:.5,fadeIn:.05,fadeOut:.15,highpass:300},
  tick:{file:'toy-ratchet',takes:[0],length:.03,highpass:800,lowpass:9000},
  cog:{file:'toy-ratchet',takes:[0],length:.05,highpass:400},
  snap:{file:'light-switch',takes:[0],length:.06,highpass:300}
}
// One pair of lips, dragged down in pitch a little differently for each ear: [seconds, hertz].
const both=line=>({left:line,right:line})
const POK={left:[[0,700],[.007,560],[.013,400],[.018,230],[.023,160],[.032,95],[.07,60]],right:[[0,1150],[.006,780],[.013,430],[.017,260],[.022,175],[.03,120],[.04,85],[.07,60]],
  level:[[0,-16],[.005,-7.5],[.01,-2],[.013,0],[.017,-1],[.024,-6.5],[.034,-14],[.05,-19],[.07,-30]],seconds:.075}
const BUP={left:[[0,650],[.007,480],[.015,310],[.022,235],[.03,160],[.042,105],[.054,150],[.066,140],[.095,60]],right:[[0,850],[.007,600],[.015,320],[.021,210],[.031,145],[.044,105],[.054,160],[.066,145],[.095,60]],
  level:[[0,-16],[.007,-6.5],[.013,-1],[.016,0],[.022,-1],[.027,-5],[.032,-11],[.044,-15],[.056,-9],[.066,-11],[.095,-28]],seconds:.1}
const GULP={...both([[0,370],[.008,285],[.018,215],[.03,165]]),level:[[0,-6],[.003,0],[.012,-1],[.02,-7],[.03,-18]],seconds:.034}
const FLOOR={...both([[0,62],[.03,52],[.07,47],[.14,44]]),level:[[0,-10],[.01,0],[.04,0],[.06,-7],[.09,-14],[.14,-24]],seconds:.14}
const TAP={...both([[0,490],[.003,345],[.007,240],[.011,170],[.016,125],[.025,102],[.05,90]]),level:[[0,-3],[.007,0],[.012,-1],[.02,-5],[.032,-11],[.05,-20]],seconds:.052}
// Something that flies past, for each ear: [seconds from the cue, dB, hertz].
const SWOOP={hiss:-28,left:[[-.13,-14,705],[-.09,-9,615],[-.05,-6,550],[-.03,-4,515],[-.01,0,530],[.01,0,485],[.03,-9,440],[.05,-10,405],[.08,-18,385],[.12,-24,365],[.19,-34,330]],
  right:[[-.13,-30,705],[-.09,-20,660],[-.05,-18,615],[-.03,-14,570],[-.01,-11,515],[.01,-6,460],[.03,-5,395],[.05,-5,340],[.09,-8,310],[.11,-13,315],[.13,-14,290],[.19,-30,265]]}
const SWEEP={hiss:-17,left:[[-.24,-17,720],[-.14,-12,1100],[-.1,-9,1080],[-.08,-5,1120],[-.04,-3,1060],[-.02,-1,1020],[0,0,990],[.02,-10,850],[.04,-12,800],[.1,-22,700],[.18,-32,600]],
  right:[[-.24,-24,720],[-.14,-20,900],[-.06,-16,800],[-.04,-11,760],[-.02,-8,960],[0,-1,985],[.02,-2,840],[.04,-1,730],[.06,-6,670],[.08,-7,660],[.1,-9,640],[.18,-16,590]]}
const FLICK={hiss:-10,left:[[-.05,-16,3400],[-.02,-3,3050],[0,-2,2600],[.02,-1,2150],[.04,-5,1650],[.06,-8,1250],[.09,-18,950]],
  right:[[-.05,-14,3400],[-.02,0,3050],[0,-1,2750],[.02,-1,2000],[.04,-6,1500],[.06,-12,1200],[.09,-22,950]]}

const hit=(sound,at,level,more={})=>({sound,at,level,...more})
/** What a cue is made of: (time, dB, pan, a number that differs from cue to cue). */
const CUES={
  pok:[-5,(t,l)=>[hit('pop',t-.01,l,{line:POK,pan:.3}),hit('pop',t-.002,l-9.5,{line:GULP,pan:.2}),hit('pop',t-.002,l-11,{line:FLOOR})]],
  bup:[-5,(t,l)=>[hit('pop',t-.0125,l,{line:BUP,pan:-.3}),hit('pop',t-.005,l-10,{line:GULP,pan:-.2}),hit('pop',t,l-10,{line:FLOOR})]],
  tap:[-14,(t,l,pan)=>[hit('pop',t-.01,l,{line:TAP,pan})]],
  sweep:[-18,(t,l)=>[hit('air',t,l,{air:SWEEP})]],
  swoop:[-16,(t,l)=>[hit('air',t,l,{air:SWOOP})]],
  flick:[-21,(t,l)=>[hit('air',t,l,{air:FLICK})]],
  spring:[-19,(t,l)=>[hit('air',t,l,{air:FLICK}),hit('jingle',t+.01,l,{pan:-.2}),
    ...Array.from({length:22},(_,i)=>hit('tick',t+.02+.72*(i/22)**1.3,l+4-i*.75,{pitch:-5-i*.12,pan:.25-i*.03,lowpass:i<12 ? 4500 : 2600}))]],
  cards:[-23,(t,l)=>[hit('riffle',t,l-4,{length:.4,lowpass:6000}),...Array.from({length:7},(_,i)=>hit('card',t+.03+i*.055,l+(i%3),{take:i,pitch:(i*5)%7-3,pan:i%2 ? .45 : -.45}))]],
  card:[-20,(t,l,pan,n)=>[hit('card',t,l,{take:n,pitch:n%5-2,pan})]],
  click:[-20,(t,l)=>[hit('down',t,l),hit('pop',t-.005,l+2,{line:TAP})]],
  key:[-28,(t,l,pan,n)=>[hit('key',t,l,{take:n,pan:pan*.6,pitch:n%3-1})]],
  tick:[-23,(t,l,pan,n)=>[hit('tick',t,l,{pitch:n%4-2,pan:pan*.5})]],
  cog:[-18,(t,l,pan)=>[hit('cog',t,l,{pitch:-1,pan})]],
  drip:[-20,(t,l,pan,n)=>[hit('drip',t,l,{take:n,pitch:3+n%4,pan}),hit('plip',t+.012,l-5,{take:n,pitch:6,pan:-pan})]],
  bead:[-20,(t,l,pan,n)=>[hit('bead',t,l,{take:n,pitch:n%5,pan})]],
  snap:[-17,(t,l)=>[hit('snap',t,l),hit('speck',t+.004,l-4)]]
}

const PRE=.004
function take({sound,take:index=0,length,pitch=0,line,air,lowpass:duller}) {
  const {file,takes,tone,length:usual,highpass:low,lowpass:high,fadeIn=.001,fadeOut=1}=TAKES[sound]
  const seconds=air ? Math.max(air.left.at(-1)[0],air.right.at(-1)[0])-air.left[0][0] : length ?? usual
  const from=Math.max(0,takes[index%takes.length]-PRE),clip=decode(join(FOLDER,'effects',file+'.ogg'),{from,to:from+seconds+PRE})
  if(low) highpass(clip,low)
  if(high) lowpass(clip,high)
  if(duller) lowpass(clip,duller)
  if(air) pass(clip,[air.left,air.right],air.hiss)
  fade(clip,fadeIn,Math.min(fadeOut,seconds/3))
  if(!line) return repitch(clip,pitch)
  const start=attack(clip),speed=curve=>curve.map(([t,hz])=>[t,hz/tone])
  const bent=bend({left:clip.left.subarray(start),right:clip.right.subarray(start)},[speed(line.left),speed(line.right)],line.seconds)
  ride(bent,line.level)
  fade(bent,.0005,line.seconds/3)
  return bent
}

function effects(cues,samples) {
  const bus=silence(samples)
  cues.forEach(({sound,at,level},n)=>{
    const recipe=CUES[sound]
    if(!recipe) throw Error(`Unknown sound "${sound}". Use ${Object.keys(CUES).join(', ')}`)
    for(const part of recipe[1](at,level ?? recipe[0],(chance(n,5)-.5)*1.1,n)) {
      const clip=take(part),{line,air,sound:name}=part
      const landing=line ? 0 : air ? Math.round((PRE-air.left[0][0])*RATE) : name==='riffle' ? 0 : attack(clip)
      mix(bus,clip,Math.round(part.at*RATE)-landing,decibels(part.level)/peak(clip),part.pan ?? 0)
    }
  })
  mix(bus,reverb(bus,{seconds:.35,damping:5000}),0,decibels(-22))
  return bus
}

const LOUDNESS=-15.5,CEILING=-1.5
/** How loud each part of the band stands against the effects, in dB. */
const BAND={drums:13.5,bass:8,chords:14.5}
/** The finished soundtrack. `track` is a file that takes the place of the generated music. */
export function soundtrack(film,{track}={}) {
  const samples=Math.round(film.seconds*RATE),master=effects(film.cues,samples)
  if(track) mix(master,decode(track),0,decibels(-4))
  else for(const [name,stem] of Object.entries(perform(compose(film),samples))) mix(master,stem,0,decibels(BAND[name]))
  // Bring it up in two passes: the limiter takes a little of the loudness back.
  for(let i=0;i<2;i++) {
    scale(master,decibels(Math.min(18,LOUDNESS-loudness(master))))
    limit(master,decibels(CEILING))
  }
  fade(master,.005,Math.min(1.6,film.seconds/8))
  return {clip:master,loudness:loudness(master),peak:20*Math.log10(peak(master))}
}
