/**
 * OmniScope OSINT — Bio-Telemetry & Wildlife Animal Tracker (MON-13 Red Panel // v3.0.0)
 * Strict Zero-Fake Policy: Shows ONLY genuine provider telemetry, coordinates, paths & cams.
 */
(function () {
    'use strict';

    const state = {
        animals: [],
        filtered: [],
        selectedId: null,
        activeSource: 'all',
        searchQuery: '',
        activePathId: null,
        activePathData: null,
        markerMap: new Map(),
        loadedOnce: false,
        loading: false
    };

    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));

    function getSpeciesEmoji(animal) {
        const txt = `${animal.commonName || ''} ${animal.species || ''} ${animal.category || ''}`.toLowerCase();
        if (txt.includes('shark') || txt.includes('carcharodon') || txt.includes('hai')) return '🦈';
        if (txt.includes('seal') || txt.includes('phoca') || txt.includes('robbe')) return '🦭';
        if (txt.includes('turtle') || txt.includes('chelonia') || txt.includes('schildkröte')) return '🐢';
        if (txt.includes('whale') || txt.includes('balaen') || txt.includes('orca') || txt.includes('wal')) return '🐋';
        if (txt.includes('bear') || txt.includes('ursus') || txt.includes('bär')) return '🐻';
        if (txt.includes('albatross') || txt.includes('eagle') || txt.includes('raptor') || txt.includes('phoebastria')) return '🦅';
        if (animal.category === 'birdweather' || txt.includes('aves') || txt.includes('bird')) return '🐦';
        if (txt.includes('elephant') || txt.includes('loxodonta')) return '🐘';
        if (txt.includes('lion') || txt.includes('panthera')) return '🦁';
        if (txt.includes('deer') || txt.includes('dama') || txt.includes('fox') || txt.includes('vulpes')) return '🦌';
        if (animal.category === 'marine') return '🐬';
        return '🐾';
    }

    function formatShortTime(ts) {
        if (!ts) return 'Zeitstempel n/v';
        const d = new Date(ts);
        if (isNaN(d.getTime())) return String(ts).slice(0, 19);
        return d.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
    }

    function updateCounters() {
        const badge = document.getElementById('animal-count-badge');
        if (badge) badge.textContent = `${state.filtered.length} TIERE AKTIV`;
        const topCount = document.getElementById('animals-count-tag');
        if (topCount) topCount.textContent = String(state.animals.length);
        const sideCount = document.getElementById('side-animals-count-tag');
        if (sideCount) sideCount.textContent = String(state.animals.length);
    }

    function renderList() {
        const listEl = document.getElementById('animal-tracker-list');
        if (!listEl) return;
        updateCounters();

        if (state.loading && state.animals.length === 0) {
            listEl.innerHTML = `<div style="padding:14px;text-align:center;color:#fca5a5;font-size:0.72rem;">🔴 Lade echte Telemetrie- &amp; Wildlife-Feeds...</div>`;
            return;
        }
        if (state.filtered.length === 0) {
            listEl.innerHTML = `<div style="padding:14px;text-align:center;color:#94a3b8;font-size:0.72rem;">Keine Tiere für aktuellen Filter gefunden.</div>`;
            return;
        }

        listEl.innerHTML = state.filtered.map(a => {
            const isSel = a.id === state.selectedId;
            const icon = getSpeciesEmoji(a);
            const ageSex = [a.age ? `Alter: ${esc(a.age)}` : null, a.sex ? `Sex: ${esc(a.sex)}` : null].filter(Boolean).join(' • ');
            const camBadge = a.hasLiveCam ? `<span class="animal-mini-pill cam">📹 CAM</span>` : '';
            const pathBadge = a.trackSupported ? `<span class="animal-mini-pill path">〰️ TRACK</span>` : '';
            return `
                <div class="animal-list-item ${isSel ? 'is-selected' : ''}" data-animal-id="${esc(a.id)}">
                    <div class="animal-item-top">
                        <span class="animal-item-name">${icon} ${esc(a.name)}</span>
                        <div style="display:flex;gap:3px;align-items:center;">${camBadge}${pathBadge}</div>
                    </div>
                    <div class="animal-item-species">${esc(a.commonName || a.species)}${a.species && a.commonName && a.species !== a.commonName ? ` <i>(${esc(a.species)})</i>` : ''}</div>
                    <div class="animal-item-meta">
                        <span>${esc(a.source)}</span>
                        <span>${isFinite(a.lat) && isFinite(a.lon) ? `${a.lat.toFixed(2)}°, ${a.lon.toFixed(2)}°` : '--'}</span>
                    </div>
                    ${ageSex ? `<div style="font-size:0.61rem;color:#fda4af;margin-top:2px;">${ageSex}</div>` : ''}
                </div>
            `;
        }).join('');

        listEl.querySelectorAll('.animal-list-item').forEach(el => {
            el.addEventListener('click', () => {
                selectAnimal(el.getAttribute('data-animal-id'));
            });
        });
    }

    function renderDossier() {
        const dosEl = document.getElementById('animal-tracker-dossier');
        if (!dosEl) return;
        const a = state.animals.find(x => x.id === state.selectedId) || state.filtered[0];
        if (!a) {
            dosEl.innerHTML = `<div style="padding:18px;text-align:center;color:#94a3b8;font-size:0.74rem;">Wähle ein Tier links aus der Telemetrie-Liste, um echte GPS-Stats, Pfad-Historie und verfügbare Live-Cams anzuzeigen.</div>`;
            return;
        }
        state.selectedId = a.id;
        const icon = getSpeciesEmoji(a);
        const pathActive = state.activePathId === a.id;
        const pathBtnText = pathActive
            ? `🧹 HIDE PATH${state.activePathData?.distance_km ? ` (${state.activePathData.distance_km} km)` : ''}`
            : (a.trackSupported ? '〰️ SHOW PATH (MON-01)' : '〰️ KEIN PFAD VERFÜGBAR');
        const camBtnDisabled = !a.hasLiveCam;
        const camBtnLabel = a.stream?.type === 'archive_card'
            ? '📷 LILA ARCHIVE (MON-02)'
            : (a.hasLiveCam ? '📹 LIVE CAM → MON-02' : '📹 KEINE LIVE-CAM');

        const ageText = a.age || 'Nicht gemeldet';
        const sexText = a.sex || 'Nicht gemeldet';
        const extraMetric = a.lengthM ? `${a.lengthM} m` : (a.confidence != null ? `${a.confidence}% Akustik-Conf.` : 'Keine Zusatz-Sensordaten');

        dosEl.innerHTML = `
            <div class="animal-dossier-head">
                <div>
                    <div class="animal-dossier-title">${icon} ${esc(a.name)}</div>
                    <div class="animal-dossier-sub">${esc(a.commonName || '')}${a.species ? ` // <i>${esc(a.species)}</i>` : ''}</div>
                </div>
                <span class="animal-source-badge">${esc(a.source)}</span>
            </div>

            ${a.photoUrl ? `<div style="margin:6px 0;border-radius:4px;overflow:hidden;border:1px solid rgba(239,68,68,0.35);max-height:92px;background:#000;"><img src="${esc(a.photoUrl)}" alt="${esc(a.name)}" style="width:100%;height:92px;object-fit:cover;display:block;" /></div>` : ''}

            <div class="animal-stats-grid">
                <div class="animal-stat-cell"><span class="lbl">ALTER / STADIUM</span><span class="val">${esc(ageText)}</span></div>
                <div class="animal-stat-cell"><span class="lbl">GESCHLECHT</span><span class="val">${esc(sexText)}</span></div>
                <div class="animal-stat-cell"><span class="lbl">TELEMETRIE</span><span class="val">${esc(extraMetric)}</span></div>
                <div class="animal-stat-cell"><span class="lbl">LETZTER PING</span><span class="val">${esc(formatShortTime(a.lastSeen))}</span></div>
                <div class="animal-stat-cell" style="grid-column:span 2;"><span class="lbl">KOORDINATEN &amp; SEKTOR</span><span class="val">${a.lat.toFixed(4)}°, ${a.lon.toFixed(4)}° // ${esc(a.area || 'Open Sector')}</span></div>
            </div>

            <div class="animal-actions-row">
                <button id="btn-animal-target" class="animal-act-btn primary">🎯 ANVISIEREN</button>
                <button id="btn-animal-path" class="animal-act-btn ${pathActive ? 'active-path' : ''}" ${!a.trackSupported ? 'disabled title="Für diesen Einzel-Sensorpunkt liegt beim Provider kein historischer Bewegungspfad vor"' : ''}>${pathBtnText}</button>
                <button id="btn-animal-cam" class="animal-act-btn cam" ${camBtnDisabled ? 'disabled title="Zero-Fake Policy: Dieses GPS-Tag besitzt keinen Kamera-Livestream"' : ''}>${camBtnLabel}</button>
            </div>
        `;

        document.getElementById('btn-animal-target')?.addEventListener('click', () => targetAnimal(a.id));
        document.getElementById('btn-animal-path')?.addEventListener('click', () => toggleAnimalPath(a.id));
        document.getElementById('btn-animal-cam')?.addEventListener('click', () => {
            if (a.hasLiveCam) window.streamAnimalCamToMon2(a);
        });
    }

    function syncMapMarkers() {
        const mc = window.MapController;
        if (!mc || !mc.map || !mc.animalsLayer) return;
        mc.animalsLayer.clearLayers();
        state.markerMap.clear();

        const list = state.filtered.length ? state.filtered : state.animals;
        list.forEach(a => {
            if (!isFinite(a.lat) || !isFinite(a.lon)) return;
            const iconEmoji = getSpeciesEmoji(a);
            const isSel = a.id === state.selectedId;
            const html = `<div class="animal-map-pin ${a.hasLiveCam ? 'has-cam' : ''} ${isSel ? 'is-selected' : ''}"><span>${iconEmoji}</span></div>`;
            const divIcon = L.divIcon({
                className: 'animal-div-icon-wrap',
                html,
                iconSize: [28, 28],
                iconAnchor: [14, 14]
            });

            const m = L.marker([a.lat, a.lon], { icon: divIcon });
            const popupHtml = `
                <div style="min-width:225px;font-family:var(--font-mono,monospace);color:#f8fafc;">
                    <div style="font-weight:800;color:#fca5a5;font-size:13px;border-bottom:1px solid rgba(239,68,68,0.4);padding-bottom:4px;margin-bottom:5px;">
                        ${iconEmoji} ${esc(a.name)}
                    </div>
                    <div style="font-size:11px;color:#cbd5e1;margin-bottom:4px;"><b>Art:</b> ${esc(a.commonName || a.species)}${a.species ? ` (<i>${esc(a.species)}</i>)` : ''}</div>
                    ${a.age ? `<div style="font-size:11px;color:#fda4af;"><b>Alter/Stadium:</b> ${esc(a.age)}</div>` : ''}
                    ${a.sex ? `<div style="font-size:11px;color:#fda4af;"><b>Geschlecht:</b> ${esc(a.sex)}</div>` : ''}
                    <div style="font-size:10px;color:#94a3b8;margin:4px 0;">📍 ${a.lat.toFixed(4)}°, ${a.lon.toFixed(4)}°<br>🕒 ${esc(formatShortTime(a.lastSeen))}<br>📡 ${esc(a.source)}</div>
                    <div style="display:flex;gap:4px;margin-top:6px;">
                        <button onclick="window.OmniAnimalTracker && window.OmniAnimalTracker.targetAnimal('${esc(a.id)}')" style="flex:1;padding:4px;font-size:10px;background:#dc2626;color:#fff;border:none;border-radius:3px;cursor:pointer;font-weight:700;">🎯 FOKUS</button>
                        ${a.trackSupported ? `<button onclick="window.OmniAnimalTracker && window.OmniAnimalTracker.toggleAnimalPath('${esc(a.id)}')" style="flex:1;padding:4px;font-size:10px;background:#b91c1c;color:#fde047;border:1px solid #f59e0b;border-radius:3px;cursor:pointer;font-weight:700;">〰️ PATH</button>` : ''}
                        ${a.hasLiveCam ? `<button onclick="window.OmniAnimalTracker && window.OmniAnimalTracker.openCam('${esc(a.id)}')" style="flex:1;padding:4px;font-size:10px;background:#0284c7;color:#fff;border:none;border-radius:3px;cursor:pointer;font-weight:700;">📹 MON-02</button>` : ''}
                    </div>
                </div>
            `;
            m.bindPopup(popupHtml);
            m.on('click', () => {
                state.selectedId = a.id;
                renderList();
                renderDossier();
            });
            m.addTo(mc.animalsLayer);
            state.markerMap.set(a.id, m);
        });
    }

    function targetAnimal(id) {
        const a = state.animals.find(x => x.id === id);
        if (!a) return;
        state.selectedId = a.id;
        renderList();
        renderDossier();
        const mc = window.MapController;
        if (mc && mc.map) {
            if (mc.animalsLayer && !mc.map.hasLayer(mc.animalsLayer)) {
                mc.animalsLayer.addTo(mc.map);
            }
            mc.map.flyTo([a.lat, a.lon], Math.max(mc.map.getZoom() || 4, 6), { duration: 1.1 });
            const marker = state.markerMap.get(a.id);
            if (marker) setTimeout(() => marker.openPopup(), 350);
        }
    }

    async function toggleAnimalPath(id) {
        const mc = window.MapController;
        if (!mc || !mc.map || !mc.animalPathLayer) return;

        if (state.activePathId === id) {
            mc.animalPathLayer.clearLayers();
            state.activePathId = null;
            state.activePathData = null;
            renderDossier();
            return;
        }

        const a = state.animals.find(x => x.id === id);
        if (!a || !a.trackSupported) return;
        state.selectedId = a.id;

        const pathBtn = document.getElementById('btn-animal-path');
        if (pathBtn) pathBtn.textContent = '⏳ LADE PFAD...';

        let pathPoints = Array.isArray(a.embeddedTrack) && a.embeddedTrack.length >= 2 ? a.embeddedTrack : null;
        let distanceKm = 0;

        try {
            const qs = new URLSearchParams({
                id: a.id,
                provider: a.trackProvider || '',
                dataset: a.datasetId || '',
                taxon: a.taxonId || '',
                stationId: a.stationId || ''
            });
            const r = await fetch(`/api/telemetry/animals/track?${qs.toString()}`);
            if (r.ok) {
                const j = await r.json();
                if (Array.isArray(j.path) && j.path.length >= 2) {
                    pathPoints = j.path;
                    distanceKm = j.distance_km || 0;
                }
            }
        } catch (_) {}

        mc.animalPathLayer.clearLayers();
        if (!pathPoints || pathPoints.length < 2) {
            state.activePathId = null;
            state.activePathData = null;
            renderDossier();
            return;
        }

        const latLngs = pathPoints.map(p => [p.lat, p.lon]);
        // Outer glow + inner dashed route
        L.polyline(latLngs, { color: '#ef4444', weight: 5, opacity: 0.35 }).addTo(mc.animalPathLayer);
        const mainLine = L.polyline(latLngs, { color: '#facc15', weight: 2.5, opacity: 0.95, dashArray: '7, 6' }).addTo(mc.animalPathLayer);

        // Start & waypoint pins
        const step = Math.max(1, Math.floor(pathPoints.length / 12));
        pathPoints.forEach((pt, idx) => {
            if (idx !== 0 && idx !== pathPoints.length - 1 && idx % step !== 0) return;
            const isStart = idx === 0;
            const isEnd = idx === pathPoints.length - 1;
            const dot = L.circleMarker([pt.lat, pt.lon], {
                radius: isStart || isEnd ? 6 : 3.5,
                color: isStart ? '#38bdf8' : (isEnd ? '#ef4444' : '#facc15'),
                fillColor: isStart ? '#0ea5e9' : (isEnd ? '#dc2626' : '#fef08a'),
                fillOpacity: 0.95,
                weight: 1.5
            }).addTo(mc.animalPathLayer);
            dot.bindTooltip(
                `${isStart ? '🟢 START' : (isEnd ? '🔴 AKTUELL' : '📍 FIX')} // ${formatShortTime(pt.timestamp)}${pt.label ? ` (${esc(pt.label)})` : ''}`,
                { direction: 'top' }
            );
        });

        if (!mc.map.hasLayer(mc.animalPathLayer)) mc.animalPathLayer.addTo(mc.map);
        mc.map.fitBounds(mainLine.getBounds(), { padding: [36, 36], maxZoom: 9 });

        state.activePathId = id;
        state.activePathData = { count: pathPoints.length, distance_km: distanceKm };
        renderDossier();
    }

    window.streamAnimalCamToMon2 = function (animal) {
        if (!animal || !animal.hasLiveCam || !animal.stream) return;
        window._lastMapNodeClick = Date.now();
        if (window.OmniScopeMultiView && typeof window.OmniScopeMultiView.restoreSingleWebcamMode === 'function') {
            window.OmniScopeMultiView.restoreSingleWebcamMode();
        }
        if (window.MainPlayer) {
            window.MainPlayer.destroy();
            window.MainPlayer.currentCamData = null;
        }
        const titleEl = document.getElementById('cam-active-title');
        const topTitle = document.getElementById('cam-player-title');
        const typePill = document.getElementById('mon02-active-type-pill');
        const banner = document.getElementById('cam-telemetry-banner');

        const label = `🐾 WILDLIFE CAM // ${animal.name.toUpperCase()}`;
        if (titleEl) titleEl.innerText = label;
        if (topTitle) topTitle.innerText = label;
        if (typePill) {
            typePill.innerHTML = animal.stream.type === 'archive_card' ? '📷 LILA BC CAMERA TRAP' : '🔴 LIVE WILDLIFE STREAM';
            typePill.style.background = 'rgba(220,38,38,0.24)';
            typePill.style.color = '#fca5a5';
            typePill.style.borderColor = '#ef4444';
        }
        if (banner) {
            banner.innerHTML = `<span>TIER: ${esc(animal.commonName || animal.name)} (${esc(animal.species || '')})</span><span>GPS: ${animal.lat.toFixed(4)}°, ${animal.lon.toFixed(4)}° // ${esc(animal.source)}</span>`;
        }

        const target = document.getElementById('webcam-player-container') || document.getElementById('player-container');
        if (!target) return;

        if (animal.stream.type === 'youtube' && animal.stream.embedUrl) {
            target.innerHTML = `
                <div style="position:relative;width:100%;height:100%;background:#000;">
                    <iframe src="${esc(animal.stream.embedUrl)}"
                            style="width:100%;height:100%;border:none;"
                            allow="autoplay; encrypted-media; picture-in-picture"
                            allowfullscreen
                            sandbox="allow-scripts allow-same-origin allow-presentation"
                            referrerpolicy="no-referrer">
                    </iframe>
                </div>
            `;
        } else {
            target.innerHTML = `
                <div style="width:100%;height:100%;padding:16px;box-sizing:border-box;background:radial-gradient(circle at top,#22090d 0%,#05070e 100%);color:#f8fafc;font-family:var(--font-mono,monospace);display:flex;flex-direction:column;justify-content:space-between;">
                    <div>
                        <div style="color:#ef4444;font-weight:800;font-size:12px;letter-spacing:1px;">📷 LILA BC CAMERA-TRAP ARCHIVE // KEYLESS OPEN BUCKET</div>
                        <h3 style="margin:6px 0;font-size:16px;color:#fff;">${esc(animal.name)}</h3>
                        <div style="color:#cbd5e1;font-size:12px;line-height:1.5;">${esc(animal.commonName)} (<i>${esc(animal.species)}</i>)<br>${esc(animal.area)}</div>
                        <p style="margin-top:10px;font-size:11px;color:#94a3b8;line-height:1.5;">${esc(animal.stream.notes || 'Offenes COCO-Metadaten & Kamerafallen-Videoarchiv')}</p>
                    </div>
                    <div style="display:flex;gap:8px;flex-wrap:wrap;">
                        ${animal.stream.portalUrl ? `<a href="${esc(animal.stream.portalUrl)}" target="_blank" rel="noopener noreferrer" class="ops-btn" style="padding:7px 12px;background:#dc2626;color:#fff;text-decoration:none;border-radius:4px;font-size:11px;font-weight:700;">🌐 LILA DATASET ÖFFNEN</a>` : ''}
                        ${animal.stream.bucketUrl ? `<a href="${esc(animal.stream.bucketUrl)}" target="_blank" rel="noopener noreferrer" class="ops-btn" style="padding:7px 12px;background:#1e293b;border:1px solid #ef4444;color:#fca5a5;text-decoration:none;border-radius:4px;font-size:11px;font-weight:700;">☁️ AZURE BUCKET / COCO ZIP</a>` : ''}
                    </div>
                </div>
            `;
        }
    };

    function applyFilter() {
        const q = state.searchQuery.trim().toLowerCase();
        state.filtered = state.animals.filter(a => {
            if (state.activeSource !== 'all') {
                if (state.activeSource === 'cams' && !a.hasLiveCam) return false;
                if (state.activeSource !== 'cams' && a.category !== state.activeSource) return false;
            }
            if (q) {
                const hay = `${a.name || ''} ${a.commonName || ''} ${a.species || ''} ${a.area || ''} ${a.source || ''}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
        if (!state.filtered.some(x => x.id === state.selectedId)) {
            state.selectedId = state.filtered[0]?.id || null;
        }
        renderList();
        renderDossier();
        syncMapMarkers();
    }

    async function loadAnimals(force = false) {
        if (state.loading) return;
        if (state.loadedOnce && !force) return;
        state.loading = true;
        renderList();
        try {
            const r = await fetch(`/api/telemetry/animals?source=${encodeURIComponent(state.activeSource)}`);
            if (r.ok) {
                const j = await r.json();
                if (Array.isArray(j.animals)) {
                    state.animals = j.animals;
                    state.loadedOnce = true;
                }
            }
        } catch (err) {
            console.warn('[MON-13 AnimalTracker] Load error:', err);
        } finally {
            state.loading = false;
            applyFilter();
        }
    }

    function init() {
        const panel = document.getElementById('card-animal-tracker');
        if (!panel) return;
        const srcSelect = document.getElementById('animal-source-filter');
        const searchInput = document.getElementById('animal-search-input');
        const refreshBtn = document.getElementById('btn-animal-refresh');

        if (srcSelect) {
            srcSelect.addEventListener('change', () => {
                state.activeSource = srcSelect.value || 'all';
                if (state.activeSource !== 'all' && !state.animals.some(a => a.category === state.activeSource || (state.activeSource === 'cams' && a.hasLiveCam))) {
                    loadAnimals(true);
                } else {
                    applyFilter();
                }
            });
        }
        if (searchInput) {
            searchInput.addEventListener('input', () => {
                state.searchQuery = searchInput.value || '';
                applyFilter();
            });
        }
        if (refreshBtn) {
            refreshBtn.addEventListener('click', () => loadAnimals(true));
        }

        // Initial load shortly after map boots cleanly
        setTimeout(() => loadAnimals(true), 1200);
        setInterval(() => {
            if (!document.hidden) loadAnimals(true);
        }, 180000);
    }

    window.OmniAnimalTracker = {
        init,
        loadAnimals,
        ensureLoaded: () => loadAnimals(false),
        selectAnimal: (id) => { state.selectedId = id; renderList(); renderDossier(); syncMapMarkers(); },
        targetAnimal,
        toggleAnimalPath,
        openCam: (id) => {
            const a = state.animals.find(x => x.id === id);
            if (a && a.hasLiveCam) window.streamAnimalCamToMon2(a);
        },
        getAnimals: () => state.animals,
        getSpeciesEmoji
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
