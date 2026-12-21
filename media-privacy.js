'use strict';
// Local privacy export. Only known personal/device fields in unsigned QuickTime containers.
(function(scope){
  const fields=new Map([
    ['©xyz','Localisation'],['loci','Localisation'],['©day','Date de création'],
    ['©mak','Fabricant'],['©mod','Appareil'],['©too','Logiciel'],['©swr','Logiciel'],
    ['com.apple.quicktime.location.ISO6709','Localisation'],['com.apple.quicktime.make','Fabricant'],
    ['com.apple.quicktime.model','Appareil'],['com.apple.quicktime.software','Logiciel'],
    ['com.apple.quicktime.creationdate','Date de création']
  ]);
  const limit=256*1024**2;
  const fail=()=>{throw Error('Structure vidéo non prise en charge. Le fichier est intact.');};
  async function inspect(blob){
    if(blob.size>limit)throw Error('Choisis un MP4 ou MOV de moins de 256 Mo.');
    const bytes=new Uint8Array(await blob.arrayBuffer());
    const view=new DataView(bytes.buffer),decoder=new TextDecoder('latin1');
    const text=(a,b)=>decoder.decode(bytes.subarray(a,b));
    const u32=i=>view.getUint32(i);
    const changes=[],labels=new Set(),software=new Set();
    let protectedFile=false,format=false,media=false,movie=false,count=0;
    function scan(start,end,parent,depth=0,keys=new Map()){
      if(depth>8)fail();
      const names=new Map();
      for(let pos=start;pos<end;){
        if(pos+8>end||++count>100000)fail();
        let size=u32(pos)||end-pos;
        const type=text(pos+4,pos+8);
        let body=pos+8;
        if(size===1){
          if(body+8>end)fail();
          size=Number(view.getBigUint64(body));body+=8;
        }
        const next=pos+size;
        if(!Number.isSafeInteger(size)||next<body||next>end)fail();
        if(type==='ftyp'&&parent==='root'&&body+4<=next)format=true;
        if(type==='mdat'&&parent==='root')media=true;
        if(type==='moov'&&parent==='root')movie=true;
        if(['uuid','jumb','c2pa','C2PA','sinf','pssh'].includes(type))protectedFile=true;
        if(['meta','udta','XMP_','xml '].includes(type)&&/c2pa|jumbf|contentcredentials/i.test(text(body,Math.min(next,body+2000000))))protectedFile=true;
        if(['moov','trak','mdia','udta','ilst'].includes(type))scan(body,next,type,depth+1,names);
        else if(type==='meta'&&body+8<=next)scan(body+(text(body+4,body+8)==='hdlr'?0:4),next,type,depth+1);
        else if(type==='keys'&&parent==='meta'){
          if(body+8>next)fail();
          let offset=body+8;
          for(let index=1;index<=u32(body+4);index++){
            if(offset+8>next)fail();
            const len=u32(offset);
            if(len<8||offset+len>next)fail();
            names.set(index,text(offset+8,offset+len));offset+=len;
          }
        }else if(['mvhd','tkhd','mdhd'].includes(type)&&['moov','trak','mdia'].includes(parent)){
          const from=body+4,to=from+(bytes[body]===1?16:8);
          if(to>next||bytes[body]>1)fail();
          if(bytes.subarray(from,to).some(x=>x)){
            labels.add('Dates du conteneur');changes.push({from,to});
          }
        }else if(parent==='udta'||parent==='ilst'){
          const label=fields.get(type)||fields.get(keys.get(u32(pos+4)));
          if(label){
            labels.add(label);
            if(label==='Logiciel'){
              const value=text(body,Math.min(next,body+120)).replace(/[^\x20-\x7e]/g,'').replace(/^.*?data/,'').trim();
              if(value)software.add(value.slice(0,60));
            }
            changes.push({from:body,to:next,typeAt:pos+4});
          }
        }
        pos=next;
      }
    }
    scan(0,bytes.length,'root');
    if(!format||!media||!movie)fail();
    const clean=()=>{
      if(protectedFile||!changes.length)return null;
      const out=bytes.slice();
      for(const {from,to,typeAt} of changes){
        if(typeAt)out.set([102,114,101,101],typeAt);
        out.fill(0,from,to);
      }
      return new Blob([out],{type:blob.type||'video/mp4'});
    };
    return {protectedFile,labels:[...labels],software:[...software],clean};
  }
  scope.inspectShopwayVideo=inspect;
})(globalThis);
