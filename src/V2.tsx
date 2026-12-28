import React from 'react';
import {AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing, random} from 'remotion';
import '@fontsource/anton';
import '@fontsource/saira/900-italic.css';
import '@fontsource/jetbrains-mono/700.css';

// ---------- tipos do roteiro (spec) ----------
type Word = {text: string; start: number; end: number};
type Cam = {t: number; x: number; y: number; s: number; cut?: boolean};
type Sticker = {t: number; d: number; text: string; bg?: string; fg?: string; rot?: number; x?: number; y?: number; size?: number; shake?: boolean; sfx?: string};
type Chip = {t: number; text: string; color?: string};
type Fx = {t: number; d: number; kind: 'circle' | 'frame' | 'flash' | 'shake' | 'dim'; x?: number; y?: number; r?: number};
type Bid = {t: number; who: string; text: string; me?: boolean};
export type V2Props = {
  duration: number;
  theme: {bg1: string; bg2: string; accent: string; accent2: string};
  banner: string;
  card: {src: string; source: string};
  audio: string;
  words: Word[];
  keywords: string[];
  cam: Cam[];
  stickers: Sticker[];
  chips: Chip[];
  chipsUntil: number;
  fx: Fx[];
  auction: {from: number; to: number; title: string; bids: Bid[]};
  cta: {from: number; keyword: string; line1: string; line2: string};
  sfx: {t: number; src: string; v?: number}[];
};

const FPS = 30;
const INK = '#0b0714';
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const ANTON = 'Anton';
const SAIRA = 'Saira';
const MONO = 'JetBrains Mono';
const src = (s: string) => (s.startsWith('http') ? s : staticFile(s));
const ease = Easing.inOut(Easing.cubic);

// ---------- câmera sobre a carta ----------
const CW = 780, CH = Math.round(780 * 1.395);
const CX = 540, CY = 930; // centro da carta em repouso
const AX = 540, AY = 900; // onde o ponto focado fica na tela
function camAt(cam: Cam[], t: number) {
  let i = 0;
  while (i < cam.length - 1 && cam[i + 1].t <= t) i++;
  const a = cam[i], b = cam[i + 1];
  if (!b || b.cut) return a;
  const k = ease(Math.min(1, Math.max(0, (t - a.t) / Math.max(0.01, b.t - a.t))));
  return {t, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, s: a.s + (b.s - a.s) * k};
}
function lastCut(cam: Cam[], t: number) {
  let c = -99;
  for (const k of cam) if (k.cut && k.t <= t) c = k.t;
  return c;
}

const Bg: React.FC<{p: V2Props}> = ({p}) => {
  const f = useCurrentFrame();
  const rays = Array.from({length: 18});
  return (
    <AbsoluteFill style={{background: `radial-gradient(circle at 50% 45%, ${p.theme.bg2} 0%, ${p.theme.bg1} 70%)`, overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: 540 - 1400, top: 930 - 1400, width: 2800, height: 2800, transform: `rotate(${f * 0.15}deg)`, opacity: 0.16}}>
        {rays.map((_, i) => (
          <div key={i} style={{position: 'absolute', left: 1400 - 70, top: 0, width: 140, height: 1400, transformOrigin: '50% 100%', transform: `rotate(${(i * 360) / rays.length}deg)`, background: `linear-gradient(${p.theme.accent2}, transparent)`, clipPath: 'polygon(30% 0,70% 0,52% 100%,48% 100%)'}} />
        ))}
      </div>
      {Array.from({length: 40}).map((_, i) => {
        const x = random('x' + i) * 1080, y0 = random('y' + i) * 1920, sp = 0.3 + random('s' + i) * 0.8;
        const y = (y0 - f * sp * 2 + 1920 * 4) % 1920;
        const tw = 0.3 + 0.7 * Math.abs(Math.sin(f / (10 + random('t' + i) * 20) + i));
        return <div key={i} style={{position: 'absolute', left: x, top: y, width: 5, height: 5, borderRadius: 5, background: i % 3 ? '#fff' : p.theme.accent, opacity: tw * 0.6}} />;
      })}
    </AbsoluteFill>
  );
};

const CardStage: React.FC<{p: V2Props}> = ({p}) => {
  const f = useCurrentFrame();
  const t = f / FPS;
  const c = camAt(p.cam, t);
  const since = t - lastCut(p.cam, t);
  const punch = since < 0.25 ? 1 + 0.06 * (1 - since / 0.25) : 1; // soco no corte
  const s = c.s * punch;
  const dx = (c.x - 0.5) * CW, dy = (c.y - 0.5) * CH;
  let tx = AX - CX - s * dx, ty = AY - CY - s * dy;
  // tremidas
  let shake = 0;
  for (const fx of p.fx) if (fx.kind === 'shake' && t >= fx.t && t < fx.t + fx.d) shake = 1 - (t - fx.t) / fx.d;
  for (const st of p.stickers) if (st.shake && t >= st.t && t < st.t + 0.35) shake = Math.max(shake, 1 - (t - st.t) / 0.35);
  tx += Math.sin(f * 2.7) * 18 * shake; ty += Math.cos(f * 3.1) * 14 * shake;
  // entrada da carta
  const enter = spring({frame: f - Math.round(p.cam[1]?.t * FPS || 0), fps: FPS, config: {damping: 13, stiffness: 120}});
  const preReveal = t < (p.cam[1]?.t ?? 0);
  const rotY = preReveal ? 0 : (1 - enter) * -100;
  const breathe = Math.sin(f / 22) * 1.2;
  const glare = ((f % 90) / 90) * 220 - 60;
  return (
    <AbsoluteFill style={{perspective: 1800}}>
      <div style={{position: 'absolute', left: CX - CW / 2, top: CY - CH / 2, width: CW, height: CH, transform: `translate(${tx}px, ${ty}px) scale(${s}) rotateY(${rotY}deg) rotate(${breathe * (c.s < 1.2 ? 1 : 0.2)}deg)`, filter: preReveal ? 'blur(18px) brightness(.45)' : 'none'}}>
        <div style={{position: 'absolute', inset: 0, borderRadius: 34, overflow: 'hidden', boxShadow: `0 40px 120px rgba(0,0,0,.7), 0 0 90px ${p.theme.accent2}55`}}>
          <Img src={src(p.card.src)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
          <div style={{position: 'absolute', inset: 0, background: `linear-gradient(115deg, transparent ${glare - 25}%, rgba(255,255,255,.28) ${glare}%, transparent ${glare + 25}%)`, mixBlendMode: 'overlay'}} />
        </div>
        {p.fx.map((fx, i) => <CardFx key={i} fx={fx} t={t} accent={p.theme.accent} />)}
      </div>
    </AbsoluteFill>
  );
};

const CardFx: React.FC<{fx: Fx; t: number; accent: string}> = ({fx, t, accent}) => {
  if (fx.kind !== 'circle' && fx.kind !== 'frame') return null;
  if (t < fx.t || t > fx.t + fx.d) return null;
  const k = (t - fx.t) / fx.d;
  const io = interpolate(t - fx.t, [0, 0.15, fx.d - 0.2, fx.d], [0, 1, 1, 0], clamp);
  if (fx.kind === 'circle') {
    const R = (fx.r ?? 0.15) * CW;
    const draw = interpolate(t - fx.t, [0, 0.45], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
    const per = 2 * Math.PI * R;
    return (
      <svg style={{position: 'absolute', left: (fx.x ?? 0.5) * CW - R - 20, top: (fx.y ?? 0.5) * CH - R - 20, width: 2 * R + 40, height: 2 * R + 40, opacity: io, overflow: 'visible'}}>
        <circle cx={R + 20} cy={R + 20} r={R} fill="none" stroke="#000" strokeWidth={16} strokeDasharray={per} strokeDashoffset={per * (1 - draw)} strokeLinecap="round" transform={`rotate(-90 ${R + 20} ${R + 20})`} />
        <circle cx={R + 20} cy={R + 20} r={R} fill="none" stroke={accent} strokeWidth={9} strokeDasharray={per} strokeDashoffset={per * (1 - draw)} strokeLinecap="round" transform={`rotate(-90 ${R + 20} ${R + 20})`} />
      </svg>
    );
  }
  if (fx.kind === 'frame') {
    const sc = interpolate(t - fx.t, [0, 0.3], [1.25, 1], {...clamp, easing: Easing.out(Easing.back(1.6))});
    return (
      <div style={{position: 'absolute', inset: -46, opacity: io, transform: `scale(${sc})`, border: '34px solid transparent', borderImage: 'linear-gradient(135deg,#8a5a12,#f7d774,#a8741a,#ffe9a3,#7a4e0e) 1', boxShadow: 'inset 0 0 0 6px #3b2405, 0 0 0 6px #3b2405, 0 30px 80px rgba(0,0,0,.6)'}} />
    );
  }
  return null;
};

// ---------- figurinhas ----------
const StickerEl: React.FC<{st: Sticker; t: number; accent: string}> = ({st, t, accent}) => {
  if (t < st.t || t > st.t + st.d) return null;
  const f = (t - st.t) * FPS;
  const pop = spring({frame: f, fps: FPS, config: {damping: 9, stiffness: 260}});
  const out = interpolate(t, [st.t + st.d - 0.15, st.t + st.d], [1, 0], clamp);
  const wob = Math.sin(f / 5) * 1.2;
  const size = st.size ?? 110;
  return (
    <div style={{position: 'absolute', left: (st.x ?? 0.5) * 1080, top: (st.y ?? 0.5) * 1920, transform: `translate(-50%,-50%) rotate(${(st.rot ?? -4) + wob}deg) scale(${pop * out})`}}>
      <div style={{background: st.bg ?? accent, color: st.fg ?? INK, fontFamily: ANTON, fontSize: size, lineHeight: 1.02, padding: `${size * 0.12}px ${size * 0.3}px ${size * 0.08}px`, border: '8px solid #000', borderRadius: 14, boxShadow: '12px 12px 0 #000', whiteSpace: 'pre', textAlign: 'center', textTransform: 'uppercase', letterSpacing: 1}}>
        {st.text}
      </div>
    </div>
  );
};

// ---------- legendas palavra a palavra ----------
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
const Captions: React.FC<{p: V2Props; hideFrom: number[][]}> = ({p, hideFrom}) => {
  const f = useCurrentFrame();
  const t = f / FPS;
  if (hideFrom.some(([a, b]) => t >= a && t < b)) return null;
  // grupos de até 3 palavras, quebrando em pontuação
  const groups: Word[][] = [];
  let g: Word[] = [];
  p.words.forEach((w) => {
    g.push(w);
    if (g.length >= 3 || /[.,!?]$/.test(w.text)) { groups.push(g); g = []; }
  });
  if (g.length) groups.push(g);
  const gi = groups.findIndex((gr, i) => t >= gr[0].start - 0.05 && (i === groups.length - 1 || t < groups[i + 1][0].start - 0.05));
  if (gi < 0) return null;
  const gr = groups[gi];
  if (t > gr[gr.length - 1].end + 0.6) return null;
  const kw = new Set(p.keywords.map(norm));
  const appear = spring({frame: f - Math.round((gr[0].start - 0.05) * FPS), fps: FPS, config: {damping: 12, stiffness: 300}});
  return (
    <div style={{position: 'absolute', left: 40, right: 40, top: 1560, textAlign: 'center', transform: `scale(${0.85 + 0.15 * appear})`}}>
      {gr.map((w, i) => {
        const on = t >= w.start - 0.03;
        const isKw = kw.has(norm(w.text));
        const color = isKw ? p.theme.accent : '#fff';
        return (
          <span key={i} style={{display: 'inline-block', margin: '0 18px', fontFamily: ANTON, fontSize: 104, lineHeight: 1.05, textTransform: 'uppercase', color, opacity: on ? 1 : 0.35, WebkitTextStroke: '14px #000', paintOrder: 'stroke fill', transform: `translateY(${on ? 0 : 10}px) scale(${on && t < w.start + 0.12 ? 1.12 : 1})`, textShadow: '0 8px 0 #000'}}>
            {w.text.replace(/[.,!?]$/g, '')}
          </span>
        );
      })}
    </div>
  );
};

// ---------- topo: logo + faixa ----------
const Top: React.FC<{p: V2Props}> = ({p}) => {
  const f = useCurrentFrame();
  const items = Array.from({length: 6}).map(() => p.banner).join('  ★  ');
  return (
    <>
      <div style={{position: 'absolute', top: 54, left: 0, right: 0, display: 'flex', justifyContent: 'center'}}>
        <Img src={staticFile('v2/logo.png')} style={{height: 118}} />
      </div>
      <div style={{position: 'absolute', top: 196, left: -40, right: -40, height: 92, background: p.theme.accent, borderTop: '6px solid #000', borderBottom: '6px solid #000', transform: 'rotate(-2.5deg)', overflow: 'hidden', boxShadow: '0 10px 0 rgba(0,0,0,.45)'}}>
        <div style={{position: 'absolute', top: 6, left: -((f * 5) % 1400), whiteSpace: 'nowrap', fontFamily: ANTON, fontSize: 66, color: INK, letterSpacing: 1}}>{items}  ★  {items}</div>
      </div>
    </>
  );
};

const Chips: React.FC<{p: V2Props}> = ({p}) => {
  const f = useCurrentFrame();
  const t = f / FPS;
  if (t > p.chipsUntil) return null;
  const out = interpolate(t, [p.chipsUntil - 0.2, p.chipsUntil], [1, 0], clamp);
  return (
    <div style={{position: 'absolute', left: 60, top: 330, display: 'flex', flexDirection: 'column', gap: 16, opacity: out}}>
      {p.chips.filter((c) => t >= c.t).map((c, i) => {
        const k = spring({frame: f - Math.round(c.t * FPS), fps: FPS, config: {damping: 12, stiffness: 220}});
        return (
          <div key={i} style={{alignSelf: 'flex-start', transform: `translateX(${(1 - k) * -700}px) rotate(-2deg)`, background: c.color ?? '#fff', color: INK, border: '6px solid #000', boxShadow: '8px 8px 0 #000', fontFamily: ANTON, fontSize: 58, padding: '6px 22px 2px', textTransform: 'uppercase'}}>{c.text}</div>
        );
      })}
    </div>
  );
};

// ---------- leilão (tela ilustrativa) ----------
const Auction: React.FC<{p: V2Props}> = ({p}) => {
  const f = useCurrentFrame();
  const t = f / FPS;
  const a = p.auction;
  if (t < a.from - 0.1 || t > a.to + 0.1) return null;
  const inK = spring({frame: f - Math.round(a.from * FPS), fps: FPS, config: {damping: 14, stiffness: 160}});
  const outK = interpolate(t, [a.to - 0.25, a.to], [0, 1], clamp);
  const shown = a.bids.filter((b) => t >= b.t);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{background: 'rgba(5,3,12,.55)', opacity: inK * (1 - outK)}} />
      <div style={{position: 'absolute', left: 150, top: 330, width: 780, height: 1180, transform: `translateY(${(1 - inK) * 1600 + outK * -1800}px) rotate(${(1 - inK) * 8 + 2}deg)`, background: '#0f1a14', border: '10px solid #000', borderRadius: 60, boxShadow: '18px 18px 0 #000', overflow: 'hidden'}}>
        <div style={{background: '#1f6b4a', color: '#fff', padding: '34px 36px 24px', display: 'flex', alignItems: 'center', gap: 20}}>
          <div style={{width: 76, height: 76, borderRadius: 40, background: '#0b0714', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden'}}><Img src={staticFile('v2/logo.png')} style={{width: 68}} /></div>
          <div>
            <div style={{fontFamily: ANTON, fontSize: 46, lineHeight: 1}}>{a.title}</div>
            <div style={{fontFamily: MONO, fontSize: 22, opacity: 0.8, marginTop: 6}}>lances ao vivo · toda semana</div>
          </div>
        </div>
        <div style={{padding: 30, display: 'flex', flexDirection: 'column', gap: 18}}>
          <div style={{alignSelf: 'flex-start', background: '#233129', borderRadius: 24, padding: 16, display: 'flex', gap: 18, alignItems: 'center'}}>
            <Img src={src(p.card.src)} style={{width: 120, borderRadius: 8}} />
            <div style={{color: '#fff', fontFamily: ANTON, fontSize: 40, lineHeight: 1.1}}>LOTE 01<br /><span style={{color: p.theme.accent}}>LANCE INICIAL</span></div>
          </div>
          {shown.slice(-7).map((b, i) => {
            const k = spring({frame: f - Math.round(b.t * FPS), fps: FPS, config: {damping: 11, stiffness: 300}});
            return (
              <div key={b.t} style={{alignSelf: b.me ? 'flex-end' : 'flex-start', transform: `scale(${k})`, transformOrigin: b.me ? 'right' : 'left', background: b.me ? '#1f6b4a' : '#26332b', color: '#fff', borderRadius: 22, padding: '12px 24px', maxWidth: 560}}>
                {!b.me ? <div style={{fontFamily: MONO, fontSize: 22, color: p.theme.accent2}}>{b.who}</div> : null}
                <div style={{fontFamily: ANTON, fontSize: 48}}>{b.text}</div>
              </div>
            );
          })}
        </div>
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, top: 1528, textAlign: 'center', fontFamily: MONO, fontSize: 24, color: 'rgba(255,255,255,.55)', opacity: inK * (1 - outK)}}>tela ilustrativa do grupo</div>
    </AbsoluteFill>
  );
};

// ---------- chamada final ----------
const CTA: React.FC<{p: V2Props}> = ({p}) => {
  const f = useCurrentFrame();
  const t = f / FPS;
  const c = p.cta;
  if (t < c.from) return null;
  const k = spring({frame: f - Math.round(c.from * FPS), fps: FPS, config: {damping: 14, stiffness: 140}});
  const av = spring({frame: f - Math.round((c.from + 0.3) * FPS), fps: FPS, config: {damping: 10, stiffness: 120}});
  const typed = Math.max(0, Math.min(c.keyword.length, Math.floor((t - c.from - 1.2) * 9)));
  const send = spring({frame: f - Math.round((c.from + 1.2 + c.keyword.length / 9 + 0.3) * FPS), fps: FPS, config: {damping: 10, stiffness: 260}});
  const btn = spring({frame: f - Math.round((c.from + 4) * FPS), fps: FPS, config: {damping: 8, stiffness: 200}});
  const pulse = 1 + Math.max(0, Math.sin(f / 5)) * 0.05;
  return (
    <AbsoluteFill style={k < 0.995 ? {clipPath: `circle(${k * 150}% at 50% 60%)`} : {}}>
      <AbsoluteFill style={{background: `radial-gradient(circle at 50% 40%, ${p.theme.bg2}, ${p.theme.bg1} 70%)`}} />
      <div style={{position: 'absolute', top: 330, left: 0, right: 0, textAlign: 'center', fontFamily: ANTON, fontSize: 150, lineHeight: 0.95, color: '#fff', WebkitTextStroke: '12px #000', paintOrder: 'stroke fill', textShadow: '0 10px 0 #000'}}>
        {c.line1}<br /><span style={{color: p.theme.accent}}>{c.line2}</span>
      </div>
      {/* conversa no direct */}
      <div style={{position: 'absolute', left: 120, top: 690, width: 560, background: '#fff', border: '8px solid #000', borderRadius: 40, boxShadow: '14px 14px 0 #000', padding: '26px 30px', transform: `rotate(-3deg) scale(${k})`}}>
        <div style={{fontFamily: MONO, fontSize: 26, color: '#666'}}>Direct · @supply.tcg</div>
        <div style={{marginTop: 18, display: 'flex', justifyContent: 'flex-end'}}>
          <div style={{background: 'linear-gradient(135deg,#7b2ff7,#f107a3)', color: '#fff', borderRadius: 30, padding: '14px 34px', fontFamily: ANTON, fontSize: 64, transform: `scale(${typed >= c.keyword.length ? 1 + 0.08 * (1 - send) : 1})`}}>
            {c.keyword.slice(0, typed)}<span style={{opacity: typed < c.keyword.length && f % 16 < 8 ? 1 : 0}}>|</span>
          </div>
        </div>
        <div style={{marginTop: 16, opacity: send, transform: `translateY(${(1 - send) * 20}px)`, background: '#eee', borderRadius: 26, padding: '12px 24px', fontFamily: SAIRA, fontStyle: 'italic', fontWeight: 900, fontSize: 36, color: INK, alignSelf: 'flex-start', display: 'inline-block'}}>
          Toma o link! 🔥
        </div>
      </div>
      <Img src={staticFile('v2/avatar.webp')} style={{position: 'absolute', left: 560, top: 740, width: 470, transform: `translateY(${(1 - av) * 900}px) rotate(${Math.sin(f / 9) * 2}deg)`, filter: `drop-shadow(0 0 60px ${p.theme.accent}66)`}} />
      <div style={{position: 'absolute', top: 1390, left: 0, right: 0, display: 'flex', justifyContent: 'center'}}>
        <div style={{background: p.theme.accent, color: INK, fontFamily: ANTON, fontSize: 62, padding: '18px 48px 12px', border: '8px solid #000', boxShadow: '12px 12px 0 #000', transform: `scale(${btn * pulse}) rotate(-2deg)`}}>TODA SEMANA TEM LEILÃO 🔨</div>
      </div>
    </AbsoluteFill>
  );
};

export const ReelV2: React.FC<V2Props> = (p) => {
  const f = useCurrentFrame();
  const t = f / FPS;
  let flash = 0;
  for (const fx of p.fx) if (fx.kind === 'flash') flash = Math.max(flash, interpolate(t, [fx.t, fx.t + 0.05, fx.t + fx.d], [0, 0.85, 0], clamp));
  let dim = 0;
  for (const fx of p.fx) if (fx.kind === 'dim') dim = Math.max(dim, interpolate(t, [fx.t, fx.t + 0.2, fx.t + fx.d - 0.2, fx.t + fx.d], [0, 1, 1, 0], clamp));
  return (
    <AbsoluteFill style={{background: p.theme.bg1}}>
      <Bg p={p} />
      <CardStage p={p} />
      <AbsoluteFill style={{background: 'rgba(0,0,0,.55)', opacity: dim}} />
      <Chips p={p} />
      <Auction p={p} />
      <CTA p={p} />
      <Top p={p} />
      {p.stickers.map((st, i) => <StickerEl key={i} st={st} t={t} accent={p.theme.accent} />)}
      <AbsoluteFill style={{background: 'linear-gradient(to bottom, rgba(0,0,0,0) 72%, rgba(8,4,20,.85) 84%, rgba(8,4,20,.9) 100%)', opacity: t < p.cta.from ? 1 : 0}} />
      <Captions p={p} hideFrom={[]} />
      <div style={{position: 'absolute', bottom: 36, left: 0, right: 0, textAlign: 'center', fontFamily: MONO, fontSize: 22, color: 'rgba(255,255,255,.6)', opacity: t < p.cta.from ? 1 : 0}}>{p.card.source}</div>
      <AbsoluteFill style={{background: '#fff', opacity: flash}} />
      {p.audio ? <Audio src={staticFile(p.audio)} /> : null}
      {p.sfx.map((s, i) => (
        <Sequence key={i} from={Math.max(0, Math.round(s.t * FPS))}>
          <Audio src={staticFile(s.src)} volume={s.v ?? 0.5} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
