/**
 * OmniScope OSINT v4.0 — Real Custom SVG Map Node Icon Factory
 * Replaces plain raw circle markers with crisp, recognizable vector SVG symbols.
 */
(function () {
    'use strict';

    const SVG_PATHS = {
        tornado: '<path d="M4 5h16l-2.2 3H6.2L4 5zm2.8 4.5h10.4l-2 3H8.8l-2-3zm2.6 4.5h5.2l-1.6 3h-2l-1.6-3zm2.6 4.5h1.8l-.9 2.5-.9-2.5z" fill="currentColor"/>',
        hail: '<path d="M6 13a4 4 0 0 1 .6-7.95A5.5 5.5 0 0 1 17.4 6.5 3.5 3.5 0 0 1 17.5 13H6z" fill="currentColor"/><circle cx="8" cy="17" r="1.5" fill="#e0f2fe"/><circle cx="12" cy="19" r="1.5" fill="#e0f2fe"/><circle cx="16" cy="17" r="1.5" fill="#e0f2fe"/>',
        storm: '<path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" fill="currentColor"/>',
        hurricane_hunter: '<path d="M12 2l1.8 6.5L21 11v2l-7.2-1.2L13 18l2.5 1.8V21L12 20l-3.5 1v-1.2L11 18l-.8-6.2L3 13v-2l7.2-2.5L12 2z" fill="currentColor"/>',
        cyclone: '<path d="M12 3a9 9 0 0 1 7.8 4.5c-2-1.2-4.8-1-6.8.5A4 4 0 1 0 15 15.5c2.2-1.5 3-4.2 2.4-6.3A9 9 0 0 1 12 21a9 9 0 0 1-7.8-4.5c2 1.2 4.8 1 6.8-.5A4 4 0 1 0 9 8.5c-2.2 1.5-3 4.2-2.4 6.3A9 9 0 0 1 12 3z" fill="currentColor"/>',
        volcano: '<path d="M10 9l-6 11h16l-6-11h-4z" fill="currentColor"/><path d="M10.5 8.5c0-2 1-3.2 1.5-4.5.8 1.2 1.8 2 1.8 3.6 0 .4-.1.7-.3.9h-3z" fill="#facc15"/>',
        wildfire: '<path d="M12.5 2.5c.8 2.8-.6 4.7-1.6 6.1-.8 1.1-1.3 2-1.3 3.2 0 1.4 1.1 2.5 2.5 2.5s2.5-1.1 2.5-2.5c0-.9-.4-1.7-.9-2.4 2.4 1.1 4.1 3.5 4.1 6.2A5.8 5.8 0 0 1 12 21.5a5.8 5.8 0 0 1-5.8-5.9c0-3.3 2.2-5.7 4-8.1 1-1.3 1.8-2.9 2.3-5z" fill="currentColor"/>',
        webcam: '<rect x="3" y="6" width="13" height="12" rx="2" fill="currentColor"/><path d="M16 10l5-3v10l-5-3v-4z" fill="currentColor"/><circle cx="7.5" cy="10" r="1.5" fill="#ef4444"/>',
        hazcam: '<rect x="3" y="6" width="13" height="12" rx="2" fill="currentColor"/><path d="M16 10l5-3v10l-5-3v-4z" fill="currentColor"/><path d="M9.5 9.2l2.2 3.8H7.3l2.2-3.8z" fill="#020617"/>',
        weather_station: '<path d="M12 3v18M7 8h10M9 12h6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="5" r="2.2" fill="currentColor"/>',
        radar: '<path d="M5 17a7 7 0 0 1 10-10l-5 5 5 5a7 7 0 0 1-10 0z" fill="currentColor"/><path d="M12 12l5-5M9 20h6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
        buoy: '<path d="M12 3v9M8 12h8l1.5 5H6.5L8 12z" fill="currentColor"/><path d="M4 19c2 1 4 1 6 0s4-1 6 0 4 1 4 0" stroke="#38bdf8" stroke-width="1.8" fill="none"/>',
        seismic: '<path d="M2 12h4l2-6 3 12 3-9 2 3h6" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
        aircraft: '<path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" fill="currentColor"/>',
        vessel: '<path d="M4 15l8-3 8 3-2 4H6l-2-4zm4-4V7h8v4" fill="currentColor"/>',
        radiation: '<circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M12 4a8 8 0 0 1 6.9 4l-3.4 2a4 4 0 0 0-7 0L5.1 8A8 8 0 0 1 12 4zm0 16a8 8 0 0 1-6.9-4l3.4-2a4 4 0 0 0 7 0l3.4 2A8 8 0 0 1 12 20z" fill="currentColor"/>',
        tor: '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/>',
        space_dish: '<path d="M4 16a8 8 0 0 1 11.3-11.3L9.7 10.3l5.6 5.6A8 8 0 0 1 4 16z" fill="currentColor"/><path d="M13 11l6-6M16 5h3v3M8 20h8" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>',
        energy: '<path d="M13 2L5 13h6l-1 9 9-12h-6l0-8z" fill="currentColor"/>',
        geomag: '<path d="M6 4v9a6 6 0 0 0 12 0V4h-3v9a3 3 0 0 1-6 0V4H6z" fill="currentColor"/><rect x="6" y="3" width="3" height="3" fill="#fff"/><rect x="15" y="3" width="3" height="3" fill="#fff"/>'
    };

    function createSvgMarkerIcon(kind = 'webcam', opts = {}) {
        const color = opts.color || '#38bdf8';
        const bg = opts.bg || 'rgba(3, 7, 18, 0.9)';
        const size = Number(opts.size || 24);
        const badge = opts.badge || '';
        const rot = Number.isFinite(Number(opts.rotateDeg)) ? `transform:rotate(${Number(opts.rotateDeg)}deg);` : '';
        const path = SVG_PATHS[kind] || SVG_PATHS.webcam;
        const badgeHtml = badge
            ? `<span style="position:absolute;bottom:-8px;left:50%;transform:translateX(-50%);background:#020617;color:${color};border:1px solid ${color};border-radius:3px;padding:0 3px;font-family:monospace;font-size:8px;font-weight:800;white-space:nowrap;">${badge}</span>`
            : '';
        const html = `
            <div style="position:relative;width:${size}px;height:${size}px;border-radius:50%;background:${bg};border:1.8px solid ${color};box-shadow:0 0 8px ${color}66;display:flex;align-items:center;justify-content:center;color:${color};">
                <svg viewBox="0 0 24 24" width="${Math.round(size * 0.64)}" height="${Math.round(size * 0.64)}" style="display:block;${rot}" aria-hidden="true">${path}</svg>
                ${badgeHtml}
            </div>
        `;
        return L.divIcon({
            className: `omni-svg-node omni-svg-${kind}`,
            html,
            iconSize: [size, size],
            iconAnchor: [Math.round(size / 2), Math.round(size / 2)]
        });
    }

    function createSvgMarker(latlng, kind, opts = {}) {
        const m = L.marker(latlng, { icon: createSvgMarkerIcon(kind, opts), interactive: opts.interactive !== false });
        if (typeof m.setStyle !== 'function') m.setStyle = () => m;
        return m;
    }

    window.OmniSvgIcons = {
        SVG_PATHS,
        create: createSvgMarkerIcon,
        marker: createSvgMarker
    };
})();
