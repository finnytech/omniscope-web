/**
 * OmniScope OSINT v4.0 — Cloudflare Turnstile Interactive Gate (Web UI)
 * Protects /api/premium/* (server-side secret API keys + edge cache) via a 12h signed HttpOnly session.
 * Public Agent/Bot Web API (/api/* keyless OSINT endpoints) stays completely open without Turnstile.
 */
(function () {
    'use strict';

    const STATE = {
        enabled: false,
        verified: false,
        siteKey: null,
        configuredProviders: {}
    };

    function loadTurnstileScript() {
        return new Promise((resolve, reject) => {
            if (window.turnstile) return resolve();
            const existing = document.querySelector('script[src*="challenges.cloudflare.com/turnstile/v0/api.js"]');
            if (existing) {
                existing.addEventListener('load', resolve);
                existing.addEventListener('error', reject);
                return;
            }
            const s = document.createElement('script');
            s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
            s.async = true;
            s.defer = true;
            s.onload = resolve;
            s.onerror = reject;
            document.head.appendChild(s);
        });
    }

    function updateStatusPill() {
        const pill = document.getElementById('omni-focus-security-pill');
        if (!pill) return;
        const activeCount = Object.values(STATE.configuredProviders || {}).filter(Boolean).length;
        if (!STATE.enabled) {
            pill.textContent = '🛡️ ZERO-FAKE ENGINE // KEYLESS LIVE';
        } else if (STATE.verified) {
            pill.textContent = `✅ TURNSTILE VERIFIZIERT // ${activeCount} PREMIUM-KEYS AKTIV`;
        } else {
            pill.textContent = '🔒 TURNSTILE AUSSTEHEND // KLICK ZUM FREISCHALTEN';
            pill.style.cursor = 'pointer';
            pill.onclick = () => showGateModal();
        }
    }

    async function showGateModal() {
        if (!STATE.enabled || !STATE.siteKey || STATE.verified) return;
        let overlay = document.getElementById('omni-turnstile-gate');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'omni-turnstile-gate';
            overlay.style.cssText = 'position:fixed;inset:0;z-index:20000;background:rgba(2,6,23,0.92);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;padding:16px;font-family:var(--font-mono,monospace);';
            overlay.innerHTML = `
                <div style="background:#070d1a;border:2px solid #06b6d4;border-radius:10px;max-width:440px;width:100%;padding:20px;box-shadow:0 0 36px rgba(6,182,212,0.32);color:#e2e8f0;text-align:center;">
                    <div style="font-size:0.7rem;color:#06b6d4;font-weight:800;letter-spacing:1px;">OMNISCOPE // CLOUDFLARE ANTI-BOT SCHUTZ</div>
                    <h3 style="margin:6px 0 8px 0;font-size:1.05rem;color:#f8fafc;">🛡️ Bestätige, dass du kein Bot bist</h3>
                    <p style="font-size:0.74rem;color:#94a3b8;line-height:1.45;margin:0 0 14px 0;">
                        Einmalige Prüfung pro Session schaltet alle gecachten Premium-Provider (MapTiler, Windy, OpenWeather, NASA FIRMS, AISStream) über unseren Edge-Proxy frei. Die offene Agent-API bleibt davon unberührt.
                    </p>
                    <div id="omni-turnstile-widget-box" style="display:flex;justify-content:center;min-height:68px;margin-bottom:12px;"></div>
                    <div id="omni-turnstile-status" style="font-size:0.72rem;color:#38bdf8;min-height:18px;margin-bottom:10px;"></div>
                    <button id="omni-turnstile-skip-btn" type="button" class="ops-btn" style="font-size:0.68rem;padding:5px 10px;background:rgba(30,41,59,0.8);border:1px solid #334155;color:#94a3b8;cursor:pointer;border-radius:4px;">
                        Ohne Premium-Provider fortfahren (nur Public Feeds)
                    </button>
                </div>
            `;
            document.body.appendChild(overlay);
            document.getElementById('omni-turnstile-skip-btn')?.addEventListener('click', () => {
                overlay.style.display = 'none';
            });
        } else {
            overlay.style.display = 'flex';
        }

        const statusEl = document.getElementById('omni-turnstile-status');
        try {
            await loadTurnstileScript();
            const box = document.getElementById('omni-turnstile-widget-box');
            if (!box || !window.turnstile) return;
            box.innerHTML = '';
            window.turnstile.render(box, {
                sitekey: STATE.siteKey,
                action: 'human_gate',
                theme: 'dark',
                callback: async (token) => {
                    if (statusEl) statusEl.textContent = '⏳ Prüfe Token serverseitig...';
                    try {
                        const r = await fetch('/api/auth/turnstile/verify', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ 'cf-turnstile-response': token })
                        });
                        const data = await r.json();
                        if (r.ok && data.verified) {
                            STATE.verified = true;
                            STATE.configuredProviders = data.configured_providers || STATE.configuredProviders;
                            if (statusEl) statusEl.textContent = '✅ Verifiziert! Premium-Proxy freigeschaltet.';
                            updateStatusPill();
                            window.dispatchEvent(new CustomEvent('omni:turnstile-verified', { detail: data }));
                            setTimeout(() => { overlay.style.display = 'none'; }, 450);
                        } else {
                            if (statusEl) statusEl.textContent = '❌ Verifizierung abgelehnt. Bitte erneut versuchen.';
                        }
                    } catch (_) {
                        if (statusEl) statusEl.textContent = '❌ Netzwerkfehler bei der Prüfung.';
                    }
                }
            });
        } catch (_) {
            if (statusEl) statusEl.textContent = '⚠️ Turnstile-Skript konnte nicht geladen werden.';
        }
    }

    async function init() {
        try {
            const r = await fetch('/api/auth/turnstile/config', { cache: 'no-store' });
            if (!r.ok) return;
            const cfg = await r.json();
            STATE.enabled = Boolean(cfg.enabled);
            STATE.verified = Boolean(cfg.verified);
            STATE.siteKey = cfg.siteKey || null;
            STATE.configuredProviders = cfg.configured_providers || {};
            updateStatusPill();
            if (STATE.enabled && !STATE.verified && STATE.siteKey) {
                showGateModal();
            }
        } catch (_) {}
    }

    window.OmniTurnstileGate = {
        getState: () => Object.assign({}, STATE),
        openGate: showGateModal
    };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
