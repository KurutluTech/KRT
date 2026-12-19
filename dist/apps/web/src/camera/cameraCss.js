export const CAMERA_CSS = `
.cam{--c-bg:#0b0f17;--c-panel:#121826;--c-line:#1f2937;--c-text:#e5e7eb;--c-mute:#8b95a7;--c-acc:#3b82f6;--c-red:#dc2626;background:var(--c-bg);color:var(--c-text);border-radius:14px;overflow:hidden;display:flex;flex-direction:column;min-height:calc(100vh - 150px)}
.cam *{box-sizing:border-box}
.cam-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 14px;border-bottom:1px solid var(--c-line);background:var(--c-panel)}
.cam-top h2{font-size:17px;margin:0 8px 0 0;letter-spacing:.3px;display:flex;align-items:center;gap:8px}.cam-top h2 span{color:var(--c-mute);font-weight:400;font-size:14px}
.cam-grp{display:flex;gap:4px;align-items:center}
.cam button,.cam select,.cam input{background:#1b2433;color:var(--c-text);border:1px solid #2a3547;border-radius:7px;padding:7px 11px;font-size:14px;font-family:inherit}
.cam button{cursor:pointer}.cam button:hover:not(:disabled){border-color:var(--c-acc)}.cam button.on{background:var(--c-acc);border-color:var(--c-acc)}.cam button:disabled{opacity:.35;cursor:not-allowed}
.cam input[type=search]{min-width:170px}
.cam-right{margin-left:auto;color:var(--c-mute);font-size:13px}
.cam-banner{margin:10px 14px 0;padding:9px 12px;border-radius:8px;background:#3b2f0b;border:1px solid #92400e;color:#fde68a;font-size:13px}
.cam-banner.bad{background:#3b0d0d;border-color:#991b1b;color:#fecaca}
.cam-main{flex:1 1 0;padding:8px;min-height:420px;position:relative}
.cam-grid{display:grid;gap:6px;position:absolute;inset:8px}
.cam-tile{position:relative;display:flex;flex-direction:column;background:#000;border-radius:8px;overflow:hidden;cursor:pointer;min-height:0;min-width:0;border:1px solid #0000;transition:border-color .15s,transform .15s}
.cam-tile:hover{border-color:var(--c-acc)}
.cam-pic{position:relative;flex:1;min-height:0;min-width:0;background:#000;overflow:hidden}
.cam-frame{position:absolute;overflow:hidden;visibility:hidden}.cam-frame.ready{visibility:visible}.cam-frame video,.cam-frame img{position:absolute;display:block;max-width:none;object-fit:fill;background:#000}
.cam-strip{flex:0 0 24px;display:flex;align-items:center;gap:8px;padding:0 8px;background:var(--c-panel);font-size:12px;white-space:nowrap;overflow:hidden}
.cam-strip .cam-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;font-weight:600}.cam-clock{font-variant-numeric:tabular-nums}.cam-strip .cam-clock{color:#b6c2d4}.cam-tag{color:#fbbf24;font-size:11px}
.cam-grid.all .cam-strip{font-size:11px;gap:5px;padding:0 5px}.cam-grid.all .cam-tag{font-size:0}.cam-grid.all .cam-tag:not(:empty)::before{content:'';display:block;width:6px;height:6px;border-radius:50%;background:#fbbf24}.cam-mode{color:#fbbf24}
.cam-state{position:absolute;inset:0;display:flex;flex-direction:column;gap:4px;align-items:center;justify-content:center;color:var(--c-mute);font-size:13px;z-index:1;text-align:center;padding:10px}
.cam-state b{color:#e5e7eb;font-size:14px}.cam-state.bad{color:#fca5a5}
.cam-empty{padding:40px 20px;text-align:center;color:var(--c-mute)}
.cam-big{position:fixed;inset:0;background:#000;z-index:60;display:none;opacity:0;transition:opacity .35s}
.cam-big.open{display:block}.cam-big.show{opacity:1}
.cam-big.open{display:flex;flex-direction:column}.cam-stage{flex:1;min-height:0;display:flex}
.cam-big .cam-bar{flex:0 0 auto;display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 14px;background:var(--c-panel);border-bottom:1px solid var(--c-line)}
.cam-big .cam-bar b{font-size:16px}.cam-big .sp{flex:1}.cam-barclock{display:none;color:#cbd5e1;font-size:15px}.cam-big.noside .cam-barclock{display:inline}.cam-big.noside .cam-side{display:none}
.cam-side{flex:0 0 324px;overflow:auto;background:var(--c-panel);border-left:1px solid var(--c-line);padding:14px;display:flex;flex-direction:column;gap:12px}
.cam-when{display:flex;flex-direction:column;align-items:center}.cam-when .cam-clock:first-child{font-size:34px;font-weight:700;line-height:1.1}.cam-when .cam-clock:last-child{font-size:16px;color:#b6c2d4}.cam-meta{text-align:center;font-size:12px;color:#93c5fd}
.cam-pz{display:flex;flex-direction:column;gap:10px;font-size:12px;color:#cbd5e1}.cam-pz.busy .pz-body{opacity:.6}.cam-pz button{font-size:12px;padding:0 6px;min-height:32px;white-space:nowrap}.pz-head{display:flex;align-items:center;gap:8px;font-weight:700;letter-spacing:.12em;font-size:11px}
.pz-led{width:9px;height:9px;border-radius:50%;background:#475569}.pz-led.on{background:#22c55e;box-shadow:0 0 8px #22c55e}
.pz-pad{position:relative;width:176px;height:176px;margin:0 auto;border-radius:50%;background:radial-gradient(circle,#1e293b,#0b1220);border:1px solid #2a3547;flex:0 0 auto}.pz-pad button{position:absolute;width:44px;height:44px;border-radius:50%;padding:0;font-size:17px;touch-action:none}
.p-u{left:66px;top:5px}.p-d{left:66px;bottom:5px}.p-l{left:5px;top:66px}.p-r{right:5px;top:66px}.p-ul{left:22px;top:22px}.p-ur{right:22px;top:22px}.p-dl{left:22px;bottom:22px}.p-dr{right:22px;bottom:22px}.cam .pz-pad .p-dur{left:57px;top:57px;width:62px;height:62px;background:var(--c-red);border-color:#ef4444;font-size:13px;font-weight:700}
.pz-row2{display:grid;grid-template-columns:1fr 1fr;gap:8px}.pz-row2 button{touch-action:none}.pz-row2.ana{grid-template-columns:1.6fr 1fr}.pz-row2.ana button{min-height:40px;font-weight:600}.pz-row3{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.pz-body{display:flex;flex-direction:column;gap:10px}
.cam .cam-pz .dev{background:#0e7490;border-color:#22d3ee}.cam .cam-pz .dev.on{background:#15803d;border-color:#4ade80}.cam .cam-pz .mavi{background:#1d4ed8;border-color:#60a5fa;font-weight:600}.cam .cam-pz .sil{color:#fca5a5}.cam .cam-pz .ekle{border-style:dashed}
.pz-sec{display:flex;gap:8px;letter-spacing:.12em;font-size:11px;color:#a3b0c2}.pz-sec .now{margin-left:auto;letter-spacing:0;color:#fbbf24}
.pz-steps{display:flex;flex-wrap:wrap;gap:6px}.cam .pz-steps button{min-width:32px;border-radius:99px;font-weight:600}.cam .pz-steps .ev{min-width:50px}.cam .pz-steps .on{background:#f59e0b;border-color:#fbbf24;color:#111}.cam .pz-steps .dv{background:#15803d;border-color:#4ade80}
.pz-wait{display:flex;align-items:center;gap:6px}.cam .pz-wait input{width:62px;text-align:center;padding:5px}.pz-wait button{min-width:32px}.pz-favs{display:flex;flex-direction:column;gap:6px}
.pz-favs .fav{display:grid;grid-template-columns:minmax(0,1fr) 30px 30px 30px auto;gap:4px;align-items:center;padding:5px;border:1px solid #2a3547;border-radius:10px}.pz-favs .fav.akt{border-color:#a78bfa}.pz-favs .fav .git{text-align:left;overflow:hidden;text-overflow:ellipsis;font-weight:600}.pz-favs .fav .git.bos{color:#94a3b8;font-weight:400}.cam .fav input{width:50px;padding:5px 2px;text-align:center}
.pz-ask{border:1px solid #f59e0b;background:#2a1f07;border-radius:10px;padding:10px;display:flex;flex-direction:column;gap:8px;color:#fde68a;font-size:13px}.pz-note{min-height:18px;line-height:1.45;text-align:center;color:#a7f3d0}.pz-note.bad{color:#fca5a5}.pz-old{color:#fde68a}
.cam-dlg{position:fixed;inset:0;z-index:80;background:#000a;display:flex;align-items:center;justify-content:center;padding:16px}.cam-dlg .box{background:var(--c-panel);border:1px solid #2a3547;border-radius:12px;padding:18px;max-width:540px;max-height:100%;overflow:auto;font-size:14px;line-height:1.5}.cam-dlg h3{margin:0 0 10px;font-size:17px}.cam-dlg .box>button{margin-right:8px}.cam-dlg .mute{color:#a3b0c2;font-size:13px}
.cam-dlg fieldset{border:1px solid #2a3547;border-radius:8px;margin:0 0 12px}.cam-dlg fieldset label{display:flex;align-items:center;gap:10px}.cam-dlg fieldset input{flex:1}.cam-dlg .chk{display:flex;gap:8px;align-items:center}
.cam:fullscreen{border-radius:0;min-height:0;height:100%}.cam.wall{position:fixed;inset:0;z-index:55;border-radius:0;min-height:0}.cam.wall .cam-main{min-height:0}.cam.wall>.cam-top{position:absolute;left:0;right:0;top:0;z-index:20;transition:opacity .3s}.cam.wall .cam-banner.ok{display:none}
.cam.wall.idle{cursor:none}.cam.wall.idle>.cam-top{opacity:0;pointer-events:none}
.cam-edit{border:1px solid #2a3547;border-radius:10px;padding:12px;display:none}
.cam-edit.open{display:block}.cam-edit label{display:block;font-size:12px;color:var(--c-mute);margin:8px 0 3px}.cam-edit input,.cam-edit select{width:100%}
.cam-sk{position:relative;height:calc(100vh - 230px);min-height:480px;background:var(--c-bg)}
.cam-sk .plan{position:absolute;top:0;left:0;bottom:0;right:300px}.cam-sk .plan svg{width:100%;height:100%;display:block;background:#0f1522;cursor:grab}
.cam-sk .plan3d{position:absolute;top:0;left:0;bottom:0;right:300px}
.cam-sk .side{position:absolute;top:0;right:0;bottom:0;width:300px;background:var(--c-panel);border-left:1px solid var(--c-line);overflow:auto;padding:10px 10px 60px}
.cam-sk .side h3{font-size:13px;color:var(--c-mute);margin:6px 4px 8px;font-weight:600;text-transform:uppercase;letter-spacing:.5px}
.cam-sk .row{display:flex;gap:10px;align-items:center;padding:8px;border-radius:8px;cursor:pointer;border:1px solid transparent}
.cam-sk .row:hover,.cam-sk .row.hl{background:#1b2433;border-color:#2a3547}
.cam-sk .badge{flex:0 0 26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;background:#2563eb;color:#fff}
.cam-sk .row.est .badge{background:#d97706}.cam-sk .row .alt{font-size:12px;color:var(--c-mute)}
.cam-sk .legend{position:absolute;left:12px;top:12px;font-size:12px;color:var(--c-mute);background:#0009;padding:6px 10px;border-radius:7px;z-index:3}
.cam-sk .legend i{display:inline-block;width:10px;height:10px;border-radius:50%;margin:0 4px 0 10px;vertical-align:-1px}
.cam-sk .hint{position:absolute;left:12px;bottom:12px;font-size:12px;color:var(--c-mute);background:#0009;padding:6px 10px;border-radius:7px;max-width:60%;z-index:3}
.cam-sk .tip{position:fixed;pointer-events:none;background:#0b1220ee;border:1px solid #2a3547;color:#fff;font-size:13px;padding:7px 10px;border-radius:8px;max-width:260px;display:none;z-index:70}
.cam-sk svg .kam{cursor:pointer}.cam-sk svg .koni{fill:url(#koniMavi);stroke:#60a5fa;stroke-width:.04;stroke-opacity:.6}.cam-sk svg .est .koni{fill:url(#koniTuruncu);stroke:#f59e0b;stroke-dasharray:.25 .2}
.cam-sk svg .nokta{fill:#2563eb;stroke:#dbeafe;stroke-width:.1}.cam-sk svg .est .nokta{fill:#d97706;stroke:#fde68a}.cam-sk svg .no{font-size:.62px;font-weight:700;fill:#fff;text-anchor:middle;pointer-events:none}
.cam-sk svg .kam:hover .nokta,.cam-sk svg .kam.hl .nokta{stroke:#fff;stroke-width:.22}
.cam-sk svg .etk{font-size:.62px;fill:#7c8aa3;text-anchor:middle;pointer-events:none}.cam-sk svg .etk.baslik{font-size:1.25px;fill:#18223a;font-weight:800;letter-spacing:.35px}.cam-sk svg .etk.oda{text-transform:uppercase;font-size:.48px;font-weight:700;fill:#64748b}
.cam-sk svg .mak-no{font-size:.78px;font-weight:800;fill:#f8fafc;text-anchor:middle;pointer-events:none}.cam-sk svg .mak-no.cik{fill:#94a3b8;font-size:.55px}.cam-sk svg .mak-model{font-size:.36px;fill:#94a3b8;text-anchor:middle;pointer-events:none}
.cam-sk svg .kapi{font-size:.42px;fill:#86efac;font-weight:600;pointer-events:none}.cam-sk svg .kapi.turnike{fill:#fcd34d}.cam-sk svg .ust-yazi{font-size:.7px;fill:#94a3b8}
.cam-sk .hint,.cam-sk .legend{pointer-events:none}.cam-sk .arac{position:absolute;right:312px;bottom:12px;z-index:4;display:flex;gap:6px}.cam-sk .arac button{min-width:40px;min-height:40px}.cam-sk .alt-not{font-size:13px;color:var(--c-mute);padding:10px 6px;display:flex;flex-direction:column;gap:8px}
.cam-sk.edit{position:fixed;inset:0;z-index:1200;height:auto;min-height:0}.cam-sk.edit .side{display:flex;flex-direction:column;overflow:hidden;padding:10px}.cam-sk.edit .liste{flex:1 1 0;min-height:0;overflow:auto;overscroll-behavior:contain}.cam-sk.edit .plan svg{touch-action:none;user-select:none;-webkit-user-select:none}.cam-sk.edit .tip{z-index:1210}
.cam-sk .kart{flex:none;border:1px solid #2a3547;border-radius:10px;padding:8px;margin-bottom:8px;background:#0f1522}.cam-sk .kart-ad{font-weight:700;font-size:14px;margin:6px 2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.cam-sk .sira{display:flex;gap:6px;align-items:center;margin-top:6px}.cam-sk .sira button{flex:1 1 0;min-height:40px;font-size:13px;padding:4px 6px}.cam-sk .sira b{min-width:56px;text-align:center;font-size:16px}
.cam-sk .kare{position:relative;aspect-ratio:16/9;background:#05080e;border-radius:7px;overflow:hidden}.cam-sk .kare img{width:100%;height:100%;object-fit:contain;display:block}.cam-sk .kare img:not([src]){visibility:hidden}.cam-sk .kare span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:12px;color:var(--c-mute);pointer-events:none;text-align:center;padding:8px}
.cam-sk.edit input[type=search]{width:100%;box-sizing:border-box;min-height:40px;margin-bottom:6px;background:#0b0f17;color:#fff;border:1px solid #2a3547;border-radius:8px;padding:6px 10px;font-size:16px}.cam-sk .row .tut{touch-action:none;cursor:grab;flex-basis:34px;height:34px}.cam-sk.edit .liste .row{user-select:none;-webkit-user-select:none}
.cam-sk .ad-kutu{position:absolute;z-index:5}.cam-sk .ad-kutu input{width:190px;box-sizing:border-box;height:34px;text-align:center;font-size:16px;font-weight:600;color:#fff;background:#0b1220ee;border:1px solid #60a5fa;border-radius:8px;padding:2px 8px}.cam-sk .hayalet{position:fixed;z-index:1220;width:38px;height:38px;margin:-19px 0 0 -19px;border-radius:50%;background:#d97706;border:2px solid #fff;color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center;pointer-events:none}
.cam-sk svg .uc{cursor:grab}.cam-sk svg .uc-nokta{fill:#fff;stroke:#2563eb;stroke-width:.2}.cam-sk svg .uc-hat{stroke:#fff;stroke-width:.07;stroke-dasharray:.25 .18;pointer-events:none}
@media (max-width:760px){.cam-top{gap:6px}.cam-right{display:none}.cam-sk .plan,.cam-sk .plan3d{right:0;bottom:200px}.cam-sk .side{top:auto;left:0;width:auto;height:200px;border-left:0;border-top:1px solid var(--c-line)}.cam-sk .arac{right:8px;bottom:208px}.cam-sk .hint{bottom:256px;max-width:calc(100% - 44px)}.cam-sk .legend{display:none}.cam-sk>div[style*='top:46px']{top:8px!important}.cam-sk.edit .plan{bottom:300px}.cam-sk.edit .side{height:300px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:auto auto 1fr;gap:0 8px;padding:8px}.cam-sk.edit .kart{grid-column:1;grid-row:1/4;margin:0;overflow:auto}.cam-sk.edit .kart .kare{aspect-ratio:2/1}.cam-sk.edit .kart .sira{flex-wrap:wrap}.cam-sk.edit .side:not(:has(.kart)){grid-template-columns:1fr}.cam-sk.edit .arac{bottom:308px}.cam-sk.edit .hint{bottom:356px}.cam-sk .ad-kutu input{width:160px}.cam-main{min-height:60vh}.cam-grid{position:static}.cam-grid .cam-pic{flex:none;aspect-ratio:16/9}.cam-stage{flex-direction:column}.cam-side{flex:1 1 55%;border-left:0}.cam-stage .cam-pic{flex:0 0 auto;aspect-ratio:16/9}}
.cam-home-btn{display:flex;align-items:center;gap:14px;padding:16px 20px;margin:0 0 14px;border-radius:14px;text-decoration:none;color:#fff;background:linear-gradient(135deg,#0f2a5c 0%,#1d4ed8 55%,#38bdf8 100%);box-shadow:0 8px 24px #1d4ed855;border:1px solid #60a5fa66;transition:transform .15s,box-shadow .15s}
.cam-home-btn:hover{transform:translateY(-2px);box-shadow:0 12px 30px #1d4ed888}
.cam-home-btn .ic{width:48px;height:48px;border-radius:12px;background:#ffffff22;display:flex;align-items:center;justify-content:center;flex:0 0 48px}
.cam-home-btn b{font-size:20px;letter-spacing:.6px;display:block}.cam-home-btn span.s{font-size:13px;color:#dbeafe;display:block;margin-top:2px}.cam-home-btn .go{margin-left:auto;font-size:26px;opacity:.85}
.cam-acc{border:1px solid var(--kmi-line,#e5e7eb);border-radius:12px;padding:14px;margin:0 0 14px}
.cam-acc h3{margin:0 0 10px;font-size:15px}.cam-acc .chk{display:flex;align-items:center;gap:9px;padding:6px 0;font-size:14px}
.cam-acc .chk input{width:18px;height:18px}.cam-acc .sub{margin:8px 0 0 26px;padding-left:12px;border-left:2px solid #cbd5e1}
.cam-acc .list{max-height:320px;overflow:auto;border:1px solid #e5e7eb;border-radius:8px;margin-top:8px}
.cam-acc table{width:100%;border-collapse:collapse;font-size:13px}.cam-acc th,.cam-acc td{padding:6px 8px;text-align:left;border-bottom:1px solid #eef2f7}.cam-acc th{position:sticky;top:0;background:#f8fafc}
.cam-acc .tools{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px}
.cam-acc .sum{margin-top:10px;padding:8px 10px;border-radius:8px;background:#eff6ff;color:#1e3a8a;font-size:13px}
.cam-acc .warn{margin-top:8px;padding:8px 10px;border-radius:8px;background:#fff7ed;color:#9a3412;font-size:13px}
.cam-edit .chk{display:flex;gap:8px;align-items:center;margin-top:8px}.cam-edit .chk input{width:auto}
`;
