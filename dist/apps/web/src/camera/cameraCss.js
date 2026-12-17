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
.cam-main{flex:1;padding:8px;min-height:0;position:relative}
.cam-grid{display:grid;gap:6px;height:100%;min-height:420px}
.cam-tile{position:relative;background:#000;border-radius:8px;overflow:hidden;cursor:pointer;min-height:140px;border:1px solid #0000;transition:border-color .15s,transform .15s}
.cam-tile:hover{border-color:var(--c-acc)}
.cam-tile video,.cam-tile img.cam-snap{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000}
.cam-tile .cam-name{position:absolute;left:8px;top:6px;z-index:3;font-size:13px;background:#000a;padding:3px 8px;border-radius:5px;pointer-events:none}
.cam-tile .cam-cat{position:absolute;right:8px;top:6px;z-index:3;font-size:11px;background:#000a;padding:3px 7px;border-radius:5px;color:#93c5fd;pointer-events:none}
.cam-state{position:absolute;inset:0;display:flex;flex-direction:column;gap:4px;align-items:center;justify-content:center;color:var(--c-mute);font-size:13px;z-index:1;text-align:center;padding:10px}
.cam-state b{color:#e5e7eb;font-size:14px}.cam-state.bad{color:#fca5a5}
.cam-empty{padding:40px 20px;text-align:center;color:var(--c-mute)}
.cam-big{position:fixed;inset:0;background:#000;z-index:60;display:none;opacity:0;transition:opacity .35s}
.cam-big.open{display:block}.cam-big.show{opacity:1}
.cam-big video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000;transform:scale(1.04);transition:transform .6s cubic-bezier(.2,.7,.2,1)}
.cam-big.show video{transform:scale(1)}
.cam-big .cam-bar{position:absolute;left:0;right:0;top:0;z-index:5;display:flex;gap:8px;align-items:center;padding:10px 14px;background:linear-gradient(#000c,#0000)}
.cam-big .cam-bar b{font-size:16px}.cam-big .sp{flex:1}
.cam-ptz{position:absolute;right:18px;bottom:18px;z-index:6;display:none;grid-template-columns:repeat(3,58px);gap:6px;background:#0009;padding:10px;border-radius:12px}
.cam-ptz.on{display:grid}.cam-ptz button{height:52px;font-size:20px;padding:0}.cam-ptz .dur{background:var(--c-red);border-color:var(--c-red);font-size:13px}.cam-ptz .z{font-size:14px}
.cam-dev{position:absolute;left:18px;bottom:58px;z-index:6;display:flex;flex-wrap:wrap;gap:6px;align-items:center;max-width:46%;background:#0009;padding:8px 10px;border-radius:12px;color:#e2e8f0;font-size:13px}.cam-dev button{height:36px;padding:0 10px;font-size:13px}.cam-dev .dur{background:var(--c-red);border-color:var(--c-red)}.cam-dev-note{flex-basis:100%;min-height:16px;font-size:12px}.cam-pos{flex-basis:100%;display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding-top:6px;border-top:1px solid #ffffff22}
.cam-ptz-note{position:absolute;left:18px;bottom:18px;z-index:6;color:#cbd5e1;font-size:12px;background:#0009;padding:6px 10px;border-radius:8px}
.cam-edit{position:absolute;right:14px;top:60px;z-index:7;width:300px;background:var(--c-panel);border:1px solid #2a3547;border-radius:10px;padding:12px;display:none}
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
@media (max-width:760px){.cam-top{gap:6px}.cam-right{display:none}.cam-sk .plan,.cam-sk .plan3d{right:0;bottom:200px}.cam-sk .side{top:auto;left:0;width:auto;height:200px;border-left:0;border-top:1px solid var(--c-line)}.cam-ptz{grid-template-columns:repeat(3,52px)}}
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
