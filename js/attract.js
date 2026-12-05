const HbgRanking = (() => {
  const TITLE_SECONDS = 15, RANKING_SECONDS = 71.56, FADE = .35;
  const titles = ['PERSONAL', 'WORLD', 'HONEY', 'SISTER'];
  const starts = [7.1, 5.1, 3.3, 2.70, 2.05, 1.50, 1.05, .65, .30, 0];
  const durations = [2.5, 2, 1.8, .76, .62, .52, .43, .38, .33, .28];
  const metals = ['#ffda66', '#dbecff', '#f2ad88'];
  const personalKey = 'hbg-personal-1';
  const clamp = n => Math.max(0, Math.min(1, n));
  function order(a, b) {
    return b.score - a.score || a.timestamp - b.timestamp || (a.code < b.code ? -1 : a.code > b.code ? 1 : 0);
  }
  function personal() {
    try {
      const list = JSON.parse(localStorage.getItem(personalKey) || '[]');
      return list.filter(r => Number.isSafeInteger(r.score) && Number.isSafeInteger(r.timestamp) && [0,1].includes(r.characterId));
    } catch { return []; }
  }
  function save(record) {
    try {
      const list = personal();
      list.push(record);
      localStorage.setItem(personalKey, JSON.stringify(list));
      return true;
    } catch { return false; }
  }

  function create(canvas, audio) {
    const ctx = canvas.getContext('2d');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let world = [], updated = '---', board = -1, time = 0, rows = [], last = -1;
    let fadeIn = 0;
    let boardSeconds = RANKING_SECONDS / titles.length;
    if (location.protocol !== 'file:') fetch('./ranking.json', {cache:'no-cache'}).then(r => {
      if (!r.ok) throw Error();
      return r.json();
    }).then(data => {
      if (data.format !== 'HBG-score-ranking-1.1') return;
      world = [...new Set(data.codes)].map(HbgScoreCode.decode).sort(order);
      updated = data.updatedAt || '---';
    }).catch(() => {});
    // Optional soundtracks use the same BGM settings as the game.
    const tracks = {};
    let desired = '', current = '', gain = 0;
    function music(dt, target) {
      if (current !== target) gain = Math.max(0, gain - dt / FADE);
      else gain = Math.min(1, gain + dt / FADE);
      if (current && tracks[current]) {
        tracks[current].volume = gain * audio.settings.bgm.level / 10;
        tracks[current].muted = !audio.settings.bgm.enabled || audio.settings.bgm.level === 0;
      }
      if (current !== target && gain === 0) {
        tracks[current]?.pause();
        current = target;
        if (current && !Object.hasOwn(tracks,current)) {
          const m = new Audio('./assets/bgm/' + current + '.mp3');
          m.loop = current !== 'ranking'; tracks[current] = m;
          const trackName = current;
          m.onerror = () => { tracks[trackName] = null; };
        }
        const m = tracks[current];
        if (m) { m.volume = 0; m.muted = audio.settings.bgm.level === 0; m.currentTime = 0; m.play().catch(()=>{}); }
      }
      desired = target;
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { tracks[current]?.pause(); audio.stopRankingEffects(); }
      else if (current && desired === current) tracks[current]?.play().catch(()=>{});
    });
    function resumeTrack() {
      const track = tracks[current];
      if (track?.paused && current === desired && !document.hidden && audio.settings.bgm.enabled) track.play().catch(()=>{});
    }
    window.addEventListener('pointerup', resumeTrack);
    window.addEventListener('keydown', resumeTrack);
    function text(str,x,y,size,color,align='left',max=530) {
      ctx.font = size + 'px "THS VRAM", monospace';
      ctx.fillStyle = color; ctx.textAlign = align;
      ctx.fillText(str,x,y,max);
    }
    function cue(t, sound) {
      if (last < t && time >= t) audio.play([sound]);
    }
    function sparks(x,y,t,color,first) {
      if (reduced.matches || t < 0 || t > .55) return;
      ctx.save(); ctx.fillStyle = color; ctx.globalAlpha = 1 - t/.55;
      const count = first ? 18 : 6;
      for (let n=0;n<count;n++) {
        const a = n*2*Math.PI/count, radius = t*(first?140:50);
        const px=x+Math.cos(a)*radius, py=y+Math.sin(a)*radius+t*t*45;
        ctx.fillRect(px-2,py-2,4,4);
        if (first && n%3===0) { ctx.fillRect(px-5,py-1,10,2);ctx.fillRect(px-1,py-5,2,10); }
      }
      ctx.restore();
    }
    function draw() {
      ctx.fillStyle='#13101f';ctx.fillRect(0,0,540,960);
      ctx.strokeStyle='#866331';ctx.strokeRect(10,10,520,940);
      for (const y of [22,928]) for (const x of [20,510]) {ctx.fillStyle='#ffdb66';ctx.fillRect(x,y,9,9);}
      text('HONEY ★ BEE ★ GIRL',270,62,17,'#ffd773','center');
      text(titles[board]+' RANKING',270,112,30,'#fff3c7','center',490);
      text('H = HONEY    S = SISTER',270,143,12,'#d5bfd1','center');
      text('RK',24,176,14,'#c8b7c3');text('NAME',80,176,14,'#c8b7c3');text('TYPE',182,176,14,'#c8b7c3');
      text('DATE',295,176,14,'#c8b7c3','center');text('SCORE',514,176,14,'#c8b7c3','right');
      let label = 'COUNTING DOWN...';
      for (let i=9;i>=0;i--) {
        const y=201+i*61, color=metals[i]||'#fff0db', r=rows[i], age=time-starts[i], duration=durations[i];
        ctx.fillStyle=i<3?'#302533':'#221e2d';ctx.fillRect(19,y,502,54);
        if (age<0) continue;
        const p=clamp(age/duration);
        const shift = i>=3 && !reduced.matches ? -780*(1-p)**3 : 0;
        ctx.save();ctx.translate(0,shift);
        if (i===0 && p===1) {ctx.strokeStyle='rgba(255,212,86,'+(reduced.matches ? .8 : .7+.2*Math.sin(time*3))+')';ctx.strokeRect(20,y,500,53);}
        text(String(i+1).padStart(2,'0'),26,y+34,18,color);
        if (i>=3 || !r) {
          text(r?.name || '---',80,y+34,20,color);
          cue(starts[i]+duration,'rank-tick');
        } else {
          const chars=[...(r.name||'---')];
          chars.forEach((ch,j)=>{
            const begin=starts[i]+j*.24, flight=duration-(chars.length-1)*.24;
            const q=clamp((time-begin)/flight);
            if(time<begin)return;
            const k=reduced.matches?0:(1-q)**2;
            const targetX=90+j*26, targetY=y+28;
            const x=targetX+k*(i===2?550:i===1?-560:165)+Math.sin(q*17+j)*32*k;
            const yy=targetY+Math.sin(q*22+j)*50*k+(i===0?185*k:0);
            const landing=time-begin-flight;
            const bounce=landing>=0 && landing<.20 && !reduced.matches?5*Math.sin(Math.PI*landing/.20):0;
            ctx.save();ctx.translate(x,yy-bounce);ctx.rotate(Math.sin(q*24+j)*.42*k);
            const scale=1+(i===0?10:1.2)*k;ctx.scale(scale,scale);
            if(q<1 && !reduced.matches) {
              ctx.fillStyle='#c7edff';const wing=3+5*Math.abs(Math.sin(time*46));
              for(const sign of [-1,1]){ctx.beginPath();ctx.ellipse(sign*10,-12,7,wing,sign*.5,0,Math.PI*2);ctx.fill();}
              ctx.shadowBlur=6;ctx.shadowColor=color;
            }
            text(ch,0,8,22,color,'center');ctx.restore();
            cue(begin,'rank-buzz');cue(begin+flight,'rank-pop');sparks(targetX,targetY,landing,color,false);
          });
          cue(starts[i]+duration,['rank-first','rank-second','rank-third'][i]);
          if(i===0)sparks(442,y+26,age-duration,color,true);
        }
        if(r && (i>=3 || p===1)){
          text(r.characterId?'S':'H',205,y+34,18,color,'center');
          const date=new Date(r.timestamp+9*3600000).toISOString().slice(0,10);
          text(date,298,y+33,14,color,'center',116);
          text(String(r.score).padStart(8,'0'),513,y+34,19,color,'right',151);
        }
        if(i<3 && p<1)label=['1ST PLACE!','2ND PLACE!','3RD PLACE!'][i];
        ctx.restore();
      }
      if(time>=starts[0]+durations[0])label='FINAL RESULTS';
      text(label,270,865,22,'#ffda66','center');
      if(board>0)text('UPDATED '+updated,270,902,14,'#d5bfd1','center');
      text('PRESS ANY BUTTON',270,930,12,'#efdcba','center');
      const alpha=Math.max(1-time/FADE,1-(boardSeconds-time)/FADE,0);
      if(alpha>0){ctx.fillStyle='rgba(16,12,22,'+clamp(alpha)+')';ctx.fillRect(0,0,540,960);}
    }
    function enter(n) {
      board=n;time=0;last=-1;
      rows=(board===0?personal():world.filter(r=>board===1||r.characterId===board-2)).sort(order).slice(0,10);
      canvas.hidden=false;
      canvas.setAttribute('aria-label',titles[n]+' RANKING');
    }
    function exit() {
      board=-1;time=0;last=-1;canvas.hidden=true;fadeIn=FADE;
      audio.stopRankingEffects();
    }
    return {
      get active(){return board>=0;},
      reset(){time=0;},
      exit,
      tick(dt,onTitle,title) {
        if(document.hidden)return;
        const target=board>=0?'ranking':onTitle?'title':'';
        music(dt,audio.settings.bgm.enabled?target:'');
        if(!onTitle){time=0;title.style.opacity='';return;}
        time+=dt;
        if(board<0){
          fadeIn=Math.max(0,fadeIn-dt);
          const opacity=clamp(Math.min((TITLE_SECONDS-time)/FADE,1-fadeIn/FADE));
          title.style.opacity=opacity===1?'':String(opacity);
          if(time>=TITLE_SECONDS){boardSeconds=RANKING_SECONDS/titles.length;enter(0);}
        }else{
          const track=current==='ranking' ? tracks.ranking : null;
          const synced=track && Number.isFinite(track.duration) && track.duration>0 && (!track.paused || track.ended);
          let elapsed=board*boardSeconds+time;
          if(synced){
            boardSeconds=track.duration/titles.length;
            // A delayed audio start must not replay landing cues already shown.
            elapsed=track.ended ? track.duration : Math.max(board*boardSeconds+last,track.currentTime);
          }
          const next=Math.floor(elapsed/boardSeconds);
          if(next>=titles.length){exit();title.style.opacity='0';return;}
          if(next!==board){audio.stopRankingEffects();enter(next);}
          time=elapsed-next*boardSeconds;
        }
        if(board>=0){draw();last=time;}
      }
    };
  }
  return {create,save};
})();
