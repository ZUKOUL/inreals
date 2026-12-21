'use strict';
window.shopwayExport=async function(items,action,movie,suffix,save){
  const filename=j=>'Shopway-'+j.id+'.'+suffix(j);
  if(action==='download'){
    if(items.length===1)return save(await movie(items[0].id),filename(items[0]));
    const {zipSync}=await import('./zip.js');
    const files=Object.create(null);
    for(const j of items)files[filename(j)]=new Uint8Array(await (await movie(j.id)).arrayBuffer());
    return save(new Blob([zipSync(files,{level:0})],{type:'application/zip'}),'Shopway.zip');
  }
  const {PDFDocument}=await import('./pdf.js');
  const doc=await PDFDocument.create();
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  canvas.width=1240;canvas.height=1754;
  function start(){
    ctx.fillStyle='white';ctx.fillRect(0,0,1240,1754);ctx.fillStyle='#202020';ctx.font='500 27px system-ui';
  }
  async function finish(){
    const blob=await new Promise(r=>canvas.toBlob(r,'image/jpeg',.92));
    const image=await doc.embedJpg(await blob.arrayBuffer());
    doc.addPage([620,877]).drawImage(image,{width:620,height:877});
  }
  for(const j of items){
    start();
    const d=j.draft;
    ctx.fillText([j.name||j.model,d.ratio,d.resolution,d.duration&&d.duration+' s',j.folder].filter(Boolean).join('   ·   '),65,72,1110);
    let y=146;
    if(j.category!=='audio'){
      const video=j.category==='video';
      const node=document.createElement(video?'video':'img');
      const url=URL.createObjectURL(await movie(j.id));
      try{
        await new Promise((resolve,reject)=>{
          const timeout=setTimeout(()=>reject(Error('Aperçu indisponible')),20000);
          node[video?'onloadeddata':'onload']=()=>{clearTimeout(timeout);resolve();};
          node.onerror=()=>{clearTimeout(timeout);reject(Error('Média illisible'));};
          node.muted=true;node.src=url;
        });
        const w=node.videoWidth||node.naturalWidth,h=node.videoHeight||node.naturalHeight;
        const scale=Math.min(1110/w,1060/h);
        ctx.drawImage(node,(1240-w*scale)/2,118,w*scale,h*scale);
        y+=h*scale+35;
      }finally{URL.revokeObjectURL(url);}
    }
    const prompt=[d.scene,d.script].filter(Boolean).join('\n\n');
    let line='';
    for(const word of (prompt+'\n').split(/(\n|[ \t]+|[^\s]{55})/)){
      if(word==='\n'||ctx.measureText(line+word).width>1100){
        ctx.fillText(line,65,y,1110);line='';y+=39;
        if(y>1690){await finish();start();y=90;}
      }
      if(word!=='\n')line+=word;
    }
    if(y!==90)await finish();
  }
  save(new Blob([await doc.save()],{type:'application/pdf'}),'Shopway.pdf');
};
