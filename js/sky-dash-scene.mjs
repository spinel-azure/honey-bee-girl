import { courses, createSkyDash } from './sky-dash.mjs?v=20261217-4';

export function mountSkyDash(root, {characterId, audio, drawHoneyGem, onExit, playerHp, source, onFinish, onTally}) {
  const canvas = root.querySelector('canvas');
  const panel = root.querySelector('#sky-panel');
  const title = root.querySelector('#sky-heading');
  const details = root.querySelector('#sky-result');
  const courseButton = root.querySelector('#sky-course');
  const start = root.querySelector('#sky-start');
  const back = root.querySelector('#sky-back');
  const pause = root.querySelector('#sky-pause');
  const abort = new AbortController();
  const keys = new Set();
  const direction = {
    ArrowLeft:[-1,0],KeyA:[-1,0],ArrowRight:[1,0],KeyD:[1,0],
    ArrowUp:[0,-1],KeyW:[0,-1],ArrowDown:[0,1],KeyS:[0,1],
  };
  let session, phase = 'menu', index = 0, finger, padInUse = false;
  let tally;
  const timer = {elapsed:0, stalled:0, position:null};
  const on = (target,type,fn) => target.addEventListener(type,fn,{signal:abort.signal});
  const show = (heading, text, action) => {
    title.textContent=heading;
    details.textContent=text;
    start.textContent=action ?? '';
    start.hidden=!action;
    courseButton.hidden=phase!=='menu' || !!onFinish;
    back.hidden=!!onFinish && (phase==='result' || phase==='loading');
    back.textContent=onFinish ? 'TITLE' : 'STAGE SELECT';
    pause.hidden=true;
    panel.hidden=false;
    (action ? start : back.hidden ? root : back).focus();
  };

  function clearInput() {
    keys.clear();
    if (finger && canvas.hasPointerCapture(finger.id)) canvas.releasePointerCapture(finger.id);
    finger=null;
  }

  function setPaused() {
    if (phase!=='play') return;
    clearInput();
    phase='pause';
    audio.pauseMusic();
    session.pause();
    show('PAUSE','','RESUME');
  }

  function complete(result) {
    phase='result';
    audio.finishBonusMusic();
    clearInput();
    const reward = settleSkyRewards(source,playerHp,result);
    tally={...result,...reward,timestamp:Date.now()};
    const pts=n=>n.toLocaleString('en-US');
    const mockHp=source.hp;
    const supplies='HP ×'+result.supplies.HP+'    BOMB ×'+result.supplies.BOMB;
    const mock=onFinish ? '' : '\nDEBUG MOCK    HP '+mockHp+' → '+reward.hp
      +'    BOMB 2 → '+reward.bombs;
    show(result.total>0 && result.gems===result.total ? 'PERFECT!' : 'TIME UP!',
      result.gems+'/'+result.total+' GEMS   +'+pts(result.gemScore)+' PTS\n'+supplies+mock+(reward.supplyBonus?'\nSUPPLY BONUS +'+pts(reward.supplyBonus)+' PTS':''),
      '');
    const label=document.createElement('strong');
    label.textContent='MAX CHAIN BONUS';
    const total=document.createElement('b');
    total.textContent='BONUS STAGE   +'+pts(reward.score)+' PTS';
    details.append(label,result.maxChain+' × 5,000 = '+pts(result.chainBonus)+' PTS',total);
    onTally?.(details, reward.score);
  }

  function launch() {
    if (phase==='menu') {
      show('HONEY SKY DASH!',characterId===1?'SISTER STING':'HONEY','START');
      return;
    }
    if (phase!=='ready') return;
    audio.resetGemPitch();
    phase='play';
    panel.hidden=true;pause.hidden=false;
    root.focus();
    session.draw();
    audio.startBonusMusic();
    session.unlock();
  }

  async function begin() {
    if (phase==='result') return;
    if (phase==='pause') {
      phase='play';panel.hidden=true;pause.hidden=false;
      root.focus();session.resume();audio.resumeBonusMusic();
      return;
    }
    if (phase!=='menu') return;
    phase='loading';
    if (!onFinish) show('','','');
    try {
      const course=await courses[index].load();
      if (abort.signal.aborted) return;
      const prepared=await createSkyDash({canvas,course,characterId,audio,drawHoneyGem,onComplete:complete});
      if (abort.signal.aborted) {prepared.dispose();return;}
      session=prepared;
      phase='ready';
      if (!onFinish) launch();
      return true;
    } catch (error) {
      if (abort.signal.aborted) return;
      phase='menu';
      if (!onFinish) show('LOAD ERROR',error.message,'START');
      return false;
    }
  }

  on(courseButton,'click',()=>{
    index=(index+1)%courses.length;
    courseButton.textContent=courses[index].title;
  });
  on(start,'click',begin);
  on(back,'click',onExit);
  on(pause,'click',setPaused);
  on(window,'blur',setPaused);
  on(document,'visibilitychange',()=>{if(document.hidden)setPaused();});
  on(root,'keydown',event=>{
    if (phase==='play' && Object.hasOwn(direction,event.code)) {
      event.preventDefault();keys.add(event.code);
    } else if (!event.repeat && ['Escape','KeyP'].includes(event.code)) {
      event.preventDefault();event.stopPropagation();
      if (phase==='play') setPaused();
      else if (phase==='pause' && event.code==='KeyP') begin();
      else if (!onFinish || phase==='menu') onExit();
    }
    if (phase==='play') session.unlock();
  });
  on(root,'keyup',event=>keys.delete(event.code));
  on(canvas,'pointerdown',event=>{
    if (phase!=='play'||finger||event.button!==0) return;
    event.preventDefault();session.unlock();
    canvas.setPointerCapture(event.pointerId);
    finger={id:event.pointerId,x:event.clientX,y:event.clientY};
  });
  on(canvas,'pointermove',event=>{
    if (phase!=='play'||finger?.id!==event.pointerId) return;
    const box=canvas.getBoundingClientRect();
    session.drag((event.clientX-finger.x)*540/box.width,(event.clientY-finger.y)*960/box.height);
    finger.x=event.clientX;finger.y=event.clientY;
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    on(canvas,type,event=>{if(finger?.id===event.pointerId) finger=null;});
  }

  courseButton.textContent=courses[index].title;

  return {
    prepare: begin, launch,
    get loading() { return phase === 'loading'; },
    frame(delta,pad,connected) {
      if (phase==='result' && onFinish) {
        if (delta>0 && audio.clearJingleComplete(timer, Math.min(delta,.25))) {
          phase='done';
          audio.stopJingle();
          onFinish(tally);
        }
        return;
      }
      if (!connected && padInUse) {padInUse=false;setPaused();}
      if (connected && (pad.dx||pad.dy||pad.pause)) padInUse=true;
      if (phase==='play') {
        if (pad.pause || pad.secondary) {setPaused();return;}
        let dx=pad.dx,dy=pad.dy;
        for (const key of keys) {dx+=direction[key][0];dy+=direction[key][1];}
        session.step(delta,Math.max(-1,Math.min(1,dx)),Math.max(-1,Math.min(1,dy)));
        if (phase==='play') session.draw();
      } else if (pad.secondary && !back.hidden) onExit();
      else if (pad.pause && phase==='pause') begin();
      else if (pad.confirm && panel.contains(document.activeElement)) document.activeElement.click();
      else if (pad.menuStep) {
        const buttons=[courseButton,start,back].filter(button=>!button.hidden);
        const selected=buttons.indexOf(document.activeElement);
        buttons[Math.max(0,Math.min(buttons.length-1,selected+pad.menuStep))]?.focus();
      }
    },
    dispose(){
      if (phase==='play' || phase==='pause') audio.pauseMusic();
      if (phase==='result' && !onFinish) audio.stopJingle();
      abort.abort();clearInput();session?.dispose();
    },
  };
}
