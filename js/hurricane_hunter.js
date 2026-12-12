/**
 * OmniScope OSINT v4.0 — Hurricane Hunter Tracker & Global Hazcams Module
 * 100% Real-Time Zero-Fake Telemetry:
 *   - NOAA WP-3D Orion (NOAA42 Kermit, NOAA43 Miss Piggy), G-IV (NOAA49 Gonzo), USAF 53rd WRS WC-130J (TEAL*)
 *   - NOAA NHC Active Tropical Cyclones
 *   - Global Hazcams (AlertCalifornia Wildfire Cams, USGS Volcano Cams, NPS)
 */
(function () {
    'use strict';

    class OmniHurricaneHunterController {
        constructor() {
            this.mc = null;
            this.hunterLayer = null;
            this.hazcamLayer = null;
            this.showHunters = true;
            this.showHazcams = false;
            this.lastHunterData = null;
            this.lastHazcams = [];
            this.pollTimer = null;
        }

        attach(mc) {
            if (!mc || !mc.map) return;
            this.mc = mc;
            if (!this.hunterLayer) this.hunterLayer = L.layerGroup().addTo(mc.map);
            if (!this.hazcamLayer) this.hazcamLayer = L.layerGroup();

            this.injectMonitorCard();
            this.fetchHurricaneHunters();
            this.fetchHazcams('all');

            if (this.pollTimer) clearInterval(this.pollTimer);
            this.pollTimer = setInterval(() => this.fetchHurricaneHunters(), 60000);
        }

        injectMonitorCard() {
            if (document.getElementById('card-hurricane-hunter')) return;
            const grid = document.querySelector('.dashboard-grid, .monitors-grid, main');
            if (!grid) return;

            const card = document.createElement('div');
            card.className = 'monitor-card';
            card.id = 'card-hurricane-hunter';
            card.setAttribute('data-monitor', 'mon-15');
            card.innerHTML = `
                <div class="monitor-header" style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                    <div class="monitor-header-left" style="display:flex;align-items:center;gap:6px;">
                        <span class="monitor-id" style="background:#0369a1;color:#fff;border-color:#38bdf8;">MON-15</span>
                        <span class="monitor-title">🌀 HURRICANE HUNTERS &amp; GLOBAL HAZCAMS</span>
                    </div>
                    <div class="monitor-header-right" style="display:flex;align-items:center;gap:5px;">
                        <button id="btn-hh-refresh" class="ops-btn" style="font-size:0.66rem;padding:3px 7px;">⟳ SYNC</button>
                        <button id="btn-hazcams-map-toggle" class="ops-btn" style="font-size:0.66rem;padding:3px 7px;border-color:#f97316;color:#fdba74;">🔥 HAZCAMS AUF KARTE</button>
                    </div>
                </div>
                <div class="monitor-body" style="padding:10px;display:flex;flex-direction:column;gap:10px;overflow-y:auto;font-family:var(--font-mono,monospace);font-size:0.72rem;">
                    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:6px;">
                        <div style="background:#090f1d;border:1px solid #1e293b;padding:7px;border-radius:4px;">
                            <div style="color:#94a3b8;font-size:0.62rem;">RECON FLÜGE IN DER LUFT</div>
                            <div id="hh-airborne-count" style="font-size:1.15rem;font-weight:900;color:#38bdf8;">0 AKTIV</div>
                        </div>
                        <div style="background:#090f1d;border:1px solid #1e293b;padding:7px;border-radius:4px;">
                            <div style="color:#94a3b8;font-size:0.62rem;">NHC TROPENSTÜRME</div>
                            <div id="hh-storms-count" style="font-size:1.15rem;font-weight:900;color:#f59e0b;">0 AKTIV</div>
                        </div>
                        <div style="background:#090f1d;border:1px solid #1e293b;padding:7px;border-radius:4px;">
                            <div style="color:#94a3b8;font-size:0.62rem;">HAZCAMS VERFÜGBAR</div>
                            <div id="hh-hazcam-count" style="font-size:1.15rem;font-weight:900;color:#10b981;">0 LIVE</div>
                        </div>
                    </div>

                    <div style="background:#050b16;border:1px solid #1e293b;border-radius:4px;padding:8px;">
                        <div style="color:#38bdf8;font-weight:800;margin-bottom:5px;">✈️ HURRICANE HUNTER FLOTTE (NOAA WP-3D / G-IV &amp; USAF 53rd WRS)</div>
                        <div id="hh-aircraft-list" style="display:flex;flex-direction:column;gap:5px;color:#cbd5e1;">Lade Live ADS-B &amp; NHC Telemetrie...</div>
                    </div>

                    <div style="background:#050b16;border:1px solid #1e293b;border-radius:4px;padding:8px;">
                        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;flex-wrap:wrap;">
                            <span style="color:#f97316;font-weight:800;">🔥 GLOBAL HAZCAMS &amp; 6 DIREKT-FEED PROVIDER (OHNE WEBSITE-RAHMEN)</span>
                            <select id="hh-hazcam-cat" class="sidebar-select" style="font-size:0.66rem;padding:2px 6px;">
                                <option value="all">Alle 6 Direkt-Feed Provider</option>
                                <option value="volcano">🌋 USGS VolcView Vulkane</option>
                                <option value="wildfire">🔥 AlertCalifornia Wildfire</option>
                                <option value="weather">❄️ Digitraffic Finland (Nordic)</option>
                                <option value="asia">🌏 Singapore LTA Live</option>
                                <option value="traffic">🛣️ Austin Texas DOT</option>
                            </select>
                        </div>
                        <div id="hh-hazcam-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:6px;max-height:260px;overflow-y:auto;"></div>
                    </div>
                </div>
            `;

            const anchor = document.getElementById('card-animal-tracker') || grid.firstElementChild;
            if (anchor && anchor.nextSibling) grid.insertBefore(card, anchor.nextSibling);
            else grid.appendChild(card);

            document.getElementById('btn-hh-refresh')?.addEventListener('click', () => {
                this.fetchHurricaneHunters();
                const cat = document.getElementById('hh-hazcam-cat')?.value || 'all';
                this.fetchHazcams(cat);
            });
            document.getElementById('hh-hazcam-cat')?.addEventListener('change', (e) => {
                this.fetchHazcams(e.target.value);
            });
            document.getElementById('btn-hazcams-map-toggle')?.addEventListener('click', () => {
                this.showHazcams = !this.showHazcams;
                const btn = document.getElementById('btn-hazcams-map-toggle');
                if (this.showHazcams) {
                    this.hazcamLayer.addTo(this.mc.map);
                    if (btn) btn.style.background = 'rgba(249,115,22,0.35)';
                } else {
                    this.mc.map.removeLayer(this.hazcamLayer);
                    if (btn) btn.style.background = '';
                }
            });

            if (window.OmniMonitorFocus && typeof window.OmniMonitorFocus.refreshList === 'function') {
                window.OmniMonitorFocus.refreshList();
            }
        }

        async fetchHurricaneHunters() {
            const fetchFn = window._originalFetch || window.fetch;
            try {
                const res = await fetchFn('/api/weather/hurricane-hunters');
                if (!res.ok) return;
                const data = await res.json();
                this.lastHunterData = data;
                this.renderHunters(data);
            } catch (_) {}
        }

        renderHunters(data) {
            const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
            const ac = Array.isArray(data.aircraft) ? data.aircraft : [];
            const storms = Array.isArray(data.active_storms) ? data.active_storms : [];

            const acEl = document.getElementById('hh-airborne-count');
            if (acEl) acEl.textContent = `${ac.length} AKTIV`;
            const stEl = document.getElementById('hh-storms-count');
            if (stEl) stEl.textContent = `${storms.length} AKTIV`;

            if (this.hunterLayer) {
                this.hunterLayer.clearLayers();
                ac.forEach(p => {
                    const icon = window.OmniSvgIcons
                        ? window.OmniSvgIcons.create('hurricane_hunter', { color: '#38bdf8', size: 28, rotateDeg: p.heading_deg || 0, badge: esc(p.callsign) })
                        : L.divIcon({ className: 'omni-hh-marker', html: `<div style="background:#0284c7;color:#fff;padding:2px 4px;border-radius:3px;font-size:10px;">${esc(p.callsign)}</div>`, iconSize: [60, 20] });
                    L.marker([p.lat, p.lon], { icon })
                        .bindPopup(`<div style="font-family:monospace;font-size:11px;"><b style="color:#38bdf8;">🌀 HURRICANE HUNTER: ${esc(p.callsign)} (${esc(p.nickname)})</b><br/>Typ: ${esc(p.aircraft_type)}<br/>Behörde: ${esc(p.agency)}<br/>Höhe: ${p.altitude_ft ?? 'N/A'} ft · Speed: ${p.ground_speed_kt ?? 'N/A'} kt · Kurs: ${p.heading_deg ?? 'N/A'}°</div>`)
                        .addTo(this.hunterLayer);
                });
                storms.forEach(s => {
                    const cIcon = window.OmniSvgIcons
                        ? window.OmniSvgIcons.create('cyclone', { color: '#f59e0b', size: 28, badge: esc(s.name) })
                        : null;
                    const marker = cIcon
                        ? L.marker([s.lat, s.lon], { icon: cIcon })
                        : L.circleMarker([s.lat, s.lon], { radius: 9, color: '#f59e0b', fillColor: '#dc2626', fillOpacity: 0.75, weight: 2 });
                    marker.bindPopup(`<div style="font-family:monospace;font-size:11px;"><b style="color:#f59e0b;">🌀 NHC: ${esc(s.classification)} ${esc(s.name)}</b><br/>Wind: ${s.intensity_kt ?? 'N/A'} kt · Druck: ${s.pressure_mb ?? 'N/A'} hPa<br/>Zugbahn: ${s.movement_dir ?? '--'}° @ ${s.movement_speed_kt ?? '--'} kt</div>`)
                        .addTo(this.hunterLayer);
                });
            }

            const listEl = document.getElementById('hh-aircraft-list');
            if (!listEl) return;
            if (!ac.length && !storms.length) {
                listEl.innerHTML = `<div style="color:#94a3b8;">✅ Live ADS-B &amp; NHC geprüft (Zero-Fake): Derzeit keine Hurricane-Hunter-Maschinen (NOAA42/43/49, TEAL*) in der Luft und keine aktiven NHC-Tropenstürme.</div>`;
                return;
            }
            const parts = [];
            ac.forEach(p => {
                parts.push(`<div style="display:flex;justify-content:space-between;align-items:center;background:#0f172a;border-left:3px solid #38bdf8;padding:6px 8px;border-radius:3px;">
                    <div><b style="color:#38bdf8;">✈️ ${esc(p.callsign)} (${esc(p.nickname)})</b> · ${esc(p.aircraft_type)}<br/><span style="color:#94a3b8;font-size:0.65rem;">${p.altitude_ft ?? 'N/A'} ft · ${p.ground_speed_kt ?? 'N/A'} kt · ${p.lat.toFixed(2)}°, ${p.lon.toFixed(2)}°</span></div>
                    <button class="ops-btn" style="font-size:0.64rem;padding:3px 6px;" onclick="window.MapController?.map?.setView([${p.lat},${p.lon}],7)">📍 KARTE</button>
                </div>`);
            });
            storms.forEach(s => {
                parts.push(`<div style="display:flex;justify-content:space-between;align-items:center;background:#1c0f0a;border-left:3px solid #f59e0b;padding:6px 8px;border-radius:3px;">
                    <div><b style="color:#f59e0b;">🌀 ${esc(s.classification)} ${esc(s.name)}</b><br/><span style="color:#cbd5e1;font-size:0.65rem;">${s.intensity_kt ?? 'N/A'} kt · ${s.pressure_mb ?? 'N/A'} hPa</span></div>
                    <button class="ops-btn" style="font-size:0.64rem;padding:3px 6px;" onclick="window.MapController?.map?.setView([${s.lat},${s.lon}],6)">📍 KARTE</button>
                </div>`);
            });
            listEl.innerHTML = parts.join('');
        }

        async fetchHazcams(category = 'all') {
            const fetchFn = window._originalFetch || window.fetch;
            try {
                const res = await fetchFn(`/api/webcams/hazcams?category=${encodeURIComponent(category)}&limit=36`);
                if (!res.ok) return;
                const data = await res.json();
                const cams = Array.isArray(data.cameras) ? data.cameras : [];
                this.lastHazcams = cams;
                this.renderHazcams(cams);
            } catch (_) {}
        }

        renderHazcams(cams) {
            const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
            const cntEl = document.getElementById('hh-hazcam-count');
            if (cntEl) cntEl.textContent = `${cams.length} LIVE`;

            if (this.hazcamLayer) {
                this.hazcamLayer.clearLayers();
                cams.forEach(c => {
                    const kind = c.category === 'volcano' ? 'volcano' : (c.category === 'wildfire' ? 'wildfire' : 'hazcam');
                    const col = c.category === 'volcano' ? '#ef4444' : (c.category === 'wildfire' ? '#f97316' : '#06b6d4');
                    const icon = window.OmniSvgIcons
                        ? window.OmniSvgIcons.create(kind, { color: col, size: 22 })
                        : null;
                    const m = icon
                        ? L.marker([c.lat, c.lon], { icon })
                        : L.circleMarker([c.lat, c.lon], { radius: 5, color: '#fff', weight: 1, fillColor: col, fillOpacity: 0.9 });
                    m.bindPopup(`<div style="font-family:monospace;font-size:11px;max-width:250px;"><b>${esc(c.name)}</b><br/><small style="color:#94a3b8;">${esc(c.provider)} · ${esc(c.region)} (Direkt-Feed)</small><br/><img src="${esc(c.image_url)}" style="width:236px;height:138px;object-fit:cover;margin-top:5px;border-radius:4px;border:1px solid #334155;background:#020617;" onerror="this.style.display='none'"/><button class="ops-btn" style="width:100%;margin-top:5px;font-size:10px;padding:4px;background:#0284c7;color:#fff;border:none;border-radius:3px;cursor:pointer;" onclick="window.OmniHurricaneHunter?.openDirectFeed('${esc(c.id)}')">📺 DIREKT-FEED IN MON-02 ÖFFNEN</button></div>`)
                      .addTo(this.hazcamLayer);
                });
            }

            const gridEl = document.getElementById('hh-hazcam-grid');
            if (gridEl) {
                gridEl.innerHTML = cams.slice(0, 24).map(c => `
                    <div style="background:#090f1d;border:1px solid #1e293b;border-radius:4px;overflow:hidden;cursor:pointer;" onclick="window.OmniHurricaneHunter?.openDirectFeed('${esc(c.id)}')">
                        <img src="${esc(c.image_url)}" loading="lazy" alt="${esc(c.name)}" style="width:100%;height:88px;object-fit:cover;display:block;background:#020617;" onerror="this.style.opacity='0.25'"/>
                        <div style="padding:4px 6px;">
                            <div style="color:#f8fafc;font-weight:700;font-size:0.65rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(c.name)}</div>
                            <div style="color:#94a3b8;font-size:0.6rem;">${esc(c.provider)} · Direkt-Feed</div>
                        </div>
                    </div>
                `).join('');
            }

            // Replace any website-iframe Panomax view in MON-02 with a clean direct live feed once on startup
            if (!this._didAutoDirectFeed && cams.length) {
                const player = document.getElementById('cam-player');
                const hasIframe = player && player.querySelector('iframe[src*="panomax"], iframe[src*="roundshot"]');
                const isEmpty = player && !player.querySelector('video, img');
                if (hasIframe || isEmpty) {
                    this._didAutoDirectFeed = true;
                    const preferred = cams.find(c => c.category === 'volcano' || c.category === 'wildfire') || cams[0];
                    if (preferred) this.openDirectFeed(preferred.id, false);
                }
            }
        }

        openDirectFeed(camId, panMap = true) {
            const cam = this.lastHazcams.find(x => x.id === camId);
            if (!cam) return;
            if (panMap && this.mc?.map) this.mc.map.setView([cam.lat, cam.lon], 10);
            const player = document.getElementById('cam-player');
            if (!player) return;
            const titleEl = document.getElementById('cam-active-title');
            if (titleEl) titleEl.innerText = `DIREKT-FEED // ${cam.name} (${cam.provider})`;
            const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
            const feedUrl = `${cam.image_url}${cam.image_url.includes('?') ? '&' : '?'}_t=${Date.now()}`;
            player.innerHTML = `
                <div style="position:relative;width:100%;height:100%;background:#020617;display:flex;align-items:center;justify-content:center;overflow:hidden;">
                    <img id="omni-direct-hazcam-img" src="${esc(feedUrl)}" alt="${esc(cam.name)}" style="width:100%;height:100%;object-fit:contain;display:block;" />
                    <div style="position:absolute;top:8px;left:8px;background:rgba(2,6,23,0.84);border:1px solid #06b6d4;color:#67e8f9;padding:3px 7px;border-radius:4px;font-family:monospace;font-size:10px;font-weight:800;">
                        LIVE DIREKT-FEED · ${esc(cam.provider)} (KEIN WEBSITE-IFRAME)
                    </div>
                </div>
            `;
            if (this._directRefreshTimer) clearInterval(this._directRefreshTimer);
            this._directRefreshTimer = setInterval(() => {
                const imgEl = document.getElementById('omni-direct-hazcam-img');
                if (!imgEl) { clearInterval(this._directRefreshTimer); return; }
                imgEl.src = `${cam.image_url}${cam.image_url.includes('?') ? '&' : '?'}_t=${Date.now()}`;
            }, 12000);
        }
    }

    const ctrl = new OmniHurricaneHunterController();
    window.OmniHurricaneHunter = {
        controller: ctrl,
        refresh: () => ctrl.fetchHurricaneHunters(),
        loadHazcams: (cat) => ctrl.fetchHazcams(cat),
        openDirectFeed: (id) => ctrl.openDirectFeed(id)
    };

    const waitMc = setInterval(() => {
        if (window.MapController && window.MapController.map) {
            clearInterval(waitMc);
            ctrl.attach(window.MapController);
        }
    }, 450);
})();
