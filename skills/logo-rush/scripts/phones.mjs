// All three profile pictures share the same screen-space center, not the phone center.
export function phone({c,rect,text,disc},n,brand,winter) {
  const {name,features,domain,description,color,lines,handle}=brand
  const light=n<80, forum=n>=80 && n<89
  const [x,y,w]=light?[832,165,994]:forum?[830,201,972]:[789,39,896]
  const fg=light?'#10141b':'#fff', muted=light?'#606268':'#a2a7af', bg=light?'#fff':forum?'#171b21':'#000'
  rect(0,0,1920,1080,0,light?'#e6ecf3':forum?color:'#080a0a')
  const steel=c.createLinearGradient(x,0,x+w,0)
  for(const [p,v] of [[0,'#cacdd0'],[.01,'#343535'],[.11,'#efefed'],[.25,'#63615e'],[.8,'#111'],[.91,'#eee'],[.99,'#444'],[1,'#ddd']]) steel.addColorStop(p,v)
  for(const [d,h] of [[204,54],[295,97],[422,97]]) rect(x-5,y+d,12,h,6,steel)
  rect(x,y,w,2010,164,steel);rect(x+4,y+4,w-8,2000,160,'#040404')
  c.save();c.beginPath();c.roundRect(x+18,y+18,w-36,1960,146);c.clip()
  rect(x,y,w,1900,0,bg)
  text('9:41',x+158,y+64,25,fg,700)
  rect(x+w/2-91,y+36,182,52,26,'#000');disc(x+w/2+64,y+62,10,'#0b0c13');disc(x+w/2+61,y+60,4,'#101629')
  for(let i=0;i<4;i++) rect(x+w-258+i*8,y+72-5-i*4,6,5+i*4,2,fg)
  for(let i=0;i<3;i++) {
    c.beginPath();c.arc(x+w-202,y+72,3+6*i,-2.36,-.78);c.strokeStyle=fg;c.lineWidth=3.5;c.stroke()
  }
  rect(x+w-175,y+56,36,16,4,bg,fg);rect(x+w-172,y+59,30,10,2,fg);rect(x+w-137,y+61,3,6,1,fg)
  const button=(label,l,t,width,fill,ink,edge)=>{
    rect(l,t,width,50,25,fill,edge);text(label,l+width/2,t+26,19,ink,600,'center',width-18)
  }
  const body=(copy,l,t,max,size=22)=>{
    c.font=`400 ${size}px Arial, sans-serif`
    let row=''
    for(const word of copy.split(/\s+/)) {
      if(row && c.measureText(row+' '+word).width>max) {text(row,l,t,size,fg);row='';t+=size*1.46}
      row+=(row?' ':'')+word
    }
    text(row,l,t,size,fg,false,'left',max)
  }
  if(light) {
    const blue='#0866b6'
    text('Linked',x+50,299,35,blue,700);rect(x+163,279,37,38,3,blue);text('in',x+166,299,33,'#fff',700)
    button('Sign in',x+w-318,274,116,bg,blue,blue);button('Join now',x+w-185,274,136,blue,bg)
    const banner=c.createLinearGradient(x,0,x+w,0);banner.addColorStop(0,'#faf9f4');banner.addColorStop(.67,'#f5f7fe');banner.addColorStop(1,color)
    rect(x,362,w,192,0,banner)
    c.save();c.translate(x+w-90,444)
    for(let j=0;j<9;j++) {c.rotate(.698);rect(-36,-152,72,150,36,j%2?'#ffffff66':color+'aa')}
    c.restore()
    lines.forEach((s,i)=>text(s,x+262,430+i*43,42,fg,600,'left',484))
    rect(875,455,170,170,9,bg,'#e2e3e5');text('•••',x+w-96,588,22,fg,600)
    text(name,878,678,40,fg,700,'left',710);text(domain,878,722,22,fg);text(features.slice(0,3).join('  ·  '),878,759,21,muted,400,'left',816)
    button('+ Follow',878,800,124,bg,blue,blue);text('About us',878,934,32,fg,600);body(description,878,983,866)
  } else if(forum) {
    text('reddit',x+60,374,47,fg,700);button('Sign Up',x+w-300,345,100,'#30363e',fg);button('Log In',x+w-190,345,86,'#56606d',fg);text('•••',x+w-91,372,19,fg)
    rect(x,420,w,230,0,'#191c21');disc(960,540,91,'#fff')
    text(name,1081,486,52,fg,600,'left',640);text('r/'+handle,1081,572,34,fg,700,'left',416)
    button('+ Create Post',1516,546,162,bg,fg,'#80858b');button('Join',1690,546,66,fg,bg)
    rect(x+24,656,w-48,347,24,'#20262c');disc(884,685,13,color)
    text(`u/${handle}  ·  Discussion`,910,685,17,'#ced4dc',600)
    text(`Where would you start with ${name}?`,870,730,25,fg,600,'left',878)
    rect(870,756,105,23,10,'#dae1ec');text('Discussion',879,768,16,'#191c21',500)
    body(description,870,816,858,20)
    text(features.slice(0,5).join('   /   '),870,922,18,muted,400,'left',850)
    ;['↑    ↓','Reply','Share'].forEach((v,j)=>{rect(870+j*108,953,96,36,18,'#313840');text(v,918+j*108,971,17,fg,500,'center')})
    text(domain,874,1045,19,muted)
  } else {
    c.drawImage(winter,x,199,w,504);rect(x,199,w,335,0,'#0003');rect(x,534,w,800,0,bg)
    text('←',x+52,269,46,fg);text('•••',x+w-91,264,23,fg)
    disc(960,540,105,bg);disc(960,540,99,fg);button('Follow',x+w-260,576,198,fg,bg)
    text(name,860,718,57,fg,700,'left',760);text('@'+handle,860,780,33,muted)
    text(lines.join(' '),860,882,34,fg,400,'left',755);text(domain,860,948,29,muted)
    text(features.slice(0,3).join('    ·    '),860,1034,28,fg,600,'left',740)
  }
  c.restore()
}
