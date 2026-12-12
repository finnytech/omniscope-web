/**
 * OmniScope OSINT v4.1 — Fancy Tactical UI Animation Engine (Settings-Toggleable)
 * - Subtle ambient telemetry constellation canvas (60fps GPU-light, pauses when hidden)
 * - ANVISIEREN Target-Lock holographic sweep & reticle pulse
 * - 100% toggleable via Settings modal (#cfg-ui-fancy-fx) or ANVISIEREN side panel
 */
(function () {
    'use strict';

    const STORAGE_KEY = 'omni_fancy_fx_enabled';
    let enabled = true;
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved === 'false' || saved === '0') enabled = false;
    } catch (_) {}

    let canvas = null;
    let ctx = null;
    let rafId = null;
    let nodes = [];

    function initParticles(w, h) {
        const count = Math.min(42, Math.max(18, Math.floor((w * h) / 48000)));
        nodes = [];
        for (let i = 0; i < count; i++) {
            nodes.push({
                x: Math.random() * w,
                y: Math.random() * h,
                vx: (Math.random() - 0.5) * 0.35,
                vy: (Math.random() - 0.5) * 0.35,
                r: 1.1 + Math.random() * 1.4
            });
        }
    }

    function ensureCanvas() {
        if (canvas) return canvas;
        canvas = document.createElement('canvas');
        canvas.id = 'omni-fx-canvas';
        canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:0;opacity:0.42;transition:opacity 0.3s ease;';
        document.body.prepend(canvas);
        ctx = canvas.getContext('2d');
        const resize = () => {
            if (!canvas) return;
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
            initParticles(canvas.width, canvas.height);
        };
        resize();
        window.addEventListener('resize', resize, { passive: true });
        return canvas;
    }

    function drawFrame(ts) {
        if (!enabled || document.hidden || !ctx || !canvas) {
            rafId = null;
            return;
        }
        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        // Subtle radar sweep band
        const sweepY = ((ts * 0.045) % (h + 180)) - 90;
        const grad = ctx.createLinearGradient(0, sweepY - 60, 0, sweepY + 60);
        grad.addColorStop(0, 'rgba(6, 182, 212, 0)');
        grad.addColorStop(0.5, 'rgba(6, 182, 212, 0.055)');
        grad.addColorStop(1, 'rgba(6, 182, 212, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, sweepY - 60, w, 120);

        // Telemetry mesh nodes & links
        for (let i = 0; i < nodes.length; i++) {
            const p = nodes[i];
            p.x += p.vx;
            p.y += p.vy;
            if (p.x < 0 || p.x > w) p.vx *= -1;
            if (p.y < 0 || p.y > h) p.vy *= -1;

            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
            ctx.fill();

            for (let j = i + 1; j < nodes.length; j++) {
                const q = nodes[j];
                const dx = p.x - q.x;
                const dy = p.y - q.y;
                const d2 = dx * dx + dy * dy;
                if (d2 < 21000) {
                    const alpha = (1 - d2 / 21000) * 0.16;
                    ctx.beginPath();
                    ctx.moveTo(p.x, p.y);
                    ctx.lineTo(q.x, q.y);
                    ctx.strokeStyle = `rgba(6, 182, 212, ${alpha.toFixed(3)})`;
                    ctx.lineWidth = 0.8;
                    ctx.stroke();
                }
            }
        }
        rafId = requestAnimationFrame(drawFrame);
    }

    function startLoop() {
        if (!enabled) return;
        ensureCanvas();
        if (canvas) canvas.style.display = 'block';
        if (!rafId) rafId = requestAnimationFrame(drawFrame);
    }

    function stopLoop() {
        if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = null;
        }
        if (canvas) canvas.style.display = 'none';
    }

    function playTargetLockSweep(targetEl) {
        if (!enabled || !targetEl) return;
        let sweep = document.getElementById('omni-target-lock-fx');
        if (sweep) sweep.remove();
        sweep = document.createElement('div');
        sweep.id = 'omni-target-lock-fx';
        sweep.innerHTML = '<div class="omni-lock-laser"></div><div class="omni-lock-reticle">TARGET LOCKED</div>';
        targetEl.appendChild(sweep);
        setTimeout(() => { sweep?.remove(); }, 620);
    }

    function syncControls() {
        const chk = document.getElementById('cfg-ui-fancy-fx');
        if (chk) chk.checked = enabled;
        const sideBtn = document.getElementById('omni-focus-fx-btn');
        if (sideBtn) {
            sideBtn.textContent = enabled ? '✨ FX: AN' : '✨ FX: AUS';
            sideBtn.style.borderColor = enabled ? '#06b6d4' : '#475569';
            sideBtn.style.color = enabled ? '#67e8f9' : '#94a3b8';
        }
    }

    function setEnabled(val) {
        enabled = Boolean(val);
        try { localStorage.setItem(STORAGE_KEY, enabled ? 'true' : 'false'); } catch (_) {}
        document.body.classList.toggle('omni-fx-off', !enabled);
        document.body.classList.toggle('omni-fx-on', enabled);
        if (enabled) startLoop();
        else stopLoop();
        syncControls();
    }

    function init() {
        document.body.classList.toggle('omni-fx-off', !enabled);
        document.body.classList.toggle('omni-fx-on', enabled);
        if (enabled) startLoop();

        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && enabled) startLoop();
            else if (document.hidden) {
                if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
            }
        });

        const chk = document.getElementById('cfg-ui-fancy-fx');
        if (chk) {
            chk.checked = enabled;
            chk.addEventListener('change', (e) => setEnabled(e.target.checked));
        }
        syncControls();
    }

    window.OmniUiFx = {
        isEnabled: () => enabled,
        setEnabled,
        toggle: () => setEnabled(!enabled),
        playTargetLock: playTargetLockSweep,
        syncControls
    };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
