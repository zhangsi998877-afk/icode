/**
 * ICode 全站统一加载遮罩（HTML 层）
 *
 * 职责：
 *   1. 创建 #icode-html-loading 全屏遮罩（内联样式，零依赖）。
 *   2. 按 window.__ICODE_BOOT_MANIFEST__ 的 tier 分层加载静态资源：
 *      同层 CSS/JS 并行创建，下一层必须等本层全部 load/error。
 *   3. 进度 0→40% 由资源字节权重驱动（40 × 已完成权重/总权重），单调不减。
 *   4. 30s watchdog：超时且未 finish 显示"重新加载"按钮，仅 finish() 可清除。
 *
 * 对外契约（window.__icodeLoader）：
 *   percent            当前进度（0-100）
 *   setProgress(p)     外部注入进度，内部 Math.max 保证单调不减；非 finish 状态封顶 95
 *   finish()           幂等；冲刺 100% → 短暂停留 → 淡出并隐藏遮罩（节点保留供 reshow）
 *                      → 清除 watchdog → 派发 window 事件 icode-html-loading-done
 *   reshow()           仅 finish 后生效：恢复遮罩并重置进度（组件二次 mounted 场景）
 *   onResourcesDone(cb) 全部 tier 资源加载完成（含错误）后调用一次；已完成则立即调用
 *
 * ES5、无模块语法、无外部依赖。加载器自身异常时直接移除遮罩放行页面，绝不永久遮挡。
 */
(function () {
    'use strict';

    var MASK_ID = 'icode-html-loading';
    var WATCHDOG_MS = 30000;      // 30s 看门狗
    var CSS_TIMEOUT_MS = 2000;    // 同层 CSS 加载超时兜底
    var RESOURCE_SEGMENT = 40;    // 资源阶段进度上限（0→40%）
    var INJECT_CAP = 95;          // 外部注入进度封顶（非 finish 状态）
    var FINISH_HOLD_MS = 300;     // 冲刺 100% 后的短暂停留
    var FADE_MS = 400;            // 淡出时长

    var state = {
        finished: false,          // finish() 是否已被调用（reshow 会复位）
        resourcesDone: false      // 全部 tier 资源是否已完成（含错误）
    };

    var els = { mask: null, fill: null, pct: null, reloadBtn: null };
    var watchdogTimer = null;
    var resourceDoneCallbacks = [];

    // ---------------- 工具 ----------------

    function safeLog() {
        try {
            if (window.console && console.error) {
                console.error.apply(console, arguments);
            }
        } catch (e) { /* 忽略 */ }
    }

    function safeCall(fn) {
        try { fn(); } catch (e) { safeLog('[icode-loader] callback error:', e); }
    }

    // ---------------- 进度 ----------------

    /** 单调不减地应用进度并刷新 UI */
    function applyPercent(p) {
        if (!(p > loader.percent)) return;
        loader.percent = p;
        try {
            if (els.fill) els.fill.style.width = p + '%';
            if (els.pct) els.pct.innerHTML = Math.floor(p) + '%';
        } catch (e) { /* UI 更新失败不影响进度语义 */ }
    }

    function setProgress(p) {
        if (state.finished) return;
        p = Number(p);
        if (isNaN(p) || !isFinite(p)) return;
        if (p < 0) p = 0;
        if (p > INJECT_CAP) p = INJECT_CAP;
        applyPercent(p);
    }

    // ---------------- watchdog ----------------

    function clearWatchdog() {
        if (watchdogTimer) {
            clearTimeout(watchdogTimer);
            watchdogTimer = null;
        }
    }

    // ---------------- 完成事件 ----------------

    function dispatchDone() {
        try {
            var ev;
            if (typeof window.CustomEvent === 'function') {
                ev = new CustomEvent('icode-html-loading-done');
            } else {
                ev = document.createEvent('Event');
                ev.initEvent('icode-html-loading-done', false, false);
            }
            window.dispatchEvent(ev);
        } catch (e) { safeLog('[icode-loader] dispatch event failed:', e); }
    }

    function onResourcesDone(cb) {
        if (typeof cb !== 'function') return;
        if (state.resourcesDone) {
            safeCall(cb);
            return;
        }
        resourceDoneCallbacks.push(cb);
    }

    function fireResourcesDone() {
        if (state.resourcesDone) return;
        state.resourcesDone = true;
        var cbs = resourceDoneCallbacks;
        resourceDoneCallbacks = [];
        for (var i = 0; i < cbs.length; i++) {
            safeCall(cbs[i]);
        }
    }

    // ---------------- finish ----------------

    function finish() {
        if (state.finished) return; // 幂等
        state.finished = true;

        // 无条件清 watchdog：与遮罩是否存在解耦，
        // 避免 finish 与 watchdog 竞态导致重载按钮悬浮在已隐藏遮罩之外
        clearWatchdog();

        if (!els.mask) {
            // finish 先于遮罩就绪（理论上不会发生，兜底）：派发事件，放行页面。
            dispatchDone();
            return;
        }

        // 冲刺 100%
        applyPercent(100);

        // 短暂停留后淡出
        setTimeout(function () {
            try {
                els.mask.style.opacity = '0';
                els.mask.style.pointerEvents = 'none';
            } catch (e) { /* 忽略 */ }

            setTimeout(function () {
                // 隐藏遮罩但保留节点（供 reshow 复用；页面级单例，无泄漏）
                try {
                    if (els.mask) {
                        els.mask.style.display = 'none';
                    }
                } catch (e) { /* 忽略 */ }
                // 派发完成事件（watchdog 已在 finish 入口清除）
                dispatchDone();
            }, FADE_MS);
        }, FINISH_HOLD_MS);
    }

    /**
     * 恢复遮罩：仅当 finish() 已执行过（state.finished===true）时生效。
     * 用于组件二次 mounted（路由切换）场景：HTML 遮罩已隐藏，
     * 而新一轮加载门控最长可达 15s，期间需要遮罩兜底。
     */
    function reshow() {
        if (!state.finished) return; // 首次挂载时遮罩本就可见且未 finish，空操作
        state.finished = false;

        // 进度归 0 并同步刷新 UI
        loader.percent = 0;
        try {
            if (els.fill) els.fill.style.width = '0%';
            if (els.pct) els.pct.innerHTML = '0%';
        } catch (e) { /* 忽略 */ }

        // 隐藏重载按钮并恢复遮罩显示
        try {
            if (els.reloadBtn) els.reloadBtn.style.display = 'none';
            if (els.mask) {
                els.mask.style.display = '';
                els.mask.style.opacity = '1';
                els.mask.style.pointerEvents = '';
            }
        } catch (e) { /* 忽略 */ }
    }

    // 对外 API（严格按契约）
    var loader = {
        percent: 0,
        setProgress: setProgress,
        finish: finish,
        reshow: reshow,
        onResourcesDone: onResourcesDone
    };
    window.__icodeLoader = loader;

    // ---------------- 遮罩 DOM ----------------

    function createMask() {
        if (state.finished) return; // finish 已先到，无需再创建遮罩
        if (document.getElementById(MASK_ID)) return; // 防重复

        var mask = document.createElement('div');
        mask.id = MASK_ID;
        mask.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;' +
            'z-index:9999;background:rgba(0,0,0,0.98);overflow:hidden;opacity:1;' +
            'transition:opacity ' + (FADE_MS / 1000) + 's ease;';

        // 居中标题（纯文字 logo）
        var logo = document.createElement('div');
        logo.style.cssText = 'position:absolute;top:45%;left:0;width:100%;' +
            'text-align:center;line-height:1;font-weight:bold;font-size:48px;color:#fafafa;';
        logo.innerHTML = 'Loading...';

        // 进度条容器（水平居中）
        var wrap = document.createElement('div');
        wrap.style.cssText = 'position:absolute;top:55%;left:50%;' +
            'transform:translateX(-50%);display:flex;align-items:center;';

        var bar = document.createElement('div');
        bar.style.cssText = 'width:300px;height:6px;background:#2b2b2b;' +
            'border-radius:3px;overflow:hidden;';

        var fill = document.createElement('div');
        fill.style.cssText = 'width:0%;height:100%;background:#34c2e3;' +
            'border-radius:3px;transition:width 0.1s linear;';
        bar.appendChild(fill);

        var pct = document.createElement('div');
        pct.style.cssText = 'min-width:36px;margin-left:12px;color:#fafafa;font-size:14px;';
        pct.innerHTML = '0%';

        wrap.appendChild(bar);
        wrap.appendChild(pct);

        // "重新加载"按钮：初始隐藏，watchdog 超时后显示
        var reloadBtn = document.createElement('button');
        reloadBtn.type = 'button';
        reloadBtn.innerHTML = '重新加载';
        reloadBtn.style.cssText = 'position:absolute;top:65%;left:50%;transform:translateX(-50%);' +
            'display:none;padding:8px 24px;border:none;border-radius:4px;' +
            'background:#34c2e3;color:#062a33;font-size:14px;cursor:pointer;';
        reloadBtn.onclick = function () { window.location.reload(); };

        mask.appendChild(logo);
        mask.appendChild(wrap);
        mask.appendChild(reloadBtn);

        // 尽早 append：body 就绪则 body，否则 documentElement（head 解析阶段 body 尚不存在）
        var parent = document.body || document.documentElement;
        parent.appendChild(mask);

        els.mask = mask;
        els.fill = fill;
        els.pct = pct;
        els.reloadBtn = reloadBtn;
    }

    // ---------------- 资源加载 ----------------

    function applyAttrs(el, attrs) {
        if (!attrs) return;
        for (var k in attrs) {
            if (Object.prototype.hasOwnProperty.call(attrs, k)) {
                try { el.setAttribute(k, attrs[k]); } catch (e) { /* 忽略非法属性 */ }
            }
        }
    }

    function startLoading() {
        var manifest = window.__ICODE_BOOT_MANIFEST__;
        if (!manifest || !manifest.length) {
            fireResourcesDone();
            return;
        }

        var totalWeight = 0;
        var doneWeight = 0;
        var tiers = {};
        var i, item, tier;

        // 汇总权重、按 tier 分组
        for (i = 0; i < manifest.length; i++) {
            item = manifest[i];
            if (!item || !item.url) continue;
            item.weight = Number(item.weight) > 0 ? Number(item.weight) : 0;
            totalWeight += item.weight;
            tier = Number(item.tier) > 0 ? Number(item.tier) : 1;
            if (!tiers[tier]) tiers[tier] = [];
            tiers[tier].push(item);
        }

        var tierNumbers = [];
        for (var key in tiers) {
            if (Object.prototype.hasOwnProperty.call(tiers, key)) {
                tierNumbers.push(Number(key));
            }
        }
        tierNumbers.sort(function (a, b) { return a - b; });

        /** 单个资源完成（load/error/超时均计入），按权重驱动进度 */
        function onItemDone(entry, failed) {
            if (entry.__icodeDone) return;
            entry.__icodeDone = true;
            doneWeight += entry.weight;
            if (failed) {
                safeLog('[icode-loader] resource load failed: ' + entry.url);
            }
            if (!state.finished && totalWeight > 0) {
                applyPercent(RESOURCE_SEGMENT * doneWeight / totalWeight);
            }
        }

        function loadEntry(entry, next) {
            var host = document.head ||
                document.getElementsByTagName('head')[0] ||
                document.documentElement;

            if (entry.type === 'css') {
                var link = document.createElement('link');
                link.rel = 'stylesheet';
                link.type = 'text/css';
                link.href = entry.url;
                applyAttrs(link, entry.attrs);

                var timer = null;
                var cssFinished = false;
                var finishCss = function (failed) {
                    if (cssFinished) return;
                    cssFinished = true;
                    if (timer) { clearTimeout(timer); timer = null; }
                    onItemDone(entry, failed);
                    next();
                };
                // 关键 CSS（cssCritical）不设超时，必须等 load/error，避免弱网放行导致 FOUC；
                // 普通 CSS 仍用 2s 超时兜底，同样计入完成
                if (!entry.cssCritical) {
                    timer = setTimeout(function () { timer = null; finishCss(false); }, CSS_TIMEOUT_MS);
                }
                link.onload = function () { finishCss(false); };
                link.onerror = function () { finishCss(true); };
                host.appendChild(link);
            } else {
                var script = document.createElement('script');
                script.type = 'text/javascript';
                script.src = entry.url;
                applyAttrs(script, entry.attrs);

                var jsFinished = false;
                var finishJs = function (failed) {
                    if (jsFinished) return;
                    jsFinished = true;
                    onItemDone(entry, failed);
                    next();
                };
                // onerror 同样计入完成并继续
                script.onload = function () { finishJs(false); };
                script.onerror = function () { finishJs(true); };
                // 动态创建的 script 默认 force-async=true（按下载完成顺序执行）；
                // 显式置为 false，确保同层脚本按插入（清单）顺序执行
                // （tier4 的 manifest→vendor→build chunks 顺序必须保证）。
                script.async = false;
                host.appendChild(script);
            }
        }

        /** 顺序执行各 tier；同层全部 load/error 后才进入下一层 */
        function runTier(idx) {
            if (idx >= tierNumbers.length) {
                fireResourcesDone();
                return;
            }
            var currentTier = tierNumbers[idx];
            var entries = tiers[currentTier];

            // tier4 守卫：externals（Vue）未就绪时告警，但继续执行不阻断
            if (currentTier === 4 && typeof window.Vue === 'undefined') {
                safeLog('[icode-loader] tier4 开始加载但 window.Vue 未定义（externals 未就绪），继续加载');
            }

            var pending = entries.length;
            if (pending === 0) {
                runTier(idx + 1);
                return;
            }
            var onOneDone = function () {
                pending -= 1;
                if (pending <= 0) runTier(idx + 1);
            };
            for (var j = 0; j < entries.length; j++) {
                loadEntry(entries[j], onOneDone);
            }
        }

        runTier(0);
    }

    // ---------------- 启动 ----------------

    try {
        // 30s watchdog：自脚本执行起计时，仅 finish() 能清除
        watchdogTimer = setTimeout(function () {
            watchdogTimer = null;
            if (state.finished) return;
            if (els.reloadBtn) {
                els.reloadBtn.style.display = 'block';
            }
        }, WATCHDOG_MS);

        // 预取游戏引擎脚本：不必等全部 tier 完成才开始下载，弱网首帧更快
        // （不支持 preload 的浏览器忽略该 link，无害）
        try {
            if (window.__ICODE_ENGINE_URL__) {
                var preload = document.createElement('link');
                preload.rel = 'preload';
                preload.as = 'script';
                preload.href = window.__ICODE_ENGINE_URL__;
                var headEl = document.head ||
                    document.getElementsByTagName('head')[0] ||
                    document.documentElement;
                headEl.appendChild(preload);
            }
        } catch (e) { /* 预取失败不影响主流程 */ }

        createMask();
        startLoading();
    } catch (err) {
        // 加载器自身异常：直接移除遮罩、放行页面，绝不永久遮挡
        safeLog('[icode-loader] loader error, releasing page:', err);
        try {
            if (els.mask && els.mask.parentNode) {
                els.mask.parentNode.removeChild(els.mask);
            }
        } catch (e) { /* 忽略 */ }
        els.mask = null;
        els.fill = null;
        els.pct = null;
        els.reloadBtn = null;
        clearWatchdog();
        fireResourcesDone();
    }
})();
