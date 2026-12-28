const assert=require('node:assert/strict');
const {decode}=require('./bridge');
for(const [year,n] of [[2025,22],[2026,24]]){
 const v=year-2025;
 for(const [id,length,stride] of [[0,v?1325:1349,v?54:60],[1,v?926:753,0],[2,v?1399:1285,57],[4,v?1470:1284,v?60:57],[6,v?1448:1352,v?59:60],[7,v?1445:1239,v?59:55],[10,v?1133:1041,46],...(v?[[16,269,10]]:[])]){
 const buf=Buffer.alloc(length);buf.writeUInt16LE(year);buf[6]=id;buf[27]=n-1;
 const offset=29+stride*(n-1);
 if(id===4){if(v)buf.writeUInt16LE(486,offset+6);else buf[offset+4]=4;buf[offset+(v?9:6)]=14}
 if(id===6){buf.writeUInt16LE(324,offset);buf.writeUInt16LE(800,offset+26)}
 if(id===10)buf.writeFloatLE(54.25,offset+8);
 const packet=decode(buf);
 assert.equal(packet.data.length,id===1?1:n);
 if(id===4){assert.equal(packet.data.at(-1).teamId,v?486:4);assert.equal(packet.data.at(-1).number,14)}
 if(id===6){assert.equal(packet.data.at(-1).speed,324);assert.equal(packet.data.at(-1).brakes[0],800)}
 if(id===10)assert.equal(packet.data.at(-1).wear[0],54.25);
 assert.equal(decode(buf.subarray(0,-1)),undefined)
 }
 console.log(year,'OK')
}
for(const y of [2025,2026]){
 const n=y===2025?22:24;
 const packet=(id,len)=>{const b=Buffer.alloc(len);b.writeUInt16LE(y);b[6]=id;b[27]=n-1;return b};
 const s=packet(1,y===2025?753:926);s[35]=15;s[155]=2;s.set([15,10,3,0,0,0,0,77,16,5,4,0,0,0,0,98],156);
 assert.deepEqual(decode(s).data[0].forecast,[[10,3,77]]);
 const e=packet(3,45);e.write('BUTN',29);e.writeUInt32LE(0xa0100001,33);assert.equal(decode(e).mask,2561);
 e.write('SEND',29);assert.equal(decode(e).type,'end');e.write('FTLP',29);e.writeFloatLE(82.5,34);assert.equal(decode(e).ms,82500);
 const l=packet(11,1460);l.set([n-1,1,1],29);l.writeUInt32LE(90000,36);l[49]=1;l.set([255,0,17],1436);
 assert.deepEqual(decode(l).laps,[{lap:1,ms:90000,valid:true}]);assert.equal(decode(l).stints[0].tyre,'M');
 const p=packet(15,31+50*n);p.set([1,50],29);p[30+n]=9;assert.deepEqual(decode(p).positions,[[51,9]]);
 const f=packet(8,30+n*46);f[29]=n;let i=30+(n-1)*46;f[i]=4;f.writeUInt32LE(81000,i+7);f[i+21]=1;f[i+30]=18;f[i+38]=60;
 const result=decode(f).results[0];assert.equal(result.best,81000);assert.deepEqual(result.stints,[{tyre:'H',end:60}]);
 for(const b of [s,e,l,p,f])assert.equal(decode(b.subarray(0,-1)),undefined);
 console.log('Táctica',y,'OK')
}
