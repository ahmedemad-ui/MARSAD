// Login sky: the real night sky over the user's city right now (Cairo or Dubai), real stars named in Arabic.
// Ported from the approved prototype. startSky(root) draws into root's #sky canvas.
export function startSky(root){

// ---------- real bright stars: [name, arabic name, meaning, RA hours, Dec degrees, magnitude] ----------
const STARS=[
['Sirius','الشِّعرى اليمانية','the Yemeni shi‘ra',6.752,-16.716,-1.46],['Canopus','سُهيل','Suhail',6.399,-52.696,-.74],
['Arcturus','السِّماك الرامح','the armed one',14.261,19.182,-.05],['Vega','النسر الواقع','the swooping eagle',18.616,38.784,.03],
['Capella','العَيّوق','the one who holds back',5.278,45.998,.08],['Rigel','رِجل الجبّار','the giant’s foot',5.242,-8.202,.13],
['Procyon','الشِّعرى الشامية','the Syrian shi‘ra',7.655,5.225,.34],['Betelgeuse','يد الجوزاء','the hand of al-Jawza',5.919,7.407,.5],
['Achernar','آخر النهر','the river’s end',1.629,-57.237,.46],['Altair','النسر الطائر','the flying eagle',19.846,8.868,.77],
['Aldebaran','الدَّبَران','the follower',4.599,16.509,.85],['Spica','السِّماك الأعزل','the unarmed one',13.42,-11.161,1.04],
['Antares','قلب العقرب','heart of the scorpion',16.49,-26.432,1.06],['Pollux','رأس التوأم المؤخّر','head of the rear twin',7.755,28.026,1.14],
['Fomalhaut','فم الحوت','mouth of the fish',22.961,-29.622,1.16],['Deneb','ذَنَب الدجاجة','tail of the hen',20.69,45.28,1.25],
['Regulus','قلب الأسد','heart of the lion',10.139,11.967,1.35],['Castor','رأس التوأم المقدّم','head of the front twin',7.577,31.888,1.58],
['Bellatrix','المِرزم','the roarer',5.419,6.35,1.64],['Elnath','النَّطح','the butting',5.438,28.608,1.65],
['Alnilam','النِّظام','the string of pearls',5.604,-1.202,1.69],['Alnitak','النِّطاق','the belt',5.679,-1.943,1.77],
['Mintaka','المِنطَقة','the girdle',5.533,-.299,2.23],['Saiph','السَّيف','the sword',5.796,-9.67,2.06],
['Alioth','الجَون','the black horse',12.9,55.96,1.77],['Dubhe','الدُّب','the bear',11.062,61.751,1.79],
['Merak','المَراق','the loins',11.031,56.383,2.37],['Phecda','الفَخِذ','the thigh',11.897,53.695,2.44],
['Megrez','المَغرِز','the root of the tail',12.257,57.033,3.31],['Mizar','المِئزَر','the girdle',13.399,54.925,2.23],
['Alkaid','القائد','the leader',13.792,49.313,1.86],['Polaris','الجَدي','the kid (pole star)',2.53,89.264,1.98],
['Mirfak','المِرفَق','the elbow',3.405,49.861,1.79],['Algol','رأس الغول','the demon’s head',3.136,40.956,2.12],
['Hamal','الحَمَل','the lamb',2.12,23.462,2],['Schedar','الصَّدر','the breast',.675,56.537,2.24],
['Caph','الكفّ الخضيب','the dyed hand',.153,59.15,2.28],['Tsih','','',.945,60.717,2.15],['Ruchbah','الرُّكبة','the knee',1.43,60.235,2.66],
['Segin','','',1.907,63.67,3.37],['Alpheratz','سُرّة الفرس','the horse’s navel',.14,29.09,2.06],
['Mirach','المِئزر','the girdle',1.162,35.62,2.05],['Almach','عَناق الأرض','the caracal',2.065,42.33,2.1],
['Markab','مَركَب','the saddle',23.079,15.205,2.48],['Scheat','الساق','the shin',23.063,28.083,2.42],
['Algenib','الجَنب','the flank',.22,15.18,2.83],['Alhena','الهَنعة','the brand',6.629,16.399,1.93],
['Mirzam','المِرزم','the herald',6.378,-17.956,1.98],['Wezen','الوَزن','the weight',7.14,-26.393,1.83],
['Adhara','العَذارى','the maidens',6.977,-28.972,1.5],['Aludra','العُذرة','the maidenhead',7.401,-29.303,2.45],
['Menkar','المَنخِر','the nostril',3.038,4.09,2.54],['Diphda','الضِّفدع الثاني','the second frog',.727,-17.987,2.04],
['Pleiades','الثُّريّا','the little abundant one',3.791,24.105,1.6],['Zeta Tauri','','',5.627,21.142,3],
['Denebola','ذَنَب الأسد','tail of the lion',11.818,14.572,2.14],['Algieba','الجَبهة','the forehead',10.333,19.842,2],
['Rasalhague','رأس الحوّاء','head of the snake charmer',17.582,12.56,2.07]];
const IDX=Object.fromEntries(STARS.map((s,i)=>[s[0],i]));
const LINES={Orion:[['Betelgeuse','Bellatrix'],['Betelgeuse','Alnitak'],['Bellatrix','Mintaka'],['Mintaka','Alnilam'],['Alnilam','Alnitak'],['Alnitak','Saiph'],['Mintaka','Rigel']],
 'Ursa Major':[['Dubhe','Merak'],['Merak','Phecda'],['Phecda','Megrez'],['Megrez','Dubhe'],['Megrez','Alioth'],['Alioth','Mizar'],['Mizar','Alkaid']],
 Cassiopeia:[['Caph','Schedar'],['Schedar','Tsih'],['Tsih','Ruchbah'],['Ruchbah','Segin']],
 Taurus:[['Aldebaran','Elnath'],['Aldebaran','Zeta Tauri']],Gemini:[['Castor','Pollux'],['Pollux','Alhena']],
 Pegasus:[['Markab','Scheat'],['Scheat','Alpheratz'],['Alpheratz','Algenib'],['Algenib','Markab']],
 Andromeda:[['Alpheratz','Mirach'],['Mirach','Almach']],'Canis Major':[['Sirius','Mirzam'],['Sirius','Adhara'],['Adhara','Wezen'],['Wezen','Aludra']],
 Perseus:[['Mirfak','Algol']],Leo:[['Regulus','Algieba'],['Algieba','Denebola']]};
const CITIES={cairo:{name:'Cairo',lat:30.044,lon:31.236,tz:'Africa/Cairo'},dubai:{name:'Dubai',lat:25.205,lon:55.27,tz:'Asia/Dubai'}};

// faint background stars on the celestial sphere (seeded, so they keep their places)
let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
const FAINT=Array.from({length:2600},()=>{const ra=rnd()*24,dec=Math.asin(rnd()*2-1)*180/Math.PI;return [ra,dec,3.6+rnd()*2.6]});

// ---------- astronomy ----------
const R=Math.PI/180;
function lst(date,lon){const d=(date.getTime()/864e5)+2440587.5-2451545;let g=18.697374558+24.06570982441908*d;return ((g+lon/15)%24+24)%24}
function altaz(ra,dec,L,lat){const H=(L-ra)*15*R,d=dec*R,p=lat*R;
  const sa=Math.sin(d)*Math.sin(p)+Math.cos(d)*Math.cos(p)*Math.cos(H),alt=Math.asin(sa);
  const az=Math.atan2(-Math.sin(H)*Math.cos(d),Math.cos(p)*Math.sin(d)-Math.sin(p)*Math.cos(d)*Math.cos(H));
  return [alt/R,((az/R)+360)%360]}

// ---------- view ----------
const $=s=>root.querySelector(s),cv=$('#sky'),x=cv.getContext('2d'),read=$('#read');
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const ZA=[3.0,66];let zHold=0,zShow=0,zLast=0,zForce=0,glide=null;
let W,H,dpr=Math.min(2,devicePixelRatio||1),city='cairo',az0=100,fov=150,ppd,hy,px=-1,py=-1,hover=null,zoom=0,zoomTarget=null,meteor=null,drag=null;
function size(){W=innerWidth;H=innerHeight;cv.width=W*dpr;cv.height=H*dpr;x.setTransform(dpr,0,0,dpr,0,0);fov=W<640?100:150;ppd=W/fov;hy=H*(W<640?.62:.84)}
const ro=new ResizeObserver(size);ro.observe(document.body);size();let raf=0,alive=true;
function toXY(alt,az){let d=((az-az0+540)%360)-180;return [W/2+d*ppd,hy-alt*ppd]}

// horizon silhouettes, anchored to azimuths (degrees) so they turn with the view
function citadel(ax){ // Muhammad Ali mosque on the Citadel, seen from downtown (south-east)
  const [cx,base]=toXY(0,ax),s=ppd*.32;x.beginPath();
  x.moveTo(cx-34*s,base);x.lineTo(cx-34*s,base-6*s);x.lineTo(cx-20*s,base-6*s);
  x.lineTo(cx-20*s,base-9*s);x.arc(cx-14*s,base-9*s,4.2*s,Math.PI,0);x.lineTo(cx-8*s,base-9*s);
  x.arc(cx,base-10*s,7.5*s,Math.PI,0);x.lineTo(cx+8*s,base-9*s);x.arc(cx+14*s,base-9*s,4.2*s,Math.PI,0);
  x.lineTo(cx+20*s,base-6*s);x.lineTo(cx+34*s,base-6*s);x.lineTo(cx+34*s,base);x.fill();
  for(const m of[-24,24]){x.fillRect(cx+m*s-.9*s,base-30*s,1.8*s,30*s);x.beginPath();x.moveTo(cx+m*s-.9*s,base-30*s);x.lineTo(cx+m*s,base-35*s);x.lineTo(cx+m*s+.9*s,base-30*s);x.fill()}
  x.beginPath();x.arc(cx,base-17.5*s,1*s,0,6.3);x.fill()}
function pyramids(ax){const [cx,base]=toXY(0,ax),s=ppd*.32;[[0,22],[-30,20],[-52,11]].forEach(([o,h])=>{x.beginPath();x.moveTo(cx+o*s-h*s,base);x.lineTo(cx+o*s,base-h*s*.95);x.lineTo(cx+o*s+h*s,base);x.fill()})}
function cairoTower(ax){const [cx,base]=toXY(0,ax),s=ppd*.32;x.beginPath();x.moveTo(cx-3*s,base);x.lineTo(cx-1.4*s,base-34*s);x.lineTo(cx-3*s,base-37*s);x.lineTo(cx-2*s,base-41*s);x.lineTo(cx,base-45*s);x.lineTo(cx+2*s,base-41*s);x.lineTo(cx+3*s,base-37*s);x.lineTo(cx+1.4*s,base-34*s);x.lineTo(cx+3*s,base);x.fill()}
function burj(ax){const [cx,base]=toXY(0,ax),s=ppd*.32;x.beginPath();x.moveTo(cx-7*s,base);
  [[-6,14],[-4.5,28],[-3,40],[-2,50],[-1,58],[-.35,66]].forEach(([w,h])=>{x.lineTo(cx+w*s,base-h*s)});x.lineTo(cx,base-74*s);
  [[.35,66],[1,58],[2,50],[3,40],[4.5,28],[6,14]].forEach(([w,h])=>{x.lineTo(cx+w*s,base-h*s)});x.lineTo(cx+7*s,base);x.fill();
  [[-22,18,5],[-14,24,4],[14,22,5],[22,16,6],[30,12,5]].forEach(([o,h,w])=>x.fillRect(cx+o*s-w*s/2,base-h*s,w*s,h*s))}
function skyline(){x.fillStyle='#020309';
  if(city==='cairo'){pyramids(240);cairoTower(305);citadel(128);}
  else{burj(150);}
  // low city roofline all around
  for(let a=0;a<360;a+=1.5){const h=((Math.sin(a*12.9898)*43758.5)%1+1)%1;const [sx,sy]=toXY(0,a);x.fillRect(sx,sy-(1.5+h*3.5)*ppd*.6,1.5*ppd+1,(1.5+h*3.5)*ppd*.6)}
  const [,b]=toXY(0,0);x.fillRect(0,b,W,H-b)}

function starColor(alt,a){const t=Math.max(0,Math.min(1,alt/18));return `rgba(${242},${Math.round(200+40*t)},${Math.round(170+85*t)},${a})`}

function frame(now){
  const date=new Date(),c=CITIES[city],L=lst(date,c.lon);
  // zoom (sign-in): scale the canvas around the target
  if(glide){const k=Math.min(1,(now-glide.t)/1600),e=1-Math.pow(1-k,3);az0=((glide.a+glide.d*e)%360+360)%360;if(k>=1)glide=null}
  if(zoomTarget){zoom=Math.min(1,zoom+.012)}
  x.setTransform(dpr,0,0,dpr,0,0);x.fillStyle='#04050F';x.fillRect(0,0,W,H);
  if(zoomTarget){const z=1+zoom*zoom*7;x.translate(zoomTarget[0],zoomTarget[1]);x.scale(z,z);x.translate(-zoomTarget[0],-zoomTarget[1])}
  // sky light: darker overhead, sodium glow at the horizon
  const g=x.createLinearGradient(0,0,0,hy);g.addColorStop(0,'#04050F');g.addColorStop(.7,'#080A1E');g.addColorStop(1,'#1B1428');x.fillStyle=g;x.fillRect(0,0,W,hy);
  const gw=x.createLinearGradient(0,hy-14*ppd,0,hy);gw.addColorStop(0,'rgba(201,138,75,0)');gw.addColorStop(1,'rgba(201,138,75,.22)');x.fillStyle=gw;x.fillRect(0,hy-14*ppd,W,14*ppd);
  // faint stars
  const lensR=Math.min(W,H)*(W<640?.16:.11);
  for(const f of FAINT){const [alt,az]=altaz(f[0],f[1],L,c.lat);if(alt<.5)continue;const [sx,sy]=toXY(alt,az);if(sx<-5||sx>W+5)continue;
    const inLens=px>=0&&Math.hypot(sx-px,sy-py)<lensR;let a=Math.max(0,(6.4-f[2])/3.2)*Math.min(1,alt/12)*(inLens?1:.62);
    if(!inLens&&f[2]>5.7)continue;x.fillStyle=starColor(alt,a);x.fillRect(sx,sy,inLens?1.4:1,inLens?1.4:1)}
  // constellation lines
  const pos=STARS.map(s=>{const [alt,az]=altaz(s[3],s[4],L,c.lat);const [sx,sy]=toXY(alt,az);return {alt,az,sx,sy}});
  x.lineWidth=1;for(const [name,segs] of Object.entries(LINES)){let cx=0,cy=0,n=0,vis=false;
    for(const [a,b] of segs){const p=pos[IDX[a]],q=pos[IDX[b]];if(p.alt<0||q.alt<0||Math.abs(p.sx-q.sx)>W*.5)continue;vis=true;x.strokeStyle='rgba(142,116,255,.32)';x.beginPath();x.moveTo(p.sx,p.sy);x.lineTo(q.sx,q.sy);x.stroke();cx+=p.sx+q.sx;cy+=p.sy+q.sy;n+=2}
    if(vis&&n){x.font='500 11px Manrope';x.fillStyle='rgba(157,160,196,.75)';x.textAlign='center';x.fillText(name,cx/n,cy/n+22)}}
  // four quiet stars near the pole, never set from Cairo or Dubai
  {const [za,zz]=altaz(ZA[0],ZA[1],L,c.lat);if(za>0){const [zx,zy]=toXY(za,zz),u=ppd*1.9,P=[[-1,-1],[1,-.9],[-.95,1],[1.05,1]].map(([a,b])=>[zx+a*u,zy+b*u]);
    const near=px>=0&&Math.hypot(px-zx,py-zy)<lensR*.45,dt=now-(zLast||now);zLast=now;zHold=near?zHold+dt:0;
    zShow=Math.max(0,Math.min(1,zShow+(zHold>2200||now<zForce?dt/1400:-dt/900)));
    if(zShow>0){x.strokeStyle=`rgba(255,214,232,${.55*zShow})`;x.lineWidth=1.2;x.setLineDash([3,4]);x.beginPath();x.moveTo(P[0][0],P[0][1]);for(let k=1;k<4;k++)x.lineTo(P[k][0],P[k][1]);x.stroke();x.setLineDash([])}
    P.forEach(([qx,qy],k)=>{const a=.5+.2*Math.sin(now/700+k)+.4*zShow;x.fillStyle=zShow>0?`rgba(255,${Math.round(240-20*zShow)},${Math.round(255-10*zShow)},${Math.min(1,a)})`:starColor(za,.55);x.beginPath();x.arc(qx,qy,1.15+zShow*.6,0,6.3);x.fill()})}}
  // bright stars + nearest to the pointer
  hover=null;let best=26;
  STARS.forEach((s,i)=>{const p=pos[i];if(p.alt<0)return;const m=s[5],ext=Math.min(1,p.alt/10);const r=Math.max(.8,(3.2-m)*.85)*(.55+.45*ext);
    const tw=reduce?1:.82+.18*Math.sin(now/(380+i*17)+i);
    if(s[0]==='Pleiades'){for(let k=0;k<7;k++){x.fillStyle=starColor(p.alt,.85*tw);x.beginPath();x.arc(p.sx+Math.cos(k*2.2)*5*(k%3?1:.5),p.sy+Math.sin(k*2.2)*4,1.1,0,6.3);x.fill()}}
    else{if(m<1.2){const gl=x.createRadialGradient(p.sx,p.sy,0,p.sx,p.sy,r*5);gl.addColorStop(0,starColor(p.alt,.35*ext));gl.addColorStop(1,'rgba(242,240,255,0)');x.fillStyle=gl;x.beginPath();x.arc(p.sx,p.sy,r*5,0,6.3);x.fill()}
      x.fillStyle=starColor(p.alt,tw*(.5+.5*ext));x.beginPath();x.arc(p.sx,p.sy,r,0,6.3);x.fill()}
    if(px>=0){const d=Math.hypot(p.sx-px,p.sy-py);if(d<best&&s[1]){best=d;hover=i}}});
  // shooting star, rarely
  if(!reduce&&!meteor&&Math.random()<.0025){meteor={x:W*(.3+Math.random()*.6),y:hy*(.08+Math.random()*.35),vx:-(5+Math.random()*4),vy:2+Math.random()*2,t:0}}
  if(meteor){meteor.t++;const m=meteor,tail=18;const lg=x.createLinearGradient(m.x,m.y,m.x-m.vx*tail,m.y-m.vy*tail);lg.addColorStop(0,'rgba(255,255,255,.9)');lg.addColorStop(1,'rgba(255,255,255,0)');
    x.strokeStyle=lg;x.lineWidth=1.3;x.beginPath();x.moveTo(m.x,m.y);x.lineTo(m.x-m.vx*tail,m.y-m.vy*tail);x.stroke();m.x+=m.vx;m.y+=m.vy;if(m.t>40)meteor=null}
  skyline();
  // compass marks on the ground line
  x.font='500 11px "IBM Plex Mono"';x.textAlign='center';x.fillStyle='rgba(157,160,196,.6)';
  [['N',0],['NE',45],['E',90],['SE',135],['S',180],['SW',225],['W',270],['NW',315]].forEach(([t,a])=>{const [sx,sy]=toXY(0,a);if(sx>20&&sx<W-20)x.fillText(t,sx,sy+20)});
  x.setTransform(dpr,0,0,dpr,0,0);
  // the telescope lens following the pointer
  if(px>=0&&!zoomTarget){x.strokeStyle='rgba(207,198,255,.85)';x.lineWidth=1.2;x.beginPath();x.arc(px,py,lensR,0,6.3);x.stroke();
    x.strokeStyle='rgba(207,198,255,.3)';x.beginPath();x.arc(px,py,lensR+5,0,6.3);x.stroke();
    for(let k=0;k<36;k++){const a=k/36*6.283,l=k%9?4:9;x.beginPath();x.moveTo(px+Math.cos(a)*(lensR-l),py+Math.sin(a)*(lensR-l));x.lineTo(px+Math.cos(a)*lensR,py+Math.sin(a)*lensR);x.stroke()}
    x.beginPath();x.moveTo(px-8,py);x.lineTo(px+8,py);x.moveTo(px,py-8);x.lineTo(px,py+8);x.stroke();
    if(hover!==null){const p=pos[hover];x.strokeStyle='#8E74FF';x.lineWidth=1.5;x.beginPath();x.arc(p.sx,p.sy,9,0,6.3);x.stroke()}
    // readout
    const altP=(hy-py)/ppd,azP=((az0+(px-W/2)/ppd)%360+360)%360,fmt=v=>`${Math.floor(Math.abs(v))}°${String(Math.floor(Math.abs(v)%1*60)).padStart(2,'0')}′`;
    let h=`ALT ${altP<0?'−':''}${fmt(altP)}  AZ ${fmt(azP)}`;
    if(hover!==null){const s=STARS[hover];h=`<span class="nm">${s[0]}</span><span class="ar">${s[1]}</span>${s[2]} · mag ${s[5].toFixed(1)}<br>`+h}
    read.innerHTML=h;read.style.left=(px+lensR)+'px';read.style.top=py+'px';read.classList.add('on');
    if(px+lensR+220>W){read.style.left=(px-lensR-14-read.offsetWidth)+'px'}
  }else read.classList.remove('on');
  if(alive)raf=requestAnimationFrame(frame)}

// ---------- the sentence about tonight ----------
const NOTE=[['Orion','Betelgeuse'],['Leo','Regulus'],['Scorpius','Antares'],['the Big Dipper','Dubhe'],['Cygnus','Deneb'],['Pegasus','Markab'],['Taurus','Aldebaran'],['Gemini','Pollux'],['Sirius','Sirius']];
function tonight(){const c=CITIES[city],d=new Date(),L=lst(d,c.lon);
  const time=d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:c.tz}),day=d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:c.tz});
  const vis=NOTE.map(([n,s])=>{const st=STARS[IDX[s]],[alt,az]=altaz(st[3],st[4],L,c.lat);return {n,s,alt,az}});
  const rising=vis.filter(v=>v.alt>3&&v.alt<35&&v.az<180).sort((a,b)=>b.alt-a.alt)[0],high=vis.filter(v=>v.alt>0).sort((a,b)=>b.alt-a.alt)[0];
  const sun=sunAlt(d,c);let line;
  if(sun>-6)line=`It is still light out. The stars on this screen are where they sit right now, behind the sky.`;
  else if(rising)line=`<b>${rising.n}</b> is rising in the ${dir(rising.az)}. ${high&&high.n!==rising.n?`<b>${high.n}</b> is high overhead.`:''}`;
  else line=high?`<b>${high.n}</b> is high overhead.`:'';
  $('#h').textContent=`The sky over ${c.name}, tonight.`;
  $('#now').innerHTML=`${day} · ${time}. ${line} Every star here is in its real place.`}
function dir(az){return ['north','north-east','east','south-east','south','south-west','west','north-west'][Math.round(az/45)%8]}
function sunAlt(d,c){const n=d.getTime()/864e5+2440587.5-2451545,Lm=(280.46+.9856474*n)%360,g=(357.528+.9856003*n)*R,lam=(Lm+1.915*Math.sin(g)+.02*Math.sin(2*g))*R,eps=23.439*R;
  const ra=Math.atan2(Math.cos(eps)*Math.sin(lam),Math.cos(lam))/R/15,dec=Math.asin(Math.sin(eps)*Math.sin(lam))/R;return altaz((ra+24)%24,dec,lst(d,c.lon),c.lat)[0]}

// ---------- input ----------
cv.addEventListener('pointermove',e=>{if(e.pointerType==='touch'&&!drag)return;if(drag){az0=((drag.az-(e.clientX-drag.x)/ppd)%360+360)%360}px=e.clientX;py=e.clientY});
cv.addEventListener('pointerdown',e=>{drag={x:e.clientX,az:az0};cv.setPointerCapture(e.pointerId)});
cv.addEventListener('pointerup',()=>{drag=null});
cv.addEventListener('pointerleave',()=>{px=py=-1});
addEventListener('keydown',e=>{if(e.target===document.body&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){az0=(az0+(e.key==='ArrowLeft'?-5:5)+360)%360}});
root.querySelectorAll('.city button').forEach(b=>b.onclick=()=>{city=b.dataset.c;root.querySelectorAll('.city button').forEach(o=>o.setAttribute('aria-pressed',o===b));az0=city==='cairo'?100:110;tonight()});
if(Intl.DateTimeFormat().resolvedOptions().timeZone==='Asia/Dubai'){$('[data-c=dubai]').click()}
// hidden: three quick taps on «مَرصد» turn the sky to the four quiet stars near the pole and light them as a Z for a while
$('.mark small')?.addEventListener('click',e=>{if(e.detail<3)return;const c=CITIES[city],[,az]=altaz(ZA[0],ZA[1],lst(new Date(),c.lon),c.lat),t=performance.now();
  glide={t,a:az0,d:((az-az0+540)%360)-180};zForce=t+9000});

// sign-in: the telescope dives toward the brightest star in view; that star becomes the first star of MARSAD on the next screen
function dive(){return new Promise(res=>{
  const c=CITIES[city],L=lst(new Date(),c.lon);let pick=null;
  STARS.forEach(s=>{const [alt,az]=altaz(s[3],s[4],L,c.lat);const [sx,sy]=toXY(alt,az);if(alt>12&&sx>W*.35&&sx<W*.95&&(!pick||s[5]<pick.m))pick={sx,sy,m:s[5]}});
  zoomTarget=pick?[pick.sx,pick.sy]:[W*.65,H*.35];zoom=reduce?1:0;
  setTimeout(()=>res({x:.5,y:.5}),reduce?0:1500)})}
tonight();const tick=setInterval(tonight,30000);
raf=requestAnimationFrame(frame);
return {dive,destroy(){alive=false;cancelAnimationFrame(raf);clearInterval(tick);ro.disconnect()}};

}
