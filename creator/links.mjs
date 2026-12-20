import {fetchTranscript,toPlainText} from 'youtube-transcript-plus';
import {social} from './library.mjs';
import {check} from './db.mjs';

const plain=value=>String(value||'').replace(/&amp;/g,'&').replace(/&#39;|&apos;/g,"'").replace(/&quot;/g,'"').replace(/\s+/g,' ').trim();
const handle=url=>new URL(url).pathname.replace(/^\/@?/,'').replace(/\/$/,'').toLowerCase();
const allowed=(u,domains)=>u.protocol==='https:' && !u.username && !u.password && !u.port && domains.some(d=>u.hostname===d||u.hostname.endsWith('.'+d));

async function limited(url,options={},max=4000000){
  const res=await fetch(url,{...options,redirect:'manual',signal:AbortSignal.timeout(6000)});
  let n=0; const chunks=[];
  for await (const chunk of res.body||[]){
    n+=chunk.length;
    if(n>max)throw Error('Réponse trop grande');
    chunks.push(chunk);
  }
  return new Response(Buffer.concat(chunks),{status:res.status,headers:res.headers});
}
async function ytFetch({url,method,headers,body,userAgent}){
  if(!allowed(new URL(url),['youtube.com']))throw Error('Hôte vidéo inattendu');
  return limited(url,{method,headers:{...headers,'User-Agent':userAgent},body});
}
async function oembed(url,platform){
  const host=platform==='YouTube'?'www.youtube.com':'www.tiktok.com';
  const response=await limited('https://'+host+'/oembed?format=json&url='+encodeURIComponent(url),{},100000);
  return response.ok?response.json():{};
}
function vtt(text){
  return plain(text.replace(/<[^>]+>/g,'').split(/\r?\n/).filter(s=>!/^WEBVTT|^\d+$|-->|^Kind:|^Language:/.test(s)).join(' '));
}
async function publicPost(url,platform,preview=false){
  const tiktok=platform==='TikTok';
  const host=tiktok?'tiktok.com':'instagram.com';
  let uri=new URL(url);
  if(uri.hostname===host)uri.hostname='www.'+host;
  for(let n=0;n<3;n++){
    if(!allowed(uri,[host]))return {};
    const res=await limited(uri);
    if(res.status>=300 && res.status<400 && res.headers.get('location')){
      uri=new URL(res.headers.get('location'),uri);
      continue;
    }
    if(!res.ok)return {};
    const html=await res.text();
    let author,title,track,image,counters,published;
    if(tiktok){
      const source=html.match(/<script[^>]+id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/)?.[1];
      const item=JSON.parse(source||'{}').__DEFAULT_SCOPE__?.['webapp.video-detail']?.itemInfo?.itemStruct;
      author=item?.author?.uniqueId||uri.pathname.match(/^\/@([\w.-]+)\/video\//)?.[1];
      title=item?.desc;
      image=item?.video?.cover;
      if(item?.createTime)published=new Date(Number(item.createTime)*1000).toISOString().slice(0,10);
      if(item?.stats)counters={views:item.stats.playCount,likes:item.stats.diggCount,comments:item.stats.commentCount,shares:item.stats.shareCount,duration:item.video?.duration};
      track=item?.video?.subtitleInfos?.[0]?.Url;
    }else{
      const meta=html.match(/property="og:title"\s+content="([^"]+)"/i)?.[1]||'';
      author=meta.match(/(?:^|\()@([\w.]+)/)?.[1];
      title=meta.split(/ on Instagram: | sur Instagram : /).at(-1);
      image=plain(html.match(/property="og:image"\s+content="([^"]+)"/i)?.[1]);
      published=html.match(/(?:article:published_time|video:release_date)"\s+content="(\d{4}-\d{2}-\d{2})/i)?.[1];
      const encoded=html.match(/"video_subtitles_uri"\s*:\s*("(?:[^"\\]|\\.)*")/)?.[1];
      if(encoded)track=JSON.parse(encoded);
    }
    let transcript='';
    if(preview)return {title,author,image,counters,published};
    if(track && allowed(new URL(track),tiktok?['tiktokcdn.com','tiktokv.com','tiktokcdn-us.com']:['cdninstagram.com','fbcdn.net'])){
      const captions=await limited(track,{},500000);
      if(captions.ok){
        const raw=await captions.text();
        if(/^WEBVTT/.test(raw.trim()))transcript=vtt(raw);
      }
    }
    return {author,title,transcript};
  }
  return {};
}
export async function inspectLink(db,input,providers={}){
  const {platform,url}=social(input.url);
  const known=db.prepare(`SELECT * FROM competitors c WHERE avatar=? AND platform=?
    AND coalesce((SELECT json_extract(data,'$.unverified') FROM brand_log
      WHERE competitor=c.id ORDER BY rowid DESC LIMIT 1),0)=0`).all(input.avatar,platform);
  const existing=db.prepare('SELECT title,competitor,transcript FROM sources WHERE avatar=? AND url=? ORDER BY consentAt DESC LIMIT 1').get(input.avatar,url);
  let title=existing?.title||'',author='',profile='',channel='',transcript=existing?.transcript||'';
  if(platform==='TikTok')author=new URL(url).pathname.match(/^\/@([\w.-]+)\/video\//)?.[1]||'';
  if(!existing?.transcript){
    const meta=platform==='Instagram'?Promise.resolve({}):(providers.oembed||oembed)(url,platform).catch(()=>({}));
    if(platform==='YouTube'){
      try{
        const result=await (providers.youtube||fetchTranscript)(new URL(url).searchParams.get('v'),{videoDetails:true,videoFetch:ytFetch,playerFetch:ytFetch,transcriptFetch:ytFetch});
        title ||= result.videoDetails?.title;
        channel=result.videoDetails?.channelId;
        transcript=toPlainText(result.segments);
      }catch{}
    }else{
      const post=await (providers.post||publicPost)(url,platform).catch(()=>({}));
      author ||= post.author; title ||= post.title; transcript=post.transcript||'';
    }
    const info=await meta;
    title ||= info.title;
    if(info.author_url){
      try{const p=social(info.author_url,true);if(p.platform===platform)profile=p.url;}catch{}
    }
  }
  if(!profile&&author&&/^[\w.-]+$/.test(author))profile=platform==='TikTok'?'https://tiktok.com/@'+author:'https://instagram.com/'+author;
  const match=known.find(c=>(profile&&handle(c.url)===handle(profile)) || (channel&&new URL(c.url).pathname==='/channel/'+channel));
  return {platform,url,title:plain(title).slice(0,160),competitor:existing?.competitor||match?.id||'',profile,
    transcript:plain(transcript).slice(0,20000),truncated:transcript.length>20000,stored:!!existing?.transcript,
    audio:!!process.env.SUPADATA_API_KEY && process.env.SUPADATA_ENABLED==='true'};
}

export async function transcribe(input,env=process.env,fetcher=limited){
  check(env.SUPADATA_ENABLED==='true' && env.SUPADATA_API_KEY && input.approved===true,'Transcription audio désactivée.',403);
  let path;
  if(input.job){
    check(/^[\w-]{1,120}$/.test(input.job),'Identifiant incorrect.');
    path='/'+input.job;
  }else{
    const {url}=social(input.url);
    path='?text=true&mode=auto&url='+encodeURIComponent(url);
  }
  const res=await fetcher('https://api.supadata.ai/v1/transcript'+path,{headers:{'x-api-key':env.SUPADATA_API_KEY}},1000000);
  check(res.ok,'Transcription indisponible. Vérifie la vidéo et le quota Supadata.',502);
  const data=await res.json();
  check(data.status!=='failed','La plateforme n’a pas fourni l’audio.',422);
  if(data.jobId||['queued','active'].includes(data.status))return {job:data.jobId||input.job};
  const text=plain(Array.isArray(data.content)?data.content.map(t=>t.text).join(' '):data.content);
  check(text,'Aucune parole détectée.');
  return {transcript:text.slice(0,20000),truncated:text.length>20000};
}

// No local workspace, files, secrets or arbitrary URLs are exposed on this endpoint.
export async function desktopCaptions(req,res){
  if(process.env.VERCEL||req.headers.host!=='127.0.0.1:4173'||req.headers.origin!=='https://www.shopway.ai'||req.socket.remoteAddress!=='127.0.0.1'){
    res.writeHead(403);res.end();return;
  }
  res.setHeader('Access-Control-Allow-Origin','https://www.shopway.ai');
  res.setHeader('Vary','Origin');
  res.setHeader('Cache-Control','no-store');
  if(req.method==='OPTIONS'){
    res.setHeader('Access-Control-Allow-Methods','GET');
    res.setHeader('Access-Control-Allow-Headers','X-Shopway-Captions');
    res.writeHead(204);res.end();return;
  }
  const vid=new URL(req.url,'http://127.0.0.1:4173').searchParams.get('video');
  if(req.method!=='GET'||req.headers['x-shopway-captions']!=='youtube'||!vid||!/^[a-zA-Z0-9_-]{11}$/.test(vid)){
    res.writeHead(400);res.end();return;
  }
  let transcript='';
  try{
    const segments=await fetchTranscript(vid,{videoFetch:ytFetch,playerFetch:ytFetch,transcriptFetch:ytFetch});
    transcript=plain(toPlainText(segments));
  }catch{}
  res.writeHead(200,{'Content-Type':'application/json;charset=utf-8'});
  res.end(JSON.stringify({transcript:transcript.slice(0,20000),truncated:transcript.length>20000}));
}

// No credentials or paid requests. Social CDN addresses are returned only for the preview.
export async function discover({url:raw}) {
  const {platform,url}=social(raw);
  const [post,embed]=await Promise.all([
    platform==='YouTube'?{}:publicPost(url,platform,true).catch(()=>({})),
    platform==='Instagram'?{}:oembed(url,platform).catch(()=>({}))
  ]);
  const image=post.image||embed.thumbnail_url;
  const remote=image&&URL.canParse(image)&&allowed(new URL(image),['ytimg.com','tiktokcdn.com','tiktokcdn-us.com','tiktokcdn-eu.com','tiktokv.com','cdninstagram.com','fbcdn.net'])?image:'';
  return {title:plain(post.title||embed.title).slice(0,160),remote,author:post.author,...post.counters,published:post.published};
}
