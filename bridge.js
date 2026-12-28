'use strict';
// Vértice. Puente local de lectura. Node 20+ y ws 8.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),udp=require('node:dgram').createSocket('udp4');
const {WebSocketServer,WebSocket}=require('ws');
const fields={3:[45,45],8:[1042,1134],11:[1460,1460],15:[1131,1231],0:[1349,1325,60,54],1:[753,926,0,0],2:[1285,1399,57,57],4:[1284,1470,57,60],6:[1352,1448,60,59],7:[1239,1445,55,59],10:[1041,1133,46,46],16:[0,269,0,10]};
const local=ip=>/^(127\.|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
function decode(b){
 if(b.length<29)return;
 const year=b.readUInt16LE(),v=year-2025,id=b[6],spec=fields[id],me=b[27],count=v?24:22;
 if(![0,1].includes(v)||!spec||me>=count||b.length!==spec[v])return;
 const key=year+'-'+b.readBigUInt64LE(7)+'-'+me,frame=b.readUInt32LE(23),time=b.readFloatLE(15);
 let o=29;const u=n=>b[o+n],f=n=>b.readFloatLE(o+n),w=n=>b.readUInt16LE(o+n),i=n=>b.readInt16LE(o+n),wheel=fn=>[2,3,0,1].map(fn);
 if([3,8,11,15].includes(id)){
 const wrap=(type,extra)=>({year,key,me,id,frame,time,type,...extra});
 const stint=(tyre,end)=>({tyre:({16:'S',17:'M',18:'H',7:'I',8:'W'})[tyre]||'?',end});
 if(id===3){
 const event=b.toString('ascii',29,33);
 if(event==='BUTN')return wrap('buttons',{mask:(b.readUInt32LE(33)>>>20)&4095});
 if(event==='SEND')return wrap('end',{});
 if(event==='FTLP'){
 const ms=Math.round(b.readFloatLE(34)*1000);
 if(b[33]<count&&ms>0&&ms<3600000)return wrap('fast',{driver:b[33],ms})
 }
 return
 }
 if(id===8){
 const results=[];
 if(!b[29]||b[29]>count)return;
 for(let j=0;j<count;j++){
 const p=30+j*46;
 if(!b[p]||b[p]>count)continue;
 const stints=[];
 for(let n=0;n<Math.min(8,b[p+21]);n++)stints.push(stint(b[p+30+n],b[p+38+n]));
 results.push({id:j,pos:b[p],laps:b[p+1],grid:b[p+2],stops:b[p+4],status:b[p+5],best:b.readUInt32LE(p+7),stints})
 }
 return wrap('final',{results})
 }
 if(id===11){
 if(b[29]!==me||b[30]>100)return;
 const laps=[],stints=[];
 for(let n=0;n<b[30];n++){
 const p=36+14*n,ms=b.readUInt32LE(p);
 if(ms>0&&ms<3600000)laps.push({lap:n+1,ms,valid:!!(b[p+13]&1)})
 }
 for(let n=0;n<Math.min(b[31],8);n++)stints.push(stint(b[1438+3*n],b[1436+3*n]));
 return wrap('laps',{laps,stints})
 }
 if(id===15){
 if(b[29]>50||b[30]+b[29]>100)return;
 const positions=[];
 for(let n=0;n<b[29];n++){
 const pos=b[31+n*count+me];
 if(pos&&pos<=count)positions.push([b[30]+n+1,pos])
 }
 return wrap('positions',{positions})
 }
 }
 const data=[];
 if(id===1){
 const forecast=[];
 for(let j=0;j<Math.min(64,u(126));j++){let k=127+j*8;if(u(k)===u(6)&&u(k+1)>0&&u(k+2)<6)forecast.push([u(k+1),u(k+2),u(k+7)])}
 data.push({sessionType:u(6),weather:u(0),temp:b.readInt8(o+1),laps:u(3),length:w(4),track:b.readInt8(o+7),paused:!!u(14),sc:u(124),forecast:forecast.sort((a,b)=>a[0]-b[0])});
 }else for(let j=0;j<count;j++){
 o=(id===4?30:29)+j*spec[2+v];
 switch(id){
 case 0:data.push({x:f(0),z:f(8),y:f(4),rx:i(30)/32767,rz:i(34)/32767});break;
 case 2:data.push({last:b.readUInt32LE(o),ms:b.readUInt32LE(o+4),s1:w(8)+60000*u(10),s2:w(11)+60000*u(13),gap:(w(14)+60000*u(16))/1000,lead:(w(17)+60000*u(19))/1000,d:f(20),pos:u(32),lap:u(33),pit:u(34),stops:u(35),sector:u(36)+1,invalid:!!u(37),pen:u(38),limits:u(40),result:u(45)});break;
 case 4:{let a=o+(v?10:7);data.push({teamId:v?w(5):u(3),number:u(v?8:5),name:b.toString('utf8',a,a+32).split('\0')[0].trim().slice(0,22),restricted:!b[a+32]});break}
 case 6:data.push({ledBits:w(20),speed:w(0),gas:f(2),brake:f(10),gear:b.readInt8(o+15),rpm:w(16),drs:!!u(18),led:u(19),brakes:wheel(k=>w(22+2*k)),surface:wheel(k=>u(30+k)),inner:wheel(k=>u(34+k))});break;
 case 7:data.push({kg:f(5),margin:f(13),max:w(17),tyre:({16:'S',17:'M',18:'H',7:'I',8:'W'})[u(26)],age:u(27),flag:b.readInt8(o+28),ers:Math.min(100,f(37)/40000)});break;
 case 10:data.push({wear:wheel(k=>f(4*k)),damage:[u(28),u(29),u(30),u(31)]});break;
 case 16:data.push({aero:u(0),aeroReady:u(1),aeroDistance:w(2),boostReady:u(4),boost:u(5),boostDistance:w(6),rules:u(8),wrongWay:!!u(9)});break;
 }
 }
 return {year,key,id,me,time,frame,data}
}
function run(){
 const port=Number(process.env.PORT || 3000);
 const udpPort=Number(process.env.UDP_PORT || 20777);
 for(const n of [port,udpPort])if(!Number.isInteger(n)||n<1||n>65535)throw Error('Puerto no válido. Usa 1 a 65535.');
 const {isIPv4}=require('node:net');
 const originSetting=process.env.PUBLIC_ORIGIN||process.env.RENDER_EXTERNAL_URL||
   (process.env.RAILWAY_PUBLIC_DOMAIN?'https://'+process.env.RAILWAY_PUBLIC_DOMAIN:'');
 const publicUrl=originSetting?new URL(originSetting):null;
 if(publicUrl&&(publicUrl.protocol!=='https:'||publicUrl.pathname!=='/'||publicUrl.username||publicUrl.password||publicUrl.search||publicUrl.hash))throw Error('PUBLIC_ORIGIN debe ser el origen HTTPS sin ruta');
 const destination=process.env.PUBLIC_UDP_IP||'',source=process.env.UDP_SOURCE_IP||'';
 if([source,destination].some(v=>v&&!isIPv4(v)))throw Error('Usa direcciones IPv4 válidas en PUBLIC_UDP_IP y UDP_SOURCE_IP');
 const cloud=!!(publicUrl||process.env.RENDER||process.env.RAILWAY_PROJECT_ID||destination||source);
 const liveCode=process.env.LIVE_CODE||'';
 const supported=!(process.env.RENDER||process.env.RENDER_EXTERNAL_URL||process.env.RAILWAY_PROJECT_ID||process.env.RAILWAY_PUBLIC_DOMAIN);
 const active=!!(supported&&source&&destination&&publicUrl&&liveCode.length>=16&&Buffer.byteLength(liveCode)<=200);
 if(cloud&&!active)console.warn(supported?'UDP público desactivado. Revisa PUBLIC_ORIGIN, PUBLIC_UDP_IP, UDP_SOURCE_IP y LIVE_CODE (16 caracteres mínimo).':'El proveedor solo expone el panel web. Se necesita un servidor con UDP público.');

 const secure=!!(process.env.TLS_KEY&&process.env.TLS_CERT);
 const files={'/':'index.html','/index.html':'index.html','/sw.js':'sw.js','/manifest.webmanifest':'manifest.webmanifest','/icon.png':'icon.png','/small.png':'small.png'};
 const hosts=new Set(['127.0.0.1','localhost']);
 try{for(const a of Object.values(os.networkInterfaces()).flat())if(local(a.address))hosts.add(a.address)}catch{}
 const interfaces=()=>{try{return Object.entries(os.networkInterfaces()).flatMap(([name,entries])=>entries.filter(a=>!a.internal&&local(a.address)).map(a=>({name,ip:a.address})))}catch{return []}};
 function hello(r){
 if(cloud)return {type:'hello',cloud:true,port:udpPort,primary:destination,cards:[{name:'Servidor UDP',ip:destination}]};
 const address=r.socket.localAddress;
 const cards=interfaces();
 const lan=local(address)&&!address.startsWith('127.');
 if(lan&&!cards.some(c=>c.ip===address))cards.unshift({name:'Conexión actual',ip:address});
 const primary=lan?address:cards.length===1?cards[0].ip:null;
 return {type:'hello',cards,primary,port:udpPort,local:!lan}
 }
 if(secure&&process.env.VERTICE_HOST)hosts.add(process.env.VERTICE_HOST.toLowerCase());
 const ok=r=>{
 const host=(r.headers.host||'').toLowerCase();
 if(cloud)return !!publicUrl&&host===publicUrl.host;
 return local(r.socket.remoteAddress)&&[...hosts].some(h=>host===h||host===h+':'+port)
 };
 const sameOrigin=r=>ok(r)&&r.headers.origin===(publicUrl?.origin||((secure?'https://':'http://')+r.headers.host));
 // El secreto de OpenAI nunca se envía al navegador. El acceso desde LAN exige TLS.
 const access=process.env.VERTICE_CODE||'',token=process.env.OPENAI_API_KEY;
 let busy=false,notBefore=0;
 async function ai(req,res){
 const fail=status=>res.writeHead(status,{'Cache-Control':'no-store'}).end();
 const loop=/^127\./.test(req.socket.remoteAddress);
 if(!sameOrigin(req)||req.headers['content-type']!=='application/json')return fail(403);
 if(!token||access.length<10||(!secure&&!publicUrl&&!loop))return fail(503);
 if(req.headers['x-vertice']!==access)return fail(401);
 if(busy||Date.now()<notBefore)return fail(429);
 let text='';
 try{
 for await(const part of req){text+=part;if(text.length>5000)return fail(413)}
 const obj=JSON.parse(text);
 if(!['radio','setup'].includes(obj.kind))return fail(400);
 if(busy||Date.now()<notBefore)return fail(429);
 busy=true;notBefore=Date.now()+1500;
 try{
 const instructions='Ingeniero de carrera de un simulador F1. Responde en español de España. Usa solo las mediciones del JSON, no inventes lecturas ni contradigas avisos críticos. '+(obj.kind==='setup'?'Revisa el reglaje numérico de referencia, sugiere un máximo de dos cambios concretos con valores y una prueba de validación. Explica compromisos en menos de 70 palabras.':'Responde al piloto por radio en 25 palabras como máximo. Da primero la acción. Si faltan datos dilo.');
 const upstream=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({model:process.env.OPENAI_MODEL||'gpt-5-mini',store:false,instructions,input:JSON.stringify(obj),max_output_tokens:700}),signal:AbortSignal.timeout(16000)});
 if(!upstream.ok)return fail(502);
 const reply=(await upstream.json()).output.flatMap(o=>o.content||[]).find(c=>c.type==='output_text')?.text;
 if(!reply)return fail(502);
 res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify({reply}))
 }finally{busy=false}
 }catch{return fail(502)}
 }
 function serve(req,res){
 if(req.url==='/healthz'&&['GET','HEAD'].includes(req.method))return res.writeHead(200,{'Content-Type':'text/plain'}).end('ok');
 if(req.method==='POST'&&req.url==='/ai')return ai(req,res);
 if((!cloud&&!ok(req))||!Object.hasOwn(files,req.url)||!['GET','HEAD'].includes(req.method))return res.writeHead(404).end();
 const file=files[req.url],type={html:'text/html; charset=utf-8',js:'text/javascript',webmanifest:'application/manifest+json',png:'image/png'}[file.split('.').pop()];
 fs.readFile(path.join(__dirname,file),(e,data)=>e?res.writeHead(404).end():res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-cache','X-Frame-Options':'DENY'}).end(data));
 }
 const server=secure?require('node:https').createServer({key:fs.readFileSync(process.env.TLS_KEY),cert:fs.readFileSync(process.env.TLS_CERT)},serve):require('node:http').createServer(serve);
 const wss=new WebSocketServer({noServer:true,perMessageDeflate:false,maxPayload:256});
 server.on('upgrade',(r,s,h)=>{
 if(r.url!=='/live'||!sameOrigin(r))return s.destroy();
 wss.handleUpgrade(r,s,h,ws=>{
 ws.on('error',()=>ws.terminate());ws.on('pong',()=>ws.alive=true);
 const admit=()=>{ws.authorized=true;ws.send(JSON.stringify(hello(r)))};
 if(!cloud)return admit();
 if(!active)return ws.close(4403,supported?'setup':'udp-unavailable');
 const timer=setTimeout(()=>ws.close(4401,'timeout'),90000);
 ws.once('close',()=>clearTimeout(timer));
 ws.once('message',(data,binary)=>{
 clearTimeout(timer);
 const expected=Buffer.from(liveCode);
 if(binary||data.length!==expected.length||!require('node:crypto').timingSafeEqual(data,expected))return ws.close(4401,'code');
 admit()
 });
 ws.send(JSON.stringify({type:'challenge'}))
 })
 });
 setInterval(()=>{for(const w of wss.clients)if(w.alive===false)w.terminate();else{w.alive=false;w.ping()}},10000);
 function send(obj){
 const json=JSON.stringify(obj);
 for(const w of wss.clients)if(w.authorized&&w.readyState===WebSocket.OPEN&&w.bufferedAmount<60000)w.send(json)
 }
 let buttons=0,cachedLaps=null,classification={};
 let src='',key='',last=0,parts={},dirty=false,meta,previousKey="",switched=0;
 udp.on('message',(buf,r)=>{
 const now=Date.now();if((cloud?(!active||r.address!==source):!local(r.address))||(src!==r.address&&now-last<4000))return;
 let p=decode(buf);if(!p)return;
 if(p.type){
 // Los eventos son puntuales. No deben perderse al agrupar los datos de 20 Hz.
 if(p.key!==key||!key)return;
 if(p.type==='buttons'){
 const pressed=p.mask&~buttons;
 buttons=p.mask;
 if(pressed)send({type:'ptt',key,year:p.year,pressed});
 return
 }
 if(p.type==='laps')cachedLaps=p;
 if(p.type==='positions')for(const [lap,pos] of p.positions)classification[lap]=pos;
 if(p.type==='final'||p.type==='end'){
 if(cachedLaps)send(cachedLaps);
 send({type:'positions',key,positions:Object.entries(classification).map(([lap,pos])=>[+lap,pos])});
 }
 send(p);return
 }
 if(p.key!==key&&p.key===previousKey&&now-switched<350)return;
 if(p.key!==key||now-last>3500){
 if(p.key!==key){cachedLaps=null;classification={}}
 buttons=0;previousKey=key;switched=now;parts={};meta=null;
 send({type:'signal',year:p.year,key:p.key,capacity:p.year===2025?22:24});key=p.key;src=r.address;console.log('UDP '+p.year+' · '+src)}
 if(parts[p.id]?.frame>p.frame&&now-last<1500)return;
 parts[p.id]={...p,at:now};last=now;dirty=true;
 meta=p
 });
 setInterval(()=>{
 if(!dirty||!meta||!wss.clients.size)return;dirty=false;
 const has=id=>parts[id]&&Date.now()-parts[id].at<({1:6000,4:12000,10:4000}[id]||2200);
 if(![1,2,6].every(has)){
 send({type:'signal',year:meta.year,key:meta.key,capacity:meta.year===2025?22:24,missing:[1,2,6].filter(id=>!has(id))});return
 }
 const {me,year,time}=meta,session=parts[1].data[0];
 const cars=[];
 parts[2].data.forEach((v,j)=>{
 if((!v.pos||v.pos>(year===2025?22:24)||v.result===1)&&j!==me)return;
 const car={id:j,...v};
 for(const id of [4,0,6,7,10,16])if(has(id))Object.assign(car,parts[id].data[j]);
 if(car.restricted&&j!==me)for(const k of ['wear','damage','kg','ers','gas','brake','gear','speed','inner','surface','brakes','rpm'])delete car[k];
 cars.push(car)
 });
 send({type:'frame',key,year,time,me,capacity:year===2025?22:24,...session,cars});
 },50);
 function fail(e){console.error('No se pudo abrir el puerto.',e.message);process.exit(1)}
 udp.on('error',fail);server.on('error',fail);udp.bind(udpPort,'0.0.0.0');server.listen(port,'0.0.0.0',()=>{
 console.log('VÉRTICE · HTTP/WS '+port+' · UDP '+udpPort+'. Ctrl+C para cerrar.');
 if(cloud)return console.log('Panel: '+(publicUrl?.origin||'Configura PUBLIC_ORIGIN'));
 for(const h of hosts)console.log('IP destino: '+h+'   Panel: http'+(secure?'s':'')+'://'+h+':'+port)
 })
}
if(require.main===module)run();
module.exports={decode};
