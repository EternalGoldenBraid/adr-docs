(() => {
  if (document.getElementById("preview-comment-overlay")) return;
  // A page shown in a DocGraph preview window carries no review chrome of its own.
  if (window.top !== window && /[?&]adr-peek\b/.test(location.search)) return;
  if (!window.__adrKeymap?.page) {
    const bar = document.createElement("div");
    bar.textContent = "Agent Doc Review: this preview server is older than its client. Reload extensions and restart the preview.";
    bar.style.cssText = "position:fixed;left:0;right:0;bottom:0;z-index:2147483647;padding:8px 14px;background:#b62324;color:#fff;font:14px system-ui";
    document.body.append(bar);
    return;
  }
  const host = document.createElement("div");
  host.id = "preview-comment-overlay";
  const shadow = host.attachShadow({ mode: "open" });
  shadow.innerHTML = `
    <style>
      :host{position:fixed;right:24px;bottom:24px;z-index:10000;color:#eee;font:14px/1.5 system-ui}
      :host(.calm) .pill,:host(.calm) .bubble,:host(.calm) .contextual{display:none !important}
      *{box-sizing:border-box}button,textarea{font:inherit}
      button{border:1px solid #59616d;border-radius:8px;padding:8px 14px;cursor:pointer;background:#292d35;color:#eee}
      button:hover{background:#363e4b}button:focus-visible,textarea:focus-visible{outline:2px solid #74c0fc;outline-offset:3px}textarea[data-vmode=normal]{border-color:#ffb02e;caret-color:transparent}textarea[data-vmode=visual]{border-color:#b197fc;caret-color:transparent}textarea[data-vmode=normal]::selection,textarea[data-vmode=visual]::selection{background:#ffb02e88}
      button:disabled{opacity:.6;cursor:wait}button.primary{background:#164a75;border-color:#74c0fc}
      [hidden]{display:none!important}.panel{width:min(var(--pw,540px),calc(100vw - 48px));padding:20px;background:#1b1d22;border:1px solid #59616d;border-radius:12px;box-shadow:0 12px 40px #0008;margin-bottom:12px;position:relative;z-index:2}
      h2{font-size:17px;margin:0 0 4px}small{color:#b7c1ce}.quote a{color:#74c0fc}.quote p{margin:0;white-space:pre-wrap}.quote blockquote{margin:4px 0 0;padding:0 0 0 10px;border-left:3px solid #4a5260}.quote{margin:12px 0;padding:10px;border-left:3px solid #74c0fc;background:#252a32;max-height:120px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere}
      label{display:block;margin:12px 0 6px}textarea{width:100%;min-height:110px;max-height:240px;resize:vertical;padding:10px;background:#111318;color:#eee;border:1px solid #59616d;border-radius:6px}
      .actions{display:flex;justify-content:flex-end;gap:8px;margin-top:12px}.status{max-width:390px;margin:8px 0;padding:10px 12px;border:1px solid #59616d;border-radius:8px;background:#1b1d22;white-space:pre-wrap}.status:empty{display:none}.error{color:#ffb4a9}
      .hint{margin:10px 0 0;color:#b7c1ce}
      .proposal{margin:10px 0;border:1px solid #59616d;border-radius:8px;padding:8px}.proposal pre{margin:0 0 6px;padding:6px;white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.4 ui-monospace,monospace;border-radius:4px}.proposal .del{background:#4a1d24}.proposal .add{background:#16402a}
      .banners[hidden]{display:none}.banners{position:fixed;top:72px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;gap:6px;z-index:5}.banner{max-width:min(640px,90vw);padding:8px 14px;border:1px solid #ff5a4f;border-radius:10px;background:#2a1517;color:#eee;text-align:left}.banner small{color:#ffb3ae;display:block}
      .statusbar{position:fixed;left:0;right:0;bottom:0;display:flex;gap:18px;align-items:center;padding:3px 14px;background:#111318;border-top:1px solid #3a404a;font:12px/1.4 ui-monospace,monospace;color:#b7c1ce;pointer-events:none}.sb-mode{font-weight:700;color:#74c0fc}.sb-hint{order:3;margin-left:auto}.sb-stale{color:#e3b341;font-weight:700;white-space:nowrap}.sb-mode{white-space:nowrap}.agent-status::before{content:"● ";color:#51cf66}.agent-status.await::before{color:#ff6b6b}.agent-status.blocked{color:#fff;background:#d6336c;font-weight:700;padding:0 8px;border-radius:3px}.agent-status.blocked::before{content:"⛔ "}.dot.blocked{background:#f03e3e;animation:adrblink 1s infinite}@keyframes adrblink{50%{opacity:.3}}
      .rchip{display:inline-flex;align-items:center;gap:3px;padding:1px 8px 1px 6px;border-radius:999px;font-size:11px;line-height:16px;border:1px solid;white-space:nowrap}.rchip i{width:7px;height:7px;border-radius:50%;border:1.5px solid currentColor;box-sizing:border-box}.rchip i.on{background:currentColor}.rchip i.me{width:9px;height:9px}.rchip b{margin-left:3px;font-weight:600;font-variant-numeric:tabular-nums}.rchip em{font-style:normal;margin-left:2px;opacity:.85}.rchip.todo{color:#f2c94c;background:rgba(242,201,76,.12);border-color:rgba(242,201,76,.35)}.rchip.mine{color:#6fcf97;background:rgba(111,207,151,.13);border-color:rgba(111,207,151,.4)}
      .interrupt{display:inline-flex;align-items:center;gap:4px;font-size:12px;color:#8b949e;cursor:pointer;padding:2px 8px;border-radius:999px;border:1px solid transparent}.interrupt:has(input:checked){color:#f2c94c;background:rgba(242,201,76,.14);border-color:rgba(242,201,76,.45)}
      .grep{position:fixed;left:50%;bottom:44px;transform:translateX(-50%);width:min(860px,94vw);max-height:50vh;display:flex;flex-direction:column;background:#17191f;border:1px solid #59616d;border-radius:10px;box-shadow:0 10px 40px rgba(0,0,0,.5);font:13px/1.4 ui-monospace,monospace;color:#d6dbe3;z-index:5}
      .grep header{padding:6px 12px;border-bottom:1px solid #2f343d;color:#9aa4b2}.grep .grep-list{overflow:auto;padding:4px}
      .grep-hit{display:block;width:100%;text-align:left;background:none;border:0;border-radius:6px;color:inherit;font:inherit;padding:3px 8px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .grep-hit:focus,.grep-hit:hover{background:#2a3140;outline:0}.grep-hit b{color:#74c0fc;font-weight:600}.grep-hit i{color:#8b949e;font-style:normal}.grep-hit mark{background:rgba(255,208,0,.35);color:inherit}
      .cmdbar{position:fixed;left:0;right:0;bottom:0;display:flex;gap:6px;padding:6px 14px;background:#111318;border-top:1px solid #59616d;font:14px/1.4 ui-monospace,monospace}.cmdbar input{flex:1;background:none;border:0;color:#eee;font:inherit;outline:0}
      .contextual{position:fixed;z-index:2}
      .panel.contextual-panel{position:fixed;margin:0;max-height:calc(100vh - 140px);overflow:auto}
      .vim-caret{position:fixed;width:2px;background:#74c0fc;pointer-events:none}
      .toolbar{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;max-width:calc(100vw - 48px)}
      .history{width:min(var(--pw,720px),calc(100vw - 48px));max-height:min(var(--ph,100vh),calc(100vh - 120px));overflow:auto}
      .history.mini:not(.full) :is(.tabs,.history-counts,.history-team,.history-autopilot,.history-refresh,.thread-back,.thread-list){display:none!important}
      .history.full{position:fixed;inset:0;width:auto;max-height:none;height:100vh;margin:0;border-radius:0;z-index:5}
      .history.full{padding:0 4vw}.history.full>*{margin-left:0;margin-right:0}.history.full .history-head{padding-left:0;padding-right:0}.history.full .note{margin-right:0}.history.full .note.mine{margin-left:12vw}.history.full .note.copilot{margin-right:12vw}
      .published.unset{opacity:.5}
      .history-head{display:flex;justify-content:space-between;align-items:center;gap:8px}.drag-handle{cursor:grab;touch-action:none}.drag-handle:active{cursor:grabbing}
      select{font:inherit;padding:6px;background:#292d35;color:#eee;border:1px solid #59616d;border-radius:6px}
      .history{padding:0}.history>*{margin-left:20px;margin-right:20px}
      .history-head{margin:0!important;padding:14px 20px 8px;position:sticky;top:0;background:#1b1d22;z-index:2}
      .thread{margin:0!important}.thread>*{margin-left:20px;margin-right:20px}
      .history-head h2{margin:0}.history-head .history-counts{margin-left:auto;margin-right:12px}
      .icon{padding:2px 9px;border-radius:6px;line-height:1.4}
      .whats-panel{width:min(780px,94vw)}.whats-body{max-height:62vh;overflow:auto;font:13px/1.5 ui-monospace,monospace}.whats-row{display:flex;gap:12px;padding:3px 8px;border-radius:4px;cursor:pointer}.whats-row.on,.whats-hunk.on{background:#3b4a63}.whats-preview{position:sticky;bottom:0;margin-top:8px;padding:6px 8px;background:#1f2430;border-top:1px solid #59616d;white-space:pre-wrap;color:#c9d1d9}.whats-row .slug{flex:1}.whats-row .add{color:#69db7c}.whats-row .del{color:#ff8787}.whats-row .when{color:#8b95a5}.whats-hunk{border-left:3px solid #59616d;margin:6px 0;padding:2px 8px;white-space:pre-wrap}.whats-hunk.on{border-color:#8ab4f8}.whats-hunk .ln{color:#8b95a5}.whats-hunk .op-plus{color:#69db7c}.whats-hunk .op-minus{color:#ff8787;text-decoration:line-through}.sb-new{color:#74c0fc;font-weight:700;white-space:nowrap}
      .set-panel{width:min(520px,94vw)}.set-list{display:grid;gap:2px;margin:8px 0}.set-row{display:flex;justify-content:space-between;gap:12px;text-align:left;border:0;border-left:3px solid #3a404a;background:transparent;color:inherit;font:inherit;padding:5px 10px;cursor:pointer}.set-row.on{background:#1d2a40;border-color:#74c0fc}.set-row b{font-weight:600;color:#d5dbe3}.set-row small{display:block}
      .source-panel{width:min(var(--pw,1100px),calc(100vw - 48px))}.source-text{display:block;max-height:none;width:100%;box-sizing:border-box;height:min(calc(var(--ph,520px) - 110px),calc(100vh - 220px));resize:none;font:13px/1.5 ui-monospace,monospace;color:inherit;background:#0d1117;border:1px solid #30363d;border-radius:6px;padding:8px;tab-size:2}.source-status{font-size:11px;opacity:.7;margin-top:4px;min-height:1.2em}.source-text[data-vmode=normal],.source-text[data-vmode=visual]{caret-color:transparent}
      .help-panel{width:min(640px,94vw)}.help-tabs,.help-tabs-look{display:flex;gap:6px;margin:8px 0;flex-wrap:wrap}.help-tabs button,.help-tabs-look button{background:#2a2e36;color:inherit;border:1px solid #59616d;border-radius:6px;padding:3px 10px;cursor:pointer}.help-tabs button[aria-selected=true],.help-tabs-look button[aria-selected=true]{background:#3b4a63;border-color:#8ab4f8}.help-body{white-space:pre-wrap;font:13px/1.5 ui-monospace,monospace;margin:0;max-height:50vh;overflow:auto}
      .mesh-machines{margin-top:10px}.mach{display:grid;grid-template-columns:100px 1fr 230px;gap:8px;align-items:center;font-size:12px;padding:2px 0}.mach svg{width:100%;height:22px}.mach .hot{color:#f38ba8}.mach-detail{display:grid;gap:4px;margin:2px 0 8px;font-size:11px}.mach-detail.stale{opacity:.5}.cores{display:flex;gap:2px;height:36px;align-items:flex-end;flex:1}.core{flex:1;max-width:16px;height:100%;display:flex;align-items:flex-end;background:#252a32;border-radius:2px;overflow:hidden}.core i{display:block;width:100%;min-height:1px}.gpu{display:grid;grid-template-columns:110px 1fr 54px 1fr 80px 90px;gap:6px;align-items:center}.gpu .bar{position:relative;height:14px;background:#252a32;border-radius:3px;overflow:hidden}.gpu .bar i{position:absolute;inset:0 auto 0 0;display:block}.core{position:relative}.core em{position:absolute;top:0;left:0;right:0;text-align:center;font-style:normal;font-size:8px;opacity:.65}.cores-wrap{display:flex;gap:6px;align-items:stretch}.cores-wrap .scale{display:flex;flex-direction:column;justify-content:space-between;font-size:9px;opacity:.6;text-align:right;min-width:28px}.cores-wrap .avg{align-self:center;white-space:nowrap}.mach.stale{opacity:.5}.mesh-panel{width:min(var(--pw,640px),94vw);max-height:min(var(--ph,100vh),calc(100vh - 120px));overflow:auto}.mesh-panel.peek{position:fixed;left:auto;top:auto;right:12px;bottom:52px;margin:0;max-height:70vh;overflow:auto;opacity:.97}.mesh-corner{position:fixed;right:0;bottom:130px;padding:10px 3px;z-index:2147483000;background:#1b1d22cc;color:#aab;border:1px solid #3a404a;border-right:0;border-radius:8px 0 0 8px;font:11px/1 ui-monospace,monospace;writing-mode:vertical-rl;cursor:pointer;opacity:.55}.mesh-corner:hover{opacity:1}.mesh-table td:nth-child(2){white-space:nowrap}.mesh-tabs{margin:0 8px}.mesh-graph[hidden],.mesh-room[hidden]{display:none}.mesh-room{margin:8px;font-size:13px}.room-list{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}.room-list button,.room-new button,.room-send button{padding:2px 10px;border:1px solid #59616d;border-radius:999px;background:transparent;color:inherit;font:inherit;cursor:pointer}.room-list button.on,.room-new button.on{border-color:#74c0fc;background:rgba(116,192,252,.18)}.room-log{max-height:46vh;overflow:auto;display:grid;gap:6px;padding:4px 0}.room-post{padding:5px 9px;border-left:3px solid #59616d;background:#20242b;border-radius:0 6px 6px 0;white-space:pre-wrap}.room-post.me{border-color:#74c0fc}.room-post b{display:block;font-size:11px;margin-bottom:2px}.room-send{display:flex;gap:6px;margin-top:6px}.room-send textarea{flex:1;min-height:44px;background:#14171c;color:inherit;border:1px solid #3a404a;border-radius:6px;padding:5px;font:inherit}.room-new{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px}.room-new input{background:#14171c;color:inherit;border:1px solid #3a404a;border-radius:6px;padding:2px 6px;font:inherit}.mesh-graph{width:100%;height:auto;display:block}.mesh-graph text{fill:#d7dde6;font:11px ui-monospace,monospace;text-anchor:middle}.mesh-edges{font-size:12px;color:#aab;margin-top:8px}.mesh-table{width:100%;border-collapse:collapse;font-size:13px}.mesh-table th,.mesh-table td{text-align:left;padding:4px 8px;border-bottom:1px solid #3a404a}
      .dot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;background:#59616d}.dot.active{background:#51cf66}.dot.idle{background:#fcc419}
      .tabs{display:flex;gap:2px;margin-top:4px!important;margin-bottom:6px!important;border-bottom:1px solid #3a404a}
      .tab{border:0;border-bottom:2px solid transparent;border-radius:0;background:none;padding:6px 10px;color:#b7c1ce}
      .tab[aria-selected=true]{color:#fff;border-bottom-color:#74c0fc}
      .thread-list{padding-bottom:12px}.thread-list:empty{display:none}
      .group-head{margin:10px 2px 3px;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#8b949e}
      .thread-card{display:block;width:100%;text-align:left;margin:3px 0;padding:7px 10px;border-radius:6px;border:1px solid transparent;background:#22262d;border-left:4px solid #444c56}
      .thread-card:focus-visible{outline:0;border-color:#74c0fc;background:#2a3140}
      .thread-card .row-top{display:flex;gap:8px;align-items:baseline}.thread-card .row-top strong{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .badge{font-size:11px;color:#b7c1ce;white-space:nowrap}
      .thread-card.unread{border-left-color:#e3b341;background:rgba(227,179,65,.12)}
      .thread-card.waiting{border-left-color:#f85149;background:rgba(248,81,73,.14)}
      .thread-card.open{border-left-color:#58a6ff}
      .thread-card.done{opacity:.55}
      .thread-card .newdot{display:none;flex:none;width:9px;height:9px;border-radius:50%;background:#ff5a4f;align-self:center}
      .thread-card.fresh .newdot{display:inline-block}.thread-card.fresh .row-top strong,.thread-card.fresh .preview{font-weight:700;color:#fff}
      .thread-card.fresh .badge{color:#ff8a80;font-weight:700}
      .thread-card:focus-visible.unread,.thread-card:focus-visible.waiting{border-color:#74c0fc}
      .thread-card small{display:block}.preview{display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;color:#c9d1d9}
      .thread-head{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 8px!important;padding:10px 20px;position:sticky;top:44px;background:#1b1d22;z-index:1;border-bottom:1px solid #3a404a}
      .thread-title{flex:1;min-width:0;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .thread-head a{white-space:nowrap}.thread-head button{padding:4px 10px}
      .history.edge-form[data-edge-bottom=working] .reply-form{box-shadow:0 -14px 16px -10px #6fb7e8}.history.edge-form[data-edge-bottom=new] .reply-form{box-shadow:0 -14px 16px -8px #6fcf97}.history[data-edge-top=new] .thread.newest .reply-form{box-shadow:0 14px 16px -8px #6fcf97}.history:not(.edge-form)[data-edge-bottom=working]{box-shadow:0 12px 40px #0008,inset 0 -22px 18px -16px #6fb7e8}.history:not(.edge-form)[data-edge-bottom=new]{box-shadow:0 12px 40px #0008,inset 0 -22px 18px -14px #6fcf97}.working-line{margin:4px 20px 6px;font-size:12px;color:#9fc9ea}.working-line[hidden]{display:none}.working-line .wdot{display:inline-block;width:8px;height:8px;margin-right:6px;border-radius:50%;background:#6fb7e8;animation:wpulse 1.6s ease-in-out infinite}.working-line .wdot.asking{background:#ffd500}@keyframes wpulse{50%{opacity:.3}}
      .thread-state{display:block;width:max-content;margin:2px 20px 8px;padding:1px 10px;border-radius:999px;background:#2a2f38;color:#b7c1ce;font-size:12px}.thread-state.resolved{color:#a2d8b1}.resolve-line{display:flex;flex-wrap:wrap;gap:6px;flex-basis:100%}.resolve-line:empty{display:none}.resolve-chip{padding:1px 8px;border-radius:999px;font-size:12px}.resolve-chip.done{background:#1f3a2a;color:#6fcf97}.resolve-chip.wait{background:#3d3516;color:#f2c94c}.resolve-chip.gone{background:#4a1f1f;color:#ff8a80}.thread-state[data-marks]::before{content:"";display:inline-block;width:10px;height:10px;margin-right:6px;border-radius:50%;background:var(--pie,none)}
      .thread-links{display:flex;flex-wrap:wrap;gap:6px;margin:4px 20px 8px}
      .chip{padding:2px 10px;border-radius:999px;font-size:12px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .chip-x{margin-left:-6px;padding:2px 7px}
      .thread-links select{width:auto;max-width:180px;border-radius:999px;padding:2px 8px;font-size:12px}
      details.quote-box{margin-bottom:8px}details.quote-box summary{cursor:pointer;color:#b7c1ce;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .reply-form{position:sticky;bottom:0;margin:0!important;padding:10px 20px 14px;background:#1b1d22;border-top:1px solid #3a404a}
      textarea.whispering{border:1px dashed #b197fc;background:#2a2538}.queue-lines{display:inline-flex;gap:6px;flex-wrap:wrap;margin-left:6px}.qline{font-size:11px;padding:1px 7px;border-radius:999px;border:1px solid #3a404a;background:#20242b}.qline.missing{border-color:#e03131;color:#ffa8a8;background:#3a1d1d}.assist{font-size:12px;margin-top:2px}.assist.hint{color:#d0bfff}.assist.list{display:flex;flex-wrap:wrap;gap:4px}.assist.list button{padding:1px 8px;border:1px solid #59616d;border-radius:999px;background:#1b1d22;color:inherit;font:inherit;cursor:pointer}.assist.list button.on{border-color:#74c0fc;background:rgba(116,192,252,.2)}textarea{field-sizing:content}.reply-form textarea{min-height:56px;max-height:240px}.reply-form .actions{margin-top:8px}
      .thread-messages{padding-bottom:6px}
      .note.whisper.mine,.note.whisper.copilot{border:1px dashed #b197fc;background:#2a2538}
      .note{margin:8px 0;padding:8px 12px;background:#252a32;border-radius:10px}.note.copilot{background:#1e2a3a;margin-right:36px}.note.mine{margin-left:36px}
      .note .tools{opacity:0;transition:opacity .1s}.note:hover .tools,.note:focus-within .tools{opacity:1}
      .note p{margin:6px 0 0;white-space:pre-wrap;overflow-wrap:anywhere}.note blockquote{margin:6px 0 0;padding:0 0 0 10px;border-left:3px solid #4a5260;color:#b7c1ce}.note .table-wrap{overflow-x:auto;margin:6px 0 0}.note table{border-collapse:collapse;font-size:12px}.note th,.note td{border:1px solid #3a404a;padding:3px 8px;text-align:left;white-space:nowrap}.note th{background:#1b1f27}.note .speak{background:none;border:0;padding:0 2px;cursor:pointer;opacity:.5;font-size:12px}.note .speak:hover{opacity:1}.reader{display:flex;align-items:center;gap:6px;max-width:390px;margin:8px 0;padding:6px 10px;border:1px solid #74c0fc;border-radius:8px;background:#1b1d22}.reader[hidden]{display:none}.reader button{background:#2a2f38;border:1px solid #3a404a;border-radius:6px;color:inherit;padding:2px 8px;cursor:pointer}.reader button:focus-visible{outline:2px solid #74c0fc}.reader .reader-pos{margin-left:auto;font-size:12px;opacity:.8}.reply-target{display:flex;gap:8px;align-items:baseline;margin:0 0 6px;padding:4px 8px;border-left:3px solid #74c0fc;background:#23272e;font-size:12px}.reply-target[hidden]{display:none}.reply-target span{flex:1;overflow-wrap:anywhere}.reply-target button,.note .quote-ref{background:none;border:0;color:inherit;cursor:pointer;padding:0}.note .quote-ref{display:block;text-align:left;margin-top:6px;padding:2px 8px;border-left:3px solid #74c0fc;opacity:.8;font-size:12px;overflow-wrap:anywhere}.note .quote-ref:hover{opacity:1}.note a{color:#74c0fc}.note p img{display:block;max-width:100%;border-radius:6px;margin:6px 0}.note pre{margin:6px 0 0;padding:6px 10px;background:#161a20;border-radius:6px;overflow-x:auto;user-select:text}.note pre code{background:none;padding:0}.note .math{user-select:text}.note .math.display{margin:6px 0 0;overflow-x:auto;overflow-y:hidden}.note .math.bad{font:12px ui-monospace,monospace;color:#f0a8a8}.note math{font-size:1.1em}.note code{background:#2a2f38;padding:0 4px;border-radius:3px;font:12px ui-monospace,monospace}
      a{color:#74c0fc}
      .contextual{display:flex;gap:6px;align-items:center;padding:6px;background:#1b1d22;border:1px solid #59616d;border-radius:10px;box-shadow:0 8px 24px #0008}
      .contextual button{padding:5px 10px;border-radius:7px}
      .swatch{width:22px;height:22px;padding:0!important;border-radius:50%!important;border:2px solid #0006!important}
      .c-yellow{background:#ffd000!important}.c-green{background:#58c97a!important}.c-blue{background:#5aa9ff!important}.c-pink{background:#ff7eb6!important}.c-red{background:#ff5a4f!important}
      .swatch.on{outline:2px solid #fff;outline-offset:1px}
      .pill{display:flex;align-items:center;gap:8px;padding:6px 12px;border-radius:999px;opacity:.75}
      .pill:hover,.pill[aria-expanded=true]{opacity:1}
      .dot{width:9px;height:9px;border-radius:50%;background:#58c97a}.dot.waiting{background:#ffb02e}
      .toolbar[hidden]{display:none!important}.toolbar{margin-bottom:8px}
      .dock{display:flex;flex-direction:column;align-items:flex-end;transform-origin:bottom right;transform:translate(var(--dx,0px),var(--dy,0px)) scale(var(--ds,1))}
      .rail{position:fixed;top:0;right:0;width:0;height:100vh;pointer-events:none;z-index:1}
      .region-mark{position:fixed;box-sizing:border-box;border:2px solid;border-radius:3px;pointer-events:none;opacity:.85}.bubble{position:fixed;transform:scale(var(--s,1));transform-origin:center;width:24px;height:24px;padding:0;border-radius:50%;pointer-events:auto;border:2px solid #0006;font-size:11px;line-height:1;opacity:.8}
      .tick{position:fixed;right:0;width:12px;height:5px;padding:0;border-radius:2px;border:1px solid #0008;pointer-events:auto;cursor:pointer;opacity:.95}.tick:hover{width:18px}
      .bubble:hover{opacity:1}.bubble.fresh{box-shadow:0 0 0 3px #fff8}
      .bubble.resolved{opacity:.35}
      .bubble.fresh::after,.pill.alert::before{content:"";position:absolute;top:-5px;right:-5px;width:10px;height:10px;border-radius:50%;background:#ff5a4f;border:2px solid #1b1d22;animation:ping 1.6s ease-out infinite}
      .pill{position:relative}.pill.alert{border-color:#ff5a4f}.pill.alert::before{top:-4px;right:-2px}
      @keyframes ping{0%{box-shadow:0 0 0 0 #ff5a4faa}100%{box-shadow:0 0 0 9px #ff5a4f00}}
      .note{position:relative}.thread-messages>*:focus-visible{outline:2px solid #74c0fc;outline-offset:1px}.note .tools{display:flex;gap:6px;position:absolute;top:4px;right:8px;margin:0}.note .tools button{padding:2px 8px;font-size:12px}
      .note.private{border-left:3px solid #ffb02e}.note .reacts{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px;align-items:center}.note .reacts button{padding:1px 6px;font-size:12px;border-radius:10px}.note .reacts .chip.mine{border-color:#74c0fc}.note .reacts .picker{opacity:0;transition:opacity .1s}.note:hover .reacts .picker,.note:focus-within .reacts .picker{opacity:1}.note textarea{width:100%;box-sizing:border-box;min-height:54px}
      .shots{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}.shots:empty{display:none}
      .shot{position:relative}.shot img{display:block;max-width:120px;max-height:90px;border:1px solid #59616d;border-radius:6px}
      .shot button{position:absolute;top:2px;right:2px;padding:0 6px;border-radius:50%;font-size:12px;line-height:18px}
      .thumbs{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}.thumbs img{display:block;max-width:100%;max-height:200px;border:1px solid #59616d;border-radius:6px;cursor:zoom-in;background:#fff}
      .to{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:6px;align-items:center;margin:6px 0}.to small{opacity:.7;grid-column:1/-1}.to button{padding:1px 9px;border:1px solid #59616d;border-radius:999px;background:transparent;color:inherit;font:inherit;font-size:12px;cursor:pointer;opacity:.7}.to button.on{opacity:1;border-color:#74c0fc;background:rgba(116,192,252,.18)}
      .region{position:fixed;inset:0;cursor:crosshair;background:rgba(0,0,0,.3);touch-action:none;user-select:none}
      .region-box{position:fixed;border:2px dashed #74c0fc;background:rgba(116,192,252,.15);pointer-events:none}
      .region-tip{position:fixed;top:12px;left:50%;transform:translateX(-50%);padding:6px 12px;border-radius:999px;background:#1b1d22;border:1px solid #59616d;pointer-events:none}
      /* Lean layout (0.156.0): one header row, the page path first, a compact composer. */
      .history-head{padding:7px 20px 5px;gap:8px}.history-head h2{font-size:13px;opacity:.7;font-weight:600}
      .history-head .history-counts{font-size:11px}.history-head button{padding:2px 9px;font-size:12px}
      .history-head .tabs{margin:0!important;border:0;flex:none}.tab{padding:4px 9px;font-size:12px}
      .thread-head{padding:5px 20px;top:34px;margin:0 0 4px!important;gap:6px;border-bottom:0}
      .thread-path{font:12px ui-monospace,monospace;color:#8ab4f8;background:#1d2a40;padding:1px 8px;border-radius:5px;white-space:nowrap}
      .thread-id{font:11px monospace;opacity:.6;cursor:pointer;margin:0 6px}.thread-title[hidden]{display:none}.thread-head button{padding:3px 10px;font-size:12px}
      .history.full{padding:0 2vw}.history.full .note.mine{margin-left:6vw}.history.full .note.copilot{margin-right:6vw}
      .thread-state{display:none}
      .resolve-line{gap:4px}.resolve-chip{font-size:11px!important;padding:0 8px!important}
      .thread-links{margin:0 20px 4px}.thread-links select{font-size:11px;padding:0 6px}
      details.quote-box{margin-bottom:4px}details.quote-box summary{font-size:12px}
      .note{margin:4px 0;padding:6px 10px}
      .reply-form{padding:6px 20px 8px}.reply-form textarea{min-height:38px;padding:6px 8px}.reply-form .actions{margin-top:4px}.react{display:inline-flex;gap:2px;margin-right:6px}.react button{padding:2px 6px}.reply-form .actions button{padding:3px 10px;font-size:12px}
      .thread.newest .reply-form{position:sticky;top:34px;bottom:auto;border-top:0;border-bottom:1px solid #3a404a;z-index:2}
      .to{display:flex;flex-wrap:wrap;gap:4px;margin:0 0 4px}.to button{white-space:nowrap}
    </style>
    <section class="panel" hidden aria-labelledby="comment-title">
      <h2 id="comment-title">Comment to Copilot</h2><small class="receiver"></small><div class="to to-new" hidden></div>
      <div class="quote"></div>
      <form><label for="comment-body">Your comment</label>
      <textarea id="comment-body" required maxlength="4000"></textarea>
      <div class="shots"></div>
      <div class="actions"><button type="button" class="attach-region" title="Attach a screenshot of a region (s)">Region</button><button type="button" class="cancel">Cancel</button><button type="button" class="note-save">Save as note</button><label class="interrupt" title="Tick to interrupt the agent now; otherwise this waits in its queue until it is idle (Ctrl+Shift+Enter also interrupts)"><input type="checkbox" class="int-comment"> ⚠ interrupt</label><button class="primary" type="submit">Send</button></div></form>
    </section>
    <section class="panel history" hidden aria-labelledby="history-title">
      <div class="history-head"><h2 id="history-title">Comment history</h2><div class="tabs" role="tablist"></div><small class="history-counts"></small>
      <button class="history-team" type="button" title="Team status (:mesh)">Team</button>
      <button class="history-autopilot" type="button" title="Autopilot: no nudges or gates on work for a few hours (:autopilot)">Autopilot</button>
      <button class="history-refresh icon" type="button" title="Refresh">↻</button>
      <button class="history-full icon" type="button" title="Toggle full screen (f)" aria-label="Full screen">⛶</button>
      <button class="history-close icon" type="button" title="Close (Esc)" aria-label="Close">✕</button></div>
      <div class="thread-list" role="listbox"></div>
      <section class="thread" hidden>
        <div class="thread-head"><button class="thread-back icon" type="button" title="Back (h)">‹</button>
        <span class="thread-path"></span><span class="thread-title"></span><span class="thread-id" title="Thread id (click to copy)"></span>
        <a class="thread-source" title="Open page (o)">↗ page</a>
        <button class="thread-bell" type="button" title="Ring the bell: ask everyone who has not resolved to resolve, now" hidden>🔔</button><button class="thread-mute" type="button" title="Mute: stay in the thread, but get no notifications unless someone names you" hidden>🔕</button><button class="thread-resolve" type="button" title="Resolve / reopen (r)">Resolve</button></div>
        <div class="thread-state"></div>
        <details class="quote-box"><summary class="quote-summary">Selected content</summary><div class="quote thread-quote"></div></details>
        <div class="thread-links"></div>
        <div class="thread-messages"></div>
        <div class="working-line" hidden aria-live="polite"></div>
        <form class="reply-form"><div class="reply-target" hidden><span></span><button type="button" title="Drop (Esc in the field, or click)">✕</button></div><div class="to to-reply" hidden></div><textarea id="thread-reply" aria-label="Your reply" placeholder="Reply (i to focus · /w name text whispers · Ctrl+Enter queues it for the agent's next idle moment · ⚠ or Ctrl+Shift+Enter interrupts now · Esc/jk normal mode, again leaves)" required maxlength="4000"></textarea>
        <div class="actions"><span class="react" title="Quiet reaction: saved as a one-emoji note, nobody is interrupted"><button type="button" data-react="👍">👍</button><button type="button" data-react="✅">✅</button><button type="button" data-react="❤️">❤️</button><button type="button" data-react="👀">👀</button></span><button class="thread-region" type="button" title="Attach a screenshot of a region (s)">Region</button>
        <button class="thread-branch" type="button" title="Start a linked child thread from the selected text or focused message (n)">↳ New thread</button>
        <label class="interrupt" title="Tick to interrupt the agent now; otherwise this waits in its queue until it is idle (Ctrl+Shift+Enter also interrupts)"><input type="checkbox" class="int-reply"> ⚠ interrupt</label><button class="primary reply-send" type="submit">Reply</button></div></form>
      </section>
    </section>
    <section class="panel mesh-panel" hidden aria-label="Team status">
      <div class="history-head"><h2>Team</h2><span class="mesh-tabs help-tabs-look"><button type="button" data-tab="table">Table</button><button type="button" data-tab="graph">Graph</button><button type="button" data-tab="room">Room</button></span><small class="mesh-note"></small><button class="mesh-close icon" type="button" aria-label="Close">✕</button></div>
      <table class="mesh-table"><thead><tr><th>Who</th><th>Verified (from the session log)</th><th>Tokens (6 h)</th><th>Claim (agent\u2019s own status)</th><th>Machine</th></tr></thead><tbody></tbody></table><svg class="mesh-graph" viewBox="0 0 600 320" hidden></svg><div class="mesh-room" hidden></div><div class="mesh-machines"></div><div class="mesh-machines"></div><div class="mesh-edges"></div>
    </section>
    <section class="panel whats-panel" hidden aria-label="What's new">
      <div class="history-head"><h2>What's new</h2><small class="whats-hint"></small><button class="whats-close icon" type="button" aria-label="Close">✕</button></div>
      <div class="whats-body" tabindex="-1"></div>
    </section>
    <section class="panel set-panel" hidden aria-label="Settings">
      <div class="history-head"><h2>Settings</h2><small>j/k move · h/l change · 0 reset · Esc closes</small><button class="set-close icon" type="button" aria-label="Close">✕</button></div>
      <div class="set-list" role="listbox"></div>
    </section>
    <section class="panel help-panel" hidden aria-label="Help">
      <div class="history-head"><h2>Help</h2><small>[ ] or h/l switch tab · Esc closes</small><button class="help-close icon" type="button" aria-label="Close">✕</button></div>
      <div class="help-tabs" role="tablist"></div><pre class="help-body"></pre>
    </section>
    <section class="panel source-panel" hidden aria-label="Edit source">
      <div class="history-head"><h2>Edit source</h2><small class="source-info"></small><button class="source-close icon" type="button" aria-label="Close">✕</button></div>
      <textarea class="source-text" spellcheck="false"></textarea>
      <div class="source-status"></div>
    </section>
    <div class="reader" hidden><button type="button" data-act="prev" title="Previous (<)">⏮</button><button type="button" data-act="pause" title="Pause / resume (p)">⏯</button><button type="button" data-act="next" title="Next (>)">⏭</button><button type="button" data-act="stop" title="Stop (Esc)">⏹</button><span class="reader-pos"></span></div><div class="status" role="status" aria-live="polite"></div>
    <div class="region" hidden><div class="region-box" hidden></div><div class="region-tip">Drag to select a region · Esc cancels</div></div>
    <div class="vim-caret" hidden aria-hidden="true"></div>
    <div class="banners"></div><div class="statusbar" hidden><span class="sb-mode"></span><span class="sb-hint"></span><span class="sb-stale" hidden></span><span class="sb-new" hidden></span><span class="agent-status" hidden></span></div>
    <section class="grep" hidden aria-label="Search results"><header></header><div class="grep-list"></div></section>
    <form class="cmdbar" hidden><span>:</span><input class="cmdinput" autocomplete="off" spellcheck="false" aria-label="Command"></form>
    <div class="contextual" hidden><button class="ctx-comment" type="button">Comment</button><span class="swatches" style="display:flex;gap:5px"></span></div><div class="rail"></div>
    <div class="dock"><div class="toolbar" hidden>
    <button class="vim-mode" type="button" title="h/j/k/l: move · v: select · c: comment (page if nothing selected) · -m: session chat · s: region screenshot · -h: history · Esc: normal">Vim</button>
    <button class="history-toggle" type="button">History</button>
    <button class="published" type="button">Published ↗</button>
    <button class="export-page" type="button" title="Download this page as a file that opens offline (:export)">Export</button>
    <button class="figure-save" type="button" title="Save a graph, SVG, image or canvas as a large figure file (:figure)">Figure</button>
    <button class="toggle" type="button">Comment</button></div>
    <button class="pill" type="button" aria-expanded="false"><span class="dot"></span><span class="pill-label">Comments</span></button></div>`;
  document.body.append(host);
  // ":order newest|oldest": newest replies first, with the reply box above them. The messages are rendered in visual order, so j/k and g/G follow what is on screen.
  const newestFirst = () => localStorage.getItem("preview-comments-order") === "newest";
  const syncOrder = () => {
    const thread = find(".thread"), form = find(".reply-form"), list = find(".thread-messages");
    thread.classList.toggle("newest", newestFirst());
    if (newestFirst()) list.before(form); else thread.append(form);
  };
  const pagePath = url => new URL(url).pathname.replace(/\.html$/, "").replace(/\/index$/, "/");
  // Shift+E / :tickets: an overlay with the site's ticket graph (/graph/tickets.json: lanes, nodes with x/y/w/h, edges). On a ticket page it shows that ticket and what it waits on or blocks; Shift+E, Esc or the close button closes it.
  const ticketsOverlay = document.createElement("section");
  ticketsOverlay.hidden = true;
  ticketsOverlay.style.cssText = "position:fixed;inset:3vh 3vw;z-index:9;display:flex;flex-direction:column;background:#14171c;border:1px solid #59616d;border-radius:12px;box-shadow:0 12px 48px #000a;color:#eee;font:13px system-ui";
  ticketsOverlay.innerHTML = '<div style="display:flex;gap:12px;align-items:center;padding:8px 14px;border-bottom:1px solid #3a404a"><b class="tk-title">Tickets</b><span class="tk-note" style="opacity:.6;flex:1"></span><button type="button" class="tk-mode" style="background:transparent;color:inherit;border:1px solid #59616d;border-radius:6px;padding:2px 10px;cursor:pointer"></button><button type="button" class="tk-all" style="background:transparent;color:inherit;border:1px solid #59616d;border-radius:6px;padding:2px 10px;cursor:pointer" hidden>All tickets</button><button type="button" class="tk-close" style="background:transparent;color:inherit;border:1px solid #59616d;border-radius:6px;padding:2px 10px;cursor:pointer">Close</button></div><div class="tk-body" style="flex:1;min-height:0;position:relative"></div>';
  const layerStyle = document.createElement("style");
  layerStyle.textContent = ".mesh-panel:not(.peek){z-index:4}";
  shadow.append(layerStyle, ticketsOverlay);
  const SVGNS = "http://www.w3.org/2000/svg";
  let view = "open", viewStem = "", ticketData = null;
  const closeTickets = () => { ticketsOverlay.hidden = true; };
  const drawTickets = (graph, stem) => {
    const openView = view === "open";
    const body = ticketsOverlay.querySelector(".tk-body");
    const nodes = graph.nodes, edges = graph.edges;
    let shown = nodes, shownEdges = edges, note = "";
    const own = new Set(view === "tests" ? nodes.filter(n => n.parent === stem).map(n => n.id) : []);
    let ticketView = false;
    if (view === "ticket") {
      const near = new Set([stem]);
      edges.forEach(e => { if (e.target === stem) near.add(e.source); if (e.source === stem) near.add(e.target); });
      shown = nodes.filter(n => near.has(n.id));
      shownEdges = edges.filter(e => near.has(e.source) && near.has(e.target));
      note = stem + " and the tickets it waits on or blocks" + (shownEdges.length ? "" : "; it has no ticket dependencies");
      ticketView = true;
    } else if (own.size) {
      const near = new Set(own);
      edges.forEach(e => { if (own.has(e.target)) near.add(e.source); if (own.has(e.source)) near.add(e.target); });
      const lanes = new Set(nodes.filter(n => near.has(n.id)).map(n => n.parent));
      shown = nodes.filter(n => near.has(n.id) || lanes.has(n.id));
      shownEdges = edges.filter(e => near.has(e.source) && near.has(e.target));
      note = stem + " and the tests it waits on or blocks";
    } else if (stem && view === "tests") {
      ticketsOverlay.querySelector(".tk-note").textContent = "";
      ticketsOverlay.querySelector(".tk-all").hidden = false;
      ticketsOverlay.querySelector(".tk-body").textContent = "No open tests for " + stem + ".";
      ticketsOverlay.querySelector(".tk-body").style.cssText += ";display:grid;place-items:center;font-size:15px;opacity:.8";
      return;
    } else note = openView ? "open tickets (todo, planned, running, review)" + (edges.length ? "" : "; none depends on another yet") : "red outline: blocked by a test that is not done; arrows run from a test to the test that waits on it";
    ticketsOverlay.querySelector(".tk-note").textContent = note;
    ticketsOverlay.querySelector(".tk-all").hidden = view === "open" || (view === "tests" && !stem);
    ticketsOverlay.querySelector(".tk-all").textContent = "All open tickets";
    const mode = ticketsOverlay.querySelector(".tk-mode");
    mode.hidden = !(ticketView || own.size || view === "open" || (view === "tests" && !stem));
    mode.textContent = ticketView ? "Tests of this ticket" : view === "open" ? "All tests" : "Open tickets";
    const by = new Map(shown.map(n => [n.id, n]));
    const svg = document.createElementNS(SVGNS, "svg");
    svg.style.cssText = "width:100%;height:100%;display:block;cursor:grab";
    const add = (parent, tag, attrs, text) => { const el = document.createElementNS(SVGNS, tag); Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v)); if (text != null) el.textContent = text; parent.append(el); return el; };
    const defs = add(svg, "defs", {});
    const marker = add(defs, "marker", { id: "tk-arrow", viewBox: "0 0 10 10", refX: "9", refY: "5", markerWidth: "8", markerHeight: "8", orient: "auto-start-reverse" });
    add(marker, "path", { d: "M0 0L10 5L0 10z", fill: "#94a3b8" });
    const world = add(svg, "g", {});
    shown.filter(n => n.kind === "lane").forEach(n => {
      add(world, "rect", { x: n.x, y: n.y, width: n.w, height: n.h, rx: 14, fill: n.fill, stroke: n.stroke, "stroke-width": 2 });
      add(world, "text", { x: n.x + 16, y: n.y + 28, fill: n.font, "font-size": 20, "font-weight": 700, "font-family": "system-ui" }, n.title);
    });
    shownEdges.forEach(e => {
      const s = by.get(e.source), t = by.get(e.target);
      if (!s || !t) return;
      const sc = [s.x + s.w / 2, s.y + s.h / 2], tc = [t.x + t.w / 2, t.y + t.h / 2];
      const edge = (n, from, to) => {
        const dx = to[0] - from[0], dy = to[1] - from[1];
        const k = Math.min(dx ? n.w / 2 / Math.abs(dx) : Infinity, dy ? n.h / 2 / Math.abs(dy) : Infinity);
        return [from[0] + dx * k, from[1] + dy * k];
      };
      const [x1, y1] = edge(s, sc, tc), [x2, y2] = edge(t, tc, sc);
      add(world, "line", { x1, y1, x2, y2, stroke: e.color || "#94a3b8", "stroke-width": 2.5, "marker-end": "url(#tk-arrow)", ...(e.dashed ? { "stroke-dasharray": "8 6" } : {}) });
    });
    shown.filter(n => n.kind !== "lane").forEach(n => {
      add(world, "rect", { x: n.x, y: n.y, width: n.w, height: n.h, rx: 10, fill: n.fill, stroke: n.stroke, "stroke-width": 3 });
      add(world, "text", { x: n.x + 14, y: n.y + 30, fill: n.font, "font-size": 20, "font-weight": 700, "font-family": "system-ui" }, n.title);
      const lines = String(n.body || "").split("\n").flatMap(line => line.match(/.{1,30}(\s|$)/g) || [line]).slice(0, 4);
      lines.forEach((line, i) => add(world, "text", { x: n.x + 14, y: n.y + 56 + i * 22, fill: n.font, "font-size": 16, opacity: i ? .8 : 1, "font-family": "system-ui" }, line.trim()));
    });
    body.replaceChildren(svg);
    const box = world.getBBox(), pad = 40;
    let vb = [box.x - pad, box.y - pad, box.width + 2 * pad, box.height + 2 * pad];
    const apply = () => svg.setAttribute("viewBox", vb.join(" "));
    apply();
    svg.addEventListener("wheel", event => {
      event.preventDefault();
      const rect = svg.getBoundingClientRect(), f = event.deltaY > 0 ? 1.15 : 1 / 1.15;
      const px = vb[0] + vb[2] * (event.clientX - rect.left) / rect.width, py = vb[1] + vb[3] * (event.clientY - rect.top) / rect.height;
      vb = [px - (px - vb[0]) * f, py - (py - vb[1]) * f, vb[2] * f, vb[3] * f];
      apply();
    }, { passive: false });
    svg.addEventListener("pointerdown", event => {
      const rect = svg.getBoundingClientRect(), start = [event.clientX, event.clientY], from = vb.slice();
      svg.setPointerCapture(event.pointerId);
      const move = m => { vb = [from[0] - (m.clientX - start[0]) * from[2] / rect.width, from[1] - (m.clientY - start[1]) * from[3] / rect.height, from[2], from[3]]; apply(); };
      svg.addEventListener("pointermove", move);
      svg.addEventListener("pointerup", () => svg.removeEventListener("pointermove", move), { once: true });
    });
  };
  const showTickets = async (nextView, stem) => {
    view = nextView; viewStem = stem;
    ticketsOverlay.hidden = false;
    const body = ticketsOverlay.querySelector(".tk-body");
    body.style.display = ""; body.style.placeItems = ""; body.style.fontSize = ""; body.style.opacity = "";
    body.textContent = "Loading...";
    try {
      let res = view !== "tests" ? await fetch("/graph/tickets-open.json") : null;
      if (!res?.ok) { view = "tests"; res = await fetch("/graph/tickets.json"); }
      ticketData = await res.json();
      if (view === "ticket" && !ticketData.nodes.some(n => n.id === stem)) { view = "tests"; ticketData = await (await fetch("/graph/tickets.json")).json(); }
      drawTickets(ticketData, stem);
    } catch (error) { console.error("ticket graph", error); body.textContent = "The ticket graph (/graph/tickets-open.json, /graph/tickets.json) could not be loaded."; }
  };
  ticketsOverlay.querySelector(".tk-mode").addEventListener("click", () => {
    if (view === "ticket") showTickets("tests", viewStem);
    else if (view === "open") showTickets("tests", "");
    else showTickets("open", "");
  });
  ticketsOverlay.querySelector(".tk-all").addEventListener("click", () => showTickets("open", ""));
  ticketsOverlay.querySelector(".tk-close").addEventListener("click", closeTickets);
  // Shift+E: this ticket's dependencies on other tickets (open tickets elsewhere); Shift+O: all open tickets.
  const currentTicket = () => pagePath(location.href).match(/^\/experiments\/([^/]+)$/)?.[1] || "";
  const openTickets = all => {
    if (!ticketsOverlay.hidden) return closeTickets();
    const stem = all ? "" : currentTicket();
    showTickets(stem ? "ticket" : "open", stem);
  };
  document.addEventListener("keydown", event => { if (event.key === "Escape" && !ticketsOverlay.hidden) { closeTickets(); event.stopPropagation(); } }, true);
  const find = selector => shadow.querySelector(selector);
  // Calm mode (":calm"): ADR ignores keys, clicks and selections and hides its marks, so a page with its own controls (a console) is left alone.
  // Per page, or for the whole site with ":calm site". Only ":" still works. Registered first, so the later document listeners never see the event.
  let autopilotActive = false;
  const CALM_KEY = "preview-comments-calm";
  const calmList = () => { try { return JSON.parse(localStorage.getItem(CALM_KEY) || "[]"); } catch { return []; } };
  const calmPath = () => location.pathname.replace(/\.html$/, "").replace(/\/index$/, "/");
  const isCalm = () => calmList().some(entry => entry === "*" || entry === calmPath());
  const CALM_TYPES = ["keydown", "mouseup", "dblclick", "selectionchange", "focusin"];
  // ADR's own handlers go through here: in calm mode they skip the event, which keeps travelling to the page's own handlers (also on window).
  const docOn = (type, fn, options) => document.addEventListener(type, CALM_TYPES.includes(type) ? event => {
    if (isCalm() && !event.composedPath().includes(host) &&
      !(type === "keydown" && event.key === ":" && !event.ctrlKey && !event.metaKey && !event.altKey && !event.target.closest?.("input,textarea,select,[contenteditable]"))) return;
    return fn(event);
  } : fn, options);
  let calmShown = false;
  const syncCalm = () => {
    const now = isCalm();
    if (now === calmShown) return;
    calmShown = now;
    host.classList.toggle("calm", now);
    modeLabel();
    if (!now) applyMarks();
  };
  setInterval(syncCalm, 500);
  const panel = find(".panel");
  const textarea = find("textarea");
  const toggle = find(".toggle");
  const status = find(".status");
  const contextual = find(".contextual");
  let offeredTarget;
  let offeredAnchor;
  let targetAnchor;
  let target;
  let selecting = false;
  let draftId;
  let noteRequested = false;
  // Sends wait in the agent's queue by default; the ⚠ box or Ctrl+Shift+Enter interrupts instead.
  let interruptRequested = false;
  const takeQueued = box => { const interrupt = interruptRequested || box.checked; interruptRequested = false; box.checked = false; return !interrupt; };
  let submittedText;
  let sessionId;
  let statusTimer;
  const history = find(".history");
  const replyInput = find("#thread-reply");
  const replyDrafts = new Map();
  // Unsent text survives a refresh or a server restart: a small ring buffer in localStorage, newest 30 drafts, dropped after 3 days.
  const DRAFT_KEY = "adr-drafts", DRAFT_MAX = 30, DRAFT_DAYS = 3;
  const draftStore = () => {
    try {
      const all = JSON.parse(localStorage.getItem(DRAFT_KEY) || "{}");
      return Object.fromEntries(Object.entries(all).filter(([, draft]) => draft.text?.trim() && Date.now() - draft.at < DRAFT_DAYS * 864e5));
    } catch { return {}; }
  };
  const keepDraft = (key, text) => {
    const all = draftStore();
    if (text.trim()) all[key] = { text, at: Date.now() }; else delete all[key];
    const newest = Object.entries(all).sort((a, b) => b[1].at - a[1].at).slice(0, DRAFT_MAX);
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(Object.fromEntries(newest))); } catch { /* storage full or off */ }
  };
  const pageDraftKey = () => "page:" + location.pathname;
  for (const [key, draft] of Object.entries(draftStore())) if (key.startsWith("reply:")) replyDrafts.set(key.slice(6), { text: draft.text });
  let historyComments = [];
  let historyRevision = -1;
  let serverSeenInit = false;
  let selectedThread;
  let historyFilter = "page";
  let pendingFocus;
  const FILTERS = [["page", "This page"], ["pagehist", "Page history"], ["unresolved", "Open"], ["resolved", "Resolved"], ["all", "All"]];
  // Highlights and notes carry no resolve state and stay out of triage.
  const isNote = comment => Boolean(comment.note || comment.highlight && !comment.comment);
  let historyTimer;
  let historySaving = false;
  const vimButton = find(".vim-mode");
  const caret = find(".vim-caret");
  let vimEnabled = localStorage.getItem("preview-comments-vim") !== "off";
  const KM = window.__adrKeymap;
  const keyIs = (event, spec) => {
    const m = /^((?:[ACS]-)*)(.+)$/.exec(spec || "");
    if (!m) return false;
    const mods = m[1];
    return event.key === m[2] && event.altKey === mods.includes("A-") && event.ctrlKey === mods.includes("C-");
  };
  // Alt+hjkl resizes the open panel; sizes persist across reloads.
  const sizes = JSON.parse(localStorage.getItem("preview-comments-size") || "{}");
  const applySizes = () => {
    if (sizes.w) document.documentElement.style.setProperty("--pw", sizes.w + "px");
    if (sizes.h) document.documentElement.style.setProperty("--ph", sizes.h + "px");
  };
  applySizes();
  // Every floating window is listed once: [element, offset key, sized by --pw/--ph]. Dragging, Alt+Shift+hjkl moves and Alt+hjkl resizes all read this list.
  const floatPanels = () => [[panel, "comment", true], [history, "history", true], [find(".mesh-panel"), "team", true], [whatsPanel, "whats"], [helpPanel, "help"], [sourcePanel, "source", true]];
  const openFloat = () => floatPanels().find(([node]) => node && !node.hidden);
  function resizeKey(event) {
    const r = KM.resize, step = r.step;
    const open = (openFloat()?.[2] ? openFloat()[0] : undefined) || (!pop.hidden ? pop : undefined);
    const change = keyIs(event, r.wider) ? ["w", step] : keyIs(event, r.narrower) ? ["w", -step]
      : keyIs(event, r.taller) ? ["h", step] : keyIs(event, r.shorter) ? ["h", -step] : null;
    if (!open || !change) return false;
    const [axis, delta] = change;
    const now = axis === "w" ? open.offsetWidth * uiScale() : open.offsetHeight * uiScale();
    sizes[axis] = Math.round(Math.max(axis === "w" ? 320 : 160, Math.min(axis === "w" ? innerWidth - 48 : innerHeight - 80, (sizes[axis] || now) + delta)));
    localStorage.setItem("preview-comments-size", JSON.stringify(sizes));
    applySizes();
    return true;
  }
  // Floating panels are dragged by their header (the comment panel by its top strip); the offset persists per panel. Double-click the header to put it back.
  const OFFSETS = "preview-comments-offsets";
  const offsets = JSON.parse(localStorage.getItem(OFFSETS) || "{}");
  function makeDraggable(el, key) {
    const handle = el.querySelector(".history-head") || el;
    handle.classList.add("drag-handle");
    const place = () => { const o = offsets[key]; el.style.translate = o ? `${o.x}px ${o.y}px` : ""; };
    place();
    handle.addEventListener("dblclick", event => { if (event.target.closest("button, input, textarea, select, a")) return; delete offsets[key]; localStorage.setItem(OFFSETS, JSON.stringify(offsets)); place(); });
    handle.addEventListener("pointerdown", event => {
      if (event.button !== 0 || event.target.closest("button, input, textarea, select, a")) return;
      if (handle === el && event.clientY - el.getBoundingClientRect().top > 44) return;
      const start = { x: event.clientX, y: event.clientY, ox: offsets[key]?.x ?? 0, oy: offsets[key]?.y ?? 0 };
      handle.setPointerCapture(event.pointerId);
      const move = e => { const k = uiScale(); offsets[key] = { x: Math.round(start.ox + (e.clientX - start.x) / k), y: Math.round(start.oy + (e.clientY - start.y) / k) }; place(); };
      const stop = () => { handle.removeEventListener("pointermove", move); handle.removeEventListener("pointerup", stop); handle.removeEventListener("pointercancel", stop); localStorage.setItem(OFFSETS, JSON.stringify(offsets)); };
      handle.addEventListener("pointermove", move); handle.addEventListener("pointerup", stop); handle.addEventListener("pointercancel", stop);
      event.preventDefault();
    });
  }
  // Alt+Shift+hjkl moves the open panel by the same step; the offset persists like a drag.
  function moveKey(event) {
    const dir = { KeyH: [-1, 0], KeyL: [1, 0], KeyJ: [0, 1], KeyK: [0, -1] }[event.code];
    if (!dir || !event.shiftKey || !event.altKey || event.ctrlKey || event.metaKey) return false;
    const found = openFloat();
    if (!found) return false;
    const [el, key] = found, step = KM.resize.step;
    offsets[key] = { x: (offsets[key]?.x ?? 0) + dir[0] * step, y: (offsets[key]?.y ?? 0) + dir[1] * step };
    el.style.translate = `${offsets[key].x}px ${offsets[key].y}px`;
    localStorage.setItem(OFFSETS, JSON.stringify(offsets));
    return true;
  }
  let visual = false;
  // Normal mode scrolls the page smoothly; `i` (or `v`) enters caret mode where motions move the caret.
  let caretMode = false;
  let scrollDir = 0, scrollFrame, scrollLast;
  function scrollTick(now) {
    scrollBy(0, scrollDir * 1.4 * Math.min(now - scrollLast, 50));
    scrollLast = now;
    scrollFrame = scrollDir ? requestAnimationFrame(scrollTick) : undefined;
  }
  function holdScroll(dir) {
    scrollDir = dir;
    if (!dir || scrollFrame) return;
    scrollLast = performance.now();
    scrollFrame = requestAnimationFrame(scrollTick);
  }
  addEventListener("keyup", event => { if (scrollDir && (event.key === "j" || event.key === "k")) holdScroll(0); });
  addEventListener("blur", () => holdScroll(0));
  let prefix;
  let prefixTimer;
  let externalMode; // set by pages that run their own modal keys (e.g. the graph)
  docOn("preview-comment-mode", event => { externalMode = event.detail?.mode; modeLabel(); });

  function modeLabel() {
    const mode = calmShown ? "CALM" : !vimEnabled ? "OFF" : !history.hidden ? "HISTORY" : !panel.hidden ? "COMMENT" : externalMode || (visual ? "VISUAL" : caretMode ? "CARET" : "NORMAL");
    vimButton.textContent = "Vim";
    const bar = find(".statusbar");
    bar.hidden = !vimEnabled && !find(".agent-status")?.classList.contains("blocked");
    find(".sb-hint").textContent = !history.hidden ? (selectedThread
      ? "j/k scroll messages · J/K next/prev thread · q reply to message · p read · r resolve · i reply · o page · h back · Esc"
      : "j/k move · l open · o go to page · r resolve · [ ] tabs · P page H page history O open · R resolved · A all · Esc") : visual ? "c comment · Esc cancel · hjkl extend" : caretMode ? `hjklwb move caret · ${KM.page.visual} select · V paragraph · ${KM.page.comment} comment · Esc scroll mode` : `j/k scroll · i caret · ${KM.page.visual} select text · ${KM.page.comment} comment · ${KM.leader}${KM.leaderKeys.history} threads · ] next awaiting · : commands · :help`;
    find(".sb-mode").textContent = `-- ${mode}${prefix ? " " + prefix : ""}${autopilotActive ? " · AUTOPILOT" : ""} --`;
    vimButton.setAttribute("aria-pressed", String(vimEnabled));
  }
  const cmdbar = find(".cmdbar"), cmdinput = find(".cmdinput");
  // ":man" / ":help": a page's own man page (front matter `man:`, served by /man) comes first, above the global sections.
  let pageManLines = [], pageManPath = null;
  const loadPageMan = async () => {
    const path = pagePath(location.href);
    if (path === pageManPath && !helpPanel.hidden) return;
    try { pageManLines = (await api("man?page=" + encodeURIComponent(path))).lines || []; } catch { pageManLines = []; }
    if (pageManPath !== path || helpPanel.hidden) helpIndex = 0;
    pageManPath = path;
  };
  const helpTabs = () => [
    ...(pageManLines.length ? [["This page", pageManLines]] : []),
    ["Page", [
      `j/k scroll smoothly · i caret mode (h/j/k/l/w/b/0/$ move, Esc leaves)`,
      `${KM.page.visual} select · V paragraph · ${KM.page.comment} comment (page if nothing selected)`,
      `] / [ next / previous thread awaiting you (across pages)`,
      `${KM.page.edit} edit the markdown around the caret in a float (8 lines each way; Esc then :w saves, :q closes, Ctrl+Enter saves) · ${KM.page.region} region screenshot · ${KM.leader}${KM.leaderKeys.history} history · ${KM.leader}${KM.leaderKeys.chat} session chat`,
      `${KM.resize.narrower}/${KM.resize.wider}/${KM.resize.shorter}/${KM.resize.taller} resize panel · t page tree`,
    ]],
    ["History", [
      "j/k move · l or Enter open · r resolve · p read aloud · o go to page · g/G ends",
      "Tabs: [ ] switch · P this page · H page history · O open (not resolved by you) · R resolved · A all threads, last active first",
      "f toggles the history panel full screen · In a thread: j/k messages · J/K next/previous thread · r resolve · p read aloud (p pause · < > skip) · q reply to a message or selection · u jump to the quoted message · i reply · n new child thread · s attach region · h back",
    ]],
    ["Graph", [
      ":present (or ▶ Present on a graph) shows a DocGraph full screen, one node at a time",
      "→/← or l/h follow the story (solid edges) · ↓/↑ or j/k go into / out of a drill-down (dashed edges) · gg/G first/last · Enter preview link · o open page · Esc exit",
      "`c` comments on the slide in presentation mode. Click a graph to enter it: hjkl pan, + - 0 zoom, v select nodes, i edit, : commands (:present :fit :w :help), Esc back to the page",
    ]],
    ["Text fields", [
      "Esc or jk → normal mode (h j k l w b e 0 ^ $ gg G · x dd D cc cw yy p P u Ctrl-r · i a I A o O · v V then y d c)",
      "Esc or jk again leaves the field",
    ]],
    ["Export", [
      ":export downloads this page for offline use: one .html, or a .zip when videos or large files are included. The Export button does the same.",
      ":export single makes one self-contained .html file (images and videos inlined, so it can be large). Open it directly in a browser; type : and then present for the presenter.",
      ":export compress is :export single with videos re-encoded smaller (lossy, ffmpeg; originals are untouched).",
      "Several pages: open the tree (t; a blue dot marks pages changed since your last visit, and links to them inside a page get the same dot), press v for select mode, Space/x ticks a page, X adds descendants, a/A all/none, e exports a .zip with working links between pages.",
      "From a terminal: npm run export -- doc.md --page /p --out deck.html [--single] [--compress] [--zip]",
    ]],
    ["Search & commands", [
      "/ or :grep [-d N] [-u N] [-s] [-p|-c] <regex> searches pages and threads (no flag: all pages; -d 0: this page; -d N: N levels below; -u N: N ancestors; -1 = all)",
      "Commands: :set :help [section] :man :history :threads :chat :comment :tree :new :present :export [single|compress] :read [stop] :figure :restart :grep :vim off|on :order newest|oldest :calm [site|off] :autopilot HOURS [brief]|off :published URL|off :keys",
      ":autopilot 8 finish the join runs: for that many hours ADR sends no nudges and every note to an agent says to keep working, post one finish report and not wait for votes or resolves. The brief goes to everyone. The Autopilot button in the history header does the same; :autopilot off ends it.",
      ":calm silences ADR on this page (:calm site: every page; :calm off restores): no shortcuts, comment popups, screenshots or marks, so a page with its own controls is left alone. Only : still works; the status bar shows CALM.",
      ":threads opens the threads about this page: those started on it and those whose text links to it. In the What's new list (n), 💬 N counts them and t opens the page with them.",
      "Keys are configured in ~/.config/agent-doc-review/keymap.json",
    ]],
  ];
  let helpIndex = 0;
  const helpPanel = find(".help-panel");
  async function showHelp(index = helpIndex) {
    await loadPageMan();
    const tabs = helpTabs();
    helpIndex = (index + tabs.length) % tabs.length;
    find(".help-panel .help-tabs").replaceChildren(...tabs.map(([name], i) => {
      const b = document.createElement("button");
      b.type = "button"; b.role = "tab"; b.textContent = name; b.setAttribute("aria-selected", String(i === helpIndex));
      b.addEventListener("click", () => showHelp(i));
      return b;
    }));
    find(".help-body").textContent = tabs[helpIndex][1].join("\n\n");
    helpPanel.hidden = false;
  }
  find(".help-close").addEventListener("click", () => { helpPanel.hidden = true; });
  // ":set": a vim-navigable list of the preferences kept in this browser; changes apply at once.
  const setPanel = find(".set-panel");
  const pref = (key, fallback) => localStorage.getItem(key) ?? fallback;
  // Enter sends; Shift+Enter and Alt+Enter are a new line; Ctrl/Cmd+Enter still sends (with Shift it interrupts). An open @ picker takes Enter first.
  const sendKey = event => event.key === "Enter" && !event.isComposing && !event.defaultPrevented && (event.ctrlKey || event.metaKey || !event.shiftKey);
  // Alt+Enter is also a new line; browsers insert nothing for it by themselves.
  const softBreak = event => {
    if (event.key !== "Enter" || !event.altKey || event.ctrlKey || event.metaKey || event.isComposing || !event.target.matches?.("textarea")) return false;
    event.preventDefault();
    document.execCommand("insertText", false, "\n");
    return true;
  };
  const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
  const percent = (key, lo, hi, step, apply) => ({
    value: () => `${pref(key, 100)}%`,
    change: dir => { localStorage.setItem(key, clamp(Number(pref(key, 100)) + dir * step, lo, hi)); apply(); },
    reset: () => { localStorage.removeItem(key); apply(); },
  });
  const flag = (get, set) => ({ value: () => get() ? "on" : "off", change: () => set(!get()), reset: () => set(false) });
  const applySiteFont = () => {
    let style = document.getElementById("adr-site-font");
    const size = Number(pref("preview-comments-site-font", 100));
    if (size === 100) return style?.remove(), placeBubbles();
    if (!style) { style = document.createElement("style"); style.id = "adr-site-font"; document.head.append(style); }
    style.textContent = `.vp-doc{font-size:${(16 * size / 100).toFixed(1)}px}.vp-doc :is(p,li,td,th,blockquote,dd,dt,summary){font-size:inherit}`;
    placeBubbles();
  };
  const settingRows = [
    { label: "Site font size", hint: "page text, 70–160%", ...percent("preview-comments-site-font", 70, 160, 5, applySiteFont) },
    { label: "Review UI size", hint: "panels and bubbles, 80–150%", ...percent("preview-comments-ui-size", 80, 150, 10, () => applyScale()) },
    { label: "Newest replies first", hint: "thread order", ...flag(newestFirst, on => { localStorage.setItem("preview-comments-order", on ? "newest" : "oldest"); if (selectedThread) renderHistory(); }) },
    { label: "Vim keys", hint: "hjkl and friends on the page", ...flag(() => vimEnabled, on => { if (on !== vimEnabled) vimButton.click(); }) },
    { label: "Threads full screen", hint: "open threads full screen", ...flag(() => localStorage.getItem("preview-comments-full") === "1", on => { localStorage.setItem("preview-comments-full", on ? "1" : "0"); history.classList.toggle("full", on); }) },
    { label: "Read aloud", hint: "auto-start the speech server", value: () => settings.tts === false ? "off" : "on", change: () => api("settings", { tts: settings.tts === false }).then(v => { settings = v; showSettings(); }).catch(e => message(e.message, true)), reset: () => api("settings", { tts: true }).then(v => { settings = v; showSettings(); }).catch(e => message(e.message, true)) },
  ];
  let setIndex = 0;
  function showSettings(index = setIndex) {
    setIndex = (index + settingRows.length) % settingRows.length;
    find(".set-list").replaceChildren(...settingRows.map((row, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.role = "option"; b.className = `set-row${i === setIndex ? " on" : ""}`; b.setAttribute("aria-selected", String(i === setIndex));
      const name = document.createElement("span"), value = document.createElement("span");
      name.innerHTML = "<b></b><small></small>"; name.firstChild.textContent = row.label; name.lastChild.textContent = row.hint;
      value.textContent = row.value();
      b.append(name, value);
      b.addEventListener("click", () => { setIndex = i; row.change(1); showSettings(); });
      return b;
    }));
    setPanel.hidden = false;
  }
  find(".set-close").addEventListener("click", () => { setPanel.hidden = true; });
  docOn("keydown", event => {
    if (setPanel.hidden || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    const k = event.key, row = settingRows[setIndex];
    if (k === "Escape" || k === "q") setPanel.hidden = true;
    else if (k === "j" || k === "ArrowDown") showSettings(setIndex + 1);
    else if (k === "k" || k === "ArrowUp") showSettings(setIndex - 1);
    else if (k === "l" || k === "ArrowRight" || k === "Enter" || k === " ") { row.change(1); showSettings(); }
    else if (k === "h" || k === "ArrowLeft") { row.change(-1); showSettings(); }
    else if (k === "0") { row.reset(); showSettings(); }
    else return;
    event.preventDefault(); event.stopImmediatePropagation();
  }, true);
  docOn("keydown", event => {
    if (helpPanel.hidden || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    const next = ["]", "l", "ArrowRight", "Tab"].includes(event.key), prev = ["[", "h", "ArrowLeft"].includes(event.key);
    if (event.key === "Escape") helpPanel.hidden = true;
    else if (next || prev) showHelp(helpIndex + (next ? 1 : -1));
    else return;
    event.preventDefault(); event.stopImmediatePropagation();
  }, true);
  const commands = {
    help: arg => showHelp(arg ? Math.max(0, helpTabs().findIndex(([name]) => name.toLowerCase().startsWith(arg.toLowerCase()))) : undefined), man: arg => commands.help(arg),
    keys: () => message(JSON.stringify(KM.resize) + "\n" + JSON.stringify(KM.leaderKeys)),
    history: () => openHistory(), chat: () => open(sessionTarget()),
    comment: () => commentSelection(),
    present: () => document.dispatchEvent(new CustomEvent("adr-present")),
    tree: () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "t", bubbles: true })),
    settings: () => loadSettings().then(() => showSettings(0)), set: () => loadSettings().then(() => showSettings(0)),
    mesh: () => openMesh(),
    tickets: () => openTickets(false),
    "tickets-all": () => openTickets(true),
    labels: async () => {
      try {
        const text = await (await fetch("/__preview_comments/labels", { headers: { "X-Preview-Comment": "1" } })).text();
        const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([text], { type: "application/x-ndjson" })), download: "adr-labels.jsonl" });
        link.click(); URL.revokeObjectURL(link.href);
        message(`Exported ${text.split("\n").filter(Boolean).length} comments as labels (adr-labels.jsonl)`);
      } catch (e) { message(e.message, true); }
    },
    me: arg => {
      if (!arg) return message(localStorage.getItem("adr-person") ? `You are ${localStorage.getItem("adr-person")} (your highlights are ${agentLook(localStorage.getItem("adr-person")).icon} in your own colour). :me off clears it` : "No name set. :me NAME colours your new highlights and comments by name");
      if (arg === "off") { localStorage.removeItem("adr-person"); return message("Name cleared; highlights use the colour you pick"); }
      if (!/^[\w .-]{1,40}$/.test(arg)) return message("Name: up to 40 letters, digits, space, . _ -", true);
      localStorage.setItem("adr-person", arg); message(`You are ${arg} ${agentLook(arg).icon}`);
    },
    read: arg => {
      if (arg === "stop") { stopReading(); return message("Stopped reading"); }
      const thread = currentThread();
      const threads = thread ? [thread] : [...find(".thread-list").children].map(card => historyComments.find(c => c.id === card.dataset.commentId)).filter(Boolean);
      if (!threads.length) return message("Open history (-h) or a thread first, then :read.", true);
      readThreads(threads);
    },
    owner: name => name ? api("settings", { owner: name }).then(v => { settings = v; message("Owner: " + name); }).catch(e => message(e.message, true)) : message("Usage: :owner NAME (this preview's agent)", true),
    team: (_first, line = "") => api("settings", { team: line.trim().split(/[\s,]+/).filter(Boolean) }).then(v => { settings = v; message("Team: " + (v.team.join(", ") || "(none)")); }).catch(e => message(e.message, true)),
    order: arg => {
      if (arg !== "newest" && arg !== "oldest") return message(`Thread order: ${newestFirst() ? "newest" : "oldest"} first. Usage: :order newest|oldest`, !arg ? false : true);
      localStorage.setItem("preview-comments-order", arg);
      if (selectedThread) renderHistory();
      message(arg === "newest" ? "Newest replies first, reply box on top." : "Oldest replies first, reply box at the bottom.");
    },
    calm: arg => {
      const here = calmPath(), list = calmList();
      const site = arg === "site", on = arg === "off" ? false : arg === "on" || site ? true : !isCalm();
      const next = list.filter(entry => entry !== (site ? "*" : here) && !(arg === "off" && entry === "*"));
      if (on) next.push(site ? "*" : here);
      localStorage.setItem(CALM_KEY, JSON.stringify(next));
      syncCalm();
      message(on ? `Calm: ADR is quiet ${site ? "on every page" : "on this page"}; only ":" works. ":calm off" restores it.` : "Calm off: comments and keys are back.");
    },
    published: arg => {
      const off = /^(off|none)$/i.test(arg || "");
      if (!arg) return message(settings.published ? "Published site: " + settings.published : "No published site set. Usage: :published URL | off", !settings.published);
      return api("settings", { published: off ? null : arg.trim() }).then(v => { settings = v; showPublished(); message(off ? "Published link removed" : "Published site: " + v.published); }).catch(e => message(e.message, true));
    },
    tts: arg => ["on", "off"].includes(arg) ? api("settings", { tts: arg === "on" }).then(v => { settings = v; message("Read aloud auto-start: " + arg); }).catch(e => message(e.message, true)) : message("Read-aloud auto-start is " + (settings.tts === false ? "off" : "on") + ". Usage: :tts on|off", true),
    autopilot: (_first, line = "") => setAutopilot(line),
    default: arg => ["owner", "last"].includes(arg) ? api("settings", { default: arg }).then(v => { settings = v; message("Default recipients: " + arg); }).catch(e => message(e.message, true)) : message("Usage: :default owner|last", true),
    vim: arg => { if ((arg === "off") === vimEnabled) vimButton.click(); },
  };
  let exporting = false;
  // pages: site paths to export; default is the current page. Polls the server job and shows a progress bar.
  async function exportPage(pages = [pagePath(location.href)], mode = "") {
    if (exporting) return message("An export is already running.", true);
    exporting = true;
    const bar = (done, total) => "█".repeat(Math.round(10 * done / total)).padEnd(10, "░");
    try {
      message(`Exporting ${pages.length} page${pages.length > 1 ? "s" : ""}… starting`);
      const started = await fetch("/__adr/export/start?" + pages.map(page => "page=" + encodeURIComponent(page)).join("&") + (mode === "single" ? "&single=1" : mode === "compress" ? "&compress=1" : ""));
      const { id, error } = await started.json();
      if (!id) throw new Error(error || "could not start");
      for (;;) {
        await new Promise(resolve => setTimeout(resolve, 400));
        const job = await (await fetch(`/__adr/export/status?id=${id}`)).json();
        if (job.error && job.state !== "failed") throw new Error(job.error);
        if (job.state === "failed") throw new Error(job.error);
        if (job.state === "done") {
          const link = document.createElement("a");
          link.href = `/__adr/export/file?id=${id}`;
          link.download = "";
          link.click();
          message(`Export ready ${bar(1, 1)} downloading${job.warnings?.length ? ` (${job.warnings.length} warning${job.warnings.length > 1 ? "s" : ""}: ${job.warnings[0]})` : ""}`);
          return;
        }
        message(`Exporting ${bar(job.done, job.total)} ${job.done}/${job.total} ${job.stage}`);
      }
    } catch (error) {
      message(`Export failed: ${error.message}`, true);
    } finally {
      exporting = false;
    }
  }
  docOn("adr-export", event => exportPage(event.detail?.pages?.length ? event.detail.pages : undefined));
  // :export (zip or page), :export single (one self-contained HTML file), :export compress (single, videos re-encoded smaller).
  commands.export = arg => {
    if (arg && !["single", "compress"].includes(arg)) return message("Usage: :export [single|compress]", true);
    exportPage(undefined, arg);
  };
  // :figure — click a graph, inline SVG, image or canvas; it downloads at print size (graphs 4x PNG, SVG as SVG).
  let picking = false;
  function saveBlob(blob, name) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  }
  async function figureBlob(node) {
    let graph = node;
    while (graph && !graph._cyreg?.cy) graph = graph.parentElement;
    if (graph) {
      const dark = document.documentElement.classList.contains("dark");
      if (graph._adrExportPng) return { blob: await graph._adrExportPng(4), ext: "png" };
      return { blob: graph._cyreg.cy.png({ output: "blob", full: true, scale: 4, bg: dark ? "#1b1b1f" : "#ffffff" }), ext: "png" };
    }
    const svg = node.closest("svg");
    if (svg && !svg.closest("mjx-container")) {
      const copy = svg.cloneNode(true);
      const box = svg.getBoundingClientRect();
      copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      if (!copy.getAttribute("viewBox")) copy.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
      copy.setAttribute("width", Math.round(box.width * 2));
      copy.setAttribute("height", Math.round(box.height * 2));
      return { blob: new Blob([new XMLSerializer().serializeToString(copy)], { type: "image/svg+xml" }), ext: "svg" };
    }
    const canvas = node.closest("canvas");
    if (canvas) return { blob: await new Promise(done => canvas.toBlob(done, "image/png")), ext: "png" };
    const image = node.closest("img");
    if (image) {
      const response = await fetch(image.currentSrc || image.src);
      const blob = await response.blob();
      return { blob, ext: (blob.type.split("/")[1] || "png").replace("svg+xml", "svg") };
    }
    return null;
  }
  function stopPicking() { picking = false; find(".figure-save").classList.remove("on"); document.body.style.cursor = ""; }
  async function pickFigure(event) {
    if (host.contains(event.target)) return;
    event.preventDefault();
    event.stopPropagation();
    stopPicking();
    try {
      const found = await figureBlob(event.target);
      if (!found) { message("That is not a graph, SVG, image or canvas", true); return; }
      saveBlob(await found.blob, `${pagePath(location.href).replace(/\W+/g, "-").replace(/^-|-$/g, "") || "page"}-figure.${found.ext}`);
      message(`Saved figure (${found.ext})`);
    } catch (error) { message(`Figure failed: ${error.message}`, true); }
  }
  function startFigure() {
    if (picking) { stopPicking(); message(""); return; }
    picking = true;
    find(".figure-save").classList.add("on");
    document.body.style.cursor = "crosshair";
    message("Click a graph, SVG, image or canvas to save it (Esc cancels)");
  }
  docOn("click", event => { if (picking) pickFigure(event); }, true);
  docOn("keydown", event => { if (picking && event.key === "Escape") { stopPicking(); message(""); } }, true);
  commands.figure = startFigure;
  // :restart — a server started with `adr` restarts itself; the page reloads once it answers again.
  commands.restart = async () => {
    try { await api("restart", {}); } catch (error) { message(error.message, true); return; }
    message("Restarting server…");
    const began = Date.now();
    let down = false;
    const timer = setInterval(async () => {
      try {
        const alive = (await fetch(location.href, { cache: "no-store" })).ok;
        if (alive && (down || Date.now() - began > 8000)) { clearInterval(timer); location.reload(); }
      } catch { down = true; }
      if (Date.now() - began > 40000) { clearInterval(timer); message("The server did not come back; check adr tui.", true); }
    }, 700);
  };
  find(".figure-save").addEventListener("click", startFigure);
  const grepPanel = find(".grep"), grepList = find(".grep-list");
  const closeGrep = () => { grepPanel.hidden = true; };
  // :grep [-d N] [-u N] [-s] <regex>. No depth flag searches every page; -d N searches this page plus N
  // levels below it (0 = this page only) and -u N adds N ancestors. Smart-case unless -s.
  async function grep(_first, line = "") {
    await loadAllHistory();
    const words = line.split(/\s+/).filter(Boolean);
    const query = new URLSearchParams();
    let scoped = false, only, meaning = false;
    while (words[0]?.startsWith("-") && words[0].length > 1) {
      const flag = words.shift();
      if (flag === "-m") meaning = true;
      else if (flag === "-s") query.set("case", "1");
      else if (flag === "-p" || flag === "-c") only = flag;
      else if (flag === "-d" || flag === "-u") {
        const n = Number(words.shift());
        if (!Number.isInteger(n) || n < -1) return message(`${flag} needs a whole number ≥ 0, or -1 for all`, true);
        query.set(flag === "-d" ? "down" : "up", String(n));
        scoped = true;
      } else return message(`Unknown flag ${flag} (use -d N, -u N, -s, -p pages only, -c comments only)`, true);
    }
    const pattern = words.join(" ");
    if (!pattern) return message("Usage: :grep [-d N] [-u N] [-s] [-p|-c] <regex>", true);
    if (meaning) return semantic(pattern);
    query.set("q", pattern);
    if (scoped) query.set("from", pagePath(location.href));
    message(`Searching “${pattern}”…`);
    const response = await fetch("/__adr/search?" + query);
    const result = await response.json();
    if (!response.ok) return message(`Bad pattern: ${result.error}`, true);
    const sensitive = query.get("case") === "1" || /[A-Z]/.test(pattern);
    const regex = new RegExp(pattern, sensitive ? "" : "i");
    const inScope = new Set(result.links);
    const threads = only === "-p" ? [] : historyComments.filter(c => !c.removed &&
      (c.kind === "session" ? !scoped : inScope.has(pagePath(c.url) === "/" ? "/" : pagePath(c.url)))).flatMap(c => {
      const texts = [c.comment, c.quote, ...c.replies.map(r => r.comment)].filter(Boolean);
      const found = texts.map(t => regex.exec(t)).find(Boolean);
      return found ? [{ thread: c, text: texts.find(t => regex.test(t)).replace(/\s+/g, " ").slice(0, 200), match: found[0] }] : [];
    });
    const pageHits = only === "-c" ? [] : result.hits;
    const total = pageHits.length + threads.length;
    message(`${total}${result.truncated ? "+" : ""} match${total === 1 ? "" : "es"} (${pageHits.length} in ${result.pages} page${result.pages === 1 ? "" : "s"}, ${threads.length} in threads)`);
    if (!total) return closeGrep();
    grepPanel.querySelector("header").textContent = `grep ${pattern} · ${total}${result.truncated ? "+ (first 200 page lines)" : ""} match${total === 1 ? "" : "es"} · j/k move · Enter open · Esc close`;
    const row = (label, hit, activate) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "grep-hit";
      const where = document.createElement("b");
      where.textContent = label;
      const text = document.createElement("span");
      const at = hit.text.indexOf(hit.match);
      if (at < 0) text.textContent = " " + hit.text;
      else {
        const mark = document.createElement("mark");
        mark.textContent = hit.match;
        text.append(" " + hit.text.slice(0, at), mark, hit.text.slice(at + hit.match.length));
      }
      button.append(where, text);
      button.addEventListener("click", () => { closeGrep(); activate(); });
      return button;
    };
    grepList.replaceChildren(
      ...pageHits.map(hit => row(`${hit.title}:${hit.line}`, hit, () => {
        sessionStorage.setItem("adr-find", JSON.stringify({ text: hit.match, sensitive, context: hit.text }));
        if (pagePath(new URL(hit.link, location.origin)) === pagePath(location.href)) findPending(); else location.assign(hit.link);
      })),
      ...threads.map(hit => row(`💬 ${hit.thread.kind === "session" ? "session" : hit.thread.section || pagePath(hit.thread.url)}${hit.thread.resolved ? " ✓" : ""}`, hit, () => goToThread(hit.thread))));
    grepPanel.hidden = false;
    grepList.firstElementChild.focus();
  }
  // :grep -m <words>: rank page paragraphs and comment threads by meaning (local embedding model, first use downloads it).
  async function semantic(words) {
    await loadAllHistory();
    message(`Searching by meaning “${words}” (the first search downloads a small model and can take a minute)…`);
    const threads = historyComments.filter(c => !c.removed).map(c => ({ id: c.id, url: pagePath(c.url), title: c.section || "", text: [c.comment, c.quote, ...c.replies.map(r => r.comment)].filter(Boolean).join(" ") }));
    let result;
    try {
      const response = await fetch("/__adr/semantic", { method: "POST", body: JSON.stringify({ query: words, threads }) });
      result = await response.json();
      if (!response.ok) return message(result.error, true);
    } catch (error) { return message(`Semantic search failed: ${error.message}`, true); }
    message(`${result.hits.length} closest of ${result.searched} passages`);
    grepPanel.querySelector("header").textContent = `meaning “${words}” · ${result.hits.length} closest · j/k move · Enter open · Esc close`;
    const rows = result.hits.map(hit => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "grep-hit";
      const where = document.createElement("b");
      where.textContent = hit.kind === "thread" ? `💬 ${hit.title || hit.link}` : `${hit.title}${hit.heading ? " › " + hit.heading : ""}`;
      const text = document.createElement("span");
      text.textContent = ` ${hit.score.toFixed(2)} ${hit.text.slice(0, 200)}`;
      button.append(where, text);
      button.addEventListener("click", () => {
        closeGrep();
        if (hit.kind === "thread") { const thread = historyComments.find(c => c.id === hit.id); if (thread) goToThread(thread); return; }
        sessionStorage.setItem("adr-find", JSON.stringify({ text: hit.text.slice(0, 40), sensitive: false, context: hit.text }));
        if (pagePath(new URL(hit.link, location.origin)) === pagePath(location.href)) findPending(); else location.assign(hit.link);
      });
      return button;
    });
    if (!rows.length) return closeGrep();
    grepList.replaceChildren(...rows);
    grepPanel.hidden = false;
    grepList.firstElementChild.focus();
  }
  function findPending() {
    const raw = sessionStorage.getItem("adr-find");
    if (!raw) return;
    sessionStorage.removeItem("adr-find");
    const { text, sensitive, context = "" } = JSON.parse(raw);
    // The match text (say "ADR") occurs all over a page; select the occurrence whose block shares the most words with the hit's source line.
    const words = [...new Set(context.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [])];
    const score = range => {
      const block = (range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement)?.closest("tr,p,li,h1,h2,h3,h4,h5,h6,pre,blockquote,dt,dd");
      const own = block?.textContent.toLowerCase() ?? "";
      return words.length ? words.filter(word => own.includes(word)).length / words.length : 0;
    };
    setTimeout(() => {
      const selection = getSelection();
      selection.removeAllRanges();
      const found = [];
      for (let i = 0; i < 300 && window.find(text, sensitive, false, true); i++) {
        const range = selection.getRangeAt(0).cloneRange();
        if (found.some(other => other.compareBoundaryPoints(Range.START_TO_START, range) === 0)) break;
        found.push(range);
      }
      if (!found.length) return;
      let best = found[0], top = score(best);
      for (const range of found) { const value = score(range); if (value > top) { best = range; top = value; } }
      selection.removeAllRanges();
      selection.addRange(best);
      (best.startContainer.nodeType === 1 ? best.startContainer : best.startContainer.parentElement)?.scrollIntoView({ block: "center" });
    }, 400);
  }
  grepPanel.addEventListener("keydown", event => {
    const hits = [...grepList.children], at = hits.indexOf(shadow.activeElement);
    const move = step => hits[Math.max(0, Math.min(hits.length - 1, at + step))]?.focus();
    if (event.key === "Enter") return event.stopPropagation();
    if (event.key === "Escape") closeGrep();
    else if (event.key === "j" || event.key === "ArrowDown") move(1);
    else if (event.key === "k" || event.key === "ArrowUp") move(-1);
    else if (event.key === "g") hits[0]?.focus();
    else if (event.key === "G") hits.at(-1)?.focus();
    else return;
    event.preventDefault();
    event.stopPropagation();
  });
  commands.grep = grep;
  commands.find = grep;
  findPending();
  function openCmdline(initial = "") { cmdbar.hidden = false; cmdinput.value = initial; cmdinput.focus(); }
  function closeCmdline() { cmdbar.hidden = true; cmdinput.blur(); }
  // Tab completes the command name; repeated Tab cycles through the matches (Shift+Tab backwards).
  let completion = null;
  cmdinput.addEventListener("input", () => { completion = null; });
  cmdinput.addEventListener("keydown", event => {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeCmdline(); return; }
    if (event.key !== "Tab") return;
    event.preventDefault();
    const typed = cmdinput.value.replace(/^:/, "");
    if (!completion) {
      if (/\s/.test(typed)) return;
      const matches = Object.keys(commands).filter(name => name.startsWith(typed)).sort();
      if (!matches.length) { message(`No command starts with '${typed}'`, true); return; }
      let common = matches[0];
      for (const name of matches) while (!name.startsWith(common)) common = common.slice(0, -1);
      completion = { matches, at: -1 };
      if (matches.length === 1) { cmdinput.value = matches[0] + " "; completion = null; return; }
      message(matches.map(name => ":" + name).join("  "));
      if (common.length > typed.length) { cmdinput.value = common; completion = null; return; }
    }
    const { matches } = completion;
    completion.at = (completion.at + (event.shiftKey ? -1 : 1) + matches.length) % matches.length;
    cmdinput.value = matches[completion.at];
  });
  cmdbar.addEventListener("submit", event => {
    event.preventDefault();
    const [name, ...rest] = cmdinput.value.trim().replace(/^:/, "").split(/\s+/);
    closeCmdline();
    if (!name) return;
    if (commands[name]) commands[name](rest[0], rest.join(" "));
    else message(`Not a command: ${name} (try :help)`, true);
  });
  function clearPrefix() {
    clearTimeout(prefixTimer);
    prefix = undefined;
    modeLabel();
  }
  function textNodes() {
    const doc = document.querySelector(".vp-doc");
    if (!doc) return [];
    const walker = document.createTreeWalker(doc, NodeFilter.SHOW_TEXT);
    const nodes = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.data.trim() || node.parentElement.closest("mjx-assistive-mml, [hidden], [aria-hidden='true']")) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      if (range.getClientRects().length) nodes.push(node);
    }
    return nodes;
  }
  function edgeRange(last) {
    const nodes = textNodes();
    const node = last ? nodes.at(-1) : nodes[0];
    if (!node) return;
    const range = document.createRange();
    range.setStart(node, last ? node.length : 0);
    range.collapse(true);
    return range;
  }
  function viewportTop() {
    return Math.max(0, ...[...document.querySelectorAll(".VPNav, .VPLocalNav")]
      .map(node => node.getBoundingClientRect().bottom)) + 12;
  }
  function viewRange(last = false) {
    const nodes = textNodes();
    if (last) nodes.reverse();
    const top = viewportTop();
    for (const node of nodes) {
      const range = document.createRange();
      range.selectNodeContents(node);
      const rects = [...range.getClientRects()];
      if (last) rects.reverse();
      for (const rect of rects) {
        if (rect.bottom <= top || rect.top >= innerHeight - 24 || !rect.width) continue;
        const x = last ? rect.right - 1 : rect.left + 1;
        const y = Math.max(top, rect.top) + Math.min(8, rect.height / 2);
        const point = document.caretPositionFromPoint?.(x, y);
        const chosen = document.createRange();
        if (point) {
          chosen.setStart(point.offsetNode, point.offset);
          chosen.collapse(true);
        } else {
          const fallback = document.caretRangeFromPoint?.(x, y);
          if (!fallback) continue;
          chosen.setStart(fallback.startContainer, fallback.startOffset);
          chosen.collapse(true);
        }
        if (document.querySelector(".vp-doc").contains(chosen.startContainer)) return chosen;
      }
    }
    return edgeRange(last);
  }
  // Where the reader is most likely looking: the visible text line closest to the viewport's vertical centre.
  function centerRange() {
    const top = viewportTop();
    const middle = (top + innerHeight) / 2;
    let best;
    for (const node of textNodes()) {
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) {
        if (rect.bottom <= top || rect.top >= innerHeight - 24 || !rect.width) continue;
        const distance = Math.abs((rect.top + rect.bottom) / 2 - middle);
        if (!best || distance < best.distance) best = { distance, rect };
      }
    }
    if (!best) return viewRange();
    const { rect } = best;
    const x = rect.left + Math.min(rect.width / 2, 200);
    const y = (rect.top + rect.bottom) / 2;
    const point = document.caretPositionFromPoint?.(x, y);
    const fallback = point ? null : document.caretRangeFromPoint?.(x, y);
    const node = point?.offsetNode ?? fallback?.startContainer;
    if (!node || !document.querySelector(".vp-doc").contains(node)) return viewRange();
    const chosen = document.createRange();
    chosen.setStart(node, point?.offset ?? fallback.startOffset);
    chosen.collapse(true);
    return chosen;
  }
  function cursorInView() {
    const selected = getSelection();
    if (!document.querySelector(".vp-doc").contains(selected.focusNode)) return false;
    const range = document.createRange();
    range.setStart(selected.focusNode, selected.focusOffset);
    range.collapse(true);
    const rect = range.getBoundingClientRect();
    return rect.height > 0 && rect.bottom > viewportTop() && rect.top < innerHeight - 24;
  }
  function showCaret(reveal = false) {
    modeLabel();
    const selected = getSelection();
    const doc = document.querySelector(".vp-doc");
    caret.hidden = !vimEnabled || !caretMode || !panel.hidden || !history.hidden || !doc?.contains(selected?.focusNode);
    if (caret.hidden) return;
    const range = document.createRange();
    range.setStart(selected.focusNode, selected.focusOffset);
    range.collapse(true);
    let rect = range.getBoundingClientRect();
    const top = viewportTop();
    if (reveal) {
      if (rect.top < top) scrollBy(0, rect.top - top);
      else if (rect.bottom > innerHeight - 24) scrollBy(0, rect.bottom - innerHeight + 24);
      rect = range.getBoundingClientRect();
    }
    caret.hidden = !rect.height || rect.bottom <= top || rect.top >= innerHeight - 24;
    caret.style.left = rect.left + "px";
    caret.style.top = rect.top + "px";
    caret.style.height = rect.height + "px";
  }
  function useRange(range) {
    if (!range) { message("No selectable document text is available.", true); return false; }
    const selected = getSelection();
    if (visual && document.querySelector(".vp-doc").contains(selected.anchorNode)) {
      selected.extend(range.startContainer, range.startOffset);
    } else {
      selected.removeAllRanges();
      selected.addRange(range);
    }
    showCaret(true);
    return true;
  }
  function ensureCursor() {
    const doc = document.querySelector(".vp-doc");
    const selected = getSelection();
    return doc.contains(selected.anchorNode) && doc.contains(selected.focusNode) || useRange(viewRange());
  }
  function move(direction, granularity) {
    if (!ensureCursor()) return;
    const selected = getSelection();
    selected.modify(visual ? "extend" : "move", direction, granularity);
    if (!document.querySelector(".vp-doc").contains(selected.focusNode)) {
      useRange(edgeRange(direction === "forward"));
    }
    showCaret(true);
  }
  function commentSelection() {
    const chosen = selection() || (textarea.value.trim() && target) || pageTarget();
    open(chosen);
  }
  const pageTarget = () => ({ kind: "page", quote: document.title, anchor: "", url: location.href, section: "Whole page" });
  const sessionTarget = () => ({ kind: "session", quote: "General message to Copilot", anchor: "", url: location.href, section: "Session chat" });
  vimButton.addEventListener("mousedown", event => event.preventDefault());
  vimButton.addEventListener("click", () => {
    vimEnabled = !vimEnabled;
    visual = false;
    clearPrefix();
    localStorage.setItem("preview-comments-vim", vimEnabled ? "on" : "off");
    document.dispatchEvent(new CustomEvent("preview-comment-vim", { detail: { enabled: vimEnabled } }));
    showCaret();
  });
  docOn("selectionchange", () => {
    showCaret();
    const chosen = selection();
    if (chosen) offer(chosen, getSelection().getRangeAt(0).cloneRange());
    else if (offeredAnchor instanceof Range) contextual.hidden = true;
  });
  const reposition = () => {
    showCaret();
    if (!contextual.hidden) position(contextual, offeredAnchor);
    if (!panel.hidden && targetAnchor) position(panel, targetAnchor);
  };
  docOn("scroll", reposition, { passive: true, capture: true });
  addEventListener("resize", reposition);
  modeLabel();

  function message(text, error = false) {
    clearTimeout(statusTimer);
    status.textContent = text;
    status.classList.toggle("error", error);
  }
  let meshTimer, meshPinned = false;
  const ago = at => { const m = Math.max(0, Math.round((Date.now() - Date.parse(at)) / 60000)); return m < 1 ? "open" : m < 60 ? `${m}m` : `${Math.round(m / 60)}h`; };
  let meshTab = localStorage.getItem("preview-comments-mesh-tab") || "table";
  // Same indicators as the desktop mesh panel: blue working, pink waiting, yellow asking, green idle, hollow grey ring = active, state unknown.
  const MESH_COLOURS = { working: "#6fb7e8", waiting: "#f38ba8", asking: "#ffd500", idle: "#9ccc65", stalled: "#fab387", active: "#9399b2", offline: "#9399b2", human: "#e6edf7" };
  function meshState(m) {
    if (!m.session) return "human";
    if (m.status !== "active" || (m.lastSeen && Date.now() - Date.parse(m.lastSeen) > 30 * 60000)) return "offline";
    if (m.verified) return m.verified.state;
    if (MESH_COLOURS[m.activity] && !["active", "offline", "human"].includes(m.activity)) return m.activity;
    const line = m.statusLine?.state;
    return line === "running" ? "working" : line === "waiting" || line === "blocked" ? "waiting" : line === "idle" ? "idle" : "active";
  }
  function showMeshTab(tab) {
    meshTab = tab;
    localStorage.setItem("preview-comments-mesh-tab", tab);
    find(".mesh-table").hidden = tab !== "table";
    find(".mesh-graph").toggleAttribute("hidden", tab !== "graph");
    find(".mesh-room").toggleAttribute("hidden", tab !== "room");
    for (const el of shadow.querySelectorAll(".mesh-machines,.mesh-edges")) el.toggleAttribute("hidden", tab === "room");
    if (tab === "room") loadRooms();
    for (const b of find(".mesh-tabs").children) b.setAttribute("aria-selected", String(b.dataset.tab === tab));
  }
  find(".mesh-tabs").addEventListener("click", event => { const t = event.target.dataset?.tab; if (t) showMeshTab(t); });
  function drawMeshGraph(members, edges) {
    const ns = "http://www.w3.org/2000/svg", svg = find(".mesh-graph");
    const mk = (tag, attrs, text) => { const e = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text) e.textContent = text; return e; };
    const at = new Map(members.map((m, i) => { const a = (i / Math.max(1, members.length)) * 2 * Math.PI - Math.PI / 2; return [m.session || m.slug, { x: 300 + 210 * Math.cos(a), y: 160 + 115 * Math.sin(a) }]; }));
    const out = [];
    for (const e of edges) {
      const a = at.get(e.from), b = at.get(e.to);
      if (a && b) out.push(mk("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: "#adb5bd", "stroke-width": Math.min(5, 1 + e.count), "stroke-dasharray": "5 4", opacity: ".6" }));
    }
    for (const m of members) {
      const p = at.get(m.session || m.slug), state = meshState(m);
      const colour = MESH_COLOURS[state], solid = !["active", "offline"].includes(state);
      if (solid && state !== "human") {
        const halo = mk("circle", { cx: p.x, cy: p.y, r: 20, fill: colour, opacity: ".22" });
        const pulse = state === "working" ? ["r", "20;23;20", "2s"] : state === "waiting" || state === "asking" ? ["r", "20;25;20", "1.6s"] : null;
        if (pulse) halo.append(mk("animate", { attributeName: pulse[0], values: pulse[1], dur: pulse[2], repeatCount: "indefinite" }));
        out.push(halo);
      }
      out.push(mk("circle", { cx: p.x, cy: p.y, r: 11, fill: solid ? colour : "none", stroke: solid ? "#1b1d22" : colour, "stroke-width": solid ? 3 : 2, opacity: state === "offline" ? ".4" : "1" }));
      if (state === "working") {
        const arc = mk("path", { d: `M ${p.x + 17} ${p.y} A 17 17 0 0 1 ${p.x + 17 * Math.cos(1.6)} ${p.y + 17 * Math.sin(1.6)}`, fill: "none", stroke: "#e6edf7", "stroke-width": 2.5, "stroke-linecap": "round" });
        arc.append(mk("animateTransform", { attributeName: "transform", type: "rotate", from: `0 ${p.x} ${p.y}`, to: `360 ${p.x} ${p.y}`, dur: "3.1s", repeatCount: "indefinite" }));
        out.push(arc);
      }
      out.push(mk("text", { x: p.x, y: p.y + 26, ...(m.session ? { style: `fill:${agentLook(m.name).color}` } : {}) }, m.session ? `${agentLook(m.name).icon} ${m.name}` : m.name));
      const doing = m.statusLine?.doing || "";
      if (doing) out.push(mk("text", { x: p.x, y: p.y + 38, opacity: ".7" }, doing.length > 30 ? doing.slice(0, 29) + "…" : doing));
    }
    svg.replaceChildren(...out);
  }
  // One row per machine: load / cores as a sparkline, plus memory and GPU use. Hover for the busiest processes.
  function machineRows(machines) {
    const title = document.createElement("small");
    title.textContent = "CPU load, last hour (1-minute load average vs. number of cores; dashed line = all cores busy)";
    return [title, ...machines.map(m => {
      const row = document.createElement("div");
      row.className = "mach" + (m.stale || m.error ? " stale" : "");
      const name = document.createElement("span"); name.textContent = m.name;
      const info = document.createElement("span");
      if (m.error) { info.textContent = m.error; row.append(name, info, document.createElement("span")); return row; }
      const peak = Math.max(m.nproc, ...m.history), pts = m.history.map((v, i) => `${(i / Math.max(1, m.history.length - 1) * 100).toFixed(1)},${(22 - v / peak * 20).toFixed(1)}`).join(" ");
      const hot = m.loadavg[0] > m.nproc * 0.9;
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 100 22"); svg.setAttribute("preserveAspectRatio", "none");
      svg.innerHTML = `<line x1="0" x2="100" y1="${(22 - m.nproc / peak * 20).toFixed(1)}" y2="${(22 - m.nproc / peak * 20).toFixed(1)}" stroke="#59616d" stroke-dasharray="2 2"/><polyline points="${pts}" fill="none" stroke="${hot ? "#f38ba8" : "#6fb7e8"}" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`;
      const text = document.createElement("span");
      text.className = hot ? "hot" : "";
      const gpu = m.gpus.length ? ` · GPU util ${m.gpus.map(g => `${g.util} %`).join(" / ")}` : "";
      text.textContent = `${m.loadavg[0].toFixed(0)} load / ${m.nproc} cores (${(m.loadavg[0] / m.nproc).toFixed(1)}×)${m.memUsed !== undefined ? ` · mem ${Math.round(m.memUsed * 100)} %` : ""}${gpu}`;
      row.title = m.top.map(p => `${p.user} ${p.pcpu}% ${p.cmd}`).join("\n") + (m.stale ? "\n(no recent sample)" : "");
      row.append(name, svg, text);
      return detailRows(m, row);
    })];
  }
  const heat = pct => pct < 50 ? "#9ccc65" : pct < 80 ? "#ff8c1a" : "#e5484d";
  // btop/nvtop-style detail under a machine's load row: one bar per core, one line per GPU.
  function detailRows(m, row) {
    if (!m.cores?.length && !m.gpus?.length) return row;
    const box = document.createElement("div");
    box.className = "mach-detail" + (m.stale ? " stale" : "");
    if (m.cores?.length) {
      const wrapC = document.createElement("div"); wrapC.className = "cores-wrap";
      const scale = document.createElement("span"); scale.className = "scale"; scale.append(Object.assign(document.createElement("span"), { textContent: "100 %" }), Object.assign(document.createElement("span"), { textContent: "0" }));
      const avg = document.createElement("span"); avg.className = "avg"; avg.textContent = `avg ${Math.round(m.cores.reduce((t, c) => t + c, 0) / m.cores.length)} %`;
      const cores = document.createElement("div");
      cores.className = "cores";
      for (const [i, pct] of m.cores.entries()) {
        const core = document.createElement("span");
        core.className = "core"; core.title = `core ${i}: ${Math.round(pct)} %`;
        const fill = document.createElement("i");
        fill.style.height = pct + "%"; fill.style.background = heat(pct);
        const num = document.createElement("em"); num.textContent = Math.round(pct);
        core.append(fill, num); cores.append(core);
      }
      wrapC.append(scale, cores, avg);
      box.append(wrapC);
    }
    for (const [i, g] of (m.gpus ?? []).entries()) {
      const line = document.createElement("div");
      line.className = "gpu";
      const bar = (pct, color, text) => {
        const b = document.createElement("span"); b.className = "bar";
        const f = document.createElement("i"); f.style.width = pct + "%"; f.style.background = color;
        b.title = text; b.append(f); return b;
      };
      const label = document.createElement("span");
      label.textContent = `GPU ${i}${g.name ? " · " + g.name.replace(/^NVIDIA (GeForce )?/, "") : ""}`;
      const extra = document.createElement("span");
      extra.textContent = [g.temp !== undefined ? `${g.temp} °C` : "", g.power !== undefined ? `${Math.round(g.power)} W` : ""].filter(Boolean).join(" · ");
      const vramPct = g.mem_total ? Math.round(g.mem_used / g.mem_total * 100) : 0;
      const txt = t => Object.assign(document.createElement("span"), { textContent: t });
      line.append(label, bar(g.util, heat(g.util), `util ${g.util} %`), txt(`util ${g.util} %`), bar(vramPct, "#6fb7e8", "VRAM"), txt(`${(g.mem_used / 1024).toFixed(1)}/${(g.mem_total / 1024).toFixed(0)} GB`), extra);
      box.append(line);
    }
    const wrap = document.createElement("div");
    wrap.append(row, box);
    return wrap;
  }
  // A face is a room shared by three or more members; it lives in the mesh database and this panel is the human's seat in it.
  let roomId = null, roomSelf = null, roomTimer = null, roomSeen = "";
  const roomName = (id, members) => id === roomSelf ? "You" : members.find(m => m.session === id)?.name ?? id.slice(0, 8);
  async function loadRooms() {
    const holder = find(".mesh-room");
    clearTimeout(roomTimer);
    if (meshTab !== "room") return;
    try {
      const [{ self, faces = [] }, { members = [] }] = await Promise.all([api("faces"), api("mesh")]);
      roomSelf = self;
      const active = members.filter(m => m.session && meshState(m) !== "offline");
      const names = ids => ids.map(id => roomName(id, members)).join(", ");
      const detail = roomId ? await api(`faces/${roomId}`).catch(() => null) : null;
      const signature = JSON.stringify([faces.map(f => [f.face_id, f.unread]), detail?.posts.length, [...holder.querySelectorAll(".room-new button.on")].length]);
      if (signature !== roomSeen || !holder.firstChild) {
        roomSeen = signature;
        const typing = holder.querySelector("textarea")?.value ?? "";
        const list = document.createElement("div");
        list.className = "room-list";
        for (const face of faces) {
          const b = document.createElement("button");
          b.textContent = `${face.unread && face.face_id !== roomId ? "● " : ""}${face.topic || "(no topic)"} · ${names(face.members.filter(id => id !== roomSelf))}`;
          b.classList.toggle("on", face.face_id === roomId);
          b.addEventListener("click", () => { roomId = face.face_id; roomSeen = ""; loadRooms(); });
          list.append(b);
        }
        const add = document.createElement("button");
        add.textContent = "＋ New room";
        add.addEventListener("click", () => { roomId = null; roomSeen = ""; holder.dataset.new = "1"; loadRooms(); });
        list.append(add);
        holder.replaceChildren(list);
        if (!faces.length && !holder.dataset.new) holder.append(Object.assign(document.createElement("p"), { textContent: "No rooms yet. A room is a shared log for three or more members; agents can open one with room_open, or press New room." }));
        if (holder.dataset.new && !roomId) {
          const form = document.createElement("div");
          form.className = "room-new";
          const picked = new Set();
          const topic = Object.assign(document.createElement("input"), { placeholder: "Topic", size: 24 });
          form.append(topic);
          for (const m of active) {
            const b = document.createElement("button");
            b.type = "button"; b.textContent = `${agentLook(m.name).icon} ${m.name}`;
            b.addEventListener("click", () => { picked.has(m.session) ? picked.delete(m.session) : picked.add(m.session); b.classList.toggle("on", picked.has(m.session)); });
            form.append(b);
          }
          const open = Object.assign(document.createElement("button"), { type: "button", textContent: "Open" });
          open.addEventListener("click", () => api("face-open", { members: [...picked], topic: topic.value }).then(r => { roomId = r.faceId; delete holder.dataset.new; roomSeen = ""; loadRooms(); }).catch(e => message(e.message, true)));
          form.append(open);
          holder.append(form);
        }
        if (detail) {
          const log = document.createElement("div");
          log.className = "room-log";
          for (const post of detail.posts) {
            const who = roomName(post.sender_session_id, members), look = agentLook(who);
            const el = document.createElement("div");
            el.className = "room-post" + (post.sender_session_id === roomSelf ? " me" : "");
            const label = document.createElement("b");
            label.textContent = `${who === "You" ? "" : look.icon + " "}${who} · ${new Date(post.created_at).toLocaleTimeString()}`;
            if (who !== "You") { label.style.color = look.color; el.style.borderColor = look.color; }
            el.append(label, post.content);
            log.append(el);
          }
          const send = document.createElement("div");
          send.className = "room-send";
          const input = Object.assign(document.createElement("textarea"), { placeholder: "Post to the room · Enter sends, Shift+Enter new line", value: typing });
          const go = Object.assign(document.createElement("button"), { type: "button", textContent: "Post" });
          const post = () => { const content = input.value.trim(); if (content) api("face-post", { id: roomId, content }).then(() => { input.value = ""; roomSeen = ""; loadRooms(); }).catch(e => message(e.message, true)); };
          go.addEventListener("click", post);
          input.addEventListener("keydown", e => { e.stopPropagation(); if (softBreak(e)) return; if (sendKey(e)) { e.preventDefault(); post(); } });
          send.append(input, go);
          holder.append(log, send);
          log.scrollTop = log.scrollHeight;
        }
      }
    } catch (error) { holder.textContent = error.message; }
    roomTimer = setTimeout(loadRooms, 4000);
  }
  const fmtTokens = n => n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}k` : String(n);
  const tokenCell = t => {
    const peak = Math.max(...t.series);
    const bars = t.series.map(v => peak ? "▁▂▃▄▅▆▇█"[Math.min(7, Math.floor(v / peak * 7.99))] : "▁").join("");
    return [bars, `${fmtTokens(t.velocity)}/min · ${fmtTokens(t.total)} in all`];
  };
  function openMesh(peek = false) {
    showMeshTab(meshTab);
    const panelEl = find(".mesh-panel"), body = find(".mesh-table tbody");
    meshPinned = peek !== true;
    panelEl.classList.add("peek");
    const load = () => api("mesh").then(({ members, edges = [], errors = {}, machines = [] }) => {
      find(".mesh-machines").replaceChildren(...machineRows(machines));
      body.replaceChildren(...members.map(m => {
        const row = document.createElement("tr");
        const cell = (text, dot) => { const td = document.createElement("td"); if (dot) { const d = document.createElement("span"); d.className = "dot " + dot; td.append(d); } td.append(text); row.append(td); };
        const l = m.statusLine;
        const st = meshState(m);
        cell(m.session ? `${agentLook(m.name).icon} ${m.name}` : m.name);
        if (m.session) { row.lastChild.style.color = agentLook(m.name).color; row.lastChild.title = `${m.machine || "this machine"} · ${m.session}`; }
        const v = m.verified;
        cell(st === "offline" ? m.status : v ? `${st}${v.detail ? " · " + v.detail : ""}${v.workingOn?.length ? " → " + v.workingOn.map(w => w.id.replace(/^thread-/, "")).join(", ") : v.state === "working" ? " → unattributed" : ""} (${Math.round(v.ageMs / 1000) < 90 ? Math.round(v.ageMs / 1000) + " s" : Math.round(v.ageMs / 60000) + " min"})` : st === "active" ? "active (unverified)" : st, st);
        if (m.waiting) row.lastChild.append(` · waiting: ${m.waiting}`);
        if (v) row.lastChild.title = `Last event ${v.eventType} ${v.eventId} at ${v.at}\nLog position #${v.chain?.hash} (hash of the last ${v.chain?.n} event ids)` + (v.workingOn ?? []).map(w => `\n${w.id}: first named in event ${w.eventId} at ${w.at}`).join("");
        const d = row.lastChild.querySelector(".dot");
        if (d) { d.style.background = ["active", "offline"].includes(st) ? "none" : MESH_COLOURS[st]; if (["active", "offline"].includes(st)) d.style.boxShadow = `inset 0 0 0 2px ${MESH_COLOURS[st]}`; if (st === "offline") d.style.opacity = ".4"; }
        cell("");
        if (m.tokens) {
          const last = row.lastChild, [bars, text] = tokenCell(m.tokens);
          const spark = document.createElement("div"), line = document.createElement("small");
          spark.textContent = bars; spark.style.cssText = "font-family:monospace;letter-spacing:-1px;line-height:1";
          line.textContent = text; line.style.opacity = ".75";
          last.append(spark, line); last.style.color = agentLook(m.name).color; last.style.whiteSpace = "nowrap"; last.title = `${fmtTokens(m.tokens.total)} work in all, ${fmtTokens(m.tokens.hourVelocity)}/min over the last hour. Each bar is ${m.tokens.bucketMin} min of work (input not cached + output).`; } else row.lastChild.textContent = "—";
        cell(l ? `${m.verified?.mismatch ? "≠ " : ""}${l.ticket ? l.ticket + " · " : ""}${l.state} · ${l.doing}${l.next ? " → " + l.next : ""} (${ago(l.at)})` : "—");
        if (m.verified?.mismatch) { row.lastChild.style.color = "#fab387"; row.lastChild.title = "The agent's claim disagrees with its session log"; }
        cell(m.machine || "—");
        return row;
      }));
      const name = id => members.find(m => m.session === id)?.name ?? id.slice(0, 8);
      drawMeshGraph(members, edges);
      find(".mesh-edges").textContent = edges.length ? "Last hour: " + edges.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6).map(e => `${name(e.from)} → ${name(e.to)} ×${e.count} (${ago(e.at)})`).join(" · ") : "";
      find(".mesh-note").textContent = members.length ? Object.entries(errors).map(([machine, text]) => `${machine}: ${text}`).join(" · ") : "No team page with a Session column found.";
    }).catch(e => message(e.message, true));
    panelEl.hidden = false; load(); clearInterval(meshTimer); meshTimer = setInterval(load, 10000);
  }
  function closeMesh() { find(".mesh-panel").hidden = true; clearInterval(meshTimer); }
  find(".mesh-close").addEventListener("click", closeMesh);
  // Edge tab: hovering the small Team tab on the right edge peeks at the team; it hides again unless opened with -m / :mesh.
  const corner = Object.assign(document.createElement("div"), { className: "mesh-corner", textContent: "Team", title: "Hover to peek at the team; -m pins" });
  find(".mesh-panel").before(corner);
  let peekTimer;
  corner.addEventListener("mouseenter", () => { if (find(".mesh-panel").hidden) { openMesh(true); meshPinned = false; } });
  const leavePeek = () => { clearTimeout(peekTimer); peekTimer = setTimeout(() => { if (!meshPinned) closeMesh(); }, 700); };
  find(".mesh-panel").addEventListener("mouseleave", leavePeek);
  find(".mesh-panel").addEventListener("mouseenter", () => clearTimeout(peekTimer));
  corner.addEventListener("mouseleave", leavePeek);
  find(".history-team").addEventListener("click", () => openMesh());
  // Autopilot: "8h brief text" starts it, "off" ends it. The server stops nudges and tells agents to keep working until the time is up.
  function showAutopilot() {
    const button = find(".history-autopilot"), ap = settings.autopilot;
    autopilotActive = Boolean(ap);
    button.classList.toggle("on", Boolean(ap));
    button.textContent = ap ? `Autopilot · until ${new Date(ap.until).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "Autopilot";
    button.title = ap ? `On${ap.brief ? ": " + ap.brief : ""}. Click to end.` : "Autopilot: no nudges or gates on work for a few hours (:autopilot)";
  }
  function setAutopilot(line) {
    const text = String(line ?? "").trim(), off = /^(off|stop)$/i.test(text);
    const match = text.match(/^(\d+(?:\.\d+)?)\s*h?\s*(.*)$/i);
    if (!off && !match) { message("Usage: :autopilot HOURS [brief] · :autopilot off", true); return Promise.resolve(); }
    return api("settings", { autopilot: off ? null : { hours: Number(match[1]), brief: match[2] } })
      .then(v => { settings = v; showAutopilot(); modeLabel(); message(off ? "Autopilot off: nudges are back." : `Autopilot on until ${new Date(v.autopilot.until).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.`); })
      .catch(e => message(e.message, true));
  }
  find(".history-autopilot").addEventListener("click", () => {
    if (settings.autopilot) return setAutopilot("off");
    const answer = prompt("Autopilot for how many hours? Add a brief after it, for example: 8 finish the join runs, then report.", "8");
    if (answer) setAutopilot(answer);
  });
  let settings = { owner: "owner", team: [], default: "owner", last: [] };
  // The published copy of the page being read: the published address plus this page's path (none on the published site itself).
  const publishedHref = () => {
    if (!settings.published) return "";
    const base = new URL(settings.published);
    return base.origin === location.origin ? "" : base.href.replace(/\/$/, "") + location.pathname + location.search + location.hash;
  };
  // The site's own top bar (VitePress) gets the same link, since the toolbar stays closed until the pill is clicked.
  function placePublished() {
    const bar = document.querySelector(".VPNavBarMenu, .VPNavBar .content-body");
    let link = document.querySelector("a.adr-published");
    const href = publishedHref();
    if (!bar || !href) { link?.remove(); return; }
    if (!link) {
      link = Object.assign(document.createElement("a"), { className: "adr-published VPLink link", textContent: "Published ↗", target: "_blank", rel: "noopener", title: "The published copy of this page" });
      link.style.cssText = "display:flex;align-items:center;padding:0 12px;font-size:14px;font-weight:500;color:var(--vp-c-text-1)";
      bar.append(link);
    }
    if (link.href !== href) link.href = href;
  }
  setInterval(placePublished, 1000);
  const showPublished = () => {
    placePublished();
    const button = find(".published");
    button.classList.toggle("unset", !settings.published);
    button.title = settings.published ? `Open the published site: ${settings.published} (:published URL|off)` : "No published site set yet: :published URL";
  };
  const loadSettings = () => api("settings").then(value => { settings = value; showAutopilot(); showPublished(); }).catch(() => {});
  // Without a hosting agent session the store's owner is the placeholder "owner", which nobody answers as: leave it out when the team has real seats.
  const placeholderOwner = () => settings.owner === "owner" && settings.team.length > 0;
  const recipients = () => [...new Set([...(placeholderOwner() ? [] : [settings.owner]), ...settings.team])];
  // A message's `from` is a display name ("ADR agent"); recipients are slugs ("adr-agent"). Unknown names are dropped.
  const recipientFor = name => {
    const slug = String(name).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\w.-]+/g, "-");
    return recipients().find(r => r.toLowerCase() === slug);
  };
  // Default recipient of a new thread on a page: its front-matter `owner:`, else its `author:`, else the one known agent who has already commented or touched it.
  const pageOwner = () => {
    const page = pageLinks[pagePath(location.href)];
    if (!page) return undefined;
    const known = [...new Set((page.participants ?? []).map(recipientFor).filter(Boolean))];
    return (page.owner && recipientFor(page.owner)) || (page.author && recipientFor(page.author)) || (known.length === 1 ? known[0] : undefined);
  };
  const defaultTo = () => pageOwner() ? [pageOwner()] : settings.default === "last" && settings.last.length ? settings.last : placeholderOwner() ? [] : [settings.owner];
  // Mesh status next to each recipient, so a busy agent is visible before you send.
  const STATUS_ICONS = { working: "🔨", waiting: "⏳", asking: "❓", idle: "💤", active: "👀", offline: "🌙" };
  const STATUS_HINT = { working: "busy: mid-task", waiting: "waiting on something", asking: "waiting for an answer", idle: "free", active: "online, state unknown", offline: "offline" };
  let meshRoster = [], meshRosterAt = 0;
  const rosterEntry = name => meshRoster.find(m => m.session && [m.name, m.slug].some(n => n && n.toLowerCase() === name.toLowerCase()));
  // Where a thread sits in each addressee's queue (queues.json items id "thread-<first 8>"): reassurance it will be picked up, or a red flag it is nowhere.
  let queueData = {}, queueAt = 0;
  function queueLine(comment, holder) {
    const draw = () => {
      const short = comment.id.slice(0, 8);
      const names = (comment.to?.length ? comment.to : []).filter(name => Array.isArray(queueData[name]));
      const last = comment.replies?.at(-1);
      holder.replaceChildren(...(comment.resolved || isNote(comment) || (last && last.author !== "user") ? [] : names.map(name => {
        const items = queueData[name].filter(item => item.state !== "done").sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));
        const at = items.findIndex(item => item.id === `thread-${short}`);
        const chip = document.createElement("span");
        chip.className = at < 0 ? "qline missing" : "qline";
        chip.textContent = at < 0 ? `⚠ not in ${name}'s queue` : `queue ${name}: #${at + 1} of ${items.length}`;
        return chip;
      })));
    };
    draw();
    if (Date.now() - queueAt > 15000) { queueAt = Date.now(); api("mesh").then(({ queues }) => { queueData = queues ?? {}; draw(); }).catch(() => {}); }
  }
  const rosterWaiters = new Set();
  function refreshRoster(redraw) {
    if (redraw) rosterWaiters.add(redraw);
    if (Date.now() - meshRosterAt < 15000) return;
    meshRosterAt = Date.now();
    api("mesh").then(({ members }) => { meshRoster = members; const waiting = [...rosterWaiters]; rosterWaiters.clear(); waiting.forEach(draw => draw()); }).catch(() => {});
  }
  // Chips choose who a message is for. Hidden until a team is configured (:team), so single-agent use is unchanged.
  function chipRow(holder, selected, onChange, allowEmpty = false) {
    holder.hidden = recipients().length < 2;
    if (holder.hidden) return;
    refreshRoster(() => chipRow(holder, selected, onChange, allowEmpty));
    const label = document.createElement("small");
    label.textContent = "To:";
    holder.replaceChildren(label, ...recipients().map(name => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.dataset.name = name;
      const entry = rosterEntry(name), state = entry && meshState(entry);
      chip.textContent = state ? `${STATUS_ICONS[state]} ${name}` : name;
      if (state) chip.title = `${state} · ${STATUS_HINT[state]}${entry.statusLine?.doing ? " · " + entry.statusLine.doing : ""}`;
      chip.classList.toggle("on", selected.has(name));
      chip.addEventListener("click", () => {
        if (selected.has(name)) selected.delete(name); else selected.add(name);
        if (!selected.size && !allowEmpty && !placeholderOwner()) selected.add(settings.owner);
        onChange?.();
        chipRow(holder, selected, onChange, allowEmpty);
        [...holder.querySelectorAll("button")].find(button => button.dataset.name === name)?.focus();
      });
      return chip;
    }));
  }
  // Recipients form a grid whose width follows the panel, so j/k move between visual rows.
  function chipNeighbour(chips, at, key) {
    if (at < 0) return chips[0];
    if (key === "h" || key === "l") return chips[at + (key === "l" ? 1 : -1)];
    const here = chips[at].getBoundingClientRect();
    const down = key === "j";
    let best = null, bestScore = Infinity;
    for (const chip of chips) {
      const box = chip.getBoundingClientRect();
      const dy = box.top - here.top;
      if (down ? dy < 4 : dy > -4) continue;
      const score = Math.abs(dy) * 1000 + Math.abs(box.left - here.left);
      if (score < bestScore) { best = chip; bestScore = score; }
    }
    return best;
  }
  const toValue = (selected, shown) => shown && selected.size && recipients().length > 1 ? { to: [...selected] } : {};
  // Under a textarea: a whisper banner while the text starts with "/w name…", and an @name picker.
  // Picking (or sending) an @name also adds that agent to the To: chips.
  // "q" prefills the reply with the quoted message ("> …" lines); a /w line may follow it.
  const splitQuote = value => { const quote = /^(?:>[^\n]*(?:\n|$))+\n*/.exec(value)?.[0] ?? ""; return { quote, rest: value.slice(quote.length) }; };
  const mentionedIn = text => [...text.matchAll(/(?:^|[\s(])@([\w.-]+)/g)].map(match => recipientFor(match[1])).filter(Boolean);
  const MUTED_IDS = "adr-muted-ids";
  const mutedIds = () => { try { return JSON.parse(localStorage.getItem(MUTED_IDS) || "[]"); } catch { return []; } };
  const skippedIds = new Set();
  let testIds = [];
  api("ids").then(value => { testIds = value.ids; }).catch(() => {});
  function attachAssist(input, getSelected, holder, whispers = false) {
    const box = document.createElement("div");
    box.className = "assist";
    box.hidden = true;
    input.after(box);
    let items = [], index = 0, start = 0;
    const addTo = name => { const selected = getSelected(); if (!selected.has(name)) { selected.add(name); chipRow(holder, selected); } };
    const close = () => { box.hidden = true; items = []; };
    let whisperPick = false, idPick = false;
    const choose = name => {
      if (idPick) { chooseId(name); return; }
      const end = input.selectionStart;
      // "/w si" completes the name being typed; a comma keeps the list open for another, a space ends it.
      input.setRangeText(whisperPick ? `${name} ` : `@${name} `, start, end, "end");
      if (!whisperPick) addTo(name);
      close();
      input.dispatchEvent(new Event("input", { bubbles: true }));
    };
    const draw = () => {
      box.replaceChildren(...items.map((name, i) => {
        const row = document.createElement("button");
        row.type = "button";
        row.textContent = idPick ? idLabel(name) : (whisperPick ? "🤫 " : "@") + name;
        row.className = i === index ? "on" : "";
        row.addEventListener("mousedown", event => { event.preventDefault(); choose(name); });
        return row;
      }));
      if (idPick && items.length) {
        const hint = document.createElement("span");
        hint.textContent = "Tab links · Esc skips · Alt+N never";
        hint.style.opacity = ".6";
        box.append(hint);
      }
      box.className = "assist list";
      box.hidden = !items.length;
    };
    // Test ids the site publishes (test-ids.json): typing the start of one offers it; Tab writes it as a link.
    const idLabel = id => { const row = testIds.find(item => item.id === id); return `${id}${row?.name ? ` · ${String(row.name).split(":")[0].trim()}` : ""}`; };
    const chooseId = id => {
      const row = testIds.find(item => item.id === id);
      const link = row?.page ? `[\`${id}\`](${row.page.startsWith("/") ? row.page : `/experiments/${row.page}`}#test-${id})` : `\`${id}\``;
      input.setRangeText(`${link} `, start, input.selectionStart, "end");
      close();
      input.dispatchEvent(new Event("input", { bubbles: true }));
    };
    const suggestIds = before => {
      const word = /(?:^|[\s(])([A-Za-z][\w-]{1,})$/.exec(before);
      if (!word || !testIds.length) return false;
      const typed = word[1].toLowerCase(), muted = mutedIds();
      const found = testIds.map(item => item.id).filter(id => id.toLowerCase().startsWith(typed) && !muted.includes(id) && !skippedIds.has(`${id}@${before.length - typed.length}`)).slice(0, 6);
      if (!found.length) return false;
      idPick = true;
      start = before.length - typed.length;
      items = found;
      index = Math.min(index, items.length - 1);
      draw();
      return true;
    };
    const update = () => {
      whisperPick = false;
      idPick = false;
      const skip = splitQuote(input.value).quote.length;
      const typing = whispers && input.selectionStart >= skip && /^(\/w[ \t]+(?:[\w.-]+,)*)([\w.-]*)$/.exec(input.value.slice(skip, input.selectionStart));
      if (typing) {
        whisperPick = true;
        start = skip + typing[1].length;
        const typed = typing[2].toLowerCase();
        items = recipients().filter(name => name.toLowerCase().includes(typed)).sort((a, b) => Number(b.toLowerCase().startsWith(typed)) - Number(a.toLowerCase().startsWith(typed))).slice(0, 8);
        index = Math.min(index, Math.max(items.length - 1, 0));
        input.classList.add("whispering");
        draw();
        return;
      }
      const whisper = /^\/w[ \t]+([\w.,-]+)[ \t]/.exec(input.value.slice(skip));
      input.classList.toggle("whispering", Boolean(whisper && whispers));
      if (whisper && whispers) {
        const names = whisper[1].split(",").filter(Boolean).map(recipientFor);
        close();
        box.className = "assist hint";
        box.textContent = names.some(name => !name) ? `🤫 Whisper: unknown name in "${whisper[1]}"` : `🤫 Whisper: only ${names.join(", ")} will get this`;
        box.hidden = false;
        return;
      }
      const before = input.value.slice(0, input.selectionStart);
      const at = /(?:^|[\s(])@([\w.-]*)$/.exec(before);
      if (!at) {
        close();
        if (suggestIds(before)) return;
        // Leaving someone out of a thread's To: chips whispers; say so before it is sent.
        const chosen = whispers && !holder.hidden ? [...getSelected()].filter(name => recipients().includes(name)) : [];
        const room = whispers ? othersIn(currentThread() || {}).filter(name => recipients().includes(name)) : [];
        if (chosen.length && room.some(name => !getSelected().has(name))) {
          box.className = "assist hint";
          box.textContent = `🤫 Whisper: only ${chosen.join(", ")} will get this (tick everyone for a normal message, none to notify the whole room)`;
          box.hidden = false;
        }
        return;
      }
      start = before.length - at[1].length - 1;
      const typed = at[1].toLowerCase();
      items = recipients().filter(name => name.toLowerCase().includes(typed)).sort((a, b) => Number(b.toLowerCase().startsWith(typed)) - Number(a.toLowerCase().startsWith(typed))).slice(0, 8);
      index = Math.min(index, Math.max(items.length - 1, 0));
      draw();
    };
    input.addEventListener("input", update);
    input.addEventListener("click", update);
    input.addEventListener("blur", () => setTimeout(close, 150));
    input.addEventListener("keydown", event => {
      if (box.hidden || !items.length || box.className !== "assist list") return;
      if (idPick) {
        if (event.key === "Tab" && !event.shiftKey) chooseId(items[index]);
        else if (event.key === "Escape") { items.forEach(id => skippedIds.add(`${id}@${start}`)); close(); }
        else if (event.key === "n" && event.altKey) { const muted = mutedIds(); if (!muted.includes(items[index])) localStorage.setItem(MUTED_IDS, JSON.stringify([...muted, items[index]])); close(); }
        else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && items.length > 1) { index = (index + (event.key === "ArrowDown" ? 1 : items.length - 1)) % items.length; draw(); }
        else return;
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      if (event.key === "ArrowDown" || event.key === "ArrowUp") { index = (index + (event.key === "ArrowDown" ? 1 : items.length - 1)) % items.length; draw(); }
      else if (event.key === "Tab" || (event.key === "Enter" && !event.ctrlKey && !event.metaKey && !event.shiftKey)) choose(items[index]);
      else if (event.key === "Escape") close();
      else return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
    return { update, addMentions: text => mentionedIn(text).forEach(addTo) };
  }
  const rememberTo = selected => {
    if (recipients().length > 1) api("settings", { last: [...selected] }).then(value => { settings = value; }).catch(() => {});
  };
  async function api(path, body) {
    const response = await fetch("/__preview_comments/" + path, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", "X-Preview-Comment": "1" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const result = await response.json();
    if (!response.ok) throw new Error((result.saved ? "Saved locally; notification failed. " : "") + result.error);
    return result;
  }
  function currentThread() {
    return historyComments.find(comment => comment.id === selectedThread);
  }
  // Read aloud: each message goes to the local text-to-speech server in short chunks; the next chunk is fetched while one plays.
  let readToken = 0, readAudio = null;
  const speechChunks = text => {
    const plain = text.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/`([^`]+)`/g, "$1").replace(/[ \t]+/g, " ").trim();
    const out = [];
    for (const paragraph of plain.split(/\n+/)) {
      let chunk = "";
      for (const sentence of paragraph.match(/[^.!?]+[.!?]*\s*/g) || []) {
        if (chunk && (chunk + sentence).length > 280) { out.push(chunk.trim()); chunk = ""; }
        chunk += sentence;
      }
      if (chunk.trim()) out.push(chunk.trim());
    }
    return out;
  };
  const readThreads = threads => readAloud(threads.flatMap(c => [c.comment, ...c.replies.map(r => r.comment)]).filter(Boolean));
  const reader = find(".reader");
  let readState = null;
  const stopReading = () => { readToken++; readAudio?.pause(); readAudio = null; readState = null; reader.hidden = true; };
  const readerPos = () => { find(".reader-pos").textContent = readState ? `${readState.i + 1}/${readState.chunks.length}${readState.paused ? " · paused" : ""}` : ""; };
  // Skip by chunk (delta), or pause/resume (0).
  function readerStep(delta) {
    if (!readState) return false;
    if (!delta) { readState.paused = !readState.paused; if (readState.paused) readAudio?.pause(); else readAudio?.play(); readerPos(); return true; }
    readState.paused = false;
    const target = readState.i + delta;
    if (target < 0 || target >= readState.chunks.length) { if (delta > 0) { stopReading(); message("Done reading"); } return true; }
    readState.jump = target;
    readAudio?.pause();
    readAudio?.dispatchEvent(new Event("ended"));
    return true;
  }
  reader.addEventListener("click", event => {
    const act = event.target.closest("button")?.dataset.act;
    if (act === "stop") { stopReading(); message("Stopped reading"); }
    else if (act) readerStep(act === "prev" ? -1 : act === "next" ? 1 : 0);
  });
  async function readAloud(texts) {
    stopReading();
    const token = readToken, chunks = texts.flatMap(speechChunks);
    if (!chunks.length) return message("Nothing to read.", true);
    const urls = new Map();
    const fetchUrl = i => {
      if (!urls.has(i)) {
        const request = api("tts", { text: chunks[i] })
          .then(result => fetch("/__preview_comments/tts/" + result.id, { headers: { "X-Preview-Comment": "1" } }))
          .then(response => { if (!response.ok) throw new Error("Could not load audio."); return response.blob(); })
          .then(blob => URL.createObjectURL(blob));
        request.catch(() => {});
        urls.set(i, request);
      }
      return urls.get(i);
    };
    const state = readState = { chunks, i: 0, jump: undefined, paused: false };
    reader.hidden = false;
    try {
      while (state.i < chunks.length) {
        readerPos();
        message("Loading speech…");
        const url = await fetchUrl(state.i);
        if (token !== readToken) return;
        if (state.i + 1 < chunks.length) fetchUrl(state.i + 1);
        status.textContent = "";
        const audio = readAudio = new Audio(url);
        readerPos();
        await new Promise((resolve, reject) => { audio.onended = resolve; audio.onerror = () => reject(new Error("Could not play audio.")); audio.play().catch(reject); if (state.paused) audio.pause(); });
        if (token !== readToken) return;
        state.i = state.jump ?? state.i + 1;
        state.jump = undefined;
      }
      stopReading();
      message("Done reading");
    } catch (error) {
      if (token === readToken) { stopReading(); message(error.message, true); }
    }
  }
  docOn("keydown", event => {
    if (event.key === "Escape" && readState) { stopReading(); message("Stopped reading"); }
  }, true);
  // Inline Markdown for messages (bold, italic, code), built from DOM nodes so message text is never parsed as HTML.
  function inlineMarkdown(text) {
    const fragment = document.createDocumentFragment();
    const pattern = /(!?)\[([^\]\n]*)\]\(((?:https?:\/\/|\.{1,2}\/|\/(?!\/)|#)[^\s)]+)\)|\*\*([^*\n]+?)\*\*|`([^`\n]+)`|(?<![\w*])\*([^*\s][^*\n]*?)\*(?![\w*])|\bthread ([0-9a-f]{8})\b|\$\$([^$]+?)\$\$|(?<![\\$\w])\$(?![\s$])([^$\n]+?)(?<![\s\\])\$(?![\w$])/g;
    let last = 0, match;
    while ((match = pattern.exec(text))) {
      if (match.index > last) fragment.append(text.slice(last, match.index));
      const [, bang, label, href, bold, code, italic, bare, displayMath, inlineMath] = match;
      if (displayMath || inlineMath) {
        const tex = (displayMath || inlineMath).trim();
        const holder = document.createElement(displayMath ? "div" : "span");
        holder.className = displayMath ? "math display" : "math";
        holder.title = tex;
        try {
          if (!window.__adrMath) throw new Error("math unavailable");
          window.__adrMath(tex, Boolean(displayMath), holder);
        } catch { holder.className = "math bad"; holder.textContent = match[0]; }
        fragment.append(holder);
        last = pattern.lastIndex;
        continue;
      }
      if (bare) {
        const link = Object.assign(document.createElement("a"), { href: "#", textContent: match[0], title: "Open this thread" });
        link.addEventListener("click", event => { event.preventDefault(); jumpToThreadId(bare); });
        fragment.append(link);
        last = pattern.lastIndex;
        continue;
      }
      if (href && bang) {
        const link = document.createElement("a");
        const img = document.createElement("img");
        img.src = img.alt = ""; img.src = href; img.alt = label; img.loading = "lazy";
        link.href = href; link.target = "_blank"; link.rel = "noopener"; link.append(img);
        fragment.append(link);
        last = pattern.lastIndex;
        continue;
      }
      const el = document.createElement(href ? "a" : bold ? "strong" : code ? "code" : "em");
      if (bold || italic) el.append(inlineMarkdown(bold || italic));
      else el.textContent = label || href || code;
      const named = href && /\bthread[ -]?([0-9a-f]{8})/i.exec(label || "");
      if (named) { el.href = "#"; el.title = "Open this thread"; el.addEventListener("click", event => { event.preventDefault(); jumpToThreadId(named[1]); }); }
      else if (href) { el.href = href; if (!href.startsWith("#")) { el.target = "_blank"; el.rel = "noopener"; } }
      fragment.append(el);
      last = pattern.lastIndex;
    }
    if (last < text.length) fragment.append(text.slice(last));
    return fragment;
  }
  // The same inline syntax as plain text, for one-line previews inside a button (links, bold, italic and code lose their markers).
  const plainMarkdown = text => (text || "").replace(/!?\[([^\]\n]*)\]\([^\s)]+\)/g, "$1").replace(/\*\*([^*\n]+?)\*\*/g, "$1").replace(/`([^`\n]+)`/g, "$1").replace(/(?<![\w*])\*([^*\s][^*\n]*?)\*(?![\w*])/g, "$1").replace(/^> ?/gm, "");
  // Block Markdown for messages: tables and "> " quotes (nested), the rest stays pre-wrapped text. Built from DOM nodes only.
  const tableCells = line => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(cell => cell.trim());
  const isRule = line => /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?$/.test(line.trim());
  // A table whose rows were flattened onto one line (older quotes) is cut back into rows by its column count.
  function unflattenTable(line) {
    const parts = line.split("|").map(cell => cell.trim());
    const rule = parts.filter(cell => /^:?-{3,}:?$/.test(cell)).length;
    if (!rule || line.includes("\n")) return [line];
    const cells = parts.filter(cell => cell !== "");
    const rows = [];
    for (let i = 0; i < cells.length; i += rule) rows.push(`| ${cells.slice(i, i + rule).join(" | ")} |`);
    return rows;
  }
  function blockMarkdown(text) {
    const root = document.createElement("div");
    root.className = "body";
    const lines = text.split("\n").flatMap(line => /^\s*\|.*\|\s*:?-{3,}:?\s*\|/.test(line) ? unflattenTable(line) : [line]);
    let paragraph = [];
    const flush = () => {
      if (!paragraph.length) return;
      const p = document.createElement("p");
      p.append(inlineMarkdown(paragraph.join("\n")));
      root.append(p);
      paragraph = [];
    };
    for (let i = 0; i < lines.length;) {
      if (/^\s*```/.test(lines[i])) {
        flush();
        const code = [];
        i += 1;
        while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) code.push(lines[i++]);
        i += 1;
        const pre = document.createElement("pre");
        pre.append(Object.assign(document.createElement("code"), { textContent: code.join("\n") }));
        root.append(pre);
      } else if (/^>/.test(lines[i])) {
        flush();
        const quoted = [];
        while (i < lines.length && /^>/.test(lines[i])) quoted.push(lines[i++].replace(/^> ?/, ""));
        const quote = document.createElement("blockquote");
        quote.append(...blockMarkdown(quoted.join("\n")).childNodes);
        root.append(quote);
      } else if (/^\s*\|/.test(lines[i]) && i + 1 < lines.length && isRule(lines[i + 1])) {
        flush();
        const table = document.createElement("table");
        const head = tableCells(lines[i]);
        const tr = document.createElement("tr");
        for (const cell of head) { const th = document.createElement("th"); th.append(inlineMarkdown(cell)); tr.append(th); }
        table.append(tr);
        i += 2;
        while (i < lines.length && /^\s*\|/.test(lines[i])) {
          const row = document.createElement("tr");
          for (const cell of tableCells(lines[i++])) { const td = document.createElement("td"); td.append(inlineMarkdown(cell)); row.append(td); }
          table.append(row);
        }
        const wrap = document.createElement("div");
        wrap.className = "table-wrap";
        wrap.append(table);
        root.append(wrap);
      } else paragraph.push(lines[i++]);
    }
    flush();
    return root;
  }
  // Colour and icon come from the name alone, so a member looks the same in chats, the roster and the graph.
  const AGENT_ICONS = ["🦊", "🐙", "🦉", "🐢", "🦄", "🐝", "🦋", "🐳", "🦔", "🐧", "🦜", "🐞", "🦀", "🐺", "🦎", "🐘", "🦅", "🐬", "🦒", "🐿️", "🦓", "🐌", "🦈", "🐸"];
  const personField = () => localStorage.getItem("adr-person") ? { person: localStorage.getItem("adr-person") } : {};
  function agentLook(name) {
    let hash = 0;
    for (const ch of String(name)) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    return { color: `hsl(${hash % 360} 70% 68%)`, icon: AGENT_ICONS[(hash >>> 9) % AGENT_ICONS.length] };
  }
  function renderNote(author, text, at, opts = {}) {
    const note = document.createElement("article");
    note.className = `${opts.note ? "note private" : "note"} ${author !== "You" ? "copilot" : "mine"}`;
    if (opts.mid) note.dataset.mid = opts.mid;
    if (opts.from) note.dataset.from = opts.from;
    const label = document.createElement("small");
    const who = document.createElement("b");
    who.className = "who";
    if (author !== "You" && author !== "Copilot") {
      const look = agentLook(author);
      who.textContent = `${look.icon} ${author}`;
      who.style.color = look.color;
    } else who.textContent = author;
    if (opts.whisper) note.classList.add("whisper");
    label.append(who, `${opts.whisper ? " 🤫 whisper" : ""}${opts.to?.length ? ` → ${opts.to.join(", ")}` : ""}${opts.note ? " · private note" : ""} · ${new Date(at).toLocaleString()}${opts.edited ? " · edited" : ""}`);
    const body = blockMarkdown(text);
    const speak = document.createElement("button");
    speak.type = "button"; speak.className = "speak"; speak.textContent = "🔊"; speak.title = "Read aloud (:read)";
    speak.addEventListener("click", () => readAloud([text]));
    label.append(" ", speak);
    if (opts.ref) {
      const ref = document.createElement("button");
      ref.type = "button"; ref.className = "quote-ref"; ref.title = "Jump to the message (u)";
      ref.textContent = `↩ ${opts.ref.author}: “${opts.ref.quote.replace(/!?\[([^\]\n]*)\]\([^\s)]+\)/g, "$1")}”`;
      ref.addEventListener("click", () => {
        const target = find(`.thread-messages [data-mid="${opts.ref.id}"]`);
        if (target) { target.focus(); target.scrollIntoView({ block: "nearest" }); }
      });
      note.append(label, ref, body);
    } else note.append(label, body);
    if (opts.onEdit || opts.onDelete) {
      const tools = document.createElement("div");
      tools.className = "tools";
      const tool = (name, run) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = name;
        button.addEventListener("click", run);
        tools.append(button);
      };
      if (opts.onEdit) tool("Edit", () => {
        const input = document.createElement("textarea");
        input.value = text;
        const save = () => input.value.trim() && input.value !== text ? opts.onEdit(input.value) : cancel();
        const cancel = () => { input.replaceWith(body); tools.hidden = false; };
        input.addEventListener("keydown", event => {
          if (sendKey(event)) { event.preventDefault(); save(); }
          if (event.key === "Escape") { event.stopPropagation(); cancel(); }
        });
        body.replaceWith(input);
        tools.hidden = true;
        const row = document.createElement("div");
        row.className = "tools";
        for (const [name, run] of [["Save", save], ["Cancel", cancel]]) {
          const button = document.createElement("button");
          button.type = "button";
          button.textContent = name;
          button.addEventListener("click", () => { row.remove(); run(); });
          row.append(button);
        }
        note.append(row);
        input.focus();
      });
      if (opts.onDelete) tool("Delete", opts.onDelete);
      note.append(tools);
    }
    if (opts.onReact) {
      const row = document.createElement("div");
      row.className = "reacts";
      for (const chip of opts.reactions || []) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = chip.mine ? "chip mine" : "chip";
        button.textContent = `${chip.emoji} ${chip.count}`;
        button.title = chip.who.join(", ");
        button.addEventListener("click", () => opts.onReact(chip.emoji, chip.mine));
        row.append(button);
      }
      const picker = document.createElement("span");
      picker.className = "picker";
      for (const emoji of REACTIONS) {
        const button = document.createElement("button");
        button.type = "button"; button.textContent = emoji; button.title = `React ${emoji}`;
        button.addEventListener("click", () => opts.onReact(emoji, false));
        picker.append(button);
      }
      row.append(picker);
      note.append(row);
    }
    return note;
  }
  const imageUrls = new Map();
  function imageUrl(id) {
    if (!imageUrls.has(id)) {
      imageUrls.set(id, fetch(`/__preview_comments/attachments/${id}`, { headers: { "X-Preview-Comment": "1" } })
        .then(response => response.ok ? response.blob() : Promise.reject(new Error("Image unavailable.")))
        .then(blob => URL.createObjectURL(blob))
        .catch(error => { imageUrls.delete(id); throw error; }));
    }
    return imageUrls.get(id);
  }
  function thumbnails(ids, onRemove) {
    const row = document.createElement("div");
    row.className = "thumbs";
    for (const id of ids) {
      const image = document.createElement("img");
      image.alt = "Attached image";
      image.addEventListener("click", () => image.src && open_(image.src));
      imageUrl(id).then(url => { image.src = url; }, () => { image.alt = "Image unavailable"; });
      if (!onRemove) { row.append(image); continue; }
      const item = document.createElement("div");
      item.className = "shot";
      const remove = document.createElement("button");
      remove.type = "button"; remove.title = "Delete image"; remove.textContent = "×";
      remove.addEventListener("click", () => onRemove(id));
      item.append(image, remove);
      row.append(item);
    }
    return row;
  }
  const open_ = url => window.open(url, "_blank", "noopener");
  function proposalCard(proposal, comment, from, run) {
    const card = document.createElement("div");
    card.className = "proposal";
    for (const [cls, label, text] of [["del", "−", proposal.before], ["add", "+", proposal.after]]) {
      const pre = document.createElement("pre");
      pre.className = cls;
      pre.textContent = text.split("\n").map(line => `${label} ${line}`).join("\n");
      card.append(pre);
    }
    const verdict = comment.replies.slice(from).find(reply => reply.author !== "copilot" && /^(✓ Accepted|✗ Rejected)/.test(reply.comment));
    const row = document.createElement("div");
    row.className = "actions";
    if (verdict) row.textContent = verdict.comment.split(/[ .—]/).slice(0, 2).join(" ");
    else {
      const accept = document.createElement("button");
      accept.type = "button"; accept.className = "primary"; accept.textContent = "Accept";
      accept.addEventListener("click", () => run({ id: crypto.randomUUID(), reply: "✓ Accepted — please apply this edit." }));
      const reject = document.createElement("button");
      reject.type = "button"; reject.textContent = "Reject";
      reject.addEventListener("click", () => run({ id: crypto.randomUUID(), reply: "✗ Rejected.", resolved: true }));
      row.append(reject, accept);
    }
    card.append(row);
    return card;
  }
  const REACTIONS = ["👍", "✅", "❤️", "👀"];
  const reactionText = reply => reply.comment.replace(/^> [^\n]*\n\n/, "").trim();
  function threadNodes(comment, run) {
    const nodes = [];
    const known = new Set([comment.id, ...comment.replies.map(r => r.id)]);
    const reactions = new Map();
    const isReaction = reply => reply.reaction && reply.inReplyTo && known.has(reply.inReplyTo.id);
    for (const reply of comment.replies.filter(isReaction)) {
      const key = reply.inReplyTo.id;
      const chips = reactions.get(key) || new Map();
      const chip = chips.get(reactionText(reply)) || { emoji: reactionText(reply), count: 0, who: [], mine: undefined };
      chip.count += 1;
      chip.who.push(reply.author !== "copilot" ? "You" : reply.from || "Copilot");
      if (reply.author !== "copilot") chip.mine = reply.id;
      chips.set(chip.emoji, chip);
      reactions.set(key, chips);
    }
    const reactOn = (id, text) => ({
      reactions: [...(reactions.get(id)?.values() || [])],
      onReact: (emoji, mine) => mine ? run({ removeReply: mine })
        : run({ id: crypto.randomUUID(), reply: emoji, reaction: true, inReplyTo: { id, quote: text.slice(0, 140) } }),
    });
    if (comment.comment) {
      nodes.push(renderNote(comment.author === "copilot" ? comment.from || "Copilot" : "You", comment.comment, comment.at, {
        note: comment.note, edited: comment.commentEdited, mid: comment.id, from: comment.from, to: comment.author !== "copilot" ? comment.to : undefined,
        onEdit: text => run({ editComment: text }), ...reactOn(comment.id, comment.comment),
      }));
    }
    if (comment.proposal) nodes.push(proposalCard(comment.proposal, comment, 0, run));
    if (comment.images?.length) nodes.push(thumbnails(comment.images, id => run({ removeImages: [id] })));
    for (const reply of comment.replies) {
      if (isReaction(reply)) continue;
      const mine = reply.author !== "copilot";
      const sender = reply.from || "Copilot";
      const target = reply.inReplyTo;
      const targetAuthor = target && (target.id === comment.id ? comment : comment.replies.find(r => r.id === target.id));
      nodes.push(renderNote(mine ? "You" : sender, target ? reply.comment.replace(/^> [^\n]*\n\n/, "") : reply.comment, reply.at, {
        note: reply.note, edited: reply.edited, mid: reply.id, from: reply.from, to: mine ? reply.to : undefined, whisper: reply.whisper,
        ref: target && { id: target.id, quote: (target.quote || "").slice(0, 140), author: targetAuthor?.author === "copilot" ? targetAuthor.from || "Copilot" : "You" },
        onEdit: mine ? text => run({ editReply: { id: reply.id, text } }) : undefined,
        onDelete: () => run({ removeReply: reply.id }), ...reactOn(reply.id, reactionText(reply)),
      }));
      if (reply.images?.length) nodes.push(thumbnails(reply.images));
      if (reply.proposal) nodes.push(proposalCard(reply.proposal, comment, comment.replies.indexOf(reply) + 1, run));
    }
    return nodes;
  }
  function renderHistory() {
    if (historyRevision < 0) {
      find(".thread-list").textContent = "Loading comment history...";
      return;
    }
    const threads = historyComments.filter(comment => !comment.removed && !isNote(comment));
    const resolved = threads.filter(comment => comment.resolved).length;
    const noteCount = historyComments.filter(comment => !comment.removed && isNote(comment)).length;
    find(".history-counts").textContent = `${threads.length - resolved} unresolved · ${resolved} resolved · ${noteCount} notes${historyArchived ? ` · ${historyArchived} older resolved not loaded (open All or Resolved)` : ""}`;
    const list = find(".thread-list");
    const focusedComment = pendingFocus ?? shadow.activeElement?.dataset.commentId;
    pendingFocus = undefined;
    find(".tabs").replaceChildren(...FILTERS.map(([value, label]) => {
      const tab = document.createElement("button");
      tab.type = "button"; tab.className = "tab"; tab.textContent = label; tab.dataset.filter = value;
      tab.setAttribute("role", "tab"); tab.setAttribute("aria-selected", String(value === historyFilter));
      tab.addEventListener("click", () => setFilter(value));
      return tab;
    }));
    list.replaceChildren();
    const filter = historyFilter;
    const lastActive = iso => { const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000)); return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
    const rows = [...historyComments].sort((a, b) => new Date(b.updatedAt || b.at) - new Date(a.updatedAt || a.at));
    const linkedHere = comment => comment.kind !== "session" && pagePath(comment.url) !== hereLink() && (cameFrom(hereLink(), comment) || mentionsPage(comment, hereLink()));
    const groups = { here: [], linked: [] };
    const author = pageLinks[hereLink()]?.author;
    for (const comment of rows) {
      if (comment.removed) continue;
      // A resolved thread with a reply you have not seen stays listed as open until viewed.
      const closed = comment.resolved && !hasFresh(comment);
      if (filter === "notes" ? !isNote(comment) : isNote(comment) && filter !== "all") continue;
      if (filter !== "notes" && (filter === "chat" ? closed || (comment.kind !== "page" && comment.kind !== "session")
        : filter === "page" ? closed || (comment.kind !== "session" && pagePath(comment.url) !== pagePath(location.href) && !linkedHere(comment))
        : filter === "pagehist" ? comment.kind === "session" || pagePath(comment.url) !== pagePath(location.href)
        : filter === "unresolved" ? closed || comment.resolvedBy?.you
        : filter === "resolved" ? !comment.resolved : false)) continue;
      const card = document.createElement("button");
      card.type = "button";
      card.className = "thread-card";
      card.dataset.commentId = comment.id;
      card.classList.add(comment.resolved && !hasFresh(comment) ? "done" : awaiting(comment) ? "waiting" : "open");
      const top = document.createElement("div");
      top.className = "row-top";
      const section = document.createElement("strong");
      section.textContent = comment.section;
      const badge = document.createElement("span");
      badge.className = "badge";
      const links = (comment.refs?.length || 0) + historyComments.filter(c => !c.removed && c.refs?.includes(comment.id)).length;
      // Open threads with participants show your own resolve mark and how many of them have resolved.
      const marks = comment.resolved ? [] : resolveMarks(comment);
      badge.textContent = [comment.resolved ? (hasFresh(comment) ? "resolved · new reply" : "resolved") : awaiting(comment) ? "awaiting you" : "",
        comment.replies.length ? `💬${comment.replies.length}` : "", links ? `🔗${links}` : "",
        comment.kind !== "session" && pagePath(comment.url) !== pagePath(location.href) ? pagePath(comment.url) : "",
        filter === "all" ? lastActive(comment.updatedAt || comment.at) : ""].filter(Boolean).join(" · ");
      const fresh = hasFresh(comment);
      if (fresh) { card.classList.add("fresh"); badge.textContent = ["NEW", badge.textContent].filter(Boolean).join(" · "); }
      top.append(Object.assign(document.createElement("i"), { className: "newdot", title: "Unread reply" }), section, badge);
      if (marks.length) {
        const chip = document.createElement("span");
        chip.className = `rchip ${marks[0].done ? "mine" : "todo"}`;
        chip.title = marks.map(m => `${m.done ? "✓" : "○"} ${m.name}`).join("   ");
        const dots = marks.map((m, i) => Object.assign(document.createElement("i"), { className: `${m.done ? "on" : ""}${i ? "" : " me"}` }));
        const tally = document.createElement("b");
        tally.textContent = `${marks.filter(m => m.done).length}/${marks.length}`;
        chip.append(...dots, tally, Object.assign(document.createElement("em"), { textContent: marks[0].done ? "you ✓" : "you" }));
        top.append(chip);
      }
      const text = document.createElement("div");
      text.className = "preview";
      text.textContent = plainMarkdown(comment.comment) || "Highlight";
      card.append(top, text);
      card.addEventListener("click", () => selectThread(comment.id));
      // Moving over a card with the keys counts as reading it: after a short dwell the unread mark goes.
      if (fresh) {
        let dwell;
        card.addEventListener("focus", () => { dwell = setTimeout(() => { markSeen(comment); card.classList.remove("fresh"); card.querySelector(".badge").textContent = card.querySelector(".badge").textContent.replace(/^NEW( · )?/, ""); }, 700); });
        card.addEventListener("blur", () => clearTimeout(dwell));
      }
      (linkedHere(comment) ? groups.linked : groups.here).push(card);
    }
    const heading = text => Object.assign(document.createElement("div"), { className: "group-head", textContent: text });
    if (filter === "page" && groups.linked.length) list.append(...(groups.here.length ? [heading("Written on this page"), ...groups.here] : []), heading("Led to this page"), ...groups.linked);
    else list.append(...groups.here, ...groups.linked);
    if (filter === "page" && author) list.prepend(heading(`Page by ${author}`));
    if (!list.children.length) list.textContent = "No comments match this filter.";
    const comment = currentThread();
    find(".thread").hidden = !comment;
    list.hidden = Boolean(comment);
    if (!comment && focusedComment) {
      [...list.children].find(card => card.dataset.commentId === focusedComment)?.focus();
    }
    modeLabel();
    if (!comment) return;
    find(".thread-id").textContent = "#" + comment.id.slice(0, 8);
    find(".thread-title").textContent = comment.section;
    find(".thread-path").textContent = pagePath(comment.url);
    find(".thread-title").hidden = comment.section === find(".thread-path").textContent;
    find(".thread-source").href = here(comment.url);
    const quoteBox = find(".thread-quote");
    if (quoteBox.dataset.q !== comment.quote) {
      quoteBox.dataset.q = comment.quote;
      if (/\]\((?:https?:\/\/|\.{1,2}\/|\/(?!\/)|#)/.test(comment.quote)) quoteBox.replaceChildren(...blockMarkdown(comment.quote).childNodes);
      else quoteBox.textContent = comment.quote;
    }
    const state = find(".thread-state");
    state.textContent = `${isNote(comment) ? "Note" : comment.resolved ? "Resolved" : "Unresolved"} · ${comment.note ? "Private note" : comment.seen ? "Read by Copilot" : "Unread by Copilot"}${(pageLinks[pagePath(comment.url)]?.participants || []).length ? ` · on this page: ${pageLinks[pagePath(comment.url)].participants.join(", ")}` : ""}`;
    const readers = Object.keys(comment.readBy || {});
    const unreaders = (comment.to || []).filter(n => !comment.readBy?.[n]);
    state.title = comment.note ? "" : `Read by: ${readers.join(", ") || (comment.seen ? "an agent" : "nobody yet")}${unreaders.length ? `\nNot yet: ${unreaders.join(", ")}` : ""}`;
    const quoteLine = (comment.quote || "").replace(/!?\[([^\]\n]*)\]\([^\s)]+\)/g, "$1").replace(/\s+/g, " ");
    find(".quote-summary").textContent = quoteLine ? `“${quoteLine.slice(0, 90)}${quoteLine.length > 90 ? "…" : ""}”` : "Selected content";
    state.classList.toggle("resolved", comment.resolved);
    const marks = resolveMarks(comment);
    if (marks.length && !comment.resolved) state.textContent += ` · resolved by ${marks.filter(m => m.done).map(m => m.name).join(", ") || "nobody"} · waiting on ${marks.filter(m => !m.done).map(m => m.name).join(", ") || "nobody"}`;
    find(".thread-path").title = state.textContent;
    delete state.dataset.marks;
    if (marks.length) state.dataset.marks = marks.map(m => `${m.done ? "✓" : "○"}${m.name}`).join(" ");
    state.style.setProperty("--pie", marks.length ? `conic-gradient(${marks.map((m, i) => `${m.done ? "#6fcf97" : "#f2c94c"} ${i * 360 / marks.length}deg ${(i + 1) * 360 / marks.length}deg`).join(",")})` : "none");
    let resolveRow = find(".resolve-line");
    if (!resolveRow) { resolveRow = document.createElement("span"); resolveRow.className = "resolve-line"; find(".thread-head").append(resolveRow); }
    refreshRoster(renderHistory);
    resolveRow.replaceChildren(...(comment.resolved || isNote(comment) ? [] : resolveMarks(comment).map(m => {
      const chip = document.createElement("span");
      const entry = m.name === "you" ? null : rosterEntry(m.name);
      const gone = !m.done && m.name !== "you" && (!entry || meshState(entry) === "offline");
      chip.className = `resolve-chip ${m.done ? "done" : gone ? "gone" : "wait"}`;
      chip.textContent = `${m.done ? "✓" : gone ? "✗" : "○"} ${m.name}${m.done ? " resolved" : gone ? " offline, not resolved" : " not resolved"}`;
      return chip;
    })));
    if (!state.nextElementSibling?.classList.contains("queue-lines")) { const row = document.createElement("span"); row.className = "queue-lines"; state.after(row); }
    queueLine(comment, state.nextElementSibling);
    find(".thread-resolve").textContent = isNote(comment) ? "Remove" : comment.resolved ? "Reopen" : "Resolve";
    const muteButton = find(".thread-mute"), muted = Boolean(comment.muted?.[seat()] || comment.muted?.you);
    muteButton.hidden = Boolean(isNote(comment) || !comment.to?.length);
    muteButton.textContent = muted ? "🔔 Unmute" : "🔕";
    muteButton.title = muted ? "Unmute: get notified of every reply again" : "Mute: stay in the thread, but get no notifications unless someone names you";
    muteButton.dataset.muted = muted ? "1" : "";
    find(".thread-bell").hidden = true;
    markSeen(comment);
    renderLinks(comment);
    if (find(".to-reply").dataset.for !== comment.id) { setReplyTarget(null); find(".to-reply").dataset.for = comment.id; renderReplyTo(comment); }
    refreshWorking();
    const nodes = threadNodes(comment, values => updateThread({ id: crypto.randomUUID(), ...values }));
    find(".thread-messages").replaceChildren(...(newestFirst() ? nodes.reverse() : nodes));
    syncOrder();
    for (const item of find(".thread-messages").children) item.tabIndex = -1;
    const count = find(".thread-messages").children.length;
    if (edgeThread === comment.id && count > edgeCount) unseenNew = true; else if (edgeThread !== comment.id) unseenNew = false;
    edgeThread = comment.id; edgeCount = count;
    requestAnimationFrame(updateEdge);
  }
  // Edge glow on the thread panel: blue at the bottom while an agent is working below the fold, green where a reply arrived out of view.
  let edgeThread = null, edgeCount = 0, unseenNew = false;
  function updateEdge() {
    const panel = find(".history"), open = !panel.hidden && currentThread() && !find(".thread").hidden;
    let bottom = "", top = "";
    if (open) {
      const below = panel.scrollHeight - panel.scrollTop - panel.clientHeight > 30, above = panel.scrollTop > 30;
      if (newestFirst() ? !above : !below) unseenNew = false;
      if (below && !find(".working-line").hidden) bottom = "working";
      else if (unseenNew) { if (newestFirst() ? above : below) { if (newestFirst()) top = "new"; else bottom = "new"; } }
    }
    panel.dataset.edgeBottom = bottom; panel.dataset.edgeTop = top;
    panel.classList.toggle("edge-form", !newestFirst());
  }
  find(".history").addEventListener("scroll", updateEdge, { passive: true });
  // Typing-indicator analogue: addressed members whose own session log says they are working, polled while a thread is open.
  // Shows only the log-derived state (thinking or the tool's name), never tool arguments.
  let workingAt = 0, workingBusy = false;
  async function refreshWorking(force = false) {
    const line = find(".working-line"), thread = currentThread();
    if (!thread || find(".history").hidden || (!force && (workingBusy || Date.now() - workingAt < 4000))) return;
    workingBusy = true; workingAt = Date.now();
    try {
      const { members = [] } = await api("mesh");
      if (currentThread()?.id !== thread.id) return;
      const short = thread.id.slice(0, 8), parts = [];
      for (const m of members.filter(m => m.session && [m.slug, m.name].some(n => n && (thread.to ?? []).includes(n)))) {
        const state = meshState(m);
        if (state !== "working" && state !== "asking") continue;
        const dot = document.createElement("span"); dot.className = "wdot " + state;
        const here = (m.verified?.workingOn ?? []).some(w => String(w.id).includes(short));
        const text = state === "asking" ? "is waiting on a permission prompt" : `is working${m.verified?.detail ? " · " + m.verified.detail : ""}${here ? " · on this thread" : ""}`;
        const span = document.createElement("span"); span.append(dot, `${m.name} ${text}`); parts.push(span);
      }
      line.replaceChildren(...parts.flatMap((p, i) => i ? [document.createElement("br"), p] : [p]));
      line.hidden = !parts.length;
    } catch { line.hidden = true; } finally { workingBusy = false; updateEdge(); }
  }
  setInterval(() => { if (currentThread() && !document.hidden) refreshWorking(); }, 6000);
  function selectThread(id) {
    selectedThread = id;
    replyShots = []; renderReplyShots();
    replyInput.value = replyDrafts.get(id)?.text || "";
    renderHistory();
    find(".thread-back").focus();
  }
  function setFilter(value) {
    historyFilter = value;
    if (["pagehist", "all", "resolved"].includes(value)) loadAllHistory().catch(historyError);
    selectedThread = undefined;
    renderHistory();
    find(`.tab[data-filter="${value}"]`)?.focus();
  }
  function leaveThread() {
    if (history.classList.contains("mini") && !history.classList.contains("full")) { closeHistory(); return; }
    pendingFocus = selectedThread;
    selectedThread = undefined;
    renderHistory();
  }
  // Resolve a thread and land on its neighbour so a run of `r` clears the list.
  function triage(id) {
    const comment = historyComments.find(c => c.id === id);
    if (!comment || historySaving) return;
    if (isNote(comment)) return;
    if (comment.resolved && hasFresh(comment)) {
      const rows = [...find(".thread-list").children].map(card => card.dataset.commentId);
      pendingFocus = rows[rows.indexOf(id) + 1] ?? rows[rows.indexOf(id) - 1];
      markSeen(comment);
      renderHistory();
      return;
    }
    const ids = [...find(".thread-list").children].map(card => card.dataset.commentId);
    const at = ids.indexOf(id);
    pendingFocus = selectedThread === id && comment.resolved ? id : ids[at + 1] ?? ids[at - 1];
    return updateThread({ id: crypto.randomUUID(), resolved: !comment.resolved }, id);
  }
  // Who has resolved: the user and each addressee, as the sectors of a small pie before the thread state.
  const seat = () => settings.roster?.find(row => !row.session)?.slug;
  const othersIn = comment => (comment.to ?? []).filter(name => name !== seat() && !comment.muted?.[name]);
  // Shift+R: ask whoever has not resolved this thread to resolve it or say what is open. Only the people still missing are pinged.
  function pingResolve() {
    const comment = currentThread();
    if (!comment || comment.resolved) { message("Nothing to ping: the thread is resolved", true); return; }
    const missing = resolveMarks(comment).filter(mark => !mark.done && mark.name !== "you").map(mark => mark.name);
    if (!missing.length) { message("Everyone else has resolved", true); return; }
    updateThread({ id: crypto.randomUUID(), reply: "Resolve vote please: resolve if nothing is open from you, or say what is.", to: missing });
    message(`Pinged ${missing.join(", ")}`);
  }
  const resolveMarks = comment => (false ? [{ name: "you", done: Boolean(comment.resolvedBy?.you || comment.resolved) }, ...othersIn(comment).filter(name => settings.team.includes(name)).map(name => ({ name, done: Boolean(comment.resolvedBy?.[name] || comment.resolved) }))] : []);
  // Awaiting: a thread the agent started, still open, with the agent's message last.
  const awaiting = comment => !comment.resolved && !comment.removed && !isNote(comment) && comment.author === "copilot" &&
    (comment.replies.at(-1)?.author ?? "copilot") === "copilot";
    const banners = find(".banners");
  const linkLabel = c => `${c.section} · ${(c.comment || c.quote || "").slice(0, 40)}`;
  // Comments store the canonical 127.0.0.1 origin; keep navigation on the address you opened (e.g. NAME.localhost).
  function here(url) {
    const u = new URL(url);
    if (u.port === location.port && /^(127\.0\.0\.1|localhost|[a-z0-9-]+\.localhost)$/.test(u.hostname)) u.host = location.host;
    return u.href;
  }
  // A "thread xxxxxxxx" mention opens that thread, here or on its own page.
  async function jumpToThreadId(prefix) {
    let found = historyComments.find(c => c.id.startsWith(prefix));
    if (!found) { await loadAllHistory().catch(() => {}); found = historyComments.find(c => c.id.startsWith(prefix)); }
    if (found) goToThread(found); else message(`Thread ${prefix} is not in this store.`, true);
  }
  function goToThread(other) {
    if (other.kind === "session" || pagePath(other.url) === pagePath(location.href)) { openThreadById(other.id); return; }
    sessionStorage.setItem("adr-open-thread", other.id);
    location.assign(here(other.url));
  }
  function renderLinks(comment) {
    const box = find(".thread-links");
    const live = historyComments.filter(c => !c.removed && c.id !== comment.id);
    const out = (comment.refs || []).map(id => live.find(c => c.id === id)).filter(Boolean);
    const back = live.filter(c => c.refs?.includes(comment.id));
    const row = (arrow, other, removable) => {
      const line = document.createElement("span");
      line.className = "link-row";
      const go = document.createElement("button");
      go.type = "button"; go.className = "chip"; go.title = linkLabel(other);
      go.textContent = `${arrow} ${linkLabel(other).slice(0, 34)}`;
      go.addEventListener("click", () => goToThread(other));
      line.append(go);
      if (removable) {
        const drop = document.createElement("button");
        drop.type = "button"; drop.className = "chip chip-x"; drop.textContent = "✕"; drop.title = "Remove link";
        drop.addEventListener("click", () => updateThread({ id: crypto.randomUUID(), removeRefs: [other.id] }));
        line.append(drop);
      }
      return line;
    };
    const picker = document.createElement("select");
    picker.append(new Option("+ link", ""));
    picker.title = "Link to another thread";
    for (const c of live) if (!c.resolved && !out.includes(c)) picker.append(new Option(linkLabel(c), c.id));
    picker.addEventListener("change", () => picker.value && updateThread({ id: crypto.randomUUID(), addRefs: [picker.value] }));
    const made = Object.entries(pageLinks).filter(([link]) => cameFrom(link, comment)).map(([link, page]) => {
      const go = document.createElement("a");
      go.className = "chip"; go.href = link; go.title = `Page created from this thread${page.author ? ` by ${page.author}` : ""}`;
      go.textContent = `📄 ${(page.title || link).slice(0, 34)}`;
      return go;
    });
    box.replaceChildren(...out.map(c => row("→", c, true)), ...back.map(c => row("←", c, false)), ...made, picker);
  }
  // Cycle through threads awaiting you, across pages; remembers the last stop.
  // Needs your eyes: the agent started it and waits, or it has an agent reply you have not seen (resolved ones only if the reply came after resolving).
  const attention = comment => !comment.removed && !isNote(comment) && (awaiting(comment) || hasFresh(comment));
  function jumpToAwaiting(step) {
    const queue = historyComments.filter(attention).sort((x, y) => new Date(x.at) - new Date(y.at));
    if (!queue.length) { message("Nothing awaiting you"); return; }
    const last = queue.findIndex(c => c.id === sessionStorage.getItem("adr-beacon"));
    const next = queue[(last + step + queue.length) % queue.length];
    sessionStorage.setItem("adr-beacon", next.id);
    message(`Awaiting ${(last + step + queue.length) % queue.length + 1}/${queue.length}`);
    goToThread(next);
  }
  // From a page bubble: a compact thread window (no list, tabs or rail); full screen (f) brings back the whole UI.
  async function openThreadMini(id) {
    await openThreadById(id);
    history.classList.add("mini");
    history.classList.remove("full");
  }
  async function openThreadById(id) {
    await openHistory();
    if (!historyComments.some(c => c.id === id)) await loadAllHistory();
    selectedThread = id;
    replyInput.value = replyDrafts.get(id)?.text || "";
    renderHistory();
  }
  const syncBanners = () => {
    const banners = find(".banners"), hide = !history.hidden || !panel.hidden;
    if (banners.hidden !== hide) banners.hidden = hide;
  };
  function announceAwaiting() {
    const pages = {};
    const colors = {};
    const latest = {};
    const open = {};
    for (const comment of historyComments) if (!comment.removed && !comment.resolved && !isNote(comment) && comment.kind !== "session" && !attention(comment)) {
      const key = pagePath(comment.url);
      open[key] = (open[key] || 0) + 1;
    }
    for (const comment of historyComments) if (attention(comment)) {
      const key = comment.kind === "session" ? "*" : pagePath(comment.url);
      pages[key] = (pages[key] || 0) + 1;
      const at = Date.parse(comment.replies.at(-1)?.at || comment.at) || 0;
      if (!(latest[key] >= at)) { latest[key] = at; colors[key] = comment.color || "yellow"; }
    }
    const total = Object.values(pages).reduce((a, b) => a + b, 0);
    const base = document.title.replace(/^\(\d+\) /, "");
    const here = pagePath(location.href);
    banners.replaceChildren(...historyComments.filter(c => awaiting(c) && (c.kind === "session" || c.kind === "page" && pagePath(c.url) === here)).map(c => {
      const banner = document.createElement("button");
      banner.type = "button";
      banner.className = "banner";
      const label = document.createElement("small");
      label.textContent = c.kind === "session" ? "Copilot · session message" : "Copilot · about this page";
      banner.append(label, (c.comment || "").slice(0, 160));
      banner.addEventListener("click", () => openThreadById(c.id));
      return banner;
    }));
    syncBanners();
    document.title = total ? `(${total}) ${base}` : base;
    document.dispatchEvent(new CustomEvent("preview-comment-awaiting", { detail: { pages, open, total, colors, palette: COLORS } }));
  }
  // The history loads open and recent threads only; older resolved ones come in with loadAllHistory() when something needs them.
  let historyAll = false, historyArchived = 0, historyForce = false;
  // Pages that name the threads they came from (`from:` in their front matter), and their author.
  let pageLinks = {};
  const loadPageLinks = () => api("pagelinks").then(value => { pageLinks = value.pages || {}; if (!history.hidden) renderHistory(); }).catch(() => {});
  const cameFrom = (link, comment) => (pageLinks[link]?.from || []).some(id => comment.id.startsWith(id));
  const hereLink = () => pagePath(location.href);
  // A thread whose text links to the page (a relative or absolute path, with or without .html) is about it too.
  const mentionsPage = (comment, link) => {
    if (link === "/") return false;
    const text = [comment.comment, ...(comment.replies || []).map(reply => reply.comment)].join("\n");
    return new RegExp(`${link.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w/-])`).test(text);
  };
  const threadsAbout = link => historyComments.filter(c => !c.removed && !c.resolved && !isNote(c) && c.kind !== "session" && (pagePath(new URL(c.url, location.origin)) === link || mentionsPage(c, link))).length;
  async function loadAllHistory() {
    if (historyAll) return;
    historyAll = true;
    historyForce = true;
    await refreshHistory();
  }
  async function refreshHistory() {
    // A server older than this client has no /history-recent: fall back to the full history instead of showing nothing.
    let result;
    try { result = await api(historyAll ? "history" : "history-recent"); } catch (error) {
      if (historyAll) throw error;
      historyAll = true;
      result = await api("history");
    }
    sessionId = result.sessionId;
    serverSeenInit = Boolean(result.seenInit);
    historyArchived = result.archived ?? 0;
    if (result.revision < historyRevision && !historyForce) return;
    if (result.revision !== historyRevision || historyForce) {
      historyForce = false;
      historyRevision = result.revision;
      historyComments = result.comments;
      renderHistory();
      announceAwaiting();
    }
  }
  function historyError(error) {
    message(error.message, true);
    if (historyRevision < 0) find(".thread-list").textContent = "History unavailable. Use Refresh to retry.";
  }
  function closeHistory() {
    if (historySaving) return;
    clearInterval(historyTimer);
    shadow.activeElement?.blur();
    history.hidden = true;
    showCaret();
  }
  async function openHistory() {
    if (find("button[type=submit]").disabled) return;
    selecting = false;
    visual = false;
    clearPrefix();
    toggle.textContent = "Comment";
    shadow.activeElement?.blur();
    panel.hidden = true; placeBubbles();
    contextual.hidden = true;
    history.hidden = false;
    history.classList.remove("mini");
    history.classList.toggle("full", localStorage.getItem(FULL_KEY) === "1");
    showCaret();
    message("");
    renderHistory();
    clearInterval(historyTimer);
    const load = () => refreshHistory().catch(historyError);
    loadPageLinks();
    await load();
    if (history.hidden) return;
    clearInterval(historyTimer);
    historyTimer = setInterval(load, 2000);
    (find(".thread-list").querySelector(".thread-card") || find(`.tab[data-filter="${historyFilter}"]`) || find(".history-close")).focus();
  }
  async function updateThread(values, commentId = selectedThread) {
    historySaving = true;
    for (const selector of [".reply-send", ".thread-resolve", ".thread-mute", ".thread-bell", ".thread-back", ".history-close", ".history-toggle", ".toggle"]) find(selector).disabled = true;
    find(".thread-source").setAttribute("aria-disabled", "true");
    replyInput.readOnly = true;
    try {
      const result = await api("updates", { ...values, sessionId, commentId });
      if (values.reply !== undefined) {
        replyDrafts.delete(commentId);
        replyShots = []; renderReplyShots();
        keepDraft("reply:" + commentId, "");
        replyInput.value = "";
        fitReply();
        setReplyTarget(null);
        host.dataset.replyDrafts = String([...replyDrafts.values()].filter(draft => draft.text.trim()).length);
        message(values.reaction ? "Reaction saved" : values.queued ? "Reply queued · delivered when the agent is idle" : "Reply sent · interrupts the agent");
      } else if (values.resolved !== undefined) message(result.resolved ? "Comment resolved" : "Comment reopened");
      else message("Saved");
      if (values.resolved === true && result.resolved) selectedThread = undefined;
      await refreshHistory();
    } catch (error) {
      message(error.message + (values.reply !== undefined ? " Your reply draft is kept; press Reply to retry." : ""), true);
    } finally {
      historySaving = false;
      for (const selector of [".reply-send", ".thread-resolve", ".thread-mute", ".thread-bell", ".thread-back", ".history-close", ".history-toggle", ".toggle"]) find(selector).disabled = false;
      find(".thread-source").removeAttribute("aria-disabled");
      replyInput.readOnly = false;
    }
  }
  find(".export-page").addEventListener("click", () => exportPage());
  find(".published").addEventListener("click", () => settings.published ? window.open(publishedHref() || settings.published, "_blank", "noopener") : message("No published site set yet. Type :published URL", true));
  find(".history-toggle").addEventListener("click", () => history.hidden ? openHistory() : closeHistory());
  find(".history-close").addEventListener("click", closeHistory);
  find(".history-refresh").addEventListener("click", () => refreshHistory().catch(historyError));
  find(".thread-back").addEventListener("click", () => {
    leaveThread();
  });
  find(".thread-quote").addEventListener("click", () => {
    const m = find(".thread-quote").textContent.match(/^Video (.+) @ (\d+):([\d.]+)$/);
    const video = m && findVideo(document.querySelector(".vp-doc") || document, m[1]);
    if (!video) return;
    video.currentTime = Number(m[2]) * 60 + Number(m[3]);
    closeHistory();
    video.scrollIntoView({ block: "center" });
  });
  find(".thread-source").addEventListener("click", event => {
    if (historySaving) event.preventDefault();
    else closeHistory();
  });
  replyInput.addEventListener("input", () => {
    replyDrafts.set(selectedThread, { ...replyDrafts.get(selectedThread), text: replyInput.value });
    keepDraft("reply:" + selectedThread, replyInput.value);
    host.dataset.replyDrafts = String([...replyDrafts.values()].filter(draft => draft.text.trim()).length);
  });
  let replyTo = new Set();
  const replyAssist = attachAssist(replyInput, () => replyTo, find(".to-reply"), true);
  let quoteWhisper = false;
  function renderReplyTo(comment) {
    quoteWhisper = false;
    replyTo = new Set(comment?.to?.length ? comment.to : defaultTo());
    chipRow(find(".to-reply"), replyTo, () => replyAssist.update(), true);
  }
  // Replying to one message (optionally one highlighted passage of it): the reply is linked to it.
  let replyTarget = null;
  function setReplyTarget(target) {
    replyTarget = target;
    const row = find(".reply-target");
    row.hidden = !target;
    if (target) row.firstElementChild.textContent = `↩ ${target.author}: “${target.quote.slice(0, 160)}${target.quote.length > 160 ? "…" : ""}”`;
  }
  find(".reply-target button").addEventListener("click", () => setReplyTarget(null));
  // The selection as Markdown: table rows keep their cells (| a | b |), other text its line breaks.
  function selectedMarkdown(range) {
    const holder = document.createElement("div");
    holder.append(range.cloneContents());
    let rows = [...holder.querySelectorAll("tr")];
    // A selection inside one row has no <tr> in the clone, only its cells.
    if (!rows.length && holder.querySelector("th, td")) { const row = document.createElement("tr"); row.append(...holder.querySelectorAll("th, td")); rows = [row]; }
    if (!rows.length) return holder.textContent.trim();
    return rows.map((row, i) => {
      const line = `| ${[...row.children].map(cell => cell.textContent.trim()).join(" | ")} |`;
      return i === 0 ? `${line}\n|${" --- |".repeat(row.children.length)}` : line;
    }).join("\n");
  }
  const autoSized = CSS.supports("field-sizing", "content");
  function fitReply() {
    if (autoSized) return;
    replyInput.style.height = "auto";
    replyInput.style.height = `${Math.min(replyInput.scrollHeight + 2, 240)}px`;
  }
  replyInput.addEventListener("input", fitReply);
  textarea.addEventListener("input", () => keepDraft(pageDraftKey(), textarea.value));
  textarea.addEventListener("input", () => { if (!autoSized) { textarea.style.height = "auto"; textarea.style.height = `${Math.min(textarea.scrollHeight + 2, 240)}px`; } });
  // Q quotes and whispers to the quoted agent; further Q on other agents add them, and a plain q goes back to the whole room.
  function replyToMessage(item, whisper = false) {
    const note = item?.closest?.(".note");
    if (!note?.dataset.mid) { message("Focus a message (j/k), optionally select text in it, then q", true); return; }
    const picked = shadow.getSelection?.() ?? getSelection();
    let quote = picked.rangeCount && note.contains(picked.getRangeAt(0).commonAncestorContainer) ? selectedMarkdown(picked.getRangeAt(0)) : "";
    quote ||= (note.querySelector(".body p")?.textContent || "").trim();
    const author = note.classList.contains("copilot") ? note.dataset.from || "Copilot" : "You";
    quote = quote.slice(0, 600);
    // Each q adds another quote to the draft, so a reply can answer several passages in the order they are placed.
    const draft = replyInput.value;
    replyInput.value = `${draft}${draft && !draft.endsWith("\n\n") ? (draft.endsWith("\n") ? "\n" : "\n\n") : ""}${quote.split("\n").map(line => `> ${line}`).join("\n")}\n\n`;
    replyInput.setSelectionRange(replyInput.value.length, replyInput.value.length);
    fitReply();
    if (!replyTarget) setReplyTarget({ id: note.dataset.mid, author, quote });
    const name = whisper && note.classList.contains("copilot") ? recipientFor(author) : undefined;
    if (name) {
      if (!quoteWhisper) { quoteWhisper = true; replyTo.clear(); }
      replyTo.add(name);
    } else if (whisper) message("Q whispers to an agent; this message is not from one", true);
    else if (quoteWhisper) renderReplyTo(currentThread());
    if (name) chipRow(find(".to-reply"), replyTo, () => replyAssist.update(), true);
    replyAssist.update();
    replyInput.focus();
  }
  find(".reply-form").addEventListener("submit", event => {
    event.preventDefault();
    if (!replyInput.value.trim() || historySaving) return;
    const draft = replyDrafts.get(selectedThread) || {};
    if (!draft.id || draft.submitted !== replyInput.value) draft.id = crypto.randomUUID();
    draft.submitted = replyInput.value;
    replyDrafts.set(selectedThread, draft);
    const target = replyTarget;
    const queued = takeQueued(find(".int-reply"));
    // "/w name[,name] text" whispers: only those agents get it.
    let text = replyInput.value, whisper;
    replyAssist.addMentions(text);
    const { quote: quoted, rest } = splitQuote(text);
    const w = /^\/w[ \t]+([\w.,-]+)[ \t]+([\s\S]+)$/.exec(rest);
    if (w) {
      const names = w[1].split(",").filter(Boolean).map(recipientFor);
      if (names.some(name => !name)) { message(`/w: unknown name in "${w[1]}". Use team names, e.g. /w sim-agent text`, true); return; }
      whisper = new Set(names); text = quoted + w[2];
    }
    // Picking fewer than the whole room is a whisper to the picked members; the default (everyone) is a normal room message.
    // Only names shown as chips count: a thread's `to` can also hold the owner or you, who have no chip.
    const room = othersIn(currentThread() || {}).filter(name => recipients().includes(name)), chosen = !find(".to-reply").hidden ? [...replyTo].filter(name => recipients().includes(name)) : [];
    if (!whisper && chosen.length && room.some(name => !replyTo.has(name))) whisper = new Set(chosen);
    const shots = replyShots.map(shot => shot.id);
    updateThread({ id: draft.id, reply: text, ...(shots.length ? { images: shots } : {}), ...(whisper ? { whisper: true, to: [...whisper] } : {}), ...(queued ? { queued: true } : {}), ...(target ? { inReplyTo: { id: target.id, quote: target.quote } } : {}), ...(whisper || !chosen.length ? {} : { to: chosen }) });
    if (!whisper) rememberTo(replyTo);
  });
  find(".thread-id").addEventListener("click", () => { const id = selectedThread; if (id) navigator.clipboard?.writeText(id.slice(0, 8)).then(() => message(`Copied ${id.slice(0, 8)}`)); });
  find(".thread-mute").addEventListener("click", () => {
    const button = find(".thread-mute");
    updateThread({ id: crypto.randomUUID(), mute: !button.dataset.muted });
  });
  find(".thread-bell").addEventListener("click", async () => {
    const comment = historyComments.find(c => c.id === selectedThread);
    if (!comment) return;
    try {
      const { rung, unreachable, reasons = {} } = await api("bell", { id: comment.id });
      message(`🔔 Rung: ${rung.join(", ") || "nobody"}${unreachable.length ? `. Not reachable: ${unreachable.map(name => reasons[name] ? `${name} (${reasons[name]})` : name).join(", ")}` : ""}`);
    } catch (error) { message(error.message, true); }
  });
  find(".thread-resolve").addEventListener("click", () => {
    const comment = historyComments.find(c => c.id === selectedThread);
    if (comment && isNote(comment)) {
      pendingFocus = undefined;
      selectedThread = undefined;
      updateThread({ id: crypto.randomUUID(), removed: true }, comment.id).then(applyMarks);
    } else triage(selectedThread);
  });
  let draftImages = [];
  let composeTo = new Set();
  const composeAssist = attachAssist(textarea, () => composeTo, find(".to-new"));
  const shots = find(".shots");
  function renderShots() {
    shots.replaceChildren(...draftImages.map(shot => {
      const item = document.createElement("div");
      item.className = "shot";
      const image = document.createElement("img");
      image.src = shot.url;
      image.alt = "Region screenshot to attach";
      image.addEventListener("load", () => { if (!panel.hidden && targetAnchor) position(panel, targetAnchor); });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.title = "Remove screenshot";
      remove.textContent = "×";
      remove.addEventListener("click", () => { draftImages = draftImages.filter(other => other !== shot); renderShots(); });
      item.append(image, remove);
      return item;
    }));
    placeBubbles();
    if (!panel.hidden && targetAnchor) position(panel, targetAnchor);
  }
  const regionLayer = find(".region");
  const regionBox = find(".region-box");
  let regioning = false;
  let displayStream;
  let displayVideo;
  async function frameSource() {
    const live = displayStream?.getVideoTracks()[0]?.readyState === "live";
    if (!live) {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: "browser" }, audio: false, preferCurrentTab: true, selfBrowserSurface: "include",
      });
      const track = stream.getVideoTracks()[0];
      const surface = track.getSettings().displaySurface;
      if (surface && surface !== "browser") {
        stream.getTracks().forEach(item => item.stop());
        throw new Error("Share this browser tab (not a window or screen) so the region matches the page.");
      }
      displayStream = stream;
      displayVideo = document.createElement("video");
      displayVideo.muted = true;
      displayVideo.srcObject = stream;
      track.addEventListener("ended", () => { displayStream = undefined; });
      await displayVideo.play();
    }
    return displayVideo;
  }
  function pickRegion() {
    return new Promise(resolve => {
      let start;
      const finish = rect => {
        document.removeEventListener("keydown", onKey, true);
        regionLayer.hidden = true;
        regionBox.hidden = true;
        resolve(rect);
      };
      const onKey = event => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopImmediatePropagation();
        finish(null);
      };
      const rectOf = event => ({
        x: Math.min(start.x, event.clientX), y: Math.min(start.y, event.clientY),
        width: Math.abs(event.clientX - start.x), height: Math.abs(event.clientY - start.y),
      });
      regionLayer.onpointerdown = event => {
        start = { x: event.clientX, y: event.clientY };
        regionLayer.setPointerCapture(event.pointerId);
        regionBox.hidden = false;
        regionLayer.onpointermove(event);
      };
      regionLayer.onpointermove = event => {
        if (!start) return;
        const rect = rectOf(event);
        Object.assign(regionBox.style, { left: rect.x + "px", top: rect.y + "px", width: rect.width + "px", height: rect.height + "px" });
      };
      regionLayer.onpointerup = event => {
        if (!start) return;
        const rect = rectOf(event);
        finish(rect.width >= 8 && rect.height >= 8 ? rect : null);
      };
      regionLayer.onpointercancel = () => finish(null);
      docOn("keydown", onKey, true);
      regionLayer.hidden = false;
    });
  }
  const nextFrame = video => new Promise(done => {
    const timer = setTimeout(done, 400);
    video.requestVideoFrameCallback?.(() => { clearTimeout(timer); done(); });
  });
  // Resolves to { id, url, element } once the cropped PNG is stored, or null if cancelled.
  async function captureRegion() {
    if (regioning) return null;
    if (!navigator.mediaDevices?.getDisplayMedia) {
      message("Region screenshots need a browser with screen capture (getDisplayMedia).", true);
      return null;
    }
    regioning = true;
    try {
      const video = await frameSource();
      message("");
      const rect = await pickRegion();
      if (!rect) return null;
      // The overlay is hidden so it is not in the crop, unless an overlay panel is what is being captured.
      const capturingOverlay = !history.hidden || !panel.hidden || !pop.hidden;
      if (!capturingOverlay) host.style.visibility = "hidden";
      await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
      await nextFrame(video);
      await new Promise(done => setTimeout(done, 60));
      const scale = video.videoWidth / innerWidth;
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(rect.width * scale);
      canvas.height = Math.round(rect.height * scale);
      canvas.getContext("2d").drawImage(video, rect.x * scale, rect.y * scale, rect.width * scale, rect.height * scale, 0, 0, canvas.width, canvas.height);
      const element = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
      host.style.visibility = "";
      const blob = await new Promise(done => canvas.toBlob(done, "image/png"));
      if (!blob) throw new Error("The region could not be captured.");
      const response = await fetch("/__preview_comments/attachments", {
        method: "POST", headers: { "Content-Type": "image/png", "X-Preview-Comment": "1" }, body: blob,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      imageUrls.set(result.id, Promise.resolve(URL.createObjectURL(blob)));
      return { id: result.id, url: await imageUrls.get(result.id), element, region: regionOf(element, rect) };
    } catch (error) {
      message(error.name === "NotAllowedError" ? "Screen capture was not allowed." : error.message, true);
      return null;
    } finally {
      host.style.visibility = "";
      regioning = false;
    }
  }
  // Where a region was drawn, as child indices from .vp-doc to the element under it and fractions of that element's box, so the outline follows layout changes.
  function regionOf(element, rect) {
    const doc = document.querySelector(".vp-doc");
    if (!element || !doc?.contains(element)) return null;
    const holds = node => { const b = node.getBoundingClientRect(); return b.left <= rect.x + 1 && b.top <= rect.y + 1 && b.right >= rect.x + rect.width - 1 && b.bottom >= rect.y + rect.height - 1; };
    while (element !== doc && !holds(element)) element = element.parentElement;
    const path = [];
    for (let node = element; node !== doc; node = node.parentElement) path.unshift([...node.parentElement.children].indexOf(node));
    const box = element.getBoundingClientRect();
    if (!(box.width > 0 && box.height > 0) || path.length > 32) return null;
    return { path, box: [(rect.x - box.left) / box.width, (rect.y - box.top) / box.height, rect.width / box.width, rect.height / box.height].map(n => Math.round(n * 1e4) / 1e4) };
  }
  function regionRect(doc, region) {
    let node = doc;
    for (const index of region.path) node = node?.children[index];
    if (!node) return null;
    const box = node.getBoundingClientRect(), [fx, fy, fw, fh] = region.box;
    return { left: box.left + fx * box.width, top: box.top + fy * box.height, right: box.left + (fx + fw) * box.width, bottom: box.top + (fy + fh) * box.height };
  }
  function addDraftImage(shot) {
    if (draftImages.length >= 4) { message("A comment can carry at most 4 screenshots.", true); return; }
    draftImages.push(shot);
    renderShots();
  }
  async function regionComment() {
    const shot = await captureRegion();
    if (!shot) return;
    const doc = document.querySelector(".vp-doc");
    const element = shot.element && doc.contains(shot.element) ? shot.element : doc;
    const text = selection();
    open(text || context(element, "figure", "Region screenshot"), text ? undefined : element);
    addDraftImage(shot);
  }
  docOn("preview-comment-region", () => regionComment());
  // Editable tables (`{editable}` under a table): double-click a cell to edit its markdown; Enter saves into the page file, Esc cancels.
  const editStyle = document.createElement("style");
  editStyle.textContent = "td.adr-edit-cell{cursor:cell;border-bottom:1px dotted #8b949e}td.adr-edit-cell:hover{background:#ffffff14}td.adr-editing{padding:0!important}td.adr-editing input{width:100%;box-sizing:border-box;font:inherit;color:inherit;background:#0d1117;border:2px solid #388bfd;padding:6px 10px;margin:0}";
  document.head.append(editStyle);
  const markEditable = () => document.querySelectorAll("tr[data-adr-edit]:not([data-adr-marked])").forEach(row => {
    row.dataset.adrMarked = "1";
    row.dataset.adrCols.split(",").filter(Boolean).forEach(col => row.cells[Number(col)]?.classList.add("adr-edit-cell"));
  });
  new MutationObserver(markEditable).observe(document.body, { childList: true, subtree: true });
  markEditable();
  docOn("dblclick", async event => {
    const cell = event.target.closest?.("td.adr-edit-cell");
    if (!cell || cell.classList.contains("adr-editing")) return;
    event.preventDefault();
    getSelection()?.removeAllRanges();
    const tr = cell.parentElement;
    const where = { url: location.href, table: Number(tr.dataset.adrEdit), row: Number(tr.dataset.adrRow), col: cell.cellIndex };
    let current;
    try { current = await api("table-edit", where); } catch (error) { return message(error.message, true); }
    const shown = [...cell.childNodes];
    const input = document.createElement("input");
    input.value = current.raw;
    cell.classList.add("adr-editing");
    cell.replaceChildren(input);
    input.focus();
    let done = false;
    const close = () => { done = true; cell.classList.remove("adr-editing"); cell.replaceChildren(...shown); };
    input.addEventListener("keydown", async key => {
      key.stopPropagation();
      if (key.key === "Escape") close();
      else if (key.key === "Enter") {
        done = true;
        try { await api("table-edit", { ...where, value: input.value, hash: current.hash }); cell.classList.remove("adr-editing"); cell.textContent = input.value; message("Saved to the page file"); }
        catch (error) { done = false; message(error.message, true); }
      }
    });
    input.addEventListener("blur", () => { if (!done) close(); });
  });
  // Source view: `e` opens the markdown around the caret (the block plus 8 lines each way) in a float; :w writes the page file and the page re-renders in place.
  const sourcePanel = find(".source-panel"), sourceText = find(".source-text"), sourceStatus = find(".source-status");
  let source;
  const sourceOpen = () => !sourcePanel.hidden;
  const sourceNote = (text, error = false) => { sourceStatus.textContent = text; sourceStatus.style.color = error ? "#f38ba8" : ""; };
  function sourceShow(win, hash) {
    source = { from: win.from, to: win.to, hash };
    sourceText.value = win.raw;
    find(".source-info").textContent = `lines ${win.from + 1}–${win.to} · :w saves · :q closes`;
  }
  async function sourceSave(quit) {
    try {
      const done = await api("source-edit", { url: location.href, from: source.from, to: source.to, value: sourceText.value, hash: source.hash });
      source = { from: source.from, to: source.from + sourceText.value.split("\n").length, hash: done.hash };
      sourceNote("Written to the page file");
      if (quit) sourcePanel.hidden = true;
    } catch (error) { sourceNote(error.message, true); }
  }
  async function editSource() {
    const doc = document.querySelector(".vp-doc");
    const node = getSelection().focusNode;
    let block = (node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement)?.closest("[data-adr-src]");
    if (!block || !doc?.contains(block)) {
      block = [...doc.querySelectorAll("[data-adr-src]")].filter(el => el.parentElement === doc || el.parentElement?.parentElement === doc)
        .find(el => el.getBoundingClientRect().bottom > innerHeight / 3);
    }
    if (!block) return message("No editable block here.", true);
    const [start, end] = block.dataset.adrSrc.split(",").map(Number);
    let current;
    try { current = await api("source-edit", { url: location.href, start, end }); } catch (error) { return message(error.message, true); }
    sourceShow(current, current.hash);
    sourceNote("");
    sourcePanel.hidden = false;
    sourceText.focus();
    const upto = current.raw.split("\n").slice(0, current.focus[0]).join("\n").length;
    const at = upto ? upto + 1 : 0;
    sourceText.setSelectionRange(at, at);
    sourceText.scrollTop = 0;
  }
  find(".source-close").addEventListener("click", () => { sourcePanel.hidden = true; });
  sourcePanel.addEventListener("keydown", event => { if (event.key === "Escape" && event.target !== sourceText) sourcePanel.hidden = true; });
  docOn("keydown", event => {
    if (event.key !== KM.page.edit || event.isComposing || event.repeat || !vimEnabled || event.ctrlKey || event.metaKey || event.altKey ||
        sourceOpen() || !history.hidden || !panel.hidden || !pop.hidden || !document.querySelector(".vp-doc") ||
        event.composedPath().some(node => node.matches?.("input, textarea, select, button, [contenteditable]:not([contenteditable='false']), [role='textbox']"))) return;
    event.preventDefault();
    editSource();
  });
  async function regionDraft() {
    const shot = await captureRegion();
    if (!shot) return;
    addDraftImage(shot);
    textarea.focus();
  }
  async function regionThread(addTo) {
    const shot = await captureRegion();
    if (shot) await addTo([shot.id]);
  }
  const branchButton = find(".thread-branch");
  branchButton.addEventListener("mousedown", event => event.preventDefault());
  // Quote = the text selected in the thread, else the focused message (keyboard use).
  async function branchThread() {
    const parent = currentThread();
    const picked = (shadow.getSelection?.() ?? getSelection());
    const messages = find(".thread-messages");
    let quote = picked.toString().trim();
    let note = picked.rangeCount ? picked.getRangeAt(0).commonAncestorContainer : null;
    note = note && messages.contains(note) ? (note.closest ? note : note.parentElement).closest(".note") : null;
    if (!note) {
      note = [...messages.children].find(node => node === shadow.activeElement || node.contains(shadow.activeElement)) || (newestFirst() ? messages.firstElementChild : messages.lastElementChild);
      quote = "";
    }
    quote ||= (note?.querySelector(".body, p, div")?.textContent || note?.textContent || "").trim();
    if (!parent || !quote) { message("Select text in this thread, or focus a message (j/k), then n", true); return; }
    // The child thread goes to whoever wrote the quoted message, and links back to this thread.
    const items = [parent, ...parent.replies];
    const at = items.findIndex(m => m.id === note?.dataset.mid);
    let to = recipientFor(items[at]?.from ?? "") ? [recipientFor(items[at].from)] : undefined;
    for (let i = at; i >= 0 && !to; i--) if (items[i].author !== "copilot" && items[i].to?.length) to = items[i].to;
    await open({ kind: parent.kind, url: parent.url, section: parent.section, anchor: parent.anchor, quote: quote.slice(0, 1000) }, undefined);
    branchOf = parent.id;
    if (to) { composeTo = new Set(to); chipRow(find(".to-new"), composeTo); }
  }
  branchButton.addEventListener("click", branchThread);
  // Full screen is a preference: a reload or a new page opens the panel the same size.
  const FULL_KEY = "preview-comments-full";
  history.classList.toggle("full", localStorage.getItem(FULL_KEY) === "1");
  find(".history-full").addEventListener("click", () => {
    const full = history.classList.toggle("full");
    try { localStorage.setItem(FULL_KEY, full ? "1" : "0"); } catch { /* storage off */ }
  });
  find(".attach-region").addEventListener("click", regionDraft);
  // Dropped or pasted images are re-encoded as PNG, the only format the store accepts.
  async function uploadImage(file) {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width; canvas.height = bitmap.height;
    canvas.getContext("2d").drawImage(bitmap, 0, 0);
    const blob = await new Promise(done => canvas.toBlob(done, "image/png"));
    const response = await fetch("/__preview_comments/attachments", { method: "POST", headers: { "Content-Type": "image/png", "X-Preview-Comment": "1" }, body: blob });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    imageUrls.set(result.id, Promise.resolve(URL.createObjectURL(blob)));
    return { id: result.id, url: imageUrls.get(result.id) && await imageUrls.get(result.id) };
  }
  function imageFiles(transfer) {
    return [...(transfer?.files || [])].filter(file => file.type.startsWith("image/"));
  }
  function acceptImages(target, onFiles) {
    const take = async (files, event) => {
      if (!files.length) return;
      event.preventDefault();
      try { await onFiles(await Promise.all(files.slice(0, 4).map(uploadImage))); } catch (error) { message(error.message, true); }
    };
    target.addEventListener("paste", event => take(imageFiles(event.clipboardData), event));
    target.addEventListener("dragover", event => { if (event.dataTransfer?.types.includes("Files")) event.preventDefault(); });
    target.addEventListener("drop", event => take(imageFiles(event.dataTransfer), event));
  }
  acceptImages(find(".panel"), shots => { shots.forEach(addDraftImage); });
  // Images pasted or dropped on an open thread go with the reply being written, not onto the thread itself.
  let replyShots = [];
  const shotRow = (() => { const row = document.createElement("div"); row.className = "thumbs reply-shots"; replyInput.before(row); return row; })();
  function renderReplyShots() {
    shotRow.replaceChildren(...replyShots.map(shot => {
      const item = document.createElement("div");
      item.className = "shot";
      const image = document.createElement("img");
      image.src = shot.url; image.alt = "Attached to your reply";
      const remove = document.createElement("button");
      remove.type = "button"; remove.title = "Remove image"; remove.textContent = "×";
      remove.addEventListener("click", () => { replyShots = replyShots.filter(other => other !== shot); renderReplyShots(); });
      item.append(image, remove);
      return item;
    }));
  }
  acceptImages(find(".history"), shots => {
    if (!selectedThread) return message("Open a thread to attach images to it", true);
    replyShots = [...replyShots, ...shots].slice(0, 4);
    renderReplyShots();
    replyInput.focus();
  });
  find(".react").addEventListener("click", event => {
    const emoji = event.target.dataset?.react;
    if (emoji && selectedThread) updateThread({ id: crypto.randomUUID(), reply: emoji, reaction: true });
  });
  find(".thread-region").addEventListener("click", () => regionThread(ids => updateThread({ id: crypto.randomUUID(), addImages: ids })));
  docOn("keydown", event => {
    if (history.hidden || !vimEnabled || historySaving || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    const field = shadow.activeElement;
    if (field?.matches("textarea, input, select")) return;
    const cards = [...find(".thread-list").querySelectorAll(".thread-card")];
    const ids = cards.map(card => card.dataset.commentId);
    const at = cards.indexOf(field);
    const step = delta => {
      const next = cards[Math.max(0, Math.min(cards.length - 1, (at < 0 ? (delta > 0 ? -1 : cards.length) : at) + delta))];
      next?.focus();
      next?.scrollIntoView({ block: "nearest" });
    };
    const key = event.key;
    let handled = true;
    const values = FILTERS.map(([value]) => value);
    if (key === "f") { event.preventDefault(); find(".history-full").click(); return; }
    const tabKey = { P: "page", H: "pagehist", O: "unresolved", R: "resolved", A: "all" }[key];
    if (!selectedThread && tabKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
      setFilter(tabKey);
    } else if (!selectedThread && field?.classList.contains("tab")) {
      const i = values.indexOf(field.dataset.filter);
      if ((key === "l" || key === "ArrowRight") && i < values.length - 1) setFilter(values[i + 1]);
      else if ((key === "h" || key === "ArrowLeft") && i > 0) setFilter(values[i - 1]);
      else if (key === "j" || key === "ArrowDown") cards[0]?.focus();
      else if (key === "G") step(Infinity);
      else handled = key === "h" || key === "l";
    } else if (selectedThread) {
      const here = ids.indexOf(selectedThread);
      if (key === "h" || key === "ArrowLeft") leaveThread();
      else if (key === "r") triage(selectedThread);
      else if (readState && (key === "p" || key === "<" || key === ">")) readerStep(key === "p" ? 0 : key === "<" ? -1 : 1);
      else if (key === "p") readThreads([currentThread()]);
      else if (key === "q") replyToMessage(field);
      else if (key === "Q") replyToMessage(field, true);
      else if (key === "R") pingResolve();
      else if (key === "u") field.querySelector?.(".quote-ref")?.click();
      else if (key === "i") replyInput.focus();
      else if (key === "n") branchThread();
      else if (key === "o") find(".thread-source").click();
      else if (key === KM.page.region) find(".thread-region").click();
      else if (key === "J" && ids[here + 1]) selectThread(ids[here + 1]);
      else if (key === "K" && here > 0) selectThread(ids[here - 1]);
      else if (key === "j" || key === "k" || key === "ArrowDown" || key === "ArrowUp") {
        const items = [...find(".thread-messages").children];
        const down = key === "j" || key === "ArrowDown";
        const next = items[items.indexOf(field) + (down ? 1 : -1)] || (field === find(".thread-back") && down ? items[0] : undefined);
        if (next) { next.focus(); next.scrollIntoView({ block: "nearest" }); }
        else find(".history").scrollBy({ top: down ? 120 : -120 });
      } else if (key === "g" || key === "G") (key === "g" ? find(".thread-messages").firstElementChild : find(".thread-messages").lastElementChild)?.focus();
      else handled = false;
      if (key === "o") event.preventDefault();
    } else if (key === "j" || key === "ArrowDown") step(1);
    else if (key === "k" || key === "ArrowUp") { if (at <= 0) find(`.tab[data-filter="${historyFilter}"]`)?.focus(); else step(-1); }
    else if (key === "g") step(-Infinity);
    else if (key === "G") step(Infinity);
    else if (key === "l" || key === "ArrowRight") { if (at >= 0) cards[at].click(); }
    else if (key === "r") { if (at >= 0) triage(ids[at]); }
    else if (readState && (key === "p" || key === "<" || key === ">")) readerStep(key === "p" ? 0 : key === "<" ? -1 : 1);
    else if (key === "p") { if (at >= 0) readThreads([historyComments.find(c => c.id === ids[at])]); }
    else if (key === "o") { if (at >= 0) { selectThread(ids[at]); find(".thread-source").click(); } }
    else if (key === "[" || key === "]") {
      setFilter(values[(values.indexOf(historyFilter) + (key === "]" ? 1 : values.length - 1)) % values.length]);
    } else handled = false;
    if (handled) event.preventDefault();
  });
  // What's new: pages changed since you last left them, newest first, then the changed lines of one page. Vim keys throughout.
  const whatsPanel = find(".whats-panel"), whatsBody = find(".whats-body"), whatsHint = find(".whats-hint");
  const whats = { pages: [], i: 0, view: "list", hunk: 0, byName: false };
  const agoText = iso => { const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000)); return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
  function whatsDraw() {
    const sorted = [...whats.pages].sort(whats.byName ? (a, b) => a.slug.localeCompare(b.slug) : (a, b) => b.changedAt.localeCompare(a.changedAt));
    whats.sorted = sorted;
    whats.i = Math.min(whats.i, Math.max(0, sorted.length - 1));
    if (whats.view === "list") {
      whatsHint.textContent = `j/k move · l or Enter see changes · t threads · O new tab · m seen · M all seen · s sort (${whats.byName ? "name" : "newest"}) · Esc`;
      whatsBody.replaceChildren(...(sorted.length ? sorted.map((page, index) => {
        const row = document.createElement("div");
        row.className = "whats-row" + (index === whats.i ? " on" : "");
        const slug = Object.assign(document.createElement("span"), { className: "slug", textContent: (page.state === "new" ? "new · " : "") + page.slug });
        const add = Object.assign(document.createElement("span"), { className: "add", textContent: page.noCopy ? "" : `+${page.added}` });
        const del = Object.assign(document.createElement("span"), { className: "del", textContent: page.noCopy ? "" : `−${page.removed}` });
        const when = Object.assign(document.createElement("span"), { className: "when", textContent: agoText(page.changedAt) });
        const talk = threadsAbout(pagePath(new URL(page.link, location.origin)));
        row.append(slug, add, del, when, ...(talk ? [Object.assign(document.createElement("span"), { className: "when", title: "Open threads about this page (t)", textContent: `💬 ${talk}` })] : []));
        row.addEventListener("click", () => { whats.i = index; whats.view = "diff"; whats.hunk = 0; whatsDraw(); });
        return row;
      }) : [Object.assign(document.createElement("div"), { textContent: "Nothing changed since you last looked." })]));
      whatsBody.children[whats.i]?.scrollIntoView?.({ block: "nearest" });
      // Preview of the highlighted row: its card (line, state, next), then the first added lines, so a glance says what happened.
      const now = sorted[whats.i];
      if (now) {
        const preview = document.createElement("div");
        preview.className = "whats-preview";
        const card = Object.entries(now.card || {}).map(([k, v]) => `${k}: ${v}`);
        const added = (now.hunks || []).flatMap(h => h.rows.filter(r => r.op === "+").map(r => r.text)).filter(t => t.trim()).slice(0, 3);
        preview.textContent = [...card, ...added.map(t => "+ " + t.trim().slice(0, 140))].join("\n") || (now.noCopy ? "No earlier copy kept." : "");
        if (preview.textContent) whatsBody.append(preview);
      }
      return;
    }
    const page = sorted[whats.i];
    whatsHint.textContent = `${page.slug} · j/k next change · l open page and glow changes · O new tab · h back · m seen · Esc`;
    const nodes = page.noCopy ? [Object.assign(document.createElement("div"), { textContent: "No earlier copy was kept for this page; it will be from now on. Open it with l." })] : page.hunks.map((hunk, index) => {
      const box = document.createElement("div");
      box.className = "whats-hunk" + (index === whats.hunk ? " on" : "");
      for (const row of hunk.rows) {
        const line = document.createElement("div");
        const op = row.op === "+" ? "op-plus" : row.op === "-" ? "op-minus" : "";
        const text = Object.assign(document.createElement("span"), { className: op, textContent: row.op === "-" ? row.text : row.text });
        line.append(Object.assign(document.createElement("span"), { className: "ln", textContent: `${row.op} ${String(row.line).padStart(3)} ` }), text);
        box.append(line);
      }
      return box;
    });
    whatsBody.replaceChildren(...nodes);
    whatsBody.children[whats.hunk]?.scrollIntoView?.({ block: "nearest" });
  }
  async function whatsOpen() {
    try {
      whats.pages = (await api("whatsnew")).pages;
      whats.view = "list"; whats.i = 0;
      // Reopening keeps your place: the page you left from is highlighted again.
      const last = sessionStorage.getItem("adr-whats-at");
      const back = last ? [...whats.pages].sort(whats.byName ? (a, b) => a.slug.localeCompare(b.slug) : (a, b) => b.changedAt.localeCompare(a.changedAt)).findIndex(p => p.link === last) : -1;
      if (back >= 0) whats.i = back;
      whatsPanel.hidden = false;
      whatsDraw();
      whatsPanel.focus?.();
    } catch (error) { message(error.message, true); }
  }
  const whatsMark = async all => {
    const page = whats.sorted?.[whats.i];
    try {
      await api("viewed", all ? { all: true } : { path: page.link });
      whats.pages = (await api("whatsnew")).pages; whats.view = "list";
      await viewedSync();
      whatsDraw();
    } catch (error) { message(error.message, true); }
  };
  // Opening a page from here glows the passages that changed; the list of them travels in localStorage so a new tab gets it too.
  function whatsGo(newTab) {
    const page = whats.sorted[whats.i];
    const lines = page.hunks.flatMap(hunk => hunk.rows.filter(row => row.op === "+").map(row => row.text)).filter(text => text.trim()).slice(0, 300);
    localStorage.setItem("adr-glow", JSON.stringify({ link: page.link.replace(/\/$/, "") || "/", lines, at: Date.now() }));
    sessionStorage.setItem("adr-whats-at", page.link);
    if (newTab) { window.open(page.link, "_blank"); return; }
    whatsPanel.hidden = true;
    location.assign(page.link);
  }
  find(".whats-close").addEventListener("click", () => { whatsPanel.hidden = true; });
  commands.new = () => whatsOpen();
  commands.threads = async () => { await openHistory(); setFilter("page"); };
  docOn("keydown", event => {
    const field = shadow.activeElement?.matches?.("textarea, input, select") || document.activeElement?.matches?.("input, textarea, select, [contenteditable]");
    if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    if (whatsPanel.hidden) {
      if (event.key === "n" && vimEnabled && !field && history.hidden && panel.hidden && helpPanel.hidden) { event.preventDefault(); event.stopImmediatePropagation(); whatsOpen(); }
      return;
    }
    const key = event.key, last = (whats.view === "list" ? whats.sorted.length : whats.sorted[whats.i]?.hunks.length || 1) - 1;
    const move = delta => { whats[whats.view === "list" ? "i" : "hunk"] = Math.max(0, Math.min(last, whats[whats.view === "list" ? "i" : "hunk"] + delta)); whatsDraw(); };
    if (key === "Escape" || key === "q") whatsPanel.hidden = true;
    else if (key === "j" || key === "ArrowDown") move(1);
    else if (key === "k" || key === "ArrowUp") move(-1);
    else if (key === "g") move(-1e6);
    else if (key === "G") move(1e6);
    else if (key === "s" && whats.view === "list") { whats.byName = !whats.byName; whatsDraw(); }
    else if (key === "m") { if (whats.sorted[whats.i]) whatsMark(false); }
    else if (key === "M") whatsMark(true);
    else if ((key === "l" || key === "ArrowRight" || key === "Enter") && whats.sorted[whats.i]) {
      if (whats.view === "list") { whats.view = "diff"; whats.hunk = 0; whatsDraw(); }
      else whatsGo(false);
    } else if (key === "t" && whats.sorted[whats.i]) { sessionStorage.setItem("adr-open-threads", "1"); sessionStorage.setItem("adr-whats-at", whats.sorted[whats.i].link); whatsPanel.hidden = true; location.assign(whats.sorted[whats.i].link); }
    else if (key === "O" && whats.sorted[whats.i]) whatsGo(true);
    else if ((key === "h" || key === "ArrowLeft") && whats.view === "diff") { whats.view = "list"; whatsDraw(); }
    else return;
    event.preventDefault(); event.stopImmediatePropagation();
  }, true);
  // Changed passages glow on the page: } and { move between them, Space marks one read and moves on.
  const glow = { items: [], at: -1 };
  function glowStart() {
    let saved;
    try { saved = JSON.parse(localStorage.getItem("adr-glow") || "null"); } catch { saved = null; }
    if (!saved || Date.now() - saved.at > 600000 || saved.link !== (pagePath(location.href).replace(/\/$/, "") || "/")) return;
    const doc = document.querySelector(".vp-doc");
    if (!doc) return;
    const plain = text => text.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[`*_>#|{}\[\]]|^\s*[-+]\s|^\s*\d+\.\s/g, "").replace(/\s+/g, " ").trim().toLowerCase();
    const blocks = [...doc.querySelectorAll("p, li, h1, h2, h3, h4, h5, h6, tr, pre, blockquote")].filter(el => !el.querySelector("p, li, tr"));
    const found = new Set();
    for (const line of saved.lines) {
      const needle = plain(line).slice(0, 48);
      if (needle.length < 6) continue;
      const hit = blocks.find(el => !found.has(el) && plain(el.textContent).includes(needle));
      if (hit) found.add(hit);
    }
    localStorage.removeItem("adr-glow");
    glow.items = [...found].sort((a, b) => a.compareDocumentPosition(b) & 4 ? -1 : 1);
    if (!glow.items.length) return;
    if (!document.getElementById("adr-glow-style")) {
      const style = document.createElement("style");
      style.id = "adr-glow-style";
      style.textContent = ".adr-glow{border-radius:6px;background:rgba(194,177,255,.10);box-shadow:0 0 0 1px rgba(194,177,255,.35),0 0 22px 4px rgba(194,177,255,.35);transition:box-shadow .4s,background .4s}.adr-glow.on{background:rgba(255,214,102,.14);box-shadow:0 0 0 1px rgba(255,214,102,.6),0 0 28px 8px rgba(255,214,102,.45)}.adr-glow.read{background:none;box-shadow:none}";
      document.head.append(style);
    }
    glow.items.forEach(el => el.classList.add("adr-glow"));
    glowGo(0);
    message(`${glow.items.length} changed passage${glow.items.length === 1 ? "" : "s"} · } next · { previous · Space read`);
  }
  function glowGo(index) {
    glow.at = Math.max(0, Math.min(glow.items.length - 1, index));
    glow.items.forEach((el, i) => el.classList.toggle("on", i === glow.at));
    glow.items[glow.at].scrollIntoView({ block: "center", behavior: "smooth" });
  }
  docOn("keydown", event => {
    if (!glow.items.length || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || !vimEnabled) return;
    if (!history.hidden || !panel.hidden || !helpPanel.hidden || !whatsPanel.hidden) return;
    if (shadow.activeElement?.matches?.("textarea, input, select") || document.activeElement?.matches?.("input, textarea, select, button, a, [contenteditable]")) return;
    if (event.key === "}") glowGo(glow.at + 1);
    else if (event.key === "{") glowGo(glow.at - 1);
    else if (event.key === " ") {
      glow.items[glow.at].classList.add("read");
      glow.items[glow.at].classList.remove("on");
      const next = glow.items.findIndex((el, i) => i > glow.at && !el.classList.contains("read"));
      const any = next >= 0 ? next : glow.items.findIndex(el => !el.classList.contains("read"));
      if (any >= 0) glowGo(any); else { message("All changes read"); glow.items = []; }
    } else return;
    event.preventDefault(); event.stopImmediatePropagation();
  }, true);
  setTimeout(glowStart, 1200);
  let popComment;
  docOn("keydown", event => {
    if (event.key !== KM.page.region || event.isComposing || event.repeat || !vimEnabled || event.ctrlKey || event.metaKey || event.altKey ||
        regioning || historySaving || find("button[type=submit]").disabled || !document.querySelector(".vp-doc") ||
        event.composedPath().some(node => node.matches?.("input, textarea, select, button, [contenteditable]:not([contenteditable='false']), [role='textbox']"))) return;
    if (!history.hidden) {
      if (!selectedThread) return;
      event.preventDefault();
      find(".thread-region").click();
    } else if (!panel.hidden) {
      event.preventDefault();
      regionDraft();
    } else if (!pop.hidden && popComment) {
      event.preventDefault();
      const comment = popComment;
      regionThread(ids => update(comment, { addImages: ids }));
    } else {
      event.preventDefault();
      regionComment();
    }
  });
  function context(element, kind, quote) {
    const doc = element.closest(".vp-doc");
    const before = node => node === element || node.contains(element) ||
      Boolean(node.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING);
    const headings = [...doc.querySelectorAll("h1,h2,h3,h4")].filter(before);
    const anchors = [...doc.querySelectorAll("h1[id],h2[id],h3[id],h4[id],a[id]")].filter(before);
    const anchor = anchors.at(-1)?.id || "";
    const url = new URL(location.href);
    url.hash = anchor;
    return { kind, quote, anchor, url: url.href, section: headings.at(-1)?.textContent.replace(/#$/, "").trim() || document.title };
  }
  function selection() {
    const selected = getSelection();
    if (!selected?.rangeCount || !selected.toString().trim()) return null;
    const range = selected.getRangeAt(0);
    const element = range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
      ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement;
    if (!element?.closest(".vp-doc")) return null;
    return context(element, "text", selected.toString().trim());
  }
  // Page controls (buttons, inputs) only become comment targets while choosing one (c), so using them does not pop up the comment offer.
  function elementSelection(element, choosing = true) {
    if (!element?.closest?.(".vp-doc")) return null;
    const equation = element.closest("mjx-container");
    if (equation) {
      const label = equation.querySelector("mlabeledtr > mtd")?.textContent;
      return { element: equation, chosen: context(equation, "equation",
        label ? `Equation ${label}` : equation.textContent.trim()) };
    }
    const control = element.closest("input, textarea, select, button") || element.closest("label")?.control;
    if (control && !choosing) return null;
    if (control && !control.matches("input[type=password], input[type=hidden], input[type=file]")) {
      const label = control.getAttribute("aria-label") ||
        [...(control.labels || [])].map(node => node.textContent.trim()).join(" ") ||
        control.textContent.trim() || control.getAttribute("placeholder") || control.tagName.toLowerCase();
      const value = control.matches("input[type=checkbox], input[type=radio]")
        ? control.checked ? "checked" : "unchecked" : control.value;
      const quote = (value ? `${label}: ${value}` : label).slice(0, 1000);
      return { element: control, chosen: context(control, "text", quote) };
    }
    const text = element.closest("svg text, label");
    if (text?.textContent.trim()) return { element: text, chosen: context(text, "text", text.textContent.trim().slice(0, 1000)) };
    const figure = element.closest("img, svg, figure, [role=figure], [role=img]");
    if (!figure) return null;
    const quote = figure.getAttribute("alt") || figure.getAttribute("aria-label") ||
      figure.querySelector("title, figcaption")?.textContent || figure.textContent.trim() ||
      figure.getAttribute("src") || "Figure";
    return { element: figure, chosen: context(figure, "figure", quote.slice(0, 1000)) };
  }
  function position(node, anchor) {
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    if (node === contextual && (rect.bottom <= viewportTop() || rect.top >= innerHeight - 12)) {
      contextual.hidden = true;
      return;
    }
    const width = node.offsetWidth, height = node.offsetHeight;
    const top0 = viewportTop();
    const clampX = x => Math.max(12, Math.min(x, innerWidth - width - 12));
    const clampY = y => Math.max(top0, Math.min(y, innerHeight - height - 12));
    // Try below, above, right and left of the anchor; keep the spot that covers the least of it.
    const overlap = (x, y) => Math.max(0, Math.min(x + width, rect.right) - Math.max(x, rect.left)) * Math.max(0, Math.min(y + height, rect.bottom) - Math.max(y, rect.top));
    const spots = [
      [clampX(rect.left), clampY(rect.bottom + 8)],
      [clampX(rect.left), clampY(rect.top - height - 8)],
      [clampX(rect.right + 12), clampY(rect.top)],
      [clampX(rect.left - width - 12), clampY(rect.top)],
    ];
    let best = spots[0], least = overlap(...best);
    for (const spot of spots.slice(1)) {
      const covered = overlap(...spot);
      if (covered < least) { best = spot; least = covered; }
    }
    node.style.left = best[0] + "px";
    node.style.top = best[1] + "px";
  }
  function offer(chosen, anchor) {
    if (document.querySelector(".gp")) { contextual.hidden = true; return; }
    if (!panel.hidden || !history.hidden || historySaving || find("button[type=submit]").disabled) return;
    offeredTarget = chosen;
    offeredAnchor = anchor;
    contextual.hidden = false;
    position(contextual, anchor);
  }
  docOn("adr-presenting", () => { contextual.hidden = true; });
  contextual.addEventListener("mousedown", event => event.preventDefault());
  docOn("focusin", event => {
    const picked = elementSelection(event.target);
    if (picked) offer(picked.chosen, picked.element);
  });
  docOn("input", event => {
    if (contextual.hidden || offeredAnchor !== event.target) return;
    const picked = elementSelection(event.target);
    if (picked) offer(picked.chosen, picked.element);
  });
  let branchOf;
  async function open(chosen, anchor) {
    if (historySaving) return;
    branchOf = undefined;
    closeHistory();
    if (JSON.stringify(chosen) !== JSON.stringify(target)) { draftId = undefined; draftImages = []; renderShots(); }
    targetAnchor = anchor || (selection() && getSelection().getRangeAt(0).cloneRange()) ||
      (JSON.stringify(chosen) === JSON.stringify(target) ? targetAnchor : undefined);
    target = chosen;
    contextual.hidden = true;
    selecting = false;
    visual = false;
    clearPrefix();
    toggle.textContent = "Comment";
    find(".quote").textContent = chosen.quote;
    panel.hidden = false;
    panel.classList.toggle("contextual-panel", Boolean(targetAnchor));
    panel.style.left = "";
    panel.style.top = "";
    if (targetAnchor) position(panel, targetAnchor);
    showCaret();
    message("");
    if (!textarea.value) { const saved = draftStore()[pageDraftKey()]; if (saved) { textarea.value = saved.text; message("Restored your unsent text"); } }
    textarea.focus();
    try {
      const ready = await api("status");
      sessionId = ready.sessionId;
      await Promise.all([loadSettings(), loadPageLinks()]);
      composeTo = new Set(defaultTo());
      chipRow(find(".to-new"), composeTo);
      find(".receiver").textContent = `This conversation · ${sessionId.slice(0, 8)}`;
    } catch (error) {
      message(error.message, true);
    }
  }
  toggle.addEventListener("mousedown", event => event.preventDefault());
  toggle.addEventListener("click", () => {
    const chosen = selection();
    if (chosen) { open(chosen); return; }
    if (textarea.value.trim() && target) { open(target); return; }
    selecting = !selecting;
    toggle.textContent = selecting ? "Cancel selection" : "Comment";
    message(selecting ? "Select text, or click an equation, figure, label or control." : "");
  });
  docOn("mouseup", event => {
    if (host.contains(event.target)) return;
    const selected = selection();
    const picked = selected ? null : elementSelection(event.target, selecting);
    const chosen = selected || picked?.chosen;
    if (!chosen) { contextual.hidden = true; return; }
    const anchor = picked?.element || getSelection().getRangeAt(0).cloneRange();
    if (selecting) open(chosen, anchor);
    else offer(chosen, anchor);
  });
  // Vim inside text fields. Insert → (Esc | jk) → normal → (Esc | jk) leaves the field; v/V visual.
  // The cursor in normal/visual mode is the selected character, so the browser's own selection draws it.
  const textState = new WeakMap();
  let textReg = { text: "", line: false };
  const tstate = field => textState.get(field) || textState.set(field, { mode: "insert", cur: 0, anchor: 0, col: 0, pending: "", lastJ: 0, jFrom: null, line: false }).get(field);
  function textVim(event) {
    const t = event.target;
    if (!vimEnabled || !t.matches?.("textarea") || event.isComposing || event.metaKey || event.altKey) return;
    const st = tstate(t), key = event.key;
    const stop = () => { event.preventDefault(); event.stopImmediatePropagation(); };
    if (t === sourceText && key === "Enter" && event.ctrlKey) { stop(); sourceSave(false); return; }
    if (t === sourceText && (st.mode === "normal" || st.ex !== undefined)) {
      if (st.ex === undefined && key === ":") { st.ex = ""; sourceNote(":"); stop(); return; }
      if (st.ex !== undefined) {
        stop();
        if (key === "Escape") { st.ex = undefined; sourceNote(""); }
        else if (key === "Enter") {
          const command = st.ex.trim();
          st.ex = undefined;
          if (command === "w") sourceSave(false);
          else if (command === "wq" || command === "x") sourceSave(true);
          else if (command === "q" || command === "q!") { sourcePanel.hidden = true; sourceNote(""); }
          else sourceNote(`Not a command: ${command}`, true);
        } else if (key === "Backspace") { st.ex = st.ex.slice(0, -1); sourceNote(":" + st.ex); }
        else if (key.length === 1) { st.ex += key; sourceNote(":" + st.ex); }
        return;
      }
    }
    const v = () => t.value;
    const ls = i => i <= 0 ? 0 : v().lastIndexOf("\n", i - 1) + 1;
    const le = i => { const n = v().indexOf("\n", i); return n < 0 ? v().length : n; };
    const clamp = c => {
      c = Math.max(0, Math.min(c, v().length));
      return (c === v().length || v()[c] === "\n") && c > ls(c) ? c - 1 : c;
    };
    const render = () => {
      t.dataset.vmode = st.mode;
      if (st.mode === "insert") return;
      let lo = Math.min(st.anchor, st.cur), hi = Math.max(st.anchor, st.cur) + 1;
      if (st.mode === "normal") { lo = st.cur; hi = st.cur + 1; }
      else if (st.line) { lo = ls(lo); hi = le(hi - 1); }
      if (hi > v().length || v()[hi - 1] === "\n") hi = Math.max(lo, hi - 1);
      t.setSelectionRange(lo, hi, "forward");
    };
    const normal = c => { st.mode = "normal"; st.pending = ""; st.cur = clamp(c); st.col = st.cur - ls(st.cur); render(); };
    const insertAt = pos => { st.mode = "insert"; st.pending = ""; t.dataset.vmode = "insert"; t.setSelectionRange(pos, pos); };
    const edit = (s, e, text) => { t.setSelectionRange(s, e); document.execCommand(text ? "insertText" : "delete", false, text); };
    const yank = (text, line) => { textReg = { text, line }; navigator.clipboard?.writeText(text).catch(() => {}); };
    const tokens = () => [...v().matchAll(/[A-Za-z0-9_]+|[^\sA-Za-z0-9_]+/g)].map(m => [m.index, m.index + m[0].length]);
    const wordFwd = c => (tokens().find(([s]) => s > c) || [v().length])[0];
    const wordBack = c => ([...tokens()].reverse().find(([s]) => s < c) || [0])[0];
    const wordEnd = c => { const hit = tokens().find(([, e]) => e - 1 > c); return hit ? hit[1] - 1 : Math.max(0, v().length - 1); };
    const firstNonBlank = i => { const s = ls(i); return s + (/^\s*/.exec(v().slice(s, le(i)))[0].length); };
    const vertical = delta => {
      const s = delta > 0 ? le(st.cur) + 1 : ls(st.cur) - 1;
      if (delta > 0 ? s > v().length : s < 0) return st.cur;
      const start = ls(s), end = le(start);
      return Math.min(start + st.col, Math.max(start, end - 1));
    };
    const move = k => {
      const c = st.cur;
      switch (k) {
        case "h": case "ArrowLeft": return Math.max(ls(c), c - 1);
        case "l": case "ArrowRight": return Math.min(Math.max(ls(c), le(c) - 1), c + 1);
        case "j": case "ArrowDown": return vertical(1);
        case "k": case "ArrowUp": return vertical(-1);
        case "w": return wordFwd(c);
        case "b": return wordBack(c);
        case "e": return wordEnd(c);
        case "0": return ls(c);
        case "^": return firstNonBlank(c);
        case "$": return Math.max(ls(c), le(c) - 1);
        case "G": return ls(v().length);
        default: return null;
      }
    };
    const vertKeys = new Set(["j", "k", "ArrowUp", "ArrowDown"]);
    const lineOf = i => [ls(i), le(i)];
    const delLine = (s, e) => {
      const from = e >= v().length && s > 0 ? s - 1 : s, to = e < v().length ? e + 1 : e;
      edit(from, to, "");
      normal(from >= v().length ? ls(Math.max(0, v().length - 1)) : from);
    };
    const run = (op, s, e, line) => {
      if (op === "y") { yank(v().slice(s, e), line); normal(s); return; }
      yank(v().slice(s, e), line);
      if (line && op === "d") { delLine(s, e); return; }
      edit(s, e, "");
      if (op === "c") insertAt(s); else normal(s);
    };

    if (event.ctrlKey) {
      if (st.mode !== "insert" && key === "r") { stop(); document.execCommand("redo"); normal(t.selectionStart); }
      return;
    }
    if (st.mode === "insert") {
      if (key === "Escape") { stop(); normal(t.selectionStart - 1); return; }
      if (key === "j") { st.lastJ = Date.now(); return; }
      if (key === "k" && Date.now() - st.lastJ < 400 && v()[t.selectionStart - 1] === "j" && t.selectionStart === t.selectionEnd) {
        stop();
        st.lastJ = 0;
        const at = t.selectionStart;
        edit(at - 1, at, "");
        normal(at - 2);
        return;
      }
      st.lastJ = 0;
      return;
    }

    if (key === "Escape") {
      if (st.mode === "visual") { stop(); normal(st.cur); }
      else st.pending = "";
      return;
    }
    if (["Shift", "Control", "Alt", "Meta", "CapsLock", "Tab"].includes(key)) return;
    stop();
    const visual = st.mode === "visual";
    const pending = st.pending;
    st.pending = "";

    if (!visual && "dcy".includes(pending) && pending) {
      if (key === pending) { const [s, e] = lineOf(st.cur); if (pending === "c") { yank(v().slice(s, e), true); edit(s, e, ""); insertAt(s); } else run(pending, s, e, true); return; }
      const c = st.cur;
      let range = null;
      if (key === "w") range = [c, pending === "c" && /\S/.test(v()[c] || "") ? wordEnd(c) + 1 : Math.max(c + 1, Math.min(wordFwd(c), le(c)))];
      else if (key === "e") range = [c, wordEnd(c) + 1];
      else if (key === "b") range = [wordBack(c), c];
      else if (key === "$") range = [c, le(c)];
      else if (key === "0") range = [ls(c), c];
      else if (key === "^") range = [Math.min(firstNonBlank(c), c), Math.max(firstNonBlank(c), c)];
      else if (key === "h") range = [Math.max(ls(c), c - 1), c];
      else if (key === "l") range = [c, Math.min(le(c), c + 1)];
      if (range && range[1] > range[0]) run(pending, range[0], range[1], false);
      else if (range) normal(c);
      return;
    }
    if (pending === "g") { if (key === "g") { st.cur = 0; st.col = 0; render(); } return; }

    if (key === "j" && !visual) st.jFrom = { cur: st.cur, col: st.col, at: Date.now() };
    if (key === "k" && !visual && st.jFrom && Date.now() - st.jFrom.at < 400) {
      st.cur = st.jFrom.cur; st.col = st.jFrom.col; st.jFrom = null; render();
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      return;
    }
    if (key !== "j") st.jFrom = null;

    const target = move(key);
    if (target !== null) {
      st.cur = clamp(target);
      if (!vertKeys.has(key)) st.col = st.cur - ls(st.cur);
      render();
      return;
    }
    if (key === "g") { st.pending = "g"; return; }

    if (visual) {
      if (key === "o") { [st.anchor, st.cur] = [st.cur, st.anchor]; render(); return; }
      if (key === "v") { if (st.line) st.line = false; else { normal(st.cur); return; } render(); return; }
      if (key === "V") { if (!st.line) st.line = true; else { normal(st.cur); return; } render(); return; }
      if ("ydxc".includes(key)) {
        let lo = Math.min(st.anchor, st.cur), hi = Math.max(st.anchor, st.cur) + 1;
        if (st.line) { lo = ls(lo); hi = le(hi - 1); }
        const op = key === "x" ? "d" : key;
        if (op === "y") { yank(v().slice(lo, hi), st.line); normal(lo); }
        else if (st.line && op === "d") { yank(v().slice(lo, hi), true); delLine(lo, hi); }
        else { run(op, lo, hi, st.line && op === "c"); }
      }
      return;
    }

    const c = st.cur;
    switch (key) {
      case "i": insertAt(c); break;
      case "a": insertAt(Math.min(c + 1, le(c))); break;
      case "I": insertAt(firstNonBlank(c)); break;
      case "A": insertAt(le(c)); break;
      case "o": edit(le(c), le(c), "\n"); insertAt(t.selectionStart); break;
      case "O": { const s = ls(c); edit(s, s, "\n"); insertAt(s); break; }
      case "v": st.mode = "visual"; st.line = false; st.anchor = c; render(); break;
      case "V": st.mode = "visual"; st.line = true; st.anchor = c; render(); break;
      case "d": case "c": case "y": st.pending = key; break;
      case "x": if (c < v().length && v()[c] !== "\n") run("d", c, c + 1, false); break;
      case "D": if (le(c) > c) run("d", c, le(c), false); break;
      case "C": run("c", c, le(c), false); break;
      case "p": case "P": {
        if (!textReg.text) break;
        if (textReg.line) {
          if (key === "p") { const e = le(c); edit(e, e, "\n" + textReg.text); normal(e + 1); }
          else { const s = ls(c); edit(s, s, textReg.text + "\n"); normal(s); }
        } else {
          const at = key === "p" && le(c) > c ? c + 1 : c;
          edit(at, at, textReg.text);
          normal(at + textReg.text.length - 1);
        }
        break;
      }
      case "u": document.execCommand("undo"); normal(t.selectionStart); break;
      default: break;
    }
  }
  shadow.addEventListener("keydown", textVim, true);
  shadow.addEventListener("focusout", event => {
    if (!event.target.matches?.("textarea")) return;
    const st = tstate(event.target);
    st.mode = "insert"; st.pending = ""; st.line = false;
    delete event.target.dataset.vmode;
  });
  docOn("keydown", event => {
    if (event.isComposing) return;
    if (vimEnabled && event.altKey && (moveKey(event) || resizeKey(event))) { event.preventDefault(); return; }
    if (event.key === "Escape") {
      contextual.hidden = true;
      if (find("button[type=submit]").disabled || historySaving) return;
      if (!history.hidden) {
        event.preventDefault();
        const field = shadow.activeElement;
        if (field?.matches("textarea, input, select")) field.blur();
        else if (selectedThread) leaveThread();
        else closeHistory();
        return;
      }
      // In the composer, Esc leaves the field first (keeping the draft) so h/l can pick recipients; Esc again closes.
      const composing = !panel.hidden && shadow.activeElement?.matches("textarea");
      if (composing) {
        event.preventDefault();
        shadow.activeElement.blur();
        find(".to-new button")?.focus();
        message(find(".to-new").hidden ? "" : "h j k l pick recipients · Space toggles · i back to the comment · Esc closes");
        return;
      }
      if (panel.hidden && !visual && !prefix && !selecting) {
        if (caretMode) { caretMode = false; showCaret(); }
        message("");
        return;
      }
      if (!panel.hidden || visual || prefix || selecting) event.preventDefault();
      if (visual) {
        const selected = getSelection();
        if (selected.focusNode) selected.collapse(selected.focusNode, selected.focusOffset);
      }
      visual = false;
      clearPrefix();
      selecting = false;
      toggle.textContent = "Comment";
      shadow.activeElement?.blur();
      panel.hidden = true; placeBubbles();
      message("");
      showCaret();
      return;
    }
    if (vimEnabled && !panel.hidden && history.hidden && panel.contains(shadow.activeElement) && !shadow.activeElement.matches("textarea, input, select") && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const chips = [...find(".to-new").querySelectorAll("button")];
      const at = chips.indexOf(shadow.activeElement);
      if (event.key === "i") { event.preventDefault(); find("#comment-body").focus(); return; }
      if (chips.length && "hjkl".includes(event.key) && event.key.length === 1) {
        event.preventDefault();
        (chipNeighbour(chips, at, event.key) || chips[Math.max(0, at)]).focus();
        return;
      }
    }
    // With the comment panel or thread list open, Shift+T (team) and Shift+E (tickets) still work unless a text field has focus.
    if (vimEnabled && !externalMode && (event.key === "T" || event.key === "E" || event.key === "O") && !(panel.hidden && history.hidden) && !event.ctrlKey && !event.metaKey && !event.altKey &&
        !event.composedPath().some(node => node.matches?.("input, textarea, select, [contenteditable]:not([contenteditable='false']), [role='textbox']"))) {
      event.preventDefault();
      if (event.key === "E" || event.key === "O") openTickets(event.key === "O");
      else if (find(".mesh-panel").hidden || !meshPinned) openMesh(); else closeMesh();
      return;
    }
    if (!vimEnabled || externalMode || !panel.hidden || !history.hidden || event.ctrlKey || event.metaKey || event.altKey ||
        event.composedPath().some(node => node.matches?.("input, textarea, select, button, [contenteditable]:not([contenteditable='false']), [role='textbox']"))) return;
    // Pages without a prose body (layout: page, e.g. graphs) still get threads, chat and commands.
    const hasDoc = Boolean(document.querySelector(".vp-doc"));
    const previous = prefix;
    clearPrefix();
    if (event.key === KM.leaderKeys.history && previous === KM.leader) {
      event.preventDefault();
      openHistory();
      return;
    }
    if (event.key === "E" || event.key === "O") {
      event.preventDefault();
      openTickets(event.key === "O");
      return;
    }
    if (event.key === "T") {
      event.preventDefault();
      if (find(".mesh-panel").hidden || !meshPinned) openMesh(); else closeMesh();
      return;
    }
    if (event.key === KM.leaderKeys.chat && previous === KM.leader) {
      event.preventDefault();
      open(sessionTarget());
      return;
    }
    if (event.key === KM.page.comment) {
      event.preventDefault();
      if (hasDoc) commentSelection(); else open(pageTarget());
      return;
    }
    if (event.key === KM.leader || event.key === KM.page.documentStart && previous !== KM.page.documentStart) {
      event.preventDefault();
      prefix = event.key;
      modeLabel();
      prefixTimer = setTimeout(clearPrefix, 1000);
      return;
    }
    if (event.key === ":") { event.preventDefault(); openCmdline(); return; }
    if (event.key === "/") { event.preventDefault(); openCmdline("grep "); return; }
    if (event.key === "]" || event.key === "[") { event.preventDefault(); jumpToAwaiting(event.key === "]" ? 1 : -1); return; }
    if (!hasDoc) return;
    if (event.key === "i" && !caretMode) {
      event.preventDefault();
      caretMode = true;
      if (cursorInView()) showCaret(); else useRange(centerRange());
      return;
    }
    if (event.key === "V" && !event.ctrlKey && !event.metaKey && !event.altKey) {
      if (ensureCursor()) {
        const selected = getSelection();
        const node = selected.focusNode;
        const element = node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
        const block = element?.closest("p, li, h1, h2, h3, h4, h5, h6, blockquote, pre, td, th, dd, dt, figcaption");
        if (block && document.querySelector(".vp-doc").contains(block)) {
          event.preventDefault();
          caretMode = true;
          selected.selectAllChildren(block);
          visual = true;
          modeLabel();
          showCaret(true);
          return;
        }
      }
    }
    const { motions, visual: vKey, documentStart, documentEnd, viewTop, viewBottom, details: dKey } = KM.page;
    if (!motions[event.key] && ![vKey, documentStart, documentEnd, viewTop, viewBottom, dKey].includes(event.key)) return;
    if (typeof getSelection().modify !== "function") {
      message("Vim selection is not supported by this browser. Mouse commenting remains available.", true);
      return;
    }
    if (event.key === dKey) {
      const node = getSelection().focusNode;
      const element = node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
      const details = element?.closest(".vp-doc details");
      if (!details) return;
      event.preventDefault();
      details.open = !details.open;
      showCaret();
      return;
    }
    event.preventDefault();
    if (!caretMode && event.key !== vKey) {
      const line = motions[event.key]?.[1] === "line";
      if (line) {
        const dir = motions[event.key][0] === "forward" ? 1 : -1;
        if (!event.repeat) scrollBy(0, dir * 60);
        holdScroll(dir);
      }
      else if (event.key === documentStart || event.key === documentEnd) {
        scrollTo({ top: event.key === documentEnd ? document.documentElement.scrollHeight : 0, behavior: "smooth" });
      } else message("Press i to move the caret");
      return;
    }
    caretMode = true;
    if (motions[event.key]) move(...motions[event.key]);
    else if (event.key === documentStart || event.key === documentEnd) useRange(edgeRange(event.key === documentEnd));
    else if (event.key === viewBottom || event.key === viewTop) useRange(viewRange(event.key === viewTop));
    else {
      if (!ensureCursor()) return;
      const selected = getSelection();
      if (visual) selected.collapse(selected.focusNode, selected.focusOffset);
      else if (selected.isCollapsed) {
        selected.modify("extend", "forward", "character");
        if (!document.querySelector(".vp-doc").contains(selected.focusNode) || selected.isCollapsed) {
          selected.collapse(selected.anchorNode, selected.anchorOffset);
          selected.modify("extend", "backward", "character");
        }
      }
      visual = !visual;
      modeLabel();
      showCaret(true);
    }
  });
  find(".note-save").addEventListener("click", () => {
    noteRequested = true;
    find("form").requestSubmit();
  });
  find(".cancel").addEventListener("click", () => {
    shadow.activeElement?.blur();
    panel.hidden = true; placeBubbles();
    message("");
    showCaret();
  });
  find("form").addEventListener("submit", async event => {
    event.preventDefault();
    if (!target || !textarea.value.trim()) return;
    if (!draftId || submittedText !== textarea.value) draftId = crypto.randomUUID();
    submittedText = textarea.value;
    composeAssist.addMentions(submittedText);
    const send = find("button[type=submit]");
    send.disabled = true;
    toggle.disabled = true;
    find(".cancel").disabled = true;
    textarea.readOnly = true;
    message("Saving…");
    try {
      if (!sessionId) sessionId = (await api("status")).sessionId;
      const asNote = noteRequested;
      noteRequested = false;
      const queued = takeQueued(find(".int-comment"));
      await api("comments", { ...target, id: draftId, sessionId, ...personField(), comment: submittedText, ...(draftImages.length ? { images: draftImages.map(shot => shot.id) } : {}), ...(draftImages[0]?.region ? { region: draftImages[0].region } : {}), ...(asNote ? { note: true } : {}), ...(queued ? { queued: true } : {}), ...(branchOf ? { refs: [branchOf] } : {}), ...toValue(composeTo, !find(".to-new").hidden) });
      branchOf = undefined;
      rememberTo(composeTo);
      message(asNote ? "Saved as private note" : queued ? "Queued · delivered when the agent is idle" : "Sent · interrupts the agent");
      statusTimer = setTimeout(() => message(""), 5000);
      textarea.value = "";
      keepDraft(pageDraftKey(), "");
      draftId = undefined;
      draftImages = [];
      renderShots();
      shadow.activeElement?.blur();
      panel.hidden = true;
      getSelection()?.removeAllRanges();
      showCaret();
    } catch (error) {
      message(error.message + " Your draft is kept; press Send to retry.", true);
    } finally {
      send.disabled = false;
      toggle.disabled = false;
      find(".cancel").disabled = false;
      textarea.readOnly = false;
    }
  });

  const COLORS = { yellow: "255,208,0", green: "88,201,122", blue: "90,169,255", pink: "255,126,182", red: "255,90,79" };
  const markStyle = document.createElement("style");
  markStyle.textContent = Object.entries(COLORS).map(([name, rgb]) =>
    `::highlight(preview-comment-${name}){background:rgba(${rgb},.4)}`).join("") +
    "";
  const personKey = name => [...String(name)].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 0).toString(36);
  const personStyle = document.createElement("style");
  document.head.append(personStyle);
  const people = new Map();
  let paintedPeople = new Set();
  const notePerson = name => {
    if (people.has(name)) return;
    people.set(name, agentLook(name));
    personStyle.textContent = [...people].map(([n, look]) => `::highlight(preview-comment-p-${personKey(n)}){background:color-mix(in srgb,${look.color} 45%,transparent)}`).join("");
  };
  markStyle.textContent += "[data-adr-point]{outline:2px solid #ff5a4f;outline-offset:4px;border-radius:6px}";
  document.head.append(markStyle);
  const popStyle = document.createElement("style");
  popStyle.textContent = ".mark-pop{position:fixed;z-index:2;transform:scale(var(--s,1));transform-origin:top left;width:min(var(--pw,480px),calc((100vw - 24px) / var(--s,1)));max-height:calc(70vh / var(--s,1));overflow:auto;" +
    "padding:12px;background:#1b1d22;border:1px solid #59616d;border-radius:12px;box-shadow:0 12px 40px #0008;margin:0}" +
    ".mark-pop .note{margin:8px 0}.mark-pop textarea{width:100%;min-height:54px;box-sizing:border-box}" +
    ".mark-pop .row{display:flex;gap:6px;align-items:center;margin:6px 0}" +
    ".mark-pop .actions{display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end}" +
    ".mark-pop .actions button{padding:5px 10px;font-size:13px;white-space:nowrap}";
  shadow.append(popStyle);
  const pop = document.createElement("section");
  pop.className = "mark-pop";
  pop.hidden = true;
  shadow.append(pop);
  const rail = find(".rail");
  const pill = find(".pill");
  const toolbar = find(".toolbar");
  let marks = [];
  // Browser zoom shrinks fixed UI with the page; counter-scale so it stays readable when zoomed out.
  const uiScale = () => {
    // devicePixelRatio tracks browser zoom; the largest ratio seen is the 100% baseline (HiDPI screens).
    // Keyed by physical screen size (constant under zoom) so a ratio seen on another monitor can't over-scale this one.
    const key = `preview-comments-dpr-${Math.round(screen.width * devicePixelRatio / 200)}x${Math.round(screen.height * devicePixelRatio / 200)}`;
    const base = Math.max(1, Number(localStorage.getItem(key)) || 1, devicePixelRatio);
    localStorage.setItem(key, base);
    const zoom = devicePixelRatio / base;
    return zoom < 0.95 ? Math.min(3, 1 / zoom) : 1;
  };
  // Pinch-zoom leaves fixed elements on the layout viewport; pull the dock back to the visible corner.
  const applyDock = () => {
    const v = window.visualViewport, root = document.documentElement;
    const k = v ? v.scale : 1;
    const dx = v ? v.offsetLeft + v.width - root.clientWidth : 0;
    const dy = v ? v.offsetTop + v.height - root.clientHeight : 0;
    host.style.setProperty("--dx", `${dx}px`);
    host.style.setProperty("--dy", `${dy}px`);
    host.style.setProperty("--ds", uiScale() * Number(pref("preview-comments-ui-size", 100)) / 100 / k);
  };
  const applyScale = () => { host.style.setProperty("--s", uiScale() * Number(pref("preview-comments-ui-size", 100)) / 100); applyDock(); placeBubbles(); };
  addEventListener("resize", applyScale);
  if (window.visualViewport) { visualViewport.addEventListener("resize", applyDock); visualViewport.addEventListener("scroll", applyDock); }
  const SEEN_KEY = "preview-comments-seen-replies";
  const firstRun = localStorage.getItem(SEEN_KEY) === null;
  let seenMigrated = false;
  const seenReplies = JSON.parse(localStorage.getItem(SEEN_KEY) || "{}");
  // The newest thing the agent said: its latest reply, or the opening comment of an agent-authored thread.
  const lastFromCopilot = comment => {
    const last = comment.replies.at(-1);
    if (last) return last.author === "copilot" ? last.id : undefined;
    return comment.author === "copilot" ? "root" : undefined;
  };
  // A resolved thread resurfaces only for a Copilot reply that arrived after it was resolved.
  const hasFresh = comment => {
    const key = lastFromCopilot(comment);
    if (!key || seenReplies[comment.id] === key || comment.userSeen === key) return false;
    if (!comment.resolved) return true;
    const last = comment.replies.at(-1);
    return Boolean(last && comment.resolvedAt && new Date(last.at) > new Date(comment.resolvedAt));
  };
  function markSeen(comment) {
    const key = lastFromCopilot(comment);
    if (!key || seenReplies[comment.id] === key && comment.userSeen === key) return;
    seenReplies[comment.id] = key;
    comment.userSeen = key;
    localStorage.setItem(SEEN_KEY, JSON.stringify(seenReplies));
    api("userseen", { seen: { [comment.id]: key } }).catch(() => {});
    placeBubbles();
    applyMarks();
    announceAwaiting();
  }
  let hoverColor = localStorage.getItem("preview-comments-color") || "yellow";
  const squash = text => text.normalize("NFKC").replace(/\s+/g, "");
  function swatches(container, chosen, pick) {
    container.replaceChildren();
    for (const name of Object.keys(COLORS)) {
      const button = document.createElement("button");
      button.type = "button";
      button.title = `Highlight ${name}`;
      button.className = `swatch c-${name}${name === chosen ? " on" : ""}`;
      button.addEventListener("mousedown", event => event.preventDefault());
      button.addEventListener("click", () => pick(name));
      container.append(button);
    }
  }
  function locate(doc, quote) {
    const wanted = squash(quote);
    if (!wanted) return;
    let flat = "";
    const index = [];
    const walker = document.createTreeWalker(doc, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!parent || parent.closest("script, style, mjx-assistive-mml, [aria-hidden='true']") || !parent.checkVisibility()) continue;
      for (let i = 0; i < node.data.length; i++) {
        for (const char of node.data[i].normalize("NFKC")) {
          if (/\s/.test(char)) continue;
          flat += char;
          index.push([node, i]);
        }
      }
    }
    const at = flat.indexOf(wanted);
    if (at < 0) return;
    const range = document.createRange();
    range.setStart(...index[at]);
    const [endNode, endOffset] = index[at + wanted.length - 1];
    range.setEnd(endNode, endOffset + 1);
    return range;
  }
  // Pages with canvas content (graphs) expose window.previewCommentTargets.get(id) →
  // { kind: "node"|"edge", quote, rect } (rect in viewport coordinates, null if not visible)
  const customTarget = id => window.previewCommentTargets?.get?.(id) || null;
  function customChosen(id) {
    const item = customTarget(id);
    if (!item) return null;
    const url = new URL(location.href);
    url.hash = `${item.kind}-${id}`;
    return {
      chosen: { kind: item.kind, quote: item.quote, anchor: `${item.kind}-${id}`, url: url.href, section: document.title },
      anchor: { getBoundingClientRect: () => customTarget(id)?.rect || { top: -1e4, bottom: -1e4, left: 0, right: 0 } },
    };
  }
  docOn("preview-comment-pick", event => {
    setTimeout(() => { const item = customChosen(event.detail?.id); if (item) offer(item.chosen, item.anchor); }, 0);
  });
  docOn("preview-comment-open", event => {
    const item = customChosen(event.detail?.id);
    if (item) open(item.chosen, item.anchor);
  });
  docOn("preview-comment-reflow", () => { if (marks.length) requestAnimationFrame(placeBubbles); });
  // Bubbles sit at the comment: left of the text block, on a graph node's top-right
  // corner, above an edge label. Overlapping bubbles are nudged apart.
  function bubbleSpot(mark) {
    const rect = mark.range.getBoundingClientRect();
    if (!(rect.top >= 0) && !(rect.top < 0)) return null;
    const size = 24 * uiScale();
    if (mark.custom) {
      const edge = mark.comment.kind === "edge";
      return edge ? { x: (rect.left + rect.right) / 2 - size / 2, y: rect.top - size - 4, dx: 0, dy: -size - 2 }
        : { x: rect.right - size / 2, y: rect.top - size / 2, dx: size + 2, dy: 0 };
    }
    const doc = document.querySelector(".vp-doc");
    const left = doc ? doc.getBoundingClientRect().left : rect.left;
    return { x: Math.max(4, left - size - 6), y: rect.top, dx: 0, dy: size + 2 };
  }
  function placeBubbles() {
    rail.replaceChildren();
    const top = viewportTop();
    const taken = [];
    const size = 24 * uiScale();
    const total = Math.max(document.documentElement.scrollHeight, 1);
    const draftRegion = !panel.hidden && draftImages[0]?.region;
    const draftBox = draftRegion && regionRect(document.querySelector(".vp-doc"), draftRegion);
    if (draftBox && Number.isFinite(draftBox.top)) {
      const outline = document.createElement("div");
      outline.className = "region-mark";
      Object.assign(outline.style, { left: `${draftBox.left}px`, top: `${draftBox.top}px`, width: `${draftBox.right - draftBox.left}px`, height: `${draftBox.bottom - draftBox.top}px`, borderColor: `rgb(${COLORS.yellow})`, borderStyle: "dashed" });
      rail.append(outline);
    }
    for (const mark of marks) {
      if (mark.comment.resolved && !hasFresh(mark.comment)) continue;
      const rect = mark.range.getBoundingClientRect();
      if (Number.isFinite(rect.top)) {
        const docY = rect.top + scrollY;
        const tick = document.createElement("button");
        tick.type = "button";
        tick.className = `tick c-${mark.comment.color || "yellow"}`;
        if (mark.comment.person) tick.style.setProperty("background", agentLook(mark.comment.person).color, "important");
        tick.title = (mark.comment.comment || mark.comment.quote || "Comment").slice(0, 80);
        tick.style.top = `${Math.min(innerHeight - 4, docY / total * innerHeight)}px`;
        tick.addEventListener("click", event => { event.stopPropagation(); scrollTo({ top: Math.max(0, docY - innerHeight / 3), behavior: "smooth" }); });
        rail.append(tick);
      }
      if (mark.outline) {
        const box = mark.range.getBoundingClientRect();
        if (Number.isFinite(box.top)) {
          const outline = document.createElement("div");
          outline.className = "region-mark";
          const rgb = COLORS[mark.comment.color || "yellow"];
          Object.assign(outline.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.right - box.left}px`, height: `${box.bottom - box.top}px`, borderColor: `rgb(${rgb})` });
          rail.append(outline);
        }
      }
      const spot = bubbleSpot(mark);
      if (!spot || !(spot.y >= top) || spot.y > innerHeight - 40) continue;
      let { x, y } = spot;
      while (taken.some(t => Math.abs(t.x - x) < size && Math.abs(t.y - y) < size)) {
        x += spot.dx; y += spot.dy;
        if (y > innerHeight - 40 || y < top || x > innerWidth - size) break;
      }
      taken.push({ x, y });
      const bubble = document.createElement("button");
      bubble.type = "button";
      bubble.className = `bubble c-${mark.comment.color || "yellow"}${hasFresh(mark.comment) ? " fresh" : ""}`;
      if (mark.comment.person) bubble.style.setProperty("background", agentLook(mark.comment.person).color, "important");
      const count = mark.comment.replies.length + (mark.comment.comment ? 1 : 0);
      bubble.textContent = count ? String(count) : "";
      bubble.style.left = `${x}px`;
      bubble.style.top = `${y}px`;
      // A comment thread opens in the full thread view (reactions, whisper completion, restore on reload); only a bare highlight keeps the small popover.
      bubble.addEventListener("click", event => { event.stopPropagation(); if (mark.comment.comment && !isNote(mark.comment)) { pop.hidden = true; openThreadMini(mark.comment.id); } else showMark(mark, bubble.getBoundingClientRect()); });
      rail.append(bubble);
    }
  }
  function findEquation(doc, quote) {
    return [...doc.querySelectorAll("mjx-container")].find(el => {
      const label = el.querySelector("mlabeledtr > mtd")?.textContent;
      return (label ? `Equation ${label}` : el.textContent.trim()) === quote;
    });
  }
  function applyMarks() {
    const doc = document.querySelector(".vp-doc");
    marks = [];
    const here = pagePath(location.href);
    document.querySelectorAll("[data-adr-point]").forEach(el => delete el.dataset.adrPoint);
    for (const comment of historyComments) {
      if (comment.removed || pagePath(comment.url) !== here) continue;
      if (comment.kind === "node" || comment.kind === "edge") {
        const id = comment.anchor.replace(/^(node|edge)-/, "");
        marks.push({ custom: true, comment, range: { getBoundingClientRect: () => customTarget(id)?.rect || { top: NaN } } });
      } else if (comment.region && doc) {
        marks.push({ custom: true, comment, range: { getBoundingClientRect: () => regionRect(doc, comment.region) || { top: NaN } }, outline: true });
      } else if (comment.kind === "equation" && doc) {
        const el = findEquation(doc, comment.quote);
        if (el) {
          if (comment.author === "copilot" && !comment.resolved) el.dataset.adrPoint = "";
          marks.push({ custom: true, comment, range: { getBoundingClientRect: () => el.getBoundingClientRect() } });
        }
      } else if (comment.kind === "figure" && doc && /^Video .+ @ /.test(comment.quote)) {
        const name = comment.quote.slice(6, comment.quote.lastIndexOf(" @ "));
        const el = findVideo(doc, name);
        if (el) marks.push({ custom: true, comment, range: { getBoundingClientRect: () => el.getBoundingClientRect() } });
      } else if (doc && CSS.highlights) {
        const range = locate(doc, comment.quote);
        if (range) marks.push({ range, comment });
      }
    }
    if (!CSS.highlights) { placeBubbles(); return; }
    for (const mark of marks) if (mark.comment.person) notePerson(mark.comment.person);
    // A comment that carries its author's name (`:me`) is painted in that person's colour; the rest use the colour chosen.
    const keyOf = mark => mark.comment.person ? `p-${personKey(mark.comment.person)}` : (mark.comment.color || "yellow");
    const keys = new Set([...Object.keys(COLORS), ...marks.filter(mark => !mark.custom && mark.comment.person).map(keyOf)]);
    for (const name of [...keys, ...paintedPeople].filter((v, i, a) => a.indexOf(v) === i)) {
      const ranges = marks.filter(mark => !mark.custom && keyOf(mark) === name).map(mark => mark.range);
      if (ranges.length) CSS.highlights.set(`preview-comment-${name}`, new Highlight(...ranges));
      else CSS.highlights.delete(`preview-comment-${name}`);
    }
    paintedPeople = new Set([...keys].filter(k => k.startsWith("p-")));
    const open = marks.filter(mark => !mark.comment.resolved || hasFresh(mark.comment)).length;
    const waiting = marks.some(mark => mark.comment.comment && !mark.comment.seen && !mark.comment.resolved);
    // Seen state lives on the server. The first browser to meet a store without it uploads what it knows
    // (a brand-new browser counts every existing reply as seen); later browsers just read the server's.
    if (!serverSeenInit && !seenMigrated && historyRevision >= 0) {
      seenMigrated = true;
      if (firstRun && localStorage.getItem(SEEN_KEY) === null) {
        for (const item of historyComments) { const last = item.replies.at(-1); if (last) seenReplies[item.id] = last.id; }
        localStorage.setItem(SEEN_KEY, JSON.stringify(seenReplies));
      }
      const entries = Object.entries(seenReplies).filter(([id]) => historyComments.some(item => item.id === id));
      if (!entries.length) api("userseen", { seen: {} }).catch(() => {});
      for (let from = 0; from < entries.length; from += 100) {
        api("userseen", { seen: Object.fromEntries(entries.slice(from, from + 100)) }).catch(() => {});
      }
    }
    const fresh = marks.filter(mark => hasFresh(mark.comment)).length;
    pill.classList.toggle("alert", fresh > 0);
    find(".pill-label").textContent = fresh ? `${fresh} new ${fresh === 1 ? "reply" : "replies"}` : open ? `${open} on this page` : "Comments";
    find(".dot").classList.toggle("waiting", waiting);
    placeBubbles();
  }
  async function update(comment, values) {
    await api("updates", { ...values, id: crypto.randomUUID(), sessionId, commentId: comment.id });
    await refreshHistory();
    applyMarks();
  }
  function showMark(mark, at) {
    const { comment } = mark;
    popComment = comment;
    setTimeout(() => markSeen(comment), 0);
    const state = document.createElement("small");
    const replies = comment.replies.length;
    state.textContent = `${comment.resolved ? "Resolved" : comment.note ? "Private note" : comment.comment ? "Open" : "Highlight"}` +
      (replies ? ` · ${replies} ${replies === 1 ? "reply" : "replies"}` : "");
    const colors = document.createElement("div");
    colors.className = "row";
    swatches(colors, comment.color || "yellow", name => update(comment, { color: name }).then(() => { pop.hidden = true; }));
    const redo = values => update(comment, values).then(() => {
      const fresh = marks.find(item => item.comment.id === comment.id);
      if (fresh) showMark(fresh, at);
      else pop.hidden = true;
    });
    const notes = threadNodes(comment, redo);
    const input = document.createElement("textarea");
    input.placeholder = comment.comment ? "Reply… (Enter sends)" : "Add a comment… (Enter sends)";
    const popTo = new Set(comment.to?.length ? comment.to : defaultTo());
    const popRow = document.createElement("div");
    popRow.className = "to";
    chipRow(popRow, popTo);
    const send = async (note = false) => {
      if (!input.value.trim()) return;
      await update(comment, { reply: input.value, ...(note ? { note: true } : {}), ...toValue(popTo, !popRow.hidden) });
      rememberTo(popTo);
      pop.hidden = true;
    };
    input.addEventListener("keydown", event => {
      if (sendKey(event)) { event.preventDefault(); send(); }
      if (event.key === "Escape") { event.stopPropagation(); pop.hidden = true; }
    });
    const actions = document.createElement("div");
    actions.className = "actions";
    const button = (label, run) => {
      const node = document.createElement("button");
      node.type = "button";
      node.textContent = label;
      node.addEventListener("click", run);
      return node;
    };
    actions.append(button("Close", () => { pop.hidden = true; }));
    if (comment.comment) {
      actions.append(button(comment.resolved ? "Reopen" : "Resolve",
        () => update(comment, { resolved: !comment.resolved }).then(() => { pop.hidden = true; })));
      actions.append(button("Delete comment", () => update(comment, { clear: true }).then(() => { pop.hidden = true; })));
    }
    actions.append(button("Remove highlight", () => update(comment, { removed: true }).then(() => { pop.hidden = true; })));
    if (comment.note) actions.append(button("Send to Copilot", () => redo({ promote: true })));
    actions.append(button("Region", () => regionThread(ids => redo({ addImages: ids }))),
      button("Note", () => send(true)), button("Send", () => send()));
    pop.replaceChildren(state, colors, ...notes, popRow, input, actions);
    pop.hidden = false;
    pop.style.left = `${Math.max(12, Math.min(at.left, innerWidth - pop.offsetWidth * uiScale() - 12))}px`;
    pop.style.top = `${Math.max(12, Math.min(at.top + 14, innerHeight - pop.offsetHeight * uiScale() - 12))}px`;
    input.focus();
  }
  docOn("click", event => {
    if (host.contains(event.target) || !getSelection().isCollapsed) return;
    const caret = document.caretPositionFromPoint?.(event.clientX, event.clientY);
    const hit = caret && marks.filter(mark => !mark.custom && mark.range.isPointInRange(caret.offsetNode, caret.offset))
      .sort((a, b) => a.range.toString().length - b.range.toString().length)[0];
    if (hit) showMark(hit, { left: event.clientX, top: event.clientY });
    else pop.hidden = true;
  });
  swatches(find(".swatches"), hoverColor, async name => {
    hoverColor = name;
    localStorage.setItem("preview-comments-color", name);
    if (!offeredTarget) return;
    try {
      if (!sessionId) sessionId = (await api("status")).sessionId;
      await api("comments", { ...offeredTarget, id: crypto.randomUUID(), sessionId, ...personField(), highlight: true, color: name });
      getSelection().removeAllRanges();
      contextual.hidden = true;
      await refreshHistory();
      applyMarks();
    } catch (error) { message(error.message, true); }
  });
  find(".ctx-comment").addEventListener("click", () => open(offeredTarget, offeredAnchor));
  pill.addEventListener("click", () => {
    if (pill.classList.contains("alert")) {
      const next = historyComments.find(c => !c.removed && (hasFresh(c) || awaiting(c)));
      if (next) { openThreadById(next.id); return; }
    }
    toolbar.hidden = !toolbar.hidden;
    pill.setAttribute("aria-expanded", String(!toolbar.hidden));
  });
  textarea.addEventListener("keydown", event => {
    if (softBreak(event)) return;
    if (sendKey(event)) { event.preventDefault(); interruptRequested = event.shiftKey; find("form").requestSubmit(); }
  });
  replyInput.addEventListener("keydown", event => {
    if (softBreak(event)) return;
    if (sendKey(event)) { event.preventDefault(); interruptRequested = event.shiftKey; find(".reply-form").requestSubmit(); }
  });
  const clock = seconds => `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(2).padStart(5, "0")}`;
  const videoPath = video => (video.currentSrc || video.src || "video").split("?")[0].split("/").filter(Boolean);
  // The file name, widened with parent folders only as far as needed to tell this page's videos apart.
  const videoName = video => {
    const mine = videoPath(video), others = [...(video.ownerDocument || document).querySelectorAll("video")].filter(v => v !== video).map(videoPath);
    let n = 1;
    while (n < mine.length && others.some(o => o.slice(-n).join("/") === mine.slice(-n).join("/"))) n++;
    return mine.slice(-n).join("/");
  };
  // Comments made before names were widened carry only the file name.
  const findVideo = (root, name) => {
    const all = [...root.querySelectorAll("video")];
    return all.find(v => videoName(v) === name) || all.find(v => videoPath(v).pop() === name);
  };
  function enhanceVideos() {
    for (const video of document.querySelectorAll(".vp-doc video")) {
      if (video.dataset.adrBar) continue;
      video.dataset.adrBar = "1";
      let fps = 25;
      if (video.requestVideoFrameCallback) {
        let last;
        const probe = (now, meta) => {
          if (last !== undefined && meta.mediaTime > last) fps = Math.round(1 / (meta.mediaTime - last)) || fps;
          last = meta.mediaTime;
          if (!video.paused) video.requestVideoFrameCallback(probe);
        };
        video.addEventListener("play", () => { last = undefined; video.requestVideoFrameCallback(probe); });
      }
      const bar = document.createElement("div");
      bar.style.cssText = "display:flex;gap:6px;align-items:center;margin:4px 0 16px;font:13px system-ui;color:#b7c1ce";
      const time = document.createElement("span");
      time.style.cssText = "min-width:70px;font-variant-numeric:tabular-nums";
      const make = (label, title, action) => {
        const b = document.createElement("button");
        b.type = "button"; b.textContent = label; b.title = title;
        b.style.cssText = "padding:3px 9px;border:1px solid #444c56;border-radius:6px;background:#22272e;color:#d0d7de;cursor:pointer";
        b.addEventListener("click", action);
        return b;
      };
      const step = frames => { video.pause(); video.currentTime = Math.max(0, video.currentTime + frames / fps); };
      bar.append(
        make("◀ frame", "Back one frame", () => step(-1)),
        make("frame ▶", "Forward one frame", () => step(1)),
        time,
        make("💬 Comment at this time", "Comment on this moment", () => {
          video.pause();
          open(context(video, "figure", `Video ${videoName(video)} @ ${clock(video.currentTime)}`), video);
        }));
      const refresh = () => { time.textContent = clock(video.currentTime); };
      video.addEventListener("timeupdate", refresh);
      video.addEventListener("seeked", refresh);
      refresh();
      video.after(bar);
    }
  }
  // The plugin may be updated under a running preview; say so instead of leaving old code in place.
  async function checkVersion() {
    try {
      const { running, onDisk } = await (await fetch("/__adr/version")).json();
      const stale = find(".sb-stale");
      stale.hidden = !running || !onDisk || running === onDisk;
      stale.textContent = `ADR ${onDisk} installed · restart preview`;
      stale.title = `This preview runs ADR ${running}`;
    } catch { /* static or offline */ }
  }
  checkVersion();
  setInterval(checkVersion, 60000);
  // "Viewed" state like a PR review: pages changed (or new) since your last visit get a mark in the tree. A page counts as viewed when you leave it.
  const pathNow = () => pagePath(location.href) || "/";
  let viewedPath = pathNow(), viewedFirst = true;
  // Links on this page that lead to a changed or new page get a blue dot, so the entry page shows where the news is.
  function markChangedLinks(pages) {
    if (!document.getElementById("adr-changed-links")) {
      const style = Object.assign(document.createElement("style"), { id: "adr-changed-links", textContent: "a[data-adr-changed]::after{content:'';display:inline-block;width:.45em;height:.45em;margin-left:.3em;border-radius:50%;background:#339af0;vertical-align:middle}a[data-adr-changed=new]::after{background:#51cf66}" });
      document.head.append(style);
    }
    for (const a of document.querySelectorAll(".vp-doc a[href], main a[href]")) {
      let state;
      try {
        const url = new URL(a.href, location.href);
        if (url.origin === location.origin) {
          const key = url.pathname.replace(/\.html$/, "").replace(/\/index$/, "/") || "/";
          state = pages[key] ?? pages[key.replace(/\/$/, "")] ?? pages[key + "/"];
          if (key === pathNow().replace(/\/$/, "") || key === pathNow()) state = undefined;
        }
      } catch { /* not a URL */ }
      if (state) a.dataset.adrChanged = state; else delete a.dataset.adrChanged;
    }
  }
  async function viewedSync(leaving) {
    try {
      const result = await api("viewed", leaving ? { path: leaving } : undefined);
      document.dispatchEvent(new CustomEvent("preview-comment-viewed", { detail: { pages: result.pages } }));
      markChangedLinks(result.pages);
      const count = Object.keys(result.pages).length;
      find(".sb-new").hidden = !count;
      find(".sb-new").textContent = `${count} changed · n`;
      if (viewedFirst) { viewedFirst = false; if (result.pages[viewedPath]) message(`This page ${result.pages[viewedPath] === "new" ? "is new" : "changed"} since your last visit`); }
    } catch { /* old server or static export */ }
  }
  viewedSync();
  setInterval(() => {
    const here = pathNow();
    if (here !== viewedPath) { const left = viewedPath; viewedPath = here; viewedSync(left); } else viewedSync();
  }, 5000);
  const leave = () => fetch("/__preview_comments/viewed", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json", "X-Preview-Comment": "1" }, body: JSON.stringify({ path: viewedPath }) }).catch(() => {});
  addEventListener("pagehide", leave);
  // A reload (an agent edited a page, or a restart) keeps the thread panel, the open thread, the scroll position and the focused message, for the same page within ten minutes.
  addEventListener("pagehide", () => {
    try { sessionStorage.setItem("adr-ui", JSON.stringify({ path: pathNow(), at: Date.now(), open: !history.hidden, thread: selectedThread || null,
      scroll: history.scrollTop, mid: shadow.activeElement?.dataset?.mid || null, card: shadow.activeElement?.dataset?.commentId || null, filter: historyFilter, mini: history.classList.contains("mini") })); } catch { /* storage off */ }
  });
  async function syncMarks() {
    enhanceVideos();
    try { await refreshHistory(); } catch { /* the bridge may be offline; keep the last marks */ }
    const pendingOpen = sessionStorage.getItem("adr-open-thread");
    if (pendingOpen && !historyComments.some(c => c.id === pendingOpen)) await loadAllHistory().catch(() => {});
    if (pendingOpen && historyComments.some(c => c.id === pendingOpen)) {
      sessionStorage.removeItem("adr-open-thread");
      openThreadById(pendingOpen);
    }
    let ui = null;
    try { ui = JSON.parse(sessionStorage.getItem("adr-ui") || "null"); } catch { ui = null; }
    sessionStorage.removeItem("adr-ui");
    if (ui?.open && !pendingOpen && ui.path === pathNow() && Date.now() - ui.at < 600000 && history.hidden) {
      if (!ui.thread && FILTERS.some(([value]) => value === ui.filter)) historyFilter = ui.filter;
      if (ui.thread) await (ui.mini ? openThreadMini : openThreadById)(ui.thread).catch(() => {}); else await openHistory();
      // The panel re-renders as history loads, so the focus and scroll are put back again once it settles.
      let touched = false;
      const touch = () => { touched = true; };
      history.addEventListener("wheel", touch, { once: true, passive: true });
      addEventListener("keydown", touch, { once: true, capture: true });
      const restore = () => {
        if (touched || history.hidden || shadow.activeElement?.matches("textarea, input, select")) return;
        const focused = (ui.mid && find(`.thread-messages [data-mid="${ui.mid}"]`)) || (ui.card && find(`.thread-card[data-comment-id="${ui.card}"]`));
        if (shadow.activeElement !== focused) focused?.focus({ preventScroll: true });
        history.scrollTop = ui.scroll || 0;
      };
      restore();
      for (const wait of [300, 900, 2000]) setTimeout(restore, wait);
    }
    if (sessionStorage.getItem("adr-open-threads")) { sessionStorage.removeItem("adr-open-threads"); commands.threads(); }
    applyMarks();
    announceAwaiting();
  }
  let markTimer;
  new MutationObserver(() => { syncBanners(); clearTimeout(markTimer); markTimer = setTimeout(applyMarks, 150); })
    .observe(document.body, { attributes: true, attributeFilter: ["hidden"], subtree: true });
  new MutationObserver(syncBanners).observe(shadow, { attributes: true, attributeFilter: ["hidden"], subtree: true });
  addEventListener("scroll", () => { if (marks.length) requestAnimationFrame(placeBubbles); }, { passive: true });
  addEventListener("resize", applyMarks);
  floatPanels().forEach(([el, key]) => el && makeDraggable(el, key));
  applyScale();
  applySiteFont();
  syncMarks();
  setInterval(syncMarks, 3000);
  // Landing on #anchor (also after SPA navigation): scroll the target clear of the nav bar and flash it.
  const landing = document.createElement("style");
  landing.textContent = `@keyframes adr-land{0%,60%{background:rgba(250,204,21,.38);outline:2px solid #facc15}100%{background:transparent;outline:2px solid transparent}}
    .adr-landed{animation:adr-land 2s ease-out;border-radius:4px;scroll-margin-top:calc(var(--vp-nav-height,64px) + 56px)}
    @media (prefers-reduced-motion:reduce){.adr-landed{animation:none;background:rgba(250,204,21,.3);transition:background 2s}}`;
  document.head.append(landing);
  let landed = "", landTries;
  function land() {
    const hash = decodeURIComponent(location.hash.slice(1));
    const key = location.pathname + "#" + hash;
    if (key === landed) return;
    if (!hash || /^(node|edge)-/.test(hash)) { landed = key; return; }
    const target = document.getElementById(hash);
    if (!target || !target.closest(".vp-doc")) { if ((landTries = (landTries ?? 0) + 1) > 20) landed = key; return; }
    landed = key; landTries = undefined;
    const mark = target.textContent.trim() ? target : target.parentElement;
    mark.classList.remove("adr-landed");
    void mark.offsetWidth;
    mark.classList.add("adr-landed");
    mark.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    setTimeout(() => mark.classList.remove("adr-landed"), 2200);
  }
  addEventListener("hashchange", () => { landed = ""; });
  setInterval(land, 250);
  const agentLine = find(".agent-status");
  let blocked = false;
  async function pollAgent() {
    try {
      const { agent } = await api("status");
      const now = agent?.state === "blocked";
      agentLine.hidden = !agent || agent.state === "idle" || !agent.text;
      agentLine.classList.toggle("blocked", now);
      if (!agentLine.hidden) agentLine.textContent = now ? `Copilot needs help: ${agent.text}` : `Copilot · ${agent.state}: ${agent.text}`;
      find(".dot").classList.toggle("blocked", now);
      if (now && !blocked) {
        find(".statusbar").hidden = false;
        if (globalThis.Notification?.permission === "granted") new Notification("Copilot is blocked", { body: agent.text });
        else if (globalThis.Notification?.permission === "default") Notification.requestPermission();
      }
      if (now !== blocked) {
        blocked = now;
        document.title = now ? `⛔ ${document.title}` : document.title.replace(/^⛔ /, "");
      }
    } catch { agentLine.hidden = true; }
  }
  setInterval(pollAgent, 2500);
  loadSettings();
  setInterval(loadSettings, 15000);
})();
