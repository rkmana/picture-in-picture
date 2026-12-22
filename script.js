export function createPlayer(doc, win=globalThis) {
 const get=id=>doc.getElementById(id);
 const video=get('video'), screen=get('screen'), file=get('file'), sample=get('sample'), pip=get('pip'), stop=get('stop');
 const media=win.navigator?.mediaDevices;
 const canShare=!!win.isSecureContext && typeof media?.getDisplayMedia==='function';
 const standard=()=>doc.pictureInPictureEnabled===true && typeof video.requestPictureInPicture==='function';
 const webkit=()=>typeof video.webkitSetPresentationMode==='function' && typeof video.webkitSupportsPresentationMode==='function';
 const safariAllowed=()=>webkit() && video.webkitSupportsPresentationMode('picture-in-picture');
 const floating=()=>doc.pictureInPictureElement===video||video.webkitPresentationMode==='picture-in-picture';
 let source='', pending=false, floatingRequest=false, generation=0, stream=null, objectUrl=null, fault=false;

 function message(text,tone='info'){get('status').textContent=text;get('status').dataset.tone=tone;}
 function ready(){return !!source&&!fault&&video.readyState>=1&&video.videoWidth>0;}
 function render(){
  screen.disabled=!canShare||pending;
  screen.textContent=pending?'Waiting for screen picker…':'Share screen';
  get('source').textContent=source||'No source';
  get('empty').hidden=!!source;
  video.hidden=!source;
  pip.textContent=floating()?'Exit Picture-in-Picture':'Enter Picture-in-Picture';
  pip.disabled=floatingRequest||(!floating()&&(!ready()||!(standard()||safariAllowed())));
  stop.disabled=!source&&!pending;
  const screenHint=canShare?'':'Screen sharing is unavailable here. You can still open a video.';
  const pipHint=standard()||safariAllowed()||(webkit()&&!ready())
   ?'A floating window depends on your browser and video.'
   :'If your browser has its own Picture-in-Picture control, use it on the video. Otherwise, keep watching here.';
  get('support').textContent=[screenHint,pipHint].filter(Boolean).join(' ');
 }
 function closeFloating(){
  if(doc.pictureInPictureElement===video && typeof doc.exitPictureInPicture==='function')return doc.exitPictureInPicture();
  if(video.webkitPresentationMode==='picture-in-picture' && webkit())return video.webkitSetPresentationMode('inline');
 }
 const stopTracks=s=>{for(const t of s?.getTracks()??[])t.stop();};
 function clear(){
  ++generation;pending=false;floatingRequest=false;fault=false;source='';
  try{Promise.resolve(closeFloating()).catch(()=>{});}catch{}
  const oldStream=stream;stream=null;stopTracks(oldStream);
  video.pause();video.srcObject=null;video.removeAttribute('src');video.load();
  if(objectUrl){win.URL.revokeObjectURL(objectUrl);objectUrl=null;}
  render();
 }
 function attemptPlay(id){
  try{Promise.resolve(video.play()).catch(()=>{if(generation===id&&source&&!fault){message('Preview ready. Use the video’s Play button to start.');render();}});}catch{}
 }
 async function share(){
  if(!canShare||pending)return;
  const ticket=++generation;
  pending=true;render();message('Choose a screen, window, or tab in your browser.');
  let selected;
  try{
   // Invoke immediately from the click. Browsers require user activation.
   selected=await media.getDisplayMedia({video:true,audio:false});
   if(ticket!==generation){stopTracks(selected);return;}
   const tracks=selected.getVideoTracks();
   if(!tracks.length||tracks.every(t=>t.readyState==='ended')){
    stopTracks(selected);message(source?'No active video track. Your current preview is still available.':'No active video track was shared. Try a different source.','warn');return;
   }
   clear();stream=selected;
   const active=generation;
   for(const track of tracks)track.addEventListener('ended',()=>{
    if(stream===selected){clear();message('Screen sharing ended. Choose a source to start again.');}
   },{once:true});
   source='Screen share';video.muted=true;video.loop=false;video.srcObject=selected;
   message('Starting screen preview…');render();attemptPlay(active);
  }catch(e){
   if(ticket===generation){
    const kept=source?' Your current preview is still available.':'';
    const reason=e?.name;
    const detail=reason==='NotAllowedError'||reason==='AbortError'
      ?'Screen sharing wasn’t started. You can try again.'
      :'Couldn’t start screen sharing. Try another screen or open a video.';
    message(detail+kept,'warn');
   }
  }finally{
   if(ticket===generation){pending=false;render();}
  }
 }
 function openVideo(url,name,local=false){
  clear();source=name;
  if(local)objectUrl=url;
  video.muted=!local;video.loop=!local;video.src=url;
  message('Loading video…');render();
  if(!local)attemptPlay(generation);
 }
 async function toggleFloat(){
  if(floatingRequest||pip.disabled)return;
  const ticket=generation;const wasFloating=floating();
  floatingRequest=true;render();
  try{
   if(wasFloating)await closeFloating();
   else if(standard())await video.requestPictureInPicture();
   else if(safariAllowed())video.webkitSetPresentationMode('picture-in-picture');
   if(ticket===generation)message(floating()?'Picture-in-Picture is open.':'Preview is on this page.');
  }catch{
   if(ticket===generation)message('Couldn’t change Picture-in-Picture. Keep watching here or try the browser’s video controls.','warn');
  }finally{
   if(ticket===generation){floatingRequest=false;render();}
  }
 }
 screen.addEventListener('click',share);
 file.addEventListener('change',()=>{
  const chosen=file.files?.[0];file.value='';
  if(!chosen)return;
  if(chosen.type&&!chosen.type.startsWith('video/')&&!/\.(mp4|m4v|mov|webm|ogv|mkv)$/i.test(chosen.name)){
   message('Choose a video file, such as MP4 or WebM.','warn');return;
  }
  try{openVideo(win.URL.createObjectURL(chosen),'Local video',true);}
  catch{message('Couldn’t open that file. Try another video.','warn');}
 });
 sample.addEventListener('click',()=>openVideo('./sample.mp4','Sample video'));
 stop.addEventListener('click',()=>{clear();message('Preview stopped. Choose another source whenever you’re ready.');});
 pip.addEventListener('click',toggleFloat);
 for(const event of ['loadedmetadata','loadeddata','resize','emptied'])video.addEventListener(event,()=>{
  if(source&&ready()&&event==='loadedmetadata')message('Preview ready.');
  render();
 });
 video.addEventListener('error',()=>{if(source&&video.error){fault=true;message('This video couldn’t play. Try a supported MP4 or WebM file.','warn');render();}});
 for(const event of ['enterpictureinpicture','leavepictureinpicture','webkitpresentationmodechanged'])video.addEventListener(event,()=>{
  if(source)message(floating()?'Picture-in-Picture is open.':'Preview is on this page.');
  render();
 });
 win.addEventListener?.('pagehide',clear);
 render();
 return {share,toggleFloat,clear};
}
if(typeof window!=='undefined'&&document.getElementById('video'))createPlayer(document,window);
