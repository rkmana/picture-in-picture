import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlayer} from '../script.js';

class Element extends EventTarget {
 constructor(){super();this.dataset={};this.disabled=false;this.readyState=0;this.videoWidth=0;this.value='';}
 fire(name){this.dispatchEvent(new Event(name));}
 load(){this.readyState=0;this.videoWidth=0;this.error=null;}
 play(){return Promise.resolve();}
 pause(){}
 removeAttribute(name){delete this[name];}
}
function fixture({capture,standard=true,webKit=false,secure=true}={}){
 const elements=Object.fromEntries(['video','screen','file','sample','pip','stop','status','empty','source','support'].map(k=>[k,new Element()]));
 const doc={getElementById:k=>elements[k],pictureInPictureEnabled:standard,pictureInPictureElement:null};
 const video=elements.video;const revoked=[];
 if(standard){
  video.requestPictureInPicture=async()=>{doc.pictureInPictureElement=video;video.fire('enterpictureinpicture');};
  doc.exitPictureInPicture=async()=>{doc.pictureInPictureElement=null;video.fire('leavepictureinpicture');};
 }
 if(webKit){
  video.webkitPresentationMode='inline';
  video.webkitSupportsPresentationMode=()=>video.readyState>=1;
  video.webkitSetPresentationMode=mode=>{video.webkitPresentationMode=mode;video.fire('webkitpresentationmodechanged');};
 }
 const win=new EventTarget();win.isSecureContext=secure;
 win.navigator={mediaDevices:capture?{getDisplayMedia:capture}:{}};
 win.URL={createObjectURL:()=> 'blob:video',revokeObjectURL:u=>revoked.push(u)};
 const player=createPlayer(doc,win);
 const ready=()=>{video.readyState=1;video.videoWidth=640;video.fire('loadedmetadata');};
 return {elements,doc,video,win,player,ready,revoked};
}
function media(){
 const track=new EventTarget();track.readyState='live';track.stopped=0;track.stop=()=>{track.stopped++;track.readyState='ended';};
 return {track,getTracks:()=>[track],getVideoTracks:()=>[track]};
}
function named(name){return Object.assign(new Error(name),{name});}

test('screen permission is never requested at load; canceled request is retryable',async()=>{
 let tries=0;const live=media();
 const x=fixture({capture:async options=>{assert.deepEqual(options,{video:true,audio:false});if(++tries===1)throw named('NotAllowedError');return live;}});
 assert.equal(tries,0);assert.ok(x.elements.pip.disabled);
 await x.player.share();assert.equal(x.elements.screen.disabled,false);assert.match(x.elements.status.textContent,/try again/);
 await x.player.share();assert.equal(x.video.srcObject,live);
 x.ready();assert.equal(x.elements.pip.disabled,false);
});

test('rejected PiP unlocks the button; retry, exit and stop all work',async()=>{
 const live=media();const x=fixture({capture:async()=>live});
 await x.player.share();x.ready();
 const open=x.video.requestPictureInPicture;
 x.video.requestPictureInPicture=async()=>{throw named('NotAllowedError');};
 await x.player.toggleFloat();
 assert.equal(x.elements.pip.disabled,false);assert.match(x.elements.status.textContent,/Couldn’t/);
 x.video.requestPictureInPicture=open;
 await x.player.toggleFloat();assert.equal(x.doc.pictureInPictureElement,x.video);
 await x.player.toggleFloat();assert.equal(x.doc.pictureInPictureElement,null);assert.equal(live.track.stopped,0);
 x.elements.stop.fire('click');assert.equal(live.track.stopped,1);assert.equal(x.video.srcObject,null);assert.equal(x.elements.pip.disabled,true);
});

test('ending a source clears the preview even after a canceled replacement attempt',async()=>{
 const old=media();let calls=0;const x=fixture({capture:async()=>{if(++calls>1)throw named('AbortError');return old;}});
 await x.player.share();x.ready();
 await x.player.share();assert.equal(x.video.srcObject,old);
 old.track.dispatchEvent(new Event('ended'));assert.equal(x.video.srcObject,null);assert.match(x.elements.status.textContent,/ended/);
});

test('switching source while picker is open stops a late arriving stream',async()=>{
 const live=media();let resolve;const x=fixture({capture:()=>new Promise(r=>resolve=r)});
 const waiting=x.player.share();x.elements.sample.fire('click');resolve(live);await waiting;
 assert.equal(live.track.stopped,1);assert.equal(x.video.src,'./sample.mp4');assert.equal(x.elements.screen.disabled,false);
});

test('unsupported browsers and insecure origins keep inline playback usable',async()=>{
 const x=fixture({capture:async()=>media(),standard:false,secure:false});
 assert.equal(x.elements.screen.disabled,true);assert.match(x.elements.support.textContent,/still open a video/);
 x.elements.sample.fire('click');x.ready();assert.equal(x.video.hidden,false);
 assert.equal(x.elements.pip.disabled,true);assert.match(x.elements.support.textContent,/watching here/);
});

test('Safari-style presentation mode, replacement and page exit clean up local URLs',async()=>{
 const x=fixture({standard:false,webKit:true});
 x.elements.file.files=[{name:'example.mp4',type:'video/mp4'}];x.elements.file.fire('change');x.ready();
 assert.equal(x.elements.pip.disabled,false);await x.player.toggleFloat();
 assert.equal(x.video.webkitPresentationMode,'picture-in-picture');
 x.win.dispatchEvent(new Event('pagehide'));assert.equal(x.video.webkitPresentationMode,'inline');
 assert.deepEqual(x.revoked,['blob:video']);assert.equal(x.elements.stop.disabled,true);
});

test('video errors surface a message and leave another source available',()=>{
 const x=fixture();x.elements.sample.fire('click');
 x.video.error={code:4};x.video.fire('error');assert.match(x.elements.status.textContent,/couldn’t play/);assert.equal(x.elements.pip.disabled,true);
 x.elements.sample.fire('click');x.ready();assert.equal(x.elements.pip.disabled,false);
});
