import { useEffect, useRef, useState, useCallback } from "react";

const W = 390, H = 760;
const CX = W / 2, CY = H / 2 - 10;
const RING_R = 105;
const HIT_ZONE = 34;
const SHAPE_R = 22;
const MAX_LIVES = 3;
const STORAGE_KEY = "pulse_v4";

// ─── THEMES ───────────────────────────────────────────────────────────────────
const THEMES = [
  { id: "space",  name: "DARK SPACE",  cost: 0,   bg1: "#020008", bg2: "#0a0020", ringColor: "#4488ff", ringGlow: "#2255dd", accent: "#88aaff", stars: true,
    palette: [{ fill: "#FF2D55", glow: "#FF2D55" },{ fill: "#00E5FF", glow: "#00E5FF" },{ fill: "#69FF47", glow: "#69FF47" },{ fill: "#FFD000", glow: "#FFD000" },{ fill: "#BF5FFF", glow: "#BF5FFF" },{ fill: "#FF6B35", glow: "#FF6B35" }] },
  { id: "neon",   name: "NEON CITY",   cost: 50,  bg1: "#000510", bg2: "#001025", ringColor: "#00ffcc", ringGlow: "#00cc99", accent: "#00ffcc", grid: true,
    palette: [{ fill: "#00FFCC", glow: "#00FFCC" },{ fill: "#FF00AA", glow: "#FF00AA" },{ fill: "#FFEE00", glow: "#FFEE00" },{ fill: "#00AAFF", glow: "#00AAFF" },{ fill: "#FF4400", glow: "#FF4400" },{ fill: "#AA00FF", glow: "#AA00FF" }] },
  { id: "ocean",  name: "DEEP OCEAN",  cost: 80,  bg1: "#000818", bg2: "#001530", ringColor: "#0088ff", ringGlow: "#0055cc", accent: "#00ccff", bubbles: true,
    palette: [{ fill: "#00DDFF", glow: "#00DDFF" },{ fill: "#0055FF", glow: "#0055FF" },{ fill: "#00FFAA", glow: "#00FFAA" },{ fill: "#AADDFF", glow: "#AADDFF" },{ fill: "#FF88CC", glow: "#FF88CC" },{ fill: "#88FFEE", glow: "#88FFEE" }] },
  { id: "lava",   name: "LAVA CORE",   cost: 120, bg1: "#100000", bg2: "#200500", ringColor: "#ff4400", ringGlow: "#cc2200", accent: "#ff6600", embers: true,
    palette: [{ fill: "#FF4400", glow: "#FF4400" },{ fill: "#FF8800", glow: "#FF8800" },{ fill: "#FFDD00", glow: "#FFDD00" },{ fill: "#FF0022", glow: "#FF0022" },{ fill: "#FF2255", glow: "#FF2255" },{ fill: "#FF6633", glow: "#FF6633" }] },
  { id: "aurora", name: "AURORA",      cost: 200, bg1: "#000a08", bg2: "#001a12", ringColor: "#88ff44", ringGlow: "#44cc22", accent: "#aaffcc", aurora: true,
    palette: [{ fill: "#88FF44", glow: "#88FF44" },{ fill: "#44FFCC", glow: "#44FFCC" },{ fill: "#AA44FF", glow: "#AA44FF" },{ fill: "#FF44AA", glow: "#FF44AA" },{ fill: "#44AAFF", glow: "#44AAFF" },{ fill: "#FFCC44", glow: "#FFCC44" }] },
];

const LEVELS = [
  { n:1,  label:"AWAKENING", target:8,   interval:1600, maxActive:1, speedMult:0.65 },
  { n:2,  label:"RISING",    target:20,  interval:1250, maxActive:2, speedMult:0.92 },
  { n:3,  label:"SURGE",     target:38,  interval:980,  maxActive:2, speedMult:1.28 },
  { n:4,  label:"STORM",     target:60,  interval:790,  maxActive:3, speedMult:2.0  },
  { n:5,  label:"FRENZY",    target:88,  interval:670,  maxActive:3, speedMult:2.4  },
  { n:6,  label:"CHAOS",     target:122, interval:570,  maxActive:4, speedMult:2.85 },
  { n:7,  label:"OVERDRIVE", target:162, interval:480,  maxActive:4, speedMult:3.3  },
  { n:8,  label:"CRITICAL",  target:210, interval:410,  maxActive:5, speedMult:3.8  },
  { n:9,  label:"MELTDOWN",  target:265, interval:350,  maxActive:5, speedMult:4.4  },
  { n:10, label:"∞ INFINITE",target:999, interval:300,  maxActive:6, speedMult:5.0  },
];

const EXTREME_LEVEL = { n:11, label:"EXTREME", target:999, interval:260, maxActive:6, speedMult:6.5 };

const EVENTS = [
  { id:"speedburst", label:"⚡ SPEED BURST",  color:"#FFD000", duration:220 },
  { id:"ghost",      label:"👻 GHOST MODE",   color:"#aaaaff", duration:280 },
  { id:"double",     label:"🔥 DOUBLE FIRE",  color:"#FF4400", duration:180 },
  { id:"tiny",       label:"🔬 MICRO BALLS",  color:"#00FFCC", duration:260 },
  { id:"spiral",     label:"🌀 SPIRAL",       color:"#BF5FFF", duration:240 },
  { id:"darkness",   label:"🌑 DARKNESS",     color:"#888888", duration:200 },
];

// ─── AUDIO ────────────────────────────────────────────────────────────────────
function getAC() {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!window.__pAC4) window.__pAC4 = new AC();
  return window.__pAC4;
}
function tone(freq, dur, type="sine", vol=0.08, delay=0) {
  const ac = getAC(); if (!ac) return;
  if (ac.state === "suspended") ac.resume();
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, ac.currentTime + delay);
  g.gain.linearRampToValueAtTime(vol, ac.currentTime + delay + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + delay + dur);
  o.connect(g); g.connect(ac.destination);
  o.start(ac.currentTime + delay);
  o.stop(ac.currentTime + delay + dur);
}
function playHit(combo) {
  const notes = [523,587,659,740,831,932,1047,1175,1319,1568,1760,2093];
  const f = notes[Math.min(combo-1, notes.length-1)];
  tone(f, 0.14, "sine", 0.1);
  if (combo >= 3) tone(f*2, 0.1, "triangle", 0.04);
  if (combo >= 7) tone(f*0.5, 0.2, "sine", 0.05);
}
function playMiss() { tone(160, 0.25, "sawtooth", 0.07); tone(100, 0.2, "square", 0.04, 0.07); }
function playLevelUp() { [523,659,784,1047,1568].forEach((f,i)=>tone(f,0.22,"triangle",0.06,i*0.065)); }
function playEvent() { tone(880,0.08,"sine",0.05); tone(1100,0.12,"sine",0.05,0.07); }
function playUnlock() { [523,784,1047,1568,2093].forEach((f,i)=>tone(f,0.18,"triangle",0.06,i*0.055)); }
function playGameOver() { [440,370,311,262].forEach((f,i)=>tone(f,0.25,"sawtooth",0.06,i*0.12)); }
function playTutorialPing() { tone(1047,0.1,"sine",0.06); }

// ─── STORAGE ─────────────────────────────────────────────────────────────────
function loadSave() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"); } catch { return {}; }
}
function writeSave(data) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch {}
}

// ─── HELPERS ─────────────────────────────────────────────────────────────────
let uid = 0;
function easeOut(t) { return 1-(1-t)**3; }
function easeOutBack(t) { return 1+2.70158*(t-1)**3+1.70158*(t-1)**2; }
function roundRect(ctx,x,y,w,h,r) {
  ctx.beginPath();
  ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y); ctx.quadraticCurveTo(x+w,y,x+w,y+r);
  ctx.lineTo(x+w,y+h-r); ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  ctx.lineTo(x+r,y+h); ctx.quadraticCurveTo(x,y+h,x,y+h-r);
  ctx.lineTo(x,y+r); ctx.quadraticCurveTo(x,y,x+r,y);
  ctx.closePath();
}

function makeShape(lvl, theme, event, extreme=false) {
  const angle = Math.random() * Math.PI * 2;
  const dist = Math.max(W,H) * 0.76;
  let spd = (3.4 + lvl.n * 0.38) * lvl.speedMult * (extreme ? 1.3 : 1);
  if (event?.id === "speedburst") spd *= 1.65;
  if (event?.id === "tiny") spd *= 0.85;
  const pal = theme.palette;
  const colorIdx = Math.floor(Math.random() * Math.min(pal.length, lvl.n+2));
  const dx = -(Math.cos(angle)*dist), dy = -(Math.sin(angle)*dist);
  const len = Math.sqrt(dx*dx+dy*dy);
  let r = SHAPE_R;
  if (event?.id === "tiny") r = 11;
  if (event?.id === "double") r = SHAPE_R*1.15;
  return {
    id: uid++, angle,
    x: CX+Math.cos(angle)*dist, y: CY+Math.sin(angle)*dist,
    vx: (dx/len)*spd, vy: (dy/len)*spd,
    colorIdx, r, alpha:1, scale:1, hit:false, missed:false,
    trail:[], spin:Math.random()*Math.PI*2,
    ghost: event?.id==="ghost",
    dark: event?.id==="darkness",
    spiral: event?.id==="spiral",
    spiralAngle: angle, spiralDist: dist,
    spawnFlash: 1,
  };
}

// ─── MAIN ─────────────────────────────────────────────────────────────────────
export default function PulseV4() {
  const canvasRef = useRef(null);
  const rafRef = useRef(null);
  const saveRef = useRef(loadSave());

  // Persistent
  const [coins, setCoins] = useState(saveRef.current.coins || 0);
  const [themeList, setThemeList] = useState(THEMES.map(t => ({
    ...t, unlocked: t.cost === 0 || (saveRef.current.unlocked || []).includes(t.id)
  })));
  const [activeThemeId, setActiveThemeId] = useState(saveRef.current.theme || "space");
  const [leaderboard, setLeaderboard] = useState(saveRef.current.scores || []);
  const [extremeUnlocked, setExtremeUnlocked] = useState(saveRef.current.extreme || false);

  // UI
  const [screen, setScreen] = useState("menu");
  const [uiScore, setUiScore] = useState(0);
  const [showUnlock, setShowUnlock] = useState(null);
  const [showShare, setShowShare] = useState(null);
  const [tutorialDone, setTutorialDone] = useState(saveRef.current.tutorialDone || false);
  const [streakBonus, setStreakBonus] = useState(false);

  const g = useRef(null);
  const streakRef = useRef(saveRef.current.streak || 0);
  const lastPlayRef = useRef(saveRef.current.lastPlay || 0);

  // Save helper
  const persist = useCallback((patch) => {
    saveRef.current = { ...saveRef.current, ...patch };
    writeSave(saveRef.current);
  }, []);

  // ─── PARTICLES ────────────────────────────────────────────────────────────
  function burst(x,y,color,count=18,spd=6) {
    const s = g.current;
    for(let i=0;i<count;i++){
      const a=(i/count)*Math.PI*2+Math.random()*0.5;
      const v=spd*(0.4+Math.random()*0.8);
      s.particles.push({id:uid++,x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:1,decay:0.018+Math.random()*0.018,r:2.5+Math.random()*5.5,color:color.fill,glow:color.glow,gravity:0.05});
    }
  }
  function shockwave(x,y,color,big=false) {
    const s = g.current;
    s.shockwaves.push({id:uid++,x,y,r:10,maxR:big?RING_R*2.2:RING_R*0.9,life:1,color:color.glow,w:big?3:2});
    if(big) s.shockwaves.push({id:uid++,x:CX,y:CY,r:RING_R-5,maxR:RING_R+100,life:1,color:color.glow,w:2.5});
  }

  // ─── HIT ──────────────────────────────────────────────────────────────────
  const tryHit = useCallback(() => {
    const s = g.current;
    if(!s || s.phase!=="playing") return;
    let hit = false;
    for(const sh of s.shapes){
      if(sh.hit||sh.missed) continue;
      const dx=sh.x-CX,dy=sh.y-CY;
      const dist=Math.sqrt(dx*dx+dy*dy);
      if(Math.abs(dist-RING_R)<=HIT_ZONE+(sh.ghost?10:0)){
        sh.hit=true; sh.scale=2.0;
        s.combo++; s.maxCombo=Math.max(s.maxCombo,s.combo);
        s.score++; s.coinsEarned++;
        s.ringPulse=1; s.hitFlash=1;
        s.bgIntensity=Math.min(1,s.bgIntensity+0.4);
        const c=s.theme.palette[sh.colorIdx];
        const hitAngle=Math.atan2(dy,dx);
        s.ringSegments.forEach(seg=>{
          let diff=Math.abs(seg.angle-hitAngle);
          if(diff>Math.PI) diff=Math.PI*2-diff;
          if(diff<1.1) seg.energy=Math.min(1,seg.energy+(1-diff/1.1)*0.95);
        });
        burst(sh.x,sh.y,c,16+s.combo*2,5+s.combo*0.3);
        shockwave(sh.x,sh.y,c,s.combo>=5);
        playHit(s.combo);
        const pts=s.combo>=10?s.combo*3:s.combo>=5?s.combo*2:s.combo;
        s.scorePopups.push({id:uid++,text:`+${pts}`,x:sh.x,y:sh.y-15,life:1,vy:-2.2,color:c.fill,big:s.combo>=5});
        if(s.combo>=3){
          const labels={3:"NICE!",5:"GREAT! 🎯",7:"AMAZING! 🔥",10:"GODLIKE! 💥",15:"LEGENDARY! 🌟",20:"TRANSCENDENT! ✨"};
          const lbl=Object.entries(labels).reverse().find(([k])=>s.combo>=+k)?.[1]||(s.combo>3?`${s.combo}× CHAIN`:"");
          if(lbl) s.comboPopups.push({id:uid++,text:lbl,x:CX,y:CY+RING_R+32,life:1,vy:-0.85,color:c.fill,size:Math.min(26,12+s.combo*1.1)});
          if([5,10,15,20].includes(s.combo)){
            s.ringSegments.forEach(seg=>{seg.energy=1;});
            if(s.combo>=10) { s.shakeMag=6; s.bgIntensity=1; }
          }
        }
        // Level check
        const baseLevels = s.extreme ? [EXTREME_LEVEL] : LEVELS;
        const newLvl = s.extreme ? EXTREME_LEVEL : (LEVELS.find(l=>s.score<l.target)||LEVELS[LEVELS.length-1]);
        if(newLvl.n!==s.lvl.n){
          s.lvl=newLvl; s.levelPopup={text:`LV ${newLvl.n} — ${newLvl.label}`,life:1,color:s.theme.accent};
          playLevelUp(); s.ringSegments.forEach(seg=>{seg.energy=1;}); s.bgIntensity=1;
        }
        hit=true; break;
      }
    }
    if(!hit){
      s.combo=0; s.missFlash=0.9; s.shakeMag=8; playMiss();
      const hasActive=s.shapes.some(sh=>!sh.hit&&!sh.missed);
      if(hasActive){
        s.lives--;
        burst(CX,CY,{fill:"#FF2D55",glow:"#FF2D55"},10,4);
        if(s.lives<=0){s.phase="gameover";s.deathT=0;playGameOver();}
      }
    }
  }, []);

  // ─── INIT GAME ────────────────────────────────────────────────────────────
  function initGameState(theme, extreme=false) {
    return {
      phase:"playing",
      shapes:[],particles:[],shockwaves:[],comboPopups:[],scorePopups:[],
      bgParticles: Array.from({length:50},(_,i)=>({
        id:i,x:Math.random()*W,y:Math.random()*H,
        vx:(Math.random()-0.5)*0.3,vy:(Math.random()-0.5)*0.3,
        r:0.8+Math.random()*2.2,alpha:0.12+Math.random()*0.35,
        colorIdx:Math.floor(Math.random()*theme.palette.length),
        pulse:Math.random()*Math.PI*2,
        type:theme.stars?"star":theme.bubbles?"bubble":theme.embers?"ember":"dot",
      })),
      score:0,best:0,lives:extreme?1:MAX_LIVES,
      combo:0,maxCombo:0,
      lvl: extreme ? EXTREME_LEVEL : LEVELS[0],
      spawnTimer:500,
      ringBreath:0,ringPulse:0,
      ringSegments: Array.from({length:40},(_,i)=>({angle:(i/40)*Math.PI*2,energy:0})),
      hitFlash:0,missFlash:0,bgIntensity:0,
      shakeX:0,shakeY:0,shakeMag:0,
      lastTime:0,t:0,
      event:null,eventTimer:0,nextEventIn:280+Math.random()*350,
      levelPopup:null,
      theme, extreme,
      coinsEarned:0,
      deathT:0,
      tutorial: !saveRef.current.tutorialDone ? { step:0, timer:180, done:false } : null,
      darkOverlay: 0,
      lastLifePulse: 0,
    };
  }

  // ─── TICK ─────────────────────────────────────────────────────────────────
  const tick = useCallback((now) => {
    const canvas = canvasRef.current;
    if(!canvas){ rafRef.current=requestAnimationFrame(tick); return; }
    const ctx = canvas.getContext("2d");
    const s = g.current;
    if(!s){ rafRef.current=requestAnimationFrame(tick); return; }
    const dt = Math.min((now-(s.lastTime||now))/16.666,2.5);
    s.lastTime=now; s.t+=dt;
    s.ringBreath=(s.ringBreath+0.026*dt)%(Math.PI*2);

    if(s.phase==="playing"){
      // Tutorial
      if(s.tutorial && !s.tutorial.done){
        s.tutorial.timer -= dt;
        if(s.tutorial.timer<=0 && s.tutorial.step===0){
          s.tutorial.step=1; s.tutorial.timer=300;
          playTutorialPing();
        }
      }

      // Last life pulse
      if(s.lives===1) s.lastLifePulse=(s.lastLifePulse+0.04*dt)%(Math.PI*2);

      // Events
      s.nextEventIn-=dt;
      if(s.eventTimer>0){ s.eventTimer-=dt; if(s.eventTimer<=0){s.event=null;s.nextEventIn=220+Math.random()*320;}}
      else if(s.nextEventIn<=0 && s.score>=4){
        const ev=EVENTS[Math.floor(Math.random()*EVENTS.length)];
        s.event=ev; s.eventTimer=ev.duration;
        s.comboPopups.push({id:uid++,text:ev.label,x:CX,y:CY-RING_R-55,life:1.8,vy:-0.25,color:ev.color,size:18});
        playEvent();
      }

      // Dark event overlay
      if(s.event?.id==="darkness") s.darkOverlay=Math.min(0.82,s.darkOverlay+0.03*dt);
      else s.darkOverlay=Math.max(0,s.darkOverlay-0.04*dt);

      // Spawn
      s.spawnTimer-=16.666*dt;
      const active=s.shapes.filter(sh=>!sh.hit&&!sh.missed).length;
      const maxA=s.lvl.maxActive+(s.event?.id==="double"?2:0);
      if(s.spawnTimer<=0 && active<maxA){
        s.shapes.push(makeShape(s.lvl,s.theme,s.event,s.extreme));
        if(s.event?.id==="double"&&Math.random()<0.65) s.shapes.push(makeShape(s.lvl,s.theme,s.event,s.extreme));
        s.spawnTimer=s.lvl.interval*(0.7+Math.random()*0.55);
      }

      // Move
      s.shapes.forEach(sh=>{
        if(sh.hit){sh.alpha-=0.07*dt;sh.scale+=0.06*dt;return;}
        sh.spawnFlash=Math.max(0,sh.spawnFlash-0.06*dt);
        sh.trail.push({x:sh.x,y:sh.y});
        if(sh.trail.length>12) sh.trail.shift();
        if(sh.spiral){
          sh.spiralDist-=(3.2+s.lvl.n*0.32)*s.lvl.speedMult*dt;
          sh.spiralAngle+=0.065*dt;
          sh.x=CX+Math.cos(sh.spiralAngle)*sh.spiralDist;
          sh.y=CY+Math.sin(sh.spiralAngle)*sh.spiralDist;
        } else { sh.x+=sh.vx*dt; sh.y+=sh.vy*dt; }
        sh.spin+=0.04*dt;
        const dx=sh.x-CX,dy=sh.y-CY;
        const dist=Math.sqrt(dx*dx+dy*dy);
        if(dist<RING_R-HIT_ZONE-8&&!sh.missed){
          sh.missed=true; s.combo=0; s.lives--;
          s.missFlash=1; s.shakeMag=13+(MAX_LIVES-s.lives)*4;
          playMiss();
          burst(sh.x,sh.y,{fill:"#FF2D55",glow:"#FF2D55"},14,5);
          shockwave(CX,CY,{glow:"#FF2D55"},false);
          if(s.lives<=0){
            s.phase="gameover"; s.deathT=0; playGameOver();
          }
        }
      });
      s.shapes=s.shapes.filter(sh=>sh.alpha>0&&!sh.missed);
    }

    if(s.phase==="gameover") s.deathT=Math.min(1,(s.deathT||0)+0.013*dt);

    // Update
    s.particles.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=p.gravity*dt;p.vx*=0.96;p.life-=p.decay*dt;p.r*=0.997;});
    s.particles=s.particles.filter(p=>p.life>0);
    s.shockwaves.forEach(sw=>{sw.r+=(sw.maxR-sw.r)*0.13*dt;sw.life-=0.04*dt;});
    s.shockwaves=s.shockwaves.filter(sw=>sw.life>0);
    s.comboPopups.forEach(cp=>{cp.y+=cp.vy*dt;cp.life-=0.016*dt;});
    s.comboPopups=s.comboPopups.filter(cp=>cp.life>0);
    s.scorePopups.forEach(sp=>{sp.y+=sp.vy*dt;sp.life-=0.028*dt;});
    s.scorePopups=s.scorePopups.filter(sp=>sp.life>0);
    if(s.levelPopup){s.levelPopup.life-=0.01*dt;if(s.levelPopup.life<=0)s.levelPopup=null;}
    s.ringSegments.forEach(seg=>{seg.energy=Math.max(0,seg.energy-0.022*dt);});
    s.bgIntensity=Math.max(0,s.bgIntensity-0.012*dt);
    s.ringPulse=Math.max(0,s.ringPulse-0.055*dt);
    s.hitFlash=Math.max(0,s.hitFlash-0.065*dt);
    s.missFlash=Math.max(0,s.missFlash-0.04*dt);
    if(s.shakeMag>0.3){s.shakeX=(Math.random()-0.5)*s.shakeMag;s.shakeY=(Math.random()-0.5)*s.shakeMag;s.shakeMag*=0.72;}
    else{s.shakeX=0;s.shakeY=0;}
    s.bgParticles.forEach(p=>{
      p.x=(p.x+p.vx*dt+W)%W;p.y=(p.y+p.vy*dt+H)%H;
      p.pulse=(p.pulse+0.03*dt)%(Math.PI*2);
      if(p.type==="ember"){p.y-=0.45*dt;if(p.y<0)p.y=H;p.x+=Math.sin(p.pulse)*0.3;}
    });

    // Draw
    ctx.save();
    ctx.translate(s.shakeX,s.shakeY);
    drawBg(ctx,s);
    drawBgParticles(ctx,s);
    if(s.phase==="playing"||s.phase==="gameover"){
      drawField(ctx,s);
      if(s.darkOverlay>0){
        ctx.save();ctx.globalAlpha=s.darkOverlay;ctx.fillStyle="#000000";ctx.fillRect(0,0,W,H);ctx.restore();
        // Only ring visible in darkness
        if(s.darkOverlay>0.4) drawRing(ctx,s);
      }
    }
    if(s.phase==="gameover") drawGameOver(ctx,s);
    if(s.tutorial&&!s.tutorial.done&&s.phase==="playing") drawTutorial(ctx,s);
    ctx.restore();

    setUiScore(s.score);
    rafRef.current=requestAnimationFrame(tick);
  },[]);

  // ─── DRAW BG ──────────────────────────────────────────────────────────────
  function drawBg(ctx,s){
    const th=s.theme;
    ctx.fillStyle=th.bg1; ctx.fillRect(-10,-10,W+20,H+20);
    if(th.aurora){
      for(let i=0;i<3;i++){
        const ax=CX+Math.sin(s.t*0.008+i*2.1)*120,ay=H*0.3+Math.cos(s.t*0.006+i)*80;
        const ag=ctx.createRadialGradient(ax,ay,0,ax,ay,200);
        const hues=[120,180,280];
        ag.addColorStop(0,`hsla(${hues[i]},80%,55%,0.13)`);ag.addColorStop(1,"transparent");
        ctx.fillStyle=ag;ctx.fillRect(0,0,W,H);
      }
    }
    if(th.grid){
      ctx.save();ctx.globalAlpha=0.04+s.bgIntensity*0.05;
      ctx.strokeStyle=th.ringColor;ctx.lineWidth=0.5;
      for(let i=0;i<W;i+=32){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,H);ctx.stroke();}
      for(let j=0;j<H;j+=32){ctx.beginPath();ctx.moveTo(0,j);ctx.lineTo(W,j);ctx.stroke();}
      ctx.restore();
    }
    if(th.embers){
      const eg=ctx.createLinearGradient(0,H*0.6,0,H);
      eg.addColorStop(0,"transparent");eg.addColorStop(1,"rgba(255,40,0,0.09)");
      ctx.fillStyle=eg;ctx.fillRect(0,0,W,H);
    }
    // Last life warning pulse
    if(s.lives===1&&s.phase==="playing"){
      const a=Math.sin(s.lastLifePulse)*0.5+0.5;
      const vg=ctx.createRadialGradient(CX,CY,RING_R*0.3,CX,CY,H*0.8);
      vg.addColorStop(0,"transparent");
      vg.addColorStop(1,`rgba(255,0,30,${a*0.22})`);
      ctx.fillStyle=vg;ctx.fillRect(0,0,W,H);
    }
    const rg=ctx.createRadialGradient(CX,CY,0,CX,CY,H*0.65);
    rg.addColorStop(0,`${th.ringColor}${Math.floor((0.06+s.bgIntensity*0.1)*255).toString(16).padStart(2,"0")}`);
    rg.addColorStop(0.5,`${th.ringGlow}10`);rg.addColorStop(1,"transparent");
    ctx.fillStyle=rg;ctx.fillRect(0,0,W,H);
    if(s.missFlash>0){
      ctx.fillStyle=`rgba(255,30,50,${s.missFlash*0.22})`;ctx.fillRect(0,0,W,H);
      const mv=ctx.createRadialGradient(CX,CY,RING_R*0.4,CX,CY,H*0.7);
      mv.addColorStop(0,"transparent");mv.addColorStop(1,`rgba(255,0,30,${s.missFlash*0.45})`);
      ctx.fillStyle=mv;ctx.fillRect(0,0,W,H);
    }
    if(s.hitFlash>0){ctx.fillStyle=`${th.accent}${Math.floor(s.hitFlash*0.07*255).toString(16).padStart(2,"0")}`;ctx.fillRect(0,0,W,H);}
  }

  function drawBgParticles(ctx,s){
    s.bgParticles.forEach(p=>{
      const c=s.theme.palette[p.colorIdx];
      const a=p.alpha*(0.5+Math.sin(p.pulse)*0.3);
      ctx.save();ctx.globalAlpha=a;
      if(p.type==="star"){ctx.fillStyle="#ffffff";ctx.beginPath();ctx.arc(p.x,p.y,p.r*0.7,0,Math.PI*2);ctx.fill();}
      else if(p.type==="bubble"){ctx.strokeStyle=c.fill;ctx.lineWidth=0.5;ctx.globalAlpha=a*0.4;ctx.beginPath();ctx.arc(p.x,p.y,p.r*2.5,0,Math.PI*2);ctx.stroke();}
      else if(p.type==="ember"){ctx.shadowBlur=6;ctx.shadowColor=c.glow;ctx.fillStyle=c.fill;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();}
      else{ctx.shadowBlur=4;ctx.shadowColor=c.glow;ctx.fillStyle=c.fill;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();}
      ctx.restore();
    });
  }

  // ─── RING ─────────────────────────────────────────────────────────────────
  function drawRing(ctx,s){
    const th=s.theme;
    const breath=Math.sin(s.ringBreath)*5+(s.lives===1?Math.sin(s.lastLifePulse)*3:0);
    const pulse=s.ringPulse*18;
    const r=RING_R+breath+pulse;
    s.ringSegments.forEach((seg,i)=>{
      if(seg.energy<0.02) return;
      const next=s.ringSegments[(i+1)%s.ringSegments.length];
      ctx.save();ctx.globalAlpha=seg.energy*0.95;
      ctx.strokeStyle=`hsl(${(i/40)*360},100%,70%)`;
      ctx.lineWidth=5+seg.energy*14;ctx.shadowBlur=28+seg.energy*38;ctx.shadowColor=ctx.strokeStyle;ctx.lineCap="round";
      ctx.beginPath();ctx.arc(CX,CY,r,seg.angle,next.angle);ctx.stroke();ctx.restore();
    });
    ctx.save();
    const ringAlpha=0.5+s.ringPulse*0.4+Math.abs(Math.sin(s.ringBreath))*0.1+(s.lives===1?0.15:0);
    ctx.globalAlpha=ringAlpha;
    ctx.shadowBlur=30+s.ringPulse*35;
    const ringC=s.lives===1?"#FF2D55":(s.ringPulse>0.1?th.accent:th.ringColor);
    ctx.shadowColor=ringC;ctx.strokeStyle=ringC;
    ctx.lineWidth=3+s.ringPulse*5+(s.lives===1?2:0);
    ctx.beginPath();ctx.arc(CX,CY,r,0,Math.PI*2);ctx.stroke();
    ctx.globalAlpha=0.07;ctx.shadowBlur=0;ctx.lineWidth=0.8;
    ctx.beginPath();ctx.arc(CX,CY,r+HIT_ZONE,0,Math.PI*2);ctx.stroke();
    ctx.beginPath();ctx.arc(CX,CY,r-HIT_ZONE,0,Math.PI*2);ctx.stroke();
    ctx.restore();
    for(let i=0;i<20;i++){
      const a=(i/20)*Math.PI*2+s.ringBreath*0.28;
      const seg=s.ringSegments[Math.floor(i/20*40)];
      const e=seg.energy;
      const dr=e>0?Math.sin(s.ringBreath*3+i)*e*8:0;
      const sx=CX+Math.cos(a)*(r+dr),sy=CY+Math.sin(a)*(r+dr);
      ctx.save();ctx.globalAlpha=0.2+e*0.65;
      ctx.fillStyle=e>0?th.accent:"rgba(255,255,255,0.7)";
      ctx.shadowBlur=e>0?16:0;ctx.shadowColor=th.accent;
      ctx.beginPath();ctx.arc(sx,sy,2.2+e*3.5,0,Math.PI*2);ctx.fill();ctx.restore();
    }
  }

  // ─── FIELD ────────────────────────────────────────────────────────────────
  function drawField(ctx,s){
    s.shockwaves.forEach(sw=>{
      ctx.save();ctx.globalAlpha=sw.life*sw.life*0.55;ctx.strokeStyle=sw.color;ctx.lineWidth=sw.w*sw.life;ctx.shadowBlur=14*sw.life;ctx.shadowColor=sw.color;
      ctx.beginPath();ctx.arc(sw.x,sw.y,sw.r,0,Math.PI*2);ctx.stroke();ctx.restore();
    });
    s.particles.forEach(p=>{
      ctx.save();ctx.globalAlpha=p.life*p.life;ctx.shadowBlur=12;ctx.shadowColor=p.glow;ctx.fillStyle=p.color;
      ctx.beginPath();ctx.arc(p.x,p.y,Math.max(0.1,p.r*p.life),0,Math.PI*2);ctx.fill();ctx.restore();
    });
    drawRing(ctx,s);
    s.shapes.forEach(sh=>{
      if(sh.missed) return;
      const c=s.theme.palette[sh.colorIdx];
      const dx=sh.x-CX,dy=sh.y-CY,dist=Math.sqrt(dx*dx+dy*dy);
      const inZone=Math.abs(dist-RING_R)<HIT_ZONE+10;
      // Spawn flash
      if(sh.spawnFlash>0){
        ctx.save();ctx.globalAlpha=sh.spawnFlash*0.5;ctx.shadowBlur=30;ctx.shadowColor=c.glow;
        ctx.strokeStyle=c.fill;ctx.lineWidth=3;
        ctx.beginPath();ctx.arc(sh.x,sh.y,sh.r+sh.spawnFlash*20,0,Math.PI*2);ctx.stroke();ctx.restore();
      }
      // Trail
      sh.trail.forEach((pt,i)=>{
        const ta=i/sh.trail.length;
        ctx.save();ctx.globalAlpha=ta*0.28*sh.alpha;ctx.shadowBlur=6;ctx.shadowColor=c.glow;ctx.fillStyle=c.fill;
        ctx.beginPath();ctx.arc(pt.x,pt.y,sh.r*ta*0.8,0,Math.PI*2);ctx.fill();ctx.restore();
      });
      // Ball
      ctx.save();
      const ghostAlpha=sh.ghost?sh.alpha*0.28:sh.alpha;
      const darkAlpha=sh.dark?(inZone?sh.alpha:sh.alpha*0.15):ghostAlpha;
      ctx.globalAlpha=darkAlpha;
      ctx.shadowBlur=inZone?55:24;ctx.shadowColor=c.glow;
      ctx.translate(sh.x,sh.y);ctx.scale(sh.scale,sh.scale);
      const gr=ctx.createRadialGradient(-sh.r*0.32,-sh.r*0.36,1,0,0,sh.r);
      gr.addColorStop(0,"#ffffff");gr.addColorStop(0.18,c.fill+"ff");
      gr.addColorStop(0.72,c.fill+"cc");gr.addColorStop(1,c.fill+"11");
      ctx.fillStyle=gr;ctx.beginPath();ctx.arc(0,0,sh.r,0,Math.PI*2);ctx.fill();
      ctx.globalAlpha=darkAlpha*0.65;ctx.fillStyle="rgba(255,255,255,0.9)";
      ctx.beginPath();ctx.ellipse(-sh.r*0.28,-sh.r*0.3,sh.r*0.26,sh.r*0.15,-0.5,0,Math.PI*2);ctx.fill();
      if(inZone&&!sh.hit){
        ctx.globalAlpha=darkAlpha*(0.45+Math.sin(s.ringBreath*4)*0.22);
        ctx.strokeStyle=c.fill;ctx.lineWidth=2.5;ctx.shadowBlur=22;
        ctx.beginPath();ctx.arc(0,0,sh.r+9,0,Math.PI*2);ctx.stroke();
      }
      ctx.restore();
    });
    s.scorePopups.forEach(sp=>{
      ctx.save();ctx.globalAlpha=sp.life;ctx.textAlign="center";
      ctx.font=sp.big?`800 24px -apple-system,system-ui`:`700 16px -apple-system,system-ui`;
      ctx.fillStyle=sp.color;ctx.shadowBlur=16;ctx.shadowColor=sp.color;
      ctx.fillText(sp.text,sp.x,sp.y);ctx.restore();
    });
    s.comboPopups.forEach(cp=>{
      ctx.save();ctx.globalAlpha=Math.min(1,cp.life);ctx.textAlign="center";
      ctx.font=`900 ${cp.size||18}px -apple-system,system-ui`;
      ctx.fillStyle=cp.color;ctx.shadowBlur=24;ctx.shadowColor=cp.color;
      ctx.fillText(cp.text,cp.x,cp.y);ctx.restore();
    });
    if(s.levelPopup){
      const lp=s.levelPopup;
      ctx.save();ctx.globalAlpha=Math.min(1,lp.life*3)*Math.min(1,lp.life*1.5);
      ctx.textAlign="center";ctx.font=`900 18px -apple-system,system-ui`;ctx.letterSpacing="3px";
      ctx.fillStyle=lp.color;ctx.shadowBlur=28;ctx.shadowColor=lp.color;
      ctx.fillText(lp.text,CX,H-90);ctx.restore();
    }
    if(s.event&&s.eventTimer>0){
      const pct=s.eventTimer/s.event.duration;
      ctx.save();ctx.globalAlpha=Math.min(1,pct*5)*0.9;ctx.textAlign="center";
      ctx.font=`700 11px system-ui`;ctx.letterSpacing="3px";
      ctx.fillStyle=s.event.color;ctx.shadowBlur=10;ctx.shadowColor=s.event.color;
      ctx.fillText(s.event.label,CX,H-72);
      ctx.globalAlpha=0.25;ctx.fillStyle="rgba(255,255,255,0.08)";
      roundRect(ctx,CX-65,H-62,130,2,1);ctx.fill();
      ctx.fillStyle=s.event.color;roundRect(ctx,CX-65,H-62,130*pct,2,1);ctx.fill();
      ctx.restore();
    }
    // HUD
    const th=s.theme;
    ctx.save();ctx.textAlign="center";
    ctx.font=`900 60px -apple-system,'SF Pro Display',system-ui`;
    const sg=ctx.createLinearGradient(CX-70,0,CX+70,0);
    sg.addColorStop(0,th.accent);sg.addColorStop(0.5,"#ffffff");sg.addColorStop(1,th.accent);
    ctx.fillStyle=sg;ctx.shadowBlur=s.hitFlash>0?45:14;ctx.shadowColor=th.ringGlow;
    ctx.fillText(s.score,CX,96);
    ctx.font=`500 10px system-ui`;ctx.letterSpacing="5px";ctx.fillStyle="rgba(255,255,255,0.22)";ctx.shadowBlur=0;
    ctx.fillText("SCORE",CX,112);ctx.restore();
    for(let i=0;i<(s.extreme?1:MAX_LIVES);i++){
      const active=i<s.lives;
      ctx.save();ctx.globalAlpha=active?1:0.18;
      ctx.shadowBlur=active?(s.lives===1?25:16):0;ctx.shadowColor="#FF2D55";
      ctx.fillStyle=active?"#FF2D55":"#ffffff";
      ctx.beginPath();ctx.arc(W-28-i*24,32,8,0,Math.PI*2);ctx.fill();ctx.restore();
    }
    ctx.save();ctx.textAlign="left";ctx.font=`700 10px system-ui`;ctx.letterSpacing="3px";
    ctx.fillStyle=s.extreme?"#FFD000":th.accent;ctx.globalAlpha=0.65;
    ctx.fillText(s.extreme?`⚡ EXTREME`:`LV ${s.lvl.n}  ${s.lvl.label}`,20,32);ctx.restore();
    if(s.combo>=2){
      const cc=s.combo>=10?"#FFD000":s.combo>=5?"#BF5FFF":th.accent;
      ctx.save();ctx.textAlign="left";ctx.font=`500 9px system-ui`;ctx.letterSpacing="3px";
      ctx.fillStyle="rgba(255,255,255,0.28)";ctx.fillText("COMBO",20,54);
      ctx.font=`900 36px -apple-system,system-ui`;ctx.letterSpacing="0";
      ctx.fillStyle=cc;ctx.shadowBlur=22;ctx.shadowColor=cc;ctx.fillText(`${s.combo}×`,20,92);ctx.restore();
    }
    if(!s.extreme){
      const lvlIdx=LEVELS.indexOf(s.lvl);
      const prevT=lvlIdx>0?LEVELS[lvlIdx-1].target:0;
      const pct=Math.min(1,(s.score-prevT)/Math.max(1,s.lvl.target-prevT));
      ctx.save();ctx.globalAlpha=0.42;
      ctx.fillStyle="rgba(255,255,255,0.06)";roundRect(ctx,20,H-38,W-40,3,2);ctx.fill();
      if(pct>0){
        const pg=ctx.createLinearGradient(20,0,20+(W-40)*pct,0);
        pg.addColorStop(0,th.ringColor);pg.addColorStop(1,th.accent);
        ctx.fillStyle=pg;ctx.shadowBlur=5;ctx.shadowColor=th.accent;
        roundRect(ctx,20,H-38,(W-40)*pct,3,2);ctx.fill();
      }
      ctx.shadowBlur=0;ctx.font=`500 9px system-ui`;ctx.letterSpacing="2px";
      ctx.fillStyle="rgba(255,255,255,0.18)";ctx.textAlign="center";
      ctx.fillText(`${s.score} / ${s.lvl.target}`,CX,H-20);ctx.restore();
    }
  }

  // ─── TUTORIAL ─────────────────────────────────────────────────────────────
  function drawTutorial(ctx,s){
    if(!s.tutorial||s.tutorial.done) return;
    if(s.tutorial.step===0){
      // Pulsing arrow toward ring
      const a=s.t*0.1;
      const tx2=CX+Math.cos(a)*RING_R,ty2=CY+Math.sin(a)*RING_R;
      ctx.save();ctx.globalAlpha=0.85;
      ctx.shadowBlur=20;ctx.shadowColor="#ffffff";ctx.fillStyle="#ffffff";
      ctx.font=`600 13px system-ui`;ctx.letterSpacing="3px";ctx.textAlign="center";
      ctx.fillText("TAP WHEN THEY TOUCH THE RING",CX,CY-RING_R-22);
      // Arrow
      ctx.globalAlpha=0.6+Math.sin(s.t*0.15)*0.3;
      ctx.strokeStyle="#ffffff";ctx.lineWidth=2;
      const arrowX=CX,arrowY=CY+RING_R+45;
      ctx.beginPath();ctx.moveTo(arrowX,arrowY);ctx.lineTo(arrowX,arrowY+20);
      ctx.moveTo(arrowX-8,arrowY+12);ctx.lineTo(arrowX,arrowY+22);ctx.lineTo(arrowX+8,arrowY+12);
      ctx.stroke();ctx.restore();
    }
    if(s.tutorial.step===1&&s.score===0){
      ctx.save();ctx.globalAlpha=0.5+Math.sin(s.t*0.12)*0.2;ctx.textAlign="center";
      ctx.font=`600 12px system-ui`;ctx.letterSpacing="2px";ctx.fillStyle="#aaaaff";
      ctx.fillText("TAP ANYWHERE ↓",CX,H-100);ctx.restore();
    }
  }

  // ─── GAME OVER ────────────────────────────────────────────────────────────
  function drawGameOver(ctx,s){
    const t=easeOut(s.deathT||0);
    ctx.save();ctx.globalAlpha=t*0.84;ctx.fillStyle="rgba(0,0,8,0.93)";ctx.fillRect(0,0,W,H);
    ctx.globalAlpha=t;
    const cW=330,cH=s.extreme?380:440,cX=CX-cW/2,cY2=CY-cH/2-10;
    ctx.shadowBlur=80;ctx.shadowColor=`${s.theme.ringColor}44`;
    const cg=ctx.createLinearGradient(CX,cY2,CX,cY2+cH);
    cg.addColorStop(0,"rgba(255,255,255,0.07)");cg.addColorStop(1,"rgba(255,255,255,0.02)");
    ctx.fillStyle=cg;ctx.strokeStyle="rgba(255,255,255,0.09)";ctx.lineWidth=1;
    roundRect(ctx,cX,cY2,cW,cH,32);ctx.fill();ctx.stroke();
    ctx.textAlign="center";ctx.shadowBlur=0;
    ctx.font=`700 11px system-ui`;ctx.letterSpacing=s.extreme?"4px":"7px";
    ctx.fillStyle=s.extreme?"#FFD000":"#FF2D55";
    ctx.fillText(s.extreme?"⚡ EXTREME MODE":"GAME OVER",CX,cY2+50);
    ctx.font=`900 80px -apple-system,system-ui`;ctx.letterSpacing="-2px";
    const sg2=ctx.createLinearGradient(CX-80,0,CX+80,0);
    sg2.addColorStop(0,"#fff");sg2.addColorStop(0.5,"#FFD000");sg2.addColorStop(1,"#fff");
    ctx.fillStyle=sg2;ctx.shadowBlur=40;ctx.shadowColor="rgba(255,210,0,0.5)";
    ctx.fillText(s.score,CX,cY2+148);
    const isNew=s.score>=(s.best||0)&&s.score>0;
    ctx.shadowBlur=0;ctx.font="700 11px system-ui";ctx.letterSpacing="4px";
    ctx.fillStyle=isNew?"#FFD000":"rgba(255,255,255,0.22)";
    if(isNew){ctx.shadowBlur=12;ctx.shadowColor="#FFD000";}
    ctx.fillText(isNew?"★  NEW BEST  ★":`BEST  ${s.best||0}`,CX,cY2+172);
    if(!s.extreme){
      [["COMBO",`${s.maxCombo}×`],["COINS",`+${s.coinsEarned}`]].forEach(([lbl,val],i)=>{
        const sx=i===0?CX-75:CX+75;
        ctx.shadowBlur=0;ctx.font="500 9px system-ui";ctx.letterSpacing="3px";
        ctx.fillStyle="rgba(255,255,255,0.22)";ctx.fillText(lbl,sx,cY2+220);
        ctx.font=`800 ${i===1?20:26}px -apple-system,system-ui`;ctx.letterSpacing="0";
        ctx.fillStyle=i===1?"#FFD000":"rgba(255,255,255,0.85)";ctx.fillText(val,sx,cY2+250);
      });
    }
    const b1Y=cY2+cH-(s.extreme?120:115);
    ctx.shadowBlur=25;ctx.shadowColor=s.theme.ringGlow;
    const bg1=ctx.createLinearGradient(CX-100,0,CX+100,0);
    bg1.addColorStop(0,`${s.theme.ringColor}44`);bg1.addColorStop(1,`${s.theme.accent}44`);
    ctx.fillStyle=bg1;ctx.strokeStyle=`${s.theme.accent}55`;ctx.lineWidth=1.5;
    roundRect(ctx,CX-100,b1Y,200,48,24);ctx.fill();ctx.stroke();
    ctx.shadowBlur=8;ctx.shadowColor="#fff";ctx.font="800 13px -apple-system,system-ui";ctx.letterSpacing="6px";ctx.fillStyle="#fff";
    ctx.fillText("PLAY AGAIN",CX,b1Y+30);
    const b2Y=b1Y+58;
    ctx.shadowBlur=0;ctx.fillStyle="rgba(255,255,255,0.04)";ctx.strokeStyle="rgba(255,255,255,0.1)";ctx.lineWidth=1;
    roundRect(ctx,CX-80,b2Y,160,38,19);ctx.fill();ctx.stroke();
    ctx.font="600 11px system-ui";ctx.letterSpacing="5px";ctx.fillStyle="rgba(255,255,255,0.4)";
    ctx.fillText("HOME",CX,b2Y+24);
    ctx.restore();
  }

  // ─── LIFECYCLE ────────────────────────────────────────────────────────────
  useEffect(()=>{rafRef.current=requestAnimationFrame(tick);return()=>cancelAnimationFrame(rafRef.current);},[tick]);

  // ─── INPUT ────────────────────────────────────────────────────────────────
  function handleGameInput(cx,cy){
    const s=g.current;
    if(!s) return;
    if(s.phase==="playing"){
      if(s.tutorial&&!s.tutorial.done){s.tutorial.done=true;persist({tutorialDone:true});setTutorialDone(true);}
      tryHit(); return;
    }
    if(s.phase==="gameover"){
      const canvas=canvasRef.current;
      const rect=canvas.getBoundingClientRect();
      const tx=(cx-rect.left)*(W/rect.width),ty=(cy-rect.top)*(H/rect.height);
      const cH=s.extreme?380:440,cY2=CY-cH/2-10;
      const b1Y=cY2+cH-(s.extreme?120:115),b2Y=b1Y+58;
      // Earn coins
      const earned=s.coinsEarned;
      const newCoins=Math.min(9999,(saveRef.current.coins||0)+earned+(streakRef.current>=3?earned:0));
      setCoins(newCoins);
      // Update leaderboard
      const newScores=[...((saveRef.current.scores)||[]),s.score].sort((a,b)=>b-a).slice(0,5);
      setLeaderboard(newScores);
      // Unlock extreme
      if(s.score>=100&&!saveRef.current.extreme){setExtremeUnlocked(true);persist({extreme:true});}
      persist({coins:newCoins,scores:newScores,theme:activeThemeId});
      if(ty>b1Y&&ty<b1Y+48&&tx>CX-100&&tx<CX+100){startGame(s.extreme);return;}
      if(ty>b2Y&&ty<b2Y+38&&tx>CX-80&&tx<CX+80){g.current=null;setScreen("menu");return;}
    }
  }
  const onMouseDown=(e)=>handleGameInput(e.clientX,e.clientY);
  const onTouchStart=(e)=>{e.preventDefault();handleGameInput(e.touches[0].clientX,e.touches[0].clientY);};

  function startGame(extreme=false){
    const theme=themeList.find(t=>t.id===activeThemeId)||themeList[0];
    const state=initGameState(theme,extreme);
    state.best=saveRef.current.scores?.[0]||0;
    g.current=state;
    setScreen("game");
  }

  // ─── MENU ─────────────────────────────────────────────────────────────────
  function MenuScreen(){
    const activeTheme=themeList.find(t=>t.id===activeThemeId)||themeList[0];
    return(
      <div style={{position:"absolute",inset:0,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"space-between",padding:"44px 22px 32px",background:`radial-gradient(ellipse at 50% 38%, ${activeTheme.bg2} 0%, ${activeTheme.bg1} 65%, #000005 100%)`}}>
        <div style={{position:"absolute",inset:0,overflow:"hidden",pointerEvents:"none"}}>
          {Array.from({length:28}).map((_,i)=>(
            <div key={i} style={{position:"absolute",left:`${Math.random()*100}%`,top:`${Math.random()*100}%`,width:1.5+Math.random()*2.5,height:1.5+Math.random()*2.5,borderRadius:"50%",background:activeTheme.ringColor,opacity:0.1+Math.random()*0.2,animation:`twinkle ${2+Math.random()*3}s ease-in-out infinite`,animationDelay:`${Math.random()*3}s`}}/>
          ))}
        </div>
        {/* Title */}
        <div style={{textAlign:"center",zIndex:1}}>
          <div style={{fontFamily:"-apple-system,'SF Pro Display',system-ui",fontSize:86,fontWeight:900,letterSpacing:-2,background:`linear-gradient(135deg, #ffffff 0%, ${activeTheme.accent} 50%, #ffffff 100%)`,WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent",filter:`drop-shadow(0 0 40px ${activeTheme.ringColor}80)`,lineHeight:1}}>PULSE</div>
          <div style={{fontFamily:"system-ui",fontSize:11,letterSpacing:6,color:"rgba(255,255,255,0.25)",marginTop:5,textTransform:"uppercase"}}>tap · chain · survive</div>
        </div>
        {/* Leaderboard */}
        {leaderboard.length>0&&(
          <div style={{width:"100%",background:"rgba(255,255,255,0.03)",border:"1px solid rgba(255,255,255,0.07)",borderRadius:18,padding:"12px 16px",zIndex:1}}>
            <div style={{fontFamily:"system-ui",fontSize:9,letterSpacing:4,color:"rgba(255,255,255,0.25)",marginBottom:8,textTransform:"uppercase",textAlign:"center"}}>Best Scores</div>
            <div style={{display:"flex",justifyContent:"center",gap:12}}>
              {leaderboard.slice(0,5).map((sc,i)=>(
                <div key={i} style={{textAlign:"center"}}>
                  <div style={{fontFamily:"system-ui",fontSize:8,color:["#FFD700","#C0C0C0","#CD7F32","rgba(255,255,255,0.4)","rgba(255,255,255,0.3)"][i],letterSpacing:1}}>#{i+1}</div>
                  <div style={{fontFamily:"-apple-system,system-ui",fontSize:16,fontWeight:800,color:i===0?"#FFD000":"rgba(255,255,255,0.7)"}}>{sc}</div>
                </div>
              ))}
            </div>
          </div>
        )}
        {/* Theme selector */}
        <div style={{width:"100%",zIndex:1}}>
          <div style={{fontFamily:"system-ui",fontSize:9,letterSpacing:4,color:"rgba(255,255,255,0.22)",textAlign:"center",marginBottom:10,textTransform:"uppercase"}}>Theme · {coins} 🪙</div>
          <div style={{display:"flex",gap:7,overflowX:"auto",paddingBottom:2}}>
            {themeList.map(theme=>{
              const isActive=theme.id===activeThemeId;
              const isLocked=!theme.unlocked;
              const canAfford=coins>=theme.cost;
              return(
                <div key={theme.id} onClick={()=>{
                  if(isLocked){
                    if(canAfford){
                      const newCoins=coins-theme.cost;
                      setThemeList(prev=>prev.map(t=>t.id===theme.id?{...t,unlocked:true}:t));
                      setCoins(newCoins);setActiveThemeId(theme.id);
                      const unl=[...(saveRef.current.unlocked||[]),theme.id];
                      persist({coins:newCoins,unlocked:unl,theme:theme.id});
                      setShowUnlock(theme.name);playUnlock();
                      setTimeout(()=>setShowUnlock(null),2500);
                    }
                  } else setActiveThemeId(theme.id);
                }}
                style={{flexShrink:0,width:62,borderRadius:16,padding:"10px 5px 8px",background:isActive?`${theme.ringColor}22`:"rgba(255,255,255,0.04)",border:`1.5px solid ${isActive?theme.ringColor:"rgba(255,255,255,0.08)"}`,cursor:"pointer",textAlign:"center",boxShadow:isActive?`0 0 18px ${theme.ringColor}40`:"none",position:"relative",overflow:"hidden"}}>
                  <div style={{width:26,height:26,borderRadius:"50%",margin:"0 auto 5px",background:`radial-gradient(circle at 35% 35%, #fff, ${theme.ringColor})`,boxShadow:`0 0 12px ${theme.ringGlow}`}}/>
                  <div style={{fontFamily:"system-ui",fontSize:7.5,letterSpacing:0.5,color:isActive?theme.accent:"rgba(255,255,255,0.38)",textTransform:"uppercase",lineHeight:1.3}}>{theme.name.split(" ").map((w,i)=><div key={i}>{w}</div>)}</div>
                  {isLocked&&<div style={{position:"absolute",inset:0,borderRadius:14,background:"rgba(0,0,0,0.62)",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center"}}>
                    <div style={{fontSize:12}}>{canAfford?"🔓":"🔒"}</div>
                    <div style={{fontFamily:"system-ui",fontSize:8,color:canAfford?"#69FF47":"#FFD000",letterSpacing:1,marginTop:2}}>{theme.cost}🪙</div>
                  </div>}
                </div>
              );
            })}
          </div>
        </div>
        {/* Buttons */}
        <div style={{width:"100%",maxWidth:300,display:"flex",flexDirection:"column",gap:10,zIndex:1}}>
          <button onClick={()=>startGame(false)} style={{padding:"17px 0",borderRadius:32,background:`linear-gradient(135deg,${activeTheme.ringColor},${activeTheme.accent})`,border:"none",cursor:"pointer",fontFamily:"system-ui",fontSize:16,fontWeight:800,letterSpacing:6,color:"#000",textTransform:"uppercase",boxShadow:`0 0 50px ${activeTheme.ringColor}55`,width:"100%"}}>PLAY</button>
          {extremeUnlocked&&(
            <button onClick={()=>startGame(true)} style={{padding:"13px 0",borderRadius:24,background:"linear-gradient(135deg,#FF4400,#FFD000)",border:"none",cursor:"pointer",fontFamily:"system-ui",fontSize:13,fontWeight:800,letterSpacing:5,color:"#000",textTransform:"uppercase",width:"100%",boxShadow:"0 0 30px rgba(255,80,0,0.4)"}}>⚡ EXTREME</button>
          )}
        </div>
        {streakRef.current>=3&&<div style={{fontFamily:"system-ui",fontSize:11,color:"#FFD000",letterSpacing:2,zIndex:1,opacity:0.7}}>🔥 STREAK x{streakRef.current} — DOUBLE COINS</div>}
        <style>{`@keyframes twinkle{0%,100%{opacity:0.08}50%{opacity:0.45}}`}</style>
      </div>
    );
  }

  return(
    <div style={{display:"flex",alignItems:"center",justifyContent:"center",minHeight:"100vh",background:"#000008",userSelect:"none",WebkitUserSelect:"none"}}>
      <div style={{position:"relative",width:W,height:H,borderRadius:32,overflow:"hidden",boxShadow:"0 0 140px rgba(0,0,20,0.98)"}}>
        <canvas ref={canvasRef} width={W} height={H}
          style={{display:"block",width:"100%",height:"100%",touchAction:"none",cursor:screen==="game"?"crosshair":"default"}}
          onMouseDown={screen==="game"?onMouseDown:undefined}
          onTouchStart={screen==="game"?onTouchStart:undefined}
        />
        {screen==="menu"&&<MenuScreen/>}
        {showUnlock&&(
          <div style={{position:"absolute",top:40,left:"50%",transform:"translateX(-50%)",background:"rgba(255,210,0,0.15)",border:"1px solid rgba(255,210,0,0.3)",borderRadius:20,padding:"10px 20px",zIndex:50,fontFamily:"system-ui",fontSize:13,fontWeight:700,color:"#FFD000",letterSpacing:2,whiteSpace:"nowrap",animation:"slideIn 0.3s ease-out"}}>✨ {showUnlock} UNLOCKED!</div>
        )}
      </div>
      <style>{`@keyframes slideIn{from{opacity:0;transform:translateX(-50%) translateY(-10px)}to{opacity:1;transform:translateX(-50%) translateY(0)}}`}</style>
    </div>
  );
}
