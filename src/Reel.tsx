import React from 'react';
import {AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing, random} from 'remotion';

const Y = '#FFCC00';
const BG = '#0D0D0D';

export type Word = {w: string; s: number; hot?: boolean};
export type ReelProps = {
  gancho: string;
  cartaNome: string;
  cartaSrc: string;
  infoLabel: string;
  chips: {t: string; kind: 'y' | 'd' | 'r'}[];
  audio: string;
  words: Word[];
  ctaStart: number; // seconds
  zoomLabel: string;
  zoomStart: number;
  zoomEnd: number;
  zoomX?: number; // ponto do detalhe na carta (0-1, da esquerda)
  zoomY?: number; // ponto do detalhe na carta (0-1, de cima)
  zoomW?: number; // largura do destaque (fracao da carta)
  zoomH?: number; // altura do destaque (fracao da carta)
  zoomScale?: number; // quanto aproxima
};

import {loadFont as loadSaira} from '@remotion/google-fonts/Saira';
import {loadFont as loadMono} from '@remotion/google-fonts/JetBrainsMono';
loadSaira('italic', {weights: ['800', '900'], subsets: ['latin', 'latin-ext']});
const MONO = loadMono('normal', {weights: ['600'], subsets: ['latin', 'latin-ext']}).fontFamily;
const WORDMARK = 'https://supplytcg.com.br/img/logo-cabecalho.png';
const LOGO_FULL = 'https://supplytcg.com.br/img/logo-rodape.png';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

const Particles: React.FC<{count?: number}> = ({count = 40}) => {
  const f = useCurrentFrame();
  return (
    <>
      {new Array(count).fill(0).map((_, i) => {
        const x = random(`x${i}`) * 1080;
        const sp = 0.6 + random(`s${i}`) * 2.2;
        const y = (((random(`y${i}`) * 1920 - f * sp) % 1920) + 1920) % 1920;
        const sz = 3 + random(`z${i}`) * 7;
        const tw = 0.25 + 0.45 * Math.abs(Math.sin(f / 12 + i));
        return <div key={i} style={{position: 'absolute', left: x + Math.sin(f / 30 + i) * 18, top: y, width: sz, height: sz, borderRadius: '50%', background: Y, opacity: tw, boxShadow: `0 0 ${sz * 3}px ${Y}`}} />;
      })}
    </>
  );
};

const Background: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: BG, overflow: 'hidden'}}>
      <AbsoluteFill style={{background: `radial-gradient(circle at 50% ${42 + Math.sin(f / 40) * 3}%, #3a2c08 0%, #14110a 35%, ${BG} 65%)`}} />
      <div style={{position: 'absolute', top: 620, left: -200 - ((f * 1.6) % 1300), whiteSpace: 'nowrap', fontFamily: 'Saira', fontStyle: 'italic', fontWeight: 900, fontSize: 420, lineHeight: 1, color: 'transparent', WebkitTextStroke: '3px #2a2a2a'}}>SUPPLY SUPPLY SUPPLY</div>
      {/* diagonal light beams */}
      {[0, 1, 2].map((i) => (
        <div key={i} style={{position: 'absolute', top: -400, left: -300 + i * 520 + Math.sin(f / 50 + i) * 60, width: 140, height: 2800, transform: 'rotate(24deg)', background: 'linear-gradient(transparent, rgba(255,204,0,0.07), transparent)'}} />
      ))}
      <Particles />
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.75) 100%)'}} />
    </AbsoluteFill>
  );
};

const Tag: React.FC<{text: string}> = ({text}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: f - 8, fps, config: {damping: 12, stiffness: 160}});
  const glitch = f > 8 && f < 20 ? (random(`g${f}`) - 0.5) * 30 : 0;
  const shine = interpolate((f % 90), [0, 30], [-120, 220], clamp);
  return (
    <div style={{position: 'absolute', top: 120, left: 64, transform: `translateX(${(1 - s) * -900 + glitch}px) skewX(-6deg)`}}>
      <div style={{position: 'relative', overflow: 'hidden', background: Y, color: BG, fontFamily: 'Saira', fontStyle: 'italic', fontWeight: 900, fontSize: 70, lineHeight: 1, padding: '20px 50px 20px 40px', clipPath: 'polygon(20px 0,100% 0,calc(100% - 20px) 100%,0 100%)', textTransform: 'uppercase', boxShadow: '0 0 60px rgba(255,204,0,.45)'}}>
        {text}
        <div style={{position: 'absolute', top: 0, bottom: 0, left: `${shine}%`, width: 60, background: 'linear-gradient(90deg,transparent,rgba(255,255,255,.75),transparent)', transform: 'skewX(-20deg)'}} />
      </div>
    </div>
  );
};

const Card: React.FC<ReelProps> = (p) => {
  const f = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const t = f / fps;
  const end = p.ctaStart;
  // entry: spin in from depth
  const e = spring({frame: f, fps, config: {damping: 14, stiffness: 90, mass: 0.9}});
  let rotY = (1 - e) * 540;
  let scale = interpolate(e, [0, 1], [0.15, 1]);
  let tx = 0, ty = (1 - e) * 300;
  // idle 3D tilt
  rotY += Math.sin(t * 1.7) * 9;
  let rotX = Math.cos(t * 1.3) * 5;
  // zoom phase into art corner (relative timing)
  const z1 = p.zoomStart, z2 = p.zoomEnd;
  const zin = interpolate(t, [z1, z1 + 0.6], [0, 1], {...clamp, easing: Easing.bezier(0.65, 0, 0.35, 1)});
  const zout = interpolate(t, [z2, z2 + 0.5], [0, 1], {...clamp, easing: Easing.bezier(0.65, 0, 0.35, 1)});
  const zoom = zin * (1 - zout);
  const W = 640, H = 876;
  const ZS = p.zoomScale ?? 2.2;
  const dx = ((p.zoomX ?? 0.88) - 0.5) * W, dy = ((p.zoomY ?? 0.3) - 0.5) * H;
  scale *= 1 + zoom * (ZS - 1);
  // leva o ponto do detalhe para o centro da tela (540, 760)
  tx += zoom * (-ZS * dx); ty += zoom * (760 - 820 - ZS * dy);
  rotY *= 1 - zoom; rotX *= 1 - zoom;
  // info phase: card moves up & smaller
  const ip = interpolate(t, [z2 + 0.1, z2 + 0.7], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  scale *= 1 - ip * 0.22; ty += ip * -150;
  // flip to back and return
  const fl = p.zoomEnd + 2.3;
  const flip = interpolate(t, [fl, fl + 0.9], [0, 1], {...clamp, easing: Easing.bezier(0.7, 0, 0.3, 1)});
  rotY += flip * 360;
  // desire glow
  const g1 = Math.min(p.zoomEnd + 3.6, end - 1.2);
  const glow = g1 > 0 ? interpolate(t, [g1, g1 + 0.4, end - 0.6, end - 0.1], [0, 1, 1, 0], clamp) : 0;
  const pulse = 1 + glow * 0.03 * Math.sin(t * 10);
  scale *= pulse;
  const holo = ((t * 0.55) % 1.6) / 1.6;
  return (
    <AbsoluteFill style={{perspective: 2400}}>
      <div style={{position: 'absolute', left: 540 - 420, top: 820 - 520, width: 840, height: 1040, transform: `translate(${tx}px,${ty}px) scale(${scale})`, borderRadius: '50%', background: `radial-gradient(ellipse at center, rgba(255,204,0,${0.22 + glow * 0.45}) 0%, transparent 65%)`, filter: 'blur(30px)'}} />
      <div style={{position: 'absolute', left: 540 - W / 2, top: 820 - H / 2, width: W, height: H, transformStyle: 'preserve-3d', transform: `translate(${tx}px,${ty}px) rotateX(${rotX}deg) rotateY(${rotY}deg) scale(${scale})`, transformOrigin: '50% 50%'}}>
        <div style={{position: 'absolute', inset: 0, borderRadius: 26, overflow: 'hidden', backfaceVisibility: 'hidden', boxShadow: '0 40px 80px rgba(0,0,0,.7)'}}>
          <Img src={p.cartaSrc.startsWith('http') ? p.cartaSrc : staticFile(p.cartaSrc)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
          <div style={{position: 'absolute', inset: 0, background: `linear-gradient(115deg, transparent ${holo * 140 - 30}%, rgba(255,255,255,.55) ${holo * 140 - 15}%, rgba(120,220,255,.35) ${holo * 140 - 8}%, rgba(255,120,220,.3) ${holo * 140}%, transparent ${holo * 140 + 12}%)`, mixBlendMode: 'screen'}} />
        </div>
        <div style={{position: 'absolute', inset: 0, borderRadius: 26, backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', background: 'linear-gradient(145deg,#1f1f1f,#0d0d0d)', border: `8px solid ${Y}`, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
          <Img src={WORDMARK} style={{width: '84%'}} />
        </div>
      </div>
      {/* zoom highlight brackets */}
      {p.zoomLabel ? <Brackets show={zoom} t={t} label={p.zoomLabel} w={ZS * (p.zoomW ?? 0.16) * W} h={ZS * (p.zoomH ?? 0.16) * H} /> : null}
    </AbsoluteFill>
  );
};

const Brackets: React.FC<{show: number; t: number; label: string; w: number; h: number}> = ({show, t, label, w, h}) => {
  if (show < 0.85) return null;
  const k = interpolate(show, [0.85, 1], [0, 1], clamp);
  const s = 1 + Math.sin(t * 8) * 0.04;
  const L = 60, B = 10;
  const bw = Math.min(Math.max(w, 180), 960), bh = Math.min(Math.max(h, 140), 900);
  const box = {left: 540 - bw / 2, top: 760 - bh / 2, w: bw, h: bh};
  const corner = (st: React.CSSProperties) => <div style={{position: 'absolute', width: L, height: L, borderColor: Y, borderStyle: 'solid', borderWidth: 0, filter: `drop-shadow(0 0 3px #000) drop-shadow(0 0 2px #000) drop-shadow(0 0 12px ${Y})`, ...st}} />;
  return (
    <div style={{position: 'absolute', left: box.left, top: box.top, width: box.w, height: box.h, opacity: k, transform: `scale(${(2 - k) * s})`}}>
      {corner({left: 0, top: 0, borderLeftWidth: B, borderTopWidth: B})}
      {corner({right: 0, top: 0, borderRightWidth: B, borderTopWidth: B})}
      {corner({left: 0, bottom: 0, borderLeftWidth: B, borderBottomWidth: B})}
      {corner({right: 0, bottom: 0, borderRightWidth: B, borderBottomWidth: B})}
      <div style={{position: 'absolute', top: box.h + 24, left: -300, width: box.w + 600, textAlign: 'center', fontFamily: MONO, fontWeight: 600, fontSize: 32, letterSpacing: '.12em', color: BG, whiteSpace: 'nowrap'}}><span style={{background: Y, padding: '10px 18px'}}>{label}</span></div>
    </div>
  );
};

const Info: React.FC<ReelProps> = (p) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const start = Math.round((p.zoomEnd + 0.4) * fps);
  const end = Math.round(p.ctaStart * fps);
  const o = interpolate(f, [start, start + 10, end - 8, end], [0, 1, 1, 0], clamp);
  return (
    <div style={{position: 'absolute', left: 0, right: 0, top: 1150, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22, opacity: o}}>
      <div style={{fontFamily: MONO, fontWeight: 600, fontSize: 32, letterSpacing: '.14em', color: Y, transform: `translateY(${(1 - spring({frame: f - start, fps})) * 40}px)`}}>{p.infoLabel}</div>
      <div style={{display: p.chips.length ? 'flex' : 'none', gap: 16}}>
        {p.chips.map((c, i) => {
          const s = spring({frame: f - start - 6 - i * 5, fps, config: {damping: 10, stiffness: 200}});
          const st = c.kind === 'y' ? {background: Y, color: BG} : c.kind === 'r' ? {background: '#E10600', color: '#fff'} : {background: '#1f1f1f', color: '#fff', border: '2px solid #333'};
          return <span key={i} style={{...st, fontFamily: MONO, fontWeight: 600, fontSize: 30, letterSpacing: '.1em', padding: '12px 20px', borderRadius: 6, transform: `scale(${s})`, display: 'inline-block'}}>{c.t}</span>;
        })}
      </div>
    </div>
  );
};

const Captions: React.FC<{words: Word[]; hideAfter: number}> = ({words, hideAfter}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = f / fps;
  if (t > hideAfter) return null;
  // group into chunks of up to 3 words, chunk boundaries by index
  const chunks: Word[][] = [];
  words.forEach((w, i) => { if (i % 3 === 0) chunks.push([]); chunks[chunks.length - 1].push(w); });
  const ci = chunks.findIndex((c, i) => t >= c[0].s - 0.05 && (i === chunks.length - 1 || t < chunks[i + 1][0].s - 0.05));
  if (ci < 0) return null;
  const c = chunks[ci];
  return (
    <div style={{position: 'absolute', left: 40, right: 40, top: 1440, display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 18}}>
      {c.map((w, i) => {
        const fr = Math.round(w.s * fps);
        const s = spring({frame: f - fr, fps, config: {damping: 9, stiffness: 260}});
        const active = t >= w.s && (i === c.length - 1 || t < c[i + 1].s);
        const shown = t >= w.s - 0.02;
        return (
          <span key={i} style={{opacity: shown ? 1 : 0, transform: `scale(${shown ? 0.6 + 0.4 * s : 0.6}) rotate(${active ? -2 : 0}deg)`, display: 'inline-block', fontFamily: 'Saira', fontStyle: 'italic', fontWeight: 900, fontSize: 92, lineHeight: 1.05, textTransform: 'uppercase', padding: '4px 16px', color: active ? BG : w.hot ? Y : '#fff', background: active ? Y : 'transparent', borderRadius: 8, textShadow: active ? 'none' : '0 6px 0 #000, 0 0 24px rgba(0,0,0,.9)', boxShadow: active ? '0 0 40px rgba(255,204,0,.6)' : 'none'}}>{w.w}</span>
        );
      })}
    </div>
  );
};

const ProgressBar: React.FC = () => {
  const f = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  return <div style={{position: 'absolute', top: 0, left: 0, height: 10, width: `${(f / durationInFrames) * 100}%`, background: Y, boxShadow: `0 0 20px ${Y}`}} />;
};

const CTA: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const wipe = interpolate(f, [0, 10], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  const word = (i: number) => spring({frame: f - 6 - i * 3, fps, config: {damping: 11, stiffness: 220}});
  const av = spring({frame: f - 10, fps, config: {damping: 9, stiffness: 110}});
  const btn = spring({frame: f - 40, fps, config: {damping: 8, stiffness: 200}});
  const pulse = 1 + Math.max(0, Math.sin((f - 50) / 6)) * 0.05 * (f > 50 ? 1 : 0);
  const shine = ((f - 45) % 45) / 45;
  const head = ['LEILÃO', 'DE', 'CARTAS', 'NO', 'WHATSAPP'];
  return (
    <AbsoluteFill style={{clipPath: `polygon(0 0, ${wipe * 140}% 0, ${wipe * 140 - 40}% 100%, 0 100%)`}}>
      <AbsoluteFill style={{background: `radial-gradient(circle at 50% 45%, #3a2c08 0%, ${BG} 60%)`}} />
      <Particles count={30} />
      <Img src={LOGO_FULL} style={{position: 'absolute', bottom: 70, left: 370, width: 340, opacity: interpolate(f, [20, 40], [0, 0.95], clamp)}} />
      <div style={{position: 'absolute', top: 150, left: 0, right: 0, textAlign: 'center', fontFamily: MONO, fontWeight: 600, fontSize: 30, letterSpacing: '.18em', color: Y, opacity: interpolate(f, [4, 14], [0, 1], clamp)}}>TODA SEMANA · AO VIVO NO GRUPO</div>
      <div style={{position: 'absolute', top: 210, left: 60, right: 60, textAlign: 'center', fontFamily: 'Saira', fontStyle: 'italic', fontWeight: 900, fontSize: 116, lineHeight: 0.95, color: '#fff'}}>
        {head.map((w, i) => <span key={i} style={{display: 'inline-block', margin: '0 14px', transform: `translateY(${(1 - word(i)) * -160}px) scale(${0.5 + 0.5 * word(i)})`, opacity: word(i), color: i === 4 ? Y : '#fff'}}>{w}</span>)}
      </div>
      <Img src={staticFile('avatar.webp')} style={{position: 'absolute', left: 280, top: 560, width: 520, transform: `translateY(${(1 - av) * 900}px) rotate(${Math.sin(f / 9) * 1.5}deg)`, filter: 'drop-shadow(0 0 50px rgba(255,204,0,.35))'}} />
      <div style={{position: 'absolute', top: 1300, left: 0, right: 0, display: 'flex', justifyContent: 'center'}}>
        <div style={{position: 'relative', overflow: 'hidden', background: Y, color: BG, fontFamily: 'Saira', fontStyle: 'italic', fontWeight: 900, fontSize: 50, lineHeight: 1, padding: '30px 54px', clipPath: 'polygon(22px 0,100% 0,calc(100% - 22px) 100%,0 100%)', transform: `scale(${btn * pulse})`, boxShadow: '0 0 80px rgba(255,204,0,.5)'}}>
          ENTRA NO GRUPO · LINK NA BIO
          <div style={{position: 'absolute', top: 0, bottom: 0, left: `${shine * 160 - 30}%`, width: 90, background: 'linear-gradient(90deg,transparent,rgba(255,255,255,.8),transparent)', transform: 'skewX(-20deg)'}} />
        </div>
      </div>
      <div style={{position: 'absolute', top: 1450, left: 0, right: 0, textAlign: 'center', fontFamily: MONO, fontWeight: 600, fontSize: 34, letterSpacing: '.14em', color: '#fff', opacity: interpolate(f, [50, 60], [0, 1], clamp)}}>@SUPPLY.TCG</div>
    </AbsoluteFill>
  );
};

export const Reel: React.FC<ReelProps> = (p) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const ctaF = Math.round(p.ctaStart * fps);
  const flash = interpolate(f, [12, 14, 22], [0, 0.8, 0], clamp) + interpolate(f, [ctaF, ctaF + 2, ctaF + 10], [0, 0.6, 0], clamp);
  const shakeAmt = interpolate(f, [12, 24], [18, 0], clamp);
  const shake = f > 12 && f < 24 ? (random(`sh${f}`) - 0.5) * shakeAmt : 0;
  const flipF = Math.round((p.zoomEnd + 2.3) * fps);
  const zoomF = Math.round(p.zoomStart * fps);
  return (
    <AbsoluteFill style={{background: BG}}>
            <AbsoluteFill style={{transform: `translate(${shake}px, ${shake * 0.6}px)`}}>
        <Background />
        <Card {...p} />
        <Info {...p} />
        <Tag text={p.gancho} />
        <Img src={WORDMARK} style={{position: 'absolute', left: 300, bottom: 80, width: 480, opacity: 0.95}} />
      </AbsoluteFill>
      <Sequence from={ctaF}><CTA /></Sequence>
      <Captions words={p.words} hideAfter={p.ctaStart} />
      <ProgressBar />
      <AbsoluteFill style={{background: '#fff', opacity: flash, pointerEvents: 'none'}} />
      {p.audio ? <Audio src={staticFile(p.audio)} /> : null}
      <Sequence from={0}><Audio src={staticFile('whoosh.mp3')} volume={0.6} /></Sequence>
      <Sequence from={12}><Audio src={staticFile('hit.mp3')} volume={0.9} /></Sequence>
      <Sequence from={zoomF}><Audio src={staticFile('whoosh.mp3')} volume={0.45} /></Sequence>
      <Sequence from={flipF}><Audio src={staticFile('whoosh.mp3')} volume={0.45} /></Sequence>
      <Sequence from={ctaF - 4}><Audio src={staticFile('whoosh.mp3')} volume={0.6} /></Sequence>
    </AbsoluteFill>
  );
};
