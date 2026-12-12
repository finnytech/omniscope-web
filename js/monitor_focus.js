/**
 * OmniScope OSINT v4.1 — ANVISIEREN (Single-Monitor Full-View Mode + Side Control Panel + Extra Monitor Tools)
 * Clean, non-stretched full-view workspace with context-aware controls, live filter, density switcher & FX toggle.
 */
(function () {
    'use strict';

    const STATE = {
        activeId: null,
        sidebarCollapsed: false,
        density: '2col'
    };

    function getMonitorCards() {
        return Array.from(document.querySelectorAll('.monitor-card')).filter(el => el.id);
    }

    function getMonitorMeta(card) {
        const badgeEl = card.querySelector('.monitor-id');
        const badge = badgeEl ? badgeEl.textContent.trim().slice(0, 14) : card.id.toUpperCase();
        const titleEl = card.querySelector('.monitor-title, h2, h3');
        let title = titleEl ? titleEl.textContent.trim() : '';
        if (!title) {
            const headerLeft = card.querySelector('.monitor-header-left');
            if (headerLeft) {
                title = headerLeft.textContent.replace(badge, '').trim().split('\n')[0].trim();
            }
        }
        title = (title || card.id).replace(/\s+/g, ' ').slice(0, 38);
        return { id: card.id, badge, title };
    }

    function triggerViewportRefresh() {
        const doRefresh = () => {
            try { window.dispatchEvent(new Event('resize')); } catch (_) {}
            try {
                if (window.MapController && window.MapController.map) {
                    window.MapController.map.invalidateSize(true);
                }
            } catch (_) {}
        };
        requestAnimationFrame(doRefresh);
        setTimeout(doRefresh, 180);
        setTimeout(doRefresh, 420);
    }

    function buildContextToolsHtml(cardId) {
        if (cardId === 'card-map') {
            return `
                <button class="ops-btn omni-fx-tool-btn" onclick="window.MapController?.setRadarProvider?.('nexrad_l3','velocity',false)">💨 VELOCITY</button>
                <button class="ops-btn omni-fx-tool-btn" onclick="window.MapController?.setRadarProvider?.('nexrad_l3','dual_pol_cc',false)">🔬 DUAL-POL</button>
                <button class="ops-btn omni-fx-tool-btn" onclick="document.getElementById('btn-hazcams-map-toggle')?.click()">🔥 HAZCAMS</button>
                <button class="ops-btn omni-fx-tool-btn" onclick="window.OmniHurricaneHunter?.refresh?.()">🌀 HUNTERS</button>
            `;
        }
        if (cardId === 'card-live-storm') {
            return `
                <button class="ops-btn omni-fx-tool-btn" onclick="window.OmniTornadoDetector?.runLiveScan?.()">🎯 SCAN NOW</button>
                <button class="ops-btn omni-fx-tool-btn" onclick="window.MapController?.updateLiveStormSidePanel?.()">⟳ SYNC STORMS</button>
            `;
        }
        if (cardId === 'card-webcam') {
            return `
                <button class="ops-btn omni-fx-tool-btn" onclick="const c=window.OmniHurricaneHunter?.controller?.lastHazcams?.[0]; if(c) window.OmniHurricaneHunter.openDirectFeed(c.id,false);">🔥 DIREKT-FEED HAZCAM</button>
                <button class="ops-btn omni-fx-tool-btn" onclick="window.OmniScopeMultiView?.toggleTvDrawer?.()">📺 LIVE TV (108)</button>
            `;
        }
        if (cardId === 'card-hurricane-hunter') {
            return `
                <button class="ops-btn omni-fx-tool-btn" onclick="window.OmniHurricaneHunter?.loadHazcams?.('volcano')">🌋 VULKANE</button>
                <button class="ops-btn omni-fx-tool-btn" onclick="window.OmniHurricaneHunter?.loadHazcams?.('wildfire')">🔥 WILDFIRE</button>
                <button class="ops-btn omni-fx-tool-btn" onclick="window.OmniHurricaneHunter?.loadHazcams?.('weather')">❄️ FINLAND</button>
                <button class="ops-btn omni-fx-tool-btn" onclick="window.OmniHurricaneHunter?.loadHazcams?.('asia')">🌏 SINGAPORE</button>
                <button class="ops-btn omni-fx-tool-btn" onclick="window.OmniHurricaneHunter?.loadHazcams?.('traffic')">🛣️ TEXAS</button>
            `;
        }
        return `<button class="ops-btn omni-fx-tool-btn" onclick="window.OmniMonitorFocus?.refreshView?.()">⟳ REFRESH</button>`;
    }

    function ensureExtraToolbar(card) {
        let bar = document.getElementById('omni-focus-extra-toolbar');
        if (bar) bar.remove();
        if (!card) return;

        const isMap = card.id === 'card-map';
        bar = document.createElement('div');
        bar.id = 'omni-focus-extra-toolbar';
        bar.innerHTML = `
            <div class="omni-extra-left">
                ${!isMap ? '<input id="omni-focus-filter-input" type="text" placeholder="🔍 Im Monitor filtern..." class="omni-extra-input" />' : ''}
                ${buildContextToolsHtml(card.id)}
            </div>
            <div class="omni-extra-right">
                ${!isMap ? `
                    <div class="omni-density-group" title="Spalten-Layout">
                        <button type="button" class="ops-btn omni-density-btn ${STATE.density === '2col' ? 'active' : ''}" data-density="2col">2-SPALTIG</button>
                        <button type="button" class="ops-btn omni-density-btn ${STATE.density === '3col' ? 'active' : ''}" data-density="3col">3-SPALTIG</button>
                        <button type="button" class="ops-btn omni-density-btn ${STATE.density === 'compact' ? 'active' : ''}" data-density="compact">KOMPAKT</button>
                    </div>
                ` : ''}
                <button id="omni-focus-copy-btn" type="button" class="ops-btn omni-fx-tool-btn">📋 SNAPSHOT</button>
            </div>
        `;

        const header = card.querySelector('.monitor-header');
        if (header && header.nextSibling) card.insertBefore(bar, header.nextSibling);
        else card.prepend(bar);

        const filterInput = document.getElementById('omni-focus-filter-input');
        if (filterInput) {
            filterInput.addEventListener('input', (e) => {
                const q = e.target.value.trim().toLowerCase();
                const body = card.querySelector('.monitor-body');
                if (!body) return;
                const items = body.querySelectorAll('.storm-alert-card, .storm-card, .news-item, .event-item, .log-entry, .animal-card, [data-filterable]');
                items.forEach(item => {
                    item.style.display = (!q || item.textContent.toLowerCase().includes(q)) ? '' : 'none';
                });
            });
        }

        bar.querySelectorAll('.omni-density-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                STATE.density = btn.dataset.density || '2col';
                card.setAttribute('data-focus-density', STATE.density);
                bar.querySelectorAll('.omni-density-btn').forEach(b => b.classList.toggle('active', b === btn));
            });
        });
        card.setAttribute('data-focus-density', STATE.density);

        document.getElementById('omni-focus-copy-btn')?.addEventListener('click', () => {
            const body = card.querySelector('.monitor-body');
            const text = body ? body.innerText.trim().slice(0, 3000) : '';
            if (text && navigator.clipboard) {
                navigator.clipboard.writeText(text).catch(() => {});
                const b = document.getElementById('omni-focus-copy-btn');
                if (b) { b.textContent = '✅ KOPIERT'; setTimeout(() => { b.textContent = '📋 SNAPSHOT'; }, 1200); }
            }
        });
    }

    function ensureSidePanel() {
        let panel = document.getElementById('omni-focus-sidebar');
        if (panel) return panel;

        panel = document.createElement('aside');
        panel.id = 'omni-focus-sidebar';
        panel.innerHTML = `
            <div class="omni-focus-side-header">
                <div>
                    <div class="omni-focus-kicker">OMNISCOPE // ANVISIEREN</div>
                    <div class="omni-focus-title" id="omni-focus-active-name">SINGLE MONITOR</div>
                </div>
                <button id="omni-focus-collapse-btn" class="ops-btn omni-focus-mini-btn" title="Seitenleiste einklappen">⇥</button>
            </div>
            <div class="omni-focus-actions">
                <button id="omni-focus-exit-btn" class="ops-btn omni-focus-exit-btn">⬅ ZURÜCK ZUM DASHBOARD (ESC)</button>
                <div class="omni-focus-quick-row">
                    <button id="omni-focus-refresh-btn" class="ops-btn omni-focus-mini-btn" style="flex:1;">⟳ REFRESH</button>
                    <button id="omni-focus-fs-btn" class="ops-btn omni-focus-mini-btn" style="flex:1;">⛶ FULL</button>
                    <button id="omni-focus-fx-btn" class="ops-btn omni-focus-mini-btn" style="flex:1;" title="Fancy UI Animationen ein/aus">✨ FX: AN</button>
                </div>
            </div>
            <div class="omni-focus-section-lbl">🎯 MONITOR ANVISIEREN (WECHSELN)</div>
            <div id="omni-focus-monitor-list" class="omni-focus-monitor-list"></div>
            <div class="omni-focus-footer">
                <div id="omni-focus-security-pill" class="omni-focus-sec-pill">🛡️ ZERO-FAKE ENGINE // LIVE</div>
            </div>
        `;
        document.body.appendChild(panel);

        document.getElementById('omni-focus-exit-btn')?.addEventListener('click', exitFocusMode);
        document.getElementById('omni-focus-collapse-btn')?.addEventListener('click', () => {
            STATE.sidebarCollapsed = !STATE.sidebarCollapsed;
            panel.classList.toggle('collapsed', STATE.sidebarCollapsed);
            document.body.classList.toggle('omni-focus-sidebar-collapsed', STATE.sidebarCollapsed);
            const btn = document.getElementById('omni-focus-collapse-btn');
            if (btn) btn.textContent = STATE.sidebarCollapsed ? '⇤' : '⇥';
            triggerViewportRefresh();
        });
        document.getElementById('omni-focus-refresh-btn')?.addEventListener('click', triggerViewportRefresh);
        document.getElementById('omni-focus-fs-btn')?.addEventListener('click', () => {
            try {
                if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
                else document.exitFullscreen?.();
            } catch (_) {}
        });
        document.getElementById('omni-focus-fx-btn')?.addEventListener('click', () => {
            window.OmniUiFx?.toggle?.();
        });
        window.OmniUiFx?.syncControls?.();

        return panel;
    }

    function renderSideMonitorList() {
        const listEl = document.getElementById('omni-focus-monitor-list');
        if (!listEl) return;
        const cards = getMonitorCards();
        listEl.innerHTML = '';
        cards.forEach(card => {
            const meta = getMonitorMeta(card);
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'omni-focus-mon-item' + (STATE.activeId === meta.id ? ' active' : '');
            btn.innerHTML = `<span class="omni-focus-mon-badge">${meta.badge}</span><span class="omni-focus-mon-label">${meta.title}</span>`;
            btn.addEventListener('click', () => focusMonitor(meta.id));
            listEl.appendChild(btn);
        });
    }

    function updateHeaderButtons() {
        getMonitorCards().forEach(card => {
            const btn = card.querySelector('.omni-anvisieren-btn');
            if (!btn) return;
            const isActive = STATE.activeId === card.id;
            btn.textContent = isActive ? '⬅ DASHBOARD' : '🎯 ANVISIEREN';
            btn.classList.toggle('active', isActive);
        });
    }

    function focusMonitor(cardId) {
        const card = document.getElementById(cardId);
        if (!card) return;
        ensureSidePanel();

        STATE.activeId = cardId;
        document.body.classList.add('omni-single-monitor-mode');

        getMonitorCards().forEach(el => {
            const isTarget = el.id === cardId;
            el.classList.toggle('omni-targeted-monitor', isTarget);
            el.classList.toggle('omni-hidden-monitor', !isTarget);
            if (!isTarget) el.removeAttribute('data-focus-density');
        });

        ensureExtraToolbar(card);

        const meta = getMonitorMeta(card);
        const titleEl = document.getElementById('omni-focus-active-name');
        if (titleEl) titleEl.textContent = `${meta.badge} // ${meta.title}`;

        renderSideMonitorList();
        updateHeaderButtons();
        window.OmniUiFx?.playTargetLock?.(card);
        window.scrollTo({ top: 0, behavior: 'instant' });
        triggerViewportRefresh();
    }

    function exitFocusMode() {
        STATE.activeId = null;
        document.getElementById('omni-focus-extra-toolbar')?.remove();
        document.body.classList.remove('omni-single-monitor-mode', 'omni-focus-sidebar-collapsed');
        const panel = document.getElementById('omni-focus-sidebar');
        if (panel) panel.classList.remove('collapsed');
        STATE.sidebarCollapsed = false;

        getMonitorCards().forEach(el => {
            el.classList.remove('omni-targeted-monitor', 'omni-hidden-monitor');
            el.removeAttribute('data-focus-density');
        });
        updateHeaderButtons();
        triggerViewportRefresh();
    }

    function toggleMonitor(cardId) {
        if (STATE.activeId === cardId) exitFocusMode();
        else focusMonitor(cardId);
    }

    function injectButtons() {
        const cards = getMonitorCards();
        cards.forEach(card => {
            const header = card.querySelector('.monitor-header');
            if (!header || header.querySelector('.omni-anvisieren-btn')) return;

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ops-btn omni-anvisieren-btn';
            btn.textContent = '🎯 ANVISIEREN';
            btn.title = 'Diesen Monitor im großen Einzel-Modus mit Seiten-Kontrollpanel öffnen';
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                toggleMonitor(card.id);
            });

            const rightSlot = header.querySelector('.monitor-header-right, .header-controls, .monitor-controls, .mon02-header-controls');
            if (rightSlot) rightSlot.prepend(btn);
            else header.appendChild(btn);
        });

        const resetTop = document.getElementById('btn-reset-top-monitors-bar');
        if (resetTop && !document.getElementById('btn-top-anvisieren')) {
            const topBtn = document.createElement('button');
            topBtn.id = 'btn-top-anvisieren';
            topBtn.type = 'button';
            topBtn.className = 'ops-btn omni-anvisieren-btn';
            topBtn.textContent = '🎯 ANVISIEREN (SINGLE VIEW)';
            topBtn.addEventListener('click', () => {
                if (STATE.activeId) exitFocusMode();
                else focusMonitor('card-map');
            });
            resetTop.parentElement?.insertBefore(topBtn, resetTop.nextSibling);
        }
    }

    function init() {
        injectButtons();
        ensureSidePanel();
        renderSideMonitorList();

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && STATE.activeId) {
                exitFocusMode();
            }
        });
    }

    window.OmniMonitorFocus = {
        focus: focusMonitor,
        exit: exitFocusMode,
        toggle: toggleMonitor,
        getActiveId: () => STATE.activeId,
        refreshView: triggerViewportRefresh,
        refreshList: () => { injectButtons(); renderSideMonitorList(); }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
