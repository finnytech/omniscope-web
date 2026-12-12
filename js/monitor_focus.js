/**
 * OmniScope OSINT v4.0 — ANVISIEREN (Single-Monitor Focus Mode + Side Control Panel)
 * Allows targeting any dashboard monitor (MON-01..MON-14, STORM, etc.) into a full-size
 * single-monitor view with a dedicated side control panel for instant monitor switching.
 */
(function () {
    'use strict';

    const STATE = {
        activeId: null,
        sidebarCollapsed: false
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
                    <button id="omni-focus-refresh-btn" class="ops-btn omni-focus-mini-btn" style="flex:1;">⟳ VIEW REFRESH</button>
                    <button id="omni-focus-fs-btn" class="ops-btn omni-focus-mini-btn" style="flex:1;">⛶ FULLSCREEN</button>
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
        });

        const meta = getMonitorMeta(card);
        const titleEl = document.getElementById('omni-focus-active-name');
        if (titleEl) titleEl.textContent = `${meta.badge} // ${meta.title}`;

        renderSideMonitorList();
        updateHeaderButtons();
        window.scrollTo({ top: 0, behavior: 'instant' });
        triggerViewportRefresh();
    }

    function exitFocusMode() {
        STATE.activeId = null;
        document.body.classList.remove('omni-single-monitor-mode', 'omni-focus-sidebar-collapsed');
        const panel = document.getElementById('omni-focus-sidebar');
        if (panel) panel.classList.remove('collapsed');
        STATE.sidebarCollapsed = false;

        getMonitorCards().forEach(el => {
            el.classList.remove('omni-targeted-monitor', 'omni-hidden-monitor');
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

            const rightSlot = header.querySelector('.monitor-header-right, .header-controls, .monitor-controls');
            if (rightSlot) rightSlot.prepend(btn);
            else header.appendChild(btn);
        });

        // Add quick topbar ANVISIEREN button if not present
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
        refreshList: () => { injectButtons(); renderSideMonitorList(); }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
