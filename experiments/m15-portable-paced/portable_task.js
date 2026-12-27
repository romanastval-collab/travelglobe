// M15 portable startup-only task backend; no global polyfills or animation changes.
function m15PacedBackend(allowChannel){
  if(typeof globalThis.AbortController!=='function')return null;
  if(typeof globalThis.scheduler?.postTask==='function')return 'scheduler';
  if(allowChannel&&typeof globalThis.MessageChannel==='function')return 'message-channel';
  return null;
}
function m15PostTask(backend,run,signal){
  if(backend==='scheduler'){
    try{return globalThis.scheduler.postTask(run,{priority:'user-visible',signal});}
    catch(e){return Promise.reject(e);}
  }
  if(backend!=='message-channel')return Promise.reject(Error('Unsupported M15 task backend'));
  return new Promise((resolve,reject)=>{
    if(signal.aborted){reject(signal.reason||Error('M15 task aborted'));return;}
    let channel=null,done=false;
    const finish=()=>{
      if(done)return false;
      done=true;
      signal.removeEventListener('abort',abort);
      if(channel){
        channel.port1.onmessage=null;channel.port1.onmessageerror=null;
        channel.port1.close();channel.port2.close();channel=null;
      }
      return true;
    };
    const abort=()=>{if(finish())reject(signal.reason||Error('M15 task aborted'));};
    try{
      channel=new globalThis.MessageChannel();
      signal.addEventListener('abort',abort,{once:true});
      channel.port1.onmessage=()=>{
        if(signal.aborted){abort();return;}
        if(!finish())return;
        try{resolve(run());}catch(e){reject(e);}
      };
      channel.port1.onmessageerror=()=>{if(finish())reject(Error('M15 channel message error'));};
      channel.port2.postMessage(null);
    }catch(e){if(finish())reject(e);}
  });
}
