import {phone} from './phones.mjs'

export const width=1920,height=1080,fps=30,frames=211
export const poses=[0,2,4,6,8,10,12,14,16,20,23,26,31,35,39,44,49,54,61,67,75,84,92,102,112,124,138,146,150,154,158,168,178,187,194,210]
const paper='#f6f9fa',ink='#0a0c10',white='#ffffff',tau=Math.PI*2
const {sin,cos}=Math
const progress=[0,2,8,17,29,42,57,72,86,99,111,120,126,128].map(x=>x/128)
const sans='"Helvetica Neue",Arial,sans-serif'
const mono='Menlo,Consolas,monospace'

export function createFilm(c,brand,art) {
  const {name,color,domain,features,lines,handle}=brand
  const rgb=color.slice(1).match(/../g).map(v=>parseInt(v,16))
  const contrast=rgb[0]*.213+rgb[1]*.715+rgb[2]*.072>151 ? ink : white
  const tint=k=>`rgb(${rgb.map(v=>Math.round(k<0?v*(1+k):v+(255-v)*k)).join(',')})`
  const hi=tint(.42),deep=tint(-.83)
  const fill=style=>{c.fillStyle=style;c.fill()}
  function rect(x,y,w,h,r,style,border) {
    if(!r && !border) {c.fillStyle=style;c.fillRect(x,y,w,h);return}
    c.beginPath();c.roundRect(x,y,w,h,r);fill(style)
    if(border) {c.strokeStyle=border;c.lineWidth=2;c.stroke()}
  }
  const bg=style=>rect(0,0,width,height,0,style)
  function disc(x,y,r,style) {c.beginPath();c.arc(x,y,r,0,tau);fill(style)}
  function text(s,x,y,size,style=white,weight=400,align='left',max=1800,family=sans) {
    c.font=`${weight||400} ${size}px ${family}`;c.fillStyle=style;c.textAlign=align
    const k=Math.min(1,max/Math.max(1,c.measureText(s).width))
    c.save();c.translate(x,y);c.scale(k,k);c.fillText(s,0,0);c.restore()
  }
  const tools={c,rect,text,disc}
  function logo(style,x=960,y=540,size=134) {
    const img=style===ink ? art.dark : art.light
    const k=size/Math.max(img.width,img.height)
    c.drawImage(img,x-k*img.width/2,y-k*img.height/2,img.width*k,img.height*k)
  }
  function sky() {
    const g=c.createLinearGradient(0,0,0,height)
    for(const [p,v] of [[0,deep],[.18,tint(-.36)],[.43,color],[.59,tint(.25)],[.81,tint(.82)],[1,paper]]) g.addColorStop(p,v)
    bg(g)
  }
  function ui(n) {
    if(n<2) {
      bg(paper)
      for(const d of [-108,108]) {
        rect(960+d,190,1,700,0,'#dce1e7');rect(456,540+d,1008,1,0,'#dce1e7')
      }
      rect(834,414,252,252,68,'#ffffff20','#e1e6eb');rect(852,432,216,216,58,color)
      text(name,794,540,54,ink,600,'right',550)
      features.slice(0,3).forEach((v,i)=>text(v,1124,496+44*i,29,i?'#86888c':ink,i?400:600,'left',440))
    } else if(n<4) sky()
    else if(n<6) {
      bg(paper);rect(830,435,958,210,108,white,'#dce0e5')
      text('Search '+name,1066,544,51,'#83888c',400,'left',494)
      disc(1679,540,78,color);text('↑',1679,528,98,contrast,400,'center')
    } else if(n<8) {
      bg(paper)
      const right=Math.min(536,Math.max(210,name.length*33))
      for(const [i,x] of [430,630,1048+right].entries()) {
        rect(x,478,184,124,24,i===1?color:'#e7ebee')
        text(features[i],x+92,541,32,i===1?contrast:ink,500,'center',158)
      }
      text(name,1041,541,62,ink,600,'left',right-14)
    } else if(n<10) {
      bg(ink);text(name,1058,541,78,white,500,'left',794)
    } else {
      sky();rect(198,432,872,216,46,'#131927')
      ;['⌘','K','+','/'].forEach((v,i)=>{
        rect(241+i*160,474,132,132,20,'#232b37','#2c3543');text(v,307+i*160,541,57,white,500,'center')
      });rect(878,458,164,164,32,color)
    }
  }
  function mesh(n) {
    const electric=n>=33, a=electric?.93:.53
    bg(electric?`rgb(${rgb[0]},${Math.floor(rgb[1]*.55)},${Math.min(255,rgb[2]*1.35)})`:tint(-.6))
    const x=1010+(n%4)*9
    c.save();c.globalAlpha=a
    const g=c.createLinearGradient(x-290,0,x+470,0)
    for(const [p,v] of [[0,'#ffffff00'],[.39,'#ffffff11'],[.4,'#ffffff99'],[.71,'#ffffff32'],[1,'#ffffff00']]) g.addColorStop(p,v)
    bg(g)
    for(let i=0;i<width;i+=5) rect(i,0,2,height,0,`rgba(0,0,25,${.2+.19*sin(i*.175)})`)
    for(let i=0;i<height;i+=6) rect(0,i,width,2,0,`rgba(255,255,255,${.1+.08*cos(i*.139)})`)
    for(let i=0;i<height;i+=45) rect(0,i,width,8,0,'#09123625')
    for(let i=0;i<8200;i++) {
      const y=3*((i*113)%360)
      rect((i*73.7)%width,y,4,2,`rgba(255,255,255,${.13+.12*sin(y*.041)})`)
    }
    c.restore()
  }
  function marquee(n) {
    bg(color);c.font=`900 318px ${sans}`;c.textAlign='center';c.fillStyle=deep
    const phrase=domain.toUpperCase()+'  ',w=c.measureText(phrase).width
    for(const dir of [-1,1]) {
      const offset=dir*22*(n<16?n-14:n-133)
      for(let x=960+offset-w*Math.ceil(1300/w);x<width+w;x+=w) c.fillText(phrase,x,dir<0?46:1034)
    }
  }
  function scan(n) {
    bg('#000');const fade=c.createLinearGradient(0,0,width,0)
    fade.addColorStop(0,'#363636');fade.addColorStop(.5,'#ababab');fade.addColorStop(1,'#333')
    c.lineWidth=2.4;c.strokeStyle=fade
    for(let y=-620;y<621;y+=27+(n-16)*.21) {
      c.beginPath();c.moveTo(0,540+y*.885);c.quadraticCurveTo(960,540+1.115*y,1920,540+y*.885);c.stroke()
    }
  }
  function featureList() {
    bg(color)
    features.forEach((s,i)=>{
      const row=i<4?i-4:i-3
      c.globalAlpha=1-(Math.abs(row)-1)*.217
      text(s,897,540+row*119,80,contrast,500,'left',894)
    });c.globalAlpha=1
  }
  function sprite(x,y,index,size,angle) {
    c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size)
    const [lobes,amount]=[[4,.10],[7,.09],[5,.25],[3,.17],[4,.13],[3,.08],[2,.15],[6,.05],[10,.1]][index%9]
    c.beginPath()
    for(let i=0;i<120;i++) {
      const a=tau*i/120,r=77*(1+amount*cos(lobes*(a+Math.PI/2)))
      c.lineTo(r*cos(a),r*sin(a))
    }
    fill(tint(.13));for(const dx of [-14,14]) rect(dx-7,-15,14,30,7,white)
    c.restore()
  }
  function orbit(n) {
    bg(ink)
    for(let i=0;i<9;i++) {
      const a=(i-1)*tau/9-Math.PI/2+(n-48)*.045
      sprite(960+576*cos(a),540+360*sin(a),i,1,-.07+.02*(n-48))
    }
  }
  function terminal(n) {
    bg('#030818');const haze=c.createRadialGradient(780,270,0,900,520,1030)
    haze.addColorStop(0,tint(-.61));haze.addColorStop(1,'#020617');bg(haze)
    c.save();c.translate(188,38+(n-52)*18);c.transform(1,-.149,-.16,1,0,0)
    const code=['> '+domain,`Loading ${features[0]}... [OK]`,`Starting ${features[1]}...`]
    code.forEach((v,i)=>text(i===2?v.slice(0,(n-51)*3):v,0,i*82-50,64,hi,600,'left',1360,mono))
    text('↖',345,80,110,'#a9caff',700);c.restore()
    for(let y=0;y<1080;y+=5) rect(0,y,width,2,0,'#0004')
  }
  function menu() {
    bg('#1c1c1e');rect(849,433,1000,214,38,'#252527')
    const labels=[features[0],features[1],name,features[2],features[3]]
    labels.forEach((s,i)=>{
      const y=540+(i-2)*212
      if(i!==2) sprite(960,y,[5,7,0,0,8][i],.74,0)
      text(s,1074,y-23,49,white,500,'left',736)
      text(i===2?domain:features[i<2?i+4:i+3],1074,y+36,39,'#a2a2a9',400,'left',736)
    })
  }
  function bio() {
    bg('#0d1013')
    for(let y=0;y<height;y+=19) for(let x=0;x<width;x+=19) {
      const k=sin(x*.071)*cos(y*.072)+.3*sin(.03*x+y*.021)
      rect(x,y,13,13,0,k>.3?'#171a1c':k<-.35?'#101416':'#131618')
    }
    text(name,1080,541,110,white,600,'left',786)
    lines.forEach((s,i)=>text(s,894,743+i*105,64,'#eef1f2',400,'left',998))
  }
  function scramble(n) {
    const early=n<153,beat=n-146
    bg(early?color:'#000')
    const source=(features.join(' ◇ ')+ '  '+domain+' / '+lines.join(' ')).toLowerCase()
    let state=early ? 489 : 73+Math.floor(beat/2)
    const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
    for(let row=0;row<7;row++) {
      const y=row*(early?198:149)-(early?48:0)
      for(let x=-52;x<width;) {
        const w=Math.floor(61+rand()**3*560),h=early?197:147
        const tone=rand(),glyph=source[Math.floor(rand()*source.length)]
        if(early) {
          rect(x,y,w,h,0,tone<Math.min(.78,.28+beat*.1)?'#929292':color,ink)
          text(glyph,x+w*.5,y+h*.49,156,'#040508',400,'center',w-3)
        } else {
          const blue=n>=157 && x<(n-156)*240+sin(row*13)*490
          const plate=blue ? color : tone>.88?'#737373':tone>.72?'#1a1a1a':'#000'
          rect(x,y,w,h,0,plate)
          if(tone>.45 || blue) {
            const start=beat*2+row*8
            for(let k=0;k<w-32;k+=84) {
              if(rand()<.45) continue
              text(source[(start+Math.floor((x+k+60)/84))%source.length],x+k+6,y+76,116,blue||tone>.72?'#050609':'#bdbdbd',400,'left',82)
            }
          }
        }
        x+=w
      }
    }
  }
  function close(n) {
    bg(ink)
    const p=progress[Math.max(0,Math.min(n-181,progress.length-1))]
    c.font=`500 92px ${sans}`
    const measure=c.measureText(name).width,wordWidth=Math.min(measure,1170)
    const x=960-p*(wordWidth+28)*.5
    logo(white,x)
    if(!p) return
    c.save();c.beginPath();c.rect(x+93,406,(wordWidth+10)*p,268);c.clip()
    text(name,x+95,543,92,white,500,'left',wordWidth);c.restore()
  }
  return n=>{
    c.textBaseline='middle'
    if(n>=177) return close(n)
    let mark=white
    if(n<12) {ui(n);if(n>=4 && n<8) mark=ink;else if(n<2 || n>=10) mark=contrast}
    else if(n<14 || n>=33 && n<37) mesh(n)
    else if(n<16 || n>=133 && n<146) {marquee(n);mark=contrast}
    else if(n<19) scan(n)
    else if(n<33) {
      const i=n<22?0:n<25?1:n<29?2:3
      bg([color,ink,paper,color][i]);mark=[contrast,white,ink,contrast][i]
      text(features[i],1057,540,82,mark,500,'left',804)
    } else if(n<42 || n>=98 && n<109) {
      const t=n<42?n-37:n-98
      c.drawImage(n<42?art.winter:art.cloud,-8-5*t,-5-t,1936+6*t,1090+3.375*t)
    } else if(n<47 || n>=161) {featureList();mark=contrast}
    else if(n<52) orbit(n)
    else if(n<58) terminal(n)
    else if(n<65) menu()
    else if(n<72) {bg(color);mark=contrast;text('r/'+handle,1053,541,76,mark,500,'left',806)}
    else if(n<89 || n>=109 && n<120) {phone(tools,n,brand,art.winter);mark=ink}
    else if(n<98) sky()
    else if(n<133) bio()
    else scramble(n)
    c.save();c.shadowColor=mark===white?'#0007':'#fff5';c.shadowBlur=10
    logo(mark);c.restore()
  }
}
