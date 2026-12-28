import{P as Tt,f as _t,n as pe,w as ue,a as Sn,b as Mo,B as Mn,c as we,d as En,u as Q,r as Eo,p as Ln,e as In,g as Gt,m as Lo,h as Ke,o as Io,i as Ro,j as An,k as Nn,l as zn,q as On,s as Tn,t as Pn,v as Cn,x as _n,D as Fo,y as je,z as Kn,A as jn,C as Ao,E as qo,F as Bn,G as Ho,H as Rn,I as Fn}from"./index-B4cNCm9u.js";function v(t,e){const r=Tt.get(e);return r?_t(r,t.get(e)):null}function U(t,e){return Tt.has(e)?t.get(e):0}function qn(t,e){const r=e.toLowerCase();let o=!1;for(let c=1;c<=32;c++){const d=U(t,`modmatrix${c}modsource`),i=U(t,`modmatrix${c}modtarget`);if(d===0||i===0)continue;if((v(t,`modmatrix${c}modtarget`)??"").toLowerCase()===r){o=!0;break}}const l=[];for(let c=1;c<=8;c++)for(let d=1;d<=8;d++){if(U(t,`macro${c}target${d}`)===0)continue;if((v(t,`macro${c}target${d}`)??"").toLowerCase()===r){l.push(c);break}}return{mod:o,macros:l}}function Hn(t){var O,N;const e=[],r=((O=t.name)==null?void 0:O.trim())||"Untitled";e.push(`Patch: "${r}"`);const o=[],l=v(t,"voicepolyphony");l&&o.push(l),U(t,"voicedensity")>0&&o.push(`Density ${v(t,"voicedensity")}`),U(t,"voicedetune")>0&&o.push(`Detune ${v(t,"voicedetune")}`);const i=v(t,"voiceglide");i&&i!=="Off"&&o.push(`Glide ${i} ${v(t,"voiceglidetime")??""}`.trim()),U(t,"voiceanalogfeel")>0&&o.push(`AnalogFeel ${v(t,"voiceanalogfeel")}`),U(t,"voicewarmmode")===1&&o.push("Warm"),o.length&&e.push(`Voice: ${o.join(", ")}`);const p=[],x=new Set,L=new Set;for(let s=1;s<=32;s++){const E=U(t,`modmatrix${s}modsource`),k=U(t,`modmatrix${s}modtarget`);if(E===0||k===0)continue;const P=v(t,`modmatrix${s}modsource`)??`#${E}`,S=v(t,`modmatrix${s}modtarget`)??`#${k}`,B=v(t,`modmatrix${s}depth`)??String(U(t,`modmatrix${s}depth`));p.push({slot:s,source:P,target:S,depth:B}),x.add(P),L.add(S)}const g=[],m=new Map;for(let s=1;s<=8;s++){const E=v(t,`macro${s}panelvalue`)??"0",k=(N=t.macroName(s))==null?void 0:N.trim(),P=[];for(let S=1;S<=8;S++){const B=U(t,`macro${s}target${S}`);if(B===0)continue;const z=v(t,`macro${s}target${S}`)??`#${B}`,$=v(t,`macro${s}depth${S}`)??String(U(t,`macro${s}depth${S}`));P.push(`${z} (${$})`);const F=m.get(z)??[];F.push(`Macro ${s}`),m.set(z,F)}if(P.length){const S=k?`Macro ${s} "${k}"`:`Macro ${s}`;g.push(`  ${S} [${E}]: ${P.join(", ")}`)}}const M=[];for(const s of[1,2,3]){const E=U(t,`mixerosc${s}vol`),k=`Osc ${s} Vol`,P=L.has(k),S=m.get(k)??[];if(E<=0&&!P&&S.length===0)continue;const B=v(t,`osc${s}type`)??"?",z=v(t,`osc${s}semi`)??"0",$=s<=2?v(t,`osc${s}mode`):null,F=$&&$!=="Single"?` (${$})`:"",V=[];E<=0&&P&&V.push("Mod"),E<=0&&S.length&&V.push(...S);const tt=V.length?` [via ${V.join(" / ")}]`:"";M.push(`OSC ${s}: ${B}${F}, Semi ${z}, Vol ${v(t,`mixerosc${s}vol`)}${tt}`)}const w=U(t,"mixernoisevol");if(w>0||L.has("Noise Vol")||(m.get("Noise Vol")??[]).length>0){const s=w<=0?" [via Mod/Macro]":"";M.push(`Noise: ${v(t,"noisetype")??"White"}, Vol ${v(t,"mixernoisevol")}${s}`)}const _=U(t,"mixerringmodvol");if(_>0||L.has("Ring Mod Vol")||(m.get("Ring Mod Vol")??[]).length>0){const s=_<=0?" [via Mod/Macro]":"";M.push(`Ring Mod: Vol ${v(t,"mixerringmodvol")}${s}`)}M.length&&e.push(...M);for(const s of[1,2,3,4]){const E=U(t,`mutant${s}wet`),k=`Mut ${s} Dry/Wet`,P=L.has(k),S=m.get(k)??[];if(E<=0&&!P&&S.length===0)continue;const B=v(t,`mutant${s}mode`)??"?",z=v(t,`mutant${s}sourcefmlin`),$=v(t,`mutant${s}ratio`),F=v(t,`mutant${s}depth`),V=v(t,`mutant${s}wet`),tt=[z?`Src ${z}`:null,$?`Ratio ${$}`:null,F?`Depth ${F}`:null].filter(Boolean).join(", "),rt=[];S.length&&rt.push(...S),P&&rt.push("Mod");const $t=rt.length?` [via ${rt.join(" / ")}]`:"";e.push(`MUT ${s}: ${B} (${tt}, Wet ${V}${$t})`)}const H=v(t,"mixerfilterrouting");H&&e.push(`Filter Routing: ${H}`);for(const s of[1,2]){const E=v(t,`filter${s}type`)??v(t,`filter${s}mode`),k=v(t,`filter${s}cutoff`),P=v(t,`filter${s}resonance`),S=v(t,`filter${s}drive`),B=[E,k?`Cutoff ${k}`:null,P?`Res ${P}`:null,S?`Drive ${S}`:null].filter(Boolean).join(", ");B&&e.push(`Filter ${s}: ${B}`)}for(const s of[1,2,3,4,5]){if(s!==2&&!x.has(`Env ${s}`))continue;const E=U(t,`env${s}bpmsync`)===1,k=v(t,E?`env${s}attacksyncon`:`env${s}attacksyncoff`)??"?",P=v(t,E?`env${s}decaysyncon`:`env${s}decaysyncoff`)??"?",S=v(t,`env${s}sustain`)??"?",B=v(t,E?`env${s}releasesyncon`:`env${s}releasesyncoff`)??"?",z=s===2?" (Amp)":"";e.push(`ENV ${s}${z}: A ${k} / D ${P} / S ${S} / R ${B}`)}for(const s of[1,2,3,4,5]){if(!x.has(`LFO ${s}`)&&!x.has(`LFO ${s}+`)&&!x.has(`LFO ${s} Unipolar`))continue;const E=v(t,`lfo${s}wave`)??"?",k=U(t,`lfo${s}bpmsync`)===1,P=v(t,k?`lfo${s}ratesyncon`:`lfo${s}ratesyncoff`)??"?",S=v(t,`lfo${s}trigsync`)??"?",B=v(t,`lfo${s}oneshot`)??"Off",z=U(t,`lfo${s}smooth`),$=U(t,`lfo${s}phase`),F=v(t,`lfo${s}quantize`),V=[z>0?`Smooth ${z}`:null,$>0?`Phase ${$}°`:null,F&&F!=="Off"?`Quant ${F}`:null].filter(Boolean);let tt=`LFO ${s}: ${E}, Rate ${P}${k?" (Sync)":""}, Trig ${S}, OneShot ${B}${V.length?`, ${V.join(", ")}`:""}`;if(E==="Step"){const rt=U(t,`lfo${s}steps`)||8,$t=Math.min(rt,32),te=[];for(let ee=1;ee<=$t;ee++)te.push(String(U(t,`lfo${s}step${ee}`)));tt+=`, Steps ${rt} [${te.join(", ")}${rt>$t?`, ...+${rt-$t}`:""}]`}e.push(tt)}if(p.length){e.push("Mod Matrix:");for(const k of p)e.push(`  #${k.slot} ${k.source} -> ${k.target} (${k.depth})`);const s=new Map(p.map(k=>[k.slot,k])),E=[];for(const k of p){const P=/^Matrix (\d+) Depth$/i.exec(k.target);if(!P)continue;const S=s.get(Number(P[1]));S&&E.push(`  ${k.source} scales [#${S.slot} ${S.source} -> ${S.target}] (by ${k.depth})`)}E.length&&(e.push("Mod Chains (Nested):"),e.push(...E))}g.length&&(e.push("Macros:"),e.push(...g));const y=v(t,"prefxtype");if(y&&y!=="Bypass"&&e.push(`Pre-FX: ${y}, Wet ${v(t,"prefxwet")??"?"}`),U(t,"delaywet")>0){const s=U(t,"delaybpmsync")===1,E=v(t,s?"delaytimesyncon":"delaytimesyncoff")??"?",k=v(t,"delayfeedback")??"?",P=v(t,"delayfeedtone")??"?";e.push(`Delay: ${v(t,"delaytype")??"Delay"}, Time ${E}, FB ${k}, Tone ${P}, Wet ${v(t,"delaywet")}`)}if(U(t,"reverbwet")>0){const s=v(t,"reverbtime")??"?",E=v(t,"reverbpredelay")??"?",k=v(t,"reverbtone")??"?";e.push(`Reverb: ${v(t,"reverbtype")??"Hall"}, Time ${s}, PreDelay ${E}, Tone ${k}, Wet ${v(t,"reverbwet")}`)}const u=v(t,"postfxtype");return u&&u!=="Bypass"&&e.push(`Post-FX: ${u}, Wet ${v(t,"postfxwet")??"?"}`),U(t,"arpenable")===1&&e.push(`Arp: On, ${v(t,"arptempo")??"?"} BPM, ${v(t,"arpdivision")??"?"}, Gate ${v(t,"arpgate")??"?"}, Swing ${v(t,"arpswing")??"?"}`),{name:r,activeRoutes:p,text:e.join(`
`)}}const No=(t,e,r)=>Math.max(e,Math.min(r,t)),R=(t,e=1)=>{if(!Number.isFinite(t))return"?";const r=10**e;return String(Math.round(t*r)/r)},ft=t=>!Number.isFinite(t)||t<=0?"0ms":t<.01?`${R(t*1e3,1)}ms`:t<1?`${Math.round(t*1e3)}ms`:`${R(t,2)}s`,ge=(t,e=1)=>`${t>=0?"+":"−"}${R(Math.abs(t),e)}`;function Dn(t){return t>=1e3?`${t/1e3}k`:String(t)}function zo(t){if(t.clarity<.6||t.spectrum.share<.5)return"噪声/打击感";const e=t.spectrum.centroid;return e<1.6?"纯净/柔和":e<3.2?"温暖/圆润":e<6.5?"明亮/泛音丰富":"尖锐/金属感"}function Wn(t){var d,i;const e=t.spectrum.levels.slice(0,8).map((f,p)=>`${p+1}:${R(f,1)}`),r=((d=t.spectrum.amps)==null?void 0:d.length)>2?t.spectrum.amps.filter((f,p)=>(p+1)%2===0).reduce((f,p)=>f+p,0):0,o=((i=t.spectrum.amps)==null?void 0:i.length)>2?t.spectrum.amps.filter((f,p)=>(p+1)%2===1).reduce((f,p)=>f+p,0):0,l=o+r>0?o/(o+r):.5,c=l>.62?"奇数谐波占优（近方波/脉冲/单簧管）":l<.38?"偶数谐波占优（近八度叠加）":"奇偶谐波较均衡";return`前8次谐波相对峰值(dB): ${e.join(", ")}；谐波质心 ${R(t.spectrum.centroid,2)}；谐波能量占比 ${R(t.spectrum.share*100,0)}%；${c}`}function Vn(t){const e=`${Mo(t.midi)} (${R(t.f0,1)} Hz, ${ge(t.cents,0)} cents, MIDI ${t.midi}), 重复清晰度 clarity ${R(t.clarity,2)}`,r=`Attack ${ft(t.adsr.attackS)}, Decay ${ft(t.adsr.decayS)}, Sustain ${R(No(t.adsr.sustain,0,1)*100,0)}%, Release ${ft(t.adsr.releaseS)}；onset ${ft(t.onsetS)}, peak ${ft(t.peakS)}, end ${ft(t.endS)}${t.held?"（采样结束时仍在发声，Release 未完整录到）":""}`,o=t.bands.map((m,M)=>`${Dn(Mn[M]??0)}Hz:${Number.isFinite(m)?R(m,0):"?"}`).join(", "),l=t.brightness.filter(m=>Number.isFinite(m.hz));let c=`谐波质心 ${R(t.spectrum.centroid,2)}（越低越圆润，越高越亮/尖锐）`;if(l.length>0){const m=l.filter(j=>j.db>-30),M=m.length?m:l;let w=M[0],_=M[0];for(const j of M)j.hz>w.hz&&(w=j),j.hz<_.hz&&(_=j);const H=M[0],y=M[M.length-1];c+=`；亮度轨迹 spectral centroid 峰值约 ${Math.round(w.hz)} Hz @${ft(w.t)}，最低约 ${Math.round(_.hz)} Hz @${ft(_.t)}（起点 ${Math.round(H.hz)} Hz → 末端 ${Math.round(y.hz)} Hz）`}const d=[];if(t.glide&&d.push(`音高滑音/下砸: 起始偏离 ${ge(t.glide.semitones,1)} 半音，半程 ${ft(t.glide.halfS)}，九成 ${ft(t.glide.tenthS)}`),t.vibrato&&d.push(`颤音 vibrato: ${R(t.vibrato.rateHz,1)} Hz, 深度 ±${R(t.vibrato.depth,1)} cents`),t.tremolo&&d.push(`震音 tremolo: ${R(t.tremolo.rateHz,1)} Hz, 深度 ±${R(t.tremolo.depth,1)} dB`),t.movement){const m=t.movement;m.pitch&&d.push(`慢速音高摆动: ${R(m.pitch.rateHz,2)} Hz ±${R(m.pitch.depth,1)} cents`),m.level&&d.push(`慢速音量摆动: ${R(m.level.rateHz,2)} Hz ±${R(m.level.depth,1)} dB`),m.timbre&&d.push(`慢速音色摆动: ${R(m.timbre.rateHz,2)} Hz（滤波/波形在缓慢开合）`),m.beat&&d.push(`拍频/失谐拍: ${R(m.beat.rateHz,2)} Hz, ${R(m.beat.depth,1)} dB`)}if(t.second){const m=t.second,M=m.kind==="sub"?"低八度 Sub":m.kind==="octave"?"高八度叠加":"另一振荡器/音程";d.push(`第二音源: ${M} ${ge(m.semitones,2)} 半音, 相对主音峰值 ${R(m.db,1)} dB${m.movement?"（自身也有运动）":""}`)}t.voices&&t.voices.length&&d.push(`齐奏/多声部: ${t.voices.length} 个声部，偏离主音 ${t.voices.map(m=>`${ge(m.cents,1)}c/${R(m.db,1)}dB`).join(", ")}`),t.tine&&d.push(`FM Tine / 金属起音: 比例约 ${R(t.tine.ratio,2)}:1, 强度 ${R(t.tine.db,1)} dB, ${ft(t.tine.fadeS)} 内衰减 20dB`);const i=t.dirt,f=[];i.noise&&f.push(`谐波间噪声 ${R(i.noise.db,1)} dB, 斜率 ${R(i.noise.slope,1)} dB/oct（白0/粉-3/褐-6）`),i.detune&&f.push(`失谐拍频 ${R(i.detune.cents,1)} cents / ${R(i.detune.depth,1)} dB`),i.chorus&&f.push(`合唱/合奏感 ${R(i.chorus.cents,1)} cents, 拍动 ${R(i.chorus.beat,1)} dB${i.chorus.rateHz?` @${R(i.chorus.rateHz,2)}Hz`:""}`),i.drift>.5&&f.push(`音高漂移 ${R(i.drift,1)} cents RMS`),f.length?d.push(`质感/杂质: ${f.join("；")}`):d.push("质感/杂质: 很干净，未见明显噪声、失谐或合唱扩散");const p=t.warnings.map(m=>m==="clipped"?"削波(clipped)":m==="no very short"||m==="very short"?"过短":m==="no clear single note"?"无清晰单一音高（可能是和弦/噪声/打击）":m==="inharmonic or noisy"?"非谐波/噪声成分强":m),x=[`- 音高与音准: ${e}`,`- 谐波结构（峰值时）: ${Wn(t)}`,`- 八度频段（相对最响频段 dB）: ${o}`,`- 亮度与音色变化: ${c}`,`- 振幅包络（近似 ADSR）: ${r}`,`- 动态/调制/音源: ${d.join("；")}`,`- 系统判断: 主音色印象 = ${zo(t)}${p.length?`；注意: ${p.join(", ")}`:""}`].join(`
`),L=t.clarity,g=`${Mo(t.midi)} · ${zo(t)} · A ${ft(t.adsr.attackS)} · D ${ft(t.adsr.decayS)} · S ${R(No(t.adsr.sustain,0,1)*100,0)}% · clarity ${R(L,2)}`;return{summary:x,short:g}}function Un(){const t=pe.getState();if(t.available&&t.active){const r=we(t.channels,t.channelCount);return`CoreAudio ${t.deviceName||"input"} ${r} @${Math.round(t.sampleRate||48e3)}Hz`}const e=ue.getState();return e.active?`WebAudio input ${we(e.channels,e.channelCount)} @${Math.round(e.sampleRate||48e3)}Hz`:""}async function Jn(t=4){const e=pe.getState(),r=ue.getState();let o;if(e.available&&e.active)o=await pe.record(t);else if(r.active)o=await ue.record(t);else throw new Error("没有活动的音频输入。请先在 OSCILLOSCOPE 里连接输入设备（MOTU M4 的 CoreAudio Ch 3+4）。");if(o.samples.length<Math.round(.1*o.sampleRate))throw new Error("录音太短，请重试");let l;try{l=Sn({samples:o.samples,sampleRate:o.sampleRate})}catch(f){const p=f instanceof Error?f.message:String(f);throw/silent/i.test(p)?new Error("录音几乎静音：请先在 Hydrasynth 上弹奏一个音，再点击采集。"):/too short/i.test(p)?new Error("录音太短：请弹奏一个音并保持到采集完成。"):f}const{summary:c,short:d}=Vn(l),i=Un()||"audio input";return{summary:c,short:d,source:i,seconds:o.samples.length/o.sampleRate,analysis:l,capturedAt:Date.now()}}const G="hydra-tutor-overlay-root",Ut="hydra-tutor-toggle-btn",Oo="hydra-tutor-overlay-style",Be="hydra-tutor-panel-pos",Do="hydra-tutor-saved-plans-v1",Wo="hydra-tutor-model",De="gemini-4-hydrogen-medium",To=`agy::${De}`;function Ot(t){const e=t.indexOf("::");return e<=0?{provider:"agy",model:t||De}:{provider:t.slice(0,e),model:t.slice(e+2)}}function Yn(){try{const t=window.localStorage.getItem(Do);if(!t)return[];const e=JSON.parse(t);return Array.isArray(e)?e:[]}catch{return[]}}function ye(t){try{window.localStorage.setItem(Do,JSON.stringify(t))}catch{}}let st=!1,ct=!1,Mt=(()=>{try{return window.localStorage.getItem("hydra-tutor-docked")!=="0"}catch{return!0}})(),Z=!1,It=null,nt=null,lt=!1,X=null,at=!1,D=null,Wt=[],Vt="",Et=!1,At=null,se=!1,Pe=0,et=Yn(),yt=(()=>{try{const t=window.localStorage.getItem(Wo)||"";return t?t.includes("::")?t:`agy::${t}`:To}catch{return To}})(),Re=[],ke=!1,Fe=!1,ie=null;const Zt=4;let W=null,mt=!1,Le=0,Kt=null,Dt=null,Se=null;const Vo="hydra-tutor-auto-review";let Ct=(()=>{try{return window.localStorage.getItem(Vo)==="1"}catch{return!1}})();const Xn=3;let ot=!1,Jt=null,jt=0,xt="",C=null,J="base",zt={base:{},macro:{}};function Qt(t){t?zt[t]={}:zt={base:{},macro:{}}}let vt=[];const Uo="hydra-tutor-settings-open";let Pt=(()=>{try{return window.localStorage.getItem(Uo)==="1"}catch{return!1}})(),le=!1,be=!0,pt=new Set,xe="";const Jo="hydra-tutor-dock-width",Gn=320,Zn=560;function Me(t){return Math.max(Gn,Math.min(Zn,Math.round(Number.isFinite(t)?t:360)))}let Bt=(()=>{try{const t=Number(window.localStorage.getItem(Jo));return t?Me(t):360}catch{return 360}})(),Po=!1;function Qn(){const t=pe.getState();if(t.available&&t.active){const r=we(t.channels,t.channelCount);return{text:`${t.deviceName||"CoreAudio"} ${r} ✓`,ready:!0}}const e=ue.getState();return e.active?{text:`WebAudio ${we(e.channels,e.channelCount)} ✓`,ready:!0}:{text:"音频未连接",ready:!1}}function tr(t,e,r){var i;const o=t.toLowerCase(),c=(((i=e.chipKeys)==null?void 0:i[r])??[]).join(" "),d=`${o} ${c}`;return/filter|filt|cutoff|resonance|res|drive|滤波|截止|共振|过载/.test(d)?"is-filter":/env\s*[1-5]|attack|decay|sustain|release|包络|起音|释音|衰减/.test(d)?"is-env":/lfo|rate|vibrato|tremolo|晃动|颤音|震音/.test(d)?"is-lfo":/mutant|mut[1-4]|fm-|wavstack|wavscan|sync|音色扫描/.test(d)?"is-mut":/noise|噪/.test(d)?"is-noise":/delay|reverb|prefx|postfx|pre-fx|post-fx|chorus|phaser|flanger|rotary|distort|compressor|fx|延迟|混响|效果/.test(d)?"is-fx":/macro|宏/.test(d)?"is-macro":/matrix|mod|->|→|source|destination|调制|连线/.test(d)?"is-matrix":/osc|wave|saw|sine|square|triangle|锯齿|正弦|方波|波形/.test(d)?"is-osc":""}function er(t){const e=t.verdict==="adjust"?"is-adjust":t.verdict==="error"?"is-error":"is-ok",r=t.verdict==="adjust"?"已自动修正":t.verdict==="error"?"复核失败":"方向正确",o=[t.actionsCount?`自动执行 ${t.actionsCount} 个修正动作`:"",t.revisedCount?`重排后续 ${t.revisedCount} 步`:"",t.error?`错误：${t.error}`:""].filter(Boolean).join(" · ");return`<details class="ht-step-review ${e}" ${t.verdict!=="on_track"?"open":""}><summary><span class="ht-review-badge">🎧 ${r}</span><span class="ht-review-snippet">${T(t.assessment)}</span></summary><div class="ht-review-body">${T(t.assessment)}${o?`<div class="ht-review-extra">${T(o)}</div>`:""}</div></details>`}function ve(){if(mt){const t=Math.max(0,Zt-(Date.now()-Le)/1e3);return Se?`自动弹奏 ${Se} 并录音… ${t.toFixed(1)}s`:`请弹奏并保持一个音… ${t.toFixed(1)}s`}return ot?"AI 正在试听复核并调整方案…":Kt||(W?`已采集 ${W.seconds.toFixed(1)}s · ${W.short}`:"未采集：弹一个音后点击采集，AI 会结合真实音频特征分析")}function Co(){const t=document.querySelector(".ht-audio-row");if(!t)return;const e=t.querySelector("[data-ht-audio]"),r=t.querySelector(".ht-audio-status");if(e)if(e.disabled=Z||at||X!==null||mt||ot,mt){const o=Math.max(0,Zt-(Date.now()-Le)/1e3);e.textContent=`● 录制中 ${o.toFixed(1)}s`}else e.textContent=W?"↻ 重新采集":"● 采集音频";if(r){const o=r.classList.contains("is-clickable");r.textContent=ve(),r.className=`ht-audio-status${o?" is-clickable":""}${Kt?" is-error":ot?" is-review":W?" is-ok":""}`,r.title=(W==null?void 0:W.summary)??""}}async function Yo(t){if(mt)return!1;mt=!0,Kt=null,Le=Date.now(),Se=t!=null&&t.auto?t.noteLabel??null:null,Co(),Dt!==null&&window.clearInterval(Dt),Dt=window.setInterval(Co,100);let e=null,r=null,o=!1,l=!1;try{const c=Jn(Zt);if(t!=null&&t.auto&&typeof t.note=="number"){const i=t.note,f=Q.getState();e=window.setTimeout(()=>{o=!0,Q.getState().note(i,!0,108)},280),r=window.setTimeout(()=>{o&&(o=!1,Q.getState().note(i,!1))},Math.min(2400,Math.round((Zt-1)*1e3)))}const d=await c;W={summary:d.summary,short:d.short,source:d.source,seconds:d.seconds,capturedAt:d.capturedAt},l=!0}catch(c){Kt=c instanceof Error?c.message:String(c)}finally{e!==null&&window.clearTimeout(e),r!==null&&window.clearTimeout(r),o&&typeof(t==null?void 0:t.note)=="number"&&Q.getState().note(t.note,!1),Dt!==null&&(window.clearInterval(Dt),Dt=null),mt=!1,Se=null,a&&I(a)}return l}function Xo(){return Fe?Promise.resolve():ie||(ke=!0,ie=(async()=>{try{const e=await(await fetch("/__tutor_models",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"})).json();if(Array.isArray(e.providers)){const r=[];for(const o of e.providers){if(!o||typeof o.id!="string"||!Array.isArray(o.models))continue;const l=o.models.filter(c=>c&&typeof c.id=="string"&&c.id.trim()).map(c=>({id:String(c.id),name:String(c.name||c.id)}));l.length>0&&r.push({id:o.id,label:String(o.label||o.id),models:l})}r.length>0&&(Re=r)}}catch{}finally{ke=!1,Fe=!0,ie=null,a&&st&&I(a)}})(),ie)}let Lt=(()=>{try{return window.localStorage.getItem("hydra-tutor-analyze-mode")==="modfx"?"modfx":"init"}catch{return"init"}})(),Rt=or(),a=null,ut=null,$e=null,Ft=null,Ce=null,_o=!1;function or(){try{const t=window.localStorage.getItem(Be);if(!t)return null;const e=JSON.parse(t);if(typeof e.left=="number"&&typeof e.top=="number")return{left:e.left,top:e.top}}catch{}return null}function nr(t){Rt=t;try{t?window.localStorage.setItem(Be,JSON.stringify(t)):window.localStorage.removeItem(Be)}catch{}}function Go(t,e){return Pn(t,e.offsetWidth,e.offsetHeight,window.innerWidth,window.innerHeight)}function rr(t){if(!Rt){t.style.left="",t.style.top="",t.style.right="18px",t.style.bottom="18px";return}const e=Go(Rt,t);Rt=e,t.style.left=`${e.left}px`,t.style.top=`${e.top}px`,t.style.right="auto",t.style.bottom="auto"}function ar(t){ut=t}function sr(t){$e=t}function We(){lt=!0,$e==null||$e(),nt&&(nt.abort(),nt=null),Jt&&(Jt.abort(),Jt=null),Z=!1,It=null,ot=!1,at=!1,X=null,Yt(),a&&st&&I(a)}function ir(t){Ft=t}function lr(t){Wt=t,a&&st&&I(a)}function cr(){if(document.getElementById(Oo))return;const t=document.createElement("style");t.id=Oo,t.textContent=`
header.patch-bar .more-menu {
  margin-left: 0;
}
#${Ut} {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
  flex-shrink: 0;
  margin-left: auto;
}
#${Ut}.is-open {
  background: rgba(249, 115, 22, 0.2);
  border-color: rgba(249, 115, 22, 0.85);
  color: #fdba74;
}
#${Ut} .ht-toggle-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #f97316;
  box-shadow: 0 0 6px rgba(249, 115, 22, 0.85);
}
#${G} {
  position: fixed;
  right: 18px;
  bottom: 18px;
  width: 344px;
  max-width: calc(100vw - 36px);
  max-height: calc(100vh - 90px);
  display: flex;
  flex-direction: column;
  z-index: 9999;
  font-family: 'Barlow', -apple-system, BlinkMacSystemFont, sans-serif;
  color: #f4f4f5;
  background: rgba(18, 18, 22, 0.92);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 12px;
  box-shadow: 0 18px 42px rgba(0, 0, 0, 0.52), 0 0 0 1px rgba(249, 115, 22, 0.14);
  overflow: hidden;
  transition: opacity 0.2s ease, transform 0.2s ease;
}
#${G}.is-docked:not(.is-collapsed) {
  top: 0 !important;
  right: 0 !important;
  bottom: 0 !important;
  left: auto !important;
  width: var(--ht-dock-w, 360px) !important;
  height: 100vh !important;
  max-height: 100vh !important;
  border-radius: 0 !important;
  border-top: 0 !important;
  border-right: 0 !important;
  border-bottom: 0 !important;
  display: flex;
  flex-direction: column;
  box-shadow: -8px 0 28px rgba(0, 0, 0, 0.45);
}
#${G}.is-docked:not(.is-collapsed) .ht-header {
  cursor: default;
}
#${G}.is-docked:not(.is-collapsed) .ht-body {
  flex: 1 1 auto;
  max-height: none !important;
}
body.ht-docked-active .app,
body.ht-docked-active .app.app--no-pads:not(.app--fit),
body.ht-docked-active .app.app--fit {
  width: calc(100vw - var(--ht-dock-w, 360px)) !important;
  max-width: none !important;
  margin: 0 !important;
  padding-right: 10px !important;
  box-sizing: border-box !important;
  overflow-x: auto !important;
  transform-origin: top left;
}
body.ht-docked-active .app .dash {
  min-width: 0;
}
#${G}.is-collapsed .ht-body,
#${G}.is-collapsed .ht-progress-wrap,
#${G}.is-collapsed .ht-plan,
#${G}.is-collapsed .ht-composer,
#${G}.is-collapsed .ht-error,
#${G}.is-collapsed .ht-toolbar,
#${G}.is-collapsed .ht-preset-drawer,
#${G}.is-collapsed .ht-model-row,
#${G}.is-collapsed .ht-audio-row,
#${G}.is-collapsed .ht-audio-opts,
#${G}.is-collapsed .ht-settings {
  display: none;
}
#${G}.is-collapsed .ht-header {
  border-bottom: 0;
  padding: 8px 12px;
}
#${G}.is-collapsed.is-running {
  border-color: rgba(249, 115, 22, 0.55);
  box-shadow: 0 14px 32px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(249, 115, 22, 0.25);
}
.ht-mini-bar {
  display: none;
}
#${G}.is-collapsed .ht-mini-bar {
  display: flex;
  flex-direction: column;
  background: rgba(14, 15, 19, 0.9);
  border-top: 1px solid rgba(255, 255, 255, 0.06);
}
.ht-mini-row {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 12px 7px;
  font-size: 11.5px;
  line-height: 1.25;
  color: #e4e6ec;
  min-width: 0;
}
.ht-mini-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
  background: #525663;
}
.ht-mini-dot.is-running {
  background: #f97316;
  box-shadow: 0 0 8px rgba(249, 115, 22, 0.9);
  animation: htPulse 1s ease-in-out infinite;
}
.ht-mini-dot.is-done {
  background: #22c55e;
  box-shadow: 0 0 6px rgba(34, 197, 94, 0.65);
}
.ht-mini-count {
  flex-shrink: 0;
  font-weight: 700;
  font-size: 10.5px;
  color: #f5b372;
  font-variant-numeric: tabular-nums;
}
.ht-mini-text {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #d7dae2;
}
.ht-mini-track {
  height: 2px;
  width: 100%;
  background: rgba(255, 255, 255, 0.07);
}
.ht-mini-fill {
  height: 100%;
  background: linear-gradient(90deg, #f18c2e, #fbbf24);
  transition: width 0.25s ease;
}
@keyframes htPulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.45; transform: scale(0.85); }
}
.ht-header {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
  background: rgba(255, 255, 255, 0.04);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  cursor: grab;
  user-select: none;
  touch-action: none;
}
.ht-header:active {
  cursor: grabbing;
}
.ht-title-group {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ht-kicker {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #fb923c;
}
.ht-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #f97316;
  box-shadow: 0 0 8px rgba(249, 115, 22, 0.85);
}
.ht-title {
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ht-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}
.ht-btn {
  height: 24px;
  min-width: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.06);
  color: #e4e4e7;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  padding: 0 7px;
  font-family: inherit;
}
.ht-btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.15);
  color: #fff;
}
.ht-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.ht-btn--primary {
  background: #f97316;
  border-color: #fb923c;
  color: #111;
}
.ht-btn--primary:hover:not(:disabled) {
  background: #fb923c;
  color: #111;
}
.ht-progress-wrap {
  flex: 0 0 auto;
  padding: 7px 10px 2px;
  display: flex;
  align-items: center;
  gap: 8px;
}
.ht-progress-bar {
  flex: 1;
  height: 4px;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 999px;
  overflow: hidden;
}
.ht-progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #f97316, #fbbf24);
  border-radius: 999px;
  transition: width 0.3s ease;
}
.ht-progress-text {
  font-size: 11px;
  color: #a1a1aa;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.ht-plan {
  flex: 0 0 auto;
  margin: 0 0 2px;
  padding: 7px 8px;
  font-size: 11.5px;
  line-height: 1.5;
  color: #e4e4e7;
  background: rgba(255, 255, 255, 0.035);
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 8px;
  max-height: none;
  overflow: visible;
  white-space: pre-wrap;
  word-break: break-word;
}
.ht-toolbar {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 6px 8px 2px;
}
.ht-model-row,
.ht-audio-row {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 8px 0;
}
.ht-model-label {
  flex: 0 0 auto;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: #9ea3b0;
}
.ht-model-select {
  flex: 1 1 auto;
  min-width: 0;
  height: 24px;
  border-radius: 6px;
  border: 1px solid #3a3d48;
  background: #1b1c23;
  color: #f4f4f5;
  font: 500 11px/1 'Barlow', -apple-system, BlinkMacSystemFont, sans-serif;
  padding: 0 6px;
  outline: none;
  cursor: pointer;
}
.ht-model-select:hover:not(:disabled) { border-color: #f18c2e; }
.ht-model-select:focus-visible { border-color: #f18c2e; box-shadow: 0 0 0 2px rgba(241, 140, 46, 0.25); }
.ht-model-select:disabled { opacity: 0.55; cursor: default; }
.ht-model-note {
  flex: 0 0 auto;
  font-size: 10px;
  color: #9ea3b0;
}
.ht-audio-row { padding-bottom: 5px; border-bottom: 1px solid #2b2e37; }
.ht-audio-row .ht-btn { flex: 0 0 auto; padding: 2px 7px; font-size: 10.5px; }
.ht-audio-status {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 10.5px;
  line-height: 1.25;
  color: #9ea3b0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ht-audio-status.is-ok { color: #86efac; }
.ht-audio-status.is-error { color: #fca5a5; white-space: normal; }
.ht-auto-toggle {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 10px;
  color: #c4c7d0;
  cursor: pointer;
  user-select: none;
  white-space: nowrap;
}
.ht-auto-toggle input { margin: 0; accent-color: #f18c2e; width: 12px; height: 12px; }
.ht-audio-opts {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 10px;
  padding: 4px 12px 6px;
  border-bottom: 1px solid #2b2e37;
}
.ht-audio-status.is-review { color: #fbbf24; }
.ht-reviews {
  margin: 6px 10px 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 150px;
  overflow-y: auto;
}
.ht-review {
  padding: 6px 8px;
  border-radius: 7px;
  border: 1px solid #2f323d;
  background: #17181e;
  font-size: 10.5px;
  line-height: 1.35;
}
.ht-review.is-ok { border-color: rgba(34, 197, 94, 0.45); }
.ht-review.is-adjust { border-color: rgba(241, 140, 46, 0.65); background: rgba(241, 140, 46, 0.08); }
.ht-review.is-error { border-color: rgba(239, 68, 68, 0.55); }
.ht-review-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  color: #f5b372;
  font-weight: 600;
  margin-bottom: 2px;
}
.ht-review.is-ok .ht-review-title { color: #86efac; }
.ht-review.is-error .ht-review-title { color: #fca5a5; }
.ht-review-text { color: #d4d7df; white-space: normal; }
.ht-body {
  flex: 1 1 auto;
  padding: 6px 8px 10px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 0;
}
.ht-step {
  display: grid;
  grid-template-columns: 20px 1fr;
  gap: 8px;
  padding: 8px 9px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.06);
  background: rgba(255, 255, 255, 0.02);
  transition: border-color 0.2s ease, background 0.2s ease;
}
.ht-step.is-active {
  border-color: rgba(249, 115, 22, 0.65);
  background: rgba(249, 115, 22, 0.12);
}
.ht-step.is-done {
  opacity: 0.78;
}
.ht-step.is-pending {
  opacity: 0.68;
}
.ht-step.is-skipped {
  opacity: 0.4;
  text-decoration: line-through;
}
.ht-badge {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  font-weight: 700;
  margin-top: 1px;
  border: 1px solid rgba(255, 255, 255, 0.22);
  color: #a1a1aa;
}
.ht-step.is-active .ht-badge {
  border-color: #f97316;
  background: #f97316;
  color: #111;
  box-shadow: 0 0 10px rgba(249, 115, 22, 0.6);
}
.ht-step.is-done .ht-badge {
  border-color: rgba(74, 222, 128, 0.6);
  background: rgba(34, 197, 94, 0.18);
  color: #86efac;
}
.ht-step-content {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.ht-step-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.ht-step-title {
  font-size: 12.5px;
  font-weight: 600;
  color: #f4f4f5;
  line-height: 1.3;
}
.ht-step-detail {
  font-size: 11.5px;
  line-height: 1.4;
  color: #d4d4d8;
}
.ht-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 3px;
}
.ht-chip {
  display: inline-flex;
  align-items: center;
  font-size: 10.5px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  padding: 2px 6px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.38);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-left-width: 3px;
  color: #fdba74;
  cursor: default;
  transition: border-color 0.14s ease, background 0.14s ease, color 0.14s ease;
}
.ht-chip [data-v]::before {
  content: attr(data-v);
}
.ht-chip.is-linkable {
  cursor: pointer;
}
.ht-chip.is-linkable::after {
  content: '';
  display: inline-block;
  margin-left: 5px;
  flex: 0 0 auto;
  border: 4px solid transparent;
  border-right: 0;
  border-left-color: currentColor;
  opacity: 0.72;
}
.ht-chip.is-linkable:hover {
  border-color: rgba(249, 115, 22, 0.9);
  background: rgba(249, 115, 22, 0.2);
  color: #fff;
}
.ht-chip.is-linkable:focus-visible {
  outline: 2px solid #f97316;
  outline-offset: 1px;
}
.ht-chip.is-static {
  border: 0;
  border-left-width: 0;
  background: transparent;
  padding: 2px 2px;
  color: #94a3b8;
  cursor: default;
}
.ht-chip.is-kv {
  gap: 4px;
}
.ht-chip .ht-kv-k {
  color: #aab6c5;
}
.ht-chip .ht-kv-v {
  color: #ffddb4;
  font-weight: 600;
}
.ht-chip.is-static .ht-kv-k {
  color: #8b95a5;
}
.ht-chip.is-static .ht-kv-v {
  color: #cbd5e1;
  font-weight: 500;
}
.ht-chip.route {
  display: grid;
  grid-template-columns: 1fr auto 1.35fr 7ch 5px;
  align-items: center;
  gap: 4px;
  flex: 0 0 100%;
  box-sizing: border-box;
  min-width: 0;
  min-height: 28px;
  padding: 4px 7px;
  border-radius: 9px;
  text-align: left;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-left-width: 3px;
}
.ht-chip.route.is-linkable::after {
  grid-column: 5;
  justify-self: end;
  margin-left: 0;
}
.ht-chip.route.is-static {
  border: 0;
  border-left-width: 0;
  background: transparent;
  padding: 2px 2px;
}
.ht-chip.route .ht-r-src,
.ht-chip.route .ht-r-dst {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ht-chip.route .ht-r-src {
  color: var(--src, #cbd5e1);
  font-weight: 600;
}
.ht-chip.route .ht-r-arr {
  color: #64748b;
  font-size: 10px;
}
.ht-chip.route .ht-r-dst {
  color: #e2e8f0;
}
.ht-chip.route .ht-r-dep {
  position: relative;
  text-align: right;
  font-variant-numeric: tabular-nums;
  padding-bottom: 5px;
  color: #e2e8f0;
  white-space: nowrap;
  background:
    linear-gradient(#ffffff, #ffffff) 50% 100% / 1px 4px no-repeat,
    linear-gradient(#475569, #475569) 0 100% / 100% 3px no-repeat;
}
.ht-chip.route .ht-r-dep::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: var(--x, 50%);
  width: var(--w, 0%);
  height: 3px;
  background: #7dd3fc;
  border-radius: 1px;
  pointer-events: none;
}
.ht-chip.is-running {
  border-color: #f97316;
  background: rgba(249, 115, 22, 0.3);
  color: #fff;
  box-shadow: 0 0 10px rgba(249, 115, 22, 0.55);
}
.ht-error {
  flex: 0 0 auto;
  margin: 0 10px 6px;
  padding: 6px 8px;
  border-radius: 6px;
  font-size: 11px;
  color: #fca5a5;
  background: rgba(239, 68, 68, 0.12);
  border: 1px solid rgba(239, 68, 68, 0.35);
}
.ht-warn {
  flex: 0 0 auto;
  margin: 0 10px 6px;
  padding: 6px 8px;
  border-radius: 6px;
  font-size: 11px;
  color: #fde68a;
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(245, 158, 11, 0.4);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.ht-composer {
  flex: 0 0 auto;
  display: flex;
  gap: 6px;
  padding: 8px 10px 10px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(0, 0, 0, 0.25);
}
.ht-input {
  flex: 1;
  min-width: 0;
  height: 30px;
  border-radius: 7px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.06);
  color: #fff;
  font-size: 12px;
  font-family: inherit;
  padding: 0 9px;
  outline: none;
}
.ht-input:focus {
  border-color: #f97316;
  box-shadow: 0 0 0 2px rgba(249, 115, 22, 0.22);
}
.ht-input::placeholder {
  color: #71717a;
}
.ht-empty {
  font-size: 11.5px;
  color: #a1a1aa;
  padding: 8px 4px;
  line-height: 1.45;
}
.param-shell.ht-knob-active {
  position: relative;
  z-index: 25;
  border-radius: 10px;
  box-shadow: 0 0 0 2px #f97316, 0 0 22px rgba(249, 115, 22, 0.72), inset 0 0 10px rgba(249, 115, 22, 0.22);
  background: rgba(249, 115, 22, 0.12);
  transform: scale(1.05);
  transition: transform 0.16s ease, box-shadow 0.16s ease, background 0.16s ease;
}
.param-shell.ht-knob-hover,
[data-mod-source].ht-knob-hover {
  position: relative;
  z-index: 24;
  border-radius: 10px;
  box-shadow: 0 0 0 2px rgba(251, 191, 36, 0.95), 0 0 18px rgba(251, 191, 36, 0.6);
  background: rgba(251, 191, 36, 0.1);
  transition: box-shadow 0.14s ease, background 0.14s ease;
}
.dial__mod-ring.ht-ring-hover,
.wt-mod-ring.ht-ring-hover {
  position: relative;
  transform: scale(1.55) !important;
  filter: brightness(1.45);
  box-shadow: 0 0 0 2px rgba(255, 241, 196, 0.95), 0 0 14px rgba(251, 191, 36, 0.95) !important;
  transition: transform 0.12s ease, box-shadow 0.12s ease !important;
}
.dial__mod-ring.ht-ring-active,
.wt-mod-ring.ht-ring-active {
  position: relative;
  z-index: 30;
  transform: scale(1.45) !important;
  filter: brightness(1.4);
  box-shadow: 0 0 0 2px rgba(255, 251, 235, 0.98), 0 0 16px rgba(251, 191, 36, 0.98),
    0 0 28px rgba(200, 107, 255, 0.7) !important;
}
.dial__mod-ring.ht-ring-active::before,
.wt-mod-ring.ht-ring-active::before {
  content: '';
  position: absolute;
  top: -1px;
  left: 50%;
  width: 2.5px;
  height: 2.5px;
  margin-left: -1.25px;
  border-radius: 50%;
  background: #fffbe8;
  box-shadow: 0 0 4px #fff7cc, 0 0 8px rgba(251, 191, 36, 0.95);
  pointer-events: none;
}
.dial__mod-ring.ht-ring-turning,
.wt-mod-ring.ht-ring-turning {
  animation: ht-ring-turn 0.75s cubic-bezier(0.22, 0.8, 0.36, 1) both !important;
}
@keyframes ht-ring-turn {
  0% { transform: rotate(0deg) scale(1.05); }
  45% { transform: rotate(200deg) scale(1.6); }
  100% { transform: rotate(360deg) scale(1.45); }
}
.mod-src-chip.ht-knob-hover,
.dash-expr-card [data-mod-source].ht-knob-hover {
  position: relative;
  z-index: 26;
  border-radius: 5px;
  box-shadow: 0 0 0 2px #fbbf24, 0 0 18px rgba(251, 191, 36, 0.85) !important;
  background: rgba(251, 191, 36, 0.24) !important;
  transform: scale(1.06);
  transition: transform 0.14s ease, box-shadow 0.14s ease, background 0.14s ease;
}
.mod-src-chip.ht-knob-hover .mod-src-chip__label { color: #fff7dc !important; font-weight: 700; }
.mod-tip__row.is-tutor-focus {
  background: rgba(241, 140, 46, 0.28) !important;
  box-shadow: inset 0 0 0 1px rgba(251, 191, 36, 0.95), 0 0 12px rgba(241, 140, 46, 0.5);
  color: #fff;
}
.mod-tip__row.is-tutor-focus .mod-tip__desc { color: #fff; font-weight: 600; }
.mod-tip__row.is-tutor-focus .mod-tip__depthbar i {
  filter: brightness(1.45);
  transition: left 0.04s linear, width 0.04s linear;
}
.mod-tip__row.is-tutor-focus .mod-tip__amount { color: #ffd08a; text-shadow: 0 0 8px rgba(251, 191, 36, 0.6); }

/* ===== Tutor UI cleanup: clearer hierarchy, larger targets, collapsible settings ===== */
#${G} { font-size: 12px; }
.ht-resize-handle {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 6px;
  cursor: ew-resize;
  z-index: 40;
  background: transparent;
  transition: background 0.12s ease;
}
.ht-resize-handle:hover { background: rgba(249, 115, 22, 0.5); }
.ht-btn { height: 28px; min-width: 28px; font-size: 11.5px; padding: 0 9px; border-radius: 7px; }
.ht-toolbar { flex-direction: column; align-items: stretch; justify-content: flex-start; gap: 5px; padding: 7px 10px 3px; }
.ht-toolbar-row { display: flex; align-items: center; gap: 5px; min-width: 0; }
.ht-toolbar-row .ht-spacer { flex: 1 1 auto; }
.ht-toolbar .ht-actions { flex-wrap: nowrap; min-width: 0; }
.ht-seg { display: inline-flex; border: 1px solid #3a3d48; border-radius: 7px; overflow: hidden; background: #1b1c23; }
.ht-seg-btn {
  height: 26px; padding: 0 8px; border: 0; background: transparent; color: #a1a5b0;
  font: 600 10.5px/1 'Barlow', -apple-system, BlinkMacSystemFont, sans-serif; cursor: pointer; white-space: nowrap;
}
.ht-seg-btn + .ht-seg-btn { border-left: 1px solid #3a3d48; }
.ht-seg-btn:hover:not(:disabled) { color: #fff; background: rgba(255,255,255,0.06); }
.ht-seg-btn.is-active { background: rgba(249, 115, 22, 0.22); color: #fdba74; }
.ht-seg-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.ht-btn--stop { width: 100%; height: 30px; border-color: #ef4444; color: #fca5a5; background: rgba(239, 68, 68, 0.12); }
.ht-btn--stop:hover:not(:disabled) { background: rgba(239, 68, 68, 0.24); color: #fff; }
.ht-run-btn { width: 100%; height: 30px; font-size: 12px; }
.ht-settings { flex: 0 0 auto; border-bottom: 1px solid #2b2e37; }
.ht-settings-summary {
  width: 100%; display: flex; align-items: center; flex-wrap: wrap; gap: 4px 8px;
  padding: 6px 10px; border: 0; background: transparent; color: #d4d7df; cursor: pointer;
  font: 500 10.5px/1.25 'Barlow', -apple-system, BlinkMacSystemFont, sans-serif; text-align: left;
}
.ht-settings-summary:hover { background: rgba(255,255,255,0.04); }
.ht-settings-caret { color: #9ea3b0; font-size: 10px; width: 10px; }
.ht-settings-item { display: inline-flex; align-items: center; gap: 4px; min-width: 0; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ht-settings-item.is-on { color: #86efac; }
.ht-settings-dot { width: 7px; height: 7px; border-radius: 50%; background: #6b7280; flex: 0 0 auto; }
.ht-settings-dot.is-on { background: #22c55e; box-shadow: 0 0 6px rgba(34,197,94,0.8); }
.ht-settings-body { padding-bottom: 2px; }
.ht-model-label { font-size: 10.5px; }
.ht-model-select { height: 27px; font-size: 11.5px; }
.ht-model-note { font-size: 10.5px; }
.ht-audio-row { padding: 6px 10px 4px; }
.ht-audio-row .ht-btn { font-size: 11px; }
.ht-audio-status {
  border: 0; background: transparent; padding: 0; font: 500 11px/1.3 'Barlow', -apple-system, BlinkMacSystemFont, sans-serif;
  text-align: left; cursor: default;
}
.ht-audio-status.is-clickable { cursor: pointer; text-decoration: underline dotted rgba(255,255,255,0.25); }
.ht-audio-status.is-clickable:hover { color: #fff; }
.ht-audio-opts { padding: 3px 10px 6px; gap: 4px 10px; }
.ht-auto-toggle { font-size: 11px; gap: 5px; }
.ht-auto-toggle input { width: 14px; height: 14px; }
.ht-audio-detail {
  margin: 0 10px 7px; padding: 7px 8px; border: 1px solid #343844; border-radius: 7px;
  background: #14151a; color: #d4d7df; font-size: 10.5px; line-height: 1.4;
}
.ht-audio-detail-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 4px; color: #9ea3b0; font-size: 10px; }
.ht-audio-detail pre { margin: 0; white-space: pre-wrap; word-break: break-word; font: 10.5px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace; max-height: 130px; overflow: auto; }
.ht-empty { font-size: 12px; line-height: 1.5; padding: 10px 4px; }
.ht-examples { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.ht-example {
  height: 26px; padding: 0 9px; border-radius: 999px; border: 1px solid rgba(249,115,22,0.45);
  background: rgba(249,115,22,0.10); color: #fdba74; font: 600 10.5px/1 'Barlow', sans-serif; cursor: pointer;
}
.ht-example:hover:not(:disabled) { background: rgba(249,115,22,0.24); color: #fff; }
.ht-example:disabled { opacity: 0.45; cursor: not-allowed; }
.ht-composer {
  flex: 0 0 auto; align-items: flex-end; gap: 7px; }
.ht-input {
  flex: 1 1 auto; min-width: 0; min-height: 34px; max-height: 112px; resize: none; overflow-y: auto;
  padding: 8px 9px; font-size: 12px; line-height: 1.4; box-sizing: border-box;
}
.ht-composer .ht-btn { height: 34px; padding: 0 12px; font-size: 12px; flex: 0 0 auto; }
.ht-list-bar { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 0 2px; color: #9ea3b0; font-size: 10.5px; }
.ht-link-btn { border: 0; background: transparent; color: #fdba74; font: 600 10.5px/1 'Barlow', sans-serif; cursor: pointer; padding: 2px 0; }
.ht-link-btn:hover { color: #fff; }
.ht-step { padding: 9px 10px; gap: 9px; }
.ht-step.is-collapsed { opacity: 0.82; padding: 7px 10px; }
.ht-step.is-checkpoint { border-left: 2px solid rgba(251,191,36,0.55); }
.ht-step-head { align-items: flex-start; }
.ht-step-title { font-size: 13px; line-height: 1.35; }
.ht-step-head-actions { display: inline-flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 4px; flex: 0 0 auto; }
.ht-step-head-actions .ht-btn { height: 26px; padding: 0 7px; font-size: 11px; white-space: nowrap; }
.ht-step-title { flex: 1 1 auto; min-width: 0; }
.ht-step-detail { font-size: 11.5px; line-height: 1.45; color: #d4d7df; }
.ht-checkpoint {
  display: inline-flex; align-items: center; gap: 3px; align-self: flex-start;
  margin-top: 2px; padding: 1px 5px; border-radius: 4px;
  border: 1px solid rgba(251,191,36,0.45); background: rgba(251,191,36,0.10);
  color: #fde68a; font-size: 10px; line-height: 1.25; white-space: nowrap;
}
.ht-chip { font-size: 11px; padding: 3px 7px; border-left-width: 3px; }
.ht-chip.is-osc { border-left-color: #fb923c; }
.ht-chip.is-env { border-left-color: #22c55e; }
.ht-chip.is-lfo { border-left-color: #38bdf8; }
.ht-chip.is-filter { border-left-color: #facc15; }
.ht-chip.is-mut { border-left-color: #c084fc; }
.ht-chip.is-noise { border-left-color: #94a3b8; }
.ht-chip.is-fx { border-left-color: #2dd4bf; }
.ht-chip.is-macro { border-left-color: #d946ef; }
.ht-chip.is-matrix { border-left-color: #60a5fa; }
.ht-chip.is-running {
  border-color: #f97316;
  background: rgba(249, 115, 22, 0.28);
  box-shadow: 0 0 10px rgba(249, 115, 22, 0.5);
}
.ht-step-review {
  margin-top: 5px; border-radius: 6px; border: 1px solid #343844; background: #16171d;
  font-size: 11px; line-height: 1.4; overflow: hidden;
}
.ht-step-review.is-ok { border-color: rgba(34,197,94,0.5); }
.ht-step-review.is-adjust { border-color: rgba(241,140,46,0.7); background: rgba(241,140,46,0.07); }
.ht-step-review.is-error { border-color: rgba(239,68,68,0.55); }
.ht-step-review summary { display: flex; align-items: flex-start; gap: 6px; padding: 5px 7px; cursor: pointer; list-style: none; }
.ht-step-review summary::-webkit-details-marker { display: none; }
.ht-review-badge { flex: 0 0 auto; font-weight: 700; color: #f5b372; white-space: nowrap; }
.ht-step-review.is-ok .ht-review-badge { color: #86efac; }
.ht-step-review.is-error .ht-review-badge { color: #fca5a5; }
.ht-review-snippet { flex: 1 1 auto; min-width: 0; color: #d4d7df; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ht-review-body { padding: 0 8px 7px; color: #d4d7df; white-space: normal; }
.ht-review-extra { margin-top: 4px; color: #9ea3b0; font-size: 10px; }
.ht-preset-drawer {
  position: absolute;
  top: 52px;
  left: 8px;
  right: 8px;
  z-index: 40;
  max-height: min(calc(100% - 62px), 420px);
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px;
  border-radius: 10px;
  border: 1px solid #3a3d48;
  background: #14151a;
  box-shadow: 0 18px 36px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(241, 140, 46, 0.16);
  overflow: hidden;
  box-sizing: border-box;
}
.ht-preset-head {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.ht-preset-title {
  font-size: 12px;
  font-weight: 700;
  color: #f4f4f5;
  letter-spacing: 0.01em;
}
.ht-preset-actions {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}
.ht-preset-list {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding-right: 1px;
}
.ht-preset-search {
  flex: 0 0 auto;
  width: 100%; height: 27px; box-sizing: border-box; border-radius: 6px; border: 1px solid #353844;
  background: #17181d; color: #f4f4f5; padding: 0 8px; font: 500 11px/1 'Barlow', sans-serif; outline: none;
}
.ht-preset-search:focus { border-color: #f18c2e; }
.ht-plan-item { flex: 0 0 auto; display: flex; align-items: center; gap: 4px; background: #1c1d24; border: 1px solid #2f323d; border-radius: 7px; padding: 5px 6px; }
.ht-plan-item__main { flex: 1; min-width: 0; text-align: left; background: transparent; border: 0; color: #e5e7ef; font-size: 11.5px; cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ht-plan-item__meta { color: #7e8494; font-size: 10px; margin-left: 5px; }
.ht-plan-item .ht-btn { height: 24px; min-width: 24px; padding: 0 5px; font-size: 11px; }
.ht-sections {
  flex: 0 0 auto;
  display: flex; align-items: center; gap: 4px; margin: 6px 8px 0;
  padding: 3px; border-radius: 8px; border: 1px solid #2f323d; background: #14151a;
}
.ht-section-tab {
  flex: 1 1 0; height: 27px; border: 0; border-radius: 6px; background: transparent;
  color: #a1a5b0; font: 600 11px/1 'Barlow', -apple-system, BlinkMacSystemFont, sans-serif;
  cursor: pointer; white-space: nowrap;
}
.ht-section-tab span { font-size: 10px; color: #7e8494; margin-left: 3px; }
.ht-section-tab:hover { color: #fff; background: rgba(255,255,255,0.05); }
.ht-section-tab.is-active { background: rgba(249,115,22,0.22); color: #fdba74; }
.ht-section-tab.is-active span { color: #fdba74; }
.ht-section-single { display: inline-flex; align-items: center; gap: 4px; padding: 5px 7px; font-size: 11px; color: #f5b372; }
.ht-section-single span { color: #9ea3b0; font-size: 10px; }
.ht-section-run {
  flex: 0 0 auto; height: 27px; padding: 0 8px; border: 0; border-radius: 6px;
  background: rgba(249,115,22,0.18); color: #fdba74; font: 700 10.5px/1 'Barlow', sans-serif; cursor: pointer;
  border-left: 1px solid #2f323d; margin-left: 2px;
}
.ht-section-run:hover:not(:disabled) { background: rgba(249,115,22,0.32); color: #fff; }
.ht-section-run:disabled { opacity: 0.45; cursor: not-allowed; }
`,document.head.appendChild(t)}function T(t){return t.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function Yt(){document.querySelectorAll(".ht-knob-hover, .ht-ring-hover").forEach(t=>t.classList.remove("ht-knob-hover","ht-ring-hover"))}function dr(t,e){var l;const r=[],o=((l=Q.getState().sync)==null?void 0:l.patch)??null;for(const c of t.params){const d=Ro(c,e,o);if(d){for(const f of d.destKeys){const p=document.querySelector(`.param-shell[data-param="${CSS.escape(f)}"]`);if(!p)continue;const x=p.querySelector(`.dial__mod-ring--${d.kind}, .wt-mod-ring--${d.kind}`);x&&(r.push(x),d.depthKey)||r.push(p)}for(const f of d.sourceTokens??[]){const p=document.querySelectorAll("[data-mod-source]");for(const x of p)(x.dataset.modSource??"").split(/\s+/).filter(Boolean).includes(f)&&r.push(x)}continue}const i=document.querySelector(`.param-shell[data-param="${CSS.escape(c)}"]`);i&&r.push(i)}for(const c of t.modSources){const d=document.querySelectorAll("[data-mod-source]");for(const i of d)(i.dataset.modSource??"").split(/\s+/).filter(Boolean).includes(c)&&r.push(i)}return r}function pr(t){const e=t.getBoundingClientRect();(e.top<50||e.bottom>window.innerHeight-20||e.left<10||e.right>window.innerWidth-10)&&t.scrollIntoView({behavior:"smooth",block:"center",inline:"nearest"})}async function ur(t,e,r){var d;if(!a||!ut||at||X!==null)return;const o=a.steps[t],l=(d=o==null?void 0:o.chips)==null?void 0:d[e];if(!o||!l)return;const c=An(l,o,e);if(c.length!==0){lt=!1,D=null,Yt(),r.classList.add("is-running");try{for(const i of c){if(lt)break;await ut(i)}}catch(i){D=i instanceof Error?i.message:String(i),a&&I(a)}finally{r.classList.remove("is-running")}}}function fr(t){const e=t.trim();if(!e)return null;if(jn(e)!==void 0)return e;const r=je(e);if(!r)return null;const o=Fo[r];return!o||o.length===0?null:Xt(r)??o[0]??null}function qe(t){if(!Array.isArray(t))return[];const e=[];for(const r of t){if(!r||typeof r!="object")continue;let o=r;o.op==="mod_animate"&&o.params&&typeof o.params=="object"&&(o={...o,...o.params});const l=o.op;if(l==="patch"){const c=o.params&&typeof o.params=="object"?o.params:{},d={};for(const[f,p]of Object.entries(c))Tt.has(f)&&(typeof p=="number"&&Number.isFinite(p)?d[f]=p:typeof p=="string"&&p.trim()&&(d[f]=p.trim()));const i={};if(o.macroNames&&typeof o.macroNames=="object")for(const[f,p]of Object.entries(o.macroNames))typeof p=="string"&&p.trim()&&(i[f]=p.trim());if(Object.keys(d).length===0&&Object.keys(i).length===0&&!o.name)continue;e.push({op:"patch",name:typeof o.name=="string"?o.name:void 0,label:typeof o.label=="string"?o.label:void 0,params:d,animate:o.animate!==!1,...Object.keys(i).length?{macroNames:i}:{}});continue}if(l==="mod_animate"){let c=typeof o.sourceKind=="string"?o.sourceKind.toLowerCase():"";const d=String(o.sourceId??"");let i=Number(d.replace(/^[^0-9-]+/,""));if((c==="lfo"||c==="env")&&(Number.isFinite(i)&&(i=c==="lfo"?i+5:i),c="matrix"),c!=="matrix"&&c!=="macro"||!Number.isFinite(i)||i<=0||c==="matrix"&&i>34||c==="macro"&&(i<1||i>8))continue;const f=typeof o.targetKey=="string"?o.targetKey.trim():"";if(!f)continue;const p=fr(f);if(!p)continue;const x=typeof o.depth=="number"&&Number.isFinite(o.depth)?Math.max(0,Math.min(1024,Math.round(o.depth))):typeof o.depth=="string"&&o.depth.trim()?o.depth.trim():void 0;e.push({op:"mod_animate",sourceKind:c,sourceId:i,route:typeof o.route=="number"&&Number.isFinite(o.route)?o.route:void 0,slot:typeof o.slot=="number"&&Number.isFinite(o.slot)?o.slot:void 0,sourceLabel:typeof o.sourceLabel=="string"?o.sourceLabel:void 0,targetKey:p,depth:x,durationMs:typeof o.durationMs=="number"&&Number.isFinite(o.durationMs)?o.durationMs:1500,label:typeof o.label=="string"?o.label:void 0});continue}if(l==="note"){const c=typeof o.note=="number"&&Number.isFinite(o.note)?Math.max(0,Math.min(127,Math.round(o.note))):48;e.push({op:"note",note:c,velocity:typeof o.velocity=="number"&&Number.isFinite(o.velocity)?Math.max(1,Math.min(127,Math.round(o.velocity))):void 0,durationMs:typeof o.durationMs=="number"&&Number.isFinite(o.durationMs)?Math.max(20,Math.min(4e3,o.durationMs)):void 0})}}return e}function Zo(t,e){const r=t.trim();if(!r)return!1;const o=r.toLowerCase();return o!==`macro${e}`&&o!==`macro ${e}`}function Qo(t){const e=[];for(let r=1;r<=8;r++){let o=!1;for(let c=1;c<=8;c++)if(t.get(`macro${r}target${c}`)>0){o=!0;break}const l=Zo(t.macroName(r),r);!o&&!l&&e.push(r)}return e}function hr(t,e){const r=new Set(e),o=[];for(const l of t.steps??[]){if(!l||typeof l!="object")continue;const c=qe(l.actions),d=[];for(const p of c){if(p.op==="mod_animate"){if(p.sourceKind!=="macro"||!r.has(p.sourceId))continue;d.push(p);continue}if(p.op==="patch"){const x={};if(p.macroNames)for(const[L,g]of Object.entries(p.macroNames)){const m=Number(L),M=String(g).trim().slice(0,16);Number.isInteger(m)&&r.has(m)&&M&&(x[String(m)]=M)}Object.keys(x).length>0&&d.push({op:"patch",label:p.label,params:{},animate:p.animate,macroNames:x})}}if(d.length===0)continue;const{checkpoint:i,...f}=l;o.push({...f,status:"pending",actions:d})}return{...t,title:t.title||"Macro 扩展方案",steps:o}}async function mr(t,e){var o;if(!Ct||ot||jt>=Xn||!a||!ut)return!1;const r=Q.getState();if(r.connection.status!=="connected")return Kt="AI 试听复核需要先连接 Hydrasynth",a&&I(a),!1;ot=!0,jt++,a&&I(a);try{const l=Kn(((o=r.sync)==null?void 0:o.patch)??null);if(!await Yo({auto:!0,note:l.note,noteLabel:`${l.label}（${l.reason}）`})||!W||!a)return!0;const d=Ft?Ft():null;if(!d)return!0;const i=a.steps,f=i.slice(0,t+1).map(u=>({title:u.title,detail:u.detail,checkpoint:!!u.checkpoint,status:u.status,actions:u.actions})),p=i.slice(t+1).map(u=>({title:u.title,detail:u.detail,chips:u.chips,actions:u.actions})),x=Ot(yt),L=new AbortController;Jt=L;let g=null,m="";try{const u=await fetch("/__tutor_review",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({goal:xt||a.plan||a.title,patchSummary:d,audioSummary:W.summary,completedSteps:JSON.stringify(f),upcomingSteps:JSON.stringify(p),model:x.model,provider:x.provider}),signal:L.signal}),O=await u.json();if(!u.ok||!O.ok||!O.result)throw new Error(O.error||"AI 试听复核失败");g=O.result}catch(u){if(u instanceof DOMException&&u.name==="AbortError")return!0;m=u instanceof Error?u.message:String(u)}finally{Jt===L&&(Jt=null)}if(m||!g)return vt.push({afterTitle:e.title,afterStepIndex:t,verdict:"error",assessment:"AI 复核请求失败，已保留当前方案继续执行。",actionsCount:0,revisedCount:0,error:m||void 0}),!0;const M=g.verdict==="adjust"?"adjust":"on_track",w=typeof g.assessment=="string"?g.assessment.trim():"";let _=0,H=0,y="";const j=qe(g.actions);for(const u of j){if(lt||!ut)break;const O=u.op==="patch"?{...u,animate:u.animate??!0}:u;try{const N=await ut(O);if(N!=null&&N.cancelled||lt)break;_++}catch(N){y=N instanceof Error?N.message:String(N);break}await new Promise(N=>window.setTimeout(N,120))}const A=Array.isArray(g.revisedSteps)?g.revisedSteps:[];if(A.length>0&&a&&!lt){const u=A.filter(s=>!!s&&typeof s=="object").map(s=>({...s,title:typeof s.title=="string"&&s.title.trim()?s.title.trim():"复核调整步骤",detail:typeof s.detail=="string"?s.detail:void 0,chips:Array.isArray(s.chips)?s.chips.filter(E=>typeof E=="string"):void 0,actions:qe(s.actions),status:"pending"})).filter(s=>s.actions.length>0),N=Gt(Ie({title:"",steps:u})).steps.filter(s=>s&&typeof s.title=="string"&&Array.isArray(s.actions)&&s.actions.length>0);if(N.length>0){const s=a.steps.slice(0,t+1);a={...a,steps:[...s,...N]},H=N.length;const E=zt[J]??{};for(const k of Object.keys(E))Number(k)>t&&delete E[Number(k)]}}return vt.push({afterTitle:e.title,afterStepIndex:t,verdict:M,assessment:w||(M==="on_track"?"当前声音方向正确，继续后续步骤。":"已根据试听结果调整当前音色。"),actionsCount:_,revisedCount:H,error:y||void 0}),!0}finally{ot=!1,a&&I(a)}}async function tn(t,e={}){var d;if(!a||!ut||X!==null)return;const r=a.steps[t];if(!r||!r.actions||r.actions.length===0)return;const o=e.autoReview??!0;lt=!1,D=null;const l=(d=Q.getState().sync)==null?void 0:d.patch;l&&(zt[J]=zt[J]??{},zt[J][t]=Nn(l)),X=t,a={...a,steps:a.steps.map((i,f)=>f===t?{...i,status:"active"}:i)},I(a);let c=!1;try{let i=!1;for(const f of r.actions){if(lt){i=!0;break}const p=await ut(f.op==="patch"?{...f,animate:f.animate??!0}:f);if(p!=null&&p.cancelled||lt){i=!0;break}}if(!a||i)return;a={...a,steps:a.steps.map((f,p)=>p===t?{...f,status:"done"}:f)},c=!0}catch(i){D=i instanceof Error?i.message:String(i)}finally{X=null,a&&I(a)}c&&!lt&&o&&Ct&&r.checkpoint&&await mr(t,r)}async function en(t=!1){if(!(!a||at||X!==null)){lt=!1,vt=[],jt=0,pt.clear(),t&&(Qt(J),a={...a,steps:a.steps.map((e,r)=>({...e,status:r===0?"active":"pending"}))}),at=!0,D=null,I(a);try{for(let e=0;e<((a==null?void 0:a.steps.length)??0)&&!(!a||lt);e++){const r=a.steps[e];if(!(r.status==="done"||!r.actions||r.actions.length===0)){if(await tn(e),D||lt)break;await new Promise(o=>window.setTimeout(o,350))}}}finally{at=!1,a&&I(a)}}}async function gr(){if(!(!At||!ut||at||X!==null)){D=null;try{await ut({op:"patch",name:At.name,label:"A/B 恢复原音色",params:At.params,animate:!1})}catch(t){D=t instanceof Error?t.message:String(t),a&&I(a)}}}async function br(t){var c,d;if(!a||!ut||at||X!==null||Z||ot||mt)return;const e=((c=zt[J])==null?void 0:c[t])??(t===0&&At?{name:At.name,macroNames:{},params:At.params}:null);if(!e)return;const r=(d=Q.getState().sync)==null?void 0:d.patch;if(!r){D="未连接到音色，请先点击 Connect 并打开音色",I(a);return}lt=!1,D=null;try{const i=zn(r,e),f={};for(const[x,L]of Object.entries(e.macroNames??{})){const g=Number(x);Number.isInteger(g)&&g>=1&&g<=8&&r.macroName(g)!==L&&(f[x]=L)}const p={op:"patch",label:"回到此步骤",params:i,animate:!1,...r.name!==e.name?{name:e.name}:{},...Object.keys(f).length>0?{macroNames:f}:{}};(Object.keys(i).length>0||p.name!==void 0||p.macroNames!==void 0)&&await ut(p)}catch(i){D=i instanceof Error?i.message:String(i),I(a);return}const o=a.steps;vt=On(vt,o,t);const l=zt[J]??{};for(const i of Object.keys(l))Number(i)>=t&&delete l[Number(i)];for(const i of[...pt])i>=t&&pt.delete(i);a=Tn(a,t),C&&(J==="base"?C.base=a:C.macro=a),I(a)}async function Ko(t){const e=Vt.trim();if(!e||Z)return;Z=!0,It="plan",D=null,nt==null||nt.abort();const r=new AbortController;nt=r,a&&I(a);try{const o=Ft?Ft():null,l=await fetch("/__tutor_ask",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt:e,patchSummary:o,model:Ot(yt).model,provider:Ot(yt).provider,audioSummary:(W==null?void 0:W.summary)??void 0}),signal:r.signal}),c=await l.json();if(!l.ok||!c.ok||!c.result)throw new Error(c.error||"生成方案失败");t||(Vt=""),ct=!1,st=!0,At=null,xt=e,vt=[],jt=0,pt.clear();const d=Gt(Ie(c.result));a={...d,steps:(d.steps??[]).map((i,f)=>({...i,status:i.status??(f===0?"active":"pending")}))},C={base:a,goal:e,presetId:null},J="base",Qt()}catch(o){if(o instanceof DOMException&&o.name==="AbortError")return;D=o instanceof Error?o.message:String(o)}finally{nt===r&&(nt=null),It=null,Z=!1,a&&I(a)}}const xr=/^(modmatrix|macro|lfo|env[345]|prefx|postfx|delay|reverb|arp)/;function yr(t,e){const r=new Cn(_n());if(e==="init")return r;const o=t.clone();for(const l of Tt.values())xr.test(l.key)&&o.set(l.key,r.get(l.key));return o}function Xt(t){const e=Fo[t]??[];for(const r of e)if(document.querySelector(`.param-shell[data-param="${CSS.escape(r)}"]`))return r;return null}function Ie(t){const e=(t.steps??[]).map(r=>{var f,p;const o=r.actions??[],l=new Set;for(const x of o)x.op==="mod_animate"&&(x.sourceKind==="matrix"?l.add(`matrix:${x.route??""}:${x.sourceId}:${x.targetKey}`):l.add(`macro:${x.sourceId}:${x.slot??""}:${x.targetKey}`));const c=[];let d=!1;const i=[];for(const x of o){if(x.op!=="patch"||x.animate===!1){i.push(x);continue}const L=Object.keys(x.params??{}).length>0,g={...x.params??{}},m=new Map,M=new Map;for(const w of Object.keys(g)){const _=/^macro(\d+)(?:target|depth)(\d+)$/.exec(w);_&&m.set(`${_[1]}:${_[2]}`,{macro:Number(_[1]),slot:Number(_[2]),tKey:`macro${_[1]}target${_[2]}`,dKey:`macro${_[1]}depth${_[2]}`});const H=/^modmatrix(\d+)(?:modsource|modtarget|depth)$/.exec(w);if(H){const y=Number(H[1]);M.set(y,{route:y,sKey:`modmatrix${y}modsource`,tKey:`modmatrix${y}modtarget`,dKey:`modmatrix${y}depth`})}}for(const w of m.values()){const _=(f=Q.getState().sync)==null?void 0:f.patch,H=je(g[w.tKey]??(_==null?void 0:_.get(w.tKey)));if(!H||!(w.tKey in g||w.dKey in g))continue;const y=Xt(H);y&&(l.has(`macro:${w.macro}:${w.slot}:${y}`)||(l.add(`macro:${w.macro}:${w.slot}:${y}`),c.push({op:"mod_animate",sourceKind:"macro",sourceId:w.macro,slot:w.slot,targetKey:y,depth:g[w.dKey],durationMs:1800,label:x.label||r.title}),delete g[w.tKey],delete g[w.dKey],d=!0))}for(const w of M.values()){const _=(p=Q.getState().sync)==null?void 0:p.patch,H=g[w.sKey]??(_==null?void 0:_.get(w.sKey)),y=typeof H=="number"?H:void 0,j=je(g[w.tKey]??(_==null?void 0:_.get(w.tKey)));if(!y||!j)continue;const A=Xt(j);A&&(l.has(`matrix:${w.route}:${y}:${A}`)||(l.add(`matrix:${w.route}:${y}:${A}`),c.push({op:"mod_animate",sourceKind:"matrix",sourceId:y,route:w.route,targetKey:A,depth:g[w.dKey],durationMs:1800,label:x.label||r.title}),delete g[w.sKey],delete g[w.tKey],delete g[w.dKey],d=!0))}Object.keys(g).length>0||!L?i.push({...x,params:g}):d=!0}return d?{...r,actions:[...i,...c]}:r});return{...t,steps:e}}async function vr(){var r;if(Z||at||X!==null)return;const t=(r=Q.getState().sync)==null?void 0:r.patch;if(!t){D="请先加载或连接一个音色后再分析",a&&I(a);return}Z=!0,It="analyze",D=null,nt==null||nt.abort();const e=new AbortController;nt=e,a&&I(a);try{const o=t.clone(),l=yr(o,Lt),c=Lt==="init"?"Init Patch（从零搭建）":"保留干声基底（仅拆解调制与效果）",d=[],i=new Map,f=new Map;for(const u of Tt.values()){const O=o.isActive(u),N=l.isActive(u);if(!O&&!N)continue;const s=o.get(u.key),E=l.get(u.key);if(s===E)continue;i.set(u.key,s),f.set(u.key,E);const k=u.labels.filter(Boolean).join(" ")||u.key;d.push({key:u.key,label:k,from:_t(u,E),to:_t(u,s)})}if(d.length===0)throw new Error(Lt==="init"?"当前音色与 Init Patch 完全一致，没有可拆解的差异":"当前音色的调制与效果层与默认一致（可切换到“从 Init”查看完整拆解）");const p={};for(const[u,O]of i)p[u]=O;At={name:o.name||"Current Patch",params:p};const x=await fetch("/__tutor_analyze",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({patchName:o.name||"Current Patch",modeLabel:c,diffItems:d,model:Ot(yt).model,provider:Ot(yt).provider,audioSummary:(W==null?void 0:W.summary)??void 0}),signal:e.signal}),L=await x.json();if(!x.ok||!L.ok||!L.result)throw new Error(L.error||"分析当前音色失败");const g=new Set,m=[],M={};for(const[u,O]of f)M[u]=O;m.push({title:Lt==="init"?"起点：切回 Init Patch 基底":"起点：保留干声，清零调制与效果",detail:Lt==="init"?"将所有与 Init 不同的参数先恢复到干净起点（共 "+d.length+" 项），接下来每一步都会用真实原始值逐步还原到原音色。":"保留振荡器、滤波、主包络等干声核心，仅将调制、效果与宏旋钮重置到默认起点（共 "+d.length+" 项），逐步加回感受层次。",chips:[`起点: ${Lt==="init"?"Init":"干声基底"}`,`差异: ${d.length} 项`],status:"active",actions:[{op:"patch",label:"回到起点",params:M,animate:!1}]});const w=new Map;for(let u=1;u<=8;u++)for(let O=1;O<=8;O++){const N=`macro${u}target${O}`,s=`macro${u}depth${O}`;if(!i.has(N)&&!i.has(s))continue;const E=o.get(N);if(!E)continue;const k=Xt(E);k&&w.set(`${u}:${O}`,{macro:u,slot:O,targetKey:k,depth:o.get(s),keys:[N,s].filter(P=>i.has(P))})}const _=new Set,H=(L.result.steps??[]).map(u=>({...u,keys:Array.isArray(u.keys)?[...u.keys]:[]})),y=new Map;H.forEach((u,O)=>{for(const N of u.keys){if(typeof N!="string"||!i.has(N))continue;const s=Lo(N);s&&!y.has(s)&&y.set(s,O)}});const j=new Map;H.forEach((u,O)=>{u.keys=u.keys.filter(N=>{if(typeof N!="string")return!1;const s=Lo(N);if(!s)return!0;const E=y.get(s);if(E===void 0||E===O)return!0;const k=j.get(E)??[];return i.has(N)&&!k.includes(N)&&k.push(N),j.set(E,k),!1})});for(const[u,O]of j){const N=new Set(H[u].keys);for(const s of O)N.has(s)||(H[u].keys.push(s),N.add(s))}for(const u of H){const O=(Array.isArray(u.keys)?u.keys:[]).filter($=>typeof $=="string"&&i.has($)&&!g.has($));if(O.length===0)continue;const N={},s=[],E=[];for(const $ of O){const F=i.get($);if(N[$]=F,s.length<6){const V=Ke($),tt=V.labels[0]||$;s.push(`${tt}: ${_t(V,F)}`),E.push([$])}}const k=[],P=new Set,S=new Set;for(const $ of O){const F=/^modmatrix(\d+)(modsource|modtarget|depth)$/.exec($);F&&S.add(Number(F[1]))}for(const $ of[...S].sort((F,V)=>F-V)){const F=o.get(`modmatrix${$}modsource`),V=o.get(`modmatrix${$}modtarget`),tt=o.get(`modmatrix${$}depth`),rt=Xt(V)??Io(V);if(F>=1&&F<=34&&rt&&document.querySelector(`.param-shell[data-param="${CSS.escape(rt)}"]`)){P.add($);for(const $t of[`modmatrix${$}modsource`,`modmatrix${$}modtarget`,`modmatrix${$}depth`])i.has($t)&&g.add($t);k.push({op:"mod_animate",sourceKind:"matrix",sourceId:F,route:$,targetKey:rt,depth:tt,durationMs:1800,label:u.title||`Route #${$}`})}}const B=new Set;for(const $ of O){const F=/^macro(\d+)(target|depth)(\d+)$/.exec($);if(!F)continue;const V=`${F[1]}:${F[3]}`,tt=w.get(V);if(tt){if(!_.has(V)){_.add(V);for(const rt of tt.keys)g.add(rt);k.push({op:"mod_animate",sourceKind:"macro",sourceId:tt.macro,slot:tt.slot,targetKey:tt.targetKey,depth:tt.depth,durationMs:1800,label:u.title||`Macro ${tt.macro}`})}for(const rt of tt.keys)B.add(rt)}}for(const $ of O)g.add($);const z={};for(const[$,F]of Object.entries(N)){const V=/^modmatrix(\d+)(modsource|modtarget|depth)$/.exec($);V&&P.has(Number(V[1]))||B.has($)||(z[$]=F)}Object.keys(z).length>0&&k.unshift({op:"patch",label:u.title||"应用步骤",params:z}),m.push({title:(u.title||"调整参数").trim(),detail:(u.detail||"").trim(),chips:s,chipKeys:E,status:"pending",actions:k})}const A=[...i.keys()].filter(u=>!g.has(u));if(A.length>0){const u={},O=[],N=[],s=[],E=new Set,k=new Set;for(const S of A){const B=/^modmatrix(\d+)(modsource|modtarget|depth)$/.exec(S);B&&k.add(Number(B[1]))}for(const S of[...k].sort((B,z)=>B-z)){const B=o.get(`modmatrix${S}modsource`),z=o.get(`modmatrix${S}modtarget`),$=Xt(z)??Io(z);if(!(B<1||B>34||!$||!document.querySelector(`.param-shell[data-param="${CSS.escape($)}"]`))){s.push({op:"mod_animate",sourceKind:"matrix",sourceId:B,route:S,targetKey:$,depth:o.get(`modmatrix${S}depth`),durationMs:1800,label:"补齐调制连接"});for(const F of[`modmatrix${S}modsource`,`modmatrix${S}modtarget`,`modmatrix${S}depth`])E.add(F)}}for(const S of A){const B=/^macro(\d+)(target|depth)(\d+)$/.exec(S);if(!B)continue;const z=w.get(`${B[1]}:${B[3]}`);if(!(!z||s.some($=>$.op==="mod_animate"&&$.sourceKind==="macro"&&$.sourceId===z.macro&&$.slot===z.slot))){s.push({op:"mod_animate",sourceKind:"macro",sourceId:z.macro,slot:z.slot,targetKey:z.targetKey,depth:z.depth,durationMs:1800,label:"补齐 Macro 连接"});for(const $ of z.keys)E.add($)}}for(const S of A){const B=i.get(S);if(E.has(S)||(u[S]=B),O.length<6){const z=Ke(S);O.push(`${z.labels[0]||S}: ${_t(z,B)}`),N.push([S])}}A.length>6&&(O.push(`+其余 ${A.length-6} 项`),N.push(A.slice(6)));const P=[];Object.keys(u).length>0&&P.push({op:"patch",label:"补齐收尾参数",params:u}),P.push(...s),m.push({title:"细节与收尾补齐",detail:`补齐其余 ${A.length} 项细微参数，确保执行完所有步骤后与原音色 “${o.name||"Current"}” 100% 一致。`,chips:O,chipKeys:N,status:"pending",actions:P})}ct=!1,st=!0,xt="拆解当前音色",vt=[],jt=0,pt.clear(),a=Gt({title:L.result.title||`${o.name||"当前音色"} 拆解`,subtitle:`${m.length} 步精确还原 · ${Lt==="init"?"从 Init":"仅调制/FX"}`,plan:L.result.plan||"",steps:m}),C={base:a,goal:xt,presetId:null},J="base",Qt()}catch(o){if(o instanceof DOMException&&o.name==="AbortError")return;D=o instanceof Error?o.message:String(o)}finally{nt===e&&(nt=null),It=null,Z=!1,a&&I(a)}}function $r(){var r;const t=(r=Q.getState().sync)==null?void 0:r.patch;if(!t)return null;const e=[];for(let o=1;o<=8;o++){const l=[];for(let i=1;i<=8;i++){const f=t.get(`macro${o}target${i}`);if(!f)continue;const p=Ke(`macro${o}target${i}`);l.push(`${i}→${_t(p,f)}`)}const c=t.macroName(o).trim(),d=l.length>0||Zo(c,o);e.push(`Macro ${o}${c?` "${c}"`:""}: defined=${d?"yes":"no"}, panelvalue=${t.get(`macro${o}panelvalue`)}, freeSlots=${8-l.length}${l.length?`, used=[${l.join(", ")}]`:", used=[]"}`)}return e.join(`
`)}async function wr(){var l;if(Z||at||X!==null||ot)return;const t=(l=Q.getState().sync)==null?void 0:l.patch,e=Ft?Ft():null;if(!t||!e){D="请先加载或连接一个音色后再生成 Macro 方案",a&&I(a);return}const r=Qo(t);if(r.length===0){D="Macro 1–8 均已定义（已有分配或自定义名称），无需扩展",a&&I(a);return}Z=!0,It="macro",D=null,nt==null||nt.abort();const o=new AbortController;nt=o,a&&I(a);try{const c=await fetch("/__tutor_macros",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({patchSummary:e,macroState:$r(),freeMacros:r,audioSummary:(W==null?void 0:W.summary)??void 0,model:Ot(yt).model,provider:Ot(yt).provider}),signal:o.signal}),d=await c.json();if(!c.ok||!d.ok||!d.result)throw new Error(d.error||"生成 Macro 扩展方案失败");ct=!1,st=!0,vt=[],jt=0,pt.clear();const i=hr(d.result,r),f=Gt(Ie(i)),p={...f,steps:(f.steps??[]).map((m,M)=>({...m,status:m.status??(M===0?"active":"pending")}))};if(p.steps.length===0)throw new Error("Macro 扩展结果里没有有效的未定义 Macro 调制动作，请重试");const x=new Set;for(const m of p.steps)for(const M of m.actions??[])M.op==="mod_animate"&&M.sourceKind==="macro"&&x.add(M.sourceId);const L=r.filter(m=>!x.has(m));L.length>0&&(D=`AI 未覆盖 Macro ${L.join("、")}，可再次点击「Macro 扩展」重试`);const g=C;xt=(g==null?void 0:g.goal)||"基于当前音色生成 Macro 调制扩展方案",C={base:g==null?void 0:g.base,macro:p,goal:xt,presetId:(g==null?void 0:g.presetId)??null},J="macro",Qt("macro"),a=p}catch(c){if(c instanceof DOMException&&c.name==="AbortError")return;D=c instanceof Error?c.message:String(c)}finally{nt===o&&(nt=null),It=null,Z=!1,a&&I(a)}}async function kr(){if(!(!(C!=null&&C.base)||!(C!=null&&C.macro))&&!(Z||at||X!==null||ot)){lt=!1,D=null;for(const t of["base","macro"]){if(lt)return;const e=C==null?void 0:C[t];if(!e)continue;if(J=t,a=e,I(a),e.steps.some(o=>o.actions&&o.actions.length>0&&o.status!=="done")&&(await en(!1),D||lt))return}}}function jo(t){const e=JSON.parse(JSON.stringify(t));return e.steps=(e.steps??[]).map((r,o)=>({...r,status:o===0?"active":"pending"})),e}function Sr(t){var p,x,L;if(!a)return;const e=C??{base:J==="base"?a:void 0,macro:J==="macro"?a:void 0,goal:xt,presetId:null},r=t==="update"&&e.presetId?et.find(g=>g.id===e.presetId):void 0,o=e.base?jo(e.base):void 0,l=e.macro?jo(e.macro):void 0;if(!o&&!l)return;let c=(r==null?void 0:r.name)||((p=e.base)==null?void 0:p.title)||((x=e.macro)==null?void 0:x.title)||a.title||"未命名方案";if(t==="copy"){const g=(L=window.prompt("另存为预设名称",r?`${r.name} 副本`:c))==null?void 0:L.trim();if(!g)return;c=g}const d=()=>`${Date.now()}-${Math.random().toString(36).slice(2,6)}`,i=(r==null?void 0:r.id)??d(),f=o&&l?{id:i,name:c,savedAt:Date.now(),payload:o,macroExtension:l,goal:e.goal}:o?{id:i,name:c,savedAt:Date.now(),payload:o,goal:e.goal}:{id:i,name:c,savedAt:Date.now(),payload:l,macroOnly:!0,goal:e.goal};r?et=et.map(g=>g.id===r.id?f:g):et=[f,...et],ye(et),C={...e,presetId:i},I(a)}const _e={title:"温暖晃动 Lo-Fi Pad",subtitle:"测试预设 · 4 步",plan:"先从基础锯齿波与柔和的慢起音包络出发，铺垫出绵长松弛的 Pad 基底；接着压低低通滤波并加入适度过载与底噪，塑造模拟磁带的温暖质感；最后用 Mutant 叠音增加厚度，并通过慢速 LFO 与包络调制带来自然的音高晃动与滤镜呼吸感。（全程走实时 NRPN，不会打断按住的琴键发音。）",steps:[{title:"初始化波形与缓慢包络",detail:"保留锯齿波丰富的泛音作为温暖音色的基础，叠加少量噪声模拟磁带底噪，并将振幅包络 Env 2 设为慢起音与长释音，让和弦如云雾般缓缓浮现。",chips:["OSC1: Saw","Noise: 12%","Env2: 慢起慢落"],status:"pending",actions:[{op:"patch",name:"Lo-Fi Pad",label:"Step 1: 锯齿波与慢包络",params:{osc1type:3,mixerosc1vol:960,mixernoisevol:120,env2attacksyncoff:460,env2decaysyncoff:680,env2sustain:780,env2releasesyncoff:640}}]},{title:"低通滤波与温暖过载",detail:"将 Filter 1 截止频率压低滤掉刺耳高频，配合适度的 Drive 过载与轻微共振，让声音立刻呈现出复古模拟合成器般的圆润暖意。",chips:["Cutoff: 低通柔化","Drive: 温暖饱和","Res: 轻微共振"],status:"pending",actions:[{op:"patch",label:"Step 2: 低通滤波与过载",params:{filter1cutoff:440,filter1drive:240,filter1resonance:160}}]},{title:"Mutant 叠音增加厚度",detail:"启用 Mutant 1 的 WavStack 叠音模式，在不增加额外振荡器的情况下营造出类似老式合唱效果器的宽广厚度，使 Pad 听起来更加饱满蓬松。",chips:["Mut1: WavStack","Depth: 36%","Wet: 65%"],status:"pending",actions:[{op:"patch",label:"Step 3: Mutant 叠音",params:{mutant1mode:"WavStack",mutant1depth:368,mutant1wet:665}}]},{title:"LFO 磁带晃动与滤镜呼吸",detail:"用 LFO 1 极轻微地调制 Osc 1 音高制造 Lo-Fi 磁带机特有的微晃感，同时用慢速 Env 3 温和推动 Filter 1 Cutoff，让长音保持自然的动态呼吸。",chips:["LFO 1-->Osc 1 Pitch,depth=4.0","Env 3-->Filt 1 Cutoff,depth=32.0","Lo-Fi 晃动"],status:"pending",checkpoint:!0,actions:[{op:"patch",label:"Step 4: LFO 与 Env 3 参数",params:{lfo1wave:"Sine",lfo1bpmsync:0,lfo1ratesyncoff:220,env3attacksyncoff:520,env3decaysyncoff:700,env3sustain:600,modmatrix1modsource:"LFO 1",modmatrix1modtarget:"Osc 1 Pitch",modmatrix1depth:528}},{op:"mod_animate",sourceKind:"matrix",sourceId:3,targetKey:"filter1cutoff",depth:640,durationMs:2e3,label:"Env 3 -> Filter 1 Cutoff"}]}]};function on(){return{title:"Hydrasynth 音色导师",subtitle:Ot(yt).model,steps:[]}}function Ae(){cr();const t=document.querySelector("header.patch-bar");if(!t)return;const e=t.querySelector(".more-menu");let r=document.getElementById(Ut);r||(r=document.createElement("button"),r.id=Ut,r.type="button",r.className="function-button",r.innerHTML='<span class="ht-toggle-dot"></span><span>Tutor</span>',r.addEventListener("click",()=>{st=!st,a||(a=on()),I(a)})),e?(r.parentElement!==t||r.nextElementSibling!==e)&&t.insertBefore(r,e):r.parentElement!==t&&t.appendChild(r),r.classList.toggle("is-open",st),r.setAttribute("aria-pressed",String(st)),r.title=st?"隐藏 Tutor 面板":"打开 Tutor 面板"}function Mr(){if(Ce)return;const t=document.getElementById("root")??document.body;Ce=new MutationObserver(()=>{Pe||(Pe=window.requestAnimationFrame(()=>{Pe=0;const e=document.querySelector("header.patch-bar");if(!e)return;const r=e.querySelector(".more-menu"),o=document.getElementById(Ut);(!o||o.parentElement!==e||r&&o.nextElementSibling!==r)&&Ae()}))}),Ce.observe(t,{childList:!0,subtree:!0})}function de(t){const e=document.querySelector(".app");if(!e)return;if(!t){se&&(e.style.removeProperty("zoom"),e.style.removeProperty("width"),se=!1);return}const r=Math.max(600,window.innerWidth-Me(Bt)),o=1440;if(r<o){const l=Math.max(.55,r/o);e.style.setProperty("zoom",l.toFixed(4)),e.style.setProperty("width",`${Math.round(r/l)}px`,"important"),se=!0}else se&&e.style.removeProperty("zoom"),e.style.setProperty("width",`${r}px`,"important"),se=!0}function I(t){var Ue,Je,Ye,Xe,Ge,Ze,Qe,to,eo,oo,no,ro,ao,so,io,lo,co,po,uo,fo,ho,mo,go,bo,xo,yo,vo;if(C&&(J==="base"&&C.base?C.base=t:J==="macro"&&C.macro&&(C.macro=t)),Ae(),!Fe&&!ke&&Xo(),!st){document.body.classList.remove("ht-docked-active"),de(!1),Yt(),(Ue=document.getElementById(G))==null||Ue.remove(),window.dispatchEvent(new Event("resize"));return}let e=document.getElementById(G);e||(e=document.createElement("div"),e.id=G,document.body.appendChild(e));const r=st&&Mt&&!ct,o=Me(Bt);document.documentElement.style.setProperty("--ht-dock-w",`${o}px`),e.classList.toggle("is-collapsed",ct),e.classList.toggle("is-docked",Mt),e.classList.toggle("is-running",at||X!==null),document.body.classList.toggle("ht-docked-active",r),de(r),!Mt||ct?(e.style.removeProperty("width"),rr(e)):(e.style.width=`${o}px`,e.style.left="",e.style.top="",e.style.right="0",e.style.bottom="0");const l=t.steps.length,c=t.steps.filter(n=>n.status==="done").length,d=t.steps.findIndex(n=>n.status==="active"),i=l>0?Math.round(c/l*100):0,f=((Je=e.querySelector(".ht-body"))==null?void 0:Je.scrollTop)??0,p=e.querySelector(".ht-input"),x=!!(p&&document.activeElement===p),L=x?(p==null?void 0:p.selectionStart)??null:null,g=x?(p==null?void 0:p.selectionEnd)??null:null,m=t.steps.some(n=>n.actions&&n.actions.length>0&&n.status!=="done"),M=l>0&&c===l,w=En(t),_=l===0?"待提问":c===l?`${c}/${l} 已完成`:d>=0?`步骤 ${d+1}/${l}`:`${c}/${l}`,H=t.subtitle?`TUTOR · ${T(t.subtitle)}`:"HYDRASYNTH TUTOR",y=t.plan?`<div class="ht-plan">${T(t.plan)}</div>`:"",j=C==null?void 0:C.base,A=C==null?void 0:C.macro,u=Z||at||X!==null||ot,O=j&&A?`<div class="ht-sections" role="tablist" aria-label="方案分段">
          <button type="button" role="tab" class="ht-section-tab${J==="base"?" is-active":""}" data-ht-section="base" aria-selected="${J==="base"}">基础方案 <span>${j.steps.length}</span></button>
          <button type="button" role="tab" class="ht-section-tab${J==="macro"?" is-active":""}" data-ht-section="macro" aria-selected="${J==="macro"}">Macro 扩展 <span>${A.steps.length}</span></button>
          <button type="button" class="ht-section-run" data-ht-run-both="1" ${u?"disabled":""} title="先执行基础方案，再执行 Macro 扩展">▶ 全部</button>
        </div>`:A&&!j?`<div class="ht-sections"><span class="ht-section-single">✨ 仅 Macro 扩展方案 <span>${A.steps.length}</span></span></div>`:"",N=((Ye=Q.getState().sync)==null?void 0:Ye.patch)??null,s=N?Qo(N):[],E=s.length>0?`将补全未定义的 ${s.length} 个 Macro：${s.map(n=>`Macro ${n}`).join("、")}（不重写基础音色）`:"Macro 1–8 均已定义或尚未加载音色",k=C!=null&&C.presetId?et.find(n=>n.id===(C==null?void 0:C.presetId)):void 0,P=Z||at||X!==null||ot,S=`<div class="ht-toolbar">
      <div class="ht-toolbar-row">
        <button class="ht-btn ht-btn--primary" type="button" data-ht-analyze="1" ${P?"disabled":""}>${Z&&It==="analyze"?"分析中…":"分析音色"}</button>
        <div class="ht-seg" role="group" aria-label="拆解起点模式">
          <button class="ht-seg-btn${Lt==="init"?" is-active":""}" type="button" data-ht-mode="init" ${P?"disabled":""} title="从 Init Patch 开始完整重演">从 Init</button>
          <button class="ht-seg-btn${Lt==="modfx"?" is-active":""}" type="button" data-ht-mode="modfx" ${P?"disabled":""} title="保留干声，仅拆解调制与效果">调制/FX</button>
        </div>
      </div>
      <div class="ht-toolbar-row">
        <button class="ht-btn" type="button" data-ht-macros="1" ${P?"disabled":""} title="${T(E)}">${Z&&It==="macro"?"扩展中…":s.length>0?`✨ Macro 扩展 (${s.length})`:"✨ Macro 扩展"}</button>
        <button class="ht-btn" type="button" data-ht-preset-menu="1" style="${Et?"border-color:#f18c2e;color:#f5b372;":""}" ${P?"disabled":""}>预设${et.length?` (${et.length})`:""} ▾</button>
        ${At?`<button class="ht-btn" type="button" data-ht-restore-orig="1" ${P?"disabled":""} title="A/B 对比：一键恢复到分析前的原音色">恢复原音</button>`:""}
        <span class="ht-spacer"></span>
      </div>
      ${P?'<div class="ht-toolbar-row"><button class="ht-btn ht-btn--stop" type="button" data-ht-stop="1">■ 停止</button></div>':l>0?`<div class="ht-toolbar-row"><button class="ht-btn ht-btn--primary ht-run-btn" type="button" data-ht-run-all="1" ${!m&&!w?"disabled":""}>${w?"重新演示":"逐步演示"}</button></div>`:""}
    </div>`,B=Et?`<div class="ht-preset-drawer" role="dialog" aria-label="选择预设">
        <div class="ht-preset-head">
          <span class="ht-preset-title">选择预设</span>
          <button class="ht-btn" type="button" data-ht-preset-close="1" title="关闭预设面板">×</button>
        </div>
        <div class="ht-preset-actions">
          <span style="font-size:10.5px;color:#9ea3b0;">已保存的 Tutor 操作列表</span>
          <div style="display:flex;gap:4px;">
            <button class="ht-btn" type="button" data-ht-import-plans="1" title="导入 JSON 预设">导入</button>
            <button class="ht-btn" type="button" data-ht-export-plans="1" ${et.length===0?"disabled":""} title="导出已保存预设为 JSON">导出</button>
            ${k?`<button class="ht-btn ht-btn--primary" type="button" data-ht-save-plan="update" ${!j&&!A?"disabled":""} title="更新当前预设（包含基础方案与 Macro 扩展）">更新预设</button>
                   <button class="ht-btn" type="button" data-ht-save-plan="copy" ${!j&&!A?"disabled":""} title="另存为新的预设副本">另存为</button>`:`<button class="ht-btn ht-btn--primary" type="button" data-ht-save-plan="new" ${!j&&!A&&l===0?"disabled":""}>＋ 保存</button>`}
          </div>
        </div>
        <input class="ht-preset-search" type="text" placeholder="搜索预设名称…" data-ht-preset-search="1" value="${T(xe)}" />
        <div class="ht-preset-list">
          ${et.map(n=>{const h=new Date(n.savedAt),b=`${h.getMonth()+1}/${h.getDate()}`,K=xe&&!n.name.toLowerCase().includes(xe.toLowerCase())?' style="display:none;"':"",q=n.macroOnly?`仅 Macro · ${n.payload.steps.length}步 · ${b}`:n.macroExtension?`基础 ${n.payload.steps.length}步 + Macro ${n.macroExtension.steps.length}步 · ${b}`:`${n.payload.steps.length}步 · ${b}`;return`<div class="ht-plan-item" data-plan-name="${T(n.name.toLowerCase())}"${K}>
                <button type="button" class="ht-plan-item__main" data-ht-load-plan="${T(n.id)}" title="载入这个音色预设（包含基础方案和 Macro 扩展）">${T(n.name)}<span class="ht-plan-item__meta">${T(q)}</span></button>
                <button type="button" data-ht-rename-plan="${T(n.id)}" class="ht-btn" title="重命名">✎</button>
                <button type="button" data-ht-del-plan="${T(n.id)}" class="ht-btn" title="删除">×</button>
              </div>`}).join("")}
          <div class="ht-plan-item" style="border-style:dashed;">
            <button type="button" class="ht-plan-item__main" data-ht-preset="1" style="color:#f5b372;">★ 内置预设：Lo-Fi Pad (4步)</button>
          </div>
        </div>
      </div>`:"",z=Ot(yt),$=Re.length>0?Re.map(n=>({...n,models:[...n.models]})):[{id:"agy",label:"Antigravity CLI (agy)",models:[{id:De,name:"Gemini Hydrogen (Medium)"}]}];let F=!1;for(const n of $)n.id===z.provider&&n.models.some(h=>h.id===z.model)&&(F=!0);if(!F){const n=$.find(h=>h.id===z.provider);n?n.models.unshift({id:z.model,name:z.model}):$.push({id:z.provider,label:z.provider,models:[{id:z.model,name:z.model}]})}const V=$.map(n=>{const h=n.models.map(b=>{const K=`${n.id}::${b.id}`;return`<option value="${T(K)}"${K===yt?" selected":""}>${T(b.name)}</option>`}).join("");return`<optgroup label="${T(n.label)}">${h}</optgroup>`}).join(""),tt=(()=>{for(const n of $){if(n.id!==z.provider)continue;const h=n.models.find(b=>b.id===z.model);if(h)return h.name}return z.provider==="cindy"?"Cindy 快问快答":z.model})(),rt=Qn(),$t=`<div class="ht-model-row">
      <span class="ht-model-label" title="Tutor 使用的 AI 模型">AI 模型</span>
      <select class="ht-model-select" data-ht-model="1" ${P?"disabled":""} title="选择生成方案与拆解音色使用的模型">
        ${V}
      </select>
      ${ke?'<span class="ht-model-note">读取中…</span>':z.provider==="cindy"?'<span class="ht-model-note" title="Cindy 快问快答使用的具体模型，请到 Cindy 插件详情 → Hydrasynth Tutor Bridge → 模型与任务中切换">插件设置选模型</span>':""}
    </div>`,te=Kt?" is-error":ot?" is-review":W?" is-ok":"",ee=mt?Math.max(0,Zt-(Date.now()-Le)/1e3):0,an=W?`<button type="button" class="ht-audio-status is-clickable${te}" data-ht-audio-detail="1" title="点击查看完整音频分析">${T(ve())}</button>`:`<span class="ht-audio-status${te}" title="${T(mt||ot?ve():"")}">${T(ve())}</span>`,sn=`<div class="ht-audio-row">
      <button class="ht-btn" type="button" data-ht-audio="1" ${P||mt?"disabled":""} title="从当前 OSCILLOSCOPE 音频输入录制 ${Zt} 秒；采集时请弹奏并保持一个音">${mt?`● 录制中 ${ee.toFixed(1)}s`:W?"↻ 重新采集":"● 采集音频"}</button>
      ${an}
      ${W?'<button class="ht-btn ht-btn--mini" type="button" data-ht-audio-clear="1" title="清除音频分析">×</button>':""}
    </div>`,ln=`<div class="ht-audio-opts">
      <label class="ht-auto-toggle" title="打开后：AI 会在方案中自己标记的试听节点自动弹奏合适音区、录音并复核；根据真实音频修正当前音色或重排后续步骤（每次运行最多 3 次复核）。">
        <input type="checkbox" data-ht-auto-review="1" ${Ct?"checked":""} ${P?"disabled":""} />
        <span>AI 试听复核</span>
      </label>
      ${ot?'<span class="ht-model-note" style="color:#fbbf24;">复核中…</span>':Ct?'<span class="ht-model-note">AI 自选节点试听并修正</span>':""}
    </div>`,cn=le&&W?`<div class="ht-audio-detail">
          <div class="ht-audio-detail-head"><span>${T(W.source)} · ${new Date(W.capturedAt).toLocaleTimeString("zh-CN",{hour:"2-digit",minute:"2-digit"})}</span><button class="ht-btn ht-btn--mini" type="button" data-ht-audio-detail-close="1" title="收起详情">×</button></div>
          <pre>${T(W.summary)}</pre>
        </div>`:"",dn=`<div class="ht-settings">
      <button type="button" class="ht-settings-summary" data-ht-settings-toggle="1" aria-expanded="${Pt}" title="${Pt?"收起模型与音频设置":"展开模型与音频设置"}">
        <span class="ht-settings-caret">${Pt?"▾":"▸"}</span>
        <span class="ht-settings-item">🤖 ${T(tt)}</span>
        <span class="ht-settings-item"><span class="ht-settings-dot${rt.ready?" is-on":""}"></span>${T(rt.text)}</span>
        <span class="ht-settings-item${Ct?" is-on":""}">🎧 AI 复核${Ct?"开":"关"}</span>
      </button>
      ${Pt?`<div class="ht-settings-body">
              ${$t}
              ${sn}
              ${ln}
              ${cn}
            </div>`:""}
    </div>`,pn=["做一个温暖带一点晃动的 Lo-Fi Pad","做一个硬派 Techno Kick","做一个厚实有深度的 808 Sub Bass"],un=l>0?`<div class="ht-list-bar"><span>${c}/${l} 步已完成${ot?" · AI 复核中…":""}</span>${c>0?`<button type="button" class="ht-link-btn" data-ht-toggle-done="1">${be?"展开已完成":"折叠已完成"}</button>`:""}</div>`:"",fn=l===0?`<div class="ht-empty">
          <div>描述你想捏的音色，或点一个例子填入：</div>
          <div class="ht-examples">${pn.map(n=>`<button type="button" class="ht-example" data-ht-example="${T(n)}" ${P?"disabled":""}>${T(n)}</button>`).join("")}</div>
        </div>`:un+t.steps.map((n,h)=>{var $o;const b=n.status==="done"?"✓":n.status==="skipped"?"–":String(h+1),K=vt.filter(ht=>ht.afterTitle===n.title),q=n.status==="done"&&be&&!pt.has(h),Y=n.chips&&n.chips.length>0?`<div class="ht-chips">${n.chips.map((ht,re)=>{const wo=Eo(ht,n,re),Oe=wo.params.length>0||wo.modSources.length>0,gt=Ln(ht);if(gt){const ae=gt.kind==="macro"?"is-macro":"is-matrix",me=`${gt.source} → ${gt.destination} · depth ${gt.depthText}`,wn=gt.barX.toFixed(2),kn=gt.barW.toFixed(2),ko=`<span hidden>${T(ht)}</span><b class="ht-r-src" data-v="${T(gt.sourceShort)}"></b><span class="ht-r-arr" data-v="→"></span><span class="ht-r-dst" data-v="${T(gt.destinationShort)}"></span><b class="ht-r-dep" data-v="${T(gt.depthText)}"></b>`,So=`--src:${gt.sourceColor};--x:${wn}%;--w:${kn}%`;return Oe?`<button type="button" class="ht-chip is-linkable ${ae} route" data-ht-chip="${h}:${re}" title="${T(me)}" aria-label="${T(me)}" style="${So}">${ko}</button>`:`<span class="ht-chip is-static ${ae} route" title="${T(me)}" aria-label="${T(me)}" style="${So}">${ko}</span>`}const Te=In(ht),he=tr(ht,n,re);if(Te){const ae=`<span hidden>${T(ht)}</span><span class="ht-kv-k" data-v="${T(`${Te.key}:`)}"></span><span class="ht-kv-v" data-v="${T(Te.value)}"></span>`;return Oe?`<button type="button" class="ht-chip is-linkable is-kv${he?` ${he}`:""}" data-ht-chip="${h}:${re}" title="${T(ht)}">${ae}</button>`:`<span class="ht-chip is-static is-kv" title="${T(ht)}">${ae}</span>`}return Oe?`<button type="button" class="ht-chip is-linkable${he?` ${he}`:""}" data-ht-chip="${h}:${re}">${T(ht)}</button>`:`<span class="ht-chip is-static">${T(ht)}</span>`}).join("")}</div>`:"",it=n.detail?`<div class="ht-step-detail">${T(n.detail)}</div>`:"",St=!!(n.actions&&n.actions.length>0)?`<button class="ht-btn" type="button" data-ht-run="${h}" ${X!==null||at||Z||ot?"disabled":""}>${X===h?"执行中":n.status==="done"?"重做":"执行"}</button>`:"",Ht=n.status==="done"?`<button class="ht-btn ht-btn--mini" type="button" data-ht-toggle-step="${h}" title="${q?"展开此步骤":"收起此步骤"}">${q?"展开":"收起"}</button>`:"",oe=!!(($o=zt[J])!=null&&$o[h])||h===0&&!!At,ne=`<button class="ht-btn ht-rollback-btn" type="button" data-ht-rollback="${h}" ${!oe||X!==null||at||Z||ot||mt?"disabled":""} title="${oe?"撤销此步骤及之后的所有步骤，恢复到该步骤应用前的音色":"先执行此步骤后才能回到这里"}">回到此步骤</button>`,vn=n.checkpoint?'<div class="ht-checkpoint" title="AI 将在此步骤完成后自动弹奏、录音并复核音色（需打开 AI 试听复核）">🎧 AI 试听复核节点</div>':"",$n=K.map(er).join("");return`
              <div class="ht-step is-${n.status}${n.checkpoint?" is-checkpoint":""}${q?" is-collapsed":""}">
                <span class="ht-badge">${b}</span>
                <div class="ht-step-content">
                  <div class="ht-step-head">
                    <div class="ht-step-title">${T(n.title)}</div>
                    <div class="ht-step-head-actions">${Ht}${St}${ne}</div>
                  </div>
                  ${vn}
                  ${q?"":`${it}${Y}`}
                  ${$n}
                </div>
              </div>`}).join(""),hn=D?`<div class="ht-error">${T(D)}</div>`:"",mn=Wt.length>0?`<div class="ht-warn">
          <span>Mutant ${Wt.join("/")} 的 Wet 为 0%，可能听不到效果</span>
          <button class="ht-btn" type="button" data-ht-audition-mut="1">试听 65%</button>
        </div>`:"",Ne=at||X!==null,Ve=X!==null?X:d>=0?d:M?l-1:0,qt=l>0?t.steps[Ve]:null,gn=Ne?"is-running":M?"is-done":"",bn=Ne?`${Ve+1}/${l}`:M?`${l}/${l}`:`${Math.min(c+1,l)}/${l}`,xn=Ne?`执行中：${(qt==null?void 0:qt.title)??""}`:M?"全部步骤已完成":(qt==null?void 0:qt.title)??"",yn=l>0?`<div class="ht-mini-bar" data-ht-toggle="1" title="点击展开 Tutor">
          <div class="ht-mini-row">
            <span class="ht-mini-dot ${gn}"></span>
            <span class="ht-mini-count">${bn}</span>
            <span class="ht-mini-text">${T(xn)}</span>
          </div>
          <div class="ht-mini-track"><div class="ht-mini-fill" style="width:${i}%"></div></div>
        </div>`:"";e.innerHTML=`
    ${r?'<div class="ht-resize-handle" data-ht-resize="1" title="拖动调整宽度（双击恢复 360px）"></div>':""}
    <div class="ht-header" data-ht-toggle="1">
      <div class="ht-title-group">
        <div class="ht-kicker"><span class="ht-dot"></span><span>${H}</span></div>
        <div class="ht-title">${T(t.title)}</div>
      </div>
      <div class="ht-actions">
        <button class="ht-btn" type="button" data-ht-dock="1" title="${Mt?"切换为浮窗":"停靠在右侧不遮挡"}">${Mt?"浮窗":"停靠"}</button>
        <button class="ht-btn" type="button" data-ht-toggle="1" title="${ct?"展开":"折叠"}">${ct?"▾":"▴"}</button>
        <button class="ht-btn" type="button" data-ht-close="1" title="关闭">×</button>
      </div>
    </div>
    ${yn}
    ${l>0?`<div class="ht-progress-wrap"><div class="ht-progress-bar"><div class="ht-progress-fill" style="width:${i}%"></div></div><div class="ht-progress-text">${_}</div></div>`:""}
    ${O}
    ${S}
    ${dn}
    <div class="ht-body">${y}${fn}</div>
    ${B}
    ${mn}
    ${hn}
    <div class="ht-composer">
      <textarea class="ht-input" rows="1" placeholder="描述你想捏的音色…（Enter 生成，Shift+Enter 换行）" ${Z||ot?"disabled":""}>${T(Vt)}</textarea>
      <button class="ht-btn ht-btn--primary" type="button" data-ht-send="1" ${Z||ot?"disabled":""}>${ot?"AI 复核中…":Z&&It==="plan"?"思考中…":"生成"}</button>
    </div>
  `;const fe=e.querySelector(".ht-body");if(fe&&f>0&&(fe.scrollTop=f),at&&X!==null&&!ct&&fe){const n=fe.querySelectorAll(".ht-step")[X];n==null||n.scrollIntoView({behavior:"smooth",block:"nearest"})}if((()=>{const n=e.querySelector(".ht-input");n&&(n.style.height="auto",n.style.height=`${Math.min(112,Math.max(34,n.scrollHeight))}px`)})(),x){const n=e.querySelector(".ht-input");if(n&&!n.disabled&&(n.focus(),L!==null&&g!==null))try{n.setSelectionRange(L,g)}catch{}}const wt=e.querySelector(".ht-header");wt==null||wt.addEventListener("pointerdown",n=>{if(Mt&&!ct||n.button!==0||n.target.closest("button"))return;const h=e.getBoundingClientRect(),b=n.clientX,K=n.clientY,q=h.left,Y=h.top;let it=!1;wt.setPointerCapture(n.pointerId);const dt=Ht=>{const oe=Ht.clientX-b,ze=Ht.clientY-K;if(!it&&Math.hypot(oe,ze)<4)return;it=!0;const ne=Go({left:q+oe,top:Y+ze},e);Rt=ne,e.style.left=`${ne.left}px`,e.style.top=`${ne.top}px`,e.style.right="auto",e.style.bottom="auto"},St=()=>{wt.removeEventListener("pointermove",dt),wt.removeEventListener("pointerup",St),wt.removeEventListener("pointercancel",St),it&&Rt&&nr(Rt)};wt.addEventListener("pointermove",dt),wt.addEventListener("pointerup",St),wt.addEventListener("pointercancel",St)}),(Xe=e.querySelector("[data-ht-dock]"))==null||Xe.addEventListener("click",n=>{n.stopPropagation(),Mt=!Mt;try{window.localStorage.setItem("hydra-tutor-docked",Mt?"1":"0")}catch{}a&&I(a),window.dispatchEvent(new Event("resize"))}),(Ge=e.querySelector("[data-ht-settings-toggle]"))==null||Ge.addEventListener("click",n=>{n.stopPropagation(),Pt=!Pt,Pt||(le=!1);try{window.localStorage.setItem(Uo,Pt?"1":"0")}catch{}a&&I(a)}),(Ze=e.querySelector("[data-ht-audio-detail]"))==null||Ze.addEventListener("click",n=>{n.stopPropagation(),le=!le,a&&I(a)}),(Qe=e.querySelector("[data-ht-audio-detail-close]"))==null||Qe.addEventListener("click",n=>{n.stopPropagation(),le=!1,a&&I(a)});const Nt=e.querySelector("[data-ht-resize]");if(Nt){const n=h=>{Bt=Me(h);try{window.localStorage.setItem(Jo,String(Bt))}catch{}document.documentElement.style.setProperty("--ht-dock-w",`${Bt}px`),e.style.width=`${Bt}px`,de(!0)};Nt.addEventListener("pointerdown",h=>{if(h.button!==0)return;h.preventDefault(),h.stopPropagation(),h.currentTarget.setPointerCapture(h.pointerId);const K=h.clientX,q=Bt,Y=dt=>n(q+(K-dt.clientX)),it=()=>{Nt.removeEventListener("pointermove",Y),Nt.removeEventListener("pointerup",it),Nt.removeEventListener("pointercancel",it),window.dispatchEvent(new Event("resize"))};Nt.addEventListener("pointermove",Y),Nt.addEventListener("pointerup",it),Nt.addEventListener("pointercancel",it)}),Nt.addEventListener("dblclick",h=>{h.preventDefault(),n(360),window.dispatchEvent(new Event("resize"))})}e.querySelectorAll("button[data-ht-toggle], .ht-mini-bar").forEach(n=>{n.addEventListener("click",h=>{h.stopPropagation(),ct=!ct,a&&I(a),window.dispatchEvent(new Event("resize"))})}),(to=e.querySelector("[data-ht-stop]"))==null||to.addEventListener("click",n=>{n.stopPropagation(),We()}),(eo=e.querySelector("[data-ht-restore-orig]"))==null||eo.addEventListener("click",n=>{n.stopPropagation(),gr()}),(oo=e.querySelector("[data-ht-export-plans]"))==null||oo.addEventListener("click",()=>{const n=new Blob([JSON.stringify(et,null,2)],{type:"application/json"}),h=URL.createObjectURL(n),b=document.createElement("a");b.href=h,b.download=`hydrasynth-tutor-plans-${new Date().toISOString().slice(0,10)}.json`,b.click(),window.setTimeout(()=>URL.revokeObjectURL(h),5e3)}),(no=e.querySelector("[data-ht-import-plans]"))==null||no.addEventListener("click",()=>{const n=document.createElement("input");n.type="file",n.accept="application/json,.json",n.addEventListener("change",async()=>{var b;const h=(b=n.files)==null?void 0:b[0];if(h){try{const K=JSON.parse(await h.text());if(!Array.isArray(K))throw new Error("JSON 必须是预设数组");et=[...K.filter(Y=>Y&&typeof Y.name=="string"&&Y.payload&&Array.isArray(Y.payload.steps)),...et],ye(et),D=null}catch(K){D=`导入失败：${K instanceof Error?K.message:String(K)}`}a&&I(a)}}),n.click()}),e.querySelectorAll("[data-ht-rename-plan]").forEach(n=>{n.addEventListener("click",h=>{var Y;h.stopPropagation();const b=n.dataset.htRenamePlan,K=et.find(it=>it.id===b);if(!K)return;const q=(Y=window.prompt("重命名预设方案",K.name))==null?void 0:Y.trim();q&&(K.name=q,ye(et),a&&I(a))})}),(ro=e.querySelector("[data-ht-audition-mut]"))==null||ro.addEventListener("click",()=>{if(!ut||Wt.length===0)return;const n={};for(const h of Wt)n[`mutant${h}wet`]=665;Wt=[],a&&I(a),ut({op:"patch",label:"临时试听 Mutant Wet 65%",params:n,animate:!0})}),(ao=e.querySelector("[data-ht-close]"))==null||ao.addEventListener("click",n=>{n.stopPropagation(),nn()}),e.querySelectorAll("[data-ht-mode]").forEach(n=>{n.addEventListener("click",()=>{const h=n.dataset.htMode==="modfx"?"modfx":"init";Lt=h;try{window.localStorage.setItem("hydra-tutor-analyze-mode",h)}catch{}a&&I(a)})}),(so=e.querySelector("[data-ht-analyze]"))==null||so.addEventListener("click",()=>{vr()}),(io=e.querySelector("[data-ht-macros]"))==null||io.addEventListener("click",()=>{wr()}),(lo=e.querySelector("[data-ht-preset-menu]"))==null||lo.addEventListener("click",()=>{var n;Et=!Et,a&&I(a),Et&&((n=e.querySelector("[data-ht-preset-search]"))==null||n.focus())}),(co=e.querySelector("[data-ht-preset-close]"))==null||co.addEventListener("click",n=>{n.stopPropagation(),Et=!1,a&&I(a)}),(po=e.querySelector("[data-ht-preset-search]"))==null||po.addEventListener("input",n=>{const h=n.currentTarget.value.trim().toLowerCase();xe=h,e.querySelectorAll(".ht-plan-item[data-plan-name]").forEach(b=>{const K=!h||(b.dataset.planName??"").includes(h);b.style.display=K?"":"none"})}),e.querySelectorAll("[data-ht-example]").forEach(n=>{n.addEventListener("click",h=>{h.stopPropagation(),Vt=n.dataset.htExample??"";const b=e.querySelector(".ht-input");b&&(b.value=Vt,b.focus(),b.style.height="auto",b.style.height=`${Math.min(112,Math.max(34,b.scrollHeight))}px`)})}),(uo=e.querySelector("[data-ht-toggle-done]"))==null||uo.addEventListener("click",n=>{n.stopPropagation(),be=!be,pt.clear(),a&&I(a)}),e.querySelectorAll("[data-ht-toggle-step]").forEach(n=>{n.addEventListener("click",h=>{h.stopPropagation();const b=Number(n.dataset.htToggleStep);Number.isNaN(b)||(pt.has(b)?pt.delete(b):pt.add(b),a&&I(a))})}),e.querySelectorAll("[data-ht-section]").forEach(n=>{n.addEventListener("click",h=>{h.stopPropagation();const b=n.dataset.htSection==="macro"?"macro":"base";if(!C)return;const K=C[b];K&&(J=b,a=K,pt.clear(),I(a))})}),(fo=e.querySelector("[data-ht-run-both]"))==null||fo.addEventListener("click",n=>{n.stopPropagation(),kr()}),e.querySelectorAll("[data-ht-save-plan]").forEach(n=>{n.addEventListener("click",h=>{h.stopPropagation();const b=n.dataset.htSavePlan;Sr(b==="update"?"update":b==="copy"?"copy":"new")})}),e.querySelectorAll("[data-ht-load-plan]").forEach(n=>{n.addEventListener("click",()=>{const h=n.dataset.htLoadPlan,b=et.find(q=>q.id===h);if(!b)return;D=null,ct=!1,Et=!1,vt=[],jt=0,pt.clear(),Qt();const K=q=>{const Y=Gt(Ie(JSON.parse(JSON.stringify(q))));return Y.steps=(Y.steps??[]).map((it,dt)=>({...it,status:dt===0?"active":"pending"})),Y};if(b.macroOnly){const q=K(b.payload);C={macro:q,goal:b.goal,presetId:b.id},J="macro",xt=b.goal||q.plan||q.title,a=q}else{const q=K(b.payload),Y=b.macroExtension?K(b.macroExtension):void 0;C={base:q,macro:Y,goal:b.goal,presetId:b.id},J="base",xt=b.goal||q.plan||q.title,a=q}I(a)})}),e.querySelectorAll("[data-ht-del-plan]").forEach(n=>{n.addEventListener("click",h=>{h.stopPropagation();const b=n.dataset.htDelPlan;et=et.filter(K=>K.id!==b),ye(et),(C==null?void 0:C.presetId)===b&&(C={...C,presetId:null}),a&&I(a)})}),(ho=e.querySelector("[data-ht-preset]"))==null||ho.addEventListener("click",()=>{D=null,ct=!1,Et=!1,xt=_e.plan,vt=[],jt=0,pt.clear(),Qt(),a=Gt({..._e,steps:_e.steps.map((n,h)=>({...n,status:h===0?"active":"pending"}))}),C={base:a,goal:xt,presetId:null},J="base",I(a)}),(mo=e.querySelector("[data-ht-run-all]"))==null||mo.addEventListener("click",()=>{en(w)}),e.querySelectorAll("[data-ht-chip]").forEach(n=>{var it;const[h,b]=(n.dataset.htChip??"").split(":").map(Number),K=t.steps[h],q=(it=K==null?void 0:K.chips)==null?void 0:it[b];if(!K||!q)return;const Y=Eo(q,K,b);Y.params.length===0&&Y.modSources.length===0||(n.addEventListener("pointerenter",()=>{Yt();const dt=dr(Y,K);dt.forEach(St=>{const Ht=St.classList.contains("dial__mod-ring")||St.classList.contains("wt-mod-ring");St.classList.add(Ht?"ht-ring-hover":"ht-knob-hover")}),dt[0]&&pr(dt[0].closest(".param-shell")??dt[0])}),n.addEventListener("pointerleave",()=>{Yt()}),n.title?n.title.includes("点击立即执行")||(n.title=`${n.title} · 点击立即执行此参数动画`):n.title="点击立即执行此参数动画",n.addEventListener("click",dt=>{dt.stopPropagation(),ur(h,b,n)}))}),e.querySelectorAll("[data-ht-run]").forEach(n=>{n.addEventListener("click",()=>{const h=Number(n.dataset.htRun);Number.isNaN(h)||tn(h)})}),e.querySelectorAll("[data-ht-rollback]").forEach(n=>{n.addEventListener("click",h=>{h.stopPropagation();const b=Number(n.dataset.htRollback);Number.isNaN(b)||br(b)})}),(go=e.querySelector("[data-ht-audio]"))==null||go.addEventListener("click",n=>{n.stopPropagation(),Yo()}),(bo=e.querySelector("[data-ht-audio-clear]"))==null||bo.addEventListener("click",n=>{n.stopPropagation(),W=null,Kt=null,a&&I(a)}),(xo=e.querySelector("[data-ht-auto-review]"))==null||xo.addEventListener("change",n=>{Ct=n.currentTarget.checked;try{window.localStorage.setItem(Vo,Ct?"1":"0")}catch{}a&&I(a)}),(yo=e.querySelector("[data-ht-model]"))==null||yo.addEventListener("change",n=>{const h=n.currentTarget.value;if(h){yt=h;try{window.localStorage.setItem(Wo,h)}catch{}a&&I(a)}});const kt=e.querySelector(".ht-input");kt==null||kt.addEventListener("input",()=>{Vt=kt.value,kt.style.height="auto",kt.style.height=`${Math.min(112,Math.max(34,kt.scrollHeight))}px`}),kt==null||kt.addEventListener("keydown",n=>{n.key!=="Enter"||n.isComposing||n.shiftKey&&!n.metaKey&&!n.ctrlKey||(n.preventDefault(),Ko())}),(vo=e.querySelector("[data-ht-send]"))==null||vo.addEventListener("click",()=>{Ko()})}let Bo=!1;function Er(){if(Xo(),!Po){Po=!0;const t=()=>{st&&a&&I(a)};pe.subscribe(t),ue.subscribe(t)}Bo||(Bo=!0,window.addEventListener("resize",()=>{st&&Mt&&!ct&&de(!0)})),_o||(_o=!0,window.addEventListener("keydown",t=>{t.key!=="Escape"||!st||(Et?(Et=!1,a&&I(a)):Z||at||X!==null?We():nn())})),a||(a=on()),Mr(),Ae(),st&&I(a)}function nn(){var t;We(),st=!1,D=null,document.body.classList.remove("ht-docked-active"),de(!1),Yt(),(t=document.getElementById(G))==null||t.remove(),window.dispatchEvent(new Event("resize")),Ae()}let Ee=0;function Lr(){Ee++,Fn(),document.querySelectorAll(".ht-knob-active, .ht-ring-active, .ht-ring-turning, .ht-ring-hover").forEach(t=>{t.classList.remove("ht-knob-active","ht-ring-active","ht-ring-turning","ht-ring-hover")})}function Ir(t,e,r){const o=Tt.get(t);if(!o)throw new Error(`Unknown parameter "${t}"`);if(typeof e=="number")return Math.max(o.min,Math.min(o.max,Math.round(e)));const l=e.trim(),c=Ho(o,l,r??o.min);if(c!==null)return c;if(o.choices!==void 0){const d=qo[o.choices];if(d){const i=l.toLowerCase(),f=d.find(([,p])=>p.toLowerCase()===i);if(f)return f[0]}}if(/^-?\d+$/.test(l)){const d=Number(l);return Math.max(o.min,Math.min(o.max,d))}throw new Error(`Cannot parse "${e}" for parameter "${t}"`)}function Ar(t,e=1){if(t===void 0)return;if(typeof t=="number")return Math.max(0,Math.min(1024,Math.round(t)));const r=Tt.get(`modmatrix${e}depth`);if(r){const l=Ho(r,t,512);if(l!==null)return l}const o=Number(t);if(!Number.isNaN(o))return Math.max(0,Math.min(1024,Math.round(o)));throw new Error(`Cannot parse depth "${t}"`)}function ce(t){return new Promise(e=>window.setTimeout(e,t))}function Nr(t){return 1-Math.pow(1-t,3)}function rn(t){return document.querySelector(`.param-shell[data-param="${CSS.escape(t)}"]`)}function He(t,e){t&&(e?(t.classList.add("ht-knob-active"),t.scrollIntoView({behavior:"smooth",block:"center",inline:"nearest"})):t.classList.remove("ht-knob-active"))}function bt(t,e){var o;if(t!==Ee)return!0;const r=(o=Q.getState().sync)==null?void 0:o.patch;return!!(!r||e&&r!==e)}async function zr(t,e,r,o,l){var m,M,w;if(bt(o,l))return!1;const c=Q.getState(),d=(m=c.sync)==null?void 0:m.patch,i=Tt.get(t);if(!d||!i)return c.set(t,e),!0;const f=Ro(t,void 0,d);if((f==null?void 0:f.depthKey)===t){const _=await Rn({kind:f.kind,depthKey:t,depth:e,durationMs:680,shouldAbort:()=>bt(o,l)});if(_.handled)return!_.cancelled&&!bt(o,l)}const p=rn(t);He(p,!0);const x=d.get(t),g=i.choices===void 0&&i.widget!=="check"&&!i.options&&i.max-i.min>=4&&x!==e&&!!p;try{if(g){if(await ce(120),bt(o,l))return!1;c.beginGesture();try{if(await new Promise(_=>{const H=performance.now();let y=x,j=0;const A=u=>{if(bt(o,l)){_();return}const O=Math.min(1,(u-H)/r),N=Math.round(x+(e-x)*Nr(O));N!==y&&(O>=1||u-j>=45)&&(c.set(t,N),y=N,j=u),O<1?requestAnimationFrame(A):_()};requestAnimationFrame(A)}),bt(o,l))return!1;((w=(M=Q.getState().sync)==null?void 0:M.patch)==null?void 0:w.get(t))!==e&&c.set(t,e)}finally{c.endGesture()}await ce(200)}else{if(p&&await ce(140),bt(o,l))return!1;c.set(t,e),p&&await ce(220)}return!bt(o,l)}finally{He(p,!1)}}async function Or(t){var r,o,l,c,d,i,f,p,x;const e=Q.getState();if(t.op==="init")return await e.initPatch(),{patchName:((o=(r=Q.getState().sync)==null?void 0:r.patch)==null?void 0:o.name)??null};if(t.op==="note"){const L=t.note??36,g=t.velocity??110,m=t.durationMs??250;return e.connection.status==="connected"?(e.note(L,!0,g),setTimeout(()=>Q.getState().note(L,!1),m)):(Ao.noteOn(L,g),setTimeout(()=>Ao.noteOff(L,0),m)),{note:L,velocity:g}}if(t.op==="patch"){const L=(l=e.sync)==null?void 0:l.patch;if(!L)throw new Error("未连接到音色，请先点击 Connect 并打开音色");const g=Ee,M=Object.entries(t.params??{}).map(([y,j])=>{const A=Tt.get(y),u=L&&A?L.get(y):A==null?void 0:A.min,O=Ir(y,j,u);return{key:y,def:A,before:u,after:O}}),w=()=>{if(t.macroNames)for(const[y,j]of Object.entries(t.macroNames)){const A=Number(y);Number.isInteger(A)&&A>=1&&A<=8&&typeof j=="string"&&j.trim()&&e.setMacroName(A,j.trim().slice(0,16))}};if(t.animate){t.name&&e.setName(t.name),w();const y=/^(?:modmatrix\d+depth|macro\d+depth\d+)$/,j=[...M].sort((A,u)=>Number(y.test(A.key))-Number(y.test(u.key)));for(const A of j){if(!await zr(A.key,A.after,520,g,L))return{cancelled:!0,updated:0};if(await ce(90),bt(g,L))return{cancelled:!0,updated:0}}}else e.grouped(t.label??"Agent edit",()=>{t.name&&e.setName(t.name),w();for(const y of M)e.set(y.key,y.after)});const _=M.map(y=>({key:y.key,from:y.def&&y.before!==void 0?_t(y.def,y.before):null,to:y.def?_t(y.def,y.after):String(y.after)})),H=(c=Q.getState().sync)==null?void 0:c.patch;if(H){const y=new Set;for(const j of M){const A=j.key.match(/^mutant([1-4])(?!wet$)/);A&&y.add(Number(A[1]))}if(y.size>0){const j=[...y].filter(A=>{if(H.get(`mutant${A}wet`)>0)return!1;const u=qn(H,`Mut ${A} Dry/Wet`);return!u.mod&&u.macros.length===0}).sort();lr(j)}}return{updated:M.length,name:((i=(d=Q.getState().sync)==null?void 0:d.patch)==null?void 0:i.name)??null,diff:_}}if(t.op==="mod_animate"){const L=(f=e.sync)==null?void 0:f.patch;if(!L)throw new Error("未连接到音色，请先点击 Connect 并打开音色");const g=Ee,m=t.sourceKind==="macro"?`Macro ${t.sourceId}`:((x=(p=qo[16])==null?void 0:p.find(([w])=>w===t.sourceId))==null?void 0:x[1])??`Source ${t.sourceId}`,M=rn(t.targetKey);if(M){const w=M.getBoundingClientRect();(w.top<50||w.bottom>window.innerHeight-20)&&M.scrollIntoView({behavior:"auto",block:"center",inline:"nearest"})}try{return bt(g,L)?{cancelled:!0}:await Bn({source:{kind:t.sourceKind,id:t.sourceId,label:t.sourceLabel??m},targetKey:t.targetKey,depth:Ar(t.depth),route:t.route,slot:t.slot,durationMs:t.durationMs??2e3,label:t.label,shouldAbort:()=>bt(g,L)})}finally{He(M,!1)}}throw new Error("Unknown action")}function Cr(){ar(Or),sr(Lr),ir(()=>{var e;const t=(e=Q.getState().sync)==null?void 0:e.patch;return t?Hn(t).text:null}),Er()}export{Lr as cancelTutorRun,Cr as installAgentBridge};
