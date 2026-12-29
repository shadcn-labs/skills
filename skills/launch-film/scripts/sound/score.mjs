// Writes the music for one film. Bars are counted from the drop, so that the cuts, which sit on beats, sit on the music.
import {chance} from '../motion.mjs'
import {midi} from './band.mjs'

const SCALES={minor:[0,2,3,5,7,8,10],major:[0,2,4,5,7,9,11],dorian:[0,2,3,5,7,9,10]}
const NUMERALS=['i','ii','iii','iv','v','vi','vii']
const DRUMS={
  four:{kick:'X...X...X...X...',clap:'....x.......x...',hat:'..x...x...x...x.',closed:'og.o.g.xox.o.g.g',shaker:'xx.x.x.xxx.x.x.x',rim:'.g.o.g.x.x.o.g.g'},
  break:{kick:'X......x..X.....',clap:'....x.......x...',hat:'......x.......x.',closed:'x.o.x.o.x.oox.o.',shaker:'g.x.g.x.g.x.g.x.',rim:'...o.....x....o.'},
  half:{kick:'X.........x.....',clap:'........x.......',hat:'..............x.',closed:'x.o.x.o.x.o.x.oo',shaker:'g.g.x.g.g.g.x.g.',rim:'.....o.....o..g.'}
}
const BASS={four:[[0,16]],break:[[0,3],[3,3],[7,2],[10,6]],half:[[0,9],[10,6]]}
const ACCENTS={X:2,x:0,o:-5,g:-9}

export function compose({beat,seconds,drop,ending,hushed,music}) {
  const {key='g',mode='minor',chords=['i','VI','III','VII'],groove='four',seed=1,guitar=groove==='four',chimes=true}=music
  const scale=SCALES[mode],drums=DRUMS[groove]
  if(!scale || !drums) throw Error(`Use mode ${Object.keys(SCALES).join('/')} and groove ${Object.keys(DRUMS).join('/')}`)
  const tonic=midi(key+'4')%12,step=beat/4,bar=beat*4,events=[]
  const play=(name,at,db=0,seconds_=step,pitch)=>{ if(at>-.4 && at<seconds) events.push({name,at:Math.max(0,at),db,seconds:seconds_,pitch}) }
  /** The nth note of a chord, in the octave that starts at `low`. */
  const tone=(degree,n,low)=>{
    const d=degree+[0,2,4,6,8][n],pitch=tonic+scale[d%7]+12*Math.floor(d/7)
    return low+((pitch-low)%12+12)%12
  }
  const degreeOf=numeral=>{
    const d=NUMERALS.indexOf(numeral.toLowerCase())
    if(d<0) throw Error(`Unknown chord ${numeral}`)
    return d
  }
  const quiet=t=>hushed.some(([a,b])=>t>=a-.01 && t<b-.01)
  const chord=(degree,at,length,db=0)=>{
    ;[-8,-8,-7,-12,-13].forEach((level,n)=>{
      play('flute',at,level+db,length,tone(degree,n,58))
      play('pad',at,level+1+db,length,tone(degree,n,62))
    })
  }

  for(let at=0;at<seconds;at+=4) play('room',at,0)
  const before=Math.ceil(drop/bar),after=Math.ceil((ending-drop)/bar)
  // One pattern of picked notes for the whole film: that is its tune.
  const tune=Array.from({length:32},(_,i)=>chance(seed,i,1)<(i%4===0 ? .75 : i%2 ? .34 : .56) ? {n:Math.floor(chance(seed,i,2)*5),high:chance(seed,i,3)<.62,db:-3-6*chance(seed,i,4)} : undefined)
  for(let b=-before;b<after;b++) {
    const start=drop+b*bar,degree=degreeOf(chords[((b%chords.length)+chords.length)%chords.length]),end=Math.min(start+bar,b<0 ? drop : ending)
    if(end<=0) continue
    const from=Math.max(0,start),open=b>=0
    chord(degree,from,end-from,open ? 0 : -3)
    for(let i=0;i<16;i++) {
      const t=start+i*step
      if(t<-.001 || t>=end-.01) continue
      const note=tune[i+16*(((b%2)+2)%2)]
      if(note) play('pluck',t,note.db-(open ? 0 : 4),step*3,tone(degree,note.n,note.high ? 74 : 62))
      const still=quiet(t),last=ending-t<beat*1.02
      if(!open) {
        // Before the drop only the hands on the clock are heard, and they come closer.
        const near=1-(drop-t)/Math.max(drop,.1)
        if(i%2===0) play('closed',t,-12+9*near)
        continue
      }
      for(const [name,line] of Object.entries(drums)) {
        const mark=line[i]
        if(mark==='.' || (still && name!=='closed') || (last && name!=='closed' && name!=='shaker')) continue
        const db=ACCENTS[mark]
        if(name==='clap') { for(const hand of ['palms','clap','tip','slap','tak']) play(hand,t,db);continue }
        if((name==='shaker' || name==='rim') && b<2) continue
        play(name,t,db-(name==='shaker' ? 2 : 0))
        if(name==='kick') play('knock',t,db-6)
      }
      if(guitar && b>1 && !still && [0,3,9,13].includes(i)) for(const n of [0,1,2,4]) play('guitar',t,[-3,-7,-1,-9][[0,3,9,13].indexOf(i)]-n,step,tone(degree,n,60))
      if(guitar && b>1 && !still && [1,2,5,6,10,11,14].includes(i)) for(const n of [0,2]) play('mute',t,0,step,tone(degree,n,60))
      if(chimes && !guitar && (i===6 || (i===14 && b%2))) play('chime',t,-7-(i===14 ? 3 : 0),step*4,tone(degree,i===6 ? 4 : 2,76))
    }
    if(!open) { if(b===-1) play('bass',from,-5,end-from,tone(degree,0,36));continue }
    for(const [s,length] of BASS[groove]) {
      const t=start+s*step
      if(t>=end-.01) continue
      const long=Math.min(length*step,end-t)
      play('sub',t,quiet(t) ? -5 : 0,long,tone(degree,0,24))
      play('bass',t,quiet(t) ? -5 : 0,long,tone(degree,0,36))
    }
  }
  const glissando=(at,down,length,db)=>{
    const notes=Array.from({length:9},(_,i)=>76+[0,2,4,7,9,12,14,16,19][down ? 8-i : i]).map(p=>tone(0,[0,2,4][p%3],p-6))
    notes.forEach((pitch,i)=>play('chime',at+(i/8)**1.15*length,db-i*.7,.5,pitch))
  }
  glissando(drop,true,.16,-6)
  // The logo gets the first chord back and room to ring.
  chord(degreeOf(chords[0]),ending,seconds-ending-.4,1)
  play('kick',ending,2);play('knock',ending,-3)
  play('sub',ending,0,beat*4,tone(0,0,24));play('bass',ending,-1,beat*4,tone(0,0,36))
  glissando(ending+beat*2.5,false,.34,-8)
  return events
}
