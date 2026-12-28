import {createCanvas, loadImage, Path2D, GlobalFonts} from '@napi-rs/canvas'
import {brand, post, video, asset, website} from './project.mjs'
const domain=website ? new URL(website).hostname.replace(/^www\./,'') : ''
const logo = await loadImage(asset(brand.logo))
const avatar = post.avatar ? await loadImage(asset(post.avatar)) : logo
const capture = post.header ? await loadImage(asset(post.header)) : null
if (brand.font && !GlobalFonts.registerFromPath(asset(brand.font),'PostFont')) throw Error('Cannot load brand.font')
const font = `${brand.font ? 'PostFont, ' : ''}"Helvetica Neue", Arial, "DejaVu Sans", sans-serif`
const full = new Path2D('M12 21C8 18 2 14 2 8.5C2 3 8 1 12 5.6C16 1 22 3 22 8.5C22 14 16 18 12 21Z')
const empty = new Path2D('M12 20C8 17 3 13 3 8.5C3 4 8 2 12 6.5C16 2 21 4 21 8.5C21 13 16 17 12 20Z')
const canvas = createCanvas(1080,1080), c = canvas.getContext('2d')
const exposure = createCanvas(1080,1080), mix = exposure.getContext('2d')
const white = '#ffffff', ink = '#141419', gray = '#96969c', pink = '#f91880', green = '#00be80'
const light = color => {
  const [r,g,b] = color.slice(1).match(/../g).map(v=>parseInt(v,16))
  return .213*r+.715*g+.072*b > 150
}
const eye = light(brand.paper) ? ink : white
const {sin,cos,PI} = Math, rad = PI/180
const lerp = (a,b,p) => a+(b-a)*p
const clamp = t => Math.max(0,Math.min(1,t))
const ease = t => t*t*(3-2*t)
const rise = (t,a,b) => ease(clamp((t-a)/(b-a)))
const pulse = (t,a,b,d,e) => rise(t,a,b)*(1-rise(t,d,e))

// Monotone cubic tangents avoid sliding past a landing or pausing at in-betweens.
function track(keys) {
  const slopes = keys.map((row,i) => row.map((v,j) => {
    if (!i || i===keys.length-1) return 0
    const l=keys[i-1], r=keys[i+1], a=(v-l[j])/(row[0]-l[0]), b=(r[j]-v)/(r[0]-row[0])
    return a*b>0 ? 2*a*b/(a+b) : 0
  }))
  return t => {
    let i=0
    while (i<keys.length-2 && t>keys[i+1][0]) i++
    const a=keys[i], b=keys[i+1], d=b[0]-a[0], p=clamp((t-a[0])/d)
    return a.slice(1).map((v,k) => lerp(v,b[k+1],ease(p)) + d*p*(1-p)*((1-p)*slopes[i][k+1]-p*slopes[i+1][k+1]))
  }
}
function at(x,y,angle=0,sx=1,sy=sx) {
  c.save(); c.translate(x,y); c.rotate(angle*rad); c.scale(sx,sy)
}
function fill(p,color) { c.fillStyle=color; c.fill(p) }
function line(p,color,w) { c.lineWidth=w; c.strokeStyle=color; c.stroke(p) }
function path(d) { return new Path2D(d) }
function oval(x,y,rx,ry,color,border,w) {
  const p=new Path2D(); p.ellipse(x,y,rx,ry,0,0,2*PI); fill(p,color); if (border) line(p,border,w)
}
function text(s,x,y,size,color,bold=false,width=Infinity) {
  c.fillStyle=color; c.font=`${bold?700:400} ${size}px ${font}`
  const natural=c.measureText(String(s)).width
  const scale=Math.min(1,width/Math.max(1,natural))
  at(x,y,0,scale); c.fillText(String(s),0,0); c.restore()
  return x+natural*scale
}
function fit(img,x,y,w,h) {
  const k=Math.min(w/img.width,h/img.height)
  c.drawImage(img,x-img.width*k/2,y-img.height*k/2,img.width*k,img.height*k)
}
function count(value,x,y,color,width=60) {
  if(value!=null) text(value,x,y,25,color,false,width)
}
function burst(t,start,duration,x,y,r,color,count,angle=0) {
  const p=(t-start)/duration
  if (p<=0 || p>=1) return
  at(x,y,angle); c.globalAlpha*=1-p*p
  for(let j=0;j<count;j++) {
    c.rotate(2*PI/count)
    const a=r*(1+0.13*sin(j*57))
    line(path(`M${a*(.43+.71*p)} 0 L${a*(.5+.66*(1-(1-p)**3))} 0`),color,1.6-p)
  }
  c.restore()
}
const star=path('M0 -1 Q.09 -.08 1 0 Q.09 .07 0 1 Q-.08 .09 -1 0 Q-.09 -.09 0 -1Z')
function gleam(t,start,x,y,r,color) {
  const p=(t-start)/14
  if(p<=0 || p>=1) return
  at(x,y-6*p,85*p-22,r*sin(PI*p)); fill(star,color); c.restore()
}

// World units are the original square post at 1x. Zoom follows the action, not the plate.
const camera=track([
  [10,540,540,1],[22,540,537,1.1],[36,540,532,1.97],[46,540,559,2.7],
  [54,540,616,3.08],[63,540,704,3.33],[73,540,796,3.55],[83,538,809,3.68],
  [96,533,809,3.58],[107,503,806,3.25],[125,405,818,2.84],[142,381,847,2.98],
  [154,354,877,3.23],[164,336,905,3.55],[182,335,919,4.06],[210,335,923,4.47],
  [232,335,916,4.55],[251,335,889,4.13],[257,341,882,3.91],[263,404,872,3.72],
  [271,525,886,3.67],[281,590,911,4.13],[289,593,905,4.67],[309,590,907,4.88],
  [351,590,910,5.16],[382,591,910,5.07],[395,585,909,4.97],[413,579,904,4.8],
  [427,581,891,4.39],[435,578,850,3.85],[447,569,771,3.04],[460,557,719,2.33],
  [472,545,641,1.85],[485,540,545,1.09],[492,540,540,1],[527,540,540,1]
])
const boost=new Path2D()
boost.roundRect(797,86,126,58,29)
const insights=path('M950 126L970 104 M963 107 A9 9 0 1 0 969 113')
const caption=post.header ? [] : post.caption.split('\n')
const byline=post.handle ? '@'+post.handle.replace(/^@/,'') : domain
function header() {
  if(capture) { fit(capture,540,122.5,1080,245); return }
  at(0,caption.length===2 ? -28 : 0)
  c.save(); c.beginPath(); c.arc(66,122,36,0,PI*2); c.clip()
  c.fillStyle=brand.paper; c.fillRect(30,86,72,72)
  const size=post.avatar?72:50
  fit(avatar,66,122,size,size); c.restore()
  const baseline=byline || post.concept ? 115 : 132
  const end=text(post.author || brand.name,117,baseline,28,white,true,post.concept?620:795)
  if(post.verified) {
    at(end+21,baseline-10); const badge=new Path2D()
    for(let j=0;j<24;j++) {const a=j*PI/12, r=j%2?10:11.9; badge.lineTo(r*cos(a),r*sin(a))}
    badge.closePath(); fill(badge,'#1d9bf0'); line(path('M-4 0 -1 3 5 -3'),'black',2.7); c.restore()
  }
  const right=text(byline,117,150,27,gray,false,post.concept?480:840)
  if(post.concept) {
    text(byline?' · Mock post':'Mock post',right,150,25,gray,false,165)
    fill(boost,white)
    c.textAlign='center'; text('Boost',860,124,25,'black',true,104); c.textAlign='left'
    line(insights,gray,2.6)
  }
  for(let i=0;i<3;i++) oval(1015+9*i,115,2.1,2.1,gray)
  c.restore()
  caption.forEach((s,i)=>text(s,30,213-40*(caption.length-1-i),32,white,false,1010))
}
const bend=track([[69,0],[74,16],[80,6],[87,10],[95,-6],[102,3],[111,-1],[120,0],[430,0],[439,-7],[447,4],[455,-1],[468,0]])
function media(t,zoom) {
  const [bow]=bend(t), border=new Path2D()
  border.moveTo(64,245); border.lineTo(1016,245); border.arcTo(1050,245,1050,279,34)
  border.lineTo(1050,785); border.arcTo(1050,819,1016,819,34)
  border.lineTo(685,819); border.bezierCurveTo(624,819,603,819+bow,540,819+bow)
  border.bezierCurveTo(477,819+bow,456,819,395,819); border.lineTo(64,819)
  border.arcTo(30,819,30,785,34); border.lineTo(30,279); border.arcTo(30,245,64,245,34); border.closePath()
  c.save(); c.clip(border)
  const bg=c.createLinearGradient(0,245,0,819)
  bg.addColorStop(0,brand.color); bg.addColorStop(1,brand.bottom)
  fill(border,bg)
  if(t<52 || t>485) {
    const d=rise(t,22,40)*(1-rise(t,485,506))
    c.globalAlpha=1-d
    c.textAlign='center'
    text(brand.name,540,675+90*d,68,light(brand.bottom)?ink:white,true,920/zoom)
    c.textAlign='left'
  }
  c.restore(); line(border,'#343238',1.25)
}
const labelKick=track([[121,0,0],[128,6,-4],[135,1,-3],[145,7,-9],[154,16,-18],[158,22,-22],[164,-4,6],[174,0,0]])
function metadata(t) {
  const lift=7*pulse(t,159,174,252,266)
  const [dy,angle]=labelKick(t)
  const start=post.date ? text(post.date+(post.views!=null?' · ':''),30,868-lift,26,gray,false,310) : 313
  at(start+56,858+dy-lift,angle)
  if(post.views!=null) {
    const x=text(post.views,-56,10,26,white,true,110)
    text(' Views',x,10,26,gray)
  } else if(!post.date) {
    c.textAlign='center'
    text(domain || brand.name,-34,10,26,white,true,205)
  }
  c.restore()
}
function footer() {
  line(path('M51 937 C31 936 36 915 48 915 H60 C72 915 75 930 63 936 L52 942 Z'),gray,2.8)
  line(path('M891 942V920Q891 916 895 916H909Q913 916 913 920V942L902 935Z M1016 934V940H1039V934 M1028 934V916 M1021 923L1028 916L1035 923'),gray,2.8)
  count(post.replies,82,938,gray); count(post.bookmarks,927,938,gray,72)
  if(post.concept) {
    text('Relevant',30,1000,25,gray,true,105)
    text('View activity',870,1000,25,gray,true,152)
    line(path('M146 990l5 5 5-5 M1035 986l5 5-5 5'),gray,2.6)
  }
  const y=post.concept?1035:994
  line(path(`M30 ${y}H1050`),'#303033',1.4)
}

// Turn the ordinary two bent repost strokes into a pair of circular paddles.
const turbine=track([[157,0,0],[164,.66,25],[171,1,83],[190,1,306],[218,1,852],[246,1,1530],[256,.68,1740],[267,0,1800]])
function repost(t) {
  const [p,turn]=turbine(t), fast=pulse(t,178,213,249,264)
  at(335,930+4*p,turn)
  for(const side of [0,1]) {
    if(side) c.rotate(PI)
    const a=lerp(10,45,p), y=lerp(10,46,p), tip=lerp(-10,-17,p)
    const stroke=new Path2D(); stroke.moveTo(-1,y)
    stroke.bezierCurveTo(-a*(.95-.39*p),y,-a,lerp(10,25,p),-a,lerp(2,0,p))
    stroke.quadraticCurveTo(-a,tip*.5,-a+3*p,tip+3)
    c.lineCap='butt'; line(stroke,green,3.8+12*p)
    const head=path(`M${-a-5.5-8*p} ${tip+5.5+8*p} L${-a+3*p} ${tip} L${-a+5.5+12*p} ${tip+5.5+13*p}`)
    c.lineCap='square'; c.lineJoin='miter'; line(head,green,3.5+10*p)
    c.lineCap=c.lineJoin='round'
  }
  if(fast>0) {
    for(let j=0;j<4;j++) {
      c.rotate(PI/2)
      for(let k=0;k<12;k++) {
        const arc=new Path2D(); arc.arc(0,0,62+j%2*2,k*.084,(k+1)*.084)
        c.globalAlpha=fast*(k+1)*.05; line(arc,green,.4+k*.17)
      }
    }
    c.globalAlpha=1
  }
  if(p>0) for(let i=0;i<23;i++) {
    const a=i*2.4+t*.018, r=p*(27+13*(.5+.5*sin(i*12.35+t*.16))), size=p*(.6+1.55*(.5+.5*sin(i*213)))
    const x=cos(a)*r,y=sin(a)*r; oval(x,y,size,size,'#54e4c233','#a4ffe3',.29); oval(x-.3*size,y-.48*size,.27*size,.2*size,white)
  }
  c.restore()
  count(post.reposts,363+48*p,938+4*p,green,48)
  burst(t,254,15,335,930,55,green,14,15)
}

// Heart center, width, height, and angle. The outline stays attached to the post.
const heart=track([
  [0,619,930,31,29,0],[277,619,930,31,29,0],[281,624,930,24,34,12],[286,619,930,38,31,-11],
  [293,619,930,30,28,3],[300,619,930,31,29,0],[324,619,930,31,29,0],[328,619,928,38,36,-7],
  [333,619,930,30,28,2],[340,619,930,31,29,0],[374,619,930,31,29,0],[382,616,929,40,34,-8],
  [390,614,929,46,28,-6],[395,588,909,51,53,-16],[401,580,916,50,46,-8],
  [410,578,909,53,50,2],[423,579,924,46,44,10],[431,578,924,48,39,-5],
  [440,575,825,49,53,1],[451,574,682,50,46,5],[462,573,657,49,44,-5],
  [471,578,668,47,49,3],[475,583,662,40,56,0],[481,601,782,30,82,3],
  [486,619,930,29,42,0],[489,619,930,44,22,0],[494,619,930,30,32,0],[501,619,930,31,29,0]
])
function tether(t,h) {
  if(t<391 || t>=486) return
  const [x,y,w,height]=h
  at(619,930,0,1.58); c.translate(-12,-12); line(empty,'#64616d',1.7); c.restore()
  const length=rise(930-y,23,190), u=rise(t,393,414)
  const string=new Path2D(); string.moveTo(619,930)
  string.bezierCurveTo(624+5*u,930+(1-length)*11-(930-y)*.33,x-5,y+height*(.24+u*.42)+50*length,x,y+height*.28)
  const g=c.createLinearGradient(x,y,619,930); g.addColorStop(0,pink); g.addColorStop(1,'#f9188066')
  line(string,g,3.4-1.8*length)
}
function drawHeart(t,h) {
  const [x,y,w,height,a]=h
  at(x,y,a,w/19.5,height/18); c.translate(-12,-12); fill(full,pink); c.restore()
  count(post.likes,645+7*pulse(t,374,384,389,396),938,pink,46)
  burst(t,280,13,619,930,30,pink,9); burst(t,391,14,619,930,36,pink,11,14)
  burst(t,486,12,619,930,41,pink,12,8)
  gleam(t,319,635,915,6,pink); gleam(t,324,630,911,3,white)
  gleam(t,399,x+16,y-25,8,white); gleam(t,405,x+22,y-22,4,pink)
}

// Sticker poses: frame, x, y, tilt in degrees, horizontal and vertical scale.
const pose=track([
  [30,540,532,0,1,1],[37,540,536,-5,1.13,.82],[41,540,539,-8,1.17,.74],
  [48,540,500,15,.93,1.08],[54,541,531,32,1,1],[63,543,637,77,1,.99],
  [70,544,767,3,.89,1.2],[73,544,806,-9,1.17,.82],[79,543,795,6,1.03,.97],
  [87,541,798,-9,1.08,.89],[93,538,804,-14,1.17,.76],[99,534,732,41,.93,1.08],
  [107,507,694,178,.91,.93],[115,459,719,278,.94,.94],[124,401,814,354,.93,1.03],
  [128,394,822,364,1.09,.77],[134,385,811,353,.91,.94],[141,376,816,352,.9,.93],
  [153,352,834,343,.92,.98],[157,341,857,350,.81,1.12],[163,331,931,391,.87,.93],
  [167,330,936,436,.77,.78],[180,335,930,541,.77,.79],[210,335,930,1000,.79,.79],
  [240,335,930,1680,.78,.8],[255,338,928,2070,.79,.84],[260,364,906,2148,.79,1.04],
  [266,450,865,2252,.95,.88],[273,545,888,2402,.91,.98],[279,585,927,2491,.9,1],
  [282,591,928,2511,.7,1.05],[288,551,906,2541,1.06,.85],[294,551,920,2545,1.04,.83],
  [299,551,913,2536,1,.94],[307,551,917,2530,.98,.93],[318,551,916,2529,1,.94],
  [326,552,912,2515,.97,1.03],[334,552,916,2527,1,.96],[349,552,914,2529,1,.99],
  [358,551,918,2536,1.04,.91],[365,548,915,2510,1,.96],[375,556,912,2529,1,1],
  [382,553,914,2533,1.04,.97],[390,546,918,2537,1.09,.84],[396,534,903,2507,.99,1.04],
  [402,536,912,2529,1.02,.95],[410,536,906,2517,1,1.03],[422,538,910,2526,1,1],
  [431,537,919,2531,1.12,.78],[440,538,786,2503,.94,1.12],[451,539,646,2505,.99,1.01],
  [460,540,625,2504,1,.99],[469,541,628,2513,1.04,.94],[473,542,630,2520,1.1,.87],
  [478,538,555,2458,.94,1.1],[483,540,520,2287,1,1],[488,540,538,2150,1.14,.81],
  [492,540,531,2164,.97,1.04],[496,540,532,2160,1,1]
])
function actor(t) {
  const [x,y,a,sx,sy]=pose(t), spin=pulse(t,163,177,250,261)
  return [x+10*spin*cos(a*rad),y+spin*(4+10*sin(a*rad)),a,sx,sy]
}
function face(t) {
  const blink = Math.max(...[36,74,93,127,166,282,316,352,443,477,487].map(n=>pulse(t,n-2,n,n+1,n+3)))
  const awake=rise(t,36,53)*(1-rise(t,480,493))
  const look=rise(t,311,324)*(1-rise(t,426,447))
  const dizzy=pulse(t,283,289,305,314)
  const squeeze=Math.max(pulse(t,181,187,246,256),pulse(t,370,375,391,397),pulse(t,427,433,440,444))
  const smile=Math.max(pulse(t,394,398,403,408),pulse(t,413,418,424,429))
  for(const side of [-1,1]) {
    at((8.55+1.6*awake)*side+look*3,-2)
    if(dizzy>.2) {
      const coil=new Path2D()
      for(let i=0;i<=40;i++) {const a=i*.31+t*.22; coil.lineTo(cos(a)*i*.18,sin(a)*i*.18)}
      line(coil,eye,2.1)
    } else if(squeeze>.45) {
      c.scale(side,1); line(path('M4 -4L-4 0 4 4'),eye,3.4)
    } else if(smile>.48 || blink>.77) {
      line(path('M-5 1Q0 -5 5 1'),eye,3)
    } else {
      const r=6+awake*(.65+1.45*pulse(t,320,326,330,338))
      c.scale(1,1-blink*.9); oval(0,0,r,r,eye)
      oval(-side*1.2+look*2.4,1.7-2.9*awake,2.35,2.35,brand.paper)
      if(awake>0) oval(-2,2.5,.85*awake,.85*awake,brand.paper)
    }
    c.restore()
  }
  if(dizzy>.4) line(path('M-4 10 q2 -3 4 0 t4 0'),eye,1.7)
  if(smile>.4) line(path('M-3 8 Q0 12 3 8'),eye,1.8)
}
const sticker=new Path2D()
sticker.roundRect(-29,-29,58,58,brand.round?29:15)
function body(t,b) {
  const [x,y,a,sx,sy]=b
  const lift=pulse(t,32,48,479,496), flying=pulse(t,35,48,117,125)+pulse(t,433,449,483,494)
  if(flying) {
    at(x+6*flying,y+14*flying,a,sx,sy)
    c.globalAlpha=.34*flying; fill(sticker,ink); c.restore()
  }
  at(x,y,a,sx,sy)
  const fold=pulse(t,33,38,39,44), edge=68-fold*51
  if(fold) c.clip(path(`M-60 -60 L${edge-60} -60 L60 ${60-edge} V60 H-60Z`))
  if(lift) line(sticker,white,9*lift)
  line(sticker,ink,2+3*lift); fill(sticker,brand.paper)
  if(brand.mascot) {
    const size=brand.round?40:50
    fit(logo,0,0,size,size)
  } else {
    const k=rise(t,30,46)*(1-rise(t,479,496))
    fit(logo,0,-14*k,lerp(40,27,k),lerp(40,17,k))
    if(k>0) { at(0,5,0,k*.8); face(t); c.restore() }
  }
  if(fold) {
    c.clip(sticker)
    const flap=path(`M${edge-33} -33 Q${edge-34} ${34-edge} 33 ${33-edge}Z`)
    const g=c.createLinearGradient(edge/2,-edge/2,edge/2-12,-edge/2+12)
    g.addColorStop(0,'#fff'); g.addColorStop(1,'#a0a0aa')
    line(flap,'#00000065',1.2); fill(flap,g)
  }
  c.restore()
}
function mitten(x,y,s,side,angle) {
  if(s<=0) return
  at(x,y,angle,s*side,s)
  oval(0,0,7.5,8,white,ink,2.1)
  line(path('M-6 4l2 -1 M-4 6l2 -1'),ink,1.15)
  c.restore()
}
function feet(t,b) {
  const s=Math.max(pulse(t,114,123,155,161),pulse(t,284,294,437,449))
  if(!s) return
  const [x,y,,sx,sy]=b
  for(const side of [-1,1]) {
    at(x+side*15*sx,y+sy*28,side*(9+14*sin(t*.23)),s)
    line(path('M0 -14V0'),ink,10); line(path('M0 -14V0'),white,6)
    oval(0,0,8,7,white,ink,2.4); c.restore()
  }
}
function arm(x,y,X,Y,bow,s) {
  const p=new Path2D(); p.moveTo(x,y); p.quadraticCurveTo((x+X)*.5,(y+Y)*.5+bow,X,Y)
  line(p,ink,14*s); line(p,white,10*s)
}
function hands(t,b,h) {
  const [x,y,a,sx,sy]=b
  const s=Math.max(pulse(t,44,53,94,101),pulse(t,116,122,154,162),pulse(t,255,263,475,480))
  if(!s) return
  const reach=rise(t,357,375)*(1-rise(t,471,477)), edge=pulse(t,65,72,93,98)
  for(const side of [1,-1]) {
    const dx=side*26*sx, dy=17*sy, r=a*rad
    let X=x+dx*cos(r)-dy*sin(r), Y=y+dx*sin(r)+dy*cos(r)
    const rest=rise(t,282,290)
    X=lerp(X,x+side*24,rest); Y=lerp(Y,y+17+1.5*sin(.23*t+side),rest)
    X=lerp(X,x+side*26,edge); Y=lerp(Y,819+bend(t)[0],edge)
    if(reach>0) {
      const [hx,hy,w,height,angle]=h
      X=lerp(X,hx+side*w*.424,reach)
      Y=lerp(Y,hy+.08*height+side*w*.42*sin(angle*rad),reach)
    }
    const ax=x+dx*.78*cos(r)-dy*.84*sin(r), ay=y+dx*.78*sin(r)+dy*.84*cos(r)
    if(side===-1 && reach>0) arm(lerp(ax,x-12,reach),lerp(ay,y+17,reach),X,Y,7+4*sin(t*.12),s)
    else if(reach<.6) arm(ax,ay,X,Y,2,s)
    mitten(X,Y,s,side,reach?side*13:-side*28)
  }
}
function action(t,b,h) {
  const [x,y]=b, reach=rise(t,357,375)*(1-rise(t,471,477))
  if(reach) arm(x+12,y+16,lerp(x+23,h[0]+h[2]*.41,reach),lerp(y+17,h[1]+4,reach),12,1)
  feet(t,b); body(t,b)
  if(t>158 && t<261) repost(t)
  if(t>=357) drawHeart(t,h)
  hands(t,b,h)
  burst(t,71,12,543,823,53,white,10); burst(t,123,12,395,844,57,white,11)
  burst(t,437,13,552,820,57,white,10)
  gleam(t,285,x+16,y-48,8,white); gleam(t,291,x-26,y-39,5,white)
  gleam(t,299,x+2,y-43,5,white); gleam(t,306,x+24,y-34,3,white)
}
function frame(t,plate) {
  const [cx,cy,zoom]=camera(t)
  c.fillStyle='black'; c.fillRect(0,0,1080,1080)
  at(540,540,0,zoom); c.translate(-cx,-cy)
  c.lineCap=c.lineJoin='round'; c.imageSmoothingQuality='high'
  if(cy-540/zoom<245) header()
  media(t,zoom)
  if(cy+540/zoom>=830) metadata(t)
  if(zoom<2.2) footer()
  if(t<=158 || t>=261) repost(t)
  const h=heart(t)
  tether(t,h)
  if(t<357) drawHeart(t,h)
  action(t,actor(t),h)
  if(plate) {
    // Reveal the sticker through the center; on return reverse the aperture.
    const open=t<30 ? rise(t,11,21) : 1-rise(t,496,506)
    const mask=new Path2D()
    mask.roundRect(30,245,1020,574,34)
    mask.moveTo(540+600*open,532)
    mask.arc(540,532,600*open,0,2*PI)
    c.save(); c.clip(mask,'evenodd'); c.drawImage(plate,30,245,1020,574); c.restore()
  }
  c.restore()
}

// Half-frame shutter for fast motion. Never blend across source plate cuts.
export async function renderFrame(n,work) {
  // The cut falls inside the clip: its 32nd frame leads into the first output frame.
  const index=(n+32)%528
  const plate=video && index<53 ? await loadImage(`${work}/${index}.png`) : null
  const samples=n<10 || n>=496 ? 1 : n>=195 && n<=285 ? 10 : n>=300 && n<360 ? 2 : 3
  for(let j=0;j<samples;j++) {
    frame(n+((j+.5)/samples-.5)*.52,plate)
    if(samples>1) {
      mix.globalAlpha=1/(j+1); mix.drawImage(canvas,0,0)
    }
  }
  return (samples===1?canvas:exposure).data()
}
