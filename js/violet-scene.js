// Stage 4 -> Violet Greenhouse -> demo results or debug Stage 5.
function violetTransfer(source, maxHp, onContinue) {
  let next, closed = false;
  return {
    settle({score, supplies}) {
      if (!next && !closed) {
        const reward = settleSkyRewards(source, maxHp, {score,supplies});
        next = Object.freeze({
          characterId: source.characterId, powerLevel: source.powerLevel,
          score: source.score + reward.score, hp: reward.hp, bombs: reward.bombs,
          supplyBonus: reward.supplyBonus,
        });
      }
      return next;
    },
    confirm() {
      if (!next || closed) return;
      closed = true;
      onContinue(next);
    },
    cancel() { closed = true; },
  };
}

async function mountViolet(root, {source, maxHp, audio, sky, drawHoneyGem, onExit, onContinue, onTally, preview, demoFinal = false, autoContinue = false}) {
  const canvas = root.querySelector('canvas');
  const panel = root.querySelector('#sky-panel');
  const pauseButton = root.querySelector('#sky-pause');
  const start = root.querySelector('#sky-start');
  const back = root.querySelector('#sky-back');
  const course = root.querySelector('#sky-course');
  const heading = root.querySelector('#sky-heading');
  const details = root.querySelector('#sky-result');
  const next = root.querySelector('#violet-next');
  const summary = root.querySelector('#violet-summary');
  const jingleEnd = 4.5;
  let departure = 0, resultTime = 0;
  // Only the playable demo holds on the castle for a closing title.
  const departureEnd = demoFinal ? 7.25 : 5.5;
  const transfer = violetTransfer(source, maxHp, onContinue);
  const abort = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, {signal:abort.signal});
  const keys = new Set();
  let phase = 'ready', finger, usingPad = false, guard = 0;
  const session = await createVioletGreenhouse(canvas, source.characterId, audio, sky.images, result => {
    if (phase !== 'play') return;
    phase = 'result';
    clearInput();
    const carry = transfer.settle(result);
    onTally?.(carry.score - source.score);
    guard = .4;
    next.hidden = false;
    next.disabled = true;
    next.textContent = demoFinal ? 'FINISH' : 'INTO THE HIVE!';
    root.querySelector('#violet-carry').textContent = 'HP ' + carry.hp + ' / ' + maxHp +
      '    BOMB ' + carry.bombs + ' / 3';
    summary.hidden = false;
    root.focus();
    return carry.supplyBonus;
  }, {...sky, drawHoneyGem});
  function clearInput() {
    keys.clear();
    if (finger && canvas.hasPointerCapture(finger.id)) canvas.releasePointerCapture(finger.id);
    finger = null;
  }
  function pause() {
    if (phase !== 'play' || !session.playing) return;
    phase = 'paused';
    clearInput();
    audio.pauseMusic();
    session.silence();
    heading.textContent = 'PAUSE';
    details.textContent = 'VIOLET GREENHOUSE';
    course.hidden = true;
    start.textContent = 'RESUME';
    back.textContent = preview ? 'STAGE SELECT' : 'TITLE';
    panel.hidden = start.hidden = back.hidden = false;
    pauseButton.hidden = true;
    start.focus();
  }
  function resume() {
    if (phase !== 'paused' && phase !== 'ready') return;
    if (phase==='ready') {
      audio.resetGemPitch();
      audio.startBonusMusic();
    } else audio.resumeBonusMusic();
    phase = 'play';
    panel.hidden = true;
    pauseButton.hidden = false;
    root.focus();
    session.unlock();
  }
  function confirm() {
    if (phase !== 'result' || guard>0) return;
    phase = 'departure';
    audio.startBonusMusic('departure');
    next.disabled = true;
    root.focus();
  }
  on(pauseButton,'click',pause);
  on(start,'click',resume);
  on(back,'click',() => { if (phase==='paused') onExit(); });
  on(next,'click',confirm);
  on(window,'blur',pause);
  on(document,'visibilitychange',() => {
    if (phase==='departure') {
      if (departure < jingleEnd) {
        if (document.hidden) audio.pauseMusic();
        else audio.resumeBonusMusic();
      }
      return;
    }
    if (document.hidden) {
      if (phase==='play' && session.playing) pause();
      else if (phase!=='ready') audio.pauseMusic();
    } else if (phase!=='paused' && phase!=='ready') audio.resumeBonusMusic();
  });
  on(root,'keydown',e=>{
    const k=e.code;
    if (k==='Tab') return;
    if (phase==='paused' && (k==='Enter'||k==='Space') && !e.repeat) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat || phase==='departure') return;
    if (phase==='result') {
      if (k==='Enter'||k==='Space') confirm();
      return;
    }
    if (k==='Escape'||k==='KeyP') return phase==='paused'?resume():pause();
    if (phase==='paused') {
      if (k==='ArrowUp'||k==='ArrowDown') (document.activeElement===back?start:back).focus();
      return;
    }
    if (k==='KeyM') session.toggleMute();
    keys.add(k);
    session.unlock();
  });
  on(root,'keyup',e=>keys.delete(e.code));
  on(canvas,'pointerdown',e=>{
    if (phase!=='play'||!session.playing||finger||e.button!==0) return;
    session.unlock();
    const r=canvas.getBoundingClientRect();
    if ((e.clientX-r.left)*540/r.width>450) {
      const y=(e.clientY-r.top)*960/r.height;
      if (y<96) return pause();
      if (y>905) return session.toggleMute();
    }
    if (!session.canDrag) return;
    canvas.setPointerCapture(e.pointerId);
    finger={id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  on(canvas,'pointermove',e=>{
    if (phase!=='play'||finger?.id!==e.pointerId) return;
    const r=canvas.getBoundingClientRect();
    session.drag((e.clientX-finger.x)*540/r.width,(e.clientY-finger.y)*960/r.height);
    finger.x=e.clientX;finger.y=e.clientY;
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])
    on(canvas,type,e=>{if (finger?.id===e.pointerId) finger=null;});
  const held=(a,b)=>Number(keys.has(a)||keys.has(b));
  return {
    violet:true,
    launch(){
      resume();
      session.draw();
      if (document.hidden) pause();
    },
    frame(dt,pad,connected){
      if (dt<=0 || phase==='disposed') return;
      if (phase==='departure') {
        if (document.hidden) return;
        const previous = departure;
        departure = Math.min(departureEnd, departure+Math.min(.1,dt));
        // Keep the closing hold silent even if media playback started late.
        if (previous < jingleEnd && departure >= jingleEnd-1e-7) {
          departure = Math.max(departure, jingleEnd);
          audio.pauseMusic();
        }
        const fade = Math.min(1,departure/.5);
        summary.style.opacity = String(1-fade*fade*(3-2*fade));
        summary.hidden = departure>=.5;
        session.step(dt,0,0);
        session.draw(departure, demoFinal, departureEnd);
        if (departure>=departureEnd-1e-7) transfer.confirm();
        return;
      }
      if (phase==='result') {
        guard=Math.max(0,guard-dt);
        next.disabled=guard>0;
        session.step(dt,0,0);
        session.draw();
        resultTime += Math.min(dt, .1);
        if (pad.confirm || (autoContinue && resultTime >= 4)) confirm();
        return;
      }
      if (phase==='paused') {
        if (pad.menuStep) (document.activeElement===back?start:back).focus();
        if (pad.pause) resume();
        else if (pad.confirm) (document.activeElement===back?back:start).click();
        return;
      }
      if (!connected && usingPad) {usingPad=false;pause();return;}
      if (connected && (pad.dx||pad.dy||pad.pause||pad.confirm)) usingPad=true;
      if (session.playing && pad.pause) return pause();
      if (pad.sound) session.toggleMute();
      const dx=pad.dx+held('KeyD','ArrowRight')-held('KeyA','ArrowLeft');
      const dy=pad.dy+held('KeyS','ArrowDown')-held('KeyW','ArrowUp');
      session.step(dt,dx,dy);
      if (!session.playing) {pauseButton.hidden=true; clearInput();}
      session.draw();
    },
    dispose(){
      phase='disposed';
      transfer.cancel();
      abort.abort();
      clearInput();
      audio.pauseMusic();
      session.dispose();
      panel.hidden=pauseButton.hidden=next.hidden=summary.hidden=true;
      summary.style.opacity='';
      root.querySelector('#violet-best').hidden = true;
      next.disabled=false;
    },
  };
}
if (typeof module!=='undefined') module.exports={violetTransfer};
