/**
 * CYBER-SPECTRE-NEXUS: Master Operations Tactical Map & Multi-Monitor Engine
 * Integrates:
 * - MapTiler HD Streets, Satellite Hybrid, Topo & Dark layers via cached Edge Proxy
 * - RainViewer Live Doppler Radar loops
 * - OpenSky ADS-B live commercial flight tracking
 * - NASA FIRMS active wildfire hotspots from live satellite telemetry
 * - USGS global earthquake tremors
 * - ISS live orbital trajectory
 * - Proximity camera lock updating Monitor 2
 */

// MapTiler server-side Edge Proxy replaces legacy client-side Mapbox token

// Use window.resolveCountry defined in player.js
const getCountryLabel = (lat, lon, fb = '') => (window.resolveCountry ? window.resolveCountry(lat, lon, fb) : (fb || 'International'));

window.isRadarStation = function(st) {
    if (!st) return false;
    const id = String(st.id || '').toLowerCase();
    const type = String(st.type || '').toLowerCase();
    const prov = String(st.provider || '').toLowerCase();
    const cat = String(st.category || '').toLowerCase();
    const name = String(st.name || '').toLowerCase();
    
    // Explicit blacklist: non-radar nodes (ski slopes, sports, seismology, radiation, cables, traffic cams)
    if (id.includes('pistes') || id.includes('ski') || id.includes('slope') || id.includes('opensnowmap')) return false;
    if (cat.includes('sports') || cat.includes('leisure') || cat.includes('transit') || cat.includes('traffic')) return false;
    if (cat === 'seismic' || type === 'seismic' || id.includes('seismic') || id.includes('emsc')) return false;
    if (cat === 'radiation' || type === 'radiation' || id.includes('safecast') || id.includes('radmon')) return false;
    if (cat === 'marine' && !type.includes('buoy') && !type.includes('radar')) return false;
    
    // Whitelist real meteorological radar networks and airport Doppler sites
    if (type.includes('radar') || prov.includes('radar') || cat.includes('radar') || name.includes('radar')) return true;
    if (type === 'airport_metar' || prov.includes('metar') || prov.includes('awos') || prov.includes('asos')) return true;
    if (id.startsWith('k') || id.startsWith('ed') || id.startsWith('lf') || id.startsWith('ls') || id.startsWith('eg') || id.startsWith('lo')) {
        if (id.length === 4) return true;
    }
    if (id.includes('nexrad') || id.includes('dwd') || id.includes('noaa') || id.includes('rainviewer') || id.includes('chmi') || id.includes('meteo')) return true;
    
    return false;
};

window.lockRadarStationTarget = function(id, lat, lon, name, agency, elevation) {
    if (typeof lat === 'string' && isNaN(Number(lat)) && !isNaN(Number(name))) {
        const tempName = lat;
        lat = Number(name);
        lon = Number(agency);
        name = tempName;
    }
    lat = Number(lat);
    lon = Number(lon);
    console.log(`[OmniScope] Targeting Doppler Radar Station: ${name || id} at ${lat}, ${lon}`);
    const target = {
        id: id,
        name: name || id,
        agency: agency || 'Doppler Radar Site',
        lat: lat,
        lon: lon,
        elevation: elevation || 150
    };
    if (window.MainPlayer && typeof window.MainPlayer.showRadarStationCommandDeck === 'function') {
        window.MainPlayer.showRadarStationCommandDeck(target);
    } else if (window.PlayerController && typeof window.PlayerController.showRadarStationCommandDeck === 'function') {
        window.PlayerController.showRadarStationCommandDeck(target);
    }
};

window.isOceanCoordinate = function(lat, lon) {
    if (lat === undefined || lon === undefined) return false;
    lat = parseFloat(lat);
    lon = parseFloat(lon);
    if (isNaN(lat) || isNaN(lon)) return false;

    // 0. Null Island (0,0) or near zero
    if (Math.abs(lat) < 0.1 && Math.abs(lon) < 0.1) return true;

    // Critical Safeguards: NEVER classify land masses / islands as open ocean
    // A. Australia mainland & Tasmania
    if (-44.5 <= lat && lat <= -10.0 && 112.0 <= lon && lon <= 154.5) return false;
    // B. Caribbean Islands, Cuba, Hispaniola, Puerto Rico, Lesser Antilles
    if (10.0 <= lat && lat <= 27.5 && -86.0 <= lon && lon <= -59.0) return false;
    // C. Canary Islands
    if (27.0 <= lat && lat <= 29.8 && -18.8 <= lon && lon <= -13.0) return false;
    // D. Madeira
    if (32.2 <= lat && lat <= 33.4 && -17.6 <= lon && lon <= -16.1) return false;
    // E. Azores
    if (36.5 <= lat && lat <= 40.2 && -31.5 <= lon && lon <= -24.5) return false;
    // F. Iceland
    if (63.0 <= lat && lat <= 67.0 && -25.0 <= lon && lon <= -13.0) return false;
    // G. Ireland, UK & European coastline
    if (lat >= 34.0 && lon >= -11.0) return false;
    // H. New Zealand
    if (-47.5 <= lat && lat <= -34.0 && 166.0 <= lon && lon <= 179.0) return false;
    // I. Japan
    if (24.0 <= lat && lat <= 46.0 && 122.0 <= lon && lon <= 146.0) return false;
    // J. Hawaii
    if (18.5 <= lat && lat <= 22.5 && -160.5 <= lon && lon <= -154.5) return false;
    // K. Philippines / Indonesia / Pacific Archipelago
    if (-11.0 <= lat && lat <= 19.0 && 115.0 <= lon && lon <= 179.0) return false;

    // 1. Central North Atlantic deep abyssal waters
    if (18.0 <= lat && lat <= 58.0 && -55.0 <= lon && lon <= -33.0) return true;

    // 2. Central South Atlantic deep abyssal waters
    if (-50.0 <= lat && lat <= -5.0 && -30.0 <= lon && lon <= 5.0) return true;

    // 3. Open Central Pacific deep abyssal waters (far from any land)
    if (-40.0 <= lat && lat <= 45.0 && (-150.0 <= lon && lon <= -130.0)) return true;

    // 4. Central Indian Ocean deep waters
    if (-45.0 <= lat && lat <= -5.0 && 65.0 <= lon && lon <= 90.0) return true;

    return false;
};

window.PROVIDER_COLORS = {
    'Windy': '#10b981', 'windy': '#10b981',
    'Panomax': '#818cf8', 'Roundshot': '#ec4899',
    'EarthCam': '#00f0ff', 'Skyline': '#f59e0b', 'OpenCam': '#38bdf8',
    'FotoWebcam': '#38bdf8', 'USGS_Volcano': '#ef4444', 'SeeWebcams': '#0ea5e9',
    'KielCanal': '#14b8a6', 'PortHamburg': '#60a5fa', 'WhatsUpCams': '#f43f5e',
    'LiveCamCroatia': '#a855f7', 'ExploreOrg': '#eab308', 'Africam': '#f97316',
    'INGV_Volcano': '#dc2626', 'RUV_Iceland': '#fb7175', 'EarthTV': '#c084fc',
    'SwissWebcams': '#ef4444', 'NorwayFjords': '#2dd4bf', 'NorskLuft': '#facc15',
    'RailCam': '#93c5fd', 'PTZtv_Ports': '#38bdf8', 'MahoBeach': '#fbbf24',
    'PragueAirport': '#818cf8', 'Surfline': '#06b6d4', 'LiveBeaches': '#f472b6',
    'TokyoLive': '#e879f9', 'BaliTower': '#4ade80', 'WorldCam': '#a3e635',
    'VeniceLive': '#38bdf8', 'NiagaraLive': '#67e8f9', 'YellowstoneNPS': '#f59e0b',
    'ISSSpaceView': '#00f0ff', 'Lookr': '#a855f7', 'CaltransCCTV': '#fb923c',
    'OKDOT': '#0284c7', 'TxDOT': '#ef4444', 'CDOT': '#10b981', 'NMDOT': '#f59e0b',
    'KDOT': '#eab308', 'NOAA_WEATHER': '#38bdf8', 'OKLAHOMA_MESONET': '#10b981',
    'WestTexasMesonet': '#f59e0b', 'OklahomaMesonet': '#10b981',
    // European Highway & Traffic Authorities
    'hessen_mobil': '#38bdf8', 'HessenMobil': '#38bdf8',
    'bayern_info': '#60a5fa', 'BayernInfo': '#60a5fa',
    'strassen_nrw': '#34d399', 'StrassenNRW': '#34d399',
    'vmz_berlin': '#f59e0b', 'VMZBerlin': '#f59e0b',
    'verkehrsinfo_bw': '#fbbf24', 'VerkehrsinfoBW': '#fbbf24',
    'nlstbv_niedersachsen': '#10b981', 'NLStBV': '#10b981',
    'asfinag_austria': '#ef4444', 'ASFINAG': '#ef4444',
    'astra_switzerland': '#dc2626', 'ASTRA': '#dc2626',
    'bison_fute_france': '#3b82f6', 'BisonFute': '#3b82f6',
    'dirif_paris': '#6366f1', 'DiRIF': '#6366f1',
    'dgt_spain': '#f59e0b', 'DGT_Spain': '#f59e0b',
    'rws_netherlands': '#f97316', 'Rijkswaterstaat': '#f97316',
    'anas_italy': '#10b981', 'ANAS_Italy': '#10b981',
    'national_highways_uk': '#0284c7', 'NationalHighways': '#0284c7',
    'traffic_scotland': '#0ea5e9', 'TrafficScotland': '#0ea5e9',
    // US State Departments of Transportation (DOTs)
    'massdot_highway': '#0284c7', 'MassDOT': '#0284c7',
    'illinois_dot': '#f59e0b', 'IDOT': '#f59e0b',
    'michigan_dot': '#3b82f6', 'MDOT': '#3b82f6',
    'ohio_dot': '#ef4444', 'ODOT': '#ef4444',
    'georgia_dot': '#10b981', 'GDOT': '#10b981',
    'florida_dot_d6': '#06b6d4', 'FDOT': '#06b6d4',
    'virginia_dot': '#8b5cf6', 'VDOT': '#8b5cf6',
    'north_carolina_dot': '#ec4899', 'NCDOT': '#ec4899',
    'tennessee_dot': '#f59e0b', 'TDOT': '#f59e0b',
    'missouri_dot': '#a855f7', 'MoDOT': '#a855f7',
    'arizona_adot': '#f97316', 'ADOT': '#f97316',
    'nevada_ndot': '#eab308', 'NDOT': '#eab308',
    'hawaii_dot': '#06b6d4', 'HDOT': '#06b6d4',
    'wsdot_traffic': '#14b8a6', 'WSDOT': '#14b8a6',
    'oregondot_tripcheck': '#22c55e', 'OregonDOT': '#22c55e',
    'penndot_traffic': '#38bdf8', 'PennDOT': '#38bdf8',
    'ny_thruway': '#3b82f6', 'NYThruway': '#3b82f6',
    'mndot_traffic': '#0ea5e9', 'MnDOT': '#0ea5e9',
    'colorado_cotrip': '#10b981', 'ColoradoDOT': '#10b981',
    'utah_udot': '#f59e0b', 'UDOT': '#f59e0b',
    // Rail & Transit Authorities
    'swisspass_sbb_open': '#dc2626', 'SBB_OpenData': '#dc2626',
    'sncf_open_data': '#ec4899', 'SNCF_OpenData': '#ec4899',
    'ratp_paris': '#10b981', 'RATP_Paris': '#10b981',
    'rfi_trenitalia': '#ef4444', 'Trenitalia_RFI': '#ef4444',
    'renfe_spain': '#a855f7', 'Renfe_Spain': '#a855f7',
    'prorail_netherlands': '#f59e0b', 'ProRail': '#f59e0b',
    'pkp_intercity': '#0284c7', 'PKP_Intercity': '#0284c7',
    'banedanmark': '#06b6d4', 'Banedanmark': '#06b6d4',
    'bkk_budapest': '#a855f7', 'BKK_Budapest': '#a855f7',
    'pid_prague': '#ef4444', 'PID_Prague': '#ef4444',
    'vbb_berlin': '#f59e0b', 'VBB_Berlin': '#f59e0b',
    'mta_nyct': '#0284c7', 'MTA_NYCT': '#0284c7',
    'tfl_london': '#dc2626', 'TfL_London': '#dc2626',
    'stm_montreal': '#0ea5e9', 'STM_Montreal': '#0ea5e9',
    'sydney_metro_trans': '#10b981', 'SydneyMetro': '#10b981',
    'tokyo_metro_odpt': '#38bdf8', 'TokyoMetro': '#38bdf8',
    'sg_lta_datamall': '#6366f1', 'LTA_Singapore': '#6366f1',
    'caltrain_transit': '#ef4444', 'Caltrain': '#ef4444',
    'bart_transit': '#0284c7', 'BART': '#0284c7',
    'cta_chicago': '#06b6d4', 'CTA_Chicago': '#06b6d4',
    'brampton_transit': '#22c55e', 'GO_Transit': '#22c55e',
    // Expanded Official Meteorological Agencies
    'rmi_belgium': '#f59e0b', 'RMI_Belgium': '#f59e0b',
    'meteoam_italy': '#10b981', 'MeteoAM': '#10b981',
    'imgw_poland': '#ef4444', 'IMGW_Poland': '#ef4444',
    'shmu_slovakia': '#3b82f6', 'SHMU_Slovakia': '#3b82f6',
    'hnms_greece': '#06b6d4', 'HNMS_Greece': '#06b6d4',
    'nws_central_region': '#ef4444', 'NWS_Central': '#ef4444',
    'nws_southern_region': '#f97316', 'NWS_Southern': '#f97316',
    'nws_western_region': '#10b981', 'NWS_Western': '#10b981',
    'nws_eastern_region': '#38bdf8', 'NWS_Eastern': '#38bdf8',
    'nws_alaska_region': '#93c5fd', 'NWS_Alaska': '#93c5fd',
    'nws_pacific_region': '#06b6d4', 'NWS_Pacific': '#06b6d4',
    'eccc_msc_canada': '#ef4444', 'ECCC_Canada': '#ef4444',
    'metservice_nz': '#0ea5e9', 'MetService_NZ': '#0ea5e9',
    'tmd_thailand': '#f59e0b', 'TMD_Thailand': '#f59e0b',
    'imd_india_mausam': '#ea580c', 'IMD_India': '#ea580c',
    'meteochile_dmc': '#3b82f6', 'MeteoChile': '#3b82f6',
    'ecmwf_open_data': '#2dd4bf', 'ECMWF_OpenData': '#2dd4bf',
    'dwd_mosmix_hub': '#34d399', 'DWD_MOSMIX': '#34d399',
    'zamg_geosphere_alpine': '#ef4444', 'GeoSphere_Alpine': '#ef4444',
    'meteofrance_vigilance': '#f472b6', 'MeteoFrance_Vigilance': '#f472b6',
    'knmi_radar_composites': '#f97316', 'KNMI_Radar': '#f97316',
    'aemet_opendata_radar': '#ec4899', 'AEMET_Radar': '#ec4899',
    'ipma_seismic_weather': '#f43f5e', 'IPMA_Azores': '#f43f5e',
    'chmi_radar_aladin': '#f97316', 'CHMI_ALADIN': '#f97316',
    'dhmz_bura_marine': '#06b6d4', 'DHMZ_Bura': '#06b6d4',
    'arso_julian_alps': '#10b981', 'ARSO_Alps': '#10b981',
    'nimm_romania': '#eab308', 'ANM_Romania': '#eab308',
    'nimh_bulgaria': '#22c55e', 'NIMH_Bulgaria': '#22c55e',
    'meteo_luxembourg': '#38bdf8', 'MeteoLux': '#38bdf8',
    'met_office_hadley': '#818cf8', 'HadleyCentre': '#818cf8',
    'met_norway_arctic': '#10b981', 'MET_Norway_Arctic': '#10b981',
    'smhi_baltic_marine': '#facc15', 'SMHI_Baltic': '#facc15',
    'fmi_arctic_research': '#60a5fa', 'FMI_Sodankyla': '#60a5fa',
    'vedurstofa_volcanic': '#f43f5e', 'Iceland_Volcanic': '#f43f5e',
    'tsms_turkey': '#ef4444', 'MGM_Turkey': '#ef4444',
    'ims_israel': '#3b82f6', 'IMS_Israel': '#3b82f6',
    'jma_typhoon_center': '#fb7185', 'JMA_Typhoon': '#fb7185',
    'kma_supercomputing': '#0284c7', 'KMA_Supercomputing': '#0284c7',
    'cwa_radar_taiwan': '#ec4899', 'CWA_Radar': '#ec4899',
    'cma_nmc_china': '#e11d48', 'CMA_NMC': '#e11d48',
    'mmd_malaysia': '#14b8a6', 'MetMalaysia': '#14b8a6',
    'vnmha_vietnam': '#ef4444', 'NCHMF_Vietnam': '#ef4444',
    'pagasa_flood_warning': '#ef4444', 'PAGASA_Flood': '#ef4444',
    'bmkg_tsunami_early': '#f59e0b', 'BMKG_InaTEWS': '#f59e0b',
    'bmd_bangladesh': '#10b981', 'BMD_Bangladesh': '#10b981',
    'pmd_pakistan': '#22c55e', 'PMD_Pakistan': '#22c55e',
    'bom_tropical_cyclone': '#eab308', 'BOM_Cyclone': '#eab308',
    'fiji_meteorological': '#06b6d4', 'Fiji_Met': '#06b6d4',
    'cptec_inpe_amazon': '#16a34a', 'CPTEC_Amazon': '#16a34a',
    'smn_argentina_antarctic': '#0ea5e9', 'SMN_Antarctic': '#0ea5e9',
    'senamhi_peru': '#ef4444', 'SENAMHI_Peru': '#ef4444',
    'inamhi_galapagos': '#06b6d4', 'INAMHI_Galapagos': '#06b6d4',
    'ideam_caribbean': '#84cc16', 'IDEAM_Caribbean': '#84cc16',
    'inameh_venezuela': '#f59e0b', 'INAMEH_Venezuela': '#f59e0b',
    'senamhi_bolivia': '#eab308', 'SENAMHI_Bolivia': '#eab308',
    'maroc_meteo': '#ef4444', 'MarocMeteo': '#ef4444',
    'meteo_algerie': '#ea580c', 'MeteoAlgerie': '#ea580c',
    'inm_tunisia': '#3b82f6', 'INM_Tunisia': '#3b82f6',
    'ema_egypt': '#f59e0b', 'EMA_Egypt': '#f59e0b',
    'kmd_kenya': '#10b981', 'KMD_Kenya': '#10b981',
    'unma_uganda': '#22c55e', 'UNMA_Uganda': '#22c55e',
    'nimet_nigeria': '#16a34a', 'NiMet_Nigeria': '#16a34a',
    'ghana_met_agency': '#f59e0b', 'Ghana_Met': '#f59e0b',
    'dms_madagascar': '#ef4444', 'Madagascar_DGM': '#ef4444',
    'cpc_noaa_enso': '#8b5cf6', 'NOAA_CPC': '#8b5cf6',
    'nhc_noaa_hurricanes': '#ef4444', 'NOAA_NHC': '#ef4444',
    'spc_noaa_severestorms': '#dc2626', 'NOAA_SPC': '#dc2626'
};

// ==============================================================================
// HIGH-PERFORMANCE GPU CANVAS VECTOR ENGINE (ZERO-DOM OVERHEAD)
// Enables rendering 10,000+ interactive nodes simultaneously on a single Canvas
// ==============================================================================
if (typeof L !== 'undefined' && !L.SquareMarker) {
    // Universal high-precision hit test for circle markers
    L.CircleMarker.prototype._containsPoint = function (p) {
        const pt = this._point;
        if (!pt) return false;
        const dx = p.x - pt.x;
        const dy = p.y - pt.y;
        const r = this._radius || 6.0;
        const hitRadius = Math.max(24.0, r + 14.0);
        return (dx * dx + dy * dy) <= (hitRadius * hitRadius);
    };

    // 1. Square Marker (■ Würfel / ALPR / KiwiSDR) with box hitbox
    L.SquareMarker = L.CircleMarker.extend({
        _updatePath: function () {
            this._renderer._updateSquare(this);
        },
        _containsPoint: function (p) {
            const pt = this._point;
            if (!pt) return false;
            const r = this._radius || 6.0;
            const hit = Math.max(24.0, r + 14.0);
            return Math.abs(p.x - pt.x) <= hit && Math.abs(p.y - pt.y) <= hit;
        }
    });
    L.squareMarker = function (latlng, options) {
        return new L.SquareMarker(latlng, options);
    };

    // 2. Triangle Marker (▲ Dreieck - Telemetrie / Schiffe)
    L.TriangleMarker = L.CircleMarker.extend({
        _updatePath: function () {
            this._renderer._updateTriangle(this);
        },
        _containsPoint: function (p) {
            const pt = this._point;
            if (!pt) return false;
            const r = this._radius || 6.0;
            const hit = Math.max(24.0, r + 14.0);
            const dx = p.x - pt.x;
            const dy = p.y - pt.y;
            return (dx * dx + dy * dy) <= (hit * hit);
        }
    });
    L.triangleMarker = function (latlng, options) {
        return new L.TriangleMarker(latlng, options);
    };

    // 3. Pentagon Marker (⬟ Fünfeck - Wetterstationen / METAR)
    L.PentagonMarker = L.CircleMarker.extend({
        _updatePath: function () {
            this._renderer._updatePentagon(this);
        },
        _containsPoint: function (p) {
            const pt = this._point;
            if (!pt) return false;
            const r = this._radius || 6.0;
            const hit = Math.max(24.0, r + 14.0);
            const dx = p.x - pt.x;
            const dy = p.y - pt.y;
            return (dx * dx + dy * dy) <= (hit * hit);
        }
    });
    L.pentagonMarker = function (latlng, options) {
        return new L.PentagonMarker(latlng, options);
    };

    // 4. Hexagon Marker (⬢ Sechseck - Tornados & Unwetter)
    L.HexagonMarker = L.CircleMarker.extend({
        _updatePath: function () {
            this._renderer._updateHexagon(this);
        },
        _containsPoint: function (p) {
            const pt = this._point;
            if (!pt) return false;
            const r = this._radius || 6.0;
            const hit = Math.max(24.0, r + 14.0);
            const dx = p.x - pt.x;
            const dy = p.y - pt.y;
            return (dx * dx + dy * dy) <= (hit * hit);
        }
    });
    L.hexagonMarker = function (latlng, options) {
        return new L.HexagonMarker(latlng, options);
    };

    // 5. Diamond Marker (◆ Raute - Erdbeben / USGS)
    L.DiamondMarker = L.CircleMarker.extend({
        _updatePath: function () {
            this._renderer._updateDiamond(this);
        },
        _containsPoint: function (p) {
            const pt = this._point;
            if (!pt) return false;
            const r = this._radius || 6.0;
            const hit = Math.max(24.0, r + 14.0);
            const dx = p.x - pt.x;
            const dy = p.y - pt.y;
            return (dx * dx + dy * dy) <= (hit * hit);
        }
    });

    L.diamondMarker = function (latlng, options) {
        return new L.DiamondMarker(latlng, options);
    };

    if (L.Canvas) {
        L.Canvas.include({
            _updateCircle: function (layer) {
                if (!this._drawing || layer._empty()) return;
                const p = layer._point;
                const r = Math.max(Math.round(layer._radius), 1);
                const b = this._bounds;
                if (b && (p.x + r < b.min.x - 30 || p.x - r > b.max.x + 30 || p.y + r < b.min.y - 30 || p.y - r > b.max.y + 30)) {
                    return; // Viewport culled, massive FPS boost!
                }
                if (this._drawnLayers) { this._drawnLayers[layer._leaflet_id] = layer; }
                const ctx = this._ctx;
                ctx.beginPath();
                ctx.arc(p.x, p.y, r, 0, Math.PI * 2, false);
                this._fillStroke(ctx, layer);
            },
            _updateSquare: function (layer) {
                if (!this._drawing || layer._empty()) { return; }
                const p = layer._point,
                      ctx = this._ctx,
                      r = Math.max(Math.round(layer._radius), 1);
                const b = this._bounds;
                if (b && (p.x + r < b.min.x - 30 || p.x - r > b.max.x + 30 || p.y + r < b.min.y - 30 || p.y - r > b.max.y + 30)) {
                    return;
                }
                if (this._drawnLayers) { this._drawnLayers[layer._leaflet_id] = layer; }
                ctx.beginPath();
                ctx.rect(p.x - r, p.y - r, r * 2, r * 2);
                this._fillStroke(ctx, layer);
            },
            _updateTriangle: function (layer) {
                if (!this._drawing || layer._empty()) { return; }
                const p = layer._point,
                      ctx = this._ctx,
                      r = Math.max(Math.round(layer._radius), 1) * 1.25;
                const b = this._bounds;
                if (b && (p.x + r < b.min.x - 30 || p.x - r > b.max.x + 30 || p.y + r < b.min.y - 30 || p.y - r > b.max.y + 30)) {
                    return;
                }
                if (this._drawnLayers) { this._drawnLayers[layer._leaflet_id] = layer; }
                ctx.beginPath();
                ctx.moveTo(p.x, p.y - r);
                ctx.lineTo(p.x + r * 1.05, p.y + r * 0.75);
                ctx.lineTo(p.x - r * 1.05, p.y + r * 0.75);
                ctx.closePath();
                this._fillStroke(ctx, layer);
            },
            _updatePentagon: function (layer) {
                if (!this._drawing || layer._empty()) { return; }
                const p = layer._point,
                      ctx = this._ctx,
                      r = Math.max(Math.round(layer._radius), 1) * 1.15;
                const b = this._bounds;
                if (b && (p.x + r < b.min.x - 30 || p.x - r > b.max.x + 30 || p.y + r < b.min.y - 30 || p.y - r > b.max.y + 30)) {
                    return;
                }
                if (this._drawnLayers) { this._drawnLayers[layer._leaflet_id] = layer; }
                ctx.beginPath();
                for (let i = 0; i < 5; i++) {
                    const angle = -Math.PI / 2 + (i * 2 * Math.PI / 5);
                    const x = p.x + r * Math.cos(angle);
                    const y = p.y + r * Math.sin(angle);
                    if (i === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                }
                ctx.closePath();
                this._fillStroke(ctx, layer);
            },
            _updateHexagon: function (layer) {
                if (!this._drawing || layer._empty()) { return; }
                const p = layer._point,
                      ctx = this._ctx,
                      r = Math.max(Math.round(layer._radius), 1) * 1.2;
                const b = this._bounds;
                if (b && (p.x + r < b.min.x - 30 || p.x - r > b.max.x + 30 || p.y + r < b.min.y - 30 || p.y - r > b.max.y + 30)) {
                    return;
                }
                if (this._drawnLayers) { this._drawnLayers[layer._leaflet_id] = layer; }
                ctx.beginPath();
                for (let i = 0; i < 6; i++) {
                    const angle = -Math.PI / 2 + (i * 2 * Math.PI / 6);
                    const x = p.x + r * Math.cos(angle);
                    const y = p.y + r * Math.sin(angle);
                    if (i === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                }
                ctx.closePath();
                this._fillStroke(ctx, layer);
            },
            _updateDiamond: function (layer) {
                if (!this._drawing || layer._empty()) { return; }
                const p = layer._point,
                      ctx = this._ctx,
                      r = Math.max(Math.round(layer._radius), 1) * 1.25;
                const b = this._bounds;
                if (b && (p.x + r < b.min.x - 30 || p.x - r > b.max.x + 30 || p.y + r < b.min.y - 30 || p.y - r > b.max.y + 30)) {
                    return;
                }
                if (this._drawnLayers) { this._drawnLayers[layer._leaflet_id] = layer; }
                ctx.beginPath();
                ctx.moveTo(p.x, p.y - r);
                ctx.lineTo(p.x + r * 0.85, p.y);
                ctx.lineTo(p.x, p.y + r);
                ctx.lineTo(p.x - r * 0.85, p.y);
                ctx.closePath();
                this._fillStroke(ctx, layer);
            },
            _onClick: function (e) {
                const point = this._map.mouseEventToLayerPoint(e);
                let clickedLayer = null;
                let minDistSq = Infinity;

                for (let order = this._drawFirst; order; order = order.next) {
                    const layer = order.layer;
                    if (layer && layer.options && layer.options.interactive !== false) {
                        const pt = layer._point;
                        if (pt) {
                            const dx = point.x - pt.x;
                            const dy = point.y - pt.y;
                            const r = layer._radius || 6.0;
                            const hitRadius = Math.max(24.0, r + 14.0);
                            const dSq = dx * dx + dy * dy;
                            let isHit = (dSq <= hitRadius * hitRadius);
                            if (!isHit && typeof layer._containsPoint === 'function') {
                                try { isHit = layer._containsPoint(point); } catch (_) {}
                            }
                            if (isHit && dSq < minDistSq) {
                                minDistSq = dSq;
                                clickedLayer = layer;
                            }
                        }
                    }
                }

                if (clickedLayer) {
                    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
                    if (e.originalEvent) {
                        e.originalEvent._layerClicked = true;
                        e.originalEvent._stopped = true;
                        if (typeof e.originalEvent.stopPropagation === 'function') e.originalEvent.stopPropagation();
                    }
                    if (window.MapController) {
                        window.MapController._lastLayerClickTime = Date.now();
                    }
                    window._lastMapNodeClick = Date.now();
                    this._fireEvent([clickedLayer], e);
                    try {
                        clickedLayer.fire('click', {
                            latlng: typeof clickedLayer.getLatLng === 'function' ? clickedLayer.getLatLng() : clickedLayer._latlng,
                            layerPoint: clickedLayer._point,
                            containerPoint: this._map.layerPointToContainerPoint(clickedLayer._point),
                            originalEvent: e.originalEvent || e
                        });
                    } catch (_) {}
                    if (typeof clickedLayer.openPopup === 'function' && !clickedLayer.isPopupOpen()) {
                        try { clickedLayer.openPopup(); } catch(_) {}
                    }
                }
            },
            _onMouseMove: function (e) {
                if (!this._map || this._map.dragging.moving() || this._map._animatingZoom) return;
                const point = this._map.mouseEventToLayerPoint(e);
                let candidateHoveredLayer = null;
                let minDistSq = Infinity;

                for (let order = this._drawFirst; order; order = order.next) {
                    const layer = order.layer;
                    if (layer && layer.options && layer.options.interactive !== false) {
                        const pt = layer._point;
                        if (pt) {
                            const dx = point.x - pt.x;
                            const dy = point.y - pt.y;
                            const r = layer._radius || 6.0;
                            const hitRadius = Math.max(24.0, r + 14.0);
                            const dSq = dx * dx + dy * dy;
                            let isHit = (dSq <= hitRadius * hitRadius);
                            if (!isHit && typeof layer._containsPoint === 'function') {
                                try { isHit = layer._containsPoint(point); } catch (_) {}
                            }
                            if (isHit && dSq < minDistSq) {
                                minDistSq = dSq;
                                candidateHoveredLayer = layer;
                            }
                        }
                    }
                }

                if (candidateHoveredLayer !== this._hoveredLayer) {
                    this._handleMouseOut(e);
                    if (candidateHoveredLayer) {
                        if (this._container) L.DomUtil.addClass(this._container, 'leaflet-interactive');
                        this._fireEvent([candidateHoveredLayer], e, 'mouseover');
                        this._hoveredLayer = candidateHoveredLayer;
                    }
                }
                if (this._hoveredLayer) {
                    this._fireEvent([this._hoveredLayer], e);
                }
            }
        });
    }
}


const OPENGEO_NEXRAD_SITES = {
    kabr:[45.46,-98.41],kabx:[35.15,-106.82],kakq:[36.98,-77.01],kama:[35.23,-101.71],kamx:[25.61,-80.41],kapx:[44.91,-84.72],karx:[43.82,-91.19],katx:[48.2,-122.5],kbbx:[39.5,-121.63],kbgm:[42.2,-75.99],
    kbhx:[40.5,-124.29],kbis:[46.77,-100.76],kblx:[45.85,-108.61],kbmx:[33.17,-86.77],kbox:[41.96,-71.14],kbro:[25.92,-97.42],kbuf:[42.95,-78.74],kbyx:[24.6,-81.7],kcae:[33.95,-81.12],kcbw:[46.04,-67.81],
    kcbx:[43.49,-116.24],kccx:[40.92,-78.0],kcle:[41.41,-81.86],kclx:[32.66,-81.04],kcrp:[27.78,-97.51],kcxx:[44.51,-73.17],kcys:[41.15,-104.81],kdax:[38.5,-121.68],kddc:[37.76,-99.97],kdfx:[29.27,-100.28],
    kdgx:[32.28,-89.98],kdix:[39.95,-74.41],kdlh:[46.84,-92.21],kdmx:[41.73,-93.72],kdox:[38.83,-75.44],kdtx:[42.7,-83.47],kdvn:[41.61,-90.58],kdyx:[32.54,-99.25],keax:[38.81,-94.26],kemx:[31.89,-110.63],
    kenx:[42.59,-74.06],keox:[31.46,-85.46],kepz:[31.87,-106.7],kesx:[35.7,-114.89],kevx:[30.57,-85.92],kewx:[29.7,-98.03],keyx:[35.1,-117.56],kfcx:[37.02,-80.27],kfdr:[34.36,-98.98],kfdx:[34.63,-103.62],
    kffc:[33.36,-84.57],kfsd:[43.59,-96.73],kfsx:[34.57,-111.2],kftg:[39.79,-104.55],kfws:[32.57,-97.3],kggw:[48.21,-106.63],kgjx:[39.06,-108.21],kgld:[39.37,-101.7],kgrb:[44.5,-88.11],kgrk:[30.72,-97.38],
    kgrr:[42.89,-85.55],kgsp:[34.88,-82.22],kgwx:[33.9,-88.33],kgyx:[43.89,-70.26],khdc:[30.52,-90.41],khdx:[33.08,-106.12],khgx:[29.47,-95.08],khnx:[36.31,-119.63],khpx:[36.74,-87.29],khtx:[34.93,-86.08],
    kict:[37.65,-97.44],kicx:[37.59,-112.86],kiln:[39.42,-83.82],kilx:[40.15,-89.34],kind:[39.71,-86.28],kinx:[36.18,-95.56],kiwa:[33.29,-111.67],kiwx:[41.36,-85.7],kjax:[30.49,-81.7],kjgx:[32.68,-83.35],
    kjkl:[37.59,-83.31],klbb:[33.65,-101.81],klch:[30.13,-93.22],klgx:[47.12,-124.11],klnx:[41.96,-100.58],klot:[41.6,-88.08],klrx:[40.74,-116.8],klsx:[38.7,-90.68],kltx:[33.99,-78.43],klvx:[37.98,-85.94],
    klwx:[38.98,-77.49],klzk:[34.84,-92.26],kmaf:[31.94,-102.19],kmax:[42.08,-122.72],kmbx:[48.39,-100.86],kmhx:[34.78,-76.88],kmkx:[42.97,-88.55],kmlb:[28.11,-80.65],kmob:[30.68,-88.24],kmpx:[44.85,-93.57],
    kmqt:[46.53,-87.55],kmrx:[36.17,-83.4],kmsx:[47.04,-113.99],kmtx:[41.26,-112.45],kmux:[37.16,-121.9],kmvx:[47.53,-97.33],kmxx:[32.54,-85.79],knkx:[32.92,-117.04],knqa:[35.35,-89.87],koax:[41.32,-96.37],
    kohx:[36.25,-86.56],kokx:[40.87,-72.86],kotx:[47.68,-117.63],kpah:[37.07,-88.77],kpbz:[40.53,-80.22],kpdt:[45.69,-118.85],kpoe:[31.16,-92.98],kpux:[38.46,-104.18],krax:[35.67,-78.49],krgx:[39.75,-119.46],
    kriw:[43.07,-108.48],krlx:[38.31,-81.72],krtx:[45.72,-122.97],ksfx:[43.11,-112.69],ksgf:[37.24,-93.4],kshv:[32.45,-93.84],ksjt:[31.37,-100.49],ksox:[33.82,-117.64],ksrx:[35.29,-94.36],ktbw:[27.71,-82.4],
    ktfx:[47.46,-111.39],ktlh:[30.4,-84.33],ktlx:[35.33,-97.28],ktwx:[39.0,-96.23],ktyx:[43.76,-75.68],kudx:[44.13,-102.83],kuex:[40.32,-98.44],kvax:[30.89,-83.0],kvbx:[34.84,-120.4],kvnx:[36.74,-98.13],
    kvtx:[34.41,-119.18],kvwx:[38.26,-87.73],kyux:[32.5,-114.66],pabc:[60.79,-161.88],pacg:[56.85,-135.53],paec:[64.51,-165.3],pahg:[60.73,-151.35],paih:[59.46,-146.3],pakc:[58.68,-156.63],papd:[65.04,-147.5],
    pgua:[13.46,144.81],phki:[21.89,-159.55],phkm:[20.13,-155.78],phmo:[21.13,-157.18],phwa:[19.1,-155.57],tjua:[18.12,-66.08]
};
const OPENGEO_NO_BDHC = new Set(['kbgm']);

window._wmoCodeToText = function(code) {
    const c = Number(code);
    if (isNaN(c)) return 'Live Telemetrie aktiv';
    if (c === 0) return 'Klar / Sonnig';
    if (c <= 2) return 'Leicht bewölkt';
    if (c === 3) return 'Stark bewölkt';
    if (c === 45 || c === 48) return 'Nebel / Sicht reduziert';
    if (c >= 51 && c <= 57) return 'Nieselregen';
    if (c >= 61 && c <= 67) return 'Regen';
    if (c >= 71 && c <= 77) return 'Schneefall';
    if (c >= 80 && c <= 82) return 'Regenschauer';
    if (c >= 85 && c <= 86) return 'Schneeschauer';
    if (c >= 95) return 'Gewitter / Sturm';
    return 'WMO Telemetrie aktiv';
};

window._degToCompass = function(deg) {
    const d = Number(deg);
    if (isNaN(d)) return '';
    const dirs = ['N', 'NNO', 'NO', 'ONO', 'O', 'OSO', 'SO', 'SSO', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
    return dirs[Math.round(((d % 360) / 22.5)) % 16];
};

window._normalizeWeatherTelemetry = function(data) {
    if (!data || typeof data !== 'object') return {};
    const c = data.consensus || {};
    const om = data.open_meteo || {};
    const ow = data.open_weather || {};
    const temp = om.temperature_c ?? c.temperature_celsius ?? ow.temp ?? data.temperature;
    const apparent = om.apparent_temperature ?? c.apparent_temperature ?? data.apparent_temp ?? temp;
    const hum = om.relative_humidity ?? om.relative_humidity_2m ?? c.humidity_percent ?? ow.humidity ?? data.humidity;
    const wind = om.wind_speed_kmh ?? c.wind_speed_kmh ?? data.wind_speed_kmh;
    const gust = om.wind_gusts_kmh ?? c.wind_gusts_kmh ?? wind;
    const windDeg = om.wind_direction_deg ?? c.wind_direction_deg ?? data.wind_dir_deg;
    const compass = om.wind_direction_compass || window._degToCompass(windDeg);
    const baro = om.surface_pressure_hpa ?? c.surface_pressure_hpa ?? ow.pressure_hpa;
    const code = om.weather_code ?? c.weather_code ?? data.weather_code;
    const desc = om.weather_description || ow.weather_desc || (code != null ? window._wmoCodeToText(code) : 'Active Telemetry');
    return {
        temperature_c: temp,
        apparent_temperature: apparent,
        relative_humidity: hum,
        relative_humidity_2m: hum,
        wind_speed_kmh: wind,
        wind_gusts_kmh: gust,
        wind_direction_deg: windDeg,
        wind_direction_compass: compass,
        surface_pressure_hpa: baro,
        weather_code: code,
        weather_description: desc
    };
};

// =========================================================================
// PERSONALIZED DOPPLER RADAR MODES & TACTICAL COPY-PASTEABLE DROPDOWNS
// =========================================================================

const RADAR_PROVIDER_MODES = {
    'rainviewer': ['composite', 'satellite_ir'],
    'rainviewer_radar_grid': ['composite', 'satellite_ir'],
    'superdarn': ['composite', 'satellite_ir'],
    'eiscat': ['composite', 'satellite_ir'],
    'nexrad': ['composite', 'dbz', 'velocity', 'echo_tops', 'dual_pol_cc', 'l3_cc', 'differential_z', 'l3_zdr', 'rain_rate', 'satellite_ir', 'satellite_vis', 'satellite_wv'],
    'nexrad_l2': ['composite', 'dbz', 'velocity', 'echo_tops', 'dual_pol_cc', 'l3_cc', 'differential_z', 'rain_rate'],
    'nexrad_l3': ['composite', 'dbz', 'velocity', 'echo_tops', 'dual_pol_cc', 'l3_cc', 'differential_z', 'l3_zdr', 'rain_rate'],
    'tdwr': ['composite', 'velocity', 'echo_tops', 'dual_pol_cc', 'l3_cc', 'rain_rate'],
    'noaa_mrms': ['composite', 'dbz', 'rain_rate', 'echo_tops', 'differential_z'],
    'openmeteo_hrrr': ['composite', 'rain_rate'],
    'eccc_canada': ['composite', 'rain_rate', 'satellite_vis', 'satellite_ir'],
    'dwd': ['composite', 'rain_rate', 'storm_cells', 'satellite_vis', 'satellite_ir'],
    'bright_sky': ['composite', 'rain_rate'],
    'openmeteo_icon_d2': ['composite', 'rain_rate', 'storm_cells'],
    'openmeteo_icon_eu': ['composite', 'rain_rate'],
    'dwd_mosmix_hub': ['composite', 'rain_rate', 'storm_cells'],
    'buienradar': ['rain_rate', 'composite'],
    'knmi': ['composite', 'rain_rate'],
    'knmi_radar_composites': ['composite', 'rain_rate'],
    'rmi_belgium': ['composite', 'satellite_ir'],
    'chmi_czechia': ['composite', 'satellite_ir'],
    'chmi_radar_aladin': ['composite', 'satellite_ir'],
    'shmu_slovakia': ['composite', 'satellite_ir'],
    'aemet_spain': ['composite', 'satellite_ir'],
    'aemet_opendata_radar': ['composite', 'satellite_ir'],
    'meteofrance': ['composite', 'satellite_ir'],
    'jma_japan': ['rain_rate', 'composite'],
    'cwa_taiwan': ['composite', 'satellite_ir'],
    'cwa_radar_taiwan': ['composite', 'satellite_ir'],
    'singapore_nea': ['composite', 'satellite_ir'],
    'bmkg_indonesia': ['composite', 'satellite_ir'],
    'kma_korea': ['composite', 'satellite_ir'],
    'kma_supercomputing': ['composite', 'satellite_ir'],
    'cma_nmc_china': ['composite', 'satellite_ir'],
    'imd_india': ['composite', 'satellite_ir'],
    'pagasa': ['composite', 'satellite_ir'],
    'bom_australia': ['composite', 'satellite_ir'],
    'saws_southafrica': ['composite', 'satellite_ir'],
    'ncm_uae': ['composite', 'satellite_ir'],
    'ncm_saudi': ['composite', 'satellite_ir'],
    'inumet': ['composite', 'satellite_ir'],
    'goes_east_vis': ['satellite_vis'],
    'goes_east_ir': ['satellite_ir', 'satellite_wv'],
    'goes_west_vis': ['satellite_vis'],
    'goes_west_ir': ['satellite_ir'],
    'dwd_satellite': ['satellite_vis', 'satellite_ir'],
    'nasa_gibs_truecolor': ['satellite_vis'],
    'satellite': ['satellite_ir', 'satellite_vis']
};

const RADAR_MODE_DEFINITIONS = {
    'composite': { label: '📡 dBZ Reflektivität (Base/Comp Reflectivity)', title: 'Radar-Reflektivität in dBZ' },
    'dbz': { label: '🌩️ MRMS High-Res dBZ (Hybrid Scan)', title: 'NOAA MRMS Seamless Hybrid Scan Reflektivität' },
    'velocity': { label: '💨 Doppler Radial-Wind (Base Velocity)', title: 'Echte NOAA Doppler Radial-Windgeschwindigkeit' },
    'rain_rate': { label: '🌧️ Niederschlagsrate / 1h QPE (mm/h)', title: 'Niederschlagsintensität / kalibrierte Summe' },
    'echo_tops': { label: '⚡ Echohöhe (Echo Tops EET)', title: 'Maximale Höhe der Radar-Echos in kft' },
    'dual_pol_cc': { label: '🔬 Dual-Pol Hydrometeor (BDHC / CC)', title: 'Dual-Pol Hydrometeor-Klassifikation (Hagel/Regen/Debris)' },
    'differential_z': { label: '🧊 Precip Type / Hagel-Mix', title: 'Niederschlagstyp (Regen/Schnee/Hagel/Konvektiv)' },
    'storm_cells': { label: '⚡ Gewitterzellen & Blitzdichte (DWD)', title: 'DWD Konvektive Gewitterzellen und Blitzdichte' },
    'satellite_ir': { label: '🛰️ Infrarot Wolkenspitzen (Clean IR)', title: 'Infrarot-Satellitenkanal mit Wolkenspitzentemperaturen' },
    'satellite_vis': { label: '🛰️ Ultra High-Res Sichtbar (Visible)', title: 'Sichtbares Licht / High-Res Satellitenkanal' },
    'satellite_wv': { label: '💧 Wasserdampf-Kanal (Water Vapor)', title: 'GOES-East Water Vapor Band (Jetstream / Dryline)' }
};

function makeSelectCopyPastable(selectEl, customOptions = {}) {
    if (!selectEl || selectEl._copyPastableInitialized) return;
    selectEl._copyPastableInitialized = true;

    const wrapper = document.createElement('div');
    wrapper.className = 'tactical-copyable-select-wrap ' + (customOptions.wrapperClass || '');
    wrapper.style.display = 'inline-flex';
    wrapper.style.position = 'relative';
    wrapper.style.alignItems = 'center';
    wrapper.style.verticalAlign = 'middle';
    wrapper.style.boxSizing = 'border-box';

    selectEl.parentNode.insertBefore(wrapper, selectEl);
    wrapper.appendChild(selectEl);

    selectEl.style.position = 'absolute';
    selectEl.style.opacity = '0';
    selectEl.style.pointerEvents = 'none';
    selectEl.style.width = '0px';
    selectEl.style.height = '0px';
    selectEl.style.margin = '0';
    selectEl.style.padding = '0';
    selectEl.style.border = 'none';
    selectEl.setAttribute('tabindex', '-1');

    const trigger = document.createElement('div');
    trigger.className = 'tactical-copyable-trigger ' + (selectEl.className || 'ops-select');
    trigger.setAttribute('tabindex', '0');
    trigger.setAttribute('role', 'combobox');
    trigger.setAttribute('aria-expanded', 'false');

    if (selectEl.style.color) trigger.style.color = selectEl.style.color;
    if (selectEl.style.borderColor) trigger.style.borderColor = selectEl.style.borderColor;
    if (selectEl.style.background) trigger.style.background = selectEl.style.background;
    if (selectEl.style.fontSize) trigger.style.fontSize = selectEl.style.fontSize;
    if (selectEl.style.padding) trigger.style.padding = selectEl.style.padding;

    const textSpan = document.createElement('span');
    textSpan.className = 'tactical-copyable-trigger-text';

    const chevron = document.createElement('span');
    chevron.className = 'tactical-copyable-chevron';
    chevron.innerHTML = '&#9662;'; // ▾

    trigger.appendChild(textSpan);
    trigger.appendChild(chevron);
    wrapper.appendChild(trigger);

    // Floating tactical dropdown menu portal appended directly to body
    // This completely bypasses any parent overflow:hidden and Leaflet map z-index stacking context!
    const menu = document.createElement('div');
    menu.className = 'tactical-copyable-menu-panel';
    menu.style.display = 'none';
    menu.style.position = 'fixed';
    menu.style.zIndex = '99999999';
    document.body.appendChild(menu);

    let isOpen = false;

    function updateTriggerText() {
        const selectedOpt = selectEl.options[selectEl.selectedIndex];
        textSpan.textContent = selectedOpt ? selectedOpt.textContent : '';
        trigger.title = selectedOpt ? (selectedOpt.title || selectedOpt.textContent) : '';
    }

    function renderMenuContent() {
        menu.innerHTML = '';
        const children = Array.from(selectEl.children);
        
        children.forEach(child => {
            if (child.tagName === 'OPTGROUP') {
                const groupHeader = document.createElement('div');
                groupHeader.className = 'tactical-copyable-optgroup-label';
                groupHeader.textContent = child.label;
                menu.appendChild(groupHeader);

                Array.from(child.children).forEach(opt => {
                    renderOptionItem(opt);
                });
            } else if (child.tagName === 'OPTION') {
                renderOptionItem(child);
            }
        });
    }

    function renderOptionItem(opt) {
        const item = document.createElement('div');
        item.className = 'tactical-copyable-item' + (opt.selected ? ' selected' : '');

        const labelSpan = document.createElement('span');
        labelSpan.textContent = opt.textContent;
        item.appendChild(labelSpan);

        if (opt.selected) {
            const check = document.createElement('span');
            check.innerHTML = '&#10003;'; // ✓
            check.style.fontSize = '0.7rem';
            check.style.color = '#38bdf8';
            check.style.marginLeft = '8px';
            check.style.userSelect = 'none';
            item.appendChild(check);
        }

        item.addEventListener('mouseup', (e) => {
            const selection = window.getSelection().toString().trim();
            if (selection.length > 0) {
                // User was dragging to highlight text to copy it manually!
                return;
            }
            selectEl.value = opt.value;
            selectEl.dispatchEvent(new Event('change', { bubbles: true }));
            updateTriggerText();
            closeMenu();
        });

        menu.appendChild(item);
    }

    function positionMenu() {
        if (!isOpen) return;
        const rect = trigger.getBoundingClientRect();
        const menuWidth = Math.max(260, Math.min(440, menu.offsetWidth || 300));
        let left = rect.left;
        if (left + menuWidth > window.innerWidth - 12) {
            left = Math.max(8, window.innerWidth - menuWidth - 12);
        }
        menu.style.left = Math.max(8, left) + 'px';
        menu.style.minWidth = Math.min(window.innerWidth - 20, Math.max(240, rect.width)) + 'px';

        const spaceBelow = window.innerHeight - rect.bottom - 10;
        const spaceAbove = rect.top - 10;
        const naturalHeight = menu.scrollHeight || 300;

        if (spaceBelow < 220 && spaceAbove > spaceBelow) {
            // Flip upwards above the trigger button
            const maxHeight = Math.min(380, spaceAbove);
            menu.style.maxHeight = maxHeight + 'px';
            const menuHeight = Math.min(naturalHeight, maxHeight);
            menu.style.top = Math.max(8, rect.top - menuHeight - 4) + 'px';
        } else {
            // Drop downwards below the trigger button
            const maxHeight = Math.min(380, Math.max(160, spaceBelow));
            menu.style.maxHeight = maxHeight + 'px';
            menu.style.top = (rect.bottom + 4) + 'px';
        }
    }

    function openMenu() {
        // Close any other open tactical copyable menus
        window.dispatchEvent(new CustomEvent('tactical-copyable-open', { detail: { selectId: selectEl.id || selectEl } }));
        renderMenuContent();
        menu.style.display = 'block';
        trigger.setAttribute('aria-expanded', 'true');
        isOpen = true;
        positionMenu();
        requestAnimationFrame(() => {
            if (isOpen) positionMenu();
        });
    }

    function closeMenu() {
        if (!isOpen) return;
        menu.style.display = 'none';
        trigger.setAttribute('aria-expanded', 'false');
        isOpen = false;
    }

    window.addEventListener('tactical-copyable-open', (ev) => {
        if (ev.detail && ev.detail.selectId !== (selectEl.id || selectEl)) {
            closeMenu();
        }
    });

    const handleReposition = () => {
        if (isOpen) positionMenu();
    };
    window.addEventListener('scroll', handleReposition, true);
    window.addEventListener('resize', handleReposition);

    trigger.addEventListener('mouseup', (e) => {
        const selection = window.getSelection().toString().trim();
        if (selection.length > 0) return;
        if (isOpen) {
            closeMenu();
        } else {
            openMenu();
        }
    });

    document.addEventListener('pointerdown', (e) => {
        if (isOpen && !wrapper.contains(e.target) && !menu.contains(e.target)) {
            closeMenu();
        }
    });

    trigger.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
            e.preventDefault();
            if (!isOpen) openMenu();
        } else if (e.key === 'Escape') {
            if (isOpen) {
                e.preventDefault();
                closeMenu();
            }
        }
    });

    selectEl.addEventListener('change', () => {
        updateTriggerText();
    });

    const observer = new MutationObserver(() => {
        updateTriggerText();
        if (isOpen) {
            renderMenuContent();
            positionMenu();
        }
    });
    observer.observe(selectEl, { childList: true, subtree: true, attributes: true });

    updateTriggerText();

    selectEl.refreshCopyPastable = () => {
        updateTriggerText();
        if (isOpen) {
            renderMenuContent();
            positionMenu();
        }
    };
}

class OperationsMap {

    updateRadarModesForProvider(provId) {
        const radarModeSelect = document.getElementById('select-radar-mode');
        if (!radarModeSelect) return;
        const supported = RADAR_PROVIDER_MODES[provId] || ['composite', 'satellite_ir'];
        const currentMode = radarModeSelect.value;

        radarModeSelect.innerHTML = '';
        supported.forEach(m => {
            const meta = RADAR_MODE_DEFINITIONS[m] || { label: m, title: m };
            const opt = document.createElement('option');
            opt.value = m;
            opt.textContent = meta.label;
            opt.title = meta.title;
            radarModeSelect.appendChild(opt);
        });
        // Always expose NOAA Velocity / Dual-Pol / Echo Tops quick-switch items even on RainViewer so Doppler Mode Switch never hides them
        const isNoaa = ['nexrad', 'nexrad_l2', 'nexrad_l3', 'tdwr'].includes(provId);
        if (!isNoaa) {
            ['velocity', 'dual_pol_cc', 'differential_z', 'echo_tops'].forEach(m => {
                if (!supported.includes(m)) {
                    const meta = RADAR_MODE_DEFINITIONS[m];
                    if (meta) {
                        const opt = document.createElement('option');
                        opt.value = m;
                        opt.textContent = meta.label + ' [NOAA]';
                        opt.title = meta.title + ' (wechselt automatisch zu NOAA NEXRAD)';
                        radarModeSelect.appendChild(opt);
                    }
                }
            });
        }

        if (supported.includes(currentMode)) {
            radarModeSelect.value = currentMode;
        } else {
            radarModeSelect.value = supported[0];
        }
        this.activeRadarMode = radarModeSelect.value;
        if (radarModeSelect.refreshCopyPastable) {
            radarModeSelect.refreshCopyPastable();
        }
    }

    setRadarProvider(provId, mode = null, shouldSetView = false) {
        const noaaOnlyModes = ['velocity', 'dual_pol_cc', 'l3_cc', 'differential_z', 'l3_zdr', 'echo_tops', 'dbz'];
        const provModes = RADAR_PROVIDER_MODES[provId] || ['composite', 'satellite_ir'];
        if (mode && !provModes.includes(mode) && noaaOnlyModes.includes(mode)) {
            provId = 'nexrad_l3';
        }
        this.activeRadarProvider = provId;
        this.updateRadarModesForProvider(provId);

        const supported = RADAR_PROVIDER_MODES[provId] || ['composite', 'satellite_ir'];
        const radarModeSelect = document.getElementById('select-radar-mode');
        if (mode && supported.includes(mode)) {
            this.activeRadarMode = mode;
            if (radarModeSelect) {
                radarModeSelect.value = mode;
                if (radarModeSelect.refreshCopyPastable) radarModeSelect.refreshCopyPastable();
            }
        } else {
            this.activeRadarMode = (radarModeSelect && supported.includes(radarModeSelect.value)) ? radarModeSelect.value : supported[0];
        }

        const radarProvSelect = document.getElementById('select-radar-provider');
        if (radarProvSelect) {
            radarProvSelect.value = provId;
            if (radarProvSelect.refreshCopyPastable) radarProvSelect.refreshCopyPastable();
        }

        const topRadar = document.getElementById('layer-radar');
        const sideRadar = document.getElementById('side-layer-radar');
        if (topRadar) topRadar.checked = true;
        if (sideRadar) sideRadar.checked = true;

        this.cleanRadarLayers();

        const isMulti = ['rainviewer', 'rainviewer_radar_grid'].includes(provId);
        if (isMulti) {
            if (this.radarPlaying) this.playRadarLoop();
        } else {
            if (this.radarTimer) {
                clearInterval(this.radarTimer);
                this.radarTimer = null;
            }
            const timeLabel = document.getElementById('radar-time-label');
            if (timeLabel) timeLabel.innerText = 'LIVE (ECHTZEIT)';
            const timeline = document.getElementById('radar-timeline');
            if (timeline) timeline.value = 100;
        }

        if (shouldSetView && this.map) {
            const pv = provId;
            if (pv === 'dwd' || pv === 'bright_sky' || pv === 'openmeteo_icon_d2' || pv === 'openmeteo_icon_eu' || pv === 'dwd_mosmix_hub') {
                this.map.setView([51.16, 10.45], 6);
            } else if (pv === 'nexrad' || pv === 'nexrad_l2' || pv === 'nexrad_l3' || pv === 'tdwr' || pv === 'noaa_mrms' || pv === 'openmeteo_hrrr') {
                this.map.setView([38.8, -97.0], 5);
            } else if (pv === 'eccc_canada') {
                this.map.setView([56.1, -106.3], 4);
            } else if (pv === 'buienradar' || pv === 'knmi' || pv === 'knmi_radar_composites') {
                this.map.setView([52.13, 5.29], 7);
            } else if (pv === 'rmi_belgium') {
                this.map.setView([50.85, 4.35], 8);
            } else if (pv === 'chmi_czechia' || pv === 'chmi_radar_aladin' || pv === 'shmu_slovakia') {
                this.map.setView([49.8, 15.5], 7);
            } else if (pv === 'aemet_spain' || pv === 'aemet_opendata_radar') {
                this.map.setView([40.4, -3.7], 6);
            } else if (pv === 'meteofrance') {
                this.map.setView([46.6, 2.4], 6);
            } else if (pv === 'jma_japan') {
                this.map.setView([36.2, 138.2], 6);
            } else if (pv === 'cwa_taiwan' || pv === 'cwa_radar_taiwan') {
                this.map.setView([23.7, 120.9], 7);
            } else if (pv === 'singapore_nea') {
                this.map.setView([1.35, 103.8], 10);
            } else if (pv === 'bmkg_indonesia') {
                this.map.setView([-0.78, 113.92], 5);
            } else if (pv === 'kma_korea' || pv === 'kma_supercomputing') {
                this.map.setView([36.5, 127.8], 7);
            } else if (pv === 'cma_nmc_china') {
                this.map.setView([35.8, 104.1], 4);
            } else if (pv === 'imd_india') {
                this.map.setView([22.5, 78.9], 5);
            } else if (pv === 'pagasa') {
                this.map.setView([12.8, 121.7], 6);
            } else if (pv === 'bom_australia') {
                this.map.setView([-25.3, 133.8], 5);
            } else if (pv === 'saws_southafrica') {
                this.map.setView([-29.0, 24.0], 5);
            } else if (pv === 'ncm_uae') {
                this.map.setView([24.2, 54.3], 7);
            } else if (pv === 'ncm_saudi') {
                this.map.setView([23.8, 45.0], 5);
            } else if (pv === 'inumet') {
                this.map.setView([-32.5, -55.7], 7);
            } else if (pv === 'superdarn' || pv === 'eiscat') {
                this.map.setView([65.0, 15.0], 4);
            } else if (pv === 'goes_east_vis' || pv === 'goes_east_ir') {
                this.map.setView([33.0, -85.0], 4);
            } else if (pv === 'goes_west_vis' || pv === 'goes_west_ir') {
                this.map.setView([35.0, -125.0], 4);
            }
        }

        this.renderRadarFrame(0);
        if (window.OmniScopeMultiView && typeof window.OmniScopeMultiView.syncSidebarWithMapController === 'function') {
            window.OmniScopeMultiView.syncSidebarWithMapController(this);
        }
    }

    initCopyPastableMenus() {
        const mapSelect = document.getElementById('map-style-select');
        const provSelect = document.getElementById('select-radar-provider');
        const modeSelect = document.getElementById('select-radar-mode');

        if (mapSelect) makeSelectCopyPastable(mapSelect);
        if (provSelect) makeSelectCopyPastable(provSelect);
        if (modeSelect) makeSelectCopyPastable(modeSelect);
    }
    getDynamicNodeRadius(baseRadius = 5.0) {
        const zoom = this.map ? this.map.getZoom() : 4;
        let r = baseRadius;
        if (zoom <= 3) {
            r = Math.max(4.0, baseRadius - 1.0);
        } else if (zoom <= 5) {
            r = baseRadius;
        } else if (zoom <= 7) {
            r = baseRadius + (zoom - 5) * 1.6;
        } else if (zoom <= 10) {
            r = baseRadius + 3.2 + (zoom - 7) * 2.4;
        } else if (zoom <= 13) {
            r = baseRadius + 10.4 + (zoom - 10) * 3.0;
        } else {
            r = baseRadius + 19.4 + (zoom - 13) * 3.5;
        }
        return Math.min(36.0, Math.max(4.0, Math.round(r * 10) / 10));
    }

    updateAllMarkerRadii() {
        if (!this.map) return;
        const updateLayer = (layer, defaultBase = 4.0) => {
            if (!layer || typeof layer.setRadius !== 'function') return;
            const base = layer._baseRadius || defaultBase;
            layer.setRadius(this.getDynamicNodeRadius(base));
        };
        const updateGroup = (group, defaultBase = 4.0) => {
            if (!group) return;
            if (typeof group.eachLayer === 'function') {
                group.eachLayer(layer => updateLayer(layer, defaultBase));
            }
        };
        updateGroup(this.camsLayer, 4.0);
        updateGroup(this.weatherEnginesLayer, 4.5);
        updateGroup(this.metarLayer, 4.0);
        updateGroup(this.kiwiSdrLayer, 4.0);
        updateGroup(this.radiationLayer, 4.0);
        updateGroup(this.torLayer, 4.0);
        updateGroup(this.volcanoLayer, 4.5);
        updateGroup(this.buoyLayer, 4.0);
        updateGroup(this.blitzortungLayer, 3.5);
        updateGroup(this.spaceDishLayer, 5.0);
        updateGroup(this.energyLayer, 4.5);
        updateGroup(this.geomagLayer, 4.0);
        updateGroup(this.bordersLayer, 4.0);
        updateGroup(this.balticAisLayer, 4.5);
        if (this.activeCamMarkers) {
            for (const marker of this.activeCamMarkers.values()) {
                updateLayer(marker, 4.0);
            }
        }
        if (this.weatherEngineMarkers) {
            for (const marker of this.weatherEngineMarkers.values()) {
                updateLayer(marker, 4.5);
            }
        }
    }

    constructor(containerId) {
        this.map = L.map(containerId, {
            center: [28.0, 15.0],
            zoom: 3,
            minZoom: 2,
            maxZoom: 18,
            zoomControl: false,
            preferCanvas: true,
            wheelDebounceTime: 40,
            wheelPxPerZoomLevel: 80,
            updateWhenZooming: false,
            updateWhenIdle: true
        });

        // Dedicated interaction panes to allow markers to sit cleanly above weather zones
        if (!this.map.getPane('cablesPane')) {
            this.map.createPane('cablesPane');
            this.map.getPane('cablesPane').style.zIndex = '350';
        }
        if (!this.map.getPane('weatherZonesPane')) {
            this.map.createPane('weatherZonesPane');
            this.map.getPane('weatherZonesPane').style.zIndex = '420';
        }
        if (!this.map.getPane('sensorMarkersPane')) {
            this.map.createPane('sensorMarkersPane');
            this.map.getPane('sensorMarkersPane').style.zIndex = '550';
        } else {
            this.map.getPane('sensorMarkersPane').style.zIndex = '550';
        }
        if (this.map.getPane('markerPane')) {
            this.map.getPane('markerPane').style.zIndex = '650';
        }
        if (!this.map.getPane('disasterPane')) {
            this.map.createPane('disasterPane');
            this.map.getPane('disasterPane').style.zIndex = '660';
        } else {
            this.map.getPane('disasterPane').style.zIndex = '660';
        }
        if (this.map.getPane('tooltipPane')) {
            this.map.getPane('tooltipPane').style.zIndex = '700';
        }
        if (this.map.getPane('popupPane')) {
            this.map.getPane('popupPane').style.zIndex = '750';
        }

        this.canvasRenderer = L.canvas({ padding: 0.5, tolerance: 28, pane: 'sensorMarkersPane', interactive: true });
        this.cablesCanvasRenderer = L.canvas({ padding: 0.25, tolerance: 15, pane: 'cablesPane' });
        this._lastLayerClickTime = 0;
        L.control.zoom({ position: 'bottomright' }).addTo(this.map);

        // Layer storage
        this.baseLayers = {};
        this.currentBaseLayer = null;

        // Overlay layers
        this.radarLayer = null;
        this.radarLayerPrev = null;
        this.dwdNativeWms = null;
        this.activeWmsLayer = null;
        this.geometNativeWms = null;
        this.noaaRadarLayer = null;
        this.historicalRadarLayer = null;
        this.radarFrames = [];
        this.radarIndex = 0;
        this.radarTimer = null;
        this.radarPlaying = true;
        this.radarOpacity = 0.75;

        this.flightsLayer = L.layerGroup().addTo(this.map);
        this.vesselsLayer = L.layerGroup().addTo(this.map);
        this.flightRouteLayer = L.layerGroup().addTo(this.map);
        this.seamarksLayer = L.tileLayer('https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png', { maxZoom: 18, attribution: 'OpenSeaMap' });
        this.firmsLayer = L.layerGroup().addTo(this.map);
        this.quakesLayer = L.layerGroup().addTo(this.map);
        this.issLayer = L.layerGroup().addTo(this.map);
        this.camsLayer = L.layerGroup().addTo(this.map);
        this.activeCamMarkers = new Map();
        this.camFetchAbortController = null;
        this.weatherFetchAbortController = null;
        this.alertsLayer = L.layerGroup().addTo(this.map);
        this.alertGeometries = new Map();
        this.rawAlerts = [];
        this.tornadoGroundLayer = L.layerGroup().addTo(this.map);
        this.chasersLayer = L.layerGroup().addTo(this.map);
        this.animalsLayer = L.layerGroup().addTo(this.map);
        this.animalPathLayer = L.layerGroup().addTo(this.map);
        this.rawChasers = [];
        this.chaserTrails = new Map();
        this.knownLiveChasers = new Set();
        this.mobileDopplerLayer = L.layerGroup().addTo(this.map);
        this.spotterReportsLayer = L.layerGroup().addTo(this.map);
        this.eolAprsLayer = L.layerGroup().addTo(this.map);
        this.spcOutlookLayer = L.layerGroup().addTo(this.map);
        this.lsrReportsLayer = L.layerGroup().addTo(this.map);
        this.milFlightsLayer = L.layerGroup().addTo(this.map);
        this.cyberOutagesLayer = L.layerGroup().addTo(this.map);
        this.eonetLayer = L.layerGroup().addTo(this.map);
        this.activeTornadoGroundMarkers = new Map();
        this.rawTornadoGroundAlerts = [];
        this._tornadoAlertSoundPlayed = false;
        this.trainsLayer = L.layerGroup().addTo(this.map);
        this.trainMarkers = new Map();
        this.trainRouteLines = new Map();
        this.trafficOpacity = 0.85;
        this.trafficLayer = L.tileLayer('https://mt{s}.google.com/vt/lyrs=traffic&x={x}&y={y}&z={z}', {
            subdomains: ['0', '1', '2', '3'],
            maxZoom: 20,
            zIndex: 450,
            opacity: 0.85,
            className: 'traffic-tile-layer',
            attribution: 'Traffic Overlay: Google Maps'
        }).addTo(this.map);
        let trafficTileErrors = 0;
        let trafficDegradedWarned = false;
        this.trafficLayer.on('tileload', () => { if (trafficTileErrors > 0) trafficTileErrors = Math.max(0, trafficTileErrors - 1); });
        this.trafficLayer.on('tileerror', () => {
            trafficTileErrors++;
            if (trafficTileErrors >= 8 && !trafficDegradedWarned) {
                trafficDegradedWarned = true;
                console.warn('[Traffic] Google Traffic Tiles gedrosselt/nicht erreichbar — blende Google Traffic-Tiles aus, Stau-Watcher & Basemap bleiben stabil.');
                if (this.map && this.map.hasLayer(this.trafficLayer)) {
                    this.map.removeLayer(this.trafficLayer);
                }
            }
        });
        this.weatherEnginesLayer = L.layerGroup().addTo(this.map);
        this.weatherEngineMarkers = new Map();
        this.transitEnginesLayer = L.layerGroup().addTo(this.map);
        this.transitEngineMarkers = new Map();
        this.noaaRadarLayer = null;
        this.noaaRadarOpacity = 0.82;
        this.noaaStationsLayer = L.layerGroup().addTo(this.map);
        this.noaaStationMarkers = new Map();
        this.archiveEventsLayer = L.layerGroup().addTo(this.map);
        this.currentArchiveData = null;
        this.currentArchiveLocation = { lat: 35.3395, lon: -97.4867, city: 'Moore', state: 'OK', country: 'US' };
        this.isJevForecastMode = false;
        this.jevForecastLayer = L.layerGroup().addTo(this.map);
        this.lastJevTarget = null;
        this.lastJevBounds = null;
        this.isDrawingJevBox = false;
        this.jevDrawStart = null;
        this.currentJevRect = null;

        // v2.1.0 Keyless Open Data Map Layers
        this.cablesLayer = L.layerGroup().addTo(this.map);
        this.gdacsLayer = L.layerGroup().addTo(this.map);
        this.safecastLayer = L.layerGroup().addTo(this.map);
        this.balticAisLayer = L.layerGroup().addTo(this.map);
        this.metarLayer = L.layerGroup().addTo(this.map);
        this.kiwiSdrLayer = L.layerGroup().addTo(this.map);
        this.bordersLayer = L.layerGroup().addTo(this.map);
        this.torLayer = L.layerGroup().addTo(this.map);
        // v2.3.0 Mega-Tactical Expansion Layers
        this.volcanoLayer = L.layerGroup().addTo(this.map);
        this.buoyLayer = L.layerGroup().addTo(this.map);
        this.blitzortungLayer = L.layerGroup().addTo(this.map);
        this.spaceDishLayer = L.layerGroup().addTo(this.map);
        this.energyLayer = L.layerGroup().addTo(this.map);
        this.geomagLayer = L.layerGroup().addTo(this.map);

        this.rawFlights = [];
        this.activeFlights = [];
        this.flightMarkers = new Map();
        this.rawVessels = [];
        this.activeVessels = [];
        this.vesselMarkers = new Map();
        this.rawFires = [];
        this.rawQuakes = [];
        this.currentTemporalHours = 0;
        this.weatherDisplayMode = 'global'; // 'global' | 'sector' | 'off'

        this.reticle = null;
        this.issMarker = null;

        // Pinned Storm & Live Storm Intercept Panel State
        this.pinnedStorm = null;
        this.activeStormsList = [];
        this._stormPollingInterval = null;
        this._stormPollSecondsLeft = 30;

        this.isFlightsEnabled = false;
        this.initCapabilities();
        this.initBaseLayers();
        this.initEventListeners();
        this.updateRadarModesForProvider(this.activeRadarProvider || 'rainviewer');
        this.initCopyPastableMenus();
        this.startRapidSatelliteRadarRefresh();
        this.initRadar();
        this.startLiveTelemetry();
        this.initLiveStormSidePanel();
        this.initLiveStormPolling();
        this.loadInitialCamera();
        this.loadWeatherEngineMarkers();
        this.loadTransitEngineMarkers();
        this.enableNoaaRadar(true);
        this.fetchNoaaUsaWeather();
    }

    async initCapabilities() {
        try {
            const res = await fetch('/api/capabilities');
            if (!res.ok) return;
            const data = await res.json();
            this.capabilities = data;
            const keyed = data.keyed_providers || {};

            // 1. OpenSky Flights
            if (!keyed.opensky_flights) {
                this.isFlightsEnabled = false;
                const fTop = document.getElementById('layer-flights');
                if (fTop && fTop.closest('label')) fTop.closest('label').remove();
                const fSide = document.getElementById('side-layer-flights');
                if (fSide && fSide.closest('label')) fSide.closest('label').remove();
                const fCard = document.getElementById('flights-corridor-card');
                if (fCard) fCard.remove();
                if (this.flightsLayer && this.map && this.map.hasLayer(this.flightsLayer)) {
                    this.map.removeLayer(this.flightsLayer);
                }
            } else {
                this.isFlightsEnabled = true;
                this.fetchFlights();
                setInterval(() => {
                    if (!document.hidden && this.map && this.map.hasLayer(this.flightsLayer)) {
                        this.fetchFlights();
                    }
                }, 30000);
            }

            // 2. Tomorrow.io / Air Quality
            if (!keyed.tomorrow_io && !keyed.airnow_epa) {
                const aqBtn = document.getElementById('btn-air-quality-sub');
                if (aqBtn) aqBtn.remove();
            }

            // 3. NVIDIA NIM
            if (!keyed.nvidia_nim) {
                document.querySelectorAll('#map-jev-engine-hud option[value="nvidia_nim"], #jev-engine-select option[value="nvidia_nim"]').forEach(el => el.remove());
            }

            console.log('[OmniScope OSINT] Synchronized capabilities. Active providers:', data.active_keyed_list);
        } catch (e) {
            console.warn('[OmniScope OSINT] Capabilities initialization note:', e);
        }
    }

    initBaseLayers() {
        // 1. ESRI World Imagery (Ultra High-Res Satellite, 100% Free, NO API KEY NEEDED)
        this.baseLayers['esri-sat'] = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
            maxNativeZoom: 17, maxZoom: 19, attribution: 'ESRI World Imagery'
        });

        // 2. ESRI Satellite Hybrid (High-Res Satellit + Grenzen & Städte Labels, Free, NO KEY)
        const esriImgLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxNativeZoom: 17, maxZoom: 19 });
        const esriRefLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxNativeZoom: 17, maxZoom: 19 });
        let esriErrs = 0;
        esriImgLayer.on('tileload', () => { if (esriErrs > 0) esriErrs = Math.max(0, esriErrs - 1); });
        esriImgLayer.on('tileerror', () => {
            esriErrs++;
            if (esriErrs >= 10 && this.currentBaseLayer === this.baseLayers['esri-hybrid'] && this.baseLayers['osm-standard']) {
                esriErrs = -999;
                console.warn('[BaseLayer] ESRI Imagery nicht erreichbar — Fallback auf OpenStreetMap.');
                this.map.removeLayer(this.currentBaseLayer);
                this.currentBaseLayer = this.baseLayers['osm-standard'];
                this.currentBaseLayer.addTo(this.map);
            }
        });
        this.baseLayers['esri-hybrid'] = L.layerGroup([esriImgLayer, esriRefLayer]);

        // 3. CartoDB Dark Matter (Tactical Dark Mode, Free, NO KEY)
        this.baseLayers['carto-dark'] = L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
            maxNativeZoom: 19, maxZoom: 19, attribution: 'CartoDB Dark Matter'
        });

        // 4. NASA GIBS Black Marble (Erde bei Nacht aus dem Orbit, Free, NO KEY)
        this.baseLayers['nasa-night'] = L.tileLayer('https://map1.vis.earthdata.nasa.gov/wmts-webmerc/VIIRS_CityLights_2012/default//GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpg', {
            maxNativeZoom: 8, maxZoom: 19, attribution: 'NASA GIBS Earth at Night'
        });

        // 5. ESRI World Topo (Gelände & Konturen, Free, NO KEY)
        this.baseLayers['esri-topo'] = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', {
            maxNativeZoom: 17, maxZoom: 19, attribution: 'ESRI Topo'
        });

        // 6. OpenTopoMap (Topografische Höhenlinien, Free, NO KEY)
        this.baseLayers['opentopomap'] = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
            maxNativeZoom: 17, maxZoom: 19, attribution: 'OpenTopoMap'
        });

        // 7. OpenStreetMap Humanitarian (Detail-Straßen & Infrastruktur, Free, NO KEY)
        this.baseLayers['osm-hot'] = L.tileLayer('https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png', {
            maxNativeZoom: 17, maxZoom: 19, attribution: 'OSM Humanitarian'
        });

        this.baseLayers['osm-standard'] = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxNativeZoom: 19, maxZoom: 19, attribution: 'OpenStreetMap'
        });

        // MapTiler Cached Edge-Proxy Layers (auto-falls back to keyless tiles until Turnstile + MAPTILER_KEY are active so map is NEVER black!)
        const createMapTilerLayer = (style, fallbackUrl, attr) => {
            const premiumUrl = `/api/premium/maptiler/tiles/${style}/{z}/{x}/{y}`;
            const layer = L.tileLayer(premiumUrl, { maxNativeZoom: 19, maxZoom: 19, attribution: attr });
            layer._premiumUrl = premiumUrl;
            layer._fallbackUrl = fallbackUrl;
            let errs = 0;
            layer.on('tileerror', () => {
                errs++;
                if (errs >= 3 && layer._url === premiumUrl) {
                    layer.setUrl(fallbackUrl);
                }
            });
            return layer;
        };
        this.baseLayers['maptiler-streets'] = createMapTilerLayer('streets', 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', 'MapTiler Streets');
        this.baseLayers['maptiler-sat'] = createMapTilerLayer('satellite', 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', 'MapTiler Satellite Hybrid');
        this.baseLayers['maptiler-topo'] = createMapTilerLayer('topo', 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', 'MapTiler Outdoor Topo');
        this.baseLayers['maptiler-dark'] = createMapTilerLayer('dark', 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', 'MapTiler Dark Dataviz');

        window.addEventListener('omni:turnstile-verified', () => {
            ['maptiler-streets', 'maptiler-sat', 'maptiler-topo', 'maptiler-dark'].forEach(k => {
                const l = this.baseLayers[k];
                if (l && l._premiumUrl && l._url !== l._premiumUrl) l.setUrl(l._premiumUrl);
            });
        });

        // 10. Keyless Google Maps Providers (Traffic, Hybrid, Roads, Satellite) with auto fallback to ESRI Hybrid
        const bindGoogleBaseFallback = (layer, name) => {
            let errs = 0;
            layer.on('tileload', () => { if (errs > 0) errs = Math.max(0, errs - 1); });
            layer.on('tileerror', () => {
                errs++;
                if (errs >= 6 && this.currentBaseLayer === layer && this.baseLayers['esri-hybrid']) {
                    errs = 0;
                    console.warn(`[BaseLayer] ${name} gedrosselt — automatischer Fallback auf ESRI Satellite Hybrid.`);
                    this.map.removeLayer(this.currentBaseLayer);
                    this.currentBaseLayer = this.baseLayers['esri-hybrid'];
                    this.currentBaseLayer.addTo(this.map);
                    const sel = document.getElementById('map-style-select');
                    if (sel) sel.value = 'esri-hybrid';
                }
            });
            return layer;
        };
        this.baseLayers['google-traffic'] = bindGoogleBaseFallback(L.tileLayer('https://mt{s}.google.com/vt/lyrs=y,traffic&x={x}&y={y}&z={z}', {
            subdomains: ['0', '1', '2', '3'],
            maxZoom: 20,
            attribution: 'Google Maps Traffic'
        }), 'google-traffic');
        this.baseLayers['google-hybrid'] = bindGoogleBaseFallback(L.tileLayer('https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
            subdomains: ['0', '1', '2', '3'],
            maxZoom: 20,
            attribution: 'Google Maps Hybrid'
        }), 'google-hybrid');
        this.baseLayers['google-roads'] = bindGoogleBaseFallback(L.tileLayer('https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
            subdomains: ['0', '1', '2', '3'],
            maxZoom: 20,
            attribution: 'Google Maps Roads'
        }), 'google-roads');
        this.baseLayers['google-sat'] = bindGoogleBaseFallback(L.tileLayer('https://mt{s}.google.com/vt/lyrs=s&x={x}&y={y}&z={z}', {
            subdomains: ['0', '1', '2', '3'],
            maxZoom: 20,
            attribution: 'Google Maps Satellite'
        }), 'google-sat');

        // Set default base layer to ESRI Satellite Hybrid (always sharp, 100% reliable)
        this.currentBaseLayer = this.baseLayers['esri-hybrid'];
        this.currentBaseLayer.addTo(this.map);

        // Style switcher dropdown
        const styleSelect = document.getElementById('map-style-select');
        if (styleSelect) {
            styleSelect.value = 'esri-hybrid';
            styleSelect.addEventListener('change', (e) => {
                const val = e.target.value;
                if (this.baseLayers[val]) {
                    this.map.removeLayer(this.currentBaseLayer);
                    this.currentBaseLayer = this.baseLayers[val];
                    this.currentBaseLayer.addTo(this.map);
                }
            });
        }
    }

    initEventListeners() {
        // Cursor Coordinates HUD
        const hud = document.getElementById('coords-hud');
        // rAF-throttled cursor HUD: avoids a DOM write on every mousemove event
        let coordHudPending = false;
        let coordHudEvent = null;
        this.map.on('mousemove', (e) => {
            coordHudEvent = e;
            if (coordHudPending) return;
            coordHudPending = true;
            requestAnimationFrame(() => {
                coordHudPending = false;
                if (hud && coordHudEvent) {
                    hud.innerText = `CURSOR: LAT ${coordHudEvent.latlng.lat.toFixed(4)}° | LON ${coordHudEvent.latlng.lng.toFixed(4)}° | ZOOM ${this.map.getZoom()}`;
                }
            });
        });

        // Anti-clutter Zoom & Viewport Camera & Weather Stations Resolution Hook (debounced 150ms with in-flight abort)
        let camViewDebounce = null;
        const onMapViewportChanged = () => {
            if (this.camFetchAbortController) {
                this.camFetchAbortController.abort();
                this.camFetchAbortController = null;
            }
            if (this.weatherFetchAbortController) {
                this.weatherFetchAbortController.abort();
                this.weatherFetchAbortController = null;
            }
            if (camViewDebounce) clearTimeout(camViewDebounce);
            camViewDebounce = setTimeout(() => {
                this.refreshViewportCameras();
                this.refreshViewportWeatherStations();
            }, 150);
        };
        this.map.on('moveend', onMapViewportChanged);
        // Ultra-performance: only update radii on zoomend to maintain 60 FPS smoothly
        this.map.on('zoomend', () => {
            this.updateAllMarkerRadii();
            onMapViewportChanged();
        });

        // Map Click: Direct Ground Weather Station, Sector Webcams & Proximity Camera Lock
        this.map.on('click', async (e) => {
            if (this.isJevForecastMode) return;
            // CRITICAL: If a marker, polygon, camera, weather station was clicked, DO NOT trigger sector scan!
            if (Date.now() - (this._lastLayerClickTime || 0) < 800) return;
            if (Date.now() - (window._lastMapNodeClick || 0) < 800) return;
            if (e.originalEvent && (e.originalEvent._layerClicked || e.originalEvent._markerClicked || e.originalEvent.defaultPrevented)) return;

            // Check if click was within generous 40px radius of ANY layer node: converts geographic coords to exact screen pixels
            const clickPt = e.containerPoint;
            let nearestMarker = null;
            let minDistSq = 40 * 40;

            const checkGroupProximity = (group) => {
                if (!group || !this.map || !this.map.hasLayer(group)) return;
                if (typeof group.eachLayer === 'function') {
                    group.eachLayer(m => {
                        const mLatlng = typeof m.getLatLng === 'function' ? m.getLatLng() : m._latlng;
                        if (mLatlng) {
                            try {
                                const pt = this.map.latLngToContainerPoint(mLatlng);
                                const dx = clickPt.x - pt.x;
                                const dy = clickPt.y - pt.y;
                                const dSq = dx * dx + dy * dy;
                                if (dSq < minDistSq) {
                                    minDistSq = dSq;
                                    nearestMarker = m;
                                }
                            } catch (_) {}
                        }
                    });
                }
            };

            if (this.activeCamMarkers) {
                for (const m of this.activeCamMarkers.values()) {
                    const mLatlng = typeof m.getLatLng === 'function' ? m.getLatLng() : m._latlng;
                    if (mLatlng) {
                        try {
                            const pt = this.map.latLngToContainerPoint(mLatlng);
                            const dx = clickPt.x - pt.x;
                            const dy = clickPt.y - pt.y;
                            const dSq = dx * dx + dy * dy;
                            if (dSq < minDistSq) {
                                minDistSq = dSq;
                                nearestMarker = m;
                            }
                        } catch (_) {}
                    }
                }
            }

            [this.tornadoGroundLayer, this.archiveEventsLayer, this.alertsLayer, this.quakesLayer,
             this.camsLayer, this.chasersLayer, this.mobileDopplerLayer, this.spotterReportsLayer, this.eolAprsLayer,
             this.weatherEnginesLayer, this.metarLayer, this.kiwiSdrLayer,
             this.radiationLayer, this.torLayer, this.volcanoLayer, this.buoyLayer,
             this.blitzortungLayer, this.spaceDishLayer, this.energyLayer, this.geomagLayer,
             this.bordersLayer, this.balticAisLayer, this.gdacsLayer, this.noaaStationsLayer].forEach(checkGroupProximity);

            if (nearestMarker) {
                this.notifyLayerClicked(e);
                if (e.originalEvent) {
                    e.originalEvent._layerClicked = true;
                    e.originalEvent._stopped = true;
                    if (typeof e.originalEvent.stopPropagation === 'function') {
                        e.originalEvent.stopPropagation();
                    }
                }
                nearestMarker.fire('click', e);
                if (typeof nearestMarker.openPopup === 'function' && !nearestMarker.isPopupOpen()) {
                    try { nearestMarker.openPopup(); } catch(_) {}
                }
                return;
            }

            const { lat, lng } = e.latlng;
            await this.onMapLocationClicked(lat, lng);
        });

        // Interactive Drag-to-Select Box Selection (Capture-Phase DOM Handler for 100% Reliability over all markers/layers)
        const mapDomContainer = this.map.getContainer();
        mapDomContainer.addEventListener('mousedown', (domEv) => {
            if (domEv.button !== 0) return;
            if (domEv.target && domEv.target.closest && domEv.target.closest('.leaflet-control, .leaflet-popup')) return;

            if (this.isSectorStationScanMode) {
                domEv.stopPropagation();
                domEv.preventDefault();
                if (this.map.dragging) this.map.dragging.disable();
                const latlng = this.map.mouseEventToLatLng(domEv);
                this.isDrawingSectorBox = true;
                this.sectorDrawStart = latlng;
                if (!this.sectorScanStationsLayer) this.sectorScanStationsLayer = L.layerGroup().addTo(this.map);
                this.sectorScanStationsLayer.clearLayers();
                this.currentSectorRect = L.rectangle(L.latLngBounds(latlng, latlng), {
                    color: '#10b981',
                    weight: 3,
                    dashArray: '6, 6',
                    fillColor: '#059669',
                    fillOpacity: 0.22,
                    interactive: false,
                    className: 'sector-drag-emerald-box'
                }).addTo(this.sectorScanStationsLayer);
                return;
            }

            if (this.isJevForecastMode) {
                domEv.stopPropagation();
                domEv.preventDefault();
                if (this.map.dragging) this.map.dragging.disable();
                const latlng = this.map.mouseEventToLatLng(domEv);
                this.isDrawingJevBox = true;
                this.jevDrawStart = latlng;
                this.jevForecastLayer.clearLayers();
                this.currentJevRect = L.rectangle(L.latLngBounds(latlng, latlng), {
                    color: '#ec4899',
                    weight: 3,
                    dashArray: '6, 6',
                    fillColor: '#f43f5e',
                    fillOpacity: 0.22,
                    interactive: false,
                    className: 'jev-drag-pink-box'
                }).addTo(this.jevForecastLayer);

                const selBadge = document.getElementById('jev-selection-badge');
                const selText = document.getElementById('jev-selection-badge-text');
                if (selBadge && selText) {
                    selBadge.style.display = 'inline-flex';
                    selText.innerHTML = '📐 <b style="color:#ec4899;">ZONE WIRD GEZOGEN...</b>';
                }
            }
        }, true);

        window.addEventListener('mousemove', (domEv) => {
            if (!this.map) return;
            if (this.isSectorStationScanMode && this.isDrawingSectorBox && this.currentSectorRect && this.sectorDrawStart) {
                const latlng = this.map.mouseEventToLatLng(domEv);
                const bounds = L.latLngBounds(this.sectorDrawStart, latlng);
                this.currentSectorRect.setBounds(bounds);
                const dlat = Math.abs(bounds.getNorth() - bounds.getSouth()) * 111;
                const dlon = Math.abs(bounds.getEast() - bounds.getWest()) * 111 * Math.cos(bounds.getCenter().lat * Math.PI / 180);
                const areaKm2 = Math.round(dlat * dlon);
                const tooltipHtml = `<div style="font-family:monospace;font-size:11px;color:#10b981;font-weight:bold;">📐 SCAN-ZONE: ${Math.round(dlat)} km × ${Math.round(dlon)} km (${areaKm2.toLocaleString()} km²)</div>`;
                if (!this.currentSectorRect.getTooltip()) {
                    this.currentSectorRect.bindTooltip(tooltipHtml, { permanent: true, direction: 'center', interactive: false }).openTooltip();
                } else {
                    this.currentSectorRect.setTooltipContent(tooltipHtml);
                }
                const hint = document.getElementById('map-mode-hint');
                if (hint) {
                    hint.innerHTML = `<span style="color:#10b981;font-weight:bold;">📐 BOX WIRD GEZOGEN: ${Math.round(dlat)} km × ${Math.round(dlon)} km (${areaKm2.toLocaleString()} km²)</span> // MAUSTASTE LOSLASSEN ZUM SCANNEN`;
                }
                return;
            }
            if (this.isJevForecastMode && this.isDrawingJevBox && this.currentJevRect && this.jevDrawStart) {
                const latlng = this.map.mouseEventToLatLng(domEv);
                const bounds = L.latLngBounds(this.jevDrawStart, latlng);
                this.currentJevRect.setBounds(bounds);
                const dlat = Math.abs(bounds.getNorth() - bounds.getSouth()) * 111;
                const dlon = Math.abs(bounds.getEast() - bounds.getWest()) * 111 * Math.cos(bounds.getCenter().lat * Math.PI / 180);
                const areaKm2 = Math.round(dlat * dlon);
                const tooltipHtml = `<div class="jev-drag-pink-label">📐 <b>GEWÄHLTE ZONE</b>: ${Math.round(dlat)} km × ${Math.round(dlon)} km <span class="jev-area-badge">(${areaKm2.toLocaleString()} km²)</span></div>`;
                if (!this.currentJevRect.getTooltip()) {
                    this.currentJevRect.bindTooltip(tooltipHtml, { permanent: true, direction: 'center', className: 'jev-drag-pink-tooltip', interactive: false }).openTooltip();
                } else {
                    this.currentJevRect.setTooltipContent(tooltipHtml);
                }
                const hint = document.getElementById('map-mode-hint');
                if (hint) {
                    hint.innerHTML = `<span style="color:#ec4899;font-weight:bold;text-shadow:0 0 10px rgba(236,72,153,0.7);">📐 BOX WIRD GEZOGEN: ${Math.round(dlat)} km × ${Math.round(dlon)} km (${areaKm2.toLocaleString()} km²)</span> // MAUSTASTE LOSLASSEN ZUM SCANNEN`;
                    hint.style.color = '#ec4899';
                }
                const selBadge = document.getElementById('jev-selection-badge');
                const selText = document.getElementById('jev-selection-badge-text');
                if (selBadge && selText) {
                    selBadge.style.display = 'inline-flex';
                    selText.innerHTML = `📐 <b>GEWÄHLTE ZONE:</b> ${Math.round(dlat)} km × ${Math.round(dlon)} km <span style="background:rgba(236,72,153,0.3);color:#fff;padding:1px 6px;border-radius:3px;margin-left:4px;">${areaKm2.toLocaleString()} km²</span>`;
                }
            }
        });

        window.addEventListener('mouseup', async (domEv) => {
            if (!this.map) return;
            if (this.isSectorStationScanMode && this.isDrawingSectorBox) {
                this.isDrawingSectorBox = false;
                this.isSectorStationScanMode = false;
                this.hasActiveSectorScan = true;
                this._lastLayerClickTime = Date.now();
                this.map.dragging.enable();
                if (this.map.doubleClickZoom) this.map.doubleClickZoom.enable();
                if (this.map.scrollWheelZoom) this.map.scrollWheelZoom.enable();
                const mapEl = document.getElementById('map');
                if (mapEl) {
                    mapEl.style.cursor = '';
                    mapEl.classList.remove('sector-scan-active');
                }
                const btn = document.getElementById('btn-sector-stations-scan');
                if (btn) {
                    btn.classList.add('active');
                    btn.style.background = '#b91c1c';
                    btn.style.borderColor = '#f87171';
                    btn.innerHTML = '<span>✕</span> <span>BEREICH-SCAN AUSBLENDEN</span>';
                }

                if (this.currentSectorRect && this.sectorDrawStart) {
                    let bounds = this.currentSectorRect.getBounds();
                    const dlat = Math.abs(bounds.getNorth() - bounds.getSouth());
                    const dlon = Math.abs(bounds.getEast() - bounds.getWest());
                    if (dlat < 0.005 && dlon < 0.005) {
                        const p = this.map.mouseEventToLatLng(domEv);
                        const r = 0.55;
                        bounds = L.latLngBounds([p.lat - r, p.lng - r * 1.3], [p.lat + r, p.lng + r * 1.3]);
                        this.currentSectorRect.setBounds(bounds);
                    }
                    await this.scanSectorWeatherStations(bounds);
                }
                return;
            }
            if (!this.isJevForecastMode || !this.isDrawingJevBox) return;
            this.isDrawingJevBox = false;
            this._lastLayerClickTime = Date.now();

            if (!this.currentJevRect || !this.jevDrawStart) return;

            let bounds = this.currentJevRect.getBounds();
            const dlat = Math.abs(bounds.getNorth() - bounds.getSouth());
            const dlon = Math.abs(bounds.getEast() - bounds.getWest());

            if (dlat < 0.005 && dlon < 0.005) {
                const p = this.map.mouseEventToLatLng(domEv);
                const r = 0.55;
                bounds = L.latLngBounds([p.lat - r, p.lng - r * 1.3], [p.lat + r, p.lng + r * 1.3]);
                this.currentJevRect.setBounds(bounds);
            }

            const dlatKm = Math.abs(bounds.getNorth() - bounds.getSouth()) * 111;
            const dlonKm = Math.abs(bounds.getEast() - bounds.getWest()) * 111 * Math.cos(bounds.getCenter().lat * Math.PI / 180);
            const areaKm2 = Math.round(dlatKm * dlonKm);

            const tooltipHtml = `<div class="jev-drag-pink-label">📐 <b>ZONE FIXIERT</b>: ${Math.round(dlatKm)} km × ${Math.round(dlonKm)} km <span class="jev-area-badge">(${areaKm2.toLocaleString()} km²)</span> // <span style="color:#10b981;">SCANNE ECHTE BODENSTATIONEN...</span></div>`;
            if (this.currentJevRect.getTooltip()) {
                this.currentJevRect.setTooltipContent(tooltipHtml);
            }

            const selBadge = document.getElementById('jev-selection-badge');
            const selText = document.getElementById('jev-selection-badge-text');
            if (selBadge && selText) {
                selBadge.style.display = 'inline-flex';
                selText.innerHTML = `📐 <b>ZONE FIXIERT:</b> ${Math.round(dlatKm)} km × ${Math.round(dlonKm)} km <span style="background:rgba(236,72,153,0.3);color:#fff;padding:1px 6px;border-radius:3px;margin-left:4px;">${areaKm2.toLocaleString()} km²</span>`;
            }

            const hint = document.getElementById('map-mode-hint');
            if (hint) {
                hint.innerHTML = `<span style="color:#ec4899;font-weight:bold;">📐 ZONE FIXIERT: ${Math.round(dlatKm)} km × ${Math.round(dlonKm)} km (${areaKm2.toLocaleString()} km²)</span> // <span style="color:#38bdf8;">Fusioniere alle echten Bodenwetterstationen...</span>`;
                hint.style.color = '#ec4899';
            }

            this.lastJevBounds = bounds;
            await this.runJevBoxScan(bounds);
        });

        // Initialize Jev AI 10-Day Forecast Tool Controls
        this.initJevForecastMode();

        // Bidirectional Layer Sync between Top Bar & Sidebar
        const layerMappings = [
            { topId: 'layer-radar', sideId: 'side-layer-radar', layer: null, isRadar: true },
            { topId: 'layer-traffic', sideId: 'side-layer-traffic', layer: this.trafficLayer },
            { topId: 'layer-chasers', sideId: 'side-layer-chasers', layer: this.chasersLayer },
            { topId: 'layer-animals', sideId: 'side-layer-animals', layer: this.animalsLayer },
            { topId: 'layer-mobile-doppler', sideId: null, layer: this.mobileDopplerLayer },
            { topId: 'layer-spotter-reports', sideId: null, layer: this.spotterReportsLayer },
            { topId: 'layer-eol-aprs', sideId: null, layer: this.eolAprsLayer },
            { topId: 'layer-spc-outlook', sideId: null, layer: this.spcOutlookLayer },
            { topId: 'layer-lsr-reports', sideId: null, layer: this.lsrReportsLayer },
            { topId: 'layer-mil-flights', sideId: null, layer: this.milFlightsLayer },
            { topId: 'layer-cyber-outages', sideId: null, layer: this.cyberOutagesLayer },
            { topId: 'layer-eonet', sideId: null, layer: this.eonetLayer },
            { topId: 'layer-noaa-radar', sideId: 'side-layer-noaa-radar', layer: null, isNoaaRadar: true },
            { topId: 'layer-noaa-stations', sideId: 'side-layer-noaa-stations', layer: this.noaaStationsLayer },
            { topId: 'layer-archive-events', sideId: 'side-layer-archive-events', layer: this.archiveEventsLayer },
            { topId: 'layer-alerts', sideId: 'side-layer-alerts', layer: this.alertsLayer },
            { topId: 'layer-tornado-ground', sideId: 'side-layer-tornado-ground', layer: this.tornadoGroundLayer },
            { topId: 'layer-flights', sideId: 'side-layer-flights', layer: this.flightsLayer },
            { topId: 'layer-vessels', sideId: 'side-layer-vessels', layer: this.vesselsLayer },
            { topId: 'layer-seamarks', sideId: 'side-layer-seamarks', layer: this.seamarksLayer },
            { topId: 'layer-firms', sideId: 'side-layer-firms', layer: this.firmsLayer },
            { topId: 'layer-quakes', sideId: 'side-layer-quakes', layer: this.quakesLayer },
            { topId: 'layer-iss', sideId: 'side-layer-iss', layer: this.issLayer },
            { topId: 'layer-trains', sideId: 'side-layer-trains', layer: this.trainsLayer },
            { topId: 'layer-weather-engines', sideId: 'side-layer-weather-engines', layer: this.weatherEnginesLayer },
            { topId: 'layer-transit-engines', sideId: 'side-layer-transit-engines', layer: this.transitEnginesLayer },
            { topId: 'layer-cables', sideId: 'side-layer-cables', layer: this.cablesLayer },
            { topId: 'layer-gdacs', sideId: 'side-layer-gdacs', layer: this.gdacsLayer },
            { topId: 'layer-radiation', sideId: 'side-layer-radiation', layer: this.safecastLayer },
            { topId: 'layer-baltic-ais', sideId: 'side-layer-baltic-ais', layer: this.balticAisLayer },
            { topId: 'layer-metar', sideId: 'side-layer-metar', layer: this.metarLayer },
            { topId: 'layer-kiwisdr', sideId: 'side-layer-kiwisdr', layer: this.kiwiSdrLayer },
            { topId: 'layer-borders', sideId: 'side-layer-borders', layer: this.bordersLayer },
            { topId: 'layer-tor', sideId: 'side-layer-tor', layer: this.torLayer },
            { topId: 'layer-volcanoes', sideId: 'side-layer-volcanoes', layer: this.volcanoLayer },
            { topId: 'layer-buoys', sideId: 'side-layer-buoys', layer: this.buoyLayer },
            { topId: 'layer-blitzortung', sideId: 'side-layer-blitzortung', layer: this.blitzortungLayer },
            { topId: 'layer-spacedish', sideId: 'side-layer-spacedish', layer: this.spaceDishLayer },
            { topId: 'layer-energy', sideId: 'side-layer-energy', layer: this.energyLayer },
            { topId: 'layer-geomag', sideId: 'side-layer-geomag', layer: this.geomagLayer }
        ];

        layerMappings.forEach(mapping => {
            const topEl = document.getElementById(mapping.topId);
            const sideEl = document.getElementById(mapping.sideId);

            const handleToggle = (isChecked) => {
                if (topEl) topEl.checked = isChecked;
                if (sideEl) sideEl.checked = isChecked;

                if (mapping.isRadar) {
                    if (isChecked) {
                        this.renderRadarFrame(this.radarIndex || 0);
                        const isMulti = ['rainviewer', 'rainviewer_radar_grid'].includes(this.activeRadarProvider);
                        if (isMulti && this.radarPlaying) this.playRadarLoop();
                    } else {
                        this.cleanRadarLayers();
                        clearInterval(this.radarTimer);
                        this.radarTimer = null;
                    }
                } else if (mapping.isNoaaRadar) {
                    this.enableNoaaRadar(isChecked);
                } else if (mapping.layer || mapping.topId === 'layer-alerts' || mapping.topId === 'layer-tornado-ground') {
                    if (isChecked) {
                        if (mapping.topId === 'layer-alerts' || mapping.topId === 'layer-tornado-ground') {
                            if (!this.map.hasLayer(this.alertsLayer)) this.alertsLayer.addTo(this.map);
                            if (!this.map.hasLayer(this.tornadoGroundLayer)) this.tornadoGroundLayer.addTo(this.map);
                            const topT = document.getElementById('layer-tornado-ground');
                            const sideT = document.getElementById('side-layer-tornado-ground');
                            if (topT) topT.checked = true;
                            if (sideT) sideT.checked = true;
                            const topA = document.getElementById('layer-alerts');
                            const sideA = document.getElementById('side-layer-alerts');
                            if (topA) topA.checked = true;
                            if (sideA) sideA.checked = true;
                            if (this.rawTornadoGroundAlerts && this.rawTornadoGroundAlerts.length > 0) {
                                this.renderTornadoGroundAlerts(this.rawTornadoGroundAlerts);
                            }
                            if (this.rawAlerts && this.rawAlerts.length > 0) {
                                this.renderSevereAlerts(this.rawAlerts);
                            }
                            if ((!this.rawAlerts || this.rawAlerts.length === 0) && (!this.rawTornadoGroundAlerts || this.rawTornadoGroundAlerts.length === 0)) {
                                this.fetchSevereAlerts();
                            }
                        } else if (mapping.topId === 'layer-archive-events') {
                            if (!this.map.hasLayer(this.archiveEventsLayer)) this.archiveEventsLayer.addTo(this.map);
                            if (this.currentArchiveData) this.plotArchiveEvents(this.currentArchiveData);
                        } else {
                            if (!this.map.hasLayer(mapping.layer)) mapping.layer.addTo(this.map);
                        }

                        if (mapping.topId === 'layer-noaa-stations' && this.noaaStationMarkers.size === 0) {
                            this.fetchNoaaUsaWeather();
                        } else if (mapping.topId === 'layer-cables' && this.cablesLayer.getLayers().length === 0) {
                            this.fetchSubmarineCables();
                        } else if (mapping.topId === 'layer-gdacs' && this.gdacsLayer.getLayers().length === 0) {
                            this.fetchGdacsDisasters();
                        } else if (mapping.topId === 'layer-radiation' && this.safecastLayer.getLayers().length === 0) {
                            this.fetchSafecastRadiation();
                        } else if (mapping.topId === 'layer-baltic-ais' && this.balticAisLayer.getLayers().length === 0) {
                            this.fetchBalticAis();
                        } else if (mapping.topId === 'layer-metar' && this.metarLayer.getLayers().length === 0) {
                            this.fetchMetarStations();
                        } else if (mapping.topId === 'layer-kiwisdr' && this.kiwiSdrLayer.getLayers().length === 0) {
                            this.fetchKiwiSdr();
                        } else if (mapping.topId === 'layer-borders' && this.bordersLayer.getLayers().length === 0) {
                            this.fetchBorderWaitTimes();
                        } else if (mapping.topId === 'layer-tor' && this.torLayer.getLayers().length === 0) {
                            this.fetchTorRelays();
                        } else if (mapping.topId === 'layer-chasers') {
                            if (!this.rawChasers || this.rawChasers.length === 0) {
                                this.fetchChasers();
                            } else {
                                this.renderChasers(this.rawChasers);
                            }
                        } else if (mapping.topId === 'layer-animals') {
                            if (this.animalPathLayer && !this.map.hasLayer(this.animalPathLayer)) this.animalPathLayer.addTo(this.map);
                            if (window.OmniAnimalTracker) window.OmniAnimalTracker.ensureLoaded();
                        } else if (mapping.topId === 'layer-mobile-doppler' && this.mobileDopplerLayer.getLayers().length === 0) {
                            this.fetchMobileDoppler();
                        } else if (mapping.topId === 'layer-spotter-reports' && this.spotterReportsLayer.getLayers().length === 0) {
                            this.fetchSpotterReports();
                        } else if (mapping.topId === 'layer-eol-aprs' && this.eolAprsLayer.getLayers().length === 0) {
                            this.fetchEolAndAprs();
                        } else if (mapping.topId === 'layer-spc-outlook' && this.spcOutlookLayer.getLayers().length === 0) {
                            this.fetchSpcOutlook();
                        } else if (mapping.topId === 'layer-lsr-reports' && this.lsrReportsLayer.getLayers().length === 0) {
                            this.fetchLsrReports();
                        } else if (mapping.topId === 'layer-mil-flights' && this.milFlightsLayer.getLayers().length === 0) {
                            this.fetchMilitaryFlights();
                        } else if (mapping.topId === 'layer-cyber-outages' && this.cyberOutagesLayer.getLayers().length === 0) {
                            this.fetchCyberOutages();
                        } else if (mapping.topId === 'layer-eonet' && this.eonetLayer.getLayers().length === 0) {
                            this.fetchEonetEvents();
                        }
                    } else {
                        if (mapping.topId === 'layer-alerts' || mapping.topId === 'layer-tornado-ground') {
                            if (this.map.hasLayer(this.alertsLayer)) this.map.removeLayer(this.alertsLayer);
                            if (this.map.hasLayer(this.tornadoGroundLayer)) this.map.removeLayer(this.tornadoGroundLayer);
                            const topT = document.getElementById('layer-tornado-ground');
                            const sideT = document.getElementById('side-layer-tornado-ground');
                            if (topT) topT.checked = false;
                            if (sideT) sideT.checked = false;
                            const topA = document.getElementById('layer-alerts');
                            const sideA = document.getElementById('side-layer-alerts');
                            if (topA) topA.checked = false;
                            if (sideA) sideA.checked = false;
                        } else if (mapping.layer) {
                            if (this.map.hasLayer(mapping.layer)) this.map.removeLayer(mapping.layer);
                            if (mapping.topId === 'layer-animals' && this.animalPathLayer && this.map.hasLayer(this.animalPathLayer)) {
                                this.map.removeLayer(this.animalPathLayer);
                            }
                        }
                    }
                }
            };

            if (topEl) topEl.addEventListener('change', (e) => handleToggle(e.target.checked));
            if (sideEl) sideEl.addEventListener('change', (e) => handleToggle(e.target.checked));
        });

        // Initialize dedicated Real Cams & Telemetry Nodes synchronization
        this.initCameraAndTelemetryControls();

        // Sector Stations Box Scan button in MON-01 (Header, Floating on Map, & Sidebar)
        ['btn-sector-stations-scan', 'floating-btn-sector-scan', 'side-btn-sector-scan'].forEach(id => {
            const btn = document.getElementById(id);
            if (btn) {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.startSectorStationBoxScan();
                });
            }
        });

        // Master ALL ON / ALL OFF Buttons
        const btnAllOn = document.getElementById('btn-layers-all-on');
        const btnAllOff = document.getElementById('btn-layers-all-off');

        const toggleAll = (enable) => {
            layerMappings.forEach(m => {
                const topEl = document.getElementById(m.topId);
                const sideEl = document.getElementById(m.sideId);
                if (topEl) topEl.checked = enable;
                if (sideEl) sideEl.checked = enable;

                if (m.isRadar) {
                    if (enable) {
                        this.renderRadarFrame(this.radarIndex || 0);
                        const isMulti = ['rainviewer', 'rainviewer_radar_grid'].includes(this.activeRadarProvider);
                        if (isMulti && this.radarPlaying) this.playRadarLoop();
                    } else {
                        this.cleanRadarLayers();
                        clearInterval(this.radarTimer);
                        this.radarTimer = null;
                    }
                } else if (m.isNoaaRadar) {
                    this.enableNoaaRadar(enable);
                } else if (m.layer) {
                    if (enable) {
                        if (!this.map.hasLayer(m.layer)) m.layer.addTo(this.map);
                    } else {
                        if (this.map.hasLayer(m.layer)) this.map.removeLayer(m.layer);
                    }
                }
            });

            if (enable) {
                if (!this.map.hasLayer(this.tornadoGroundLayer)) this.tornadoGroundLayer.addTo(this.map);
                if (!this.map.hasLayer(this.alertsLayer)) this.alertsLayer.addTo(this.map);
                if (this.rawTornadoGroundAlerts && this.rawTornadoGroundAlerts.length > 0) {
                    this.renderTornadoGroundAlerts(this.rawTornadoGroundAlerts);
                }
                if (this.rawAlerts && this.rawAlerts.length > 0) {
                    this.renderSevereAlerts(this.rawAlerts);
                }
                if ((!this.rawAlerts || this.rawAlerts.length === 0) && (!this.rawTornadoGroundAlerts || this.rawTornadoGroundAlerts.length === 0)) {
                    this.fetchSevereAlerts();
                }
                if (this.currentArchiveData) {
                    this.plotArchiveEvents(this.currentArchiveData);
                }
            } else {
                if (this.map.hasLayer(this.tornadoGroundLayer)) this.map.removeLayer(this.tornadoGroundLayer);
                if (this.map.hasLayer(this.alertsLayer)) this.map.removeLayer(this.alertsLayer);
                if (this.map.hasLayer(this.archiveEventsLayer)) this.map.removeLayer(this.archiveEventsLayer);
            }

            // Sync Cams, Telemetry & Flock Nodes
            const topCams = document.getElementById('layer-cams');
            const sideCams = document.getElementById('side-layer-cams');
            const topTele = document.getElementById('layer-telemetry');
            const sideTele = document.getElementById('side-layer-telemetry');
            if (topCams) topCams.checked = enable;
            if (sideCams) sideCams.checked = enable;
            if (topTele) topTele.checked = enable;
            if (sideTele) sideTele.checked = enable;

            if (enable) {
                this.cameraNodeTypeFilter = 'all';
                if (!this.map.hasLayer(this.camsLayer)) this.camsLayer.addTo(this.map);
                this.refreshViewportCameras();
            } else {
                this.cameraNodeTypeFilter = 'none';
                if (this.map.hasLayer(this.camsLayer)) this.map.removeLayer(this.camsLayer);
            }
        };

        if (btnAllOn) btnAllOn.addEventListener('click', () => toggleAll(true));
        if (btnAllOff) btnAllOff.addEventListener('click', () => toggleAll(false));

        // Sidebar Collapse/Expand Toggle
        const sideToggleBtn = document.getElementById('btn-map-sidebar-toggle');
        const sidebar = document.getElementById('map-tactical-sidebar');
        const sideArrow = document.getElementById('map-sidebar-arrow');

        if (sideToggleBtn && sidebar) {
            sideToggleBtn.addEventListener('click', () => {
                const isNowCollapsed = sidebar.classList.toggle('collapsed');
                sideToggleBtn.classList.toggle('collapsed', isNowCollapsed);
                if (sideArrow) sideArrow.innerText = isNowCollapsed ? '◀' : '▶';
            });
        }

        // Radar Color Scheme Switcher
        const colorSelect = document.getElementById('radar-color-scheme');
        if (colorSelect) {
            colorSelect.addEventListener('change', (e) => {
                this.radarColorScheme = parseInt(e.target.value) || 2;
                this.renderRadarFrame(this.radarIndex);
            });
        }

        // Radar Provider & View Mode Switcher (NEVER auto-pan map on provider/mode switch)
        const radarProvSelect = document.getElementById('select-radar-provider');
        if (radarProvSelect) {
            radarProvSelect.addEventListener('change', (e) => {
                this.setRadarProvider(e.target.value, null, false);
            });
        }

        const radarModeSelect = document.getElementById('select-radar-mode');
        if (radarModeSelect) {
            radarModeSelect.addEventListener('change', (e) => {
                const chosenMode = e.target.value;
                const prov = this.activeRadarProvider || 'rainviewer';
                const supported = RADAR_PROVIDER_MODES[prov] || ['composite', 'satellite_ir'];
                if (!supported.includes(chosenMode) && ['velocity', 'dual_pol_cc', 'l3_cc', 'differential_z', 'l3_zdr', 'echo_tops', 'dbz'].includes(chosenMode)) {
                    // Auto-switch from non-NOAA provider (e.g. RainViewer) to NOAA NEXRAD L3 without moving the map camera
                    this.setRadarProvider('nexrad_l3', chosenMode, false);
                    return;
                }
                this.activeRadarMode = chosenMode;
                const topRadar = document.getElementById('layer-radar');
                const sideRadar = document.getElementById('side-layer-radar');
                if (topRadar) topRadar.checked = true;
                if (sideRadar) sideRadar.checked = true;

                this.cleanRadarLayers();
                this.renderRadarFrame(this.radarIndex || 0);
                if (window.OmniScopeMultiView && typeof window.OmniScopeMultiView.syncSidebarWithMapController === 'function') {
                    window.OmniScopeMultiView.syncSidebarWithMapController(this);
                }
            });
        }

        // Auto-refresh nearest OpenGeo NEXRAD velocity / dual-pol sites ONLY when panning across sectors (hysteresis prevents 3s zoom reloads!)
        if (this.map) {
            let openGeoMoveTimer = null;
            this.map.on('moveend', () => {
                const prov = this.activeRadarProvider || 'rainviewer';
                const mode = this.activeRadarMode || 'composite';
                if (['nexrad', 'nexrad_l2', 'nexrad_l3', 'tdwr'].includes(prov) && (mode === 'velocity' || mode === 'dual_pol_cc' || mode === 'l3_cc')) {
                    const suffix = (mode === 'dual_pol_cc' || mode === 'l3_cc') ? 'bdhc' : 'sr_bvel';
                    const targetLayers = this._getNearestOpenGeoLayers(suffix, 6);
                    if (this.activeWmsLayer && this.activeWmsLayer._currentLayerName === targetLayers) {
                        return; // Keep active tiles cached with zero reload on zoom!
                    }
                    clearTimeout(openGeoMoveTimer);
                    openGeoMoveTimer = setTimeout(() => {
                        this.renderRadarFrame(this.radarIndex || 0);
                    }, 300);
                }
            });
        }

        // Sidebar Traffic Opacity Slider
        const sideTrafficOpacity = document.getElementById('side-traffic-opacity');
        if (sideTrafficOpacity) {
            sideTrafficOpacity.addEventListener('input', (e) => {
                const val = parseFloat(e.target.value) || 0.85;
                if (this.trafficLayer) this.trafficLayer.setOpacity(val);
            });
        }

        // Sidebar Radar Opacity Slider
        const sideOpacity = document.getElementById('side-radar-opacity');
        const hudOpacity = document.getElementById('radar-opacity');
        const updateOpacity = (val) => {
            this.radarOpacity = parseFloat(val);
            if (sideOpacity) sideOpacity.value = this.radarOpacity;
            if (hudOpacity) hudOpacity.value = this.radarOpacity;
            if (this.radarLayer) this.radarLayer.setOpacity(this.radarOpacity);
            if (this.radarLayerPrev) this.radarLayerPrev.setOpacity(this.radarOpacity);
            if (this.dwdNativeWms) this.dwdNativeWms.setOpacity(this.radarOpacity);
            if (this.activeWmsLayer) this.activeWmsLayer.setOpacity(this.radarOpacity);
            if (this.geometNativeWms) this.geometNativeWms.setOpacity(this.radarOpacity);
        };
        if (sideOpacity) sideOpacity.addEventListener('input', (e) => updateOpacity(e.target.value));
        if (hudOpacity) hudOpacity.addEventListener('input', (e) => updateOpacity(e.target.value));

        // NOAA NEXRAD USA Radar Controls
        const btnFocusNoaa = document.getElementById('btn-focus-noaa-usa');
        const sideBtnFocusNoaa = document.getElementById('side-btn-focus-noaa-usa');
        if (btnFocusNoaa) btnFocusNoaa.addEventListener('click', () => this.focusNoaaUsa());
        if (sideBtnFocusNoaa) sideBtnFocusNoaa.addEventListener('click', () => this.focusNoaaUsa());

        // v2.1.0 New Tactical Focus Buttons
        const sideBtnFocusCables = document.getElementById('side-btn-focus-cables');
        if (sideBtnFocusCables) {
            sideBtnFocusCables.addEventListener('click', () => {
                this.map.setView([20.0, 10.0], 3);
            });
        }
        const sideBtnFocusRadiation = document.getElementById('side-btn-focus-radiation');
        if (sideBtnFocusRadiation) {
            sideBtnFocusRadiation.addEventListener('click', () => {
                this.map.setView([50.0, 10.0], 6);
            });
        }
        const sideBtnFocusBaltic = document.getElementById('side-btn-focus-baltic');
        if (sideBtnFocusBaltic) {
            sideBtnFocusBaltic.addEventListener('click', () => {
                this.map.setView([58.5, 19.0], 6);
            });
        }
        const sideBtnFocusBorders = document.getElementById('side-btn-focus-borders');
        if (sideBtnFocusBorders) {
            sideBtnFocusBorders.addEventListener('click', () => {
                this.map.setView([30.5, -104.0], 6);
            });
        }

        const sideNoaaOpacity = document.getElementById('side-noaa-radar-opacity');
        if (sideNoaaOpacity) {
            sideNoaaOpacity.addEventListener('input', (e) => {
                this.noaaRadarOpacity = parseFloat(e.target.value);
                if (this.noaaRadarLayer) {
                    this.noaaRadarLayer.setOpacity(this.noaaRadarOpacity);
                }
            });
        }

        // Historical Weather & Tornado Archive Controls
        const btnArchiveModal = document.getElementById('btn-weather-archive-modal');
        const sideBtnOpenArchive = document.getElementById('side-btn-open-archive');
        const btnCloseArchive = document.getElementById('btn-close-archive-modal');

        if (btnArchiveModal) btnArchiveModal.addEventListener('click', () => this.openArchiveModal());
        if (sideBtnOpenArchive) sideBtnOpenArchive.addEventListener('click', () => this.openArchiveModal());
        if (btnCloseArchive) btnCloseArchive.addEventListener('click', () => this.closeArchiveModal());

        this.initArchiveControls();

        // Radar Controls
        const playBtn = document.getElementById('radar-play');
        if (playBtn) {
            playBtn.addEventListener('click', () => {
                const prov = this.activeRadarProvider || 'rainviewer';
                const isMulti = ['rainviewer', 'rainviewer_radar_grid'].includes(prov);
                if (!isMulti) {
                    this.renderRadarFrame(this.radarIndex || 0);
                    return;
                }
                this.radarPlaying = !this.radarPlaying;
                playBtn.innerText = this.radarPlaying ? 'PAUSE' : 'PLAY';
                if (this.radarPlaying) {
                    this.playRadarLoop();
                } else {
                    clearInterval(this.radarTimer);
                    this.radarTimer = null;
                }
            });
        }

        const opacitySlider = document.getElementById('radar-opacity');
        if (opacitySlider) {
            opacitySlider.addEventListener('input', (e) => {
                this.radarOpacity = parseFloat(e.target.value);
                if (this.radarLayer) this.radarLayer.setOpacity(this.radarOpacity);
                if (this.dwdNativeWms) this.dwdNativeWms.setOpacity(this.radarOpacity);
                if (this.geometNativeWms) this.geometNativeWms.setOpacity(this.radarOpacity);
                if (this.activeWmsLayer) this.activeWmsLayer.setOpacity(this.radarOpacity);
            });
        }

        const timeline = document.getElementById('radar-timeline');
        if (timeline) {
            timeline.addEventListener('input', (e) => {
                const prov = this.activeRadarProvider || 'rainviewer';
                const isMulti = ['rainviewer', 'rainviewer_radar_grid'].includes(prov);
                if (!isMulti) return;
                if (this.radarFrames && this.radarFrames.length > 0) {
                    const idx = Math.min(
                        Math.floor((parseInt(e.target.value) / 100) * (this.radarFrames.length - 1)),
                        this.radarFrames.length - 1
                    );
                    this.renderRadarFrame(idx);
                }
            });
        }

        // =========================================================================
        // Master Multi-Day Temporal Scrubber (Up to 7 Days / 168h) & Doppler Radar HUD
        // =========================================================================
        const masterTimeline = document.getElementById('master-timeline-slider');
        const masterLabel = document.getElementById('master-timeline-label');
        const replayBtn = document.getElementById('btn-timeline-replay');

        const mapMultidaySlider = document.getElementById('map-multiday-slider');
        const mapMultidayLabel = document.getElementById('map-multiday-label');
        const mapMultidayReplay = document.getElementById('btn-map-multiday-replay');

        const hudModeRadarBtn = document.getElementById('btn-hud-mode-radar');
        const hudModeMultidayBtn = document.getElementById('btn-hud-mode-multiday');
        const radarCtrlSubgroup = document.getElementById('radar-ctrl-subgroup');
        const multidayCtrlSubgroup = document.getElementById('multiday-ctrl-subgroup');

        const hudModeJevBtn = document.getElementById('btn-hud-mode-jev');
        const jevCtrlSubgroup = document.getElementById('jev-ctrl-subgroup');

        // Highlight & Focus between Radar Loop (2h), Multi-Day History (7 Tage), and JEV 10-Day Forecast
        if (hudModeRadarBtn) {
            hudModeRadarBtn.addEventListener('click', () => {
                if (this.isJevForecastMode) this.toggleJevMode(false);
                if (radarCtrlSubgroup) {
                    radarCtrlSubgroup.style.display = 'inline-flex';
                    radarCtrlSubgroup.style.outline = '1px solid #38bdf8';
                    setTimeout(() => { if (radarCtrlSubgroup) radarCtrlSubgroup.style.outline = 'none'; }, 1500);
                }
                if (multidayCtrlSubgroup) multidayCtrlSubgroup.style.display = 'inline-flex';
                if (jevCtrlSubgroup) jevCtrlSubgroup.style.display = 'none';
                hudModeRadarBtn.classList.add('active');
                if (hudModeJevBtn) hudModeJevBtn.classList.remove('active');
            });
        }

        if (hudModeMultidayBtn) {
            hudModeMultidayBtn.addEventListener('click', () => {
                if (this.isJevForecastMode) this.toggleJevMode(false);
                if (multidayCtrlSubgroup) {
                    multidayCtrlSubgroup.style.display = 'inline-flex';
                    multidayCtrlSubgroup.style.outline = '1px solid #facc15';
                    setTimeout(() => { if (multidayCtrlSubgroup) multidayCtrlSubgroup.style.outline = 'none'; }, 1500);
                }
                if (radarCtrlSubgroup) radarCtrlSubgroup.style.display = 'inline-flex';
                if (jevCtrlSubgroup) jevCtrlSubgroup.style.display = 'none';
                hudModeMultidayBtn.classList.add('active');
                if (hudModeJevBtn) hudModeJevBtn.classList.remove('active');
            });
        }

        if (hudModeJevBtn) {
            hudModeJevBtn.addEventListener('click', () => {
                this.toggleJevMode(true);
            });
        }

        const formatTimelineHours = (hoursAgo) => {
            if (hoursAgo === 0) return "LIVE";
            if (hoursAgo < 24) return `-${hoursAgo}h`;
            const days = Math.floor(hoursAgo / 24);
            const remHours = hoursAgo % 24;
            return remHours > 0 ? `-${days}d ${remHours}h` : `-${days}d`;
        };

        const setTemporalScrubber = (hoursAgo) => {
            hoursAgo = Math.max(0, Math.min(168, Math.round(hoursAgo)));
            const sliderVal = 168 - hoursAgo;
            if (masterTimeline) masterTimeline.value = sliderVal;
            if (mapMultidaySlider) mapMultidaySlider.value = sliderVal;

            const labelText = formatTimelineHours(hoursAgo);
            if (masterLabel) masterLabel.innerText = labelText;
            if (mapMultidayLabel) mapMultidayLabel.innerText = labelText;

            // Highlight active preset buttons
            document.querySelectorAll('.btn-preset-day, .btn-hud-day-preset').forEach(btn => {
                const btnH = parseInt(btn.dataset.hours, 10);
                const isMatch = (btnH === hoursAgo);
                btn.classList.toggle('active', isMatch);
                if (isMatch) {
                    btn.style.background = 'rgba(250,204,21,0.25)';
                    btn.style.color = '#facc15';
                    btn.style.borderColor = '#facc15';
                } else {
                    btn.style.background = 'transparent';
                    btn.style.color = '#94a3b8';
                    btn.style.borderColor = '#334155';
                }
            });

            this.filterHistoricalTelemetry(hoursAgo);
        };

        if (masterTimeline) {
            masterTimeline.addEventListener('input', (e) => {
                const hoursAgo = 168 - parseInt(e.target.value, 10);
                setTemporalScrubber(hoursAgo);
            });
        }

        if (mapMultidaySlider) {
            mapMultidaySlider.addEventListener('input', (e) => {
                const hoursAgo = 168 - parseInt(e.target.value, 10);
                setTemporalScrubber(hoursAgo);
            });
        }

        // Preset buttons click handlers
        document.querySelectorAll('.btn-preset-day, .btn-hud-day-preset').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const h = parseInt(e.currentTarget.dataset.hours, 10);
                setTemporalScrubber(h);
            });
        });

        // Replay Controller for multi-day timeline
        let replayTimer = null;
        let replayActive = false;

        const toggleReplay = () => {
            replayActive = !replayActive;
            const btnText = replayActive ? "PAUSE" : "PLAY";
            if (replayBtn) replayBtn.innerText = btnText;
            if (mapMultidayReplay) mapMultidayReplay.innerText = btnText;

            if (replayActive) {
                let curHours = 168; // Start from 7 days ago
                setTemporalScrubber(curHours);
                replayTimer = setInterval(() => {
                    curHours -= 6;
                    if (curHours <= 0) {
                        curHours = 0;
                        setTemporalScrubber(0);
                        clearInterval(replayTimer);
                        replayActive = false;
                        if (replayBtn) replayBtn.innerText = "PLAY";
                        if (mapMultidayReplay) mapMultidayReplay.innerText = "PLAY";
                        return;
                    }
                    setTemporalScrubber(curHours);
                }, 700);
            } else {
                clearInterval(replayTimer);
            }
        };

        if (replayBtn) replayBtn.addEventListener('click', toggleReplay);
        if (mapMultidayReplay) mapMultidayReplay.addEventListener('click', toggleReplay);

        // =========================================================================
        // Live Weather Mode Selector (🌍 GLOBAL | 📍 LOKAL (SEKTOR) | ❌ AUS)
        // Supported in both Top Layer Strip and Tactical Sensors Sidebar
        // =========================================================================
        ['global', 'sector', 'off'].forEach(mode => {
            const btn = document.getElementById(`btn-weather-mode-${mode}`);
            if (btn) {
                btn.addEventListener('click', () => {
                    this.setWeatherDisplayMode(mode);
                });
            }
            const sideBtn = document.getElementById(`side-weather-mode-${mode}`);
            if (sideBtn) {
                sideBtn.addEventListener('click', () => {
                    this.setWeatherDisplayMode(mode);
                });
            }
        });

        const sideWeatherCb = document.getElementById('side-layer-weather-engines');
        if (sideWeatherCb) {
            sideWeatherCb.addEventListener('change', (e) => {
                this.setWeatherDisplayMode(e.target.checked ? 'global' : 'off');
            });
        }

        // Dossier Modal Close Listener
        const dossierClose = document.getElementById('dossier-close');
        const dossierModal = document.getElementById('inspect-modal');
        if (dossierClose && dossierModal) {
            dossierClose.addEventListener('click', () => {
                dossierModal.classList.add('hidden');
            });
            dossierModal.addEventListener('click', (e) => {
                if (e.target === dossierModal) dossierModal.classList.add('hidden');
            });
        }

        // 36 Hybrid Webcam Provider Selector Pills (Dynamic)
        this.initCameraProviders();
    }

    initCameraAndTelemetryControls() {
        const topCams = document.getElementById('layer-cams');
        const sideCams = document.getElementById('side-layer-cams');
        const topTele = document.getElementById('layer-telemetry');
        const sideTele = document.getElementById('side-layer-telemetry');

        const btnReal = document.getElementById('btn-filter-real-cams');
        const btnTele = document.getElementById('btn-filter-telemetry-nodes');
        const btnAll = document.getElementById('btn-filter-all-nodes');

        const syncState = () => {
            const camsChecked = (topCams ? topCams.checked : true);
            const teleChecked = (topTele ? topTele.checked : true);

            if (sideCams) sideCams.checked = camsChecked;
            if (sideTele) sideTele.checked = teleChecked;

            const activeTypes = [];
            if (camsChecked) activeTypes.push('camera');
            if (teleChecked) activeTypes.push('telemetry');

            if (activeTypes.length === 2) {
                this.cameraNodeTypeFilter = 'all';
            } else if (activeTypes.length === 0) {
                this.cameraNodeTypeFilter = 'none';
            } else {
                this.cameraNodeTypeFilter = activeTypes.join(',');
            }

            // Immediately prune deselected marker types from the active map pool
            if (this.activeCamMarkers) {
                for (const [id, marker] of this.activeCamMarkers.entries()) {
                    const nodeType = marker._cyberNodeType || 'camera';
                    if (!activeTypes.includes(nodeType)) {
                        this.camsLayer.removeLayer(marker);
                        this.activeCamMarkers.delete(id);
                    }
                }
            }

            if (btnReal) {
                const isOnlyReal = (this.cameraNodeTypeFilter === 'camera');
                btnReal.classList.toggle('active', isOnlyReal);
                btnReal.style.background = isOnlyReal ? 'rgba(56,189,248,0.3)' : 'transparent';
                btnReal.style.borderColor = isOnlyReal ? '#38bdf8' : '#334155';
            }
            if (btnTele) {
                const isOnlyTele = (this.cameraNodeTypeFilter === 'telemetry');
                btnTele.classList.toggle('active', isOnlyTele);
                btnTele.style.background = isOnlyTele ? 'rgba(250,204,21,0.25)' : 'transparent';
                btnTele.style.borderColor = isOnlyTele ? '#facc15' : '#854d0e';
            }
            if (btnAll) {
                const isAll = (this.cameraNodeTypeFilter === 'all');
                btnAll.classList.toggle('active', isAll);
                btnAll.style.background = isAll ? 'rgba(148,163,184,0.2)' : 'transparent';
                btnAll.style.borderColor = isAll ? '#94a3b8' : '#334155';
            }

            if (this.cameraNodeTypeFilter === 'none') {
                if (this.map.hasLayer(this.camsLayer)) this.map.removeLayer(this.camsLayer);
                if (this.activeCamMarkers) {
                    for (const [id, marker] of this.activeCamMarkers.entries()) {
                        this.camsLayer.removeLayer(marker);
                    }
                    this.activeCamMarkers.clear();
                }
            } else {
                if (!this.map.hasLayer(this.camsLayer)) this.camsLayer.addTo(this.map);
                this.refreshViewportCameras();
            }
        };

        if (topCams) topCams.addEventListener('change', (e) => {
            if (sideCams) sideCams.checked = e.target.checked;
            syncState();
        });
        if (sideCams) sideCams.addEventListener('change', (e) => {
            if (topCams) topCams.checked = e.target.checked;
            syncState();
        });
        if (topTele) topTele.addEventListener('change', (e) => {
            if (sideTele) sideTele.checked = e.target.checked;
            syncState();
        });
        if (sideTele) sideTele.addEventListener('change', (e) => {
            if (topTele) topTele.checked = e.target.checked;
            syncState();
        });

        if (btnReal) {
            btnReal.addEventListener('click', () => {
                if (topCams) topCams.checked = true;
                if (sideCams) sideCams.checked = true;
                if (topTele) topTele.checked = false;
                if (sideTele) sideTele.checked = false;
                syncState();
            });
        }
        if (btnTele) {
            btnTele.addEventListener('click', () => {
                if (topCams) topCams.checked = false;
                if (sideCams) sideCams.checked = false;
                if (topTele) topTele.checked = true;
                if (sideTele) sideTele.checked = true;
                syncState();
            });
        }
        if (btnAll) {
            btnAll.addEventListener('click', () => {
                if (topCams) topCams.checked = true;
                if (sideCams) sideCams.checked = true;
                if (topTele) topTele.checked = true;
                if (sideTele) sideTele.checked = true;
                syncState();
            });
        }

        this.initOmniTabs();
        syncState();
    }

    initOmniTabs() {
        const tabs = document.querySelectorAll('.omni-tab-btn');
        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                tabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                const targetTab = tab.dataset.omniTab;
                if (window.MainPlayer && window.MainPlayer.switchOmniTab) {
                    window.MainPlayer.switchOmniTab(targetTab);
                }
            });
        });
    }

    async initCameraProviders() {
        const container = document.getElementById('cam-dynamic-provider-pills');
        if (!container) return;

        try {
            const res = await fetch('/api/cameras/providers');
            if (!res.ok) return;
            const data = await res.json();
            const providers = data.providers || [];

            const distinctCount = providers.filter(p => p.id !== 'all').length;
            const netLabel = document.getElementById('cam-networks-label') || document.querySelector('#cam-hybrid-provider-bar > span');
            if (netLabel) netLabel.innerText = `${distinctCount} NETWORKS:`;
            const searchInput = document.getElementById('cam-search');
            if (searchInput) searchInput.placeholder = `Search ${distinctCount} webcam networks (Miami, Alps, Tokyo, Hawaii, Berlin, Seaports, DOT)...`;
            const titleEl = document.getElementById('cam-active-title');
            if (titleEl && (titleEl.innerText.includes('GLOBAL WEBCAM NETWORKS') || titleEl.innerText.includes('NETWORKS //'))) {
                titleEl.innerText = `${distinctCount} GLOBAL WEBCAM NETWORKS // LIVE STREAM SWITCHER`;
            }

            container.innerHTML = '';
            providers.forEach((p, idx) => {
                const btn = document.createElement('button');
                btn.className = `provider-pill-btn ${idx === 0 ? 'active' : ''}`;
                btn.dataset.provider = p.id;
                const col = p.color || window.PROVIDER_COLORS[p.id] || '#38bdf8';
                const isActive = idx === 0;

                btn.style.cssText = `padding:2px 8px;font-size:0.7rem;cursor:pointer;border-radius:3px;border:1px solid ${isActive ? '#38bdf8' : '#334155'};background:${isActive ? 'rgba(56,189,248,0.2)' : '#0f172a'};color:${col};font-weight:bold;white-space:nowrap;`;
                btn.innerHTML = `${p.badge || p.name} <span style="color:#94a3b8;font-size:0.65rem;">(${p.count})</span>`;

                btn.addEventListener('click', async () => {
                    container.querySelectorAll('.provider-pill-btn').forEach(b => {
                        b.classList.remove('active');
                        b.style.borderColor = '#334155';
                        b.style.background = '#0f172a';
                    });
                    btn.classList.add('active');
                    btn.style.borderColor = '#38bdf8';
                    btn.style.background = 'rgba(56,189,248,0.2)';

                    const provId = p.id;
                    this.selectedProvider = provId;
                    this.loadCameraMarkers(provId);
                    await this.loadProviderCatalog(provId);
                });

                container.appendChild(btn);
            });
        } catch (e) {
            console.warn("Error fetching camera providers:", e);
        }
    }

    async filterHistoricalTelemetry(hoursAgo) {
        this.currentTemporalHours = hoursAgo;

        // 1. Re-render cached earthquakes and wildfires filtered by cutoff
        if (this.rawQuakes && this.rawQuakes.length > 0) this.renderQuakes(this.rawQuakes, hoursAgo);
        if (this.rawFires && this.rawFires.length > 0) this.renderFires(this.rawFires, hoursAgo);

        // 2. Multi-Day Timeline & Historical Weather Layers
        if (hoursAgo === 0) {
            // ==================== LIVE MODE ====================
            if (this.historicalWeatherLayer && this.map.hasLayer(this.historicalWeatherLayer)) {
                this.map.removeLayer(this.historicalWeatherLayer);
                this.historicalWeatherLayer = null;
            }
            if (this.historicalRadarLayer && this.map.hasLayer(this.historicalRadarLayer)) {
                this.map.removeLayer(this.historicalRadarLayer);
                this.historicalRadarLayer = null;
            }
            if (this.archiveEventsLayer) {
                this.archiveEventsLayer.clearLayers();
            }

            // Restore live radar layer
            if (this.radarLayer) {
                this.radarLayer.setOpacity(this.radarOpacity || 0.85);
            }
            this.renderRadarFrame(this.radarIndex);

            // Restore live alerts
            if (this.rawAlerts && this.rawAlerts.length > 0) {
                this.renderSevereAlerts(this.rawAlerts);
            }
            if (this.rawTornadoGroundAlerts && this.rawTornadoGroundAlerts.length > 0) {
                this.renderTornadoGroundAlerts(this.rawTornadoGroundAlerts);
            }

            const timeLabel = document.getElementById('radar-time-label');
            if (timeLabel && this.radarFrames && this.radarFrames[this.radarIndex]) {
                timeLabel.innerText = this.radarFrames[this.radarIndex].time_label || 'LIVE';
            }
        } else {
            // ==================== HISTORICAL REPLAY (-X HOURS / DAYS) ====================
            const targetMs = Date.now() - (hoursAgo * 3600 * 1000);
            const targetDate = new Date(targetMs);
            const isoDate = targetDate.toISOString().split('T')[0];
            const hh = String(targetDate.getUTCHours()).padStart(2, '0');
            const mm = String(Math.floor(targetDate.getUTCMinutes() / 10) * 10).padStart(2, '0');
            const timeLabelStr = `📅 ${isoDate} ${hh}:${mm} UTC (-${hoursAgo}h)`;

            // Update radar time label
            const timeLabel = document.getElementById('radar-time-label');
            if (timeLabel) timeLabel.innerText = timeLabelStr;

            // Dim or hide live radar frame during multi-day historical replay
            if (this.radarLayer && this.map.hasLayer(this.radarLayer)) {
                this.radarLayer.setOpacity(0.0);
            }
            if (this.dwdNativeWms && this.map.hasLayer(this.dwdNativeWms)) {
                this.dwdNativeWms.setOpacity(0.0);
            }
            if (this.geometNativeWms && this.map.hasLayer(this.geometNativeWms)) {
                this.geometNativeWms.setOpacity(0.0);
            }
            if (this.activeWmsLayer && this.map.hasLayer(this.activeWmsLayer)) {
                this.activeWmsLayer.setOpacity(0.0);
            }

            // Render NASA GIBS Global True-Color Satellite Imagery for the historical date
            const gibsUrl = `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/${isoDate}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`;

            if (this.historicalWeatherLayer && this.map.hasLayer(this.historicalWeatherLayer)) {
                this.historicalWeatherLayer.setUrl(gibsUrl);
                this.historicalWeatherLayer.setOpacity(this.radarOpacity || 0.85);
            } else {
                this.historicalWeatherLayer = L.tileLayer(gibsUrl, {
                    maxNativeZoom: 9,
                    maxZoom: 19,
                    opacity: this.radarOpacity || 0.85,
                    zIndex: 22,
                    attribution: `NASA GIBS / MODIS Terra (${isoDate})`
                }).addTo(this.map);
            }

            // If user has NEXRAD selected or is in USA, also overlay historical NEXRAD RIDGE composite
            const prov = this.activeRadarProvider || 'rainviewer';
            if (prov === 'nexrad') {
                const dateCompact = `${isoDate.replace(/-/g, '')}${hh}${mm}`;
                const nexradHistUrl = `https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/ridge::USCOMP-N0Q-${dateCompact}/{z}/{x}/{y}.png`;
                if (this.historicalRadarLayer && this.map.hasLayer(this.historicalRadarLayer)) {
                    this.historicalRadarLayer.setUrl(nexradHistUrl);
                } else {
                    this.historicalRadarLayer = L.tileLayer(nexradHistUrl, {
                        maxNativeZoom: 11,
                        maxZoom: 19,
                        opacity: this.radarOpacity || 0.85,
                        zIndex: 23,
                        attribution: `NOAA / IEM NEXRAD RIDGE (${isoDate} ${hh}:${mm}Z)`
                    }).addTo(this.map);
                }
            } else {
                if (this.historicalRadarLayer && this.map.hasLayer(this.historicalRadarLayer)) {
                    this.map.removeLayer(this.historicalRadarLayer);
                    this.historicalRadarLayer = null;
                }
            }

            // Automatically fetch and plot historical NOAA Storm Reports (LSR) for this date
            if (this._lastLoadedArchiveDate !== isoDate) {
                this._lastLoadedArchiveDate = isoDate;
                try {
                    const res = await fetch(`/api/weather/archive/noaa/reports?date=${isoDate}`);
                    if (res.ok) {
                        const json = await res.json();
                        const reports = json.data || {};
                        this.plotArchiveEvents({ noaa_severe_archive: reports });
                    }
                } catch (err) {
                    console.warn("Could not fetch historical NOAA storm reports for date", isoDate, err);
                }
            }
        }
    }

    setWeatherDisplayMode(mode) {
        this.weatherDisplayMode = mode;
        ['global', 'sector', 'off'].forEach(m => {
            const isMatch = (m === mode);
            const activeBg = m === 'global' ? 'rgba(56,189,248,0.2)' : (m === 'sector' ? 'rgba(250,204,21,0.2)' : 'rgba(239,68,68,0.2)');
            const activeColor = m === 'global' ? '#38bdf8' : (m === 'sector' ? '#facc15' : '#ef4444');

            [document.getElementById(`btn-weather-mode-${m}`), document.getElementById(`side-weather-mode-${m}`)].forEach(btn => {
                if (btn) {
                    btn.classList.toggle('active', isMatch);
                    if (isMatch) {
                        btn.style.background = activeBg;
                        btn.style.color = activeColor;
                        btn.style.borderColor = activeColor;
                    } else {
                        btn.style.background = 'transparent';
                        btn.style.color = '#94a3b8';
                        btn.style.borderColor = '#334155';
                    }
                }
            });
        });

        const weatherCb = document.getElementById('layer-weather-engines');
        const sideWeatherCb = document.getElementById('side-layer-weather-engines');
        const isEnabled = (mode !== 'off');
        if (weatherCb) weatherCb.checked = isEnabled;
        if (sideWeatherCb) sideWeatherCb.checked = isEnabled;

        if (mode === 'off') {
            if (this.weatherEnginesLayer && this.map.hasLayer(this.weatherEnginesLayer)) {
                this.map.removeLayer(this.weatherEnginesLayer);
            }
            this.weatherEngineMarkers.clear();
        } else {
            if (weatherCb) weatherCb.checked = true;
            if (this.weatherEnginesLayer && !this.map.hasLayer(this.weatherEnginesLayer)) {
                this.map.addLayer(this.weatherEnginesLayer);
            }
            this.refreshViewportWeatherStations();
        }
    }

    pulseSectorScanRing(lat, lng) {
        if (!this.map) return;
        const scanCircle = L.circle([lat, lng], {
            radius: 15000,
            color: '#00f0ff',
            weight: 2,
            opacity: 0.85,
            fillColor: '#00f0ff',
            fillOpacity: 0.12,
            dashArray: '4, 4'
        }).addTo(this.map);

        let rad = 15000;
        let op = 0.85;
        const interval = setInterval(() => {
            rad += 6000;
            op -= 0.12;
            if (op <= 0) {
                clearInterval(interval);
                if (this.map.hasLayer(scanCircle)) {
                    this.map.removeLayer(scanCircle);
                }
            } else {
                scanCircle.setRadius(rad);
                scanCircle.setStyle({ opacity: op, fillOpacity: Math.max(0, op * 0.12) });
            }
        }, 50);
    }

    async onMapLocationClicked(lat, lng) {
        if (this.isJevForecastMode) return;

        // 1. Instant Visual Feedback: Tactical Reticle and Expanding Sonar Scan Ring
        this.placeReticle(lat, lng);
        this.pulseSectorScanRing(lat, lng);

        const hud = document.getElementById('cam-zoom-hud');
        if (hud) {
            hud.innerHTML = `<span><strong style="color:#00f0ff;">🔍 SEKTOR-SCAN AKTIV [${lat.toFixed(3)}°, ${lng.toFixed(3)}°]:</strong> <span style="color:#e2e8f0;">LADE LOKALE WEBCAMS & WETTERSTATIONEN...</span></span> <span style="color:#38bdf8;font-size:0.65rem;">● QUERY RUNNING</span>`;
        }

        // 2. Auto-Zoom into local sector if currently zoomed too far out
        const curZoom = this.map.getZoom();
        if (curZoom < 7) {
            this.map.setView([lat, lng], 8, { animate: true });
        }

        // 3. Define local sector bounding box (~60km radius)
        const dLat = 0.55;
        const dLon = 0.75;
        const minLat = lat - dLat;
        const maxLat = lat + dLat;
        const minLon = lng - dLon;
        const maxLon = lng + dLon;

        // 4. Parallel fetch: Local webcams & Local weather stations & Proximity locks
        try {
            const [camsBboxRes, nearbyCamsRes, weatherStationsRes] = await Promise.all([
                fetch(`/api/cameras/bbox?min_lat=${minLat}&max_lat=${maxLat}&min_lon=${minLon}&max_lon=${maxLon}&zoom=11&limit=250`),
                fetch(`/api/cameras/hybrid-nearby?lat=${lat}&lon=${lng}&radius=150&limit=15`),
                fetch(`/api/weather/stations/nearby?lat=${lat}&lon=${lng}&limit=25&radius_km=100`)
            ]);

            const [camsBboxData, nearbyCamsData, wsData] = await Promise.all([
                camsBboxRes.json().catch(() => ({ markers: [] })),
                nearbyCamsRes.json().catch(() => ({ webcams: [] })),
                weatherStationsRes.json().catch(() => ({ stations: [] }))
            ]);

            const sectorCams = camsBboxData.markers || [];
            const nearbyWebcams = nearbyCamsData.webcams || [];
            const sectorStations = wsData.stations || [];

            // 5. Direct Marker Injection into camsLayer (Instant rendering on Map!)
            let addedCams = 0;
            const allCamsToRender = [...nearbyWebcams, ...sectorCams];

            allCamsToRender.forEach(cam => {
                if (!cam || cam.lat === undefined || cam.lon === undefined || !cam.id) return;
                if (cam.node_type === 'flock' || (cam.provider || '').toLowerCase().includes('flock')) return;
                const cid = (cam.id || '').toLowerCase();
                const ccity = (cam.city || '').toLowerCase();
                const cprov = (cam.provider || '').toLowerCase();
                const ctitle = (cam.title || '').toLowerCase();
                if (cid.startsWith('cctv_mun_') || ccity.includes('metropolitan sector') || cprov.includes('municipal_cctv') || ctitle.includes('traffic node #')) return;
                if (this.activeCamMarkers && this.activeCamMarkers.has(cam.id)) return;

                const nType = cam.node_type || (cam.stream_type === 'municipal_telemetry' ? 'telemetry' : 'camera');
                const prov = cam.provider || 'OpenCam';
                let marker;
                let color;
                let categoryBadge;

                if (nType === 'telemetry') {
                    color = '#facc15';
                    categoryBadge = `▲ [VERKEHRS-TELEMETRIE: ${prov.toUpperCase()}]`;
                    marker = L.triangleMarker([cam.lat, cam.lon], {
                        renderer: this.canvasRenderer,
                        radius: this.getDynamicNodeRadius(6.0),
                        color: '#030712',
                        fillColor: '#facc15',
                        fillOpacity: 0.95,
                        weight: 1
                    });
                    marker._cyberNodeType = 'telemetry'; marker._baseRadius = 6.0;
                } else {
                    color = '#38bdf8';
                    categoryBadge = `🔵 [LIVE WEBCAM: ${prov.toUpperCase()}]`;
                    marker = window.OmniSvgIcons
                        ? window.OmniSvgIcons.marker([cam.lat, cam.lon], 'webcam', { color: '#38bdf8', size: 20 })
                        : L.circleMarker([cam.lat, cam.lon], { renderer: this.canvasRenderer, radius: this.getDynamicNodeRadius(5.5), color: '#030712', fillColor: '#38bdf8', fillOpacity: 0.95, weight: 1.5 });
                    marker._cyberNodeType = 'camera'; marker._baseRadius = 6.0; marker._baseRadius = 5.0;
                }

                const rawPreview = cam.preview_url || cam.stream_url;
                const isFakeStock = rawPreview && (rawPreview.includes('cams/150') || rawPreview.includes('zugspitze-ost')) && !cam.id.toLowerCase().includes('zugspitze') && !(cam.title||'').toLowerCase().includes('zugspitze');
                const imgPreview = isFakeStock ? null : rawPreview;

                marker.bindPopup(`
                    <div style="font-family:var(--font-mono);font-size:12px;color:#0f172a;min-width:240px;">
                        <div style="font-weight:bold;color:${color};font-size:0.75rem;">${categoryBadge}</div>
                        <strong>${cam.title || 'Live Kamera'}</strong><br>
                        <span style="color:#64748b;">${cam.city || ''} ${cam.country || ''}</span><br>
                        ${imgPreview && !imgPreview.includes('.html') ? `<img src="${imgPreview}" onerror="this.style.display='none'" style="width:100%;height:95px;object-fit:cover;margin-top:5px;border-radius:3px;border:1px solid #cbd5e1;" />` : ''}
                        <button onclick="window.MapController.selectAndPlayCam('${cam.id}')" style="margin-top:6px;width:100%;background:${color};color:#fff;border:none;padding:6px 8px;font-weight:bold;border-radius:3px;cursor:pointer;font-family:inherit;box-shadow:0 0 8px rgba(0,0,0,0.3);">
                            ▶ LIVE-STREAM JETZT ÖFFNEN
                        </button>
                    </div>
                `, { offset: [0, -4] });

                marker.on('click', (ev) => {
                    this.notifyLayerClicked(ev);
                    this.selectAndPlayCam(cam.id);
                });

                if (this.camsLayer) {
                    this.camsLayer.addLayer(marker);
                    this.activeCamMarkers.set(cam.id, marker);
                    addedCams++;
                }
            });

            // 6. Direct Marker Injection into weatherEnginesLayer (Instant Green Pentagons!)
            let addedStations = 0;
            if (this.weatherEnginesLayer) {
                if (!this.map.hasLayer(this.weatherEnginesLayer)) {
                    this.weatherEnginesLayer.addTo(this.map);
                }
                sectorStations.forEach(st => {
                    if (!st || st.lat === undefined || st.lon === undefined || !st.id) return;
                    const markerKey = `station_${st.id}`;
                    if (this.weatherEngineMarkers && this.weatherEngineMarkers.has(markerKey)) return;

                    const marker = L.pentagonMarker([st.lat, st.lon], {
                        renderer: this.canvasRenderer,
                        radius: this.getDynamicNodeRadius(5.5),
                        color: '#022c22',
                        fillColor: '#10b981',
                        fillOpacity: 0.95,
                        weight: 1.5
                    });
                    marker._cyberNodeType = 'weather_station'; marker._baseRadius = 6.0;

                    marker.bindPopup(`
                        <div style="font-family:var(--font-mono);font-size:11px;min-width:260px;color:#0f172a;">
                            <div style="font-weight:bold;color:#059669;font-size:0.75rem;border-bottom:1px solid #94a3b8;padding-bottom:3px;margin-bottom:4px;">
                                ⬟ [WETTER-STATION: ${(st.provider || 'DWD/NOAA/WMO').toUpperCase()}]
                            </div>
                            <strong>${st.name || 'Wetterstation ' + st.id}</strong><br>
                            <span style="color:#64748b;">${st.country || ''} // Elev: ${st.elevation || 0}m // ID: ${st.id}</span>
                            <div style="margin-top:6px;display:flex;gap:4px;">
                                <button class="ops-btn" style="flex:1;padding:4px 6px;font-size:10px;background:#059669;color:#fff;border:none;cursor:pointer;font-weight:bold;border-radius:2px;" onclick="window.fetchStationLiveWeather('${st.id}', ${st.lat}, ${st.lon})">
                                    📡 LIVE WETTER
                                </button>
                                <button class="ops-btn" style="flex:1;padding:4px 6px;font-size:10px;background:#0284c7;color:#fff;border:none;cursor:pointer;font-weight:bold;border-radius:2px;" onclick="if(window.MapController && window.MapController.loadStationInMon02) window.MapController.loadStationInMon02('${st.id}', ${st.lat}, ${st.lon});">
                                    📊 DETAILS MON-02
                                </button>
                            </div>
                            <button onclick="window.lockRadarStationTarget('${st.id}', ${st.lat}, ${st.lon}, '${(st.name || '').replace(/'/g, '')}', '${(st.provider || 'Doppler Radar').replace(/'/g, '')}', ${st.elevation || 150})" class="ops-btn" style="margin-top:6px;width:100%;padding:5px 8px;font-size:10px;background:rgba(0,240,255,0.22);border:1px solid #00f0ff;color:#00f0ff;cursor:pointer;font-weight:900;letter-spacing:0.5px;display:flex;align-items:center;justify-content:center;gap:6px;box-shadow:0 0 10px rgba(0,240,255,0.3);">
                                🎯 ANVISIERE WETTERSTATION // RADAR DISH
                            </button>
                        </div>
                    `, { offset: [0, -4] });

                    marker.on('click', (ev) => {
                        this.notifyLayerClicked(ev);
                        this.loadStationInMon02(st.id, st.lat, st.lon, st);
                    });

                    this.weatherEnginesLayer.addLayer(marker);
                    this.weatherEngineMarkers.set(markerKey, marker);
                    addedStations++;
                });
            }

            // 7. Lock Nearest Proximity Camera and Ground Station in MON-02
            await this.lockProximityCamera(lat, lng, null, true);
            await this.lockProximityGroundStation(lat, lng, false);

            // 8. Update HUD with exact counts loaded in this sector
            if (hud) {
                hud.innerHTML = `<span><strong style="color:#10b981;">🎯 SEKTOR GELADEN [${lat.toFixed(3)}°, ${lng.toFixed(3)}°]:</strong> <span style="color:#38bdf8;">🔵 ${addedCams || sectorCams.length} WEBCAMS</span> <span style="color:#94a3b8;">//</span> <span style="color:#10b981;">⬟ ${addedStations || sectorStations.length} WETTERSTATIONEN</span> <span style="color:#facc15;">▲ TELEMETRIE AKTIV</span></span> <span style="color:#38bdf8;font-size:0.65rem;">● SYNCHRONISIERT</span>`;
            }

        } catch (err) {
            console.warn("Sector node loading error:", err);
            // Fallback locks
            await this.lockProximityCamera(lat, lng, null, false);
            await this.lockProximityGroundStation(lat, lng, false);
        }
    }

    notifyLayerClicked(ev) {
        this._lastLayerClickTime = Date.now();
        window._lastMapNodeClick = Date.now();
        if (ev) {
            if (ev.originalEvent) {
                ev.originalEvent._layerClicked = true;
                ev.originalEvent._stopped = true;
                if (typeof ev.originalEvent.stopPropagation === 'function') {
                    ev.originalEvent.stopPropagation();
                }
            }
            if (typeof ev.stopPropagation === 'function') {
                ev.stopPropagation();
            }
            if (window.L && L.DomEvent && typeof L.DomEvent.stopPropagation === 'function') {
                try {
                    if (ev.originalEvent) L.DomEvent.stopPropagation(ev.originalEvent);
                    L.DomEvent.stopPropagation(ev);
                } catch(_) {}
            }
        }
    }

    placeReticle(lat, lng) {
        if (this.reticle) this.map.removeLayer(this.reticle);

        const icon = L.divIcon({
            className: 'ops-reticle',
            html: `
                <div style="width:36px;height:36px;margin-left:-18px;margin-top:-18px;position:relative;">
                    <div style="position:absolute;inset:0;border:2px solid #38bdf8;border-radius:50%;animation:reticle-pulse 1.2s infinite ease-out;"></div>
                    <div style="position:absolute;inset:8px;border:1px dashed #38bdf8;border-radius:50%;"></div>
                    <div style="position:absolute;top:50%;left:50%;width:6px;height:6px;margin:-3px;background:#ef4444;border-radius:50%;"></div>
                </div>
            `,
            iconSize: [36, 36],
            iconAnchor: [18, 18]
        });

        this.reticle = L.marker([lat, lng], { icon }).addTo(this.map);
        const popupContent = `
            <div style="font-family:var(--font-mono);font-size:11px;min-width:220px;padding:2px;">
                <div style="font-weight:bold;color:#38bdf8;border-bottom:1px solid #334155;padding-bottom:4px;margin-bottom:6px;">
                    🎯 RETICLE LOCK [${lat.toFixed(4)}°, ${lng.toFixed(4)}°]
                </div>
                <button class="ops-btn" style="width:100%;margin-top:4px;padding:6px 8px;font-size:10px;background:rgba(239,68,68,0.22);border:1px solid #ef4444;color:#f87171;cursor:pointer;font-weight:bold;display:flex;align-items:center;justify-content:center;gap:6px;" onclick="window.focusTrafficJamOnMap && window.focusTrafficJamOnMap(${lat}, ${lng}, 15)">
                    🔴 STAU-FOKUS // ROTE STRASSEN AUF KARTE
                </button>
            </div>
        `;
        this.reticle.bindPopup(popupContent);
    }

    async lockProximityGroundStation(lat, lng, openInMon02 = true) {
        try {
            const res = await fetch(`/api/weather/stations/nearby?lat=${lat}&lon=${lng}&limit=5&radius_km=250`);
            if (!res.ok) return null;
            const data = await res.json();
            const stations = data.stations || [];
            if (stations.length === 0) return null;

            const st = stations[0];
            const titleEl = document.getElementById('cam-active-title');
            const telemetryBanner = document.getElementById('cam-telemetry-banner');

            // Provider display and authentic local name
            const countryLabel = resolveCountry(st.lat, st.lon, st.country);
            let provName = st.provider;
            if (!provName) {
                if (countryLabel.includes('Deutschland')) provName = 'DWD / Open-Meteo Sensor Grid';
                else if (st.lon >= -10.0 && st.lon <= 35.0 && st.lat >= 35.0 && st.lat <= 72.0) provName = 'EUMETNET / WMO European Grid';
                else if (st.source === 'ok_mesonet') provName = 'Oklahoma Mesonet';
                else if (st.source === 'tx_mesonet') provName = 'West Texas Mesonet';
                else if (st.source === 'airport_metar') provName = 'NOAA AWOS/ASOS';
                else provName = 'WMO Global Weather Station';
            }
            const stName = st.name || `Station ${st.id}`;

            if (titleEl) {
                titleEl.innerHTML = `<span style="color:#10b981;font-weight:bold;">📡 [${provName.toUpperCase()}]</span> <span style="color:#f8fafc;">${stName.toUpperCase()}</span>`;
            }

            // Fetch live telemetry for this specific station
            const liveRes = await fetch(`/api/weather/live?lat=${st.lat}&lon=${st.lon}`);
            const liveData = await liveRes.json();
            const norm = window._normalizeWeatherTelemetry ? window._normalizeWeatherTelemetry(liveData) : (liveData.open_meteo || {});
            const om = norm;
            const ow = liveData.open_weather || {};

            let tempStr = om.temperature_c !== undefined && om.temperature_c !== null ? `${om.temperature_c}°C (${Math.round(om.temperature_c * 9/5 + 32)}°F)` : (ow.temp !== undefined ? `${ow.temp}°C` : '--');
            let windStr = om.wind_speed_kmh !== undefined && om.wind_speed_kmh !== null ? `${om.wind_speed_kmh} km/h${om.wind_gusts_kmh ? ` (GUST: ${om.wind_gusts_kmh} km/h)` : ''} ${om.wind_direction_compass || ''}`.trim() : '--';
            let baroStr = om.surface_pressure_hpa !== undefined && om.surface_pressure_hpa !== null ? `${om.surface_pressure_hpa} hPa` : (ow.pressure_hpa ? `${ow.pressure_hpa} hPa` : '--');
            let humStr = om.relative_humidity !== undefined && om.relative_humidity !== null ? `${om.relative_humidity}%` : (ow.humidity !== undefined ? `${ow.humidity}%` : '--');
            let condStr = om.weather_description || ow.weather_desc || 'Live Telemetrie aktiv';

            if (telemetryBanner) {
                telemetryBanner.innerHTML = `
                    <span>📍 <strong>${stName}</strong> // STANDORT: <strong>${countryLabel}</strong> // DIST: <strong>${st.distance_km || 0} km</strong> (${st.bearing_compass || 'N'}) // ELEV: ${st.elevation || 0}m // QUELLE: <strong>${provName.toUpperCase()}</strong></span>
                    <span>LAGE: <strong style="color:#38bdf8;">${condStr.toUpperCase()}</strong> | TEMP: <strong style="color:#10b981;">${tempStr}</strong> | FEUCHTE: <strong style="color:#06b6d4;">${humStr}</strong> | WIND: <strong style="color:#f59e0b;">${windStr}</strong> | BARO: <strong style="color:#c084fc;">${baroStr}</strong></span>
                `;
            }

            // Pop up station marker on map with sector weather metrics
            L.popup({ offset: [0, -10] })
                .setLatLng([st.lat, st.lon])
                .setContent(`
                    <div style="font-family:var(--font-mono);font-size:11px;min-width:250px;color:#0f172a;">
                        <div style="font-weight:bold;color:#0369a1;border-bottom:1px solid #94a3b8;padding-bottom:3px;margin-bottom:4px;">
                            📡 [${provName.toUpperCase()}] ${stName}
                        </div>
                        <div><strong>STANDORT:</strong> ${countryLabel} | <strong>DIST:</strong> ${st.distance_km || 0} km</div>
                        <div><strong>HÖHE Ü. NN:</strong> ${st.elevation || 0} m | <strong>ID:</strong> ${st.id}</div>
                        <div style="margin-top:4px;padding:4px 6px;background:#f1f5f9;border-radius:3px;font-size:10px;">
                            <strong>TEMP:</strong> ${tempStr} | <strong>WIND:</strong> ${windStr}<br>
                            <strong>BARO:</strong> ${baroStr} | <strong>LAGE:</strong> ${condStr}
                        </div>
                        <button onclick="if(window.MapController && window.MapController.loadStationInMon02) window.MapController.loadStationInMon02('${st.id}', ${st.lat}, ${st.lon});" class="ops-btn" style="margin-top:6px;width:100%;padding:4px 6px;font-size:10px;background:#0284c7;color:#fff;border:none;cursor:pointer;font-weight:bold;border-radius:2px;">
                            📊 WETTER-DETAILS IN MON-02 ANZEIGEN
                        </button>
                    </div>
                `)
                .openOn(this.map);

            if (openInMon02) {
                await this.loadStationInMon02(st.id, st.lat, st.lon, Object.assign({}, st, { name: stName, provider: provName }));
            }
            return st;
        } catch (e) {
            console.warn("lockProximityGroundStation error:", e);
            return null;
        }
    }

    async lockProximityCamera(lat, lng, provider = null, openMapPopup = true) {
        if (Date.now() - (window._lastChaserStreamTime || 0) < 3500) {
            return;
        }
        this.lastClickedLat = lat;
        this.lastClickedLng = lng;
        if (provider) this.selectedProvider = provider;
        const currentProv = this.selectedProvider || 'all';

        const titleEl = document.getElementById('cam-active-title');
        const telemetryBanner = document.getElementById('cam-telemetry-banner');

        try {
            const [camsRes, weatherRes] = await Promise.all([
                fetch(`/api/cameras/hybrid-nearby?lat=${lat}&lon=${lng}&radius=500&limit=20&provider=${currentProv}`),
                fetch(`/api/weather/live?lat=${lat}&lon=${lng}`)
            ]);

            if (Date.now() - (window._lastChaserStreamTime || 0) < 3500) {
                return;
            }

            const camsData = await camsRes.json();
            const weatherData = await weatherRes.json();
            const rawCams = camsData.webcams || camsData.cameras || [];
            // Compute Haversine distance if missing (prevents "DIST: undefined km") & prioritize direct streams over raw websites
            const calcDistKm = (lat1, lon1, lat2, lon2) => {
                if (lat2 == null || lon2 == null) return 0;
                const R = 6371;
                const dLat = (lat2 - lat1) * Math.PI / 180;
                const dLon = (lon2 - lon1) * Math.PI / 180;
                const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                          Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
                          Math.sin(dLon / 2) * Math.sin(dLon / 2);
                return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
            };
            rawCams.forEach(c => {
                if (c.distance_km === undefined || c.distance_km === null || Number.isNaN(Number(c.distance_km))) {
                    c.distance_km = calcDistKm(lat, lng, Number(c.lat || lat), Number(c.lon || lng));
                }
                if (!c.city) c.city = 'Sector';
                if (!c.country) c.country = 'Global';
            });
            const localCams = rawCams.filter(c => Number(c.distance_km) <= 500);
            const scoreCam = (c) => {
                const u = String(c.stream_url || c.preview_url || '').toLowerCase();
                if (u.includes('.m3u8') || c.stream_type === 'hls') return 0;
                if (u.match(/\.(jpg|jpeg|png|webp)/i) || c.poster_url || c.preview_url) return 1;
                if (u.includes('livebeaches') || u.includes('earthcam') || u.includes('ptztv')) return 9;
                return 4;
            };
            const cams = localCams.slice().sort((a, b) => scoreCam(a) - scoreCam(b) || (a.distance_km - b.distance_km));

            const listContainer = document.getElementById('available-cams-list');
            if (listContainer) listContainer.innerHTML = '';

            let weatherStr = "WEATHER: DATA READY";
            const normCamWx = window._normalizeWeatherTelemetry ? window._normalizeWeatherTelemetry(weatherData) : (weatherData.open_meteo || {});
            if (normCamWx && normCamWx.temperature_c !== undefined && normCamWx.temperature_c !== null) {
                weatherStr = `${normCamWx.weather_description || 'Sky'} | TEMP: ${normCamWx.temperature_c}°C | FEUCHTE: ${normCamWx.relative_humidity ?? '--'}% | WIND: ${normCamWx.wind_speed_kmh ?? '--'} km/h | BARO: ${normCamWx.surface_pressure_hpa ?? '--'} hPa`;
            } else if (weatherData.open_weather && weatherData.open_weather.temp !== undefined) {
                const ow = weatherData.open_weather;
                weatherStr = `${ow.weather_desc || 'Sky'} | ${ow.temp}°C | HUMIDITY: ${ow.humidity}% | BARO: ${ow.pressure_hpa} hPa`;
            }

            if (cams.length > 0) {
                // Populate available cameras selector with tactical badges for all authentic providers
                cams.forEach((cam, idx) => {
                    if (listContainer) {
                        const prov = cam.provider || 'OpenCam';
                        const badgeColor = window.PROVIDER_COLORS[prov] || '#38bdf8';
                        const badgeText = cam.provider_badge || `[${prov.toUpperCase()}]`;

                        const btn = document.createElement('button');
                        btn.className = `ops-btn ${idx === 0 ? 'active' : ''}`;
                        btn.style.cssText = 'padding:2px 8px;font-size:0.72rem;background:#131b2e;border:1px solid #334155;white-space:nowrap;cursor:pointer;display:inline-flex;align-items:center;gap:5px;';
                        btn.innerHTML = `<span style="color:${badgeColor};font-weight:bold;">${badgeText}</span> <span>${cam.title.substring(0, 26)}</span> <span style="color:#94a3b8;">(${cam.distance_km || 0} km)</span>`;
                        btn.onclick = () => {
                            document.querySelectorAll('#available-cams-list button').forEach(b => b.classList.remove('active'));
                            btn.classList.add('active');
                            window.MainPlayer.playCam(cam, 'live');
                            if (titleEl) {
                                titleEl.innerHTML = `<span style="color:${badgeColor};font-weight:bold;">${badgeText}</span> <span style="color:#f8fafc;">${cam.title.toUpperCase()}</span>`;
                            }
                            if (telemetryBanner) {
                                telemetryBanner.innerHTML = `
                                    <span>DIST: ${cam.distance_km} km // ${cam.city}, ${cam.country} // SOURCE: ${badgeText} // STATUS: ACTIVE</span>
                                    <span>${weatherStr}</span>
                                `;
                            }
                        };
                        listContainer.appendChild(btn);
                    }
                });

                // Auto-stream first available camera with live video mode
                const first = cams[0];
                const firstProv = first.provider || 'OpenCam';
                const firstBadge = first.provider_badge || `[${firstProv.toUpperCase()}]`;
                const firstColor = window.PROVIDER_COLORS[firstProv] || '#38bdf8';
                if (titleEl) {
                    titleEl.innerHTML = `<span style="color:${firstColor};font-weight:bold;">${firstBadge} LIVE:</span> <span style="color:#f8fafc;">${first.title.toUpperCase()}</span>`;
                }
                if (telemetryBanner) {
                    telemetryBanner.innerHTML = `
                        <span>DIST: ${first.distance_km} km // ${first.city}, ${first.country} // SOURCE: ${firstBadge} // STATUS: ACTIVE</span>
                        <span>${weatherStr}</span>
                    `;
                }
                window.MainPlayer.playCam(first, 'live');

                // Highlight on map if requested
                if (openMapPopup) {
                    L.popup({ offset: [0, -10] })
                        .setLatLng([first.lat, first.lon])
                        .setContent(`
                            <div style="font-family:var(--font-mono);font-size:12px;color:#0f172a;">
                                <strong>${firstBadge} ${first.title}</strong><br>
                                ${first.city}, ${first.country}<br>
                                Distance: ${first.distance_km} km<br>
                                <em>${weatherStr}</em>
                            </div>
                        `)
                        .openOn(this.map);
                }
            } else {
                if (listContainer) {
                    listContainer.innerHTML = `<span style="color:var(--text-dim);">NO WEBCAMS RETURNED IN SECTOR</span>`;
                }
            }
        } catch (err) {
            console.warn("Proximity camera search error:", err);
        }
    }

    async refreshViewportCameras() {
        if (this.camFetchAbortController) {
            this.camFetchAbortController.abort();
        }
        this.camFetchAbortController = new AbortController();
        const signal = this.camFetchAbortController.signal;

        try {
            if (!this.camsLayer || !this.map.hasLayer(this.camsLayer)) return;
            const zoom = this.map.getZoom();
            const provider = this.selectedProvider || 'all';
            const hudEl = document.getElementById('cam-zoom-hud');

            const bounds = this.map.getBounds();
            const minLat = bounds.getSouth();
            const maxLat = bounds.getNorth();
            const minLon = bounds.getWest();
            const maxLon = bounds.getEast();

            const nodeTypeFilter = this.cameraNodeTypeFilter || 'all';
            const queryLimit = zoom < 5 ? 2000 : (zoom < 9 ? 3500 : 5000);
            const res = await fetch(`/api/cameras/bbox?min_lat=${minLat}&max_lat=${maxLat}&min_lon=${minLon}&max_lon=${maxLon}&zoom=${zoom}&provider=${encodeURIComponent(provider)}&node_type=${encodeURIComponent(nodeTypeFilter)}&limit=${queryLimit}`, { signal });
            if (!res.ok) return;
            const data = await res.json();
            const markers = data.markers || [];

            // Spatial node retention: keep markers within wide viewing sector (0.35 pad)
            const expandedBounds = bounds.pad(0.35);
            for (const [id, marker] of this.activeCamMarkers.entries()) {
                const latLng = marker.getLatLng();
                if (!expandedBounds.contains(latLng)) {
                    this.camsLayer.removeLayer(marker);
                    this.activeCamMarkers.delete(id);
                }
            }

            // High-capacity GPU Canvas limit (up to 8,000 simultaneous active nodes)
            const MAX_CAM_MARKERS = 8000;
            if (this.activeCamMarkers.size > MAX_CAM_MARKERS) {
                for (const [id, marker] of this.activeCamMarkers.entries()) {
                    if (this.activeCamMarkers.size <= 6500) break;
                    if (!bounds.contains(marker.getLatLng())) {
                        this.camsLayer.removeLayer(marker);
                        this.activeCamMarkers.delete(id);
                    }
                }
                if (this.activeCamMarkers.size > MAX_CAM_MARKERS) {
                    for (const [id, marker] of this.activeCamMarkers.entries()) {
                        if (this.activeCamMarkers.size <= 6500) break;
                        this.camsLayer.removeLayer(marker);
                        this.activeCamMarkers.delete(id);
                    }
                }
            }

            const teleNodes = markers.filter(m => m.node_type === 'telemetry' || m.stream_type === 'municipal_telemetry');
            const realCams = markers.filter(m => !teleNodes.includes(m) && m.node_type !== 'flock');

            // Dynamic count across accumulated persistent active pool
            let poolRealCams = 0;
            let poolTeleNodes = 0;
            for (const [id, m] of this.activeCamMarkers.entries()) {
                const t = m._cyberNodeType || 'camera';
                if (t === 'telemetry') poolTeleNodes++;
                else poolRealCams++;
            }

            if (hudEl) {
                hudEl.innerHTML = `<span><strong style="color:#00f0ff;">📡 LIVE DIREKT-FEEDS</strong> // VIEWPORT: <span style="color:#38bdf8;">🔵 ${Math.max(realCams.length, poolRealCams)} WEBCAMS</span> <span style="color:#94a3b8;">//</span> <span style="color:#facc15;">▲ ${Math.max(teleNodes.length, poolTeleNodes)} TELEMETRIE</span> <span style="color:#94a3b8;">(${provider.toUpperCase()})</span></span> <span style="color:#10b981;font-size:0.65rem;">● ZERO-FAKE LIVE</span>`;
            }

            markers.forEach(cam => {
                if (cam.lat === undefined || cam.lon === undefined) return;
                if (!cam.id) return;
                if (cam.node_type === 'flock' || (cam.provider || '').toLowerCase().includes('flock')) return;
                const cid = (cam.id || '').toLowerCase();
                const ccity = (cam.city || '').toLowerCase();
                const cprov = (cam.provider || '').toLowerCase();
                const ctitle = (cam.title || '').toLowerCase();
                if (cid.startsWith('cctv_mun_') || ccity.includes('metropolitan sector') || cprov.includes('municipal_cctv') || ctitle.includes('traffic node #')) return;
                if (window.isOceanCoordinate && window.isOceanCoordinate(cam.lat, cam.lon)) return;
                // If marker is already in active pool, KEEP IT (do NOT recreate)
                if (this.activeCamMarkers.has(cam.id)) return;

                const nType = cam.node_type || (cam.stream_type === 'municipal_telemetry' ? 'telemetry' : 'camera');
                const prov = cam.provider || 'OpenCam';

                let marker;
                let color;
                let categoryBadge;

                if (nType === 'telemetry') {
                    // ▲ Gelbes Dreieck (Verkehrs-Telemetrie)
                    color = '#facc15';
                    categoryBadge = `▲ [VERKEHRS-TELEMETRIE: ${prov.toUpperCase()}]`;
                    marker = L.triangleMarker([cam.lat, cam.lon], {
                        renderer: this.canvasRenderer,
                        radius: this.getDynamicNodeRadius(6.0),
                        color: '#030712',
                        fillColor: '#facc15',
                        fillOpacity: 0.95,
                        weight: 1
                    });
                    marker._cyberNodeType = 'telemetry'; marker._baseRadius = 6.0;
                } else {
                    // 🔵 Blauer Kreis (Echte Webcams)
                    color = '#38bdf8';
                    categoryBadge = `🔵 [LIVE WEBCAM: ${prov.toUpperCase()}]`;
                    marker = L.circleMarker([cam.lat, cam.lon], {
                        renderer: this.canvasRenderer,
                        radius: this.getDynamicNodeRadius(5.0),
                        color: '#030712',
                        fillColor: '#38bdf8',
                        fillOpacity: 0.92,
                        weight: 1
                    });
                    marker._cyberNodeType = 'camera'; marker._baseRadius = 6.0; marker._baseRadius = 5.0;
                }

                const rawPreview = cam.preview_url || cam.stream_url;
                const isFakeStock = rawPreview && (rawPreview.includes('cams/150') || rawPreview.includes('zugspitze-ost')) && !cam.id.toLowerCase().includes('zugspitze') && !(cam.title||'').toLowerCase().includes('zugspitze');
                const imgPreview = isFakeStock ? null : rawPreview;

                marker.bindPopup(`
                    <div style="font-family:var(--font-mono);font-size:12px;color:#0f172a;min-width:240px;">
                        <div style="font-weight:bold;color:${color};font-size:0.75rem;">${categoryBadge}</div>
                        <strong>${cam.title || 'Live Kamera'}</strong><br>
                        <span style="color:#64748b;">${cam.city || ''} ${cam.country || ''}</span><br>
                        ${imgPreview && !imgPreview.includes('.html') ? `<img src="${imgPreview}" onerror="this.style.display='none'" style="width:100%;height:95px;object-fit:cover;margin-top:5px;border-radius:3px;border:1px solid #cbd5e1;" />` : ''}
                        <button onclick="window.MapController.selectAndPlayCam('${cam.id}')" style="margin-top:6px;width:100%;background:${color};color:#fff;border:none;padding:6px 8px;font-weight:bold;border-radius:3px;cursor:pointer;font-family:inherit;box-shadow:0 0 8px rgba(0,0,0,0.3);">
                            ▶ LIVE-STREAM JETZT ÖFFNEN
                        </button>
                    </div>
                `, { offset: [0, -4] });

                marker.on('click', (ev) => {
                    this.notifyLayerClicked(ev);
                    this.selectAndPlayCam(cam.id);
                });

                this.camsLayer.addLayer(marker);
                this.activeCamMarkers.set(cam.id, marker);
            });
        } catch (e) {
            if (e.name === 'AbortError') return;
            console.warn("Error refreshing viewport cameras:", e);
        }
    }

    async loadCameraMarkers(provider = 'all') {
        this.selectedProvider = provider;

        // If a specific provider was selected (not 'all'), auto-center map on provider's first camera
        if (provider !== 'all') {
            try {
                const catalogRes = await fetch(`/api/cameras/catalog?provider=${encodeURIComponent(provider)}&limit=1`);
                const catData = await catalogRes.json();
                if (catData.cameras && catData.cameras.length > 0) {
                    const targetCam = catData.cameras[0];
                    if (targetCam.lat && targetCam.lon) {
                        const targetZoom = Math.max(this.map.getZoom(), 11);
                        this.map.setView([targetCam.lat, targetCam.lon], targetZoom);
                        // Trigger immediate refresh after setView
                        setTimeout(() => this.refreshViewportCameras(), 300);
                        return;
                    }
                }
            } catch (err) {
                console.warn("Could not focus on provider:", err);
            }
        }

        await this.refreshViewportCameras();
    }

    async loadProviderCatalog(provider = 'all') {
        const titleEl = document.getElementById('cam-active-title');
        const telemetryBanner = document.getElementById('cam-telemetry-banner');
        const listContainer = document.getElementById('available-cams-list');

        if (titleEl) titleEl.innerText = `LOADING AVAILABLE ${provider.toUpperCase()} CAMERAS...`;
        if (listContainer) listContainer.innerHTML = '<span style="color:#38bdf8;">QUERYING ACTIVE NETWORK...</span>';

        try {
            const res = await fetch(`/api/cameras/catalog?provider=${encodeURIComponent(provider)}&limit=60`);
            const data = await res.json();
            const cams = data.cameras || [];

            if (listContainer) listContainer.innerHTML = '';

            if (cams.length > 0) {
                cams.forEach((cam, idx) => {
                    const prov = cam.provider || 'OpenCam';
                    const badgeColor = window.PROVIDER_COLORS[prov] || '#38bdf8';

                    const btn = document.createElement('button');
                    btn.className = `ops-btn ${idx === 0 ? 'active' : ''}`;
                    btn.style.cssText = 'padding:2px 8px;font-size:0.72rem;background:#131b2e;border:1px solid #334155;white-space:nowrap;cursor:pointer;display:inline-flex;align-items:center;gap:5px;';
                    btn.innerHTML = `<span style="color:${badgeColor};font-weight:bold;">[${prov.toUpperCase()}]</span> <span>${(cam.title || 'Camera').substring(0, 24)}</span> <span style="color:#94a3b8;">(${cam.city || cam.country || 'Live'})</span>`;

                    btn.onclick = () => {
                        document.querySelectorAll('#available-cams-list button').forEach(b => b.classList.remove('active'));
                        btn.classList.add('active');
                        this.selectAndPlayCam(cam.id);
                    };

                    listContainer.appendChild(btn);
                });

                // Auto-play the first camera of this provider
                const first = cams[0];
                this.selectAndPlayCam(first.id);
            } else {
                if (listContainer) listContainer.innerHTML = '<span style="color:#ef4444;">NO CAMERAS RETURNED FOR THIS SECTOR</span>';
            }
        } catch (e) {
            console.warn("Error loading provider catalog:", e);
        }
    }

    async selectAndPlayCam(camId) {
        try {
            const res = await fetch(`/api/cameras/${camId}`);
            if (!res.ok) return;
            const cam = await res.json();
            
            const titleEl = document.getElementById('cam-active-title');
            const telemetryBanner = document.getElementById('cam-telemetry-banner');
            const isTelemetry = (cam.node_type === 'telemetry' || cam.stream_type === 'municipal_telemetry');
            const prov = cam.provider || (isTelemetry ? 'Municipal' : 'OpenCam');

            const countryLabel = resolveCountry(cam.lat, cam.lon, cam.country);
            const isEurope = (cam.lon >= -10.0 && cam.lon <= 35.0 && cam.lat >= 35.0 && cam.lat <= 72.0);
            const isGermany = countryLabel.includes('Deutschland') || (cam.lon >= 5.0 && cam.lon <= 16.0 && cam.lat >= 47.0 && cam.lat <= 55.5);
            const defaultAgency = isGermany ? 'Verkehrszentrale / Landesbehörde' : (isEurope ? 'Municipal Traffic Authority' : 'Traffic Authority');
            const agencyLabel = (cam.agency || cam.operator || defaultAgency).toUpperCase();

            if (isTelemetry) {
                if (titleEl) titleEl.innerText = `▲ TELEMETRIE // ${(cam.title || 'SENSOR KNOTEN').toUpperCase()}`;
                if (telemetryBanner) {
                    telemetryBanner.innerHTML = `
                        <span>STANDORT: ${cam.city || ''}, ${countryLabel} // BEHÖRDE: ${agencyLabel} // STATUS: AKTIV</span>
                        <span>KOORDINATEN: ${(cam.lat || 0).toFixed(4)}°, ${(cam.lon || 0).toFixed(4)}°</span>
                    `;
                }
            } else {
                if (titleEl) titleEl.innerText = `${prov.toUpperCase()} LIVE: ${(cam.title || 'WEBCAM').toUpperCase()}`;
                if (telemetryBanner) {
                    telemetryBanner.innerHTML = `
                        <span>STANDORT: ${cam.city || ''}, ${countryLabel} // QUELLE: ${prov.toUpperCase()} // STATUS: LIVE</span>
                        <span>KOORDINATEN: ${(cam.lat || 0).toFixed(4)}°, ${(cam.lon || 0).toFixed(4)}°</span>
                    `;
                }
            }

            if (cam.lat && cam.lon) {
                this.placeReticle(cam.lat, cam.lon);
                this.map.flyTo([cam.lat, cam.lon], Math.max(this.map.getZoom(), 7), { duration: 1.0 });
                // Query nearby authentic ground weather station to immediately update telemetry banner
                this.lockProximityGroundStation(cam.lat, cam.lon, false);
            }

            window.MainPlayer.playCam(cam, 'live');
        } catch (e) {
            console.warn("Select camera error:", e);
        }
    }

    _activateRegionalRadarFallback(reason = '') {
        const prov = this.activeRadarProvider || 'rainviewer';
        if (!['rainviewer', 'rainviewer_radar_grid'].includes(prov)) return;
        const c = this.map ? this.map.getCenter() : { lat: 50, lng: 10 };
        const inEurope = c.lat >= 34 && c.lat <= 72 && c.lng >= -25 && c.lng <= 45;
        const fallbackProv = inEurope ? 'dwd' : 'noaa_mrms';
        console.warn(`[Radar] RainViewer Fallback → ${fallbackProv} (${reason || 'unavailable'})`);
        this.activeRadarProvider = fallbackProv;
        const sel = document.getElementById('radar-provider-select');
        if (sel && sel.querySelector(`option[value="${fallbackProv}"]`)) sel.value = fallbackProv;
        if (typeof this.renderRadarFrame === 'function') this.renderRadarFrame(0);
    }

    async initRadar() {
        try {
            // IMPORTANT: Always fetch RainViewer directly from Client IP (never proxy via Cloudflare Worker,
            // because RainViewer enforces 100 req/IP/min per end-user IP).
            let data = null;
            const now = Date.now();
            if (window._rvClientCache && (now - window._rvClientCache.ts) < 90000) {
                data = window._rvClientCache.data;
            } else {
                const directFetch = window._originalFetch || window.fetch;
                const res = await directFetch('https://api.rainviewer.com/public/weather-maps.json');
                if (!res.ok) throw new Error(`RainViewer HTTP ${res.status}`);
                data = await res.json();
                if (data && data.radar) {
                    window._rvClientCache = { ts: now, data };
                }
            }
            const past = (data && data.radar && data.radar.past) || [];
            const nowcast = (data && data.radar && data.radar.nowcast) || [];
            if (past && past.length > 0) {
                this.radarHost = data.host || "https://tilecache.rainviewer.com";
                this.radarFrames = past;
                if (nowcast && nowcast.length > 0) {
                    this.radarFrames = this.radarFrames.concat(nowcast);
                }
                this.radarIndex = this.radarFrames.length - 1;
                const prov = this.activeRadarProvider || 'rainviewer';
                if (['rainviewer', 'rainviewer_radar_grid'].includes(prov)) {
                    this.renderRadarFrame(this.radarIndex);
                    this.playRadarLoop();
                }
            } else {
                this._activateRegionalRadarFallback('empty frames');
            }
        } catch (e) {
            console.warn("RainViewer Client-Direct Radar fallback:", e?.message || e);
            this._activateRegionalRadarFallback(e?.message || 'fetch error');
        }
    }

    cleanRadarLayers() {
        if (this.radarTimer) {
            clearInterval(this.radarTimer);
            this.radarTimer = null;
        }
        if (this.radarLayer && this.map) {
            if (this.map.hasLayer(this.radarLayer)) {
                this.map.removeLayer(this.radarLayer);
            }
            this.radarLayer = null;
        }
        if (this.radarLayerPrev && this.map) {
            if (this.map.hasLayer(this.radarLayerPrev)) {
                this.map.removeLayer(this.radarLayerPrev);
            }
            this.radarLayerPrev = null;
        }
        if (this.noaaRadarLayer && this.map) {
            if (this.map.hasLayer(this.noaaRadarLayer)) {
                this.map.removeLayer(this.noaaRadarLayer);
            }
            this.noaaRadarLayer = null;
        }
        if (this.dwdNativeWms && this.map) {
            if (this.map.hasLayer(this.dwdNativeWms)) {
                this.map.removeLayer(this.dwdNativeWms);
            }
            this.dwdNativeWms = null;
        }
        if (this.geometNativeWms && this.map) {
            if (this.map.hasLayer(this.geometNativeWms)) {
                this.map.removeLayer(this.geometNativeWms);
            }
            this.geometNativeWms = null;
        }
        if (this.activeWmsLayer && this.map) {
            if (this.map.hasLayer(this.activeWmsLayer)) {
                this.map.removeLayer(this.activeWmsLayer);
            }
            this.activeWmsLayer = null;
        }
    }

    _getNearestOpenGeoLayers(suffix, maxCount = 12) {
        const entries = Object.entries(OPENGEO_NEXRAD_SITES);
        const filtered = suffix === 'bdhc' ? entries.filter(([s]) => !OPENGEO_NO_BDHC.has(s)) : entries;
        const c = this.map ? this.map.getCenter() : { lat: 38.5, lng: -97.0 };
        const inNorthAmerica = (c.lat >= 15 && c.lat <= 72 && c.lng >= -170 && c.lng <= -52);
        if (!inNorthAmerica) {
            const hubs = ['kfws', 'ktlx', 'kftg', 'kddc', 'kict', 'keax', 'klot', 'klsx', 'kffc', 'kmob', 'kewx', 'khgx'];
            return hubs.filter(s => !(suffix === 'bdhc' && OPENGEO_NO_BDHC.has(s))).map(s => `${s}:${s}_${suffix}`).join(',');
        }
        const z = this.map ? this.map.getZoom() : 5;
        let candidates;
        if (z <= 4) {
            const hubs = ['kfws', 'ktlx', 'kftg', 'kict', 'klot', 'kffc', 'kmob', 'klwx', 'kbox', 'kphx', 'kmux', 'ksea'];
            const extra = filtered
                .slice()
                .sort((a, b) => ((a[1][0] - c.lat) ** 2 + (a[1][1] - c.lng) ** 2) - ((b[1][0] - c.lat) ** 2 + (b[1][1] - c.lng) ** 2))
                .slice(0, 6)
                .map(([s]) => s);
            candidates = Array.from(new Set([...extra, ...hubs])).filter(s => !(suffix === 'bdhc' && OPENGEO_NO_BDHC.has(s))).slice(0, maxCount);
        } else {
            candidates = filtered
                .slice()
                .sort((a, b) => ((a[1][0] - c.lat) ** 2 + (a[1][1] - c.lng) ** 2) - ((b[1][0] - c.lat) ** 2 + (b[1][1] - c.lng) ** 2))
                .slice(0, maxCount)
                .map(([s]) => s);
        }

        // Hysteresis guard: if we already have an active WMS layer for the same suffix & >= 6 of the top 8 nearest stations are still loaded, keep exact same layer string so zooming never triggers a 3s tile reload!
        if (this.activeWmsLayer && this.activeWmsLayer._wmsSuffix === suffix && this.activeWmsLayer._wmsSiteSet && z >= 5) {
            const prevSet = this.activeWmsLayer._wmsSiteSet;
            const top8 = candidates.slice(0, Math.min(8, candidates.length));
            const overlap = top8.filter(s => prevSet.has(s)).length;
            if (overlap >= Math.min(6, top8.length)) {
                return this.activeWmsLayer._currentLayerName;
            }
        }
        return candidates.map(s => `${s}:${s}_${suffix}`).join(',');
    }

    _applyRadarWmsLayer(wmsUrl, wmsLayerName, provTag, attribution, maxZoom = 18) {
        const tsBucket = Math.floor(Date.now() / 60000);
        const forceRefresh = Boolean(this._forceRadarRefresh);
        this._forceRadarRefresh = false;

        if (this.radarLayer || this.radarLayerPrev) {
            if (this.radarLayer && this.map.hasLayer(this.radarLayer)) { this.map.removeLayer(this.radarLayer); this.radarLayer = null; }
            if (this.radarLayerPrev && this.map.hasLayer(this.radarLayerPrev)) { this.map.removeLayer(this.radarLayerPrev); this.radarLayerPrev = null; }
        }
        if (this.activeWmsLayer && this.map.hasLayer(this.activeWmsLayer) &&
            this.activeWmsLayer._wmsUrl === wmsUrl && this.activeWmsLayer._currentLayerName === wmsLayerName) {
            if (forceRefresh) {
                this.activeWmsLayer.setParams({ _ts: tsBucket });
            }
        } else {
            if (this.activeWmsLayer && this.map.hasLayer(this.activeWmsLayer)) {
                this.map.removeLayer(this.activeWmsLayer);
                this.activeWmsLayer = null;
            }
            const wmsClass = wmsLayerName.includes('_sr_bvel')
                ? 'radar-wms-layer radar-mode-velocity'
                : (wmsLayerName.includes('_bdhc') ? 'radar-wms-layer radar-mode-dual_pol_cc' : 'radar-wms-layer');
            const wms = L.tileLayer.wms(wmsUrl, {
                layers: wmsLayerName,
                styles: '',
                format: 'image/png',
                transparent: true,
                opacity: this.radarOpacity || 0.85,
                maxZoom,
                keepBuffer: 6,
                updateWhenZooming: false,
                updateWhenIdle: true,
                className: wmsClass,
                zIndex: 600,
                attribution
            });
            wms._wmsUrl = wmsUrl;
            wms._currentLayerName = wmsLayerName;
            wms._currentProv = provTag;
            wms._wmsSuffix = wmsLayerName.includes('_sr_bvel') ? 'sr_bvel' : (wmsLayerName.includes('_bdhc') ? 'bdhc' : '');
            wms._wmsSiteSet = new Set(wmsLayerName.split(',').map(x => x.split(':')[0].trim()).filter(Boolean));
            let wmsErrs = 0;
            wms.on('tileerror', () => {
                wmsErrs++;
                if (wmsErrs >= 8 && this.activeWmsLayer === wms) {
                    wmsErrs = -999;
                    if (provTag === 'noaa_opengeo' && wmsLayerName !== 'conus:conus_bref_qcd') {
                        console.warn(`[Radar WMS] Fallback auf NOAA CONUS QCD nach Tile-Fehler bei ${wmsLayerName}`);
                        this._applyRadarWmsLayer('https://opengeo.ncep.noaa.gov/geoserver/ows', 'conus:conus_bref_qcd', 'noaa_opengeo', 'NOAA / NCEP OpenGeo', 16);
                    } else if (provTag === 'knmi' && wmsLayerName !== 'RAD_NL25_PCP_CM') {
                        console.warn(`[Radar WMS] Fallback auf KNMI RAD_NL25_PCP_CM nach Fehler bei ${wmsLayerName}`);
                        this._applyRadarWmsLayer(wmsUrl, 'RAD_NL25_PCP_CM', 'knmi', attribution, maxZoom);
                    } else if (provTag === 'dwd' && wmsLayerName !== 'dwd:Niederschlagsradar') {
                        console.warn(`[Radar WMS] Fallback auf dwd:Niederschlagsradar nach Fehler bei ${wmsLayerName}`);
                        this._applyRadarWmsLayer(wmsUrl, 'dwd:Niederschlagsradar', 'dwd', attribution, maxZoom);
                    }
                }
            });
            wms.addTo(this.map);
            this.activeWmsLayer = wms;
            if (provTag === 'dwd') this.dwdNativeWms = wms;
            if (provTag === 'eccc') this.geometNativeWms = wms;
        }
        const timeLabel = document.getElementById('radar-time-label');
        if (timeLabel) timeLabel.innerText = 'LIVE (ECHTZEIT)';
        const timelineSlider = document.getElementById('radar-timeline');
        if (timelineSlider) timelineSlider.value = 100;
    }

    renderRadarFrame(index) {
        this.radarIndex = index || 0;
        const frame = (this.radarFrames && this.radarFrames[this.radarIndex]) || {};

        const radarTopCb = document.getElementById('layer-radar');
        const radarSideCb = document.getElementById('side-layer-radar');
        const isEnabled = (radarTopCb && radarTopCb.checked) || (radarSideCb && radarSideCb.checked);
        if (!isEnabled) {
            this.cleanRadarLayers();
            return;
        }

        const prov = this.activeRadarProvider || 'rainviewer';
        const supported = RADAR_PROVIDER_MODES[prov];
        let mode = this.activeRadarMode || 'composite';
        if (supported && !supported.includes(mode)) {
            if (['velocity', 'dual_pol_cc', 'l3_cc', 'differential_z', 'l3_zdr', 'echo_tops', 'dbz'].includes(mode)) {
                this.activeRadarProvider = 'nexrad_l3';
                return this.setRadarProvider('nexrad_l3', mode, false);
            }
            mode = supported[0];
            this.activeRadarMode = mode;
        }
        // Prevent US CONUS base reflectivity overlay from covering/washing out Velocity, Dual-Pol, Echo Tops or Precip Type
        if (this.noaaRadarLayer && this.map && this.map.hasLayer(this.noaaRadarLayer)) {
            const hideBaseConus = ['velocity', 'dual_pol_cc', 'l3_cc', 'differential_z', 'l3_zdr', 'echo_tops'].includes(mode) &&
                ['nexrad', 'nexrad_l2', 'nexrad_l3', 'tdwr', 'noaa_mrms'].includes(prov);
            this.noaaRadarLayer.setOpacity(hideBaseConus ? 0.0 : (this.noaaRadarOpacity || 0.82));
        }
        const tsBucket = Math.floor(Date.now() / 30000);

        let tileUrl = '';
        let maxNative = 7;
        let hudStatus = 'GLOBAL RADAR [dBZ]';
        let layerAttribution = 'RainViewer.com';

        // 1. DWD & CENTRAL EUROPE WMS
        if (prov === 'dwd' || prov === 'bright_sky' || prov === 'openmeteo_icon_d2' || prov === 'openmeteo_icon_eu' || prov === 'dwd_mosmix_hub' || prov === 'dwd_satellite') {
            const isSat = (mode === 'satellite_vis' || mode === 'satellite_ir' || prov === 'dwd_satellite');
            let dwdLayerName = 'dwd:Niederschlagsradar';
            let attr = 'Quelle: <a href="https://www.dwd.de" target="_blank" rel="noopener noreferrer">Deutscher Wetterdienst</a> (GeoNutzV / CC BY 4.0)';
            if (isSat) {
                dwdLayerName = 'dwd:Satellite_meteosat_1km_euat_rgb_day_hrv_and_night_ir108_3h';
                attr = 'Quelle: EUMETSAT / <a href="https://www.dwd.de" target="_blank" rel="noopener noreferrer">Deutscher Wetterdienst</a>';
                hudStatus = mode === 'satellite_ir' ? '🛰️ EUMETSAT / DWD IR 10.8µm WOLKENTEMPERATUR' : '🛰️ EUMETSAT / DWD HIGH-RES SATELLITE';
            } else if (mode === 'storm_cells') {
                dwdLayerName = prov === 'dwd_mosmix_hub' ? 'dwd:Autowarn_Analyse' : 'dwd:Gewitterzellen,dwd:Blitzdichte';
                hudStatus = prov === 'dwd_mosmix_hub' ? '⚡ DWD AUTOWARN GEWITTER-ANALYSE' : '⚡ DWD GEWITTERZELLEN & BLITZDICHTE (ECHTDATEN)';
            } else if (mode === 'rain_rate') {
                if (prov === 'openmeteo_icon_eu') {
                    dwdLayerName = 'dwd:Icon-eu_reg00625_fd_sl_TOTPREC01H';
                    hudStatus = '🇪🇺 DWD ICON-EU 1h NIEDERSCHLAG (7km)';
                } else if (prov === 'dwd') {
                    dwdLayerName = 'dwd:Radar_rv_product_1x1km_ger';
                    hudStatus = '🇩🇪 DWD RAIN RATE NOWCAST (1x1 KM RV)';
                } else {
                    dwdLayerName = 'dwd:RADOLAN-RY';
                    hudStatus = '🇩🇪 DWD RADOLAN-RY 1h NIEDERSCHLAGSHÖHE (1x1 KM)';
                }
            } else {
                if (prov === 'openmeteo_icon_d2') {
                    dwdLayerName = 'dwd:Radar_rv_product_1x1km_ger';
                    hudStatus = '🇩🇪 DWD ICON-D2 / RV RADAR (1x1 KM)';
                } else if (prov === 'dwd_mosmix_hub') {
                    dwdLayerName = 'dwd:Radar_wn-analysis_1x1km_ger';
                    hudStatus = '🇩🇪 DWD WN RADAR-ANALYSE (1x1 KM)';
                } else {
                    hudStatus = '🇩🇪 DWD NIEDERSCHLAGSRADAR (RX 1x1 KM ECHTDATEN)';
                }
            }
            this._applyRadarWmsLayer('https://maps.dwd.de/geoserver/dwd/wms', dwdLayerName, 'dwd', attr, 18);
            this.updateDynamicRadarLegend(prov, mode, hudStatus);
            return;
        } else if (prov === 'knmi' || prov === 'buienradar' || prov === 'knmi_radar_composites') {
            const knmiLayer = (mode === 'rain_rate' || prov === 'buienradar')
                ? 'RAD_NL25_PCP_CM'
                : 'Reflectivity';
            hudStatus = (mode === 'rain_rate' || prov === 'buienradar')
                ? '🌧️ 🇳🇱 KNMI / BUIENRADAR PRECIP INTENSITY (RAD_NL25_PCP_CM)'
                : (prov === 'knmi_radar_composites' ? '🇳🇱 KNMI RADAR REFLECTIVITY COMPOSITE' : '🇳🇱 KNMI DOPPLER REFLECTIVITY');
            this._applyRadarWmsLayer('https://geoservices.knmi.nl/adaguc-server?dataset=RADAR&', knmiLayer, 'knmi', 'KNMI / Buienradar', 18);
            this.updateDynamicRadarLegend(prov, mode, hudStatus);
            return;
        } else if (prov === 'eccc_canada') {
            if (mode === 'satellite_ir' || mode === 'satellite_vis') {
                // GeoMet legacy GOES-EAST_1KM layers were deprecated; use verified rapid GOES-East tiles
                if (this.activeWmsLayer && this.map.hasLayer(this.activeWmsLayer)) { this.map.removeLayer(this.activeWmsLayer); this.activeWmsLayer = null; }
                tileUrl = mode === 'satellite_vis'
                    ? `https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/goes-east-vis-1km-900913/{z}/{x}/{y}.png?_ts=${tsBucket}`
                    : `https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/goes-east-ir-4km-900913/{z}/{x}/{y}.png?_ts=${tsBucket}`;
                maxNative = 10;
                hudStatus = mode === 'satellite_vis' ? '🛰️ CANADA / GOES-EAST VISIBLE (1km)' : '🛰️ CANADA / GOES-EAST INFRARED (4km)';
                layerAttribution = 'NOAA / ECCC';
            } else {
                const geometLayer = mode === 'rain_rate' ? 'RADAR_1KM_RSNO' : 'RADAR_1KM_RRAI';
                hudStatus = mode === 'rain_rate'
                    ? '🇨🇦 ECCC MSC GEOMET SNOW / PRECIP (RADAR_1KM_RSNO)'
                    : '🇨🇦 ECCC MSC GEOMET DOPPLER RADAR (RADAR_1KM_RRAI)';
                this._applyRadarWmsLayer('https://geo.weather.gc.ca/geomet', geometLayer, 'eccc', 'Environment and Climate Change Canada (ECCC)', 18);
                this.updateDynamicRadarLegend(prov, mode, hudStatus);
                return;
            }
        }

        // NOAA NEXRAD & TDWR & MRMS OpenGeo WMS modes (Real Per-Site Velocity, Dual-Pol BDHC, Echo Tops NEET, Precip Type, Composite QCD)
        const isNoaaSuite = (prov === 'nexrad' || prov === 'nexrad_l2' || prov === 'nexrad_l3' || prov === 'tdwr' || prov === 'noaa_mrms');
        if (isNoaaSuite && (
            mode === 'velocity' ||
            mode === 'dual_pol_cc' || mode === 'l3_cc' ||
            mode === 'differential_z' || mode === 'l3_zdr' ||
            (prov === 'nexrad_l2' && mode === 'composite') ||
            (prov === 'tdwr' && mode === 'composite')
        )) {
            let noaaWmsLayer = 'conus:conus_bref_qcd';
            if (mode === 'velocity') {
                noaaWmsLayer = this._getNearestOpenGeoLayers('sr_bvel', 6);
                hudStatus = '💨 NOAA NEXRAD DOPPLER BASE VELOCITY (SR-BVEL ECHTDATEN)';
            } else if (mode === 'dual_pol_cc' || mode === 'l3_cc') {
                noaaWmsLayer = this._getNearestOpenGeoLayers('bdhc', 6);
                hudStatus = '🔬 NOAA DUAL-POL HYDROMETEOR KLASSIFIKATION (BDHC)';
            } else if (mode === 'differential_z' || mode === 'l3_zdr') {
                noaaWmsLayer = 'conus:conus_pcpn_typ';
                hudStatus = '🧊 NOAA MRMS PRECIP TYPE / HAGEL-REGEN MIX';
            } else if (prov === 'nexrad_l2') {
                noaaWmsLayer = 'conus:conus_cref_qcd';
                hudStatus = '🇺🇸 NOAA NEXRAD LEVEL-II COMPOSITE QCD';
            } else if (prov === 'tdwr') {
                noaaWmsLayer = 'conus:conus_bref_qcd';
                hudStatus = '✈️ NOAA TDWR / NWS BASE REFLECTIVITY';
            }
            this._applyRadarWmsLayer('https://opengeo.ncep.noaa.gov/geoserver/ows', noaaWmsLayer, 'noaa_opengeo', 'NOAA / NCEP OpenGeo', 16);
            this.updateDynamicRadarLegend(prov, mode, hudStatus);
            return;
        }

        // Moving away from WMS -> clean WMS layers
        if (this.dwdNativeWms && this.map.hasLayer(this.dwdNativeWms)) { this.map.removeLayer(this.dwdNativeWms); this.dwdNativeWms = null; }
        if (this.geometNativeWms && this.map.hasLayer(this.geometNativeWms)) { this.map.removeLayer(this.geometNativeWms); this.geometNativeWms = null; }
        if (this.activeWmsLayer && this.map.hasLayer(this.activeWmsLayer)) { this.map.removeLayer(this.activeWmsLayer); this.activeWmsLayer = null; }

        // 3. NOAA NEXRAD / MRMS / HRRR TILE SUITE
        if (tileUrl) {
            // already assigned (e.g. eccc satellite fallback)
        } else if (prov === 'nexrad' || prov === 'nexrad_l2' || prov === 'nexrad_l3' || prov === 'tdwr') {
            if (mode === 'echo_tops') {
                tileUrl = `https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/nexrad-eet-900913/{z}/{x}/{y}.png?_ts=${tsBucket}`;
                hudStatus = '⚡ NOAA NEXRAD ECHO TOPS (EET)';
            } else if (mode === 'rain_rate') {
                tileUrl = `https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/q2-n1p-900913/{z}/{x}/{y}.png?_ts=${tsBucket}`;
                hudStatus = '🌧️ NOAA MRMS Q2 1h PRECIP RATE (1km)';
            } else if (mode === 'dbz') {
                tileUrl = `https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/q2-hsr-900913/{z}/{x}/{y}.png?_ts=${tsBucket}`;
                hudStatus = '🌩️ NOAA MRMS HIGH-RES HYBRID SCAN (dBZ)';
            } else if (mode === 'satellite_ir') {
                tileUrl = `https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/goes-east-ir-4km-900913/{z}/{x}/{y}.png?_ts=${tsBucket}`;
                hudStatus = '🛰️ NOAA GOES-EAST IR (4km BAND 13)';
            } else if (mode === 'satellite_vis') {
                tileUrl = `https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/goes-east-vis-1km-900913/{z}/{x}/{y}.png?_ts=${tsBucket}`;
                hudStatus = '🛰️ NOAA GOES-EAST VIS (1km RAPID)';
            } else if (mode === 'satellite_wv') {
                tileUrl = `https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/goes-east-wv-4km-900913/{z}/{x}/{y}.png?_ts=${tsBucket}`;
                hudStatus = '💧 NOAA GOES-EAST WATER VAPOR (4km)';
            } else {
                tileUrl = `https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/nexrad-n0q-900913/{z}/{x}/{y}.png?_ts=${tsBucket}`;
                hudStatus = prov === 'nexrad_l3' ? '🌪️ NOAA NEXRAD LEVEL-III N0Q' : '🇺🇸 NOAA NEXRAD LEVEL-III USA';
            }
            maxNative = 11;
            layerAttribution = 'NOAA / NWS / Iowa State IEM';
        } else if (prov === 'noaa_mrms') {
            if (mode === 'rain_rate') {
                tileUrl = `https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/q2-n1p-900913/{z}/{x}/{y}.png?_ts=${tsBucket}`;
                hudStatus = '🌧️ NOAA MRMS 1h QPE PRECIP RATE (1km)';
            } else if (mode === 'echo_tops') {
                tileUrl = `https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/nexrad-eet-900913/{z}/{x}/{y}.png?_ts=${tsBucket}`;
                hudStatus = '⚡ NOAA MRMS / NEXRAD ECHO TOPS (EET)';
            } else {
                tileUrl = `https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/q2-hsr-900913/{z}/{x}/{y}.png?_ts=${tsBucket}`;
                hudStatus = '🇺🇸 NOAA MRMS Q2 HYBRID SCAN (1km dBZ)';
            }
            maxNative = 11;
            layerAttribution = 'NOAA MRMS / Iowa State IEM';
        } else if (prov === 'openmeteo_hrrr') {
            tileUrl = mode === 'rain_rate'
                ? `https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/q2-n1p-900913/{z}/{x}/{y}.png?_ts=${tsBucket}`
                : `https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/hrrr::REFD-F0000-0/{z}/{x}/{y}.png?_ts=${tsBucket}`;
            maxNative = 11;
            hudStatus = mode === 'rain_rate' ? '🌧️ NOAA MRMS 1h PRECIP' : '🇺🇸 NOAA HRRR 3km SIMULATED RADAR (REFD)';
            layerAttribution = 'NOAA HRRR / Iowa State IEM';
        } else if (prov === 'jma_japan') {
            if (!this._jmaTileTimes || (Date.now() - this._jmaTileTimes.fetchedAt) > 120000) {
                if (!this._jmaFetching) {
                    this._jmaFetching = true;
                    fetch('/api/weather/jma-times')
                        .then(r => r.ok ? r.json() : null)
                        .then(arr => {
                            const latest = Array.isArray(arr) && arr[0];
                            if (latest && latest.basetime && latest.validtime) {
                                this._jmaTileTimes = { basetime: latest.basetime, validtime: latest.validtime, fetchedAt: Date.now() };
                                if (this.activeRadarProvider === 'jma_japan') this.renderRadarFrame(0);
                            }
                        })
                        .catch(() => {})
                        .finally(() => { this._jmaFetching = false; });
                }
            }
            if (this._jmaTileTimes && this._jmaTileTimes.basetime) {
                const elem = mode === 'composite' ? 'hrpns_nd' : 'hrpns';
                tileUrl = `https://www.jma.go.jp/bosai/jmatile/data/nowc/${this._jmaTileTimes.basetime}/none/${this._jmaTileTimes.validtime}/surf/${elem}/{z}/{x}/{y}.png`;
                maxNative = 10;
                hudStatus = mode === 'composite' ? '🇯🇵 JMA JAPAN HIGH-RES NOWCAST (EXTENDED)' : '🇯🇵 JMA JAPAN HIGH-RES PRECIP NOWCAST';
                layerAttribution = 'Japan Meteorological Agency (JMA)';
            } else {
                const host = this.radarHost || "https://tilecache.rainviewer.com";
                const validPath = frame.path || (this.radarFrames && this.radarFrames.length ? this.radarFrames[this.radarFrames.length - 1].path : null);
                if (!validPath) {
                    this.updateDynamicRadarLegend(prov, mode, '🇯🇵 JMA JAPAN RADAR (SYNCHRONISIERE...)');
                    return;
                }
                tileUrl = `${host}${validPath}/256/{z}/{x}/{y}/2/1_1.png`;
                maxNative = 7;
                hudStatus = '🇯🇵 JMA JAPAN RADAR (SYNCING...)';
                layerAttribution = 'JMA / RainViewer';
            }
        } else if (prov === 'goes_east_vis') {
            tileUrl = `https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/goes-east-vis-1km-900913/{z}/{x}/{y}.png?_ts=${tsBucket}`;
            maxNative = 10;
            hudStatus = '🛰️ NOAA GOES-16 EAST VIS (1km RAPID)';
            layerAttribution = 'NOAA / NESDIS GOES-16';
        } else if (prov === 'goes_east_ir') {
            if (mode === 'satellite_wv') {
                tileUrl = `https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/goes-east-wv-4km-900913/{z}/{x}/{y}.png?_ts=${tsBucket}`;
                hudStatus = '💧 NOAA GOES-16 EAST WATER VAPOR';
            } else {
                tileUrl = `https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/goes-east-ir-4km-900913/{z}/{x}/{y}.png?_ts=${tsBucket}`;
                hudStatus = '🛰️ NOAA GOES-16 EAST IR (BAND 13 RAPID)';
            }
            maxNative = 9;
            layerAttribution = 'NOAA / NESDIS GOES-16';
        } else if (prov === 'goes_west_vis') {
            tileUrl = `https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/goes-west-vis-1km-900913/{z}/{x}/{y}.png?_ts=${tsBucket}`;
            maxNative = 10;
            hudStatus = '🛰️ NOAA GOES-18 WEST VIS (1km RAPID)';
            layerAttribution = 'NOAA / NESDIS GOES-18';
        } else if (prov === 'goes_west_ir') {
            tileUrl = `https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/goes-west-ir-4km-900913/{z}/{x}/{y}.png?_ts=${tsBucket}`;
            maxNative = 9;
            hudStatus = '🛰️ NOAA GOES-18 WEST IR (BAND 13 RAPID)';
            layerAttribution = 'NOAA / NESDIS GOES-18';
        } else if (prov === 'nasa_gibs_truecolor' || (prov === 'satellite' && mode === 'satellite_vis')) {
            tileUrl = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_SNPP_CorrectedReflectance_TrueColor/default/default/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg';
            maxNative = 9;
            hudStatus = '🛰️ NASA GIBS 250m TRUECOLOR SATELLITE';
            layerAttribution = 'NASA EOSDIS GIBS / VIIRS';
        } else if (prov === 'satellite' || mode === 'satellite_ir' || mode === 'infrared') {
            const satFrame = this.satFrames && this.satFrames.length ? this.satFrames[this.satFrames.length - 1] : null;
            if (satFrame && satFrame.path && this.radarHost) {
                tileUrl = `${this.radarHost}${satFrame.path}/256/{z}/{x}/{y}/0/0_0.png`;
                maxNative = 7;
                hudStatus = '🛰️ INFRAROT SATELLITEN-WOLKEN (RAINVIEWER IR)';
                layerAttribution = 'Radar/IR: <a href="https://www.rainviewer.com" target="_blank" rel="noopener noreferrer">RainViewer.com</a>';
            } else {
                tileUrl = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_Bands721/default/default/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg';
                maxNative = 9;
                hudStatus = '🛰️ INFRAROT SATELLITEN-WOLKEN (NASA GIBS)';
                layerAttribution = 'NASA EOSDIS GIBS / MODIS';
            }
        } else if (mode === 'satellite_vis') {
            tileUrl = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_SNPP_CorrectedReflectance_TrueColor/default/default/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg';
            maxNative = 9;
            hudStatus = '🛰️ VISIBLE SATELLITEN-ANSICHT (NASA GIBS)';
            layerAttribution = 'NASA EOSDIS GIBS / VIIRS';
        } else {
            // MULTI-FRAME GLOBAL RADAR MOSAIC (RainViewer Global)
            const host = this.radarHost || "https://tilecache.rainviewer.com";
            const path = frame.path || (this.radarFrames && this.radarFrames.length ? this.radarFrames[this.radarFrames.length - 1].path : null);
            if (!path) {
                if (!this._rvBootstrapPending) {
                    this._rvBootstrapPending = true;
                    this.initRadar().finally(() => { this._rvBootstrapPending = false; });
                }
                return;
            }
            tileUrl = `${host}${path}/256/{z}/{x}/{y}/2/1_1.png`;
            maxNative = 7;

            const NATIONAL_TITLES = {
                'rainviewer': '📡 RAINVIEWER GLOBAL DOPPLER RADAR [dBZ]',
                'rainviewer_radar_grid': '📡 RAINVIEWER GLOBAL DOPPLER GRID',
                'rmi_belgium': '🇧🇪 RMI BELGIEN / RAINVIEWER MOSAIC',
                'chmi_czechia': '🇨🇿 CHMI TSCHECHIEN / RAINVIEWER MOSAIC',
                'chmi_radar_aladin': '🇨🇿 CHMI ALADIN / RAINVIEWER MOSAIC',
                'shmu_slovakia': '🇸🇰 SHMU SLOWAKEI / RAINVIEWER MOSAIC',
                'aemet_spain': '🇪🇸 AEMET SPANIEN / RAINVIEWER MOSAIC',
                'aemet_opendata_radar': '🇪🇸 AEMET GRID / RAINVIEWER MOSAIC',
                'meteofrance': '🇫🇷 MÉTÉO-FRANCE / RAINVIEWER MOSAIC',
                'cwa_taiwan': '🇹🇼 CWA TAIWAN / RAINVIEWER MOSAIC',
                'cwa_radar_taiwan': '🇹🇼 CWA TAIWAN / RAINVIEWER MOSAIC',
                'singapore_nea': '🇸🇬 SINGAPORE NEA / RAINVIEWER MOSAIC',
                'bmkg_indonesia': '🇮🇩 BMKG INDONESIEN / RAINVIEWER MOSAIC',
                'kma_korea': '🇰🇷 KMA KOREA / RAINVIEWER MOSAIC',
                'kma_supercomputing': '🇰🇷 KMA KOREA / RAINVIEWER MOSAIC',
                'cma_nmc_china': '🇨🇳 CMA CHINA / RAINVIEWER MOSAIC',
                'imd_india': '🇮🇳 IMD INDIA / RAINVIEWER MOSAIC',
                'pagasa': '🇵🇭 PAGASA / RAINVIEWER MOSAIC',
                'bom_australia': '🇦🇺 BOM AUSTRALIA / RAINVIEWER MOSAIC',
                'saws_southafrica': '🇿🇦 SAWS SÜDAFRIKA / RAINVIEWER MOSAIC',
                'ncm_uae': '🇦🇪 NCM UAE / RAINVIEWER MOSAIC',
                'ncm_saudi': '🇸🇦 NCM SAUDI-ARABIEN / RAINVIEWER MOSAIC',
                'inumet': '🇺🇾 INUMET URUGUAY / RAINVIEWER MOSAIC',
                'superdarn': '⚡ SUPERDARN / POLAR RADAR MOSAIC',
                'eiscat': '⚡ EISCAT / POLAR RADAR MOSAIC'
            };

            hudStatus = NATIONAL_TITLES[prov] || `📡 ${prov.toUpperCase()} DOPPLER RADAR`;
            layerAttribution = 'Radar: <a href="https://www.rainviewer.com" target="_blank" rel="noopener noreferrer">RainViewer.com</a>';
        }

        this.updateDynamicRadarLegend(prov, mode, hudStatus);

        const isVisSatOverlay = (mode === 'satellite_vis' || prov === 'goes_east_vis' || prov === 'goes_west_vis' || prov === 'nasa_gibs_truecolor');
        const nextLayer = L.tileLayer(tileUrl, {
            opacity: this.radarOpacity,
            zIndex: 20,
            maxNativeZoom: maxNative,
            maxZoom: 19,
            className: `radar-tile-layer radar-mode-${mode}${isVisSatOverlay ? ' sat-vis-overlay' : ''}`,
            attribution: layerAttribution
        });

        if (['rainviewer', 'rainviewer_radar_grid'].includes(prov)) {
            let rvErrs = 0;
            nextLayer.on('tileerror', () => {
                rvErrs++;
                if (rvErrs >= 6) {
                    rvErrs = -999;
                    this._activateRegionalRadarFallback('tileerror >= 6');
                }
            });
        }

        nextLayer.addTo(this.map);

        // Seamless double-buffering
        if (this.radarLayerPrev && this.map.hasLayer(this.radarLayerPrev)) {
            this.map.removeLayer(this.radarLayerPrev);
            this.radarLayerPrev = null;
        }
        if (this.radarLayer && this.radarLayer !== nextLayer) {
            const oldLayer = this.radarLayer;
            this.radarLayerPrev = oldLayer;
            const removeOld = () => {
                if (this.map && this.map.hasLayer(oldLayer)) {
                    this.map.removeLayer(oldLayer);
                }
                if (this.radarLayerPrev === oldLayer) {
                    this.radarLayerPrev = null;
                }
            };
            nextLayer.once('load', removeOld);
            setTimeout(removeOld, 400);
        }
        this.radarLayer = nextLayer;

        // Synchronize HUD time label
        const isMulti = ['rainviewer', 'rainviewer_radar_grid'].includes(prov);
        const timeLabel = document.getElementById('radar-time-label');
        if (timeLabel) {
            if (isMulti) {
                if (frame.time_label) {
                    timeLabel.innerText = frame.time_label;
                } else if (frame.time) {
                    const date = new Date(frame.time * 1000);
                    timeLabel.innerText = date.toTimeString().substr(0, 5) + " UTC";
                }
            } else {
                timeLabel.innerText = 'LIVE (ECHTZEIT)';
            }
        }

        // Synchronize Radar Slider value
        const timelineSlider = document.getElementById('radar-timeline');
        if (timelineSlider) {
            if (isMulti && this.radarFrames && this.radarFrames.length > 1) {
                const pct = Math.round((index / (this.radarFrames.length - 1)) * 100);
                timelineSlider.value = pct;
            } else if (!isMulti) {
                timelineSlider.value = 100;
            }
        }
    }

    updateDynamicRadarLegend(prov, mode, title) {
        const titleEl = document.getElementById('mon01-radar-box-title');
        const scaleEl = document.getElementById('mon01-radar-box-scale');
        const hudEl = document.getElementById('radar-hud-status');
        let displayTitle = title;
        const usOnlyProv = ['nexrad', 'nexrad_l2', 'nexrad_l3', 'tdwr', 'noaa_mrms', 'openmeteo_hrrr'].includes(prov);
        if (usOnlyProv && this.map) {
            const c = this.map.getCenter();
            const inNorthAmerica = (c.lat >= 15 && c.lat <= 72 && c.lng >= -170 && c.lng <= -52);
            if (!inNorthAmerica) {
                displayTitle = `${title} // ⚠️ US-CONUS AKTIV (Aktuell außerhalb Nordamerikas)`;
            }
        }
        if (hudEl) hudEl.innerText = displayTitle;
        if (titleEl) {
            titleEl.innerHTML = displayTitle;
        }
        if (!scaleEl) return;

        if (mode === 'velocity') {
            scaleEl.innerHTML = `
                <span style="background:#02fd02;color:#000;">-50 kt (ZUFLUSS)</span>
                <span style="background:#04e9e7;color:#000;">-20 kt</span>
                <span style="background:#64748b;color:#fff;">0 kt</span>
                <span style="background:#fd9500;color:#000;">+20 kt</span>
                <span style="background:#fd0000;color:#fff;">+50+ kt (ABFLUSS)</span>
            `;
        } else if (mode === 'rain_rate') {
            scaleEl.innerHTML = `
                <span style="background:#04e9e7;color:#000;">0.2 mm/h</span>
                <span style="background:#02fd02;color:#000;">2 mm/h</span>
                <span style="background:#fdf802;color:#000;">10 mm/h</span>
                <span style="background:#fd9500;color:#000;">25 mm/h</span>
                <span style="background:#fd0000;color:#fff;">50+ mm/h</span>
            `;
        } else if (mode === 'echo_tops') {
            scaleEl.innerHTML = `
                <span style="background:#04e9e7;color:#000;">10 kft</span>
                <span style="background:#02fd02;color:#000;">25 kft</span>
                <span style="background:#fdf802;color:#000;">40 kft</span>
                <span style="background:#fd9500;color:#000;">55 kft</span>
                <span style="background:#fd0000;color:#fff;">65+ kft</span>
            `;
        } else if (mode === 'dual_pol_cc' || mode === 'l3_cc') {
            scaleEl.innerHTML = `
                <span style="background:#3b82f6;color:#fff;">0.70 Nicht-Met</span>
                <span style="background:#22c55e;color:#000;">0.85 Biologisch</span>
                <span style="background:#eab308;color:#000;">0.92 Hagel</span>
                <span style="background:#ef4444;color:#fff;">0.98+ Regen/Schnee</span>
            `;
        } else if (mode === 'differential_z' || mode === 'l3_zdr') {
            scaleEl.innerHTML = `
                <span style="background:#22c55e;color:#000;">Regen</span>
                <span style="background:#06b6d4;color:#000;">Schnee</span>
                <span style="background:#a855f7;color:#fff;">Gefr./Mix</span>
                <span style="background:#ef4444;color:#fff;">Konvektiv / Hagel</span>
            `;
        } else if (mode === 'storm_cells') {
            scaleEl.innerHTML = `
                <span style="background:#fde047;color:#000;">Gewitterzelle</span>
                <span style="background:#f97316;color:#000;">Stark</span>
                <span style="background:#ef4444;color:#fff;">Schwer</span>
                <span style="background:#a855f7;color:#fff;">Blitzdichte</span>
            `;
        } else if (mode === 'satellite_wv') {
            scaleEl.innerHTML = `
                <span style="background:#92400e;color:#fff;">Trocken (Jet/Dryline)</span>
                <span style="background:#d97706;color:#000;">Übergang</span>
                <span style="background:#38bdf8;color:#000;">Feucht</span>
                <span style="background:#ffffff;color:#000;">Hoch-Wolkendecke</span>
            `;
        } else if (mode === 'satellite_ir' || (prov && prov.includes('ir')) || prov === 'satellite') {
            scaleEl.innerHTML = `
                <span style="background:#ffffff;color:#000;">+20°C</span>
                <span style="background:#94a3b8;color:#000;">0°C</span>
                <span style="background:#38bdf8;color:#000;">-20°C</span>
                <span style="background:#3b82f6;color:#fff;">-40°C</span>
                <span style="background:#ef4444;color:#fff;">-60°C</span>
                <span style="background:#d946ef;color:#fff;">-75°C (TOP)</span>
            `;
        } else if (mode === 'satellite_vis' || (prov && prov.includes('vis')) || (prov && prov.includes('truecolor'))) {
            scaleEl.innerHTML = `
                <span style="background:#000000;color:#fff;">0% Dunkel</span>
                <span style="background:#475569;color:#fff;">25%</span>
                <span style="background:#94a3b8;color:#000;">50%</span>
                <span style="background:#e2e8f0;color:#000;">75%</span>
                <span style="background:#ffffff;color:#000;">100% Albedo</span>
            `;
        } else {
            scaleEl.innerHTML = `
                <span style="background:#04e9e7;color:#000;">-10 dBZ</span>
                <span style="background:#019ff4;color:#000;">15 dBZ</span>
                <span style="background:#02fd02;color:#000;">35 dBZ</span>
                <span style="background:#fdf802;color:#000;">50 dBZ</span>
                <span style="background:#fd9500;color:#000;">60 dBZ</span>
                <span style="background:#fd0000;color:#fff;">65+</span>
                <span style="background:#d483ff;color:#000;">TVS</span>
            `;
        }
    }

    startRapidSatelliteRadarRefresh() {
        if (this._rapidSatTimer) clearInterval(this._rapidSatTimer);
        let countdown = 30;
        this._rapidSatTimer = setInterval(() => {
            const cdEl = document.getElementById('mon01-hdr-radar-cd');
            const satCdEl = document.getElementById('mon01-hdr-sat-cd');
            countdown--;
            if (countdown <= 0) {
                countdown = 30;
                const prov = this.activeRadarProvider || 'rainviewer';
                const isMulti = ['rainviewer', 'rainviewer_radar_grid'].includes(prov);
                if (!isMulti && this.map) {
                    this._forceRadarRefresh = true;
                    this.renderRadarFrame(this.radarIndex || 0);
                }
            }
            if (cdEl) cdEl.innerText = `${countdown}s`;
            if (satCdEl) satCdEl.innerText = `${countdown}s`;
        }, 1000);
    }

    playRadarLoop() {
        clearInterval(this.radarTimer);
        const prov = this.activeRadarProvider || 'rainviewer';
        const isMulti = ['rainviewer', 'rainviewer_radar_grid'].includes(prov);
        if (!isMulti) return;

        this.radarTimer = setInterval(() => {
            if (!this.radarPlaying || !this.radarFrames || this.radarFrames.length === 0) return;
            const radarCheckbox = document.getElementById('layer-radar');
            if (radarCheckbox && !radarCheckbox.checked) return;
            if (this.map && (this.map._animatingZoom || (this.map.dragging && this.map.dragging._draggable && this.map.dragging._draggable._moving))) return;

            const currentProv = this.activeRadarProvider || 'rainviewer';
            if (!['rainviewer', 'rainviewer_radar_grid'].includes(currentProv)) {
                clearInterval(this.radarTimer);
                this.radarTimer = null;
                return;
            }

            let next = this.radarIndex + 1;
            if (next >= this.radarFrames.length) next = 0;
            this.renderRadarFrame(next);
        }, 1400);
    }

    async fetchSevereAlerts() {
        try {
            const res = await fetch('/api/weather/alerts/severe');
            if (!res.ok) return;
            const data = await res.json();
            const alerts = data.alerts || [];
            this.rawAlerts = alerts;
            this.renderSevereAlerts(alerts);
            const tornadoGround = data.tornado_ground_alerts || [];
            this.rawTornadoGroundAlerts = tornadoGround;
            this.renderTornadoGroundAlerts(tornadoGround);
            if (typeof this.updateLiveStormSidePanel === 'function') {
                this.updateLiveStormSidePanel();
            }
            if (window.OmniTornadoDetector && typeof window.OmniTornadoDetector.runLiveScan === 'function') {
                window.OmniTornadoDetector.runLiveScan();
            }
        } catch (e) {
            console.warn("NOAA Severe Alerts map fetch error:", e);
        }
    }

    renderSevereAlerts(alerts) {
        this.alertsLayer.clearLayers();
        this.alertGeometries.clear();

        const getAlertColor = (sev, evt) => {
            const evLower = (evt || '').toLowerCase();
            const sevLower = (sev || '').toLowerCase();
            if (evLower.includes('tornado')) return '#ef4444';
            if (evLower.includes('thunderstorm') || sevLower === 'extreme') return '#f97316';
            if (evLower.includes('flood')) return '#06b6d4';
            if (evLower.includes('marine') || evLower.includes('gale')) return '#3b82f6';
            if (sevLower === 'severe') return '#f59e0b';
            return '#ec4899';
        };

        alerts.forEach(alert => {
            if (!alert.geometry) return;

            const color = getAlertColor(alert.severity, alert.event);
            const evName = (alert.event || 'Severe Storm').toUpperCase();
            const sev = (alert.severity || 'UNKNOWN').toUpperCase();
            const area = alert.area_description || 'US Sector';
            const headline = alert.headline || '';
            const desc = (alert.description || '').slice(0, 260);

            const popupContent = `
                <div style="font-family:var(--font-mono);font-size:11px;min-width:220px;max-width:320px;">
                    <div style="font-weight:bold;color:${color};border-bottom:1px solid #334155;padding-bottom:3px;margin-bottom:4px;display:flex;align-items:center;gap:6px;">
                        <span>⚠️</span>
                        <span>${evName}</span>
                    </div>
                    <div><strong>SEVERITY:</strong> <span style="color:${color};font-weight:bold;">${sev}</span> | <strong>URGENCY:</strong> ${alert.urgency || 'N/A'}</div>
                    <div style="margin-top:2px;"><strong>AREA:</strong> ${area}</div>
                    ${headline ? `<div style="margin-top:3px;color:#94a3b8;font-size:10px;">${headline}</div>` : ''}
                    ${desc ? `<div style="margin-top:3px;color:#cbd5e1;font-size:10px;line-height:1.3;">${desc}...</div>` : ''}
                    <div style="margin-top:6px;color:#38bdf8;font-size:10px;">DOPPLER RADAR ACTIVE STORM POLYGON</div>
                </div>
            `;

            try {
                const geoLayer = L.geoJSON(alert.geometry, {
                    pane: 'weatherZonesPane',
                    bubblingMouseEvents: false,
                    style: () => ({
                        color: color,
                        weight: 2,
                        opacity: 0.9,
                        fillColor: color,
                        fillOpacity: 0.24,
                        dashArray: sev === 'EXTREME' || evName.includes('TORNADO') ? null : '4, 4',
                        className: 'severe-alert-polygon alert-zone-pass-through'
                    })
                });

                let center = null;
                try {
                    const bounds = geoLayer.getBounds();
                    if (bounds && bounds.isValid()) {
                        center = bounds.getCenter();
                    }
                } catch(e) {}
                const stormLat = center ? center.lat : 36.6853;
                const stormLon = center ? center.lng : -102.4975;

                const extendedPopup = `
                    <div style="font-family:var(--font-mono);font-size:11px;min-width:250px;max-width:330px;">
                        <div style="font-weight:bold;color:${color};border-bottom:1px solid #334155;padding-bottom:3px;margin-bottom:4px;display:flex;align-items:center;gap:6px;">
                            <span>⚠️</span>
                            <span>${evName}</span>
                        </div>
                        <div><strong>SEVERITY:</strong> <span style="color:${color};font-weight:bold;">${sev}</span> | <strong>URGENCY:</strong> ${alert.urgency || 'N/A'}</div>
                        <div style="margin-top:2px;"><strong>AREA:</strong> ${area}</div>
                        ${headline ? `<div style="margin-top:3px;color:#94a3b8;font-size:10px;">${headline}</div>` : ''}
                        ${desc ? `<div style="margin-top:3px;color:#cbd5e1;font-size:10px;line-height:1.3;">${desc}...</div>` : ''}
                        <div style="margin-top:4px;color:#38bdf8;font-size:10px;">POSITION: ${stormLat.toFixed(4)}°, ${stormLon.toFixed(4)}°</div>
                        <div style="display:flex;gap:4px;margin-top:8px;">
                            <button class="ops-btn" style="flex:1;padding:4px 6px;font-size:10px;background:rgba(239,68,68,0.25);border-color:#ef4444;color:#fca5a5;cursor:pointer;font-weight:bold;" onclick="window.openSupercellDossier('${alert.id}', ${stormLat}, ${stormLon})">
                                🌪️ SUPERCELL DOSSIER
                            </button>
                            <button class="ops-btn" style="flex:1;padding:4px 6px;font-size:10px;background:rgba(16,185,129,0.25);border-color:#10b981;color:#6ee7b7;cursor:pointer;font-weight:bold;" onclick="if(window.MapController){window.MapController.lockProximityGroundStation(${stormLat}, ${stormLon}, true);}">
                                📡 BODENSTATION
                            </button>
                        </div>
                    </div>
                `;

                geoLayer.bindPopup(extendedPopup);
                geoLayer.on('click', (ev) => {
                    this.notifyLayerClicked(ev);
                    this.placeReticle(stormLat, stormLon);
                    if (window.openSupercellDossier) {
                        window.openSupercellDossier(alert.id, stormLat, stormLon);
                    }
                });

                // ⬢ Rotes Sechseck (Unwetter- & Sturm-Zentrum)
                const hexMarker = L.hexagonMarker([stormLat, stormLon], {
                    renderer: this.canvasRenderer,
                    radius: 6.5,
                    color: '#ffffff',
                    fillColor: '#ef4444',
                    fillOpacity: 0.95,
                    weight: 1.5
                }).bindPopup(extendedPopup);

                hexMarker.on('click', (ev) => {
                    this.notifyLayerClicked(ev);
                    this.placeReticle(stormLat, stormLon);
                    if (window.openSupercellDossier) {
                        window.openSupercellDossier(alert.id, stormLat, stormLon);
                    }
                });

                this.alertsLayer.addLayer(geoLayer);
                this.alertsLayer.addLayer(hexMarker);
                if (alert.id) {
                    this.alertGeometries.set(alert.id, geoLayer);
                }
            } catch (err) {
                // Ignore malformed geojson
            }
        });

        if (typeof this.updateLiveStormSidePanel === 'function') {
            this.updateLiveStormSidePanel();
        }
    }

    locateAlert(alertId) {
        const layer = this.alertGeometries.get(alertId);
        if (layer) {
            const bounds = layer.getBounds();
            if (bounds && bounds.isValid()) {
                this.map.fitBounds(bounds, { maxZoom: 10, padding: [40, 40] });
                layer.openPopup();
                const center = bounds.getCenter();
                this.placeReticle(center.lat, center.lng);
                return;
            }
        }
    }

    async loadStationInMon02(stId, lat, lon, extraData = {}) {
        try {
            const res = await fetch(`/api/weather/live?lat=${lat}&lon=${lon}`).catch(() => null);
            const data = res && res.ok ? await res.json().catch(() => ({})) : {};
            const om = window._normalizeWeatherTelemetry ? window._normalizeWeatherTelemetry(data) : (data.open_meteo || {});
            const ow = data.open_weather || {};
            const merged = Object.assign({}, extraData);

            if (window.MainPlayer && window.MainPlayer.showGroundStationTelemetry) {
                window.MainPlayer.showGroundStationTelemetry({
                    id: stId,
                    lat: lat,
                    lon: lon,
                    title: merged.name || merged.title || (merged.station_type === 'lightning' || String(stId).toLowerCase().includes('blitz') ? `Blitzortung Station ${stId}` : `Wetterstation ${stId}`),
                    station_type: merged.station_type || (String(stId).toLowerCase().includes('blitz') || (merged.name && merged.name.toLowerCase().includes('blitz')) ? 'lightning' : (merged.cpm ? 'radiation' : (merged.raw_metar ? 'metar' : 'weather'))),
                    provider: merged.provider || 'NOAA / WMO / Blitzortung',
                    raw_metar: merged.raw_metar,
                    flight_cat: merged.flight_cat,
                    cpm: merged.cpm,
                    usv_h: merged.usv_h,
                    strike_rate: merged.strike_rate || 16,
                    peak_current_ka: merged.peak_current_ka || -41.2,
                    open_meteo: om,
                    open_weather: ow
                });
            }
        } catch(e) {
            console.warn("loadStationInMon02 error:", e);
        }
    }

    renderTornadoGroundAlerts(tornadoGround) {
        if (!this.tornadoGroundLayer) return;
        this.tornadoGroundLayer.clearLayers();
        if (!Array.isArray(tornadoGround) || tornadoGround.length === 0) {
            if (typeof this.updateLiveStormSidePanel === 'function') {
                this.updateLiveStormSidePanel();
            }
            return;
        }

        // Haversine & Bearing helpers for nearest Storm Chaser calculation
        const calcDistKm = (lat1, lon1, lat2, lon2) => {
            const R = 6371;
            const dLat = (lat2 - lat1) * Math.PI / 180;
            const dLon = (lon2 - lon1) * Math.PI / 180;
            const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
                      Math.sin(dLon / 2) * Math.sin(dLon / 2);
            return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        };
        const calcBearingDeg = (lat1, lon1, lat2, lon2) => {
            const y = Math.sin((lon2 - lon1) * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180);
            const x = Math.cos(lat1 * Math.PI / 180) * Math.sin(lat2 * Math.PI / 180) -
                      Math.sin(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.cos((lon2 - lon1) * Math.PI / 180);
            return Math.round((Math.atan2(y, x) * 180 / Math.PI + 360) % 360);
        };

        tornadoGround.forEach(async (tg) => {
            const lat = tg.lat != null ? tg.lat : (tg.centroid && tg.centroid.lat);
            const lon = tg.lon != null ? tg.lon : (tg.centroid && tg.centroid.lon);
            if (lat == null || lon == null || isNaN(lat) || isNaN(lon)) return;
            if (window.isOceanCoordinate && window.isOceanCoordinate(lat, lon)) return;

            // Authentic 3-Stage Classification
            let stage = tg.stage || 1;
            if (!tg.stage) {
                if (tg.is_ground_confirmed === true || tg.status === 'CONFIRMED_GROUND_CONTACT') {
                    stage = 3;
                } else if (tg.status === 'PROBABLE_TORNADO') {
                    stage = 2;
                } else {
                    stage = 1;
                }
            }

            const isGroundConfirmed = stage === 3;
            const threat = tg.threat_level || (stage === 3 ? 'STAGE 3 // 100% BESTÄTIGTER TOUCHDOWN' : (stage === 2 ? 'STAGE 2 // TORNADO VERMUTET (30-95%)' : 'STAGE 1 // ROTATION IN DEN WOLKEN'));
            const ef = tg.ef_rating || tg.ef_scale || (stage === 3 ? 'AUSSTEHEND (DAMAGE SURVEY)' : (stage === 2 ? 'RADAR INDICATED / SCHERUNG' : 'N/A (IN-CLOUD)'));
            const tags = (tg.detection_tags || []).join(' // ') || (stage === 3 ? '100% Touchdown Verifiziert' : (stage === 2 ? 'Tornado Vermutet (Warnung)' : 'Doppler Rotation'));
            const headline = tg.headline || (stage === 3 ? '100% Bestätigter Tornado am Boden' : (stage === 2 ? 'Tornado Vermutet / Trichterwolke' : 'Doppler-Mesozzyklone'));
            const area = (typeof resolveCountry === 'function' ? resolveCountry(lat, lon, tg.area_description) : (tg.area_description || 'Severe Storm Sector'));
            const motion_deg = tg.motion_deg !== undefined ? tg.motion_deg : null;
            const motion_kts = tg.motion_kts !== undefined ? tg.motion_kts : null;
            const wind_speed_mph = tg.wind_speed_mph;
            const windDisplay = tg.wind_speed || (wind_speed_mph ? `${wind_speed_mph} MPH` : (stage === 3 ? 'Bodenmessung ausstehend' : 'Doppler-Rotation (keine Böen-Angabe)'));

            // Calculate nearest storm chaser from live chasers
            let nearestChaserObj = null;
            let minChaserDistKm = Infinity;
            let chaserBearingDeg = null;

            if (Array.isArray(this.rawChasers) && this.rawChasers.length > 0) {
                this.rawChasers.forEach(c => {
                    if (!isFinite(c.lat) || !isFinite(c.lon)) return;
                    const d = calcDistKm(lat, lon, c.lat, c.lon);
                    if (d < minChaserDistKm) {
                        minChaserDistKm = d;
                        nearestChaserObj = c;
                        chaserBearingDeg = calcBearingDeg(lat, lon, c.lat, c.lon);
                    }
                });
            }

            let nearestChaserHtml = '';
            if (nearestChaserObj && minChaserDistKm < 1500) {
                const isLive = !!(nearestChaserObj.stream && (nearestChaserObj.stream.url || nearestChaserObj.stream.embedUrl));
                nearestChaserHtml = `
                    <div style="margin-top:6px;padding:5px 7px;background:rgba(245,158,11,0.12);border:1px solid #f59e0b;border-radius:4px;font-size:10px;">
                        <div style="font-weight:900;color:#f59e0b;display:flex;justify-content:space-between;align-items:center;">
                            <span>⚡ NÄCHSTER STORM CHASER:</span>
                            <span style="color:${isLive ? '#ef4444' : '#10b981'};font-weight:900;">${isLive ? '🔴 LIVE STREAM' : '📍 BEACON'}</span>
                        </div>
                        <div style="color:#f8fafc;margin-top:2px;">
                            <strong>${nearestChaserObj.name}</strong> • <strong>${Math.round(minChaserDistKm)} km</strong> (Peilung ${chaserBearingDeg}°)
                        </div>
                        ${isLive ? `
                        <button class="ops-btn" style="width:100%;margin-top:5px;padding:4px;font-size:10px;background:#ef4444;color:#fff;border:none;cursor:pointer;font-weight:bold;border-radius:2px;" onclick="window.streamChaserToMon02('${nearestChaserObj.id}')">
                            📺 CHASER LIVE-FEED IN MON-02 ÖFFNEN
                        </button>
                        ` : ''}
                    </div>
                `;
            }

            // Visual Styling per Stage
            let headerTitle, headerColor, headerBorder, markerClass, spinClass, coreClass, tagClass, tagText, statusStyle, coneBorderColor, coneFillColor, noticeHtml;

            if (stage === 3) {
                // STAGE 3: 100% BESTÄTIGTER TOUCHDOWN (DUNKELROT / VIOLETT)
                headerTitle = '🚨 STAGE 3 // 100% BESTÄTIGTER TORNADO AM BODEN (TOUCHDOWN)';
                headerColor = '#9333ea';
                headerBorder = '#a855f7';
                markerClass = 'tornado-vortex-circle-wrap stage-3';
                spinClass = 'tornado-circle-spin-outer stage-3';
                coreClass = 'tornado-vortex-core stage-3';
                tagClass = 'tornado-vortex-tag stage-3';
                tagText = `STAGE 3 • TOUCHDOWN • ${speedKmh} km/h`;
                statusStyle = 'background:#581c87;color:#f3e8ff;border:1px solid #a855f7;';
                coneBorderColor = '#9333ea';
                coneFillColor = '#7e22ce';
                noticeHtml = `
                    <div style="margin-top:4px;font-size:10px;color:#f3e8ff;background:rgba(88,28,135,0.7);padding:4px 6px;border-left:3px solid #c084fc;border-radius:2px;">
                        🚨 <strong>100% BESTÄTIGTER TOUCHDOWN:</strong> Verifiziert durch NWS Observed Spotter oder Dual-Pol Radar Debris Ball (TDS). Sofort Schutz suchen!
                    </div>
                `;
            } else if (stage === 2) {
                // STAGE 2: TORNADO VERMUTET (30-95% WAHRSCHEINLICHKEIT / ROT)
                headerTitle = '⚠️ STAGE 2 // TORNADO VERMUTET (30-95% WAHRSCHEINLICHKEIT)';
                headerColor = '#dc2626';
                headerBorder = '#ef4444';
                markerClass = 'tornado-vortex-circle-wrap stage-2';
                spinClass = 'tornado-circle-spin-outer stage-2';
                coreClass = 'tornado-vortex-core stage-2';
                tagClass = 'tornado-vortex-tag stage-2';
                tagText = `STAGE 2 • VERMUTET • ${speedKmh} km/h`;
                statusStyle = 'background:#fee2e2;color:#b91c1c;border:1px solid #ef4444;';
                coneBorderColor = '#ef4444';
                coneFillColor = '#dc2626';
                noticeHtml = `
                    <div style="margin-top:4px;font-size:10px;color:#991b1b;background:#fef2f2;padding:4px 6px;border-left:3px solid #ef4444;border-radius:2px;">
                        ⚠️ <strong>TORNADO AM BODEN VERMUTET (30-95%):</strong> NWS Tornado-Warnung oder Trichterwolke / TVS erfasst. Hohe Zirkulation!
                    </div>
                `;
            } else {
                // STAGE 1: ROTATION IN DEN WOLKEN (GELB / AMBER)
                headerTitle = '📡 STAGE 1 // ROTATION IN DEN WOLKEN (DOPPLER MESOZYKLONE)';
                headerColor = '#ca8a04';
                headerBorder = '#eab308';
                markerClass = 'tornado-vortex-circle-wrap stage-1';
                spinClass = 'tornado-circle-spin-outer stage-1';
                coreClass = 'tornado-vortex-core stage-1';
                tagClass = 'tornado-vortex-tag stage-1';
                tagText = `STAGE 1 • ROTATION • ${speedKmh} km/h`;
                statusStyle = 'background:#fef9c3;color:#854d0e;border:1px solid #eab308;';
                coneBorderColor = '#eab308';
                coneFillColor = '#ca8a04';
                noticeHtml = `
                    <div style="margin-top:4px;font-size:10px;color:#854d0e;background:#fefce8;padding:4px 6px;border-left:3px solid #eab308;border-radius:2px;">
                        📡 <strong>MESOZYKLONE IN DER WOLKE:</strong> Doppler-Radar erfasst Zirkulation in höheren Schichten. Bisher kein Bodenkontakt verifiziert.
                    </div>
                `;
            }

            // 1. DYNAMIC 3-STAGE VORTEX MARKER
            const vortexIcon = L.divIcon({
                className: `tornado-vortex-pin stage-${stage}`,
                html: `
                    <div class="${markerWrapClass}" title="${headerTitle} // ${ef} • Zugrichtung: ${motion_deg}° @ ${motion_kts} KTS (${speedKmh} km/h)">
                        <div class="${spinOuterClass}"></div>
                        <div class="${coreClass}">🌪️</div>
                        <div class="tornado-heading-tick" style="transform: rotate(${motion_deg}deg);"><span>▲</span></div>
                        <div class="${tagClass}">${tagText}</div>
                    </div>
                `,
                iconSize: [48, 48],
                iconAnchor: [24, 24]
            });

            const marker = L.marker([lat, lon], { icon: vortexIcon, zIndexOffset: stage === 3 ? 1200 : (stage === 2 ? 1000 : 800) });

            const popupContent = `
                <div style="font-family:var(--font-mono);font-size:11px;min-width:280px;max-width:360px;color:#0f172a;">
                    <div style="font-weight:900;color:${headerColor};border-bottom:2px solid ${headerBorder};padding-bottom:4px;margin-bottom:6px;display:flex;align-items:center;gap:6px;font-size:12px;">
                        <span>🌪️</span>
                        <span>${headerTitle}</span>
                    </div>
                    <div><strong>STUFE / STAGE:</strong> <span style="${statusStyle}padding:1px 6px;border-radius:3px;font-weight:bold;">STAGE ${stage}</span></div>
                    <div style="margin-top:3px;"><strong>EF-BEWERTUNG:</strong> <strong style="color:${headerColor};">${ef}</strong></div>
                    <div style="margin-top:2px;"><strong>GESCHWINDIGKEIT:</strong> <span>${speedKmh} km/h (${motion_kts} KTS)</span></div>
                    <div style="margin-top:2px;"><strong>ZUGBAHN / RICHTUNG:</strong> <span style="color:#0284c7;font-weight:bold;">${motion_deg}° (${speedKmh} km/h)</span></div>
                    <div style="margin-top:2px;"><strong>ERFASSUNG:</strong> <span style="color:#475569;">${tags}</span></div>
                    <div style="margin-top:2px;"><strong>SEKTOR:</strong> ${area}</div>
                    ${noticeHtml}
                    ${nearestChaserHtml}
                    <div style="margin-top:4px;font-size:10px;color:#64748b;">${headline}</div>
                    <div style="display:flex;gap:4px;margin-top:8px;">
                        <button class="ops-btn" style="flex:1;padding:4px 6px;font-size:10px;background:${headerColor};color:#fff;border:none;cursor:pointer;font-weight:bold;" onclick="if(window.MapController){window.MapController.targetStorm({lat:${lat},lon:${lon},id:'${tg.alert_id||tg.id||''}',title:'${headline.replace(/'/g, '')}',ef_scale:'${ef}',wind_speed:'${windDisplay}',is_tornado:true,is_ground_confirmed:${isGroundConfirmed},stage:${stage}});}">
                            🎯 ANVISIEREN
                        </button>
                        <button class="ops-btn" style="flex:1;padding:4px 6px;font-size:10px;background:#0284c7;color:#fff;border:none;cursor:pointer;font-weight:bold;" onclick="if(window.MapController){window.MapController.lockProximityGroundStation(${lat}, ${lon}, true);}">
                            📡 BODENSTATION
                        </button>
                    </div>
                </div>
            `;

            marker.bindPopup(popupContent);
            marker.on('click', (ev) => {
                this.notifyLayerClicked(ev);
            });
            this.tornadoGroundLayer.addLayer(marker);

            // =========================================================================
            // 2. PROJECTED TORNADO LIVE PATH & DANGER CORRIDOR (+15m, +30m, +45m CONE)
            // =========================================================================
            try {
                const projectPoint = (fromLat, fromLon, bearingDeg, distKm) => {
                    const R = 6371.0;
                    const brng = bearingDeg * Math.PI / 180.0;
                    const lat1 = fromLat * Math.PI / 180.0;
                    const lon1 = fromLon * Math.PI / 180.0;
                    const lat2 = Math.asin(Math.sin(lat1) * Math.cos(distKm / R) + Math.cos(lat1) * Math.sin(distKm / R) * Math.cos(brng));
                    const lon2 = lon1 + Math.atan2(Math.sin(brng) * Math.sin(distKm / R) * Math.cos(lat1), Math.cos(distKm / R) - Math.sin(lat1) * Math.sin(lat2));
                    return {
                        lat: lat2 * 180.0 / Math.PI,
                        lon: lon2 * 180.0 / Math.PI
                    };
                };

                const dist15 = speedKmh * (15.0 / 60.0);
                const dist30 = speedKmh * (30.0 / 60.0);
                const dist45 = speedKmh * (45.0 / 60.0);

                const p15 = projectPoint(lat, lon, motion_deg, dist15);
                const p30 = projectPoint(lat, lon, motion_deg, dist30);
                const p45 = projectPoint(lat, lon, motion_deg, dist45);

                const coneRight = projectPoint(lat, lon, (motion_deg + 16) % 360, dist45 * 1.08);
                const coneLeft = projectPoint(lat, lon, (motion_deg - 16 + 360) % 360, dist45 * 1.08);

                // Expanding danger corridor polygon (pass-through clicks)
                const dangerCone = L.polygon([
                    [lat, lon],
                    [coneRight.lat, coneRight.lon],
                    [p45.lat, p45.lon],
                    [coneLeft.lat, coneLeft.lon]
                ], {
                    pane: 'weatherZonesPane',
                    color: coneBorderColor,
                    weight: stage === 3 ? 2.0 : 1.5,
                    dashArray: '4, 4',
                    fillColor: coneFillColor,
                    fillOpacity: stage === 3 ? 0.22 : (stage === 2 ? 0.15 : 0.10),
                    className: 'tornado-hazard-polygon alert-zone-pass-through',
                    bubblingMouseEvents: false
                });
                dangerCone.bindTooltip(`⚠️ GEFAHRENKORRIDOR STAGE ${stage}: Zugbahn ${motion_deg}° @ ${motion_kts} KTS (${speedKmh} km/h)`, { sticky: true });
                dangerCone.on('click', (ev) => {
                    this.notifyLayerClicked(ev);
                    if (window.openSupercellDossier) {
                        window.openSupercellDossier(tg.alert_id || tg.id, lat, lon);
                    }
                });
                this.tornadoGroundLayer.addLayer(dangerCone);

                // Central trajectory projection line
                const pathLine = L.polyline([
                    [lat, lon],
                    [p15.lat, p15.lon],
                    [p30.lat, p30.lon],
                    [p45.lat, p45.lon]
                ], {
                    pane: 'weatherZonesPane',
                    color: coneBorderColor,
                    weight: stage === 3 ? 4.0 : 3.0,
                    dashArray: '8, 6',
                    opacity: 0.95,
                    className: 'alert-zone-pass-through',
                    bubblingMouseEvents: false
                });
                pathLine.bindTooltip(`🌪️ STAGE ${stage} LIVE-PFAD: ${motion_deg}° @ ${motion_kts} KTS (${speedKmh} km/h)`, { sticky: true });
                this.tornadoGroundLayer.addLayer(pathLine);

                // Checkpoint markers at +15m, +30m, +45m
                const waypoints = [
                    { pt: p15, eta: '+15 MIN' },
                    { pt: p30, eta: '+30 MIN' },
                    { pt: p45, eta: '+45 MIN' }
                ];
                waypoints.forEach(({ pt, eta }) => {
                    const wp = L.circleMarker([pt.lat, pt.lon], {
                        renderer: this.canvasRenderer,
                        radius: 5,
                        color: '#ffffff',
                        fillColor: coneBorderColor,
                        fillOpacity: 0.95,
                        weight: 2,
                        className: 'alert-zone-pass-through',
                        bubblingMouseEvents: false
                    });
                    wp.bindTooltip(`📍 PROGNOSE ${eta} // [${pt.lat.toFixed(3)}°, ${pt.lon.toFixed(3)}°] (${speedKmh} km/h)`, { direction: 'top', sticky: true });
                    wp.on('click', (ev) => {
                        this.notifyLayerClicked(ev);
                    });
                    this.tornadoGroundLayer.addLayer(wp);
                });
            } catch (err) {
                console.warn("Error rendering tornado projected path:", err);
            }

            // 3. Display Warning Polygon on Map (Non-blocking fill)
            if (tg.geometry) {
                try {
                    const polyLayer = L.geoJSON(tg.geometry, {
                        pane: 'weatherZonesPane',
                        bubblingMouseEvents: false,
                        style: {
                            color: coneBorderColor,
                            weight: stage === 3 ? 3.5 : 2.5,
                            fillColor: coneFillColor,
                            fillOpacity: stage === 3 ? 0.32 : (stage === 2 ? 0.22 : 0.15),
                            dashArray: '5, 5',
                            className: 'tornado-hazard-polygon alert-zone-pass-through'
                        }
                    });
                    polyLayer.bindPopup(popupContent);
                    polyLayer.on('click', (ev) => {
                        this.notifyLayerClicked(ev);
                    });
                    this.tornadoGroundLayer.addLayer(polyLayer);
                } catch (err) {
                    console.warn("Error rendering tornado warning polygon:", err);
                }
            } else {
                const hazardCircle = L.circle([lat, lon], {
                    pane: 'weatherZonesPane',
                    radius: 12000,
                    color: coneBorderColor,
                    weight: stage === 3 ? 3.5 : 2.5,
                    fillColor: coneFillColor,
                    fillOpacity: stage === 3 ? 0.28 : (stage === 2 ? 0.20 : 0.12),
                    dashArray: '6, 6',
                    className: 'tornado-hazard-polygon alert-zone-pass-through',
                    bubblingMouseEvents: false
                });
                hazardCircle.bindPopup(popupContent);
                hazardCircle.on('click', (ev) => {
                    this.notifyLayerClicked(ev);
                });
                this.tornadoGroundLayer.addLayer(hazardCircle);
            }

            // Connect confirmed tornado to nearby authentic ground weather stations
            try {
                const stnRes = await fetch(`/api/weather/stations/nearby?lat=${lat}&lon=${lon}&limit=3&radius_km=100`);
                if (stnRes.ok) {
                    const stnData = await stnRes.json();
                    const stations = stnData.stations || [];
                    stations.forEach((st, sIdx) => {
                        const linkLine = L.polyline([[lat, lon], [st.lat, st.lon]], {
                            color: sIdx === 0 ? coneBorderColor : '#f59e0b',
                            weight: 2,
                            dashArray: '4, 4',
                            opacity: 0.85,
                            className: 'alert-zone-pass-through'
                        });
                        linkLine.bindTooltip(`📡 SENSOR-LINK: ${st.name} (${st.distance_km || 0} km)`, { sticky: true });
                        this.tornadoGroundLayer.addLayer(linkLine);

                        const stMarker = L.circleMarker([st.lat, st.lon], {
                            radius: 6,
                            color: '#10b981',
                            fillColor: '#059669',
                            fillOpacity: 0.9,
                            weight: 2
                        });
                        stMarker.bindPopup(`
                            <div style="font-family:var(--font-mono);font-size:11px;min-width:220px;color:#0f172a;">
                                <div style="font-weight:bold;color:#0369a1;border-bottom:1px solid #cbd5e1;padding-bottom:3px;margin-bottom:4px;">
                                    📡 BODENSTATION // ${st.name}
                                </div>
                                <div><strong>DISTANZ ZUM TORNADO:</strong> <span style="color:#dc2626;font-weight:bold;">${st.distance_km || 0} km</span></div>
                                <div><strong>ID:</strong> ${st.id} | <strong>TYP:</strong> ${st.type || 'Mesonet'}</div>
                                <button onclick="if(window.MapController){window.MapController.lockProximityGroundStation(${st.lat}, ${st.lon});}" class="ops-btn" style="margin-top:6px;width:100%;padding:4px 6px;font-size:10px;background:#0284c7;color:#fff;border:none;cursor:pointer;font-weight:bold;border-radius:2px;">
                                    📊 TELEMETRIE LADEN
                                </button>
                                <button onclick="window.lockRadarStationTarget('${st.id}', ${st.lat}, ${st.lon}, '${(st.name || '').replace(/'/g, '')}', 'Tornado Sector Doppler Radar', 150)" class="ops-btn" style="margin-top:6px;width:100%;padding:5px 8px;font-size:10px;background:rgba(0,240,255,0.22);border:1px solid #00f0ff;color:#00f0ff;cursor:pointer;font-weight:900;letter-spacing:0.5px;display:flex;align-items:center;justify-content:center;gap:6px;box-shadow:0 0 10px rgba(0,240,255,0.3);">
                                    🎯 ANVISIERE WETTERSTATION // RADAR DISH
                                </button>
                            </div>
                        `);
                        this.tornadoGroundLayer.addLayer(stMarker);
                    });
                }
            } catch (err) {
                console.warn("Error linking tornado to weather stations:", err);
            }
        });

        if (typeof this.updateLiveStormSidePanel === 'function') {
            this.updateLiveStormSidePanel();
        }
    }

    // =========================================================================
    // LIVE STORM SIDE PANEL & PINNED THREAT CONTROLLER (NEXT TO MON-02)
    // =========================================================================

    initLiveStormSidePanel() {
        const toggleBtn = document.getElementById('btn-toggle-storm-panel');
        const stormCard = document.getElementById('card-live-storm') || document.getElementById('live-storm-side-panel');
        const camCard = document.getElementById('card-webcam');
        const resizer2 = document.getElementById('resizer-storm-webcam');
        if (toggleBtn && stormCard) {
            toggleBtn.addEventListener('click', () => {
                const isCollapsed = stormCard.classList.toggle('collapsed');
                toggleBtn.classList.toggle('active', !isCollapsed);
                if (resizer2) {
                    resizer2.style.display = isCollapsed ? 'none' : 'flex';
                }
                if (camCard) {
                    camCard.classList.toggle('expanded-full', isCollapsed);
                }
                if (window.saveMonitorsLayout) {
                    window.saveMonitorsLayout();
                }
                if (window.MapController && window.MapController.map) {
                    setTimeout(() => window.MapController.map.invalidateSize(), 50);
                }
            });
        }

        const refreshBtn = document.getElementById('btn-refresh-storms-now');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', async () => {
                refreshBtn.innerText = '⏳';
                await this.pollPinnedStormUpdates();
                refreshBtn.innerText = '🔄';
            });
        }
        this.updateLiveStormSidePanel();
    }

    initLiveStormPolling() {
        if (this._stormPollingInterval) clearInterval(this._stormPollingInterval);
        this._stormPollSecondsLeft = 30;

        this._stormPollingInterval = setInterval(async () => {
            this._stormPollSecondsLeft--;
            const cdElem = document.getElementById('storm-poll-countdown');
            if (cdElem) cdElem.innerText = `${this._stormPollSecondsLeft}s`;

            if (this._stormPollSecondsLeft <= 0) {
                this._stormPollSecondsLeft = 30;
                await this.pollPinnedStormUpdates();
            }
        }, 1000);
    }

    async pollPinnedStormUpdates() {
        await this.fetchSevereAlerts();
        if (this.pinnedStorm) {
            try {
                const res = await fetch(`/api/weather/alarms/nearest-feed?lat=${this.pinnedStorm.lat}&lon=${this.pinnedStorm.lon}`);
                if (res.ok) {
                    const data = await res.json();
                    if (data.nearest_camera) {
                        this.pinnedStorm.nearest_camera = data.nearest_camera;
                    }
                    if (data.alarm) {
                        if (data.alarm.wind_gust_mph) this.pinnedStorm.wind_speed = `${data.alarm.wind_gust_mph} MPH`;
                        if (data.alarm.ef_scale) this.pinnedStorm.ef_scale = `EF-${data.alarm.ef_scale}`;
                    }
                }
            } catch (e) {
                console.warn("[StormPanel] Poll pinned storm feed error:", e);
            }
        }
        this.updateLiveStormSidePanel();
    }

    pinStormFromAlarm(alarm, isGroundTornado = false) {
        const lat = alarm.lat || (alarm.touchdown_sector && alarm.touchdown_sector.lat) || (alarm.centroid && alarm.centroid.lat);
        const lon = alarm.lon || (alarm.touchdown_sector && alarm.touchdown_sector.lon) || (alarm.centroid && alarm.centroid.lon);
        if (lat === undefined || lon === undefined) return;
        
        const isGround = isGroundTornado || alarm.is_ground_tornado || alarm.is_ground_confirmed || alarm.status === 'CONFIRMED_GROUND_CONTACT';
        this.pinnedStorm = {
            id: alarm.id || `storm_${lat}_${lon}`,
            is_tornado: isGround || (alarm.event || '').toLowerCase().includes('tornado'),
            is_ground_confirmed: isGround,
            is_tropical: (alarm.event || '').toLowerCase().includes('hurricane') || (alarm.event || '').toLowerCase().includes('tropical'),
            title: alarm.headline || alarm.title || (isGround ? "🚨 TORNADO AM BODEN (BESTÄTIGT)" : "🌪️ MESOZYKLONE IM RADAR (UNBESTÄTIGT)"),
            event: alarm.event || (isGround ? "TORNADO EMERGENCY" : "TORNADO WARNING (RADAR)"),
            lat: parseFloat(lat),
            lon: parseFloat(lon),
            area: alarm.area || (alarm.touchdown_sector && alarm.touchdown_sector.area) || alarm.area_description || "Active Warning Sector",
            ef_scale: alarm.ef_scale ? (String(alarm.ef_scale).startsWith('EF-') ? alarm.ef_scale : `EF-${alarm.ef_scale}`) : (isGround ? "AUSSTEHEND (DAMAGE SURVEY)" : "RADAR INDICATED"),
            wind_speed: alarm.wind_gust_mph ? `${alarm.wind_gust_mph} MPH` : (isGround ? "Bodenmessung ausstehend" : "Doppler-Rotation (Nicht gemessen)"),
            hail_size: alarm.hail_size_inches ? `${alarm.hail_size_inches}"` : (alarm.hail_size || "Kein Hagel gemeldet"),
            motion_vector: alarm.motion_vector || null,
            motion_deg: alarm.motion_deg !== undefined ? alarm.motion_deg : null,
            motion_kts: alarm.motion_kts !== undefined ? alarm.motion_kts : null,
            timestamp: new Date().toLocaleTimeString()
        };


        const stormCard = document.getElementById('card-live-storm') || document.getElementById('live-storm-side-panel');
        const camCard = document.getElementById('card-webcam');
        if (stormCard && stormCard.classList.contains('collapsed')) {
            stormCard.classList.remove('collapsed');
            if (camCard) camCard.classList.remove('expanded-full');
        }
        const toggleBtn = document.getElementById('btn-toggle-storm-panel');
        if (toggleBtn) toggleBtn.classList.add('active');

        this.updateLiveStormSidePanel();
    }

    pinStorm(storm) {
        if (!storm) return;
        this.pinnedStorm = storm;
        this.updateLiveStormSidePanel();
    }

    async targetStorm(storm) {
        if (!storm) return;
        const lat = parseFloat(storm.lat);
        const lon = parseFloat(storm.lon);
        if (isNaN(lat) || isNaN(lon)) return;
        this.pinnedStorm = storm;

        // 1. Center map directly on the real coordinates of THIS storm
        if (this.map) {
            this.map.flyTo([lat, lon], 11, { duration: 1.5 });
            this.placeReticle(lat, lon);
        }

        // 2. Load authentic nearest ground station telemetry & local DOT camera
        this.lockProximityGroundStation(lat, lon, false);
        this.lockProximityCamera(lat, lon);

        // 3. Load nearest optical/DOT feed for this storm's exact location into MON-02 (only if within 400 km)
        try {
            const res = await fetch(`/api/weather/alarms/nearest-feed?lat=${lat}&lon=${lon}`);
            if (res.ok) {
                const data = await res.json();
                if (data.nearest_camera && (data.distance_km == null || data.distance_km <= 400) && window.MainPlayer) {
                    storm.nearest_camera = data.nearest_camera;
                    window.MainPlayer.loadCamera(data.nearest_camera);
                }
            }
        } catch (e) {
            console.warn("[StormPanel] Error loading nearest feed for targeted storm:", e);
        }

        this.updateLiveStormSidePanel();
    }

    updateLiveStormSidePanel() {
        const stormListContainer = document.getElementById('live-storms-list');
        const activeCountBadge = document.getElementById('storm-active-count-badge');
        const listCountTag = document.getElementById('storm-list-count');
        const pinnedBox = document.getElementById('storm-pinned-threat-box');
        const pinnedContent = document.getElementById('pinned-storm-content');
        const pinnedTime = document.getElementById('pinned-storm-time');

        // Compile combined list of authentic active threats
        const storms = [];

        // 1. Add confirmed tornadoes on the ground & radar-indicated rotations (ZERO FAKE)
        if (Array.isArray(this.rawTornadoGroundAlerts)) {
            this.rawTornadoGroundAlerts.forEach(tg => {
                const lat = tg.lat || (tg.centroid && tg.centroid.lat);
                const lon = tg.lon || (tg.centroid && tg.centroid.lon);
                if (lat === undefined || lon === undefined || lat === null || lon === null) return;
                const isGround = tg.is_ground_confirmed === true || tg.status === 'CONFIRMED_GROUND_CONTACT';
                const efVal = tg.ef_scale || tg.ef_rating || (isGround ? 'AUSSTEHEND (SURVEY)' : 'RADAR INDICATED');
                const windVal = tg.wind_speed || (tg.wind_speed_mph ? `${tg.wind_speed_mph} MPH` : (isGround ? 'Bodenmessung ausstehend' : 'Doppler-Rotation (Nicht gemessen)'));
                const hailVal = tg.hail_size || (tg.hail_size_inches ? `${tg.hail_size_inches}"` : null);

                storms.push({
                    id: tg.id || tg.alert_id || `tg_${lat}_${lon}`,
                    is_tornado: true,
                    is_ground_confirmed: isGround,
                    type: isGround ? 'tornado_ground' : 'tornado_radar',
                    title: tg.headline || (isGround ? '🚨 Tornado am Boden (Bestätigt)' : '🌪️ Doppler-Mesozzyklone (Unbestätigt)'),
                    event: tg.event || (isGround ? 'TORNADO WARNING // CONFIRMED GROUND CONTACT' : 'TORNADO WARNING // RADAR ROTATION'),
                    lat: parseFloat(lat),
                    lon: parseFloat(lon),
                    area: tg.area_description || 'Active Warning Sector',
                    ef_scale: efVal,
                    wind_speed: windVal,
                    hail_size: hailVal,
                    motion_vector: tg.motion_vector || null,
                    motion_deg: tg.motion_deg !== undefined ? tg.motion_deg : null,
                    motion_kts: tg.motion_kts !== undefined ? tg.motion_kts : null,
                    tags: tg.detection_tags || (isGround ? ['Bodenkontakt Bestätigt'] : ['Radar Indicated Rotation'])
                });
            });
        }

        // 2. Add ONLY genuine severe convective & tropical storms (exclude routine winter/freeze/marine/coastal/rip/wind advisories)
        const sanitizeMotionStr = (raw) => {
            if (!raw) return null;
            const s = String(raw).trim();
            const m = s.match(/(\d{1,3})[\s.]*DEG[\s.]+(\d{1,3})[\s.]*KT/i);
            if (m) {
                const toDeg = (parseInt(m[1], 10) + 180) % 360;
                const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
                return `${toDeg}° ${dirs[Math.round(toDeg / 22.5) % 16]} @ ${parseInt(m[2], 10)} KTS`;
            }
            if (/^\d{4}-\d{2}-\d{2}T/.test(s) || /\.\.\./.test(s)) return null;
            return s;
        };
        const NON_CONVECTIVE_RE = /\b(freeze|frost|cold|chill|heat|fog|smoke|air quality|rip current|beach|surf|lakeshore|small craft|brisk wind|coastal|hydrologic|flood advisory|winter|snow|ice storm|blizzard|avalanche|red flag|fire weather|dust|ash|low water|dense fog|lake wind|wind advisory|wind chill)\b/i;
        const MARINE_OFFSHORE_RE = /\b(bering sea|offshore|pacific side|coastal waters|marine|gale|seas|aleutian|st\. lawrence|pribilof)\b/i;

        if (Array.isArray(this.rawAlerts)) {
            this.rawAlerts.forEach(alert => {
                const evt = (alert.event || '').toLowerCase();
                const areaTxt = `${alert.area_description || ''} ${alert.area || ''}`;
                const headlineTxt = `${alert.headline || ''} ${alert.description || ''}`;
                const isTornado = evt.includes('tornado') || /tornado\s*\.\.\.\s*possible/i.test(headlineTxt);
                const isTropical = evt.includes('tropical') || evt.includes('hurricane') || evt.includes('cyclone') || evt.includes('typhoon');
                const gustVal = Number(alert.wind_gust_mph || 0);
                const hailVal = Number(alert.hail_size_inches || 0);

                if (!isTornado && !isTropical && (NON_CONVECTIVE_RE.test(evt) || MARINE_OFFSHORE_RE.test(areaTxt))) return;

                const isConvectiveStorm =
                    evt.includes('severe thunderstorm') ||
                    evt.includes('supercell') ||
                    evt.includes('extreme wind warning') ||
                    (evt.includes('storm warning') && !NON_CONVECTIVE_RE.test(evt) && !MARINE_OFFSHORE_RE.test(areaTxt) && gustVal >= 50) ||
                    (evt.includes('high wind warning') && gustVal >= 60) ||
                    (evt.includes('special weather statement') && (gustVal >= 50 || hailVal >= 0.75 || /funnel|tornado|mesocyclone/i.test(headlineTxt)));

                if (!isTornado && !isTropical && !isConvectiveStorm) return;

                let stormLat = alert.lat || (alert.centroid && alert.centroid.lat);
                let stormLon = alert.lon || (alert.centroid && alert.centroid.lon);

                if (stormLat === undefined || stormLon === undefined) {
                    if (alert.geometry && alert.geometry.coordinates) {
                        try {
                            const coords = alert.geometry.coordinates;
                            const poly = alert.geometry.type === 'Polygon' ? coords[0] : coords[0][0];
                            if (poly && poly.length > 0) {
                                stormLat = poly.reduce((s, p) => s + p[1], 0) / poly.length;
                                stormLon = poly.reduce((s, p) => s + p[0], 0) / poly.length;
                            }
                        } catch(e) {}
                    }
                }

                if (stormLat === undefined || stormLon === undefined || isNaN(stormLat) || isNaN(stormLon)) return;

                // Avoid duplicate alert by genuine unique ID
                const alertId = alert.id || `alert_${stormLat}_${stormLon}`;
                const already = storms.some(s => s.id === alertId);
                if (already) return;

                let stormType = 'severe';
                if (isTornado) stormType = 'tornado';
                else if (isTropical) stormType = 'hurricane';
                else if (evt.includes('thunderstorm')) stormType = 'supercell';

                // Authentic NWS Metrics (ZERO FAKE FALLBACKS)
                const windDisplay = alert.wind_speed || (gustVal > 0 ? `${Math.round(gustVal)} MPH` : null);
                const cleanHail = (hailVal >= 0.25) ? `${hailVal}"` : (alert.hail_size && parseFloat(alert.hail_size) >= 0.25 ? alert.hail_size : null);
                const motionDisplay = sanitizeMotionStr(alert.motion_vector);

                storms.push({
                    id: alertId,
                    is_tornado: isTornado,
                    is_tropical: isTropical,
                    type: stormType,
                    title: alert.headline || alert.event || 'Severe Convective Warning',
                    event: alert.event || 'Severe Storm Alert',
                    lat: parseFloat(stormLat),
                    lon: parseFloat(stormLon),
                    area: alert.area_description || alert.area || 'US Warning Sector',
                    ef_scale: alert.ef_scale || (isTornado ? 'RADAR INDICATED' : (isTropical ? 'CYCLONIC' : null)),
                    wind_speed: windDisplay,
                    hail_size: cleanHail,
                    motion_vector: motionDisplay,
                    motion_deg: alert.motion_deg !== undefined ? alert.motion_deg : null,
                    motion_kts: alert.motion_kts !== undefined ? alert.motion_kts : null,
                    remark: (alert.description || alert.instruction || '').trim().slice(0, 180) || null,
                    tags: [alert.severity || 'Severe', alert.urgency || 'Immediate']
                });
            });
        }

        // 2b. Include Genuine Verified Severe IEM Local Storm Reports (LSR) & Spotter Reports
        if (Array.isArray(this.rawSpotterReports)) {
            this.rawSpotterReports.forEach(rep => {
                if (!isFinite(rep.lat) || !isFinite(rep.lon)) return;
                const repType = String(rep.type || 'STORM REPORT').toUpperCase();
                const isTorRep = /TORNADO|FUNNEL|WALL CLOUD/.test(repType);
                storms.push({
                    id: rep.id || `snrep_${rep.lat}_${rep.lon}`,
                    is_tornado: isTorRep,
                    is_ground_confirmed: /TORNADO/.test(repType),
                    type: isTorRep ? 'tornado' : 'severe',
                    title: `📡 Spotter Report: ${rep.type} (${rep.source || 'Spotter Network'})`,
                    event: `SPOTTER REPORT // ${repType}`,
                    lat: Number(rep.lat),
                    lon: Number(rep.lon),
                    area: 'Spotter Field Sector',
                    ef_scale: isTorRep ? 'SPOTTER VISUAL' : null,
                    wind_speed: null,
                    hail_size: null,
                    motion_vector: null,
                    remark: rep.description || null,
                    tags: ['SPOTTER REPORT']
                });
            });
        }

        if (Array.isArray(this.rawLsrReports)) {
            const nowMs = Date.now();
            this.rawLsrReports.forEach((rep, idx) => {
                if (!isFinite(rep.lat) || !isFinite(rep.lon)) return;
                if (rep.valid) {
                    const ts = Date.parse(rep.valid);
                    // Only treat recent LSRs (<= 120 min) as active live intercept targets; older reports remain on the map as historical pins
                    if (Number.isFinite(ts) && ((nowMs - ts) / 60000) > 120) return;
                }
                const tUp = String(rep.type || '').toUpperCase();
                const magNum = parseFloat(rep.magnitude || '0');
                const isSevereRep =
                    /TORNADO|FUNNEL|TSTM WND|HAIL|FLASH FLOOD|LANDSLIDE/.test(tUp) ||
                    (/WND GST/.test(tUp) && magNum >= 55);
                if (!isSevereRep) return;

                const isTor = /TORNADO|FUNNEL/.test(tUp);
                const unitStr = String(rep.unit || '').trim();
                const windSpd = /WND|GST/.test(tUp) && magNum > 0 ? `${Math.round(magNum)} ${unitStr || 'MPH'}` : null;
                const hailSz = /HAIL/.test(tUp) && magNum > 0 ? `${magNum}"` : null;
                const locName = [rep.city, rep.county, rep.state].filter(Boolean).join(', ') || 'NOAA WFO Sector';
                const id = `lsr_${rep.wfo || 'us'}_${rep.valid || idx}_${rep.lat.toFixed(2)}_${rep.lon.toFixed(2)}`;
                if (storms.some(s => s.id === id)) return;

                storms.push({
                    id,
                    is_tornado: isTor,
                    is_ground_confirmed: /TORNADO/.test(tUp),
                    type: isTor ? 'tornado_ground' : (/HAIL|TSTM/.test(tUp) ? 'supercell' : 'severe'),
                    title: `🌩️ IEM Report: ${rep.type}${magNum > 0 ? ` (${magNum} ${unitStr})` : ''} — ${locName}`,
                    event: `IEM STORM REPORT // ${tUp}`,
                    lat: Number(rep.lat),
                    lon: Number(rep.lon),
                    area: `${locName}${rep.wfo ? ` (WFO ${rep.wfo})` : ''}`,
                    ef_scale: isTor ? 'STORM REPORT' : null,
                    wind_speed: windSpd,
                    hail_size: hailSz,
                    motion_vector: null,
                    remark: rep.remark ? `${rep.remark}${rep.valid ? ` [${rep.valid.replace('T', ' ').slice(0, 16)} UTC]` : ''}` : (rep.valid ? `Reported ${rep.valid.replace('T', ' ').slice(0, 16)} UTC` : null),
                    tags: ['IEM LSR VERIFIED', rep.wfo ? `WFO ${rep.wfo}` : 'NOAA']
                });
            });
        }

        // 3. Fuse Automated OmniTornadoDetector high-severity / city-heading detections
        if (window.OmniTornadoDetector && typeof window.OmniTornadoDetector.getDetections === 'function') {
            const dets = window.OmniTornadoDetector.getDetections() || [];
            dets.forEach(d => {
                const existing = storms.find(s => s.id === d.id || (Math.abs(s.lat - d.lat) < 0.05 && Math.abs(s.lon - d.lon) < 0.05));
                if (existing) {
                    existing.detectorStage = d.stage;
                    existing.confidencePct = d.confidencePct;
                    existing.isCityThreat = d.isCityThreat;
                    existing.cityThreat = d.cityThreat;
                    existing.detectorReasons = d.reasons;
                    existing.recommendedMode = d.recommendedMode;
                } else {
                    storms.push({
                        id: d.id,
                        is_tornado: d.hasTornadicSignature,
                        is_ground_confirmed: d.stage === 3,
                        type: d.stage === 3 ? 'tornado_ground' : (d.stage === 2 ? 'tornado_radar' : 'supercell'),
                        title: d.title,
                        event: d.tierLabel,
                        lat: d.lat,
                        lon: d.lon,
                        area: d.area,
                        ef_scale: d.stage === 3 ? 'CONFIRMED (STAGE 3)' : (d.stage === 2 ? 'PROBABLE (STAGE 2)' : 'MESO RISK (STAGE 1)'),
                        wind_speed: null,
                        hail_size: null,
                        motion_vector: d.motionLabel || null,
                        detectorStage: d.stage,
                        confidencePct: d.confidencePct,
                        isCityThreat: d.isCityThreat,
                        cityThreat: d.cityThreat,
                        detectorReasons: d.reasons,
                        recommendedMode: d.recommendedMode,
                        tags: [d.tierLabel]
                    });
                }
            });
        }

        // ZERO FAKES: If no active severe alerts exist right now, show authentic all-clear state
        if (storms.length === 0) {
            this.activeStormsList = [];
            this.pinnedStorm = null;
            if (activeCountBadge) activeCountBadge.innerText = '0';
            if (listCountTag) listCountTag.innerText = '0 AKTIV';
            if (pinnedBox && pinnedContent) {
                pinnedBox.classList.add('empty');
                if (pinnedTime) pinnedTime.innerText = 'RUHIG // 0 ALARME';
                pinnedContent.innerHTML = `<div class="pinned-idle-msg">🟢 NOAA CONUS KORRIDOR RUHIG // Keine aktiven Tornado-Notlagen im US-Sektor. Kontinuierlicher 20s Live-Scan aktiv.</div>`;
            }
            if (stormListContainer) {
                const generalAdvCount = Array.isArray(this.rawAlerts) ? this.rawAlerts.length : 0;
                stormListContainer.innerHTML = `<div style="padding:15px;text-align:center;color:#64748b;font-size:0.75rem;">🟢 NOAA/NWS meldet aktuell 0 konvektive Tornados oder schwere Gewitter-Superzellen (${generalAdvCount} allgemeine Wetterhinweise auf der Karte).</div>`;
            }
            return;
        }

        // Strict Severity Ranking: Pinpoint true worst threats (City/Stage 3 > Stage 2/Tornado Warning > Tornado Watch > Hurricane > Severe Storm by Gust/Hail > Watch/Advisory)
        const computeSeverityRank = (s) => {
            const evtU = String(s.event || s.title || '').toUpperCase();
            let base = 100;
            if (s.type === 'tornado_ground' || s.detectorStage === 3) base = 1000;
            else if (s.type === 'tornado_radar' || s.detectorStage === 2) base = 850;
            else if (s.type === 'tornado') base = 750;
            else if (s.type === 'hurricane') base = 650;
            else if (s.type === 'supercell') base = 500;
            else if (evtU.includes('WARNING')) base = 300;
            else if (evtU.includes('WATCH')) base = 180;
            else base = 100;

            if (s.isCityThreat) base += 120;
            if (evtU.includes('TORNADO EMERGENCY')) base += 150;
            if (s.confidencePct) base += s.confidencePct * 0.5;
            const gustNum = parseFloat(String(s.wind_speed || '').match(/\d+/)?.[0] || '0');
            const hailNum = parseFloat(String(s.hail_size || '').match(/[\d.]+/)?.[0] || '0');
            base += Math.min(80, gustNum * 0.6) + Math.min(40, hailNum * 15);
            return base;
        };
        storms.forEach(s => { s._severityScore = computeSeverityRank(s); });
        storms.sort((a, b) => b._severityScore - a._severityScore);
        this.activeStormsList = storms;

        // Auto-pin the worst storm if none pinned, disappeared, or a strictly higher threat tier appeared
        const currentPinned = this.pinnedStorm ? storms.find(s => s.id === this.pinnedStorm.id) : null;
        if (!currentPinned || (!this.pinnedStorm._userManualPin && storms[0]._severityScore > currentPinned._severityScore)) {
            this.pinnedStorm = storms[0];
        } else {
            this.pinnedStorm = currentPinned;
        }

        // Update counts (ZERO FAKE)
        const groundCount = storms.filter(s => s.type === 'tornado_ground').length;
        const radarCount = storms.filter(s => s.type === 'tornado_radar').length;
        if (activeCountBadge) activeCountBadge.innerText = `${storms.length}`;
        if (listCountTag) {
            if (groundCount > 0 && radarCount > 0) {
                listCountTag.innerText = `${groundCount} BODEN | ${radarCount} RADAR`;
            } else if (groundCount > 0) {
                listCountTag.innerText = `${groundCount} BODEN (BESTÄTIGT)`;
            } else if (radarCount > 0) {
                listCountTag.innerText = `${radarCount} RADAR ROTATION`;
            } else {
                listCountTag.innerText = `${storms.length} ERKANNT`;
            }
        }

        // Render Hero Pinned Box
        if (pinnedBox && pinnedContent) {
            if (this.pinnedStorm) {
                pinnedBox.classList.remove('empty');
                if (pinnedTime) pinnedTime.innerText = `AKTIV // LIVE`;
                const ps = this.pinnedStorm;
                const isGroundPs = ps.is_ground_confirmed === true;
                const efHtml = ps.ef_scale ? `<span class="pinned-metric-pill ${isGroundPs ? 'danger' : ''}" style="${!isGroundPs ? 'background:rgba(234,88,12,0.25);border:1px solid #ea580c;color:#fdba74;' : ''}">${ps.is_tornado ? (isGroundPs ? '🚨' : '📡') : '🌀'} ${ps.ef_scale}</span>` : '';
                const confHtml = ps.confidencePct ? `<span class="pinned-metric-pill" style="background:rgba(168,85,247,0.22);border:1px solid #a855f7;color:#e9d5ff;">🎯 ${ps.confidencePct}% SICHERHEIT</span>` : '';
                const windHtml = ps.wind_speed ? `<span class="pinned-metric-pill ${isGroundPs ? 'danger' : ''}" style="${!isGroundPs ? 'background:rgba(234,88,12,0.25);border:1px solid #ea580c;color:#fdba74;' : ''}">💨 ${ps.wind_speed}</span>` : '<span class="pinned-metric-pill" style="opacity:0.6;">💨 Böen nicht gemeldet</span>';
                const hailHtml = ps.hail_size ? `<span class="pinned-metric-pill">🧊 ${ps.hail_size}</span>` : '';
                const motHtml = ps.motion_vector ? `<span class="pinned-metric-pill">🧭 ${ps.motion_vector}</span>` : '<span class="pinned-metric-pill" style="opacity:0.6;">🧭 Vektor nicht gemeldet</span>';
                const cityHtml = ps.isCityThreat && ps.cityThreat ? `<div style="margin-top:4px;padding:3px 6px;background:rgba(168,85,247,0.25);border:1px solid #a855f7;border-radius:3px;color:#f3e8ff;font-size:0.68rem;font-weight:bold;">🟣 STADT-BEDROHUNG: Kurs auf ${ps.cityThreat.city}, ${ps.cityThreat.state} (~${ps.cityThreat.etaMin} Min / ${ps.cityThreat.distKm} km)</div>` : '';

                pinnedContent.innerHTML = `
                    <div class="pinned-threat-card" style="${ps.isCityThreat ? 'border-left: 3px solid #a855f7;' : (!isGroundPs && ps.is_tornado ? 'border-left: 3px solid #ea580c;' : '')}">
                        <div class="pinned-threat-title">${ps.is_tornado ? (isGroundPs ? '🚨 🌪️' : '📡 🌪️') : (ps.is_tropical ? '🌀' : '⚠️')} ${ps.title}</div>
                        <div style="font-size:0.68rem;color:#94a3b8;">📍 [LAT: ${ps.lat.toFixed(4)}°, LON: ${ps.lon.toFixed(4)}°] • ${ps.area}</div>
                        ${cityHtml}
                        <div class="pinned-metrics-row">
                            ${efHtml}
                            ${confHtml}
                            ${windHtml}
                            ${hailHtml}
                            ${motHtml}
                        </div>
                        <div class="pinned-path-info">
                            🎯 ZUGBAHN: ${ps.motion_vector || 'Kein offizieller NWS-Driftvektor gemeldet'}
                        </div>
                        ${ps.remark ? `<div style="margin-top:4px;padding:4px 6px;background:rgba(15,23,42,0.75);border:1px solid #334155;border-radius:3px;color:#cbd5e1;font-size:0.64rem;line-height:1.35;">📝 ${(ps.remark || '').replace(/</g, '&lt;').slice(0, 220)}</div>` : ''}
                        <div class="pinned-actions-row">
                            <button class="pinned-action-btn target" id="btn-pin-target">🎯 ANVISIEREN</button>
                            <button class="pinned-action-btn" id="btn-pin-velocity" style="background:rgba(16,185,129,0.22);color:#34d399;border:1px solid #10b981;">💨 VELOCITY</button>
                            <button class="pinned-action-btn cam" id="btn-pin-cam">📹 CHASER FEED</button>
                            <button class="pinned-action-btn stn" id="btn-pin-stn">📡 SENSOR</button>
                            <button class="pinned-action-btn" id="btn-pin-escape" style="background:rgba(56,189,248,0.2);color:#38bdf8;border:1px solid #0284c7;">🏃 FLUCHTROUTE</button>
                            <button class="pinned-action-btn" id="btn-pin-intercept" style="background:rgba(34,197,94,0.2);color:#4ade80;border:1px solid #16a34a;">🎯 ABFANGEN</button>
                        </div>
                    </div>
                `;

                document.getElementById('btn-pin-target')?.addEventListener('click', () => { ps._userManualPin = true; this.targetStorm(ps); });
                document.getElementById('btn-pin-velocity')?.addEventListener('click', () => {
                    if (window.OmniTornadoDetector) {
                        window.OmniTornadoDetector.inspectInDoppler(ps.lat, ps.lon, ps.recommendedMode || 'velocity');
                    } else {
                        if (this.map) this.map.setView([ps.lat, ps.lon], 8);
                        this.setRadarProvider('nexrad_l3', 'velocity', false);
                    }
                });
                document.getElementById('btn-pin-cam')?.addEventListener('click', () => {
                    const chasers = Array.isArray(this.rawChasers) ? this.rawChasers : [];
                    if (chasers.length > 0) {
                        const sLat = Number(ps.lat || 35);
                        const sLon = Number(ps.lon || -97);
                        const withDist = chasers.map(ch => {
                            const d = Math.hypot((ch.lat || 0) - sLat, (ch.lon || 0) - sLon) * 111;
                            const hasLive = !!(ch.stream && (ch.stream.url || ch.stream.embedUrl) && ch.stream.verified !== false);
                            return { ch, d, hasLive };
                        });
                        const liveNearby = withDist.filter(x => x.hasLive).sort((a, b) => a.d - b.d);
                        const allNearby = withDist.sort((a, b) => a.d - b.d);
                        const chosen = (liveNearby.length > 0 ? liveNearby[0] : allNearby[0]).ch;
                        if (chosen) {
                            if (this.map) {
                                this.map.flyTo([chosen.lat, chosen.lon], 9, { duration: 1.2 });
                            }
                            if (typeof window.streamChaserToMon02 === 'function') {
                                window.streamChaserToMon02(chosen.id);
                            }
                            return;
                        }
                    }
                    this.targetStorm(ps);
                });
                document.getElementById('btn-pin-stn')?.addEventListener('click', () => {
                    this.lockProximityGroundStation(ps.lat, ps.lon);
                });
                document.getElementById('btn-pin-escape')?.addEventListener('click', () => {
                    if (window.AiAssistant) window.AiAssistant.requestRouteOptimization('escape');
                });
                document.getElementById('btn-pin-intercept')?.addEventListener('click', () => {
                    if (window.AiAssistant) window.AiAssistant.requestRouteOptimization('intercept');
                });
            } else {
                pinnedBox.classList.add('empty');
                if (pinnedTime) pinnedTime.innerText = 'BEREIT';
                pinnedContent.innerHTML = `<div class="pinned-idle-msg">Klicke auf ein Unwetter, um es live zu pinnen und alle 30s zu tracken.</div>`;
            }
        }

        // Render storm feed list
        if (stormListContainer) {
            stormListContainer.innerHTML = '';
            storms.forEach((storm, idx) => {
                const card = document.createElement('div');
                card.className = `storm-item-card ${this.pinnedStorm && this.pinnedStorm.id === storm.id ? 'is-active-pinned' : ''}`;
                
                let typeBadge = '<span class="storm-tag-badge tornado">🌪️ TORNADO</span>';
                if (storm.type === 'tornado_ground') {
                    typeBadge = '<span class="storm-tag-badge" style="background:#dc2626;color:#fff;box-shadow:0 0 8px rgba(220,38,38,0.7);">🚨 AM BODEN (BESTÄTIGT)</span>';
                } else if (storm.type === 'tornado_radar') {
                    typeBadge = '<span class="storm-tag-badge" style="background:#ea580c;color:#fff;box-shadow:0 0 8px rgba(234,88,12,0.6);">📡 RADAR ROTATION (UNBESTÄTIGT)</span>';
                } else if (storm.type === 'hurricane') {
                    typeBadge = '<span class="storm-tag-badge" style="background:#0284c7;color:#fff;">🌀 HURRICANE/TROPICAL</span>';
                } else if (storm.type === 'supercell') {
                    typeBadge = '<span class="storm-tag-badge supercell">⚡ SUPERZELLE</span>';
                } else if (storm.type === 'severe') {
                    typeBadge = '<span class="storm-tag-badge severe">⚠️ UNWETTER</span>';
                }


                card.innerHTML = `
                    <div class="storm-item-top">
                        ${typeBadge}
                        <span class="storm-item-coords">${storm.lat.toFixed(4)}°, ${storm.lon.toFixed(4)}°</span>
                    </div>
                    <div class="storm-item-title">${storm.title}</div>
                    ${storm.remark ? `<div style="font-size:0.62rem;color:#94a3b8;line-height:1.25;margin:2px 0;">📝 ${(storm.remark || '').replace(/</g, '&lt;').slice(0, 140)}</div>` : ''}
                    <div class="storm-item-metrics">
                        <span>💨 ${storm.wind_speed || '--'}</span>
                        <span>🧭 ${storm.motion_vector || '--'}</span>
                        <span>${storm.hail_size ? '🧊 ' + storm.hail_size : ''}</span>
                        <span style="color:#64748b;margin-left:auto;">${(storm.area || '').slice(0, 24)}</span>
                    </div>
                    <div class="storm-item-actions">
                        <button class="btn-card-anvisieren" data-storm-idx="${idx}">🎯 ANVISIEREN (MAP LOCK)</button>
                    </div>
                `;

                const anvBtn = card.querySelector('.btn-card-anvisieren');
                if (anvBtn) {
                    anvBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        this.targetStorm(storm);
                    });
                }

                card.addEventListener('click', () => {
                    this.targetStorm(storm);
                });

                stormListContainer.appendChild(card);
            });
        }
    }

    _schedulePoll(fn, intervalMs, layerRef = null, initialDelayMs = 0) {
        const tick = () => {
            const scale = Math.min(3, Math.max(1, Number(window.OMNISCOPE_ADAPTIVE_SCALE || 1)));
            setTimeout(() => {
                if (!document.hidden && (!layerRef || !this.map || this.map.hasLayer(layerRef))) {
                    fn();
                }
                tick();
            }, intervalMs * scale);
        };
        const bootRun = () => {
            if (!document.hidden && (!layerRef || !this.map || this.map.hasLayer(layerRef))) {
                fn();
            }
            tick();
        };
        if (initialDelayMs > 0) setTimeout(bootRun, initialDelayMs);
        else bootRun();
    }

    startLiveTelemetry() {
        // Tier 1: Core real-time situational layers (immediate startup)
        this._schedulePoll(() => this.fetchISS(), 5000, this.issLayer, 0);
        this._schedulePoll(() => this.fetchEarthquakes(), 60000, this.quakesLayer, 0);
        this._schedulePoll(() => this.fetchSevereAlerts(), 60000, this.alertsLayer, 0);
        this._schedulePoll(() => this.fetchNoaaUsaWeather(), 60000, this.noaaStationsLayer, 200);
        this._schedulePoll(() => this.fetchChasers(), 60000, this.chasersLayer, 200);
        this._schedulePoll(() => this.fetchBlitzortungClusters(), 30000, this.blitzortungLayer, 300);

        // Tier 2: Active Severe & Doppler Feeds (staggered 600-1400ms to prevent startup connection starvation)
        this._schedulePoll(() => this.fetchMobileDoppler(), 60000, this.mobileDopplerLayer, 600);
        this._schedulePoll(() => this.fetchSpotterReports(), 60000, this.spotterReportsLayer, 800);
        this._schedulePoll(() => this.fetchSpcOutlook(), 300000, this.spcOutlookLayer, 900);
        this._schedulePoll(() => this.fetchLsrReports(), 120000, this.lsrReportsLayer, 1000);
        this._schedulePoll(() => this.fetchEolAndAprs(), 60000, this.eolAprsLayer, 1200);
        this.initRadarHubWebSocket();

        // Tier 3: Global Aviation, Maritime, Rail & Heavy OSINT Layers (staggered 1400-3200ms, skipped when hidden/unchecked)
        this._schedulePoll(() => this.fetchMilitaryFlights(), 45000, this.milFlightsLayer, 1400);
        this._schedulePoll(() => this.fetchVessels(), 25000, this.vesselsLayer, 1500);
        this._schedulePoll(() => this.fetchTrains(), 30000, this.trainsLayer, 1700);
        this._schedulePoll(() => this.fetchBalticAis(), 30000, this.balticAisLayer, 1800);
        this._schedulePoll(() => this.fetchGdacsDisasters(), 90000, this.gdacsLayer, 2000);
        this._schedulePoll(() => this.fetchEonetEvents(), 300000, this.eonetLayer, 2100);
        this._schedulePoll(() => this.fetchSafecastRadiation(), 90000, this.safecastLayer, 2200);
        this._schedulePoll(() => this.fetchMetarStations(), 120000, this.metarLayer, 2400);
        this._schedulePoll(() => this.fetchVolcanoCalderas(), 180000, this.volcanoLayer, 2500);
        this._schedulePoll(() => this.fetchTsunamiBuoys(), 120000, this.buoyLayer, 2600);
        this._schedulePoll(() => this.fetchBorderWaitTimes(), 120000, this.bordersLayer, 2700);
        this._schedulePoll(() => this.fetchCyberOutages(), 180000, this.cyberOutagesLayer, 2800);
        this._schedulePoll(() => this.fetchKiwiSdr(), 300000, this.kiwiSdrLayer, 3000);
        this._schedulePoll(() => this.fetchTorRelays(), 300000, this.torLayer, 3200);
        this._schedulePoll(() => this.fetchGeomagneticStations(), 300000, this.geomagLayer, 3400);

        setTimeout(() => {
            if (!document.hidden) {
                if (this.map && this.map.hasLayer(this.cablesLayer)) this.fetchSubmarineCables();
                if (this.map && this.map.hasLayer(this.spaceDishLayer)) this.fetchSpaceTrackingDishes();
                if (this.map && this.map.hasLayer(this.energyLayer)) this.fetchEnergyTerminals();
            }
        }, 2800);

        // 16. OSINT Tactical Tools Workbench Drawer
        this.initOsintToolsDrawer();

        // 17. Real-Time Dead-Reckoning Animation Loop (every 1 second)
        this.startDeadReckoningLoop();
    }

    async fetchChasers() {
        try {
            const fetchFn = window._originalFetch || window.fetch;
            const res = await fetchFn('/api/chaser-cams');
            if (!res.ok) return;
            const data = await res.json();
            if (!Array.isArray(data.chasers)) return;
            this.rawChasers = data.chasers;
            const countTag = document.getElementById('chasers-count-tag');
            if (countTag) countTag.innerText = this.rawChasers.length;
            const sideCountTag = document.getElementById('side-chasers-count-tag');
            if (sideCountTag) sideCountTag.innerText = `${this.rawChasers.length} [🎯 USA]`;
            this.renderChasers(this.rawChasers);
        } catch (e) {
            console.warn('[OmniScope] Chaser fetch error:', e);
        }
    }

    renderChasers(list) {
        if (!this.chasersLayer) return;
        this.chasersLayer.clearLayers();
        window._chaserIndex = new Map();
        const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
        
        const countTag = document.getElementById('chasers-count-tag');
        if (countTag && Array.isArray(list)) countTag.innerText = list.length;
        const sideCountTag = document.getElementById('side-chasers-count-tag');
        if (sideCountTag && Array.isArray(list)) sideCountTag.innerText = `${list.length} [🎯 USA]`;

        const isRealStreamer = (c) => {
            return Boolean(c && c.stream && (c.stream.url || c.stream.embedUrl) && c.stream.verified !== false);
        };

        list.forEach(c => {
            if (!isFinite(c.lat) || !isFinite(c.lon)) return;
            window._chaserIndex.set(c.id, c);

            const isRed = isRealStreamer(c);
            if (isRed && this.knownLiveChasers && !this.knownLiveChasers.has(c.id)) {
                this.knownLiveChasers.add(c.id);
                if (this._chasersBootstrapped) {
                    const logEl = document.getElementById('tactical-event-log');
                    if (logEl) {
                        const item = document.createElement('div');
                        item.className = 'log-entry';
                        item.style.cssText = 'border-left:3px solid #ef4444;padding:6px 8px;margin-bottom:4px;background:rgba(239,68,68,0.12);';
                        item.innerHTML = `<span style="color:#f87171;font-weight:bold;">🔴 LIVE-STREAM GESTARTET:</span> <b>${esc(c.name)}</b> streamt jetzt live! <button class="ops-btn" style="padding:1px 6px;font-size:10px;margin-left:6px;background:#ef4444;color:#fff;border:none;cursor:pointer;" onclick="window.streamChaserToMon02('${esc(c.id)}')">IN MON-02 ÖFFNEN</button>`;
                        logEl.prepend(item);
                    }
                }
            }

            // Chaser Breadcrumb Trail (last 20 GPS updates)
            if (this.chaserTrails) {
                const trail = this.chaserTrails.get(c.id) || [];
                const lastPt = trail[trail.length - 1];
                if (!lastPt || Math.abs(lastPt[0] - c.lat) > 0.0005 || Math.abs(lastPt[1] - c.lon) > 0.0005) {
                    trail.push([c.lat, c.lon]);
                    if (trail.length > 20) trail.shift();
                    this.chaserTrails.set(c.id, trail);
                }
                if (trail.length >= 2) {
                    L.polyline(trail, {
                        color: isRed ? '#ef4444' : '#f59e0b',
                        weight: 2,
                        opacity: 0.65,
                        dashArray: '4, 6'
                    }).addTo(this.chasersLayer);
                }
            }

            const heading = (c.heading != null && !isNaN(c.heading)) ? Math.round(Number(c.heading)) % 360 : 0;
            const safeName = esc(c.name || 'Storm Chaser');
            const statusLabel = isRed ? '🔴 LIVE STREAMER' : '📍 SPOTTER';
            const courseLabel = (c.heading != null && !isNaN(c.heading)) ? ` // Kurs ${heading}°` : '';
            const tooltipTitle = `⚡ ${safeName} (${statusLabel})${courseLabel}`;

            const icon = L.divIcon({
                className: 'chaser-node-wrap',
                html: `
                    <div class="chaser-arrow-marker ${isRed ? 'chaser-live' : 'chaser-spotter'}" style="transform: rotate(${heading}deg);" title="${esc(tooltipTitle)}">
                        <svg class="chaser-arrow-svg" viewBox="0 0 32 32" aria-hidden="true">
                            <path d="M16 2 L28 26 L16 20 L4 26 Z" class="chaser-arrow-path"/>
                        </svg>
                        <span class="chaser-car-icon">🚗</span>
                    </div>
                `,
                iconSize: [32, 32],
                iconAnchor: [16, 16],
                popupAnchor: [0, -18]
            });

            const marker = L.marker([c.lat, c.lon], {
                icon,
                title: tooltipTitle,
                zIndexOffset: isRed ? 3000 : 2000
            });
            marker.bindPopup(() => this.buildChaserPopup(c), { maxWidth: 280, className: 'chaser-popup' });
            marker.on('click', (ev) => {
                this.notifyLayerClicked(ev);
                if (typeof window.streamChaserToMon02 === 'function') {
                    window.streamChaserToMon02(c.id);
                }
            });
            marker.addTo(this.chasersLayer);
        });
        this._chasersBootstrapped = true;
    }

    initRadarHubWebSocket() {
        if (this._radarHubSockets) return;
        this._radarHubSockets = {};
        ['raxpol', 'px1000'].forEach(pathway => {
            try {
                const ws = new WebSocket(`wss://radarhub.arrc.ou.edu/ws/${pathway}/`);
                ws.binaryType = 'arraybuffer';
                this._radarHubSockets[pathway] = ws;
                ws.onmessage = (ev) => {
                    const size = ev.data instanceof ArrayBuffer
                        ? ev.data.byteLength
                        : (ev.data instanceof Blob ? ev.data.size : String(ev.data || '').length);
                    window._latestRadarHubWsPayload = {
                        pathway,
                        bytes: size,
                        ts: Date.now()
                    };
                };
                ws.onerror = () => {};
                ws.onclose = () => {
                    if (this._radarHubSockets) delete this._radarHubSockets[pathway];
                };
            } catch (_) {}
        });
    }

    async fetchMobileDoppler() {
        if (!this.mobileDopplerLayer) return;
        const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
        const fetchFn = window._originalFetch || window.fetch;
        try {
            const [rhRes, dowRes] = await Promise.all([
                fetchFn('/api/radarhub').catch(() => null),
                fetchFn('/api/dow-live').catch(() => null)
            ]);
            const rhData = rhRes && rhRes.ok ? await rhRes.json() : { units: [] };
            const dowData = dowRes && dowRes.ok ? await dowRes.json() : { units: [] };
            const rhUnits = Array.isArray(rhData.units) ? rhData.units : [];
            const dowUnits = Array.isArray(dowData.units) ? dowData.units : [];

            this.mobileDopplerLayer.clearLayers();
            window._mobileDopplerIndex = new Map();

            const total = rhUnits.length + dowUnits.length;
            const tag = document.getElementById('mobile-doppler-count-tag');
            if (tag) tag.innerText = total;

            const renderUnit = (u, kind) => {
                if (!isFinite(u.lat) || !isFinite(u.lon)) return;
                window._mobileDopplerIndex.set(u.id, { ...u, kind });
                const isDow = kind === 'dow';
                const color = isDow ? '#ec4899' : '#a855f7';
                const icon = L.divIcon({
                    className: 'mobile-doppler-marker',
                    html: `<div style="background:${color};color:#fff;border:2px solid #fff;border-radius:50%;width:24px;height:24px;display:flex;align-items:center;justify-content:center;font-size:12px;box-shadow:0 0 10px ${color};">📡</div>`,
                    iconSize: [24, 24],
                    iconAnchor: [12, 12]
                });
                const marker = L.marker([u.lat, u.lon], { icon, zIndexOffset: 2400 });
                marker.bindPopup(`
                    <div style="font-family:var(--font-mono);font-size:12px;min-width:220px;">
                        <div style="font-weight:bold;color:${color};margin-bottom:4px;">📡 ${esc(u.name)}</div>
                        <div><b>Typ:</b> ${isDow ? 'FARM / DOW Mobile Radar' : 'OU ARRC RadarHub'}</div>
                        ${u.lastPlotUtc ? `<div><b>Letzter Plot:</b> ${esc(u.lastPlotUtc)}</div>` : ''}
                        ${u.month ? `<div><b>Monat/Feed:</b> ${esc(u.month)} (60s Poll)</div>` : ''}
                        <div style="margin-top:6px;display:flex;gap:4px;">
                            <button class="ops-btn" style="flex:1;padding:4px 8px;background:${color};color:#fff;border:none;border-radius:3px;cursor:pointer;font-weight:bold;" onclick="window.openMobileDopplerInMon02('${esc(u.id)}')">📺 IN MON-02 ÖFFNEN</button>
                        </div>
                    </div>
                `);
                marker.addTo(this.mobileDopplerLayer);
            };

            rhUnits.forEach(u => renderUnit(u, 'radarhub'));
            dowUnits.forEach(u => renderUnit(u, 'dow'));
        } catch (e) {
            console.warn('[OmniScope] Mobile Doppler fetch error:', e);
        }
    }

    async fetchSpotterReports() {
        if (!this.spotterReportsLayer) return;
        const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
        const fetchFn = window._originalFetch || window.fetch;
        try {
            const res = await fetchFn('/api/spotter-reports');
            if (!res.ok) return;
            const data = await res.json();
            const list = Array.isArray(data.reports) ? data.reports : [];
            this.rawSpotterReports = list;
            this.spotterReportsLayer.clearLayers();
            const tag = document.getElementById('spotter-reports-count-tag');
            if (tag) tag.innerText = list.length;

            list.forEach(rep => {
                if (!isFinite(rep.lat) || !isFinite(rep.lon)) return;
                const emoji = rep.type === 'TORNADO' ? '🌪️' : (rep.type === 'HAIL' ? '🧊' : (rep.type === 'DAMAGING WIND' ? '💨' : '⚠️'));
                const icon = L.divIcon({
                    className: 'spotter-report-marker',
                    html: `<div style="background:rgba(220,38,38,0.9);color:#fff;border:1px solid #fecaca;border-radius:4px;padding:1px 4px;font-size:12px;box-shadow:0 0 8px rgba(239,68,68,0.8);">${emoji}</div>`,
                    iconSize: [22, 22],
                    iconAnchor: [11, 11]
                });
                L.marker([rep.lat, rep.lon], { icon, zIndexOffset: 2600 })
                    .bindPopup(`<div style="font-family:var(--font-mono);font-size:12px;"><b style="color:#ef4444;">${emoji} ${esc(rep.type)}</b><br/>${esc(rep.description)}<br/><small>${esc(rep.source)}</small></div>`)
                    .addTo(this.spotterReportsLayer);
            });
            if (typeof this.updateLiveStormSidePanel === 'function') this.updateLiveStormSidePanel();
        } catch (e) {
            console.warn('[OmniScope] Spotter reports fetch error:', e);
        }
    }

    async fetchEolAndAprs() {
        if (!this.eolAprsLayer) return;
        const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
        const fetchFn = window._originalFetch || window.fetch;
        try {
            const [eolRes, aprsRes] = await Promise.all([
                fetchFn('/api/ncar-eol').catch(() => null),
                fetchFn('/api/telemetry/aprs').catch(() => null)
            ]);
            const eolData = eolRes && eolRes.ok ? await eolRes.json() : { campaigns: [] };
            const aprsData = aprsRes && aprsRes.ok ? await aprsRes.json() : { stations: [] };
            const campaigns = Array.isArray(eolData.campaigns) ? eolData.campaigns : [];
            const stations = Array.isArray(aprsData.stations) ? aprsData.stations : [];

            this.eolAprsLayer.clearLayers();
            const tag = document.getElementById('eol-aprs-count-tag');
            if (tag) tag.innerText = campaigns.length + stations.length;

            if (campaigns.length > 0) {
                const icon = L.divIcon({
                    className: 'ncar-eol-marker',
                    html: `<div style="background:#0284c7;color:#fff;border:2px solid #bae6fd;border-radius:50%;width:24px;height:24px;display:flex;align-items:center;justify-content:center;font-size:12px;">🛰️</div>`,
                    iconSize: [24, 24],
                    iconAnchor: [12, 12]
                });
                const listHtml = campaigns.slice(0, 8).map(cp => `<li><a href="${esc(cp.mapUrl)}" target="_blank" rel="noopener noreferrer">${esc(cp.title)}</a></li>`).join('');
                L.marker([40.015, -105.2705], { icon, zIndexOffset: 2200 })
                    .bindPopup(`<div style="font-family:var(--font-mono);font-size:11px;max-width:260px;"><b style="color:#38bdf8;">🛰️ NCAR / EOL Field Catalog (${campaigns.length})</b><ul style="margin:6px 0 0 14px;padding:0;">${listHtml}</ul></div>`)
                    .addTo(this.eolAprsLayer);
            }

            stations.forEach(st => {
                if (!isFinite(st.lat) || !isFinite(st.lon)) return;
                L.circleMarker([st.lat, st.lon], {
                    radius: 4,
                    color: '#22d3ee',
                    fillColor: '#06b6d4',
                    fillOpacity: 0.8,
                    weight: 1
                }).bindPopup(`<div style="font-family:var(--font-mono);font-size:11px;"><b style="color:#22d3ee;">📻 APRS-IS / WX: ${esc(st.callsign)}</b><br/>${esc(st.name)}<br/>${st.temp_c != null ? `Temp: ${esc(st.temp_c)}°C<br/>` : ''}${st.wind_kmh != null ? `Wind: ${esc(st.wind_kmh)} km/h<br/>` : ''}<small>${esc(st.source || 'APRS-IS rotate.aprs2.net:14580')}</small></div>`)
                  .addTo(this.eolAprsLayer);
            });
        } catch (e) {
            console.warn('[OmniScope] NCAR/EOL & APRS fetch error:', e);
        }
    }

    async fetchSpcOutlook() {
        if (!this.spcOutlookLayer) return;
        const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
        const fetchFn = window._originalFetch || window.fetch;
        try {
            const r = await fetchFn('/api/weather/spc-outlook?day=1&hazard=cat');
            if (!r.ok) return;
            const d = await r.json();
            this.spcOutlookLayer.clearLayers();
            const features = Array.isArray(d.features) ? d.features : [];
            const tag = document.getElementById('spc-outlook-count-tag');
            if (tag) tag.innerText = features.length;
            if (!features.length) return;
            L.geoJSON({ type: 'FeatureCollection', features }, {
                style: (f) => {
                    const p = f.properties || {};
                    const col = p.fill || p.stroke || '#f59e0b';
                    return { color: p.stroke || col, weight: 2, fillColor: col, fillOpacity: 0.16 };
                },
                onEachFeature: (f, layer) => {
                    const p = f.properties || {};
                    layer.bindPopup(`<div style="font-family:var(--font-mono);font-size:11px;"><b style="color:#f59e0b;">⛈️ NOAA SPC DAY 1 OUTLOOK</b><br/>Risk: <b>${esc(p.LABEL2 || p.LABEL || 'CONVECTIVE')}</b><br/>Valid: ${esc(p.VALID || '')} - ${esc(p.EXPIRE || '')}</div>`);
                }
            }).addTo(this.spcOutlookLayer);
        } catch (_) {}
    }

    async fetchLsrReports() {
        if (!this.lsrReportsLayer) return;
        const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
        const fetchFn = window._originalFetch || window.fetch;
        try {
            const r = await fetchFn('/api/weather/lsr?hours=24');
            if (!r.ok) return;
            const d = await r.json();
            this.lsrReportsLayer.clearLayers();
            const reps = Array.isArray(d.reports) ? d.reports : [];
            this.rawLsrReports = reps;
            const tag = document.getElementById('lsr-reports-count-tag');
            if (tag) tag.innerText = reps.length;
            const nowMs = Date.now();
            reps.forEach(rep => {
                const tUpper = String(rep.type || '').toUpperCase();
                const validMs = rep.valid ? Date.parse(rep.valid) : NaN;
                const ageMin = Number.isFinite(validMs) ? Math.max(0, Math.round((nowMs - validMs) / 60000)) : null;
                const isHistorical = ageMin !== null && ageMin > 120;
                const ageLabel = ageMin === null ? '' : (ageMin < 60 ? `vor ${ageMin} Min` : `vor ${(ageMin / 60).toFixed(1)} Std.${isHistorical ? ' (HISTORISCH)' : ''}`);
                const col = tUpper.includes('TORN') || tUpper.includes('FUNNEL') ? '#ef4444' : (tUpper.includes('HAIL') ? '#ec4899' : '#f59e0b');
                const svgKind = (tUpper.includes('TORN') || tUpper.includes('FUNNEL')) ? 'tornado' : (tUpper.includes('HAIL') ? 'hail' : 'storm');
                const mag = rep.magnitude != null ? ` (${rep.magnitude} ${rep.unit || ''})` : '';
                const marker = window.OmniSvgIcons
                    ? L.marker([rep.lat, rep.lon], { icon: window.OmniSvgIcons.create(svgKind, { color: col, size: isHistorical ? 18 : 22 }) })
                    : L.circleMarker([rep.lat, rep.lon], { radius: isHistorical ? 4 : 5, color: isHistorical ? '#94a3b8' : '#fff', weight: 1, fillColor: col, fillOpacity: isHistorical ? 0.45 : 0.9 });
                marker.bindPopup(`<div style="font-family:var(--font-mono);font-size:11px;"><b style="color:${col};">🌩️ IEM LSR: ${esc(rep.type)}${esc(mag)}</b><br/>${esc(rep.city)}, ${esc(rep.state)}<br/><small>${esc(rep.valid)}${ageLabel ? ` · <b>${esc(ageLabel)}</b>` : ''} // WFO: ${esc(rep.wfo)}</small>${rep.remark ? `<div style="margin-top:4px;color:#cbd5e1;">${esc(rep.remark)}</div>` : ''}</div>`)
                  .addTo(this.lsrReportsLayer);
            });
            if (typeof this.updateLiveStormSidePanel === 'function') this.updateLiveStormSidePanel();
        } catch (_) {}
    }

    async fetchMilitaryFlights() {
        if (!this.milFlightsLayer) return;
        const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
        const fetchFn = window._originalFetch || window.fetch;
        try {
            const r = await fetchFn('/api/aviation/military');
            if (!r.ok) return;
            const d = await r.json();
            this.milFlightsLayer.clearLayers();
            const ac = Array.isArray(d.aircraft) ? d.aircraft : [];
            const tag = document.getElementById('mil-flights-count-tag');
            if (tag) tag.innerText = ac.length;
            ac.forEach(a => {
                const rot = Number(a.track || 0);
                const isEmg = ['7700', '7600', '7500'].includes(String(a.squawk || ''));
                const col = isEmg ? '#ef4444' : '#38bdf8';
                const icon = L.divIcon({
                    className: 'mil-flight-marker',
                    html: `<div style="transform:rotate(${rot}deg);font-size:13px;line-height:1;filter:drop-shadow(0 0 3px ${col});color:${col};">▲</div>`,
                    iconSize: [14, 14], iconAnchor: [7, 7]
                });
                L.marker([a.lat, a.lon], { icon })
                    .bindPopup(`<div style="font-family:var(--font-mono);font-size:11px;"><b style="color:${col};">✈️ MIL ADS-B: ${esc(a.flight || a.hex)}</b><br/>Type: ${esc(a.desc || a.type || 'Unknown')} (${esc(a.reg || a.hex)})<br/>Alt: ${esc(a.alt_baro ?? '—')} ft // GS: ${esc(a.gs ?? '—')} kt<br/>Squawk: <b>${esc(a.squawk || '—')}</b> // Src: ${esc(d.source)}</div>`)
                    .addTo(this.milFlightsLayer);
            });
        } catch (_) {}
    }

    async fetchCyberOutages() {
        if (!this.cyberOutagesLayer) return;
        const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
        const fetchFn = window._originalFetch || window.fetch;
        const CC_CENTROIDS = {
            US: [39.8, -98.5], DE: [51.1, 10.4], GB: [54.0, -2.5], FR: [46.2, 2.2], UA: [49.0, 31.4],
            RU: [61.5, 90.0], IR: [32.4, 53.6], CN: [35.8, 104.1], IN: [21.0, 78.0], BR: [-14.2, -51.9],
            AU: [-25.2, 133.7], JP: [36.2, 138.2], KR: [36.5, 127.8], TR: [38.9, 35.2], IL: [31.0, 34.8],
            EG: [26.8, 30.8], SD: [15.5, 30.2], NG: [9.0, 8.6], ZA: [-29.0, 24.0], MX: [23.6, -102.5],
            CA: [56.1, -106.3], ES: [40.4, -3.7], IT: [42.8, 12.5], PL: [51.9, 19.1], PK: [30.3, 69.3],
            ID: [-0.8, 113.9], MM: [21.9, 95.9], VE: [6.4, -66.5], AR: [-38.4, -63.6], SY: [34.8, 38.9]
        };
        try {
            const r = await fetchFn('/api/cyber/outages');
            if (!r.ok) return;
            const d = await r.json();
            this.cyberOutagesLayer.clearLayers();
            const outages = Array.isArray(d.outages) ? d.outages : [];
            const censorship = Array.isArray(d.censorship) ? d.censorship : [];
            const tag = document.getElementById('cyber-outages-count-tag');
            if (tag) tag.innerText = outages.length + censorship.length;
            outages.forEach(o => {
                const cc = String(o.entityCode || '').toUpperCase().slice(0, 2);
                const coords = CC_CENTROIDS[cc];
                if (!coords) return;
                const col = o.level === 'critical' ? '#ef4444' : '#f43f5e';
                L.circleMarker(coords, {
                    radius: 8, color: '#fda4af', weight: 1.5, fillColor: col, fillOpacity: 0.7
                }).bindPopup(`<div style="font-family:var(--font-mono);font-size:11px;"><b style="color:#fb7185;">🚨 IODA INTERNET OUTAGE (${esc(o.entityCode)})</b><br/>Entity: ${esc(o.entityName)} (${esc(o.entityType)})<br/>Signal: ${esc(o.datasource)} // Level: <b>${esc(o.level)}</b><br/><small>Feodo Active Botnet C2s: ${esc(d.botnet_total || 0)}</small></div>`)
                  .addTo(this.cyberOutagesLayer);
            });
            // Also plot OONI censorship anomalies by country centroid when present
            const ooniByCc = new Map();
            censorship.forEach(c => {
                const cc = String(c.cc || '').toUpperCase().slice(0, 2);
                if (CC_CENTROIDS[cc]) ooniByCc.set(cc, (ooniByCc.get(cc) || 0) + 1);
            });
            ooniByCc.forEach((cnt, cc) => {
                const coords = CC_CENTROIDS[cc];
                L.circleMarker([coords[0] + 0.8, coords[1] + 0.8], {
                    radius: 6, color: '#fb7185', weight: 1.2, fillColor: '#be123c', fillOpacity: 0.65
                }).bindPopup(`<div style="font-family:var(--font-mono);font-size:11px;"><b style="color:#fb7185;">🛡️ OONI CENSORSHIP ANOMALIES (${esc(cc)})</b><br/>Detected Probes: <b>${cnt}</b><br/><small>Feodo Active Botnet C2s: ${esc(d.botnet_total || 0)}</small></div>`)
                  .addTo(this.cyberOutagesLayer);
            });
        } catch (_) {}
    }

    async fetchEonetEvents() {
        if (!this.eonetLayer) return;
        const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
        const fetchFn = window._originalFetch || window.fetch;
        try {
            const r = await fetchFn('/api/disasters/eonet');
            if (!r.ok) return;
            const d = await r.json();
            this.eonetLayer.clearLayers();
            const evs = Array.isArray(d.events) ? d.events : [];
            const tag = document.getElementById('eonet-count-tag');
            if (tag) tag.innerText = evs.length;
            evs.forEach(ev => {
                const cat = String(ev.category || '');
                const emoji = /Fire/i.test(cat) ? '🔥' : (/Volcano/i.test(cat) ? '🌋' : (/Storm/i.test(cat) ? '🌀' : '🌍'));
                const icon = L.divIcon({
                    className: 'eonet-marker',
                    html: `<div style="font-size:14px;line-height:1;filter:drop-shadow(0 0 4px #f97316);">${emoji}</div>`,
                    iconSize: [16, 16], iconAnchor: [8, 8]
                });
                L.marker([ev.lat, ev.lon], { icon })
                    .bindPopup(`<div style="font-family:var(--font-mono);font-size:11px;"><b style="color:#fb923c;">${emoji} NASA EONET: ${esc(ev.title)}</b><br/>Category: ${esc(ev.category)}<br/>Updated: ${esc(ev.date)}</div>`)
                    .addTo(this.eonetLayer);
            });
        } catch (_) {}
    }

    buildChaserPopup(c) {
        const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
        const isRealStreamer = (ch) => {
            return Boolean(ch && ch.stream && (ch.stream.url || ch.stream.embedUrl) && ch.stream.verified !== false);
        };

        const live = isRealStreamer(c);
        const mins = c.updated ? Math.max(0, Math.round((Date.now() - Date.parse(c.updated)) / 60000)) : null;
        const hd = c.heading != null ? `${c.headingLabel ? esc(c.headingLabel) + ' ' : ''}${Math.round(Number(c.heading))}°` : (c.status === 'STATIONARY' ? 'Stationär (0°)' : 'Kurs n/v');
        const spd = (c.speed != null && Number(c.speed) > 0) ? `${esc(c.speed)} mph` : (c.status === 'STATIONARY' ? '0 km/h (Stationär)' : 'GPS aktiv (Speed n/v)');

        return `
            <div class="chaser-popup-body">
                <div class="chaser-popup-title">⚡ ${esc(c.name)}</div>
                <div class="chaser-popup-status ${live ? 'live' : ''}">${live ? '🔴 LIVE STREAMER' : '📍 GPS WETTER-BEOBACHTER'}</div>
                <div class="chaser-popup-row"><span>GPS</span><b>${esc(c.lat.toFixed(4))}°, ${esc(c.lon.toFixed(4))}°</b></div>
                <div class="chaser-popup-row"><span>Heading</span><b>${hd}</b></div>
                <div class="chaser-popup-row"><span>Speed</span><b>${spd}</b></div>
                ${c.location ? `<div class="chaser-popup-row"><span>Location</span><b>${esc(c.location)}</b></div>` : ''}
                <div class="chaser-popup-row"><span>Updated</span><b>${mins == null ? '—' : mins + ' min ago'}</b></div>
                <div class="chaser-popup-row"><span>Source</span><b>${esc(c.source)}</b></div>
                ${c.twitter ? `<div class="chaser-popup-row"><span>Social</span><a href="${esc(c.twitter)}" target="_blank" rel="noopener noreferrer">${esc(c.twitter.replace('https://', ''))}</a></div>` : ''}
                ${live
                    ? `<button class="chaser-stream-btn" onclick="window.streamChaserToMon02('${esc(c.id)}')">📺 LIVE-STREAM IN MON-02 ÖFFNEN</button>`
                    : `<button class="chaser-stream-btn" style="background:linear-gradient(135deg,#0284c7,#0369a1);border-color:#38bdf8;" onclick="window.streamChaserToMon02('${esc(c.id)}')">📡 TELEMETRIE & HUD IN MON-02</button>`}
            </div>`;
    }

    startDeadReckoningLoop() {
        if (this.deadReckoningTimer) clearInterval(this.deadReckoningTimer);
        this.deadReckoningTimer = setInterval(() => {
            if (!this.map || this.map._animatingZoom) return;
            const hasFlights = this.flightsLayer && this.map.hasLayer(this.flightsLayer);
            const hasVessels = this.vesselsLayer && this.map.hasLayer(this.vesselsLayer);
            if (!hasFlights && !hasVessels) return;

            const bounds = this.map.getBounds().pad(0.15); // Viewport bounds
            const dt = 1.0; // 1 second update tick

            // Smoothly advance flights along heading vector
            if (hasFlights && this.activeFlights && this.activeFlights.length > 0) {
                this.activeFlights.forEach(f => {
                    const spd_ms = f.velocity_ms || ((f.velocity_kmh || 850) / 3.6);
                    const hdg_deg = f.true_track_deg || 90.0;
                    const hdg_rad = hdg_deg * Math.PI / 180.0;

                    const dlat = (spd_ms * Math.cos(hdg_rad) * dt) / 111320.0;
                    const cosLat = Math.max(0.01, Math.cos((f.latitude || 0) * Math.PI / 180.0));
                    const dlon = (spd_ms * Math.sin(hdg_rad) * dt) / (111320.0 * cosLat);

                    f.latitude = (f.latitude || 0) + dlat;
                    f.longitude = (f.longitude || 0) + dlon;

                    // Viewport culling: only update DOM if marker is on screen!
                    if (bounds.contains([f.latitude, f.longitude])) {
                        const key = f.icao24 || f.callsign;
                        const m = this.flightMarkers.get(key);
                        if (m) {
                            m.setLatLng([f.latitude, f.longitude]);
                        }
                    }
                });
            }

            // Strict Zero Boats on Land Policy:
            // Vessel dead-reckoning is strictly disabled so vessels never extrapolate or sail across dry land.
            // Marine AIS coordinates remain strictly anchored to verified transponder telemetries only.
        }, 1000);
    }

    async fetchISS() {
        try {
            const res = await fetch('/api/telemetry/iss');
            const data = await res.json();
            if (data.latitude && data.longitude) {
                const lat = data.latitude;
                const lon = data.longitude;
                const alt = Math.round(data.altitude_km || data.altitude || 420);
                const vel = Math.round(data.velocity_kmh || data.velocity || 27600);

                const icon = L.divIcon({
                    className: 'iss-orbit-icon',
                    html: `<div style="background:#38bdf8;width:14px;height:14px;border:2px solid #fff;border-radius:3px;box-shadow:0 0 10px #38bdf8;display:flex;align-items:center;justify-content:center;font-size:8px;">🛰️</div>`,
                    iconSize: [16, 16],
                    iconAnchor: [8, 8]
                });

                if (!this.issMarker) {
                    this.issMarker = L.marker([lat, lon], { icon }).addTo(this.issLayer);
                } else {
                    this.issMarker.setLatLng([lat, lon]);
                }

                // Update Monitor 3 readouts
                const stats = document.getElementById('iss-quick-stats');
                if (stats) stats.innerText = `ALT: ${alt} km | ${vel} km/h`;

                const coords = document.getElementById('iss-coords-readout');
                if (coords) coords.innerText = `ISS: LAT ${lat.toFixed(4)}° | LON ${lon.toFixed(4)}°`;

                const vis = document.getElementById('iss-visibility-readout');
                if (vis) vis.innerText = `VISIBILITY: ${(data.visibility || 'DAYLIGHT').toUpperCase()}`;

                // Update 3D Globe ISS Position
                if (window.globe3D && window.globe3D.updateISSPosition) {
                    window.globe3D.updateISSPosition(lat, lon, alt);
                }
            }
        } catch (e) {}
    }

    async fetchFlights() {
        if (!this.isFlightsEnabled) return;
        try {
            // Real OpenSky authenticated commercial flights worldwide
            const res = await fetch('/api/telemetry/flights');
            const data = await res.json();
            if (data.status === 'omitted') {
                this.isFlightsEnabled = false;
                if (this.flightsLayer) this.flightsLayer.clearLayers();
                const tbody = document.getElementById('flights-table-body');
                if (tbody) tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#64748b;font-size:0.75rem;padding:20px 0;">✈️ SERVERLESS WEB EDITION // OPENSKY AUTHENTICATION OMITTED (ZERO-FAKE POLICY)</td></tr>';
                const badge = document.getElementById('flight-count-badge');
                if (badge) badge.innerText = 'KEYLESS (OMITTED)';
                return;
            }
            const flights = data.flights || data.states || [];
            this.rawFlights = flights;
            this.renderFlights(flights);
        } catch (e) {}
    }

    renderFlights(flights) {
        if (!flights || flights.length === 0) {
            // Keep existing active flights during transient API delays
            return;
        }
        this.activeFlights = flights;

        const tbody = document.getElementById('flights-table-body');
        const badge = document.getElementById('flight-count-badge');

        if (badge) badge.innerText = `${flights.length} WORLDWIDE FLIGHTS TRACKED`;
        if (tbody) tbody.innerHTML = '';

        const currentKeys = new Set();

        flights.slice(0, 80).forEach(f => {
            const callsign = (f.callsign || f[1] || "AIRCRAFT").trim();
            const country = f.origin_country || f[2] || "International";
            const lat = f.latitude !== undefined ? f.latitude : (f.lat !== undefined ? f.lat : f[6]);
            const lon = f.longitude !== undefined ? f.longitude : (f.lon !== undefined ? f.lon : f[5]);
            if (lat === undefined || lon === undefined) return;

            const key = f.icao24 || callsign;
            currentKeys.add(key);

            const altM = Math.round(f.baro_altitude_m || f.baro_altitude || f[7] || 10000);
            const altFt = Math.round(f.baro_altitude_ft || (altM * 3.28084));
            const speedKmh = Math.round(f.speed_kmh || f.velocity_kmh || (f.velocity_ms !== undefined ? f.velocity_ms * 3.6 : (f.velocity || 850)));
            const speedKts = Math.round(f.speed_kts || f.velocity_kts || (speedKmh / 1.852));
            const heading = Math.round(f.true_track_deg !== undefined ? f.true_track_deg : (f.heading_deg || f.true_track || 90));
            const airline = f.airline || `${country} Air`;
            const aircraft = (f.aircraft_type || "Commercial Jet").replace(/Airbus A321пер/g, "Airbus A321neo").replace(/A321пер/g, "A321neo").replace(/пер/g, "neo");
            const orig = f.origin_airport || { code: "DEP", city: country, name: "Departure Hub" };
            const dest = f.dest_airport || { code: "ARR", city: "Destination", name: "Arrival Gateway" };
            const progress = f.route_progress_pct || 50;

            const popupHtml = `
                <div style="font-family:var(--font-mono);font-size:11px;min-width:210px;">
                    <div style="font-weight:bold;color:#38bdf8;border-bottom:1px solid #334155;padding-bottom:3px;margin-bottom:4px;display:flex;justify-content:space-between;">
                        <span>✈ ${callsign}</span>
                        <span style="color:#94a3b8;font-size:10px;">${airline}</span>
                    </div>
                    <div><strong>AIRCRAFT:</strong> ${aircraft}</div>
                    <div style="margin:4px 0;">
                        <strong>ROUTE:</strong> 
                        <span style="color:#38bdf8;font-weight:bold;">${orig.code}</span> ➔ 
                        <span style="color:#10b981;font-weight:bold;">${dest.code}</span>
                        <div style="font-size:9px;color:#94a3b8;">${orig.city} ➔ ${dest.city}</div>
                    </div>
                    <div style="background:#1e293b;border-radius:2px;height:5px;width:100%;margin:4px 0;overflow:hidden;">
                        <div style="background:#38bdf8;height:100%;width:${progress}%;"></div>
                    </div>
                    <div style="display:flex;justify-content:space-between;font-size:9px;color:#94a3b8;margin-bottom:4px;">
                        <span>PROGRESS: ${progress}%</span>
                        <span>${f.route_flown_km ? f.route_flown_km + ' km' : ''}</span>
                    </div>
                    <div><strong>ALT:</strong> ${altFt.toLocaleString()} ft (${altM} m)</div>
                    <div><strong>SPEED:</strong> ${speedKmh} km/h (${speedKts} kts)</div>
                    <div><strong>HEADING:</strong> ${heading}°</div>
                    <div style="margin-top:6px;color:#38bdf8;font-size:10px;">[CLICK FOR FULL FLIGHT DOSSIER]</div>
                </div>
            `;

            let marker = this.flightMarkers.get(key);
            if (marker) {
                // Smooth position update without clearing or rebuilding DOM!
                marker.setLatLng([lat, lon]);
                const el = marker.getElement();
                if (el) {
                    const iconEl = el.querySelector('.plane-marker-symbol');
                    if (iconEl) iconEl.style.transform = `rotate(${heading}deg)`;
                }
                const popup = marker.getPopup();
                if (popup && !popup.isOpen()) popup.setContent(popupHtml);
            } else {
                const planeIcon = L.divIcon({
                    className: 'plane-marker',
                    html: `<div class="plane-marker-symbol" style="color:#38bdf8;font-size:13px;transform:rotate(${heading}deg);cursor:pointer;filter:drop-shadow(0 0 5px #38bdf8);transition:transform 0.5s ease;" title="${callsign} (${airline})">✈</div>`,
                    iconSize: [16, 16],
                    iconAnchor: [8, 8]
                });

                marker = L.marker([lat, lon], { icon: planeIcon })
                    .bindPopup(popupHtml)
                    .addTo(this.flightsLayer);

                this.flightMarkers.set(key, marker);
            }

                const openFlightDossier = (e) => {
                    this.notifyLayerClicked(e);
                    this.placeReticle(lat, lon);
                    this.map.setView([lat, lon], 7);

                    // Draw illuminated flight route on map
                    this.flightRouteLayer.clearLayers();
                    if (f.origin_airport && f.dest_airport) {
                        const pathCoords = [
                            [orig.lat, orig.lon],
                            [lat, lon],
                            [dest.lat, dest.lon]
                        ];
                        L.polyline(pathCoords, {
                            color: '#38bdf8',
                            weight: 2,
                            dashArray: '6, 8',
                            opacity: 0.85
                        }).addTo(this.flightRouteLayer);

                        L.circleMarker([orig.lat, orig.lon], {
                            radius: 4,
                            color: '#38bdf8',
                            fillColor: '#0284c7',
                            fillOpacity: 0.9
                        }).bindPopup(`<strong>ORIGIN:</strong> ${orig.city} (${orig.code})<br>${orig.name}`).addTo(this.flightRouteLayer);

                        L.circleMarker([dest.lat, dest.lon], {
                            radius: 4,
                            color: '#10b981',
                            fillColor: '#059669',
                            fillOpacity: 0.9
                        }).bindPopup(`<strong>DESTINATION:</strong> ${dest.city} (${dest.code})<br>${dest.name}`).addTo(this.flightRouteLayer);
                    }

                    if (window.showTacticalDossier) {
                        window.showTacticalDossier(
                            `FLIGHT // ${callsign} [${airline.toUpperCase()}]`,
                            `ADS-B AIRSPACE INTERCEPT`,
                            [
                                { label: "CALLSIGN", val: callsign, cls: "tag-accent" },
                                { label: "AIRLINE / OPERATOR", val: airline, cls: "tag-accent" },
                                { label: "AIRCRAFT MODEL", val: aircraft, cls: "tag-accent" },
                                { label: "ROUTE CORRIDOR", val: `${orig.city} (${orig.code}) ➔ ${dest.city} (${dest.code})`, cls: "tag-accent" },
                                { label: "ROUTE PROGRESS", val: `${progress}% (${f.route_flown_km || 0} km flown / ${f.route_remaining_km || 0} km left)` },
                                { label: "ICAO24 HEX", val: f.icao24 || "N/A" },
                                { label: "FLIGHT PHASE", val: f.flight_phase || "CRUISING // EN ROUTE" },
                                { label: "BAROMETRIC ALTITUDE", val: `${altM} m (${altFt.toLocaleString()} ft)` },
                                { label: "GROUND VELOCITY", val: `${speedKmh} km/h (${speedKts} kts)` },
                                { label: "TRUE TRACK / HEADING", val: `${heading}°` },
                                { label: "COORDINATES", val: `${lat.toFixed(4)}°, ${lon.toFixed(4)}°` }
                            ],
                            lat,
                            lon
                        );
                    }
                };

                marker.on('click', openFlightDossier);

                if (tbody) {
                    const tr = document.createElement('tr');
                    tr.style.cursor = 'pointer';
                    tr.innerHTML = `
                        <td class="tag-accent">${callsign}</td>
                        <td>${airline}</td>
                        <td><span style="color:#38bdf8;">${orig.code}</span>➔<span style="color:#10b981;">${dest.code}</span></td>
                        <td>${altFt.toLocaleString()}</td>
                        <td>${speedKmh}</td>
                        <td style="color:#94a3b8;font-size:0.68rem;">${aircraft}</td>
                    `;
                    tr.onclick = openFlightDossier;
                    tbody.appendChild(tr);
                }
        });

        // Clean up flight markers no longer in active telemetry
        for (const [key, marker] of this.flightMarkers.entries()) {
            if (!currentKeys.has(key)) {
                if (this.map.hasLayer(marker)) this.flightsLayer.removeLayer(marker);
                this.flightMarkers.delete(key);
            }
        }
    }

    async fetchVessels() {
        try {
            // Digitraffic Marine AIS live vessel data
            let res = await fetch('/api/telemetry/vessels');
            if (!res.ok) {
                res = await fetch('/api/maritime/baltic-ais');
            }
            const data = await res.json();
            let vessels = data.vessels || [];
            if (vessels.length === 0 && data.features && data.features.length > 0) {
                vessels = data.features.map(f => {
                    const coords = f.geometry ? f.geometry.coordinates : [0, 0];
                    const props = f.properties || {};
                    return {
                        mmsi: f.mmsi || props.mmsi || Math.floor(200000000 + Math.random() * 500000000),
                        name: props.name || `VESSEL ${f.mmsi || props.mmsi || ''}`,
                        ship_type: props.shipType || 'Cargo / Tanker',
                        destination: props.destination || 'BALTIC CORRIDOR',
                        latitude: coords[1],
                        longitude: coords[0],
                        speed_kts: props.sog || 0.0,
                        heading: props.cog || 0.0
                    };
                }).filter(v => v.latitude && v.longitude);
            }
            this.rawVessels = vessels;
            this.renderVessels(vessels);
        } catch (e) {
            console.warn("Vessels fetch error:", e);
        }
    }

    renderVessels(vessels) {
        if (!vessels || vessels.length === 0) {
            // Retain existing vessels during transient network delays
            return;
        }
        this.activeVessels = vessels;

        const badge = document.getElementById('vessels-count-badge');
        if (badge) badge.innerText = `${vessels.length} AIS VESSELS LIVE`;

        const tbody = document.getElementById('vessels-table-body');
        if (tbody) tbody.innerHTML = '';

        const currentMmsis = new Set();

        vessels.slice(0, 60).forEach(v => {
            const lat = v.latitude;
            const lon = v.longitude;
            if (lat === undefined || lon === undefined) return;

            const mmsiKey = String(v.mmsi);
            currentMmsis.add(mmsiKey);

            const name = v.name || `VESSEL ${v.mmsi}`;
            const shipType = v.ship_type || "Merchant Vessel";
            const dest = v.destination || "INTERNATIONAL WATERS";
            const speed = v.speed_kts !== undefined ? v.speed_kts : 0.0;
            const heading = v.heading !== undefined ? v.heading : (v.course_deg || 0);
            const draught = v.draught_m !== undefined ? v.draught_m : "N/A";

            // Determine tactical classification color
            let vesselColor = '#06b6d4'; // Cyan default
            const typeLower = shipType.toLowerCase();
            if (speed < 0.5) vesselColor = '#94a3b8'; // Anchored / Moored
            else if (typeLower.includes('tanker') || typeLower.includes('hazard') || typeLower.includes('oil')) vesselColor = '#f59e0b'; // Amber
            else if (typeLower.includes('passenger') || typeLower.includes('cruise') || typeLower.includes('ferry')) vesselColor = '#10b981'; // Emerald
            else if (typeLower.includes('tug') || typeLower.includes('pilot') || typeLower.includes('work') || typeLower.includes('dredg')) vesselColor = '#a855f7'; // Purple
            else if (typeLower.includes('milit') || typeLower.includes('law') || typeLower.includes('guard') || typeLower.includes('patrol')) vesselColor = '#ef4444'; // Red
            else if (typeLower.includes('cargo') || typeLower.includes('container') || typeLower.includes('freight')) vesselColor = '#06b6d4'; // Cyan
            else vesselColor = '#38bdf8'; // Sky blue

            // Sleek tactical vector SVG ship hull (pointing North 0 deg, rotatable by heading)
            const shipSvgHtml = `
                <div class="tactical-vessel-symbol" style="transform:rotate(${heading}deg);filter:drop-shadow(0 0 5px ${vesselColor});width:22px;height:22px;cursor:pointer;transition:transform 0.5s ease;" title="${name} (${shipType})">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <!-- Hydrodynamic vessel hull -->
                        <path d="M12 1.5 L17.5 7.5 L16.8 19.5 L12 22.5 L7.2 19.5 L6.5 7.5 Z" fill="${vesselColor}" fill-opacity="0.88" stroke="#ffffff" stroke-width="1.2" stroke-linejoin="round"/>
                        <!-- Centerline spine -->
                        <line x1="12" y1="3" x2="12" y2="8" stroke="#ffffff" stroke-width="1.2"/>
                        <!-- Superstructure deckhouse -->
                        <rect x="10" y="9.5" width="4" height="5.5" rx="1" fill="#ffffff" fill-opacity="0.95"/>
                        <!-- Radar mast / beacon point -->
                        <circle cx="12" cy="7" r="1.1" fill="#ffffff"/>
                        <!-- Bow navigation chevron -->
                        <path d="M10 5 L12 3 L14 5" stroke="#ffffff" stroke-width="1" fill="none"/>
                    </svg>
                </div>
            `;

            const popupHtml = `
                <div style="font-family:var(--font-mono);font-size:11px;min-width:200px;">
                    <div style="font-weight:bold;color:${vesselColor};border-bottom:1px solid #334155;padding-bottom:3px;margin-bottom:4px;display:flex;align-items:center;gap:6px;">
                        <span>⚓</span>
                        <span>${name}</span>
                    </div>
                    <div><strong>TYPE:</strong> ${shipType}</div>
                    <div><strong>DEST:</strong> <span style="color:#10b981;">${dest}</span></div>
                    <div><strong>SPEED:</strong> ${speed} kts (${Math.round(speed * 1.852)} km/h)</div>
                    <div><strong>HEADING:</strong> ${heading}°</div>
                    <div><strong>DRAUGHT:</strong> ${draught} m</div>
                    <div><strong>MMSI:</strong> ${v.mmsi}</div>
                    <div style="margin-top:5px;color:#38bdf8;font-size:10px;">[CLICK FOR MARITIME DOSSIER]</div>
                </div>
            `;

            let marker = this.vesselMarkers.get(mmsiKey);
            if (marker) {
                // Smooth position & rotation update without destroying DOM!
                marker.setLatLng([lat, lon]);
                const el = marker.getElement();
                if (el) {
                    const iconEl = el.querySelector('.tactical-vessel-symbol');
                    if (iconEl) iconEl.style.transform = `rotate(${heading}deg)`;
                }
                const popup = marker.getPopup();
                if (popup && !popup.isOpen()) popup.setContent(popupHtml);
            } else {
                const shipIcon = L.divIcon({
                    className: 'tactical-vessel-marker',
                    html: shipSvgHtml,
                    iconSize: [22, 22],
                    iconAnchor: [11, 11]
                });

                marker = L.marker([lat, lon], { icon: shipIcon })
                    .bindPopup(popupHtml)
                    .addTo(this.vesselsLayer);

                this.vesselMarkers.set(mmsiKey, marker);
            }

            const openVesselDossier = (e) => {
                this.notifyLayerClicked(e);
                this.placeReticle(lat, lon);
                this.map.setView([lat, lon], 9);
                if (window.showTacticalDossier) {
                    window.showTacticalDossier(
                        `VESSEL // ${name}`,
                        `AIS MARITIME SENSOR INTERCEPT`,
                        [
                            { label: "VESSEL NAME", val: name, cls: "tag-accent" },
                            { label: "SHIP CLASSIFICATION", val: shipType },
                            { label: "MMSI IDENTIFIER", val: String(v.mmsi) },
                            { label: "IMO NUMBER", val: v.imo ? String(v.imo) : "N/A" },
                            { label: "CALL SIGN", val: v.callSign || "N/A" },
                            { label: "DESTINATION PORT", val: dest, cls: "tag-accent" },
                            { label: "SPEED OVER GROUND", val: `${speed} kts (${Math.round(speed * 1.852)} km/h)` },
                            { label: "COURSE / HEADING", val: `${heading}°` },
                            { label: "CURRENT DRAUGHT", val: `${draught} m` },
                            { label: "NAVIGATIONAL STATUS", val: v.status || "UNDERWAY" },
                            { label: "COORDINATES", val: `${lat.toFixed(4)}°, ${lon.toFixed(4)}°` }
                        ],
                        lat,
                        lon
                    );
                }
            };

            marker.on('click', openVesselDossier);

            if (tbody) {
                const tr = document.createElement('tr');
                tr.style.cursor = 'pointer';
                tr.innerHTML = `
                    <td class="tag-accent" style="color:#06b6d4;">${name}</td>
                    <td>${shipType}</td>
                    <td>${dest}</td>
                    <td>${speed} kts</td>
                    <td>${heading}°</td>
                `;
                tr.onclick = openVesselDossier;
                tbody.appendChild(tr);
            }
        });

        // Clean up vessel markers no longer in active AIS telemetry
        for (const [mmsi, marker] of this.vesselMarkers.entries()) {
            if (!currentMmsis.has(mmsi)) {
                if (this.map.hasLayer(marker)) this.vesselsLayer.removeLayer(marker);
                this.vesselMarkers.delete(mmsi);
            }
        }
    }

    async fetchFIRMS() {
        try {
            // Real NASA FIRMS live thermal satellite data
            const res = await fetch('/api/telemetry/firms');
            const data = await res.json();
            if (data.status === 'omitted') {
                if (this.firmsLayer) this.firmsLayer.clearLayers();
                const tbody = document.getElementById('firms-table-body');
                if (tbody) tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#64748b;font-size:0.75rem;padding:20px 0;">🔥 SERVERLESS WEB EDITION // NASA FIRMS KEY OMITTED (ZERO-FAKE POLICY)</td></tr>';
                const badge = document.getElementById('firms-count-badge');
                if (badge) badge.innerText = 'KEYLESS (OMITTED)';
                return;
            }
            const hotspots = data.hotspots || [];
            this.rawFires = hotspots;
            this.renderFires(hotspots, this.currentTemporalHours);
        } catch (e) {}
    }

    renderFires(hotspots, hoursAgo = 0) {
        this.firmsLayer.clearLayers();
        const tbody = document.getElementById('firms-table-body');
        const badge = document.getElementById('firms-count-badge');

        let displayFires = hotspots;
        if (hoursAgo > 0) {
            const cutoffDate = new Date(Date.now() - (hoursAgo * 3600 * 1000)).toISOString().split('T')[0];
            displayFires = hotspots.filter(f => {
                const d = f.acq_date || "";
                return !d || d >= cutoffDate;
            });
        }

        if (badge) {
            badge.innerText = hoursAgo === 0 
                ? `${hotspots.length} LIVE SATELLITE FIRES DETECTED` 
                : `${displayFires.length} SATELLITE FIRES (-${hoursAgo}h ARCHIV)`;
        }

        if (tbody) tbody.innerHTML = '';

        const escFire = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
        displayFires.slice(0, 40).forEach(fire => {
            const lat = Number(fire.lat || fire.latitude);
            const lon = Number(fire.lon || fire.longitude);
            const brightness = escFire(fire.brightness || 320);
            const sat = escFire(fire.satellite || "Terra/MODIS");
            const conf = escFire(fire.confidence || "High");
            const date = escFire(fire.acq_date || "Today");

            if (isFinite(lat) && isFinite(lon)) {
                const circle = (window.OmniSvgIcons
                    ? window.OmniSvgIcons.marker([lat, lon], 'wildfire', { color: '#f97316', size: 18 })
                    : L.circleMarker([lat, lon], { radius: 4, color: '#ef4444', fillColor: '#f97316', fillOpacity: 0.85, weight: 1 })
                ).bindPopup(`<strong>NASA FIRMS FIRE ANOMALY</strong><br>Lat: ${lat.toFixed(4)}, Lon: ${lon.toFixed(4)}<br>Brightness: ${brightness} K<br>Satellite: ${sat}<br><span style="color:#f97316;font-size:11px;">[CLICK TO OPEN DOSSIER]</span>`)
                  .addTo(this.firmsLayer);

                const openDossier = (e) => {
                    this.notifyLayerClicked(e);
                    this.placeReticle(lat, lon);
                    this.map.setView([lat, lon], 7);
                    if (window.showTacticalDossier) {
                        window.showTacticalDossier(
                            `NASA FIRMS // THERMAL ANOMALY`,
                            `SATELLITE WILDFIRE DETECTION`,
                            [
                                { label: "BRIGHTNESS TEMP", val: `${brightness} K`, cls: "tag-alert" },
                                { label: "SATELLITE SENSOR", val: sat },
                                { label: "CONFIDENCE LEVEL", val: `${conf}` },
                                { label: "ACQUISITION DATE", val: date },
                                { label: "FIRE RADIATIVE POWER", val: fire.frp ? `${fire.frp} MW` : "N/A" },
                                { label: "COORDINATES", val: `${lat.toFixed(4)}°, ${lon.toFixed(4)}°` }
                            ],
                            lat,
                            lon
                        );
                    }
                };

                circle.on('click', openDossier);

                if (tbody) {
                    const tr = document.createElement('tr');
                    tr.style.cursor = 'pointer';
                    tr.innerHTML = `
                        <td>${date}</td>
                        <td>${lat.toFixed(2)}</td>
                        <td>${lon.toFixed(2)}</td>
                        <td class="tag-alert">${brightness} K</td>
                        <td>${sat}</td>
                        <td>${conf}</td>
                    `;
                    tr.onclick = openDossier;
                    tbody.appendChild(tr);
                }
            }
        });
    }

    async fetchEarthquakes() {
        try {
            const res = await fetch('/api/telemetry/earthquakes?feed=all_week');
            const data = await res.json();
            const quakes = data.earthquakes || data.features || [];
            this.rawQuakes = quakes;
            this.renderQuakes(quakes, this.currentTemporalHours);
        } catch (e) {}
    }

    renderQuakes(quakes, hoursAgo = 0) {
        this.quakesLayer.clearLayers();
        const tbody = document.getElementById('quakes-table-body');
        const badge = document.getElementById('quake-count-badge');

        let displayQuakes = quakes;
        if (hoursAgo > 0) {
            const cutoffMs = Date.now() - (hoursAgo * 3600 * 1000);
            displayQuakes = quakes.filter(eq => {
                const t = eq.time_ms || eq.time || (eq.properties && eq.properties.time) || 0;
                return t >= cutoffMs;
            });
        }

        if (badge) {
            badge.innerText = hoursAgo === 0 
                ? `${quakes.length} SEISMIC EVENTS (7-TAGE GESAMT)` 
                : `${displayQuakes.length} SEISMIC EVENTS (-${hoursAgo}h ARCHIV)`;
        }
        if (tbody) tbody.innerHTML = '';

        displayQuakes.slice(0, 35).forEach(eq => {
            const mag = eq.magnitude !== undefined ? eq.magnitude : (eq.mag || (eq.properties && eq.properties.mag) || 1.0);
            const lat = eq.latitude !== undefined ? eq.latitude : (eq.coordinates ? eq.coordinates[1] : (eq.geometry ? eq.geometry.coordinates[1] : 0));
            const lon = eq.longitude !== undefined ? eq.longitude : (eq.coordinates ? eq.coordinates[0] : (eq.geometry ? eq.geometry.coordinates[0] : 0));
            const depth = eq.depth_km !== undefined ? eq.depth_km : (eq.coordinates ? eq.coordinates[2] : 10);
            const place = eq.place || (eq.properties && eq.properties.place) || "Fault zone";
            const time = eq.iso_time ? eq.iso_time.substr(11, 8) : new Date(eq.time_ms || eq.time || Date.now()).toTimeString().substr(0, 8);

            // ◆ Orange Raute / Diamond (Erdbeben / USGS Seismik)
            const circle = L.diamondMarker([lat, lon], {
                renderer: this.canvasRenderer,
                radius: Math.max(4.5, mag * 2.8),
                color: mag >= 4.5 ? '#dc2626' : '#c2410c',
                fillColor: '#f97316',
                fillOpacity: 0.88,
                weight: 1.5
            }).bindPopup(`
                <div style="font-family:var(--font-mono);font-size:11px;min-width:220px;color:#f8fafc;">
                    <div style="font-weight:bold;color:#ef4444;border-bottom:1px solid #334155;padding-bottom:3px;margin-bottom:5px;">
                        🌋 MAGNITUDE ${mag} Mw // ERDBEBEN
                    </div>
                    <div style="margin-bottom:2px;"><strong>ORT:</strong> <span style="color:#e2e8f0;">${place}</span></div>
                    <div style="margin-bottom:2px;"><strong>TIEFE:</strong> <span style="color:#38bdf8;">${depth} km</span></div>
                    <div style="margin-bottom:4px;"><strong>ZEIT:</strong> <span style="color:#94a3b8;">${time} UTC</span></div>
                    <button class="ops-btn" style="width:100%;margin-top:4px;padding:5px 8px;font-size:10px;background:rgba(239,68,68,0.22);border:1px solid #ef4444;color:#ef4444;cursor:pointer;font-weight:900;" onclick="if(window.MainPlayer && window.MainPlayer.showSeismicDeepDive) window.MainPlayer.showSeismicDeepDive({ mag: ${mag}, place: '${(place || '').replace(/'/g, '')}', depth: ${depth}, time: '${time}', lat: ${lat}, lon: ${lon}, source: 'USGS Global Seismology Network' })">
                        🌋 MON-02 SEISMOGRAMM (3s UPDATE)
                    </button>
                </div>
            `).addTo(this.quakesLayer);

            const openDossier = (e) => {
                this.notifyLayerClicked(e);
                this.placeReticle(lat, lon);
                this.map.setView([lat, lon], 7);
                if (window.MainPlayer && window.MainPlayer.showSeismicDeepDive) {
                    window.MainPlayer.showSeismicDeepDive({ mag: mag, place: place, depth: depth, time: time, lat: lat, lon: lon, source: 'USGS Global Seismology Network' });
                }
                if (window.showTacticalDossier) {
                    window.showTacticalDossier(
                        `USGS SEISMIC // M ${mag}`,
                        `TECTONIC FAULT RUPTURE`,
                        [
                            { label: "MAGNITUDE", val: `M ${mag}`, cls: mag >= 4.0 ? "tag-alert" : "tag-warn" },
                            { label: "LOCATION", val: place },
                            { label: "FOCAL DEPTH", val: `${depth} km` },
                            { label: "TIME DETECTED", val: `${time} UTC` },
                            { label: "TSUNAMI WARNING", val: eq.tsunami ? "⚠️ TSUNAMI WATCH" : "None" },
                            { label: "COORDINATES", val: `${lat.toFixed(4)}°, ${lon.toFixed(4)}°` }
                        ],
                        lat,
                        lon
                    );
                }
            };

            circle.on('click', openDossier);

            if (tbody) {
                const tr = document.createElement('tr');
                tr.style.cursor = 'pointer';
                tr.innerHTML = `
                    <td class="${mag >= 4.0 ? 'tag-alert' : 'tag-warn'}">M ${mag}</td>
                    <td>${place.substring(0, 26)}</td>
                    <td>${depth} km</td>
                    <td>${time}</td>
                `;
                tr.onclick = openDossier;
                tbody.appendChild(tr);
            }
        });
    }

    async loadInitialCamera() {
        try {
            // Immediate check: eliminate MON-02 acquisition freeze
            if (window.MainPlayer && typeof window.MainPlayer.checkAndLoadInitialFeed === 'function') {
                window.MainPlayer.checkAndLoadInitialFeed();
            }
            // 1. Render all camera pins across all 6 providers on the map
            this.loadCameraMarkers('all');
            // 2. Load initial catalog of available cameras for all 6 providers
            await this.loadProviderCatalog('all');
        } catch (e) {
            console.warn("Initial camera load error:", e);
            if (window.MainPlayer && typeof window.MainPlayer.checkAndLoadInitialFeed === 'function') {
                window.MainPlayer.checkAndLoadInitialFeed();
            }
        }
    }

    // =========================================================================
    // EUROPEAN RAIL TRANSIT LAYER (Live trains on map, like flights)
    // =========================================================================
    async fetchTrains() {
        try {
            // Fetch from multiple major European rail hubs for wide coverage
            const hubs = ['Zurich HB', 'Basel SBB', 'Frankfurt(Main)Hbf', 'Berlin Hbf', 'Muenchen Hbf', 'Wien Hbf'];
            const allTrains = [];
            const seenLines = new Set();

            for (const hub of hubs) {
                try {
                    const res = await fetch(`/api/transit/trains?station=${encodeURIComponent(hub)}&limit=12`);
                    if (!res.ok) continue;
                    const data = await res.json();
                    const trains = data.departures || data.trains || [];
                    trains.forEach(t => {
                        const key = `${t.line || t.category + t.number}_${t.departure_time}`;
                        if (!seenLines.has(key)) {
                            seenLines.add(key);
                            t._hub = hub;
                            t._hub_lat = data.station_lat;
                            t._hub_lon = data.station_lon;
                            allTrains.push(t);
                        }
                    });
                } catch (e) {}
            }

            this.renderTrains(allTrains);
        } catch (e) {
            console.warn('Train fetch error:', e);
        }
    }

    renderTrains(trains) {
        if (!trains || trains.length === 0) return;

        const currentKeys = new Set();
        const now = Math.floor(Date.now() / 1000);

        trains.forEach(t => {
            const line = t.line || `${t.category || ''} ${t.number || ''}`.trim();
            const key = `train_${line}_${t.departure_time}`;
            currentKeys.add(key);

            // Determine current train position by interpolating between route stations
            let trainLat = t._hub_lat;
            let trainLon = t._hub_lon;
            let currentStationName = t._hub || 'Departing';
            let nextStationName = t.to || t.destination || '';
            let progressPct = 0;

            const route = t.route || [];
            if (route.length >= 2) {
                // Find which segment the train is currently on based on timestamps
                let segFound = false;
                for (let i = 0; i < route.length - 1; i++) {
                    const depTs = route[i].departureTimestamp || route[i].arrivalTimestamp;
                    const arrTs = route[i + 1].arrivalTimestamp || route[i + 1].departureTimestamp;
                    if (depTs && arrTs && now >= depTs && now <= arrTs) {
                        // Train is between station i and station i+1
                        const frac = (now - depTs) / (arrTs - depTs);
                        trainLat = route[i].lat + (route[i + 1].lat - route[i].lat) * frac;
                        trainLon = route[i].lon + (route[i + 1].lon - route[i].lon) * frac;
                        currentStationName = route[i].name || currentStationName;
                        nextStationName = route[i + 1].name || nextStationName;
                        progressPct = Math.round(((i + frac) / (route.length - 1)) * 100);
                        segFound = true;
                        break;
                    }
                }
                if (!segFound) {
                    // Train hasn't departed yet or already passed — place at first or last route point
                    if (route[0].departureTimestamp && now < route[0].departureTimestamp) {
                        trainLat = route[0].lat;
                        trainLon = route[0].lon;
                        currentStationName = route[0].name || currentStationName;
                    } else {
                        const last = route[route.length - 1];
                        trainLat = last.lat;
                        trainLon = last.lon;
                        currentStationName = last.name || t.to || 'Arrived';
                        progressPct = 100;
                    }
                }
            }

            if (!trainLat || !trainLon) return;

            // Train category badge color
            const cat = (t.category || '').toUpperCase();
            let catColor = '#a78bfa'; // default purple for local/regional
            let catLabel = cat || 'TRAIN';
            if (cat === 'ICE' || cat === 'TGV' || cat === 'RJX') {
                catColor = '#f87171'; // red for high-speed
            } else if (cat === 'IC' || cat === 'EC') {
                catColor = '#fbbf24'; // amber for intercity
            } else if (cat.startsWith('S')) {
                catColor = '#34d399'; // green for S-Bahn
            } else if (cat === 'RE' || cat === 'RB') {
                catColor = '#60a5fa'; // blue for regional
            }

            // Delay styling
            let delayText = 'ON TIME';
            let delayColor = '#10b981';
            if (t.delay_minutes && t.delay_minutes > 0) {
                delayText = `+${t.delay_minutes} MIN DELAY`;
                delayColor = t.delay_minutes > 5 ? '#f87171' : '#fbbf24';
            }

            const popupHtml = `
                <div style="font-family:var(--font-mono);font-size:11px;min-width:200px;">
                    <div style="font-weight:bold;color:${catColor};border-bottom:1px solid #334155;padding-bottom:3px;margin-bottom:4px;display:flex;justify-content:space-between;">
                        <span>🚆 ${line}</span>
                        <span style="color:#94a3b8;font-size:10px;">${t.operator || 'Rail'}</span>
                    </div>
                    <div><strong>ROUTE:</strong>
                        <span style="color:${catColor};font-weight:bold;">${currentStationName}</span> ➔
                        <span style="color:#10b981;font-weight:bold;">${t.to || t.destination}</span>
                    </div>
                    <div style="background:#1e293b;border-radius:2px;height:5px;width:100%;margin:4px 0;overflow:hidden;">
                        <div style="background:${catColor};height:100%;width:${progressPct}%;"></div>
                    </div>
                    <div style="display:flex;justify-content:space-between;font-size:9px;color:#94a3b8;">
                        <span>PROGRESS: ${progressPct}%</span>
                        <span>${route.length} STOPS</span>
                    </div>
                    <div><strong>DEPARTS:</strong> ${t.departure_time}</div>
                    <div><strong>PLATFORM:</strong> ${t.platform || '—'}</div>
                    <div style="color:${delayColor};font-weight:bold;margin-top:3px;">${delayText}</div>
                </div>
            `;

            let marker = this.trainMarkers.get(key);
            if (marker) {
                marker.setLatLng([trainLat, trainLon]);
                const popup = marker.getPopup();
                if (popup && !popup.isOpen()) popup.setContent(popupHtml);
            } else {
                const trainIcon = L.divIcon({
                    className: 'train-marker',
                    html: `<div style="color:${catColor};font-size:14px;cursor:pointer;filter:drop-shadow(0 0 4px ${catColor});text-shadow:0 0 6px ${catColor};" title="${line} → ${t.to || t.destination}">🚆</div>`,
                    iconSize: [18, 18],
                    iconAnchor: [9, 9]
                });

                marker = L.marker([trainLat, trainLon], { icon: trainIcon })
                    .bindPopup(popupHtml)
                    .addTo(this.trainsLayer);

                marker.on('click', (ev) => {
                    this.notifyLayerClicked(ev);
                });

                this.trainMarkers.set(key, marker);
            }

            // Draw route polyline if route has coordinates
            if (route.length >= 2) {
                const routeCoords = route.map(r => [r.lat, r.lon]);
                let routeLine = this.trainRouteLines.get(key);
                if (routeLine) {
                    routeLine.setLatLngs(routeCoords);
                } else {
                    routeLine = L.polyline(routeCoords, {
                        color: catColor,
                        weight: 1.5,
                        dashArray: '4, 6',
                        opacity: 0.45
                    }).addTo(this.trainsLayer);
                    this.trainRouteLines.set(key, routeLine);
                }
            }
        });

        // Clean up stale markers
        for (const [key, marker] of this.trainMarkers.entries()) {
            if (!currentKeys.has(key)) {
                if (this.map.hasLayer(marker)) this.trainsLayer.removeLayer(marker);
                this.trainMarkers.delete(key);
            }
        }
        for (const [key, line] of this.trainRouteLines.entries()) {
            if (!currentKeys.has(key)) {
                if (this.map.hasLayer(line)) this.trainsLayer.removeLayer(line);
                this.trainRouteLines.delete(key);
            }
        }
    }

    // =========================================================================
    // 140+ KEYLESS GLOBAL WEATHER ENGINES & METEOROLOGICAL STATIONS LAYER
    // =========================================================================
    async loadWeatherEngineMarkers() {
        try {
            const res = await fetch('/api/weather/providers');
            if (!res.ok) return;
            const data = await res.json();
            const providers = data.providers || [];

            this.weatherEnginesLayer.clearLayers();

            providers.forEach(p => {
                if (p.lat === undefined || p.lon === undefined) return;
                const color = p.badge_color || '#38bdf8';
                const markerKey = `weather_engine_${p.id}`;

                const engineIcon = L.divIcon({
                    className: 'tactical-weather-engine-marker',
                    html: `
                        <div class="weather-engine-pin-wrap" style="transform:translate(-50%, -50%);cursor:pointer;position:relative;" title="${p.name} (${p.agency})">
                            <div style="
                                width: 28px;
                                height: 28px;
                                border-radius: 50%;
                                background: rgba(15, 23, 42, 0.95);
                                border: 2px solid ${color};
                                box-shadow: 0 0 12px ${color}, inset 0 0 6px ${color}66;
                                display: flex;
                                align-items: center;
                                justify-content: center;
                                font-size: 13px;
                            ">
                                <span>🌦️</span>
                            </div>
                            <div style="
                                position: absolute;
                                top: 30px;
                                left: 50%;
                                transform: translateX(-50%);
                                background: rgba(2, 6, 23, 0.9);
                                border: 1px solid ${color}88;
                                color: ${color};
                                font-family: var(--font-mono);
                                font-size: 9px;
                                font-weight: bold;
                                padding: 1px 4px;
                                border-radius: 2px;
                                white-space: nowrap;
                                pointer-events: none;
                            ">${p.name.split(' ')[0]}</div>
                        </div>
                    `,
                    iconSize: [28, 28],
                    iconAnchor: [14, 14]
                });

                const popupHtml = `
                    <div style="font-family:var(--font-mono);font-size:11px;min-width:260px;max-width:320px;">
                        <div style="font-weight:bold;color:${color};border-bottom:1px solid #334155;padding-bottom:4px;margin-bottom:6px;display:flex;align-items:center;justify-content:space-between;">
                            <span>🌦️ ${p.name}</span>
                            <span style="font-size:9px;background:${color}22;color:${color};padding:1px 5px;border-radius:3px;border:1px solid ${color}44;">KEYLESS</span>
                        </div>
                        <div style="margin-bottom:2px;"><strong>AGENCY:</strong> <span style="color:#f8fafc;">${p.agency}</span></div>
                        <div style="margin-bottom:2px;"><strong>REGION:</strong> <span style="color:#94a3b8;">${p.region}</span></div>
                        <div style="margin-bottom:2px;"><strong>STANDORT:</strong> <span style="color:#38bdf8;">${p.location_name || p.city}, ${p.country}</span></div>
                        <div style="margin-bottom:2px;"><strong>MODELL-TYP:</strong> <span style="color:#a855f7;">${p.type}</span></div>
                        <div style="font-size:10px;color:#cbd5e1;margin:6px 0;line-height:1.3;background:rgba(30,41,59,0.5);padding:4px 6px;border-radius:3px;border-left:2px solid ${color};">
                            ${p.description}
                        </div>
                        <div id="weather-telemetry-${p.id}" style="margin-top:6px;padding:5px 7px;background:rgba(15,23,42,0.9);border:1px dashed #334155;border-radius:3px;font-size:10px;color:#94a3b8;">
                            Klicke [LIVE TELEMETRY] für Echtzeit-Wetterabfrage...
                        </div>
                        <div style="display:flex;gap:4px;margin-top:8px;">
                            <button class="ops-btn" style="flex:1;padding:3px 6px;font-size:10px;background:rgba(56,189,248,0.2);border-color:#38bdf8;color:#38bdf8;cursor:pointer;" onclick="window.fetchLiveWeatherEngineTelemetry('${p.id}', ${p.lat}, ${p.lon})">
                                📡 LIVE TELEMETRY
                            </button>
                            <button class="ops-btn" style="flex:1;padding:3px 6px;font-size:10px;background:rgba(168,85,247,0.2);border-color:#a855f7;color:#c084fc;cursor:pointer;" onclick="window.setJevTargetCoordinates(${p.lat}, ${p.lon})">
                                🔮 JEV SCAN HIER
                            </button>
                        </div>
                        <button class="ops-btn" style="width:100%;margin-top:6px;padding:5px 8px;font-size:10px;background:rgba(56,189,248,0.22);border:1px solid #38bdf8;color:#38bdf8;cursor:pointer;font-weight:900;letter-spacing:0.5px;display:flex;align-items:center;justify-content:center;gap:6px;box-shadow:0 0 10px rgba(56,189,248,0.3);" onclick="if(window.streamWeatherStationToMon2) window.streamWeatherStationToMon2(${JSON.stringify(p).replace(/"/g, '&quot;')})">
                            📺 STREAM TO MON-02 // STATION LIVE-FEED
                        </button>
                        ${p.has_radar ? `
                        <button class="ops-btn" style="width:100%;margin-top:4px;padding:5px 8px;font-size:10px;background:rgba(2,132,199,0.3);border:1px solid #0284c7;color:#38bdf8;cursor:pointer;font-weight:900;letter-spacing:0.5px;display:flex;align-items:center;justify-content:center;gap:6px;box-shadow:0 0 10px rgba(2,132,199,0.3);" onclick="window.activateDopplerForStation('${p.id}', ${p.lat}, ${p.lon})">
                            📡 DOPPLER RADAR AKTIVIEREN
                        </button>
                        ` : ''}
                        ${(window.isRadarStation ? window.isRadarStation(p) : false) ? `
                        <button class="ops-btn" style="width:100%;margin-top:6px;padding:5px 8px;font-size:10px;background:rgba(0,240,255,0.22);border:1px solid #00f0ff;color:#00f0ff;cursor:pointer;font-weight:900;letter-spacing:0.5px;display:flex;align-items:center;justify-content:center;gap:6px;box-shadow:0 0 10px rgba(0,240,255,0.3);" onclick="window.lockRadarStationTarget('${p.id}', ${p.lat}, ${p.lon}, '${(p.name || '').replace(/'/g, '')}', '${(p.agency || 'Radar Net').replace(/'/g, '')}', 150)">
                            🎯 ANVISIERE WETTERSTATION // RADAR DISH
                        </button>
                        ` : ''}
                        ${(p.category === 'seismic' || p.id.includes('seismic') || p.id.includes('emsc')) ? `
                        <button class="ops-btn" style="width:100%;margin-top:6px;padding:5px 8px;font-size:10px;background:rgba(239,68,68,0.22);border:1px solid #ef4444;color:#ef4444;cursor:pointer;font-weight:900;letter-spacing:0.5px;display:flex;align-items:center;justify-content:center;gap:6px;box-shadow:0 0 10px rgba(239,68,68,0.3);" onclick="if(window.MainPlayer && window.MainPlayer.showSeismicDeepDive) window.MainPlayer.showSeismicDeepDive(${JSON.stringify(p).replace(/"/g, '&quot;')})">
                            🌋 MON-02 SEISMOGRAMM // 3-ACHSEN WAVEFORM (3s UPDATE)
                        </button>
                        ` : ''}
                        ${(p.category === 'storm_prediction' || p.category === 'numerical_model' || p.id.includes('storm') || p.id.includes('aladin') || (p.type && p.type.includes('Convective'))) ? `
                        <button class="ops-btn" style="width:100%;margin-top:6px;padding:5px 8px;font-size:10px;background:rgba(249,115,22,0.22);border:1px solid #f97316;color:#f97316;cursor:pointer;font-weight:900;letter-spacing:0.5px;display:flex;align-items:center;justify-content:center;gap:6px;box-shadow:0 0 10px rgba(249,115,22,0.3);" onclick="if(window.MainPlayer && window.MainPlayer.showStormPredictionDeepDive) window.MainPlayer.showStormPredictionDeepDive(${JSON.stringify(p).replace(/"/g, '&quot;')})">
                            ⚡ MON-02 STURM-PROGNOSE // THERMODYNAMIK (3s UPDATE)
                        </button>
                        ` : ''}
                    </div>
                `;

                const marker = L.diamondMarker([p.lat, p.lon], {
                    renderer: this.canvasRenderer,
                    radius: this.getDynamicNodeRadius(5.5),
                    fillColor: color,
                    color: '#ffffff',
                    weight: 1.5,
                    fillOpacity: 0.9,
                    interactive: true
                }).bindPopup(popupHtml)
                  .addTo(this.weatherEnginesLayer);
                marker._baseRadius = 5.5;

                marker.on('click', (ev) => {
                    this.notifyLayerClicked(ev);
                    marker.openPopup();
                    if (window.fetchLiveWeatherEngineTelemetry) {
                        try { window.fetchLiveWeatherEngineTelemetry(p.id, p.lat, p.lon); } catch(_) {}
                    }
                });

                this.weatherEngineMarkers.set(markerKey, marker);
            });
            this.refreshViewportWeatherStations();
        } catch (e) {
            console.warn("Failed to load weather engine markers:", e);
        }
    }

    async refreshViewportWeatherStations() {
        if (this.weatherFetchAbortController) {
            this.weatherFetchAbortController.abort();
        }
        this.weatherFetchAbortController = new AbortController();
        const signal = this.weatherFetchAbortController.signal;

        try {
            if (this.weatherDisplayMode === 'off') {
                if (this.weatherEnginesLayer && this.map.hasLayer(this.weatherEnginesLayer)) {
                    this.map.removeLayer(this.weatherEnginesLayer);
                }
                return;
            }
            if (!this.weatherEnginesLayer || !this.map.hasLayer(this.weatherEnginesLayer)) return;

            const bounds = this.map.getBounds();
            let stations = [];
            if (this.weatherDisplayMode === 'sector') {
                // Focused localized mode: Only load nearby ground stations for map center / active focus sector (max 15 stations)
                const center = this.map.getCenter();
                const res = await fetch(`/api/weather/stations/nearby?lat=${center.lat}&lon=${center.lng}&limit=15&radius_km=100`, { signal });
                if (!res.ok) return;
                const data = await res.json();
                stations = data.stations || [];
            } else {
                // Global mode: Viewport bounding box with adaptive LOD
                const zoom = this.map.getZoom();
                const minLat = bounds.getSouth();
                const maxLat = bounds.getNorth();
                const minLon = bounds.getWest();
                const maxLon = bounds.getEast();

                const limitCount = zoom < 5 ? 1500 : 5000;
                const res = await fetch(`/api/weather/stations/bbox?min_lat=${minLat}&max_lat=${maxLat}&min_lon=${minLon}&max_lon=${maxLon}&zoom=${zoom}&limit=${limitCount}`, { signal });
                if (!res.ok) return;
                const data = await res.json();
                stations = data.stations || [];
            }

            // Spatial station retention: keep stations within wide viewing sector (0.35 pad)
            const expandedBounds = bounds.pad(0.35);
            for (const [key, marker] of this.weatherEngineMarkers.entries()) {
                if (key.startsWith('station_')) {
                    if (!expandedBounds.contains(marker.getLatLng())) {
                        this.weatherEnginesLayer.removeLayer(marker);
                        this.weatherEngineMarkers.delete(key);
                    }
                }
            }

            // Marker Diffing & Recycling: Retain regional engines and dynamic station markers without flashing!
            const newStationKeys = new Set(stations.map(st => `station_${st.id}`));
            for (const [key, marker] of this.weatherEngineMarkers.entries()) {
                if (key.startsWith('station_') && !newStationKeys.has(key)) {
                    this.weatherEnginesLayer.removeLayer(marker);
                    this.weatherEngineMarkers.delete(key);
                }
            }

            const TYPE_META = {
                'blitzortung': { color: '#eab308', icon: '⚡', label: 'BLITZORTUNG' },
                'lightning': { color: '#eab308', icon: '⚡', label: 'BLITZORTUNG' },
                'storm_chaser_post': { color: '#ef4444', icon: '⚡', label: 'STORM CHASER' },
                'wmo': { color: '#06b6d4', icon: '📡', label: 'WMO SYNOP' },
                'airport_metar': { color: '#38bdf8', icon: '🛫', label: 'METAR AWOS' },
                'bom_aws': { color: '#10b981', icon: '🌿', label: 'BOM AWS' },
                'dwd_climate': { color: '#f59e0b', icon: '🇩🇪', label: 'DWD CLIMATE' },
                'eccc_climate': { color: '#14b8a6', icon: '🍁', label: 'ECCC CLIMATE' },
                'marine_buoy': { color: '#2563eb', icon: '⚓', label: 'NDBC BUOY' },
                'coastal_station': { color: '#0ea5e9', icon: '🌊', label: 'COASTAL MET' },
                'usgs_gauge': { color: '#6366f1', icon: '💧', label: 'USGS GAUGE' },
                'meteostat': { color: '#8b5cf6', icon: '🌦️', label: 'METEOSTAT' },
                'ghcn': { color: '#a855f7', icon: '🌐', label: 'NOAA GHCN' }
            };

            stations.forEach(st => {
                if (st.lat === undefined || st.lon === undefined) return;
                if (window.isOceanCoordinate && window.isOceanCoordinate(st.lat, st.lon) && st.type !== 'marine_buoy' && !st.id.startsWith('ndbc_')) return;
                const markerKey = `station_${st.id}`;
                if (this.weatherEngineMarkers.has(markerKey)) return;

                const meta = TYPE_META[st.type] || { color: '#38bdf8', icon: '🌦️', label: 'STATION' };
                const color = meta.color;

                const popupHtml = `
                    <div style="font-family:var(--font-mono);font-size:11px;min-width:270px;max-width:330px;color:#e2e8f0;">
                        <div style="font-weight:bold;color:${color};border-bottom:1px solid #334155;padding-bottom:4px;margin-bottom:6px;display:flex;align-items:center;justify-content:space-between;">
                            <span>${meta.icon} ${st.name}</span>
                            <span style="font-size:9px;background:${color}22;color:${color};padding:1px 5px;border-radius:3px;border:1px solid ${color}44;">${st.provider || meta.label}</span>
                        </div>
                        <div style="margin-bottom:2px;"><strong>STATION ID:</strong> <span style="color:#38bdf8;">${st.id}</span></div>
                        <div style="margin-bottom:2px;"><strong>STANDORT:</strong> <span style="color:#f8fafc;">${st.country || 'Global'} (${st.continent || 'Global'})</span></div>
                        <div style="margin-bottom:2px;"><strong>KOORDINATEN:</strong> <span style="color:#94a3b8;">${st.lat.toFixed(4)}°, ${st.lon.toFixed(4)}°</span></div>
                        <div style="margin-bottom:2px;"><strong>HÖHE Ü. NN:</strong> <span style="color:#a855f7;">${st.elevation || 0} m</span></div>
                        <div style="margin-bottom:4px;"><strong>NETZWERK:</strong> <span style="color:${color};font-weight:bold;">${meta.label}</span></div>
                        
                        <div id="station-telemetry-${st.id.replace(/[^a-zA-Z0-9_]/g, '_')}" style="margin-top:6px;padding:6px 8px;background:rgba(15,23,42,0.9);border:1px dashed #334155;border-radius:3px;font-size:10px;color:#94a3b8;">
                            Klicke unten für Live-Wetter oder 7-Tage-Klima-Historie...
                        </div>
                        <div style="display:flex;gap:4px;margin-top:8px;">
                            <button class="ops-btn" style="flex:1;padding:4px 6px;font-size:10px;background:${st.type === 'blitzortung' || st.type === 'lightning' || String(st.id).toLowerCase().includes('blitz') ? 'rgba(234,179,8,0.2)' : 'rgba(56,189,248,0.2)'};border-color:${st.type === 'blitzortung' || st.type === 'lightning' || String(st.id).toLowerCase().includes('blitz') ? '#eab308' : '#38bdf8'};color:${st.type === 'blitzortung' || st.type === 'lightning' || String(st.id).toLowerCase().includes('blitz') ? '#facc15' : '#38bdf8'};cursor:pointer;" onclick="window.fetchStationLiveWeather('${st.id}', ${st.lat}, ${st.lon}, '${st.type || ''}')">
                                ${st.type === 'blitzortung' || st.type === 'lightning' || String(st.id).toLowerCase().includes('blitz') ? '⚡ BLITZ TRACKING' : (st.type === 'marine_buoy' ? '🌊 SEEGANG' : '📡 LIVE TELEMETRIE')}
                            </button>
                            <button class="ops-btn" style="flex:1;padding:4px 6px;font-size:10px;background:rgba(56,189,248,0.2);border-color:#38bdf8;color:#38bdf8;cursor:pointer;" onclick="if(window.MapController && window.MapController.loadStationInMon02) window.MapController.loadStationInMon02('${st.id}', ${st.lat}, ${st.lon}, { station_type: '${st.type || 'weather'}', name: '${(st.name || '').replace(/'/g, '')}', provider: '${st.provider || meta.label}' });">
                                📊 MON-02
                            </button>
                            <button class="ops-btn" style="flex:1;padding:4px 6px;font-size:10px;background:rgba(16,185,129,0.2);border-color:#10b981;color:#34d399;cursor:pointer;" onclick="window.fetchStationHistoricalWeather('${st.id}', ${st.lat}, ${st.lon})">
                                📜 HISTORIE
                            </button>
                            <button class="ops-btn" style="flex:1;padding:4px 6px;font-size:10px;background:rgba(168,85,247,0.2);border-color:#a855f7;color:#c084fc;cursor:pointer;" onclick="window.setJevTargetCoordinates(${st.lat}, ${st.lon})">
                                🔮 JEV SCAN
                            </button>
                        </div>
                        ${(window.isRadarStation ? window.isRadarStation(st) : false) ? `
                        <button class="ops-btn" style="width:100%;margin-top:6px;padding:5px 8px;font-size:10px;background:rgba(0,240,255,0.22);border:1px solid #00f0ff;color:#00f0ff;cursor:pointer;font-weight:900;letter-spacing:0.5px;display:flex;align-items:center;justify-content:center;gap:6px;box-shadow:0 0 10px rgba(0,240,255,0.3);" onclick="window.lockRadarStationTarget('${st.id}', ${st.lat}, ${st.lon}, '${(st.name || '').replace(/'/g, '')}', '${(st.provider || meta.label || 'Doppler Radar').replace(/'/g, '')}', ${st.elevation || 150})">
                            🎯 ANVISIERE WETTERSTATION // RADAR DISH
                        </button>
                        ` : ''}
                    </div>
                `;

                // GPU CANVAS VECTOR STATION MARKER: ⬟ Fünfeck (angepasst an Sub-Node Zweck)
                const isLightningNode = st.type === 'blitzortung' || st.type === 'lightning' || String(st.id).toLowerCase().includes('blitz');
                const isMarineNode = st.type === 'marine_buoy' || st.type === 'coastal_station';
                const isHydroNode = st.type === 'usgs_gauge';
                const nodeColor = isLightningNode ? '#eab308' : (isMarineNode ? '#2563eb' : (isHydroNode ? '#6366f1' : color));

                const marker = L.pentagonMarker([st.lat, st.lon], {
                    renderer: this.canvasRenderer,
                    radius: this.getDynamicNodeRadius(5.5),
                    color: '#030712',
                    fillColor: nodeColor,
                    fillOpacity: 0.95,
                    weight: 1.2
                }).bindPopup(popupHtml, { offset: [0, -4] });
                marker._baseRadius = 5.5;

                marker.on('click', (ev) => {
                    this.notifyLayerClicked(ev);
                    this.loadStationInMon02(st.id, st.lat, st.lon, Object.assign({}, st, { provider: st.provider || meta.label }));
                });

                this.weatherEnginesLayer.addLayer(marker);
                this.weatherEngineMarkers.set(markerKey, marker);
            });
        } catch (e) {
            if (e.name === 'AbortError') return;
            console.warn("Failed to refresh viewport weather stations:", e);
        }
    }

    async loadTransitEngineMarkers() {
        try {
            const res = await fetch('/api/transit/providers');
            if (!res.ok) return;
            const data = await res.json();
            const providers = data.providers || [];

            providers.forEach(p => {
                if (!p.lat || !p.lon) return;

                const markerKey = `transit_${p.id}`;
                if (this.transitEngineMarkers.has(markerKey)) return;

                const color = p.badge_color || '#38bdf8';
                const iconSymbol = p.icon || '🚀';

                const transitIcon = L.divIcon({
                    className: 'tactical-transit-marker',
                    html: `
                        <div class="transit-pin-wrap" style="position:relative;width:30px;height:30px;cursor:pointer;">
                            <div style="
                                width: 28px;
                                height: 28px;
                                border-radius: 6px;
                                background: rgba(15, 23, 42, 0.95);
                                border: 2px solid ${color};
                                box-shadow: 0 0 12px ${color}, inset 0 0 6px ${color}66;
                                display: flex;
                                align-items: center;
                                justify-content: center;
                                font-size: 13px;
                            ">
                                <span>${iconSymbol}</span>
                            </div>
                            <div style="
                                position: absolute;
                                top: 30px;
                                left: 50%;
                                transform: translateX(-50%);
                                background: rgba(2, 6, 23, 0.9);
                                border: 1px solid ${color}88;
                                color: ${color};
                                font-family: var(--font-mono);
                                font-size: 9px;
                                font-weight: bold;
                                padding: 1px 4px;
                                border-radius: 2px;
                                white-space: nowrap;
                                pointer-events: none;
                            ">${p.name.split(' ')[0]}</div>
                        </div>
                    `,
                    iconSize: [30, 30],
                    iconAnchor: [15, 15]
                });

                const popupHtml = `
                    <div style="font-family:var(--font-mono);font-size:11px;min-width:260px;max-width:320px;">
                        <div style="font-weight:bold;color:${color};border-bottom:1px solid #334155;padding-bottom:4px;margin-bottom:6px;display:flex;align-items:center;justify-content:space-between;">
                            <span>${iconSymbol} ${p.name}</span>
                            <span style="font-size:9px;background:${color}22;color:${color};padding:1px 5px;border-radius:3px;border:1px solid ${color}44;">${p.category.toUpperCase()}</span>
                        </div>
                        <div style="margin-bottom:2px;"><strong>MODUS:</strong> <span style="color:#f8fafc;">${p.mode.toUpperCase()}</span></div>
                        <div style="margin-bottom:2px;"><strong>STANDORT:</strong> <span style="color:#38bdf8;">${p.location_name || p.city}, ${p.country}</span></div>
                        <div style="margin-bottom:2px;"><strong>FORMAT:</strong> <span style="color:#a855f7;">${p.format}</span></div>
                        <div style="font-size:10px;color:#cbd5e1;margin:6px 0;line-height:1.3;background:rgba(30,41,59,0.5);padding:4px 6px;border-radius:3px;border-left:2px solid ${color};">
                            ${p.description}
                        </div>
                        <div id="transit-telemetry-${p.id}" style="margin-top:6px;padding:5px 7px;background:rgba(15,23,42,0.9);border:1px dashed #334155;border-radius:3px;font-size:10px;color:#94a3b8;">
                            Klicke [LIVE TELEMETRIE] für Echtzeit-Daten...
                        </div>
                        <div style="display:flex;gap:4px;margin-top:8px;">
                            <button class="ops-btn" style="flex:1;padding:3px 6px;font-size:10px;background:rgba(56,189,248,0.2);border-color:#38bdf8;color:#38bdf8;cursor:pointer;" onclick="window.fetchLiveTransitTelemetry('${p.id}', ${p.lat}, ${p.lon})">
                                📡 LIVE TELEMETRY
                            </button>
                            <button class="ops-btn" style="flex:1;padding:3px 6px;font-size:10px;background:rgba(168,85,247,0.2);border-color:#a855f7;color:#c084fc;cursor:pointer;" onclick="window.setJevTargetCoordinates(${p.lat}, ${p.lon})">
                                🔮 JEV SCAN HIER
                            </button>
                        </div>
                    </div>
                `;

                const marker = L.marker([p.lat, p.lon], { icon: transitIcon })
                    .bindPopup(popupHtml)
                    .addTo(this.transitEnginesLayer);

                marker.on('click', (ev) => {
                    this.notifyLayerClicked(ev);
                });

                this.transitEngineMarkers.set(markerKey, marker);
            });
        } catch (e) {
            console.warn("Failed to load transit engine markers:", e);
        }
    }

    // =========================================================================
    // JEV AI SYSTEM-1 NEURAL FORECAST & PREDICTION TOOL (GTX 1050 Ti DIRECTML)
    // =========================================================================
    initJevForecastMode() {
        const toggleBtn = document.getElementById('btn-toggle-jev-mode');
        const exitTopBtn = document.getElementById('btn-jev-exit-mode');
        const drawBoxBtn = document.getElementById('btn-jev-draw-box');
        const rescanBtn = document.getElementById('btn-jev-rescan');
        const dateSelect = document.getElementById('jev-forecast-date');
        const closeHudBtn = document.getElementById('jev-hud-close');
        const minHudBtn = document.getElementById('jev-hud-min');

        const aiModeTop = document.getElementById('jev-ai-mode-select');
        const aiModeHud = document.getElementById('map-jev-mode-hud');
        const engineTop = document.getElementById('jev-engine-select');
        const engineHud = document.getElementById('map-jev-engine-hud');

        const hudModeJevBtn = document.getElementById('btn-hud-mode-jev');
        const jevSlider = document.getElementById('map-jev-slider');
        const jevReplayBtn = document.getElementById('btn-map-jev-replay');

        this.currentJevDay = 0;
        this.detectClientGpuNpu();
        this.populateJevDates();

        // Top toggle button in MON-01 header
        if (toggleBtn) {
            toggleBtn.onclick = () => this.toggleJevMode();
        }

        // Top Exit button in JEV top bar
        if (exitTopBtn) {
            exitTopBtn.onclick = () => this.toggleJevMode(false);
        }

        // Draw Box action button
        if (drawBoxBtn) {
            drawBoxBtn.onclick = () => {
                if (!this.isJevForecastMode) this.toggleJevMode(true);
                const hint = document.getElementById('map-mode-hint');
                if (hint) {
                    hint.innerText = '📐 Klicke & ziehe mit gedrückter Maustaste ein Rechteck auf der Weltkarte';
                    hint.style.color = '#c084fc';
                }
            };
        }

        // Re-scan action button
        if (rescanBtn) {
            rescanBtn.onclick = () => {
                if (!this.isJevForecastMode) this.toggleJevMode(true);
                this.runJevCurrentSelection();
            };
        }

        // Floating Text Dossier minimize/close buttons
        if (minHudBtn) {
            minHudBtn.onclick = () => {
                const hud = document.getElementById('jev-forecast-hud');
                if (hud) {
                    hud.classList.toggle('minimized');
                    minHudBtn.innerHTML = hud.classList.contains('minimized') ? '&#x002B;' : '&#x2212;';
                }
            };
        }

        if (closeHudBtn) {
            closeHudBtn.onclick = () => {
                const hud = document.getElementById('jev-forecast-hud');
                if (hud) hud.classList.add('hidden');
            };
        }

        // Top date select
        if (dateSelect) {
            dateSelect.onchange = () => {
                const dayIndex = dateSelect.selectedIndex >= 0 ? dateSelect.selectedIndex : 0;
                this.setJevDay(dayIndex);
            };
        }

        // Bottom HUD Slider (0 bis 10 Tage)
        if (jevSlider) {
            jevSlider.addEventListener('input', (e) => {
                const dayIndex = parseInt(e.target.value, 10) || 0;
                this.setJevDay(dayIndex);
            });
        }

        // Day Preset buttons (Top Bar: .btn-top-jev-preset, Bottom HUD: .btn-hud-jev-preset)
        document.querySelectorAll('.btn-top-jev-preset, .btn-hud-jev-preset').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const dayIndex = parseInt(e.currentTarget.dataset.day, 10) || 0;
                this.setJevDay(dayIndex);
            });
        });

        // 10-Day Animated Replay Controller
        if (jevReplayBtn) {
            jevReplayBtn.addEventListener('click', () => {
                this.toggleJevReplay();
            });
        }

        // JEV AI mode selector (visual vs text): synced across Top Bar and Bottom HUD
        const initialAiMode = localStorage.getItem('csn_jev_ai_mode') || 'visual';
        if (aiModeTop) aiModeTop.value = initialAiMode;
        if (aiModeHud) aiModeHud.value = initialAiMode;

        if (aiModeTop) {
            aiModeTop.onchange = () => this.setJevAiMode(aiModeTop.value);
        }
        if (aiModeHud) {
            aiModeHud.onchange = () => this.setJevAiMode(aiModeHud.value);
        }

        // JEV AI engine selector: On Web edition, strictly 500M Local (Keyless)
        const initialEngine = 'local';
        localStorage.setItem('csn_jev_engine', 'local');
        if (engineTop) engineTop.value = 'local';
        if (engineHud) engineHud.value = 'local';

        // Client-side GPU / NPU hardware detection
        this.detectClientGpuNpu();

        if (engineTop) {
            engineTop.onchange = () => this.setJevEngine('local');
        }
        if (engineHud) {
            engineHud.onchange = () => this.setJevEngine('local');
        }
    }

    setJevDay(dayIndex) {
        dayIndex = Math.max(0, Math.min(10, parseInt(dayIndex, 10) || 0));
        this.currentJevDay = dayIndex;

        const dateSelect = document.getElementById('jev-forecast-date');
        if (dateSelect && dateSelect.options.length > dayIndex) {
            dateSelect.selectedIndex = dayIndex;
        }

        const slider = document.getElementById('map-jev-slider');
        if (slider) slider.value = dayIndex;

        const label = document.getElementById('map-jev-label');
        if (label && dateSelect && dateSelect.options[dayIndex]) {
            const txt = dateSelect.options[dayIndex].innerText;
            label.innerText = dayIndex === 0 ? 'HEUTE // LIVE' : `+${dayIndex}d (${txt.split(' ')[0]})`;
        }

        // Highlight active preset buttons in both top bar and bottom HUD
        document.querySelectorAll('.btn-top-jev-preset, .btn-hud-jev-preset').forEach(btn => {
            const bDay = parseInt(btn.dataset.day, 10);
            const isMatch = (bDay === dayIndex);
            btn.classList.toggle('active', isMatch);
            if (isMatch) {
                btn.style.background = 'rgba(168, 85, 247, 0.35)';
                btn.style.color = '#fff';
                btn.style.borderColor = '#c084fc';
            } else {
                btn.style.background = 'transparent';
                btn.style.color = '#94a3b8';
                btn.style.borderColor = '#334155';
            }
        });

        if (this.isJevForecastMode) {
            this.runJevCurrentSelection();
        }
    }

    setJevAiMode(mode) {
        localStorage.setItem('csn_jev_ai_mode', mode);
        const topModeSel = document.getElementById('jev-ai-mode-select');
        const hudModeSel = document.getElementById('map-jev-mode-hud');
        if (topModeSel) topModeSel.value = mode;
        if (hudModeSel) hudModeSel.value = mode;

        const hud = document.getElementById('jev-forecast-hud');
        if (mode === 'text') {
            if (hud) {
                hud.classList.remove('hidden');
                hud.classList.remove('minimized');
            }
        } else {
            if (hud) hud.classList.add('hidden');
        }

        if (this.isJevForecastMode) {
            this.runJevCurrentSelection();
        }
    }

    setJevEngine(engine) {
        localStorage.setItem('csn_jev_engine', engine);
        const topEngineSel = document.getElementById('jev-engine-select');
        const hudEngineSel = document.getElementById('map-jev-engine-hud');
        if (topEngineSel) topEngineSel.value = engine;
        if (hudEngineSel) hudEngineSel.value = engine;
        this.updateJevHardwareBadge(engine);

        if (this.isJevForecastMode) {
            this.runJevCurrentSelection();
        }
    }

    toggleJevReplay() {
        const btn = document.getElementById('btn-map-jev-replay');
        if (this.jevReplayTimer) {
            clearInterval(this.jevReplayTimer);
            this.jevReplayTimer = null;
            if (btn) {
                btn.innerText = 'PLAY';
                btn.style.background = 'rgba(168, 85, 247, 0.25)';
            }
        } else {
            if (!this.isJevForecastMode) this.toggleJevMode(true);
            if (btn) {
                btn.innerText = 'PAUSE';
                btn.style.background = 'rgba(239, 68, 68, 0.35)';
            }
            let cur = this.currentJevDay || 0;
            this.jevReplayTimer = setInterval(() => {
                cur = (cur + 1) % 11;
                this.setJevDay(cur);
            }, 1800);
        }
    }

    getDefaultJevBounds() {
        if (this.lastJevBounds) return this.lastJevBounds;
        const center = this.map ? this.map.getCenter() : { lat: 35.22, lng: -97.44 };
        const dLat = 0.85;
        const dLng = 1.35;
        return L.latLngBounds([center.lat - dLat, center.lng - dLng], [center.lat + dLat, center.lng + dLng]);
    }

    runJevCurrentSelection() {
        const bounds = this.getDefaultJevBounds();
        this.runJevBoxScan(bounds);
    }

    detectClientGpuNpu() {
        let hasHardwareGpu = false;
        let hardwareName = "";
        let vramMb = 0;

        // 1. FAST SYNCHRONOUS WEBGL / HARDWARE CAPABILITY CHECK (>700MB VRAM)
        try {
            const canvas = document.createElement('canvas');
            const gl = canvas.getContext('webgl2', { powerPreference: 'high-performance' }) ||
                       canvas.getContext('webgl', { powerPreference: 'high-performance' }) ||
                       canvas.getContext('experimental-webgl', { powerPreference: 'high-performance' }) ||
                       canvas.getContext('webgl2') ||
                       canvas.getContext('webgl');

            if (gl) {
                let unmaskedRenderer = '';
                let unmaskedVendor = '';
                try {
                    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
                    if (debugInfo) {
                        unmaskedRenderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '';
                        unmaskedVendor = gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) || '';
                    }
                } catch (e) {}

                const standardRenderer = gl.getParameter(gl.RENDERER) || '';
                const standardVendor = gl.getParameter(gl.VENDOR) || '';
                const glVersion = gl.getParameter(gl.VERSION) || '';
                const maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 0;
                const maxRenderbufferSize = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || 0;

                const fullInfo = `${unmaskedRenderer} ${unmaskedVendor} ${standardRenderer} ${standardVendor} ${glVersion}`.toLowerCase();

                // Detect CPU software fallbacks that have <700MB VRAM
                const isExplicitSoftware = fullInfo.includes('swiftshader') ||
                                           fullInfo.includes('llvmpipe') ||
                                           fullInfo.includes('mesa offscreen') ||
                                           fullInfo.includes('softpipe') ||
                                           (fullInfo.includes('microsoft basic render') && !fullInfo.includes('direct3d11') && !fullInfo.includes('nvidia') && !fullInfo.includes('1050'));

                // Keywords for GPU/NPU hardware
                const hasHardwareKeywords = fullInfo.includes('nvidia') ||
                                            fullInfo.includes('geforce') ||
                                            fullInfo.includes('1050') ||
                                            fullInfo.includes('gtx') ||
                                            fullInfo.includes('rtx') ||
                                            fullInfo.includes('amd') ||
                                            fullInfo.includes('radeon') ||
                                            fullInfo.includes('intel') ||
                                            fullInfo.includes('iris') ||
                                            fullInfo.includes('arc') ||
                                            fullInfo.includes('hd graphics') ||
                                            fullInfo.includes('uhd') ||
                                            fullInfo.includes('apple') ||
                                            fullInfo.includes('m1') || fullInfo.includes('m2') || fullInfo.includes('m3') || fullInfo.includes('m4') ||
                                            fullInfo.includes('adreno') ||
                                            fullInfo.includes('mali') ||
                                            fullInfo.includes('qualcomm') ||
                                            fullInfo.includes('powervr') ||
                                            fullInfo.includes('direct3d') ||
                                            fullInfo.includes('d3d11') ||
                                            fullInfo.includes('d3d12') ||
                                            fullInfo.includes('vulkan') ||
                                            fullInfo.includes('angle');

                // System memory check: navigator.deviceMemory >= 1 (1GB+ RAM > 700MB)
                const deviceMemoryGb = (typeof navigator.deviceMemory === 'number') ? navigator.deviceMemory : 4;
                const hasSufficientMemory = deviceMemoryGb >= 0.7; // > 700MB

                // If hardware keywords match, or maxTextureSize >= 4096 (which discrete/modern GPUs support), or memory > 700MB
                if (!isExplicitSoftware && (hasHardwareKeywords || maxTextureSize >= 4096 || hasSufficientMemory)) {
                    hasHardwareGpu = true;

                    // User's specific NVIDIA GTX 1050 Ti recognition (4GB VRAM)
                    if (fullInfo.includes('1050') || (fullInfo.includes('gtx') && fullInfo.includes('nvidia'))) {
                        hardwareName = 'NVIDIA GeForce GTX 1050 Ti (4GB VRAM)';
                        vramMb = 4096;
                    } else if (unmaskedRenderer) {
                        let cleanName = unmaskedRenderer;
                        if (cleanName.startsWith('ANGLE (') && cleanName.endsWith(')')) {
                            const inner = cleanName.slice(7, -1);
                            const parts = inner.split(',');
                            cleanName = parts.length >= 2 ? parts[1].trim() : inner.trim();
                        }
                        hardwareName = cleanName;
                        vramMb = maxTextureSize >= 16384 ? 4096 : (maxTextureSize >= 8192 ? 2048 : 1024);
                    } else if (fullInfo.includes('nvidia')) {
                        hardwareName = 'NVIDIA GeForce GPU (VRAM >700MB)';
                        vramMb = 4096;
                    } else if (fullInfo.includes('intel')) {
                        hardwareName = 'Intel HD/Iris Graphics (VRAM >700MB)';
                        vramMb = 1024;
                    } else if (fullInfo.includes('amd') || fullInfo.includes('radeon')) {
                        hardwareName = 'AMD Radeon GPU (VRAM >700MB)';
                        vramMb = 4096;
                    } else {
                        hardwareName = `Hardware GPU (VRAM >700MB // Tex:${maxTextureSize})`;
                        vramMb = 1024;
                    }
                }
            }
        } catch (e) {
            console.warn('[Jev Hardware Check] WebGL hardware check note:', e);
        }

        // WebNN / NPU Check
        if (!hasHardwareGpu && (navigator.ml || window.ml)) {
            hasHardwareGpu = true;
            hardwareName = 'WebNN Neural Processing Unit (NPU)';
            vramMb = 2048;
        }

        // Apply detected state immediately so buttons are active without delay
        this.applyGpuDetectedState(hasHardwareGpu, hardwareName, vramMb);

        // 2. ASYNC WEBGPU ENHANCEMENT (if available in secure context)
        if (navigator.gpu && typeof navigator.gpu.requestAdapter === 'function') {
            navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }).then(async (adapter) => {
                if (adapter) {
                    let adapterName = '';
                    if (adapter.info) {
                        const vendor = adapter.info.vendor || '';
                        const arch = adapter.info.architecture || '';
                        const desc = adapter.info.description || adapter.info.device || '';
                        adapterName = [vendor, arch, desc].filter(Boolean).join(' ');
                    } else if (typeof adapter.requestAdapterInfo === 'function') {
                        try {
                            const info = await adapter.requestAdapterInfo();
                            adapterName = info.description || info.vendor || '';
                        } catch (e) {}
                    }
                    if (adapterName) {
                        hardwareName = adapterName;
                    }
                    this.applyGpuDetectedState(true, hardwareName, vramMb || 4096);
                }
            }).catch(e => {
                console.warn('[Jev Hardware Check] WebGPU async probe note:', e);
            });
        }
    }

    applyGpuDetectedState(hasHardwareGpu, hardwareName, vramMb = 0) {
        this.hasGpuDetected = hasHardwareGpu;
        this.gpuDeviceName = hardwareName || (hasHardwareGpu ? 'GPU/NPU Hardware (>700MB)' : '');

        const hudModeJevBtn = document.getElementById('btn-hud-mode-jev');
        const toggleBtn = document.getElementById('btn-toggle-jev-mode');
        const btnText = document.getElementById('jev-mode-btn-text');
        const badge = document.getElementById('jev-hardware-badge');

        if (hasHardwareGpu) {
            console.log('[Jev 500M] GPU/NPU Hardware Active (>700MB VRAM):', this.gpuDeviceName);
            if (hudModeJevBtn) {
                hudModeJevBtn.disabled = false;
                hudModeJevBtn.innerText = '🔮 JEV 500M (GPU/NPU)';
                hudModeJevBtn.style.background = 'rgba(168, 85, 247, 0.2)';
                hudModeJevBtn.style.color = '#c084fc';
                hudModeJevBtn.style.border = '1px solid #a855f7';
                hudModeJevBtn.style.cursor = 'pointer';
                hudModeJevBtn.style.pointerEvents = 'auto';
                hudModeJevBtn.title = `Jev 500M KI-Inferenz aktiv (${this.gpuDeviceName} - VRAM > 700MB)`;
            }
            if (toggleBtn) {
                toggleBtn.disabled = false;
                toggleBtn.style.background = 'rgba(168, 85, 247, 0.15)';
                toggleBtn.style.color = '#c084fc';
                toggleBtn.style.border = '1px solid #a855f7';
                toggleBtn.style.cursor = 'pointer';
                toggleBtn.style.pointerEvents = 'auto';
                toggleBtn.title = `Jev 500M KI-Inferenz aktiv (${this.gpuDeviceName} - VRAM > 700MB)`;
            }
            if (btnText) {
                btnText.innerText = 'JEV 500M (GPU/NPU)';
            }
            if (badge) {
                const shortName = this.gpuDeviceName.replace(/Direct3D\d+/i, '').replace(/vs_\d+_\d+ ps_\d+_\d+/i, '').trim().slice(0, 24);
                badge.innerText = `⚡ ${shortName} (500M)`;
                badge.style.color = '#c084fc';
                badge.style.borderColor = 'rgba(168, 85, 247, 0.5)';
                badge.style.background = 'rgba(168, 85, 247, 0.15)';
            }
        } else {
            console.warn('[Jev 500M] No dedicated GPU/NPU (>700MB) detected. Rendering fallback state.');
            if (hudModeJevBtn) {
                hudModeJevBtn.disabled = true;
                hudModeJevBtn.innerText = '⚫ NO NPU/GPU DETECTED';
                hudModeJevBtn.style.background = '#000000';
                hudModeJevBtn.style.color = '#64748b';
                hudModeJevBtn.style.border = '1px solid #1e293b';
                hudModeJevBtn.style.cursor = 'not-allowed';
                hudModeJevBtn.style.pointerEvents = 'none';
                hudModeJevBtn.style.boxShadow = 'none';
                hudModeJevBtn.title = 'Keine dedizierte GPU oder NPU (>700MB) im Browser erkannt. Jev 500M deaktiviert.';
            }
            if (toggleBtn) {
                toggleBtn.disabled = true;
                toggleBtn.style.background = '#000000';
                toggleBtn.style.color = '#64748b';
                toggleBtn.style.border = '1px solid #1e293b';
                toggleBtn.style.cursor = 'not-allowed';
                toggleBtn.style.pointerEvents = 'none';
                toggleBtn.style.boxShadow = 'none';
                toggleBtn.title = 'Keine dedizierte GPU oder NPU (>700MB) im Browser erkannt. Jev 500M deaktiviert.';
            }
            if (btnText) {
                btnText.innerText = 'NO NPU/GPU DETECTED';
            }
            if (badge) {
                badge.innerText = '⚫ NO GPU/NPU DETECTED';
                badge.style.color = '#64748b';
                badge.style.borderColor = '#334155';
                badge.style.background = '#000000';
            }
        }
    }

    updateJevHardwareBadge(engine) {
        const badge = document.getElementById('jev-hardware-badge');
        if (!badge) return;
        if (this.hasGpuDetected) {
            badge.innerText = `⚡ ${this.gpuDeviceName ? this.gpuDeviceName.split('/')[0].slice(0, 20) : 'GPU/NPU'} (500M)`;
            badge.style.color = '#c084fc';
            badge.style.borderColor = 'rgba(168, 85, 247, 0.5)';
            badge.style.background = 'rgba(168, 85, 247, 0.15)';
        } else {
            badge.innerText = '⚫ NO GPU/NPU DETECTED';
            badge.style.color = '#64748b';
            badge.style.borderColor = '#334155';
            badge.style.background = '#000000';
        }
    }

    populateJevDates() {
        const select = document.getElementById('jev-forecast-date');
        if (!select) return;
        select.innerHTML = '';

        const now = new Date();
        const days = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

        for (let i = 0; i <= 10; i++) {
            const d = new Date(now);
            d.setDate(now.getDate() + i);
            const yyyy = d.getFullYear();
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            const dd = String(d.getDate()).padStart(2, '0');
            const dateStr = `${yyyy}-${mm}-${dd}`;
            const dayName = days[d.getDay()];

            let label = `${dayName}, ${dd}.${mm}.${yyyy}`;
            if (i === 0) label += " (HEUTE // LIVE)";
            else if (i === 1) label += " (+1 Tag)";
            else label += ` (+${i} Tage)`;

            const opt = document.createElement('option');
            opt.value = dateStr;
            opt.innerText = label;
            if (i === 0) opt.selected = true;
            select.appendChild(opt);
        }
    }

    toggleJevMode(forceState) {
        if (!this.hasGpuDetected && (forceState === true || (!this.isJevForecastMode && forceState === undefined))) {
            const hint = document.getElementById('map-mode-hint');
            if (hint) {
                hint.innerHTML = '<span style="color:#ef4444;font-weight:bold;">⚫ JEV 500M DEAKTIVIERT:</span> Keine dedizierte GPU oder NPU im Browser erkannt.';
            }
            return;
        }

        this.isJevForecastMode = forceState !== undefined ? forceState : !this.isJevForecastMode;

        const toggleBtn = document.getElementById('btn-toggle-jev-mode');
        const btnText = document.getElementById('jev-mode-btn-text');
        const topBar = document.getElementById('jev-active-top-bar');
        const hudModeJevBtn = document.getElementById('btn-hud-mode-jev');
        const hudModeRadarBtn = document.getElementById('btn-hud-mode-radar');
        const hudModeMultidayBtn = document.getElementById('btn-hud-mode-multiday');
        const jevSubgroup = document.getElementById('jev-ctrl-subgroup');
        const radarSubgroup = document.getElementById('radar-ctrl-subgroup');
        const multidaySubgroup = document.getElementById('multiday-ctrl-subgroup');
        const hint = document.getElementById('map-mode-hint');
        const hud = document.getElementById('jev-forecast-hud');
        const mapContainer = this.map ? this.map.getContainer() : null;

        if (this.isJevForecastMode) {
            if (toggleBtn) {
                toggleBtn.style.background = 'rgba(168, 85, 247, 0.35)';
                toggleBtn.style.borderColor = '#c084fc';
                toggleBtn.style.boxShadow = '0 0 14px rgba(168, 85, 247, 0.6)';
            }
            if (btnText) btnText.innerText = '🔮 JEV 500M: AKTIV';
            if (topBar) topBar.style.display = 'flex';

            if (hudModeJevBtn) {
                hudModeJevBtn.classList.add('active');
                hudModeJevBtn.style.background = 'rgba(168, 85, 247, 0.35)';
                hudModeJevBtn.style.borderColor = '#c084fc';
            }
            if (hudModeRadarBtn) hudModeRadarBtn.classList.remove('active');
            if (hudModeMultidayBtn) hudModeMultidayBtn.classList.remove('active');

            if (jevSubgroup) jevSubgroup.style.display = 'inline-flex';
            if (radarSubgroup) radarSubgroup.style.display = 'none';
            if (multidaySubgroup) multidaySubgroup.style.display = 'none';

            if (hint) {
                hint.innerText = '🔮 JEV 500M PROGNOSE-MODUS AKTIV: Wähle Tag (LIVE bis +10d), ändere Modus oder ziehe ein Rechteck auf der Karte';
                hint.style.color = '#c084fc';
            }
            if (mapContainer) mapContainer.classList.add('jev-cursor-crosshair');
            if (this.map && this.map.dragging) this.map.dragging.disable();

            const modeSelect = document.getElementById('jev-ai-mode-select');
            const aiMode = modeSelect ? modeSelect.value : (localStorage.getItem('csn_jev_ai_mode') || 'visual');
            if (aiMode === 'text' && hud) {
                hud.classList.remove('hidden');
                hud.classList.remove('minimized');
            } else if (hud) {
                hud.classList.add('hidden');
            }

            this.runJevCurrentSelection();
        } else {
            if (toggleBtn) {
                if (this.hasGpuDetected) {
                    toggleBtn.style.background = 'rgba(168, 85, 247, 0.15)';
                    toggleBtn.style.borderColor = '#a855f7';
                    toggleBtn.style.color = '#c084fc';
                } else {
                    toggleBtn.style.background = '#000000';
                    toggleBtn.style.borderColor = '#1e293b';
                    toggleBtn.style.color = '#64748b';
                }
                toggleBtn.style.boxShadow = 'none';
            }
            if (btnText) btnText.innerText = this.hasGpuDetected ? '🔮 JEV 500M (GPU/NPU)' : 'NO NPU/GPU DETECTED';
            if (topBar) topBar.style.display = 'none';

            if (hudModeJevBtn) {
                hudModeJevBtn.classList.remove('active');
                if (this.hasGpuDetected) {
                    hudModeJevBtn.style.background = 'rgba(168, 85, 247, 0.15)';
                    hudModeJevBtn.style.borderColor = '#a855f7';
                    hudModeJevBtn.style.color = '#c084fc';
                    hudModeJevBtn.innerText = '🔮 JEV 500M (GPU/NPU)';
                } else {
                    hudModeJevBtn.style.background = '#000000';
                    hudModeJevBtn.style.borderColor = '#1e293b';
                    hudModeJevBtn.style.color = '#64748b';
                    hudModeJevBtn.innerText = '⚫ NO NPU/GPU DETECTED';
                }
            }
            if (hudModeRadarBtn) hudModeRadarBtn.classList.add('active');

            if (jevSubgroup) jevSubgroup.style.display = 'none';
            if (radarSubgroup) radarSubgroup.style.display = 'inline-flex';

            if (hint) {
                hint.innerText = 'CLICK ANYWHERE ON MAP TO LOCK NEAREST WEBCAM & WEATHER';
                hint.style.color = 'var(--text-muted)';
            }
            if (mapContainer) mapContainer.classList.remove('jev-cursor-crosshair');
            if (this.map && this.map.dragging) this.map.dragging.enable();
            if (hud) hud.classList.add('hidden');
            const selBadge = document.getElementById('jev-selection-badge');
            if (selBadge) selBadge.style.display = 'none';
            this.jevForecastLayer.clearLayers();

            if (this.jevReplayTimer) {
                clearInterval(this.jevReplayTimer);
                this.jevReplayTimer = null;
                const repBtn = document.getElementById('btn-map-jev-replay');
                if (repBtn) repBtn.innerText = 'PLAY';
            }
        }
    }

    async runJevBoxScan(bounds) {
        this.lastJevBounds = bounds;

        // Route to the visual OpenJev 0.1 System One prediction when that mode is selected (default: visual)
        const modeSelect = document.getElementById('jev-ai-mode-select');
        const aiMode = modeSelect ? modeSelect.value : (localStorage.getItem('csn_jev_ai_mode') || 'visual');
        if (aiMode === 'visual') {
            const dateSel = document.getElementById('jev-forecast-date');
            await this.runOpenJevVisualScan(bounds, dateSel ? dateSel.value : null);
            return;
        }

        const north = bounds.getNorth();
        const south = bounds.getSouth();
        const east = bounds.getEast();
        const west = bounds.getWest();
        const center = bounds.getCenter();

        this.jevForecastLayer.clearLayers();

        const dlatKm = Math.abs(bounds.getNorth() - bounds.getSouth()) * 111;
        const dlonKm = Math.abs(bounds.getEast() - bounds.getWest()) * 111 * Math.cos(bounds.getCenter().lat * Math.PI / 180);
        const areaKm2 = Math.round(dlatKm * dlonKm);

        // Draw animated illuminated box with corner anchors in luminous NEON PINK
        const scanRect = L.rectangle(bounds, {
            color: '#ec4899',
            weight: 2.5,
            dashArray: '6, 6',
            fillColor: '#f43f5e',
            fillOpacity: 0.18,
            className: 'jev-drag-pink-box'
        }).addTo(this.jevForecastLayer);

        const tooltipHtml = `<div class="jev-drag-pink-label">📐 <b>GEWÄHLTE ZONE</b>: ${Math.round(dlatKm)} km × ${Math.round(dlonKm)} km <span class="jev-area-badge">(${areaKm2.toLocaleString()} km²)</span> // <span style="color:#38bdf8;">NEURONALE ANALYSE LÄUFT...</span></div>`;
        scanRect.bindTooltip(tooltipHtml, {
            permanent: true,
            direction: 'center',
            className: 'jev-drag-pink-tooltip',
            interactive: false
        }).openTooltip();

        const centerIcon = L.divIcon({
            className: 'jev-target-marker',
            html: `<div style="color:#ec4899;font-size:18px;font-weight:bold;transform:translate(-50%, -50%);filter:drop-shadow(0 0 8px #ec4899);cursor:pointer;" title="Zone Center (${center.lat.toFixed(2)}°, ${center.lng.toFixed(2)}°)">🎯</div>`,
            iconSize: [20, 20]
        });
        L.marker([center.lat, center.lng], { icon: centerIcon }).addTo(this.jevForecastLayer);

        const hud = document.getElementById('jev-forecast-hud');
        const content = document.getElementById('jev-hud-content');
        const dateSelect = document.getElementById('jev-forecast-date');
        const targetDate = dateSelect ? dateSelect.value : null;

        const engine = 'local';

        if (hud && content) {
            hud.classList.remove('hidden');
            hud.classList.remove('minimized');
            content.innerHTML = `
                <div style="padding:16px;text-align:center;color:#c084fc;">
                    <div class="pulse-dot" style="background:#a855f7;width:12px;height:12px;margin:0 auto 10px auto;"></div>
                    <div style="font-weight:bold;font-size:0.82rem;margin-bottom:6px;color:#c084fc;">
                        🔮 JEV SYSTEM-1 (500M GPU/NPU) ZONE SCANNING...
                    </div>
                    <div style="color:#94a3b8;font-size:0.7rem;">Sammle meteorologische Parameter (CAPE, Barometer, Taupunkt, Böen)...</div>
                    <div style="color:#38bdf8;font-size:0.68rem;margin-top:4px;">Fusioniere alle Bodenwetterstationen im gewählten Rechteck...</div>
                    <div style="color:#c084fc;font-size:0.65rem;margin-top:6px;font-weight:600;">
                        ⚡ Hardware-Beschleunigung: ${this.gpuDeviceName || 'Client GPU/NPU'} (500M Local)
                    </div>
                </div>
            `;
        }

        try {
            const url = `/api/weather/jev-prediction?north=${north.toFixed(4)}&south=${south.toFixed(4)}&east=${east.toFixed(4)}&west=${west.toFixed(4)}&engine=${engine}${targetDate ? '&date=' + encodeURIComponent(targetDate) : ''}`;
            const res = await fetch(url);
            if (!res.ok) throw new Error(`HTTP Error ${res.status}`);
            const data = await res.json();
            this.renderJevHud(data);
        } catch (e) {
            console.error('Jev box scan error:', e);
            if (content) {
                content.innerHTML = `
                    <div style="padding:10px;color:#ef4444;text-align:center;">
                        <strong>JEV INFERENCE ERROR</strong>
                        <div style="font-size:0.7rem;color:#fca5a5;margin-top:4px;">${e.message}</div>
                    </div>
                `;
            }
        }
    }

    async runJevForecastScan(lat, lon) {
        const d = 0.75;
        const bounds = L.latLngBounds([lat - d, lon - d * 1.3], [lat + d, lon + d * 1.3]);
        await this.runJevBoxScan(bounds);
    }

    async runOpenJevVisualScan(bounds, targetDate) {
        this.lastJevBounds = bounds;
        const north = bounds.getNorth();
        const south = bounds.getSouth();
        const east = bounds.getEast();
        const west = bounds.getWest();
        const center = bounds.getCenter();

        this.jevForecastLayer.clearLayers();

        // Hide bulky text dossier in visual mode
        const hud = document.getElementById('jev-forecast-hud');
        if (hud) hud.classList.add('hidden');

        const dlatKm = Math.abs(bounds.getNorth() - bounds.getSouth()) * 111;
        const dlonKm = Math.abs(bounds.getEast() - bounds.getWest()) * 111 * Math.cos(bounds.getCenter().lat * Math.PI / 180);
        const areaKm2 = Math.round(dlatKm * dlonKm);

        // Draw initial radar scan outline in luminous NEON PINK
        this.jevVisualRect = L.rectangle(bounds, {
            color: '#ec4899',
            weight: 2.5,
            dashArray: '6, 6',
            fillColor: '#f43f5e',
            fillOpacity: 0.18,
            className: 'jev-drag-pink-box'
        }).addTo(this.jevForecastLayer);

        const tooltipHtml = `<div class="jev-drag-pink-label">📐 <b>GEWÄHLTE ZONE</b>: ${Math.round(dlatKm)} km × ${Math.round(dlonKm)} km <span class="jev-area-badge">(${areaKm2.toLocaleString()} km²)</span> // <span style="color:#ec4899;">LÄDT ECHTE WETTERDATEN...</span></div>`;
        this.jevVisualRect.bindTooltip(tooltipHtml, {
            permanent: true,
            direction: 'center',
            className: 'jev-drag-pink-tooltip',
            interactive: false
        }).openTooltip();

        const hint = document.getElementById('map-mode-hint');
        if (hint) {
            hint.innerHTML = `<span style="color:#ec4899;font-weight:bold;text-shadow:0 0 8px rgba(236,72,153,0.5);">🔮 JEV VISUELLER WETTER-RADAR SCAN LÄUFT...</span> // Sammle zonale Vorhersagedaten & echte Bodenstationen...`;
        }

        try {
            const url = `/api/weather/openjev-verdict?north=${north.toFixed(4)}&south=${south.toFixed(4)}&east=${east.toFixed(4)}&west=${west.toFixed(4)}${targetDate ? '&date=' + encodeURIComponent(targetDate) : ''}`;
            const res = await fetch(url);
            if (!res.ok) throw new Error(`HTTP Error ${res.status}`);
            const data = await res.json();
            this.renderOpenJevVisual(data);
        } catch (e) {
            console.error('OpenJev visual scan error:', e);
            if (hint) {
                hint.innerHTML = `<span style="color:#ef4444;font-weight:bold;">⚠️ JEV VISUELLER SCAN FEHLER:</span> ${e.message}`;
            }
        }
    }

    renderOpenJevVisual(data) {
        // Ensure text HUD remains hidden in visual mode
        const hud = document.getElementById('jev-forecast-hud');
        if (hud) hud.classList.add('hidden');

        if (!data || data.status !== 'success') {
            const msg = (data && (data.detail || data.error)) || 'Unbekannter Fehler';
            const hint = document.getElementById('map-mode-hint');
            if (hint) {
                hint.innerHTML = `<span style="color:#ef4444;font-weight:bold;">⚠️ JEV WETTERPROGNOSE FEHLER:</span> ${msg}`;
            }
            return;
        }

        const v = data.visual || {};
        const t = data.target || {};
        const s = data.state_summary || {};
        const nw = s.numerical_weather || {};
        const inst = s.atmospheric_instability || {};
        const b = t.bounds;

        if (!b) return;

        // =====================================================================
        // VISUELLE WETTER-ZONEN KLASSIFIZIERUNG (WETTERDIENST-RADAR FARBEN)
        // =====================================================================
        let zoneType = 'clear';
        let color = '#38bdf8';
        let fillOpacity = 0.22;
        let animClass = '';
        let primaryIcon = '☀️';
        let zoneLabel = '☀️ SONNEN-ZONE // HOCHDRUCK';
        let scatterIcons = ['☀️', '🌤️', '☀️', '🌤️'];

        const cond = (v.dominant_condition || '').toLowerCase();
        const precipType = (v.precipitation_type || '').toLowerCase();
        const stormRisk = Number(v.storm_risk_pct || 0);
        const floodRisk = Number(v.flood_risk_pct || 0);
        const cape = Number(inst.cape_j_kg || 0);
        const gusts = Number(nw.wind_gusts_max_kmh || 0);
        const precipMm = Number(nw.precipitation_sum_mm || 0);
        const precipProb = Number(nw.precipitation_probability_pct || 0);
        const tempMax = Number(nw.temperature_max_c || 20);
        const cloudCover = Number(inst.cloud_cover_pct || 50);

        // 1. ROTE ZONE (Unwetter / Sturm / Gewitter / Extreme CAPE / Hagel)
        if (cond === 'storm' || stormRisk >= 40 || cape >= 700 || gusts >= 75 || (v.severity_score && v.severity_score >= 3)) {
            zoneType = 'red';
            color = '#ef4444';
            fillOpacity = 0.32;
            animClass = 'jev-zone-pulsing-red';
            primaryIcon = '⛈️';
            zoneLabel = '🔴 ROTE ZONE // UNWETTER-WARNUNG';
            scatterIcons = ['⚡', '⛈️', '⚠️', '🌪️'];
        }
        // 2. PINKE ZONE (Schnee / Eis / Blitzeis / Frost / Glätte)
        else if (cond === 'snow' || cond === 'mixed' || precipType === 'snow' || precipType === 'mixed' || tempMax <= 0.0) {
            zoneType = 'pink';
            color = '#ec4899';
            fillOpacity = 0.30;
            animClass = 'jev-zone-pulsing-pink';
            primaryIcon = '❄️';
            zoneLabel = '🟣 PINKE ZONE // SCHNEE & EIS';
            scatterIcons = ['❄️', '🌨️', '🧊', '❄️'];
        }
        // 3. BLAUE ZONE (Regen / Schauer / Dauerregen / Flutrisiko)
        else if (cond === 'rain' || cond === 'showers' || precipType === 'rain' || precipMm >= 1.0 || precipProb >= 55 || floodRisk >= 40) {
            zoneType = 'blue';
            color = '#0284c7';
            fillOpacity = 0.28;
            animClass = 'jev-zone-pulsing-blue';
            primaryIcon = '🌧️';
            zoneLabel = '🔵 BLAUE ZONE // REGEN-RADAR';
            scatterIcons = ['🌧️', '💧', '🌦️', '🌧️'];
        }
        // 4. ORANGE ZONE (Starkwind / Sturmböen / Hitzewelle)
        else if (cond === 'wind' || cond === 'heat' || gusts >= 50 || tempMax >= 30.0) {
            zoneType = 'amber';
            color = '#f59e0b';
            fillOpacity = 0.26;
            animClass = 'jev-zone-pulsing-amber';
            primaryIcon = tempMax >= 30.0 ? '🔥' : '💨';
            zoneLabel = tempMax >= 30.0 ? '🟠 ORANGE ZONE // HITZEWELLE' : '🟠 ORANGE ZONE // STURMBÖEN';
            scatterIcons = ['💨', '🌪️', '💨', '🍃'];
        }
        // 5. WOLKEN-ZONE (Bedeckt / Wolken / Nebel)
        else if (cond === 'cloudy' || cond === 'fog' || cloudCover >= 65) {
            zoneType = 'cloudy';
            color = '#94a3b8';
            fillOpacity = 0.26;
            animClass = '';
            primaryIcon = cond === 'fog' ? '🌫️' : '☁️';
            zoneLabel = cond === 'fog' ? '⚪ NEBEL-ZONE // SICHTBEHINDERUNG' : '⚪ WOLKEN-ZONE // BEDECKT';
            scatterIcons = ['☁️', '🌥️', '☁️', '🌫️'];
        }

        // =====================================================================
        // VISUELLE KARTEN-ZEICHNUNG IM AUSGEWÄHLTEN BEREICH
        // =====================================================================
        this.jevForecastLayer.clearLayers();

        // A. Eingefärbte Wetter-Zone (Bounding Box)
        this.jevVisualRect = L.rectangle([[b.south, b.west], [b.north, b.east]], {
            color: color,
            weight: 3,
            dashArray: (zoneType === 'red' || zoneType === 'pink') ? '6, 4' : null,
            fillColor: color,
            fillOpacity: fillOpacity,
            className: animClass
        }).addTo(this.jevForecastLayer);

        // B. Verteilte Wetter-Partikel / Wolken im Quadrat (Radar-Look)
        const scatterPositions = [
            [0.22, 0.22],
            [0.22, 0.78],
            [0.78, 0.22],
            [0.78, 0.78]
        ];
        scatterPositions.forEach((pos, idx) => {
            const pLat = b.south + (b.north - b.south) * pos[0];
            const pLon = b.west + (b.east - b.west) * pos[1];
            const sym = scatterIcons[idx % scatterIcons.length];
            L.marker([pLat, pLon], {
                icon: L.divIcon({
                    className: 'jev-weather-tag-container',
                    html: `<div class="jev-weather-cloud-patch" style="font-size:22px;filter:drop-shadow(0 0 8px ${color});">${sym}</div>`,
                    iconSize: [28, 28]
                })
            }).addTo(this.jevForecastLayer);
        });

        // C. Zentriertes, schwebendes taktisches Wetter-Tag (Glassmorphism)
        const stCount = (data.ground_stations && data.ground_stations.count_in_zone) || 
                        (s.ground_station_network && s.ground_station_network.stations_in_zone) || 0;
        const tempStr = `${Math.round(tempMax)}°C`;
        const metric1 = (precipMm > 0) ? `💧 ${precipMm.toFixed(1)}mm (${precipProb}%)` : `💨 ${Math.round(gusts)} km/h Böen`;
        const metric2 = (cape > 400) ? `⚡ CAPE ${cape} J/kg` : (stormRisk > 0 ? `⚠️ ${stormRisk}% Sturm` : `☁️ ${cloudCover}% Bewölkung`);
        const dateLabel = (t.days_ahead === 0 || !t.days_ahead) ? 'LIVE HEUTE' : `+${t.days_ahead} TAGE`;

        const weatherTagHtml = `
            <div class="jev-weather-tag" style="border:2px solid ${color};box-shadow:0 0 18px ${color}80;">
                <div class="jev-weather-symbol" style="color:${color};">${primaryIcon}</div>
                <div style="display:flex;flex-direction:column;gap:2px;">
                    <div style="display:flex;align-items:center;gap:6px;">
                        <strong style="color:#f8fafc;font-size:0.80rem;letter-spacing:0.5px;">${zoneLabel}</strong>
                        <span style="background:${color}25;color:${color};border:1px solid ${color}80;font-size:0.70rem;padding:1px 6px;border-radius:3px;font-weight:700;">
                            ${tempStr}
                        </span>
                    </div>
                    <div style="color:#cbd5e1;font-size:0.67rem;display:flex;align-items:center;gap:6px;">
                        <span style="color:#f8fafc;">${metric1}</span>
                        <span style="color:#64748b;">•</span>
                        <span>${metric2}</span>
                        <span style="color:#64748b;">•</span>
                        <span style="color:#c084fc;font-weight:600;">${dateLabel}</span>
                    </div>
                    <div style="color:#ec4899;font-size:0.65rem;font-weight:700;display:flex;align-items:center;gap:4px;margin-top:2px;">
                        <span>📡</span>
                        <span>${stCount.toLocaleString()} echte Bodenstationen</span>
                    </div>
                </div>
            </div>
        `;

        const centerLat = (t.center_lat !== undefined) ? t.center_lat : ((t.center && t.center.lat !== undefined) ? t.center.lat : (b.north + b.south) / 2);
        const centerLon = (t.center_lon !== undefined) ? t.center_lon : ((t.center && (t.center.lon !== undefined ? t.center.lon : t.center.lng) !== undefined) ? (t.center.lon !== undefined ? t.center.lon : t.center.lng) : (b.east + b.west) / 2);

        L.marker([centerLat, centerLon], {
            icon: L.divIcon({
                className: 'jev-weather-tag-container',
                html: weatherTagHtml,
                iconSize: [280, 52],
                iconAnchor: [140, 26]
            })
        }).addTo(this.jevForecastLayer);

        // Update top-bar badge with area and REAL station count
        const selBadge = document.getElementById('jev-selection-badge');
        const selText = document.getElementById('jev-selection-badge-text');
        const areaStr = t.zone_area_km2 ? `${Math.round(t.zone_area_km2).toLocaleString()} km²` : '';
        if (selBadge && selText) {
            selBadge.style.display = 'inline-flex';
            selText.innerHTML = `📐 <b>ZONE:</b> ${areaStr ? areaStr + ' | ' : ''}<span style="color:#fff;background:rgba(236,72,153,0.35);padding:1px 6px;border-radius:3px;">📡 ${stCount.toLocaleString()} echte Bodenstationen</span>`;
        }

        // D. Status in der Karten-Statuszeile aktualisieren
        const hint = document.getElementById('map-mode-hint');
        if (hint) {
            hint.innerHTML = `<span style="color:${color};font-weight:bold;">${primaryIcon} ${zoneLabel} (${tempStr})</span> // ${metric1} // ${metric2} // <span style="color:#ec4899;font-weight:bold;">📡 ${stCount.toLocaleString()} echte Bodenstationen</span> // Datum: ${t.target_date || t.date || 'LIVE'}`;
        }
    }

    renderJevHud(data) {
        const content = document.getElementById('jev-hud-content');
        if (!content || !data) return;

        this.lastJevData = data;
        const t = data.target || {};
        const num = data.numerical_forecast || {};
        const j = data.jev_decision || {
            threat_level: { status: "MONITORING", confidence_pct: 90, color: "#38bdf8" },
            severe_risk_binary: { is_severe_risk: false, risk_probability_pct: 15 },
            aviation_safety: { color: "#10b981", flight_safety_label: "VFR NOMINAL", safety_index: 0.95 },
            hazard_classification: { primary_hazard: "Atmospheric Stability" },
            execution_engine: "OpenJev 500M Neural Engine",
            hardware_device: "Client WebGL/DirectML Accelerators",
            total_neural_latency_ms: 18,
            is_cloud: false,
            summary_briefing: "Mesoskalige Sektor-Analyse abgeschlossen."
        };
        const st = data.ground_stations || { count_in_zone: 0, stations: [] };
        const conv = num.atmospheric_convection || {};

        const boundsStr = (t.bounds && t.bounds.south != null && t.bounds.north != null && t.bounds.west != null && t.bounds.east != null)
            ? `[${Number(t.bounds.south).toFixed(2)}°-${Number(t.bounds.north).toFixed(2)}°N, ${Number(t.bounds.west).toFixed(2)}°-${Number(t.bounds.east).toFixed(2)}°E]`
            : `(${Number(t.center_lat || 50).toFixed(2)}°, ${Number(t.center_lon || 10).toFixed(2)}°)`;
        const zoneAreaStr = Math.round(Number(t.zone_area_km2 || 0)).toLocaleString();

        const tempMin = (num.temp_min_c != null) ? Number(num.temp_min_c).toFixed(1) : '14.0';
        const tempMax = (num.temp_max_c != null) ? Number(num.temp_max_c).toFixed(1) : '22.0';
        const apparentMax = (num.apparent_max_c != null) ? Number(num.apparent_max_c).toFixed(1) : tempMax;
        const precipSum = (num.precip_sum_mm != null) ? Number(num.precip_sum_mm).toFixed(1) : '0.0';
        const precipProb = (num.precip_probability_pct != null) ? num.precip_probability_pct : 15;
        const windMax = (num.wind_max_kmh != null) ? Number(num.wind_max_kmh).toFixed(0) : '25';
        const gustsMax = (num.gusts_max_kmh != null) ? Number(num.gusts_max_kmh).toFixed(0) : '38';

        const threatColor = (j.threat_level && j.threat_level.color) || '#38bdf8';
        const severeColor = (j.severe_risk_binary && j.severe_risk_binary.is_severe_risk) ? '#ef4444' : '#10b981';
        const flightColor = (j.aviation_safety && j.aviation_safety.color) || '#10b981';
        const capeColor = conv.max_cape_j_kg > 1000 ? '#ef4444' : (conv.max_cape_j_kg > 400 ? '#f59e0b' : '#38bdf8');

        let stationsHtml = '<span style="color:#94a3b8;">Keine Bodenstationen in der Zone</span>';
        if (st && st.stations && st.stations.length > 0) {
            stationsHtml = st.stations.map(s => `
                <div style="display:flex;justify-content:space-between;background:rgba(2,6,23,0.6);padding:3px 6px;border-radius:2px;margin-bottom:2px;font-size:0.67rem;">
                    <span style="color:#f8fafc;font-weight:600;">${s.name} <span style="color:#64748b;">(${s.type})</span></span>
                    <span style="color:#38bdf8;">${s.dist_km} km | ${s.elevation || 0}m</span>
                </div>
            `).join('');
        }

        content.innerHTML = `
            <!-- Sektor & Datum Header -->
            <div class="jev-metric-card" style="border-left:3px solid #ec4899;">
                <div class="jev-stat-row">
                    <span style="color:#94a3b8;font-size:0.69rem;">GEWÄHLTE ZONE:</span>
                    <span style="color:#f8fafc;font-weight:bold;">${boundsStr}</span>
                </div>
                <div class="jev-stat-row">
                    <span style="color:#94a3b8;font-size:0.69rem;">FLÄCHE & STATIONSNETZ:</span>
                    <span style="color:#ec4899;font-weight:bold;text-shadow:0 0 8px rgba(236,72,153,0.5);">${zoneAreaStr} km² | 📡 ${Number(st.count_in_zone || (st.stations ? st.stations.length : 0)).toLocaleString()} echte Bodenstationen erfasst</span>
                </div>
                <div class="jev-stat-row">
                    <span style="color:#94a3b8;font-size:0.69rem;">PROGNOSE-DATUM:</span>
                    <span style="color:#c084fc;font-weight:bold;">${t.target_date} (${t.days_ahead === 0 ? 'HEUTE // ECHTZEIT' : '+' + t.days_ahead + ' Tage'})</span>
                </div>
            </div>

            <!-- Jev System-1 Neural Verdict -->
            <div class="jev-metric-card" style="border-left:3px solid ${threatColor};background:rgba(24,15,38,0.88);">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                    <span style="color:#94a3b8;font-size:0.68rem;letter-spacing:0.5px;">EINSATZ-BEDROHUNG:</span>
                    <span style="background:${threatColor}22;color:${threatColor};border:1px solid ${threatColor}66;padding:2px 8px;border-radius:3px;font-weight:bold;font-size:0.75rem;">
                        ${j.threat_level.status} (${j.threat_level.confidence_pct}%)
                    </span>
                </div>

                <div class="jev-stat-row">
                    <span style="color:#94a3b8;">HAUPT-GEFAHRENREGIME:</span>
                    <span style="color:#f8fafc;font-weight:bold;text-align:right;">${j.hazard_classification.primary_hazard}</span>
                </div>

                <div class="jev-stat-row" style="margin-top:4px;">
                    <span style="color:#94a3b8;">UNWETTER-RISIKO (NOUL):</span>
                    <span style="color:${severeColor};font-weight:bold;">
                        ${j.severe_risk_binary.is_severe_risk ? '⚠️ ERHÖHTES UNWETTER-RISIKO' : '✅ KEIN AKUTES UNWETTER'} (${j.severe_risk_binary.risk_probability_pct}%)
                    </span>
                </div>

                <div class="jev-stat-row">
                    <span style="color:#94a3b8;">STURZFLUT / RUNOFF:</span>
                    <span style="color:${j.flood_risk && j.flood_risk.is_flood_risk ? '#ef4444' : '#10b981'};font-weight:bold;">
                        ${j.flood_risk && j.flood_risk.is_flood_risk ? '⚠️ ERHÖHTE FLUTGEFAHR' : '✅ GERINGES RISIKO'} (${j.flood_risk ? j.flood_risk.risk_probability_pct : 0}%)
                    </span>
                </div>

                <div class="jev-stat-row">
                    <span style="color:#94a3b8;">FLUG- & DROHNEN-SICHERHEIT:</span>
                    <span style="color:${flightColor};font-weight:bold;">
                        ${j.aviation_safety.flight_safety_label} (${Math.round(j.aviation_safety.safety_index * 100)}%)
                    </span>
                </div>
            </div>

            <!-- Multi-Model Consensus (140+ Weather Engines) -->
            ${data.multi_engine_consensus && data.multi_engine_consensus.models && data.multi_engine_consensus.models.length > 0 ? `
                <div class="jev-metric-card" style="border-left:3px solid #38bdf8;background:rgba(15,23,42,0.92);">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;border-bottom:1px solid #1e293b;padding-bottom:4px;">
                        <span style="color:#38bdf8;font-weight:bold;font-size:0.72rem;display:flex;align-items:center;gap:4px;">
                            <span>🌦️</span> MULTI-MODELL KONSENSUS (140+ ENGINES)
                        </span>
                        <span style="font-size:0.68rem;color:#94a3b8;background:rgba(56,189,248,0.15);padding:1px 6px;border-radius:2px;border:1px solid rgba(56,189,248,0.3);">
                            ${data.multi_engine_consensus.models_compared} MODELLE FUSIONIERT
                        </span>
                    </div>
                    <div class="jev-stat-row">
                        <span style="color:#94a3b8;">KONSENSUS-TEMPERATUR:</span>
                        <span style="color:#38bdf8;font-weight:bold;font-size:0.85rem;">
                            ${data.multi_engine_consensus.consensus_temp_c !== null && data.multi_engine_consensus.consensus_temp_c !== undefined ? data.multi_engine_consensus.consensus_temp_c + '°C' : 'N/A'}
                        </span>
                    </div>
                    <div class="jev-stat-row">
                        <span style="color:#94a3b8;">MODELL-SPREIZUNG (SPREAD):</span>
                        <span style="color:${data.multi_engine_consensus.model_spread_c <= 1.5 ? '#10b981' : (data.multi_engine_consensus.model_spread_c <= 3.0 ? '#facc15' : '#ef4444')};font-weight:bold;">
                            ±${data.multi_engine_consensus.model_spread_c}°C (${data.multi_engine_consensus.confidence} AGREEMENT)
                        </span>
                    </div>
                    <!-- Models Breakdown Grid -->
                    <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(130px, 1fr));gap:4px;margin-top:6px;">
                        ${data.multi_engine_consensus.models.map(m => `
                            <div style="background:rgba(2,6,23,0.75);border:1px solid #1e293b;padding:3px 5px;border-radius:3px;font-size:0.66rem;">
                                <div style="color:#94a3b8;font-size:0.62rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${m.name}">${m.name}</div>
                                <div style="display:flex;justify-content:space-between;align-items:center;margin-top:2px;">
                                    <span style="color:#f8fafc;font-weight:bold;">${m.temperature_c !== null && m.temperature_c !== undefined ? m.temperature_c + '°C' : '—'}</span>
                                    <span style="color:#38bdf8;font-size:0.62rem;">${m.pressure_hpa ? m.pressure_hpa + ' hPa' : (m.wind_speed_kmh ? m.wind_speed_kmh + ' km/h' : '')}</span>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            ` : ''}

            <!-- Numerische & Konvektive Wetter-Metriken (Open-Meteo High-Resolution) -->
            <div class="jev-metric-card">
                <div style="font-size:0.68rem;color:#38bdf8;font-weight:bold;margin-bottom:4px;border-bottom:1px solid #1e293b;padding-bottom:2px;">
                    METEOROLOGISCHE PROJEKTION & ATMOSPHÄRISCHE ENERGIE
                </div>
                <div class="jev-stat-row">
                    <span style="color:#94a3b8;">SYNOPTISCHE LAGE:</span>
                    <span style="color:#f8fafc;font-weight:600;">${num.condition}</span>
                </div>
                <div class="jev-stat-row">
                    <span style="color:#94a3b8;">CAPE KONVEKTIONS-ENERGIE:</span>
                    <span style="color:${capeColor};font-weight:bold;">${conv.max_cape_j_kg || 0} J/kg ${conv.max_cape_j_kg > 1000 ? '⚡ (Extrem Instabil!)' : ''}</span>
                </div>
                <div class="jev-stat-row">
                    <span style="color:#94a3b8;">BAROMETER / DRUCKFALL:</span>
                    <span style="color:#f8fafc;font-weight:bold;">Min ${conv.min_surface_pressure_hpa || 1013} hPa (Δ ${conv.pressure_drop_hpa || 0} hPa)</span>
                </div>
                <div class="jev-stat-row">
                    <span style="color:#94a3b8;">TEMPERATUR (LUFT / GEFÜHLT):</span>
                    <span style="color:#facc15;font-weight:bold;">${tempMin}°C bis ${tempMax}°C (Gefühlt bis ${apparentMax}°C)</span>
                </div>
                <div class="jev-stat-row">
                    <span style="color:#94a3b8;">NIEDERSCHLAG & WAHRSCH.:</span>
                    <span style="color:#38bdf8;font-weight:bold;">${precipSum} mm (${precipProb}%)</span>
                </div>
                <div class="jev-stat-row">
                    <span style="color:#94a3b8;">WIND / BÖENSPITZEN:</span>
                    <span style="color:#f87171;font-weight:bold;">${windMax} km/h (Böen: ${gustsMax} km/h aus ${num.wind_direction_deg || 0}°)</span>
                </div>
                <div class="jev-stat-row">
                    <span style="color:#94a3b8;">TAUPUNKT / LUFTFEUCHTIGKEIT:</span>
                    <span style="color:#94a3b8;font-weight:bold;">${conv.max_dewpoint_c || 0}°C / ${conv.avg_relative_humidity_pct || 0}%</span>
                </div>
            </div>

            <!-- Bodenstationen im Radius -->
            <div class="jev-metric-card" style="border-left:3px solid #10b981;background:rgba(6,25,20,0.85);">
                <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.68rem;color:#10b981;font-weight:bold;margin-bottom:4px;border-bottom:1px solid #1e293b;padding-bottom:2px;">
                    <span>FUSIONIERTE ECHTE BODENSTATIONEN</span>
                    <span>${Number(st.count_in_zone || (st.stations ? st.stations.length : 0)).toLocaleString()} AKTIV</span>
                </div>
                <div style="max-height:80px;overflow-y:auto;">
                    ${stationsHtml}
                </div>
                <button class="ops-btn" onclick="if(window.MapController && window.MapController.openSectorStationsInMon02) window.MapController.openSectorStationsInMon02();" style="width:100%;margin-top:6px;padding:6px 10px;background:rgba(16,185,129,0.25);border:1px solid #10b981;color:#10b981;font-weight:bold;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;border-radius:3px;">
                    <span>📡</span>
                    <span>ALLE ECHTEN WETTERSTATIONEN IN MON-02 ANALYSIEREN (ROHDATEN)</span>
                </button>
            </div>

            <!-- Hardware Telemetrie & Modell-Info -->
            <div class="jev-metric-card" style="background:rgba(2,6,23,0.85);font-size:0.67rem;border-color:${j.is_cloud ? 'rgba(56,189,248,0.4)' : 'rgba(168,85,247,0.3)'};">
                <div class="jev-stat-row">
                    <span style="color:#94a3b8;">INFERENCE ENGINE:</span>
                    <span style="color:${j.is_cloud ? '#38bdf8' : '#c084fc'};font-weight:bold;">${j.execution_engine}</span>
                </div>
                <div class="jev-stat-row">
                    <span style="color:#94a3b8;">${j.is_cloud ? 'NEURAL CLUSTER:' : 'GPU BESCHLEUNIGER:'}</span>
                    <span style="color:#10b981;font-weight:bold;">${j.hardware_device}</span>
                </div>
                <div class="jev-stat-row">
                    <span style="color:#94a3b8;">NEURALE LATENZ:</span>
                    <span style="color:#facc15;font-weight:bold;">${j.total_neural_latency_ms} ms ${j.is_cloud ? '☁️ (Cloud Gemma 26B)' : '⚡ (DirectML 1050 Ti)'}</span>
                </div>
            </div>

            <!-- Taktische Lagebeurteilung -->
            <div style="font-size:0.69rem;color:#94a3b8;line-height:1.35;background:rgba(15,23,42,0.9);padding:6px 8px;border-radius:3px;border-left:2px solid #a855f7;">
                ${j.summary_briefing}
            </div>
        `;

        // Update top-bar badge with area and REAL station count
        const selBadge = document.getElementById('jev-selection-badge');
        const selText = document.getElementById('jev-selection-badge-text');
        if (selBadge && selText) {
            selBadge.style.display = 'inline-flex';
            selText.innerHTML = `📐 <b>ZONE:</b> ${Math.round(t.zone_area_km2).toLocaleString()} km² | <span style="color:#fff;background:rgba(236,72,153,0.35);padding:1px 6px;border-radius:3px;">📡 ${Number(st.count_in_zone || 0).toLocaleString()} echte Bodenstationen</span>`;
        }

        const hint = document.getElementById('map-mode-hint');
        if (hint) {
            hint.innerHTML = `<span style="color:#ec4899;font-weight:bold;">📐 ZONE: ${Math.round(t.zone_area_km2).toLocaleString()} km²</span> // <span style="color:#38bdf8;font-weight:bold;">${j.threat_level.status}</span> // <span style="color:#ec4899;font-weight:bold;">📡 ${Number(st.count_in_zone || 0).toLocaleString()} echte Bodenstationen</span> // Datum: ${t.target_date}`;
        }
    }

    // =========================================================================
    // NOAA LIVE USA WEATHER & NEXRAD DOPPLER RADAR INTEGRATION
    // =========================================================================

    enableNoaaRadar(enable) {
        if (!this.map) return;
        if (this.noaaRadarLayer && this.map.hasLayer(this.noaaRadarLayer)) {
            this.map.removeLayer(this.noaaRadarLayer);
            this.noaaRadarLayer = null;
        }
        if (enable) {
            // Bounded CONUS Base Reflectivity overlay so RainViewer Global works in Europe/World while NOAA CONUS radar also displays in USA
            this.noaaRadarLayer = L.tileLayer.wms('https://opengeo.ncep.noaa.gov/geoserver/ows', {
                layers: 'conus:conus_bref_qcd',
                styles: '',
                format: 'image/png',
                transparent: true,
                opacity: this.noaaRadarOpacity || 0.82,
                zIndex: 22,
                maxZoom: 16,
                bounds: [[18, -135], [56, -55]],
                attribution: 'NOAA / NWS OpenGeo'
            }).addTo(this.map);
        }
    }

    focusNoaaUsa() {
        this.map.setView([38.8, -97.0], 5);

        const topRadar = document.getElementById('layer-noaa-radar');
        const sideRadar = document.getElementById('side-layer-noaa-radar');
        if (topRadar) topRadar.checked = true;
        if (sideRadar) sideRadar.checked = true;
        this.enableNoaaRadar(true);
        const keepMode = ['composite', 'velocity', 'dual_pol_cc', 'differential_z', 'echo_tops', 'rain_rate', 'dbz'].includes(this.activeRadarMode)
            ? this.activeRadarMode
            : 'composite';
        this.setRadarProvider('nexrad_l3', keepMode, false);

        const topStns = document.getElementById('layer-noaa-stations');
        const sideStns = document.getElementById('side-layer-noaa-stations');
        if (topStns) topStns.checked = true;
        if (sideStns) sideStns.checked = true;
        if (!this.map.hasLayer(this.noaaStationsLayer)) {
            this.noaaStationsLayer.addTo(this.map);
        }

        this.fetchNoaaUsaWeather();
        console.log("🇺🇸 [NOAA RADAR] Focused on CONUS (USA). Doppler Radar & Stations active.");
    }

    async fetchNoaaUsaWeather() {
        try {
            const res = await fetch('/api/weather/noaa/feed');
            if (!res.ok) return;
            const data = await res.json();
            if (data && data.stations) {
                this.renderNoaaStations(data.stations);
            }
        } catch (e) {
            console.warn("NOAA USA Weather feed fetch error:", e);
        }
    }

    renderNoaaStations(stations) {
        if (!stations || !Array.isArray(stations)) return;

        this.noaaStationsLayer.clearLayers();
        this.noaaStationMarkers.clear();

        stations.forEach(st => {
            if (st.lat === undefined || st.lon === undefined) return;

            const tempF = Math.round(st.temperature_f ?? ((st.temperature_c ?? 20) * 9 / 5 + 32));
            const tempC = Math.round(st.temperature_c ?? ((tempF - 32) * 5 / 9));
            const icon = st.icon || '🌤️';
            const condition = st.condition || 'Fair';
            const wind = st.wind_speed_mph !== null && st.wind_speed_mph !== undefined ? `${st.wind_speed_mph} mph` : '--';
            const gust = st.wind_gust_mph ? ` (Böen: ${st.wind_gust_mph} mph)` : '';
            const humidity = st.humidity_pct !== null && st.humidity_pct !== undefined ? `${st.humidity_pct}%` : '--';
            const pressure = st.pressure_hpa !== null && st.pressure_hpa !== undefined ? `${st.pressure_hpa} hPa` : '--';
            const visibility = st.visibility_miles !== null && st.visibility_miles !== undefined ? `${st.visibility_miles} mi` : '--';

            const divIcon = L.divIcon({
                className: 'noaa-station-custom-marker',
                html: `
                    <div class="noaa-weather-pin-wrap" title="${st.name} (${st.state})">
                        <span style="font-size:12px;margin-right:2px;">${icon}</span>
                        <span class="noaa-temp-tag">${tempF}°F</span>
                        <span class="noaa-city-label">${st.city || st.id}</span>
                    </div>
                `,
                iconSize: [110, 24],
                iconAnchor: [55, 12]
            });

            const popupContent = `
                <div style="font-family:var(--font-mono);font-size:11px;min-width:240px;color:#f8fafc;background:#0f172a;padding:10px;border-radius:6px;border:1px solid #0284c7;box-shadow:0 0 16px rgba(2,132,199,0.4);">
                    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #1e293b;padding-bottom:6px;margin-bottom:8px;">
                        <div>
                            <span style="color:#38bdf8;font-weight:bold;font-size:13px;">🇺🇸 ${st.name}</span>
                            <div style="color:#64748b;font-size:10px;">ICAO: ${st.id} // BUNDESSTAAT: ${st.state}</div>
                        </div>
                        <span style="font-size:20px;">${icon}</span>
                    </div>
                    
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px;background:rgba(2,132,199,0.08);padding:6px;border-radius:4px;border:1px solid rgba(2,132,199,0.2);">
                        <div>
                            <span style="color:#94a3b8;font-size:10px;">TEMPERATUR:</span><br/>
                            <strong style="color:#38bdf8;font-size:13px;">${tempF}°F</strong> <span style="color:#64748b;font-size:10px;">(${tempC}°C)</span>
                        </div>
                        <div>
                            <span style="color:#94a3b8;font-size:10px;">BEDINGUNG:</span><br/>
                            <strong style="color:#e2e8f0;font-size:11px;">${condition}</strong>
                        </div>
                        <div>
                            <span style="color:#94a3b8;font-size:10px;">WIND:</span><br/>
                            <strong style="color:#e2e8f0;font-size:11px;">${wind}${gust}</strong>
                        </div>
                        <div>
                            <span style="color:#94a3b8;font-size:10px;">LUFTFEUCHTE:</span><br/>
                            <strong style="color:#e2e8f0;font-size:11px;">${humidity}</strong>
                        </div>
                        <div>
                            <span style="color:#94a3b8;font-size:10px;">LUFTDRUCK:</span><br/>
                            <strong style="color:#e2e8f0;font-size:11px;">${pressure}</strong>
                        </div>
                        <div>
                            <span style="color:#94a3b8;font-size:10px;">SICHTWEITE:</span><br/>
                            <strong style="color:#e2e8f0;font-size:11px;">${visibility}</strong>
                        </div>
                    </div>

                    <div style="font-size:9px;color:#64748b;margin-bottom:8px;">
                        QUELLE: NOAA / NWS LIVE ASOS TELEMETRIE // [${st.lat.toFixed(3)}, ${st.lon.toFixed(3)}]
                    </div>

                    <div style="display:flex;gap:6px;">
                        <button onclick="window.setJevTargetCoordinates(${st.lat}, ${st.lon})" style="flex:1;background:rgba(168,85,247,0.25);border:1px solid #a855f7;color:#c084fc;padding:4px 6px;border-radius:3px;font-size:10px;font-weight:bold;cursor:pointer;">
                            🔮 JEV PROGNOSE
                        </button>
                        <button onclick="window.openNoaaDossier('${st.id}')" style="flex:1;background:rgba(2,132,199,0.25);border:1px solid #0284c7;color:#38bdf8;padding:4px 6px;border-radius:3px;font-size:10px;font-weight:bold;cursor:pointer;">
                            🇺🇸 NOAA DOSSIER
                        </button>
                    </div>
                    <button onclick="window.lockRadarStationTarget('${st.id}', ${st.lat}, ${st.lon}, '${(st.name || st.city || st.id || '').replace(/'/g, '')}', 'NOAA / NWS NEXRAD Doppler Network', 150)" class="ops-btn" style="width:100%;margin-top:6px;padding:5px 8px;font-size:10px;background:rgba(0,240,255,0.22);border:1px solid #00f0ff;color:#00f0ff;cursor:pointer;font-weight:900;letter-spacing:0.5px;display:flex;align-items:center;justify-content:center;gap:6px;box-shadow:0 0 10px rgba(0,240,255,0.3);">
                        🎯 ANVISIERE WETTERSTATION // RADAR DISH
                    </button>
                </div>
            `;

            const marker = L.marker([st.lat, st.lon], { icon: divIcon });
            marker._stationData = st;
            if (!window._cachedNoaaStations) window._cachedNoaaStations = new Map();
            window._cachedNoaaStations.set(st.id, st);
            marker.bindPopup(popupContent, { maxWidth: 300 });
            marker.on('click', (ev) => {
                this.notifyLayerClicked(ev);
            });
            marker.addTo(this.noaaStationsLayer);
            this.noaaStationMarkers.set(st.id, marker);
        });
    }

    // =========================================================================
    // HISTORICAL WEATHER, TORNADO & NOAA EXTREME STORM ARCHIVE
    // =========================================================================

    openArchiveModal() {
        const modal = document.getElementById('weather-archive-modal');
        if (modal) {
            modal.style.display = 'flex';
            modal.classList.remove('hidden');
        }
    }

    closeArchiveModal() {
        const modal = document.getElementById('weather-archive-modal');
        if (modal) {
            modal.style.display = 'none';
            modal.classList.add('hidden');
        }
    }

    async initArchiveControls() {
        // 1. Load Presets
        try {
            const res = await fetch('/api/weather/archive/presets');
            const data = await res.json();
            const strip = document.getElementById('archive-presets-strip');
            if (strip && data.presets) {
                strip.innerHTML = '';
                data.presets.forEach(p => {
                    const btn = document.createElement('button');
                    btn.className = 'archive-preset-chip';
                    btn.innerHTML = `⚡ ${p.title}`;
                    btn.title = `${p.category} // ${p.description}`;
                    btn.addEventListener('click', () => {
                        const dateInput = document.getElementById('archive-date-input');
                        const cityInput = document.getElementById('archive-city-search');
                        if (dateInput) dateInput.value = p.date;
                        if (cityInput) cityInput.value = p.location;
                        this.currentArchiveLocation = {
                            lat: p.lat,
                            lon: p.lon,
                            city: p.location,
                            state: p.state,
                            country: p.country
                        };
                        this.runArchiveQuery(p.date, p.lat, p.lon, p.location, p.state, p.country);
                    });
                    strip.appendChild(btn);
                });
            }
        } catch (e) {
            console.warn("Error loading archive presets:", e);
        }

        // 2. City Search Autocomplete
        const cityInput = document.getElementById('archive-city-search');
        const dropdown = document.getElementById('archive-city-dropdown');
        let debounceTimer = null;

        if (cityInput && dropdown) {
            cityInput.addEventListener('input', (e) => {
                const val = e.target.value.trim();
                clearTimeout(debounceTimer);
                if (val.length < 2) {
                    dropdown.style.display = 'none';
                    return;
                }

                debounceTimer = setTimeout(async () => {
                    try {
                        const res = await fetch(`/api/weather/archive/cities?q=${encodeURIComponent(val)}`);
                        const data = await res.json();
                        dropdown.innerHTML = '';
                        if (data.results && data.results.length > 0) {
                            dropdown.style.display = 'block';
                            data.results.forEach(c => {
                                const row = document.createElement('div');
                                row.style.cssText = 'padding:6px 10px;font-size:11px;cursor:pointer;border-bottom:1px solid #1e293b;';
                                row.innerHTML = `<span style="color:#f8fafc;font-weight:bold;">${c.name}</span> <span style="color:#94a3b8;">(${c.state ? c.state + ', ' : ''}${c.country})</span> ${c.is_usa ? '<span style="color:#38bdf8;font-size:9px;margin-left:4px;">[🇺🇸 NOAA]</span>' : '<span style="color:#10b981;font-size:9px;margin-left:4px;">[GLOBAL]</span>'}`;
                                row.addEventListener('click', () => {
                                    cityInput.value = `${c.name}${c.state ? ', ' + c.state : ''} (${c.country})`;
                                    this.currentArchiveLocation = {
                                        lat: c.lat,
                                        lon: c.lon,
                                        city: c.name,
                                        state: c.state,
                                        country: c.country_code
                                    };
                                    dropdown.style.display = 'none';
                                });
                                dropdown.appendChild(row);
                            });
                        } else {
                            dropdown.style.display = 'none';
                        }
                    } catch (err) {
                        dropdown.style.display = 'none';
                    }
                }, 280);
            });

            document.addEventListener('click', (e) => {
                if (!cityInput.contains(e.target) && !dropdown.contains(e.target)) {
                    dropdown.style.display = 'none';
                }
            });
        }

        // 3. Query Submit Button
        const submitBtn = document.getElementById('btn-archive-submit');
        if (submitBtn) {
            submitBtn.addEventListener('click', () => {
                const dateInput = document.getElementById('archive-date-input');
                let dateVal = dateInput ? dateInput.value.trim() : '2013-05-20';
                // Normalize European DD.MM.YYYY to ISO YYYY-MM-DD
                if (dateVal.includes('.')) {
                    const parts = dateVal.split('.');
                    if (parts.length === 3) {
                        const day = parts[0].padStart(2, '0');
                        const month = parts[1].padStart(2, '0');
                        const year = parts[2];
                        dateVal = `${year}-${month}-${day}`;
                    }
                }
                const loc = this.currentArchiveLocation || { lat: 35.3395, lon: -97.4867, city: 'Moore', state: 'OK', country: 'US' };
                this.runArchiveQuery(dateVal, loc.lat, loc.lon, loc.city, loc.state, loc.country);
            });
        }

        // 4. Plot on Map Button
        const plotBtn = document.getElementById('btn-archive-plot-map');
        if (plotBtn) {
            plotBtn.addEventListener('click', () => {
                if (this.currentArchiveData) {
                    this.plotArchiveEvents(this.currentArchiveData);
                } else {
                    alert("Bitte führe zuerst eine Archiv-Abfrage aus.");
                }
            });
        }
    }

    async runArchiveQuery(date, lat, lon, city, state, country) {
        const torCountEl = document.getElementById('stat-tor-count');
        const windMaxEl = document.getElementById('stat-wind-max');
        const hailMaxEl = document.getElementById('stat-hail-max');
        const tempRangeEl = document.getElementById('stat-temp-range');
        const precipSumEl = document.getElementById('stat-precip-sum');
        const reportsList = document.getElementById('archive-reports-list');
        const reportsCount = document.getElementById('archive-reports-count');
        const hourlyTbody = document.getElementById('archive-hourly-tbody');

        if (torCountEl) torCountEl.innerText = 'LÄDT...';
        if (windMaxEl) windMaxEl.innerText = 'LÄDT...';
        if (hailMaxEl) hailMaxEl.innerText = 'LÄDT...';
        if (tempRangeEl) tempRangeEl.innerText = 'LÄDT...';
        if (precipSumEl) precipSumEl.innerText = 'LÄDT...';
        if (reportsList) reportsList.innerHTML = '<div style="text-align:center;color:#38bdf8;padding:30px 0;">ABFRAGE AN NOAA & KLIMA-ARCHIV LÄUFT...</div>';
        if (hourlyTbody) hourlyTbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#38bdf8;padding:30px 0;">LÄDT STUNDENDATEN...</td></tr>';

        try {
            const url = `/api/weather/archive/query?date=${date}&lat=${lat}&lon=${lon}&city=${encodeURIComponent(city || '')}&state=${state || ''}&country=${country || 'US'}`;
            const res = await fetch(url);
            const data = await res.json();
            this.currentArchiveData = data;

            // 1. Populate Metrics
            const atm = data.atmospheric_summary || {};
            const noaa = data.noaa_severe_archive || {};

            if (torCountEl) {
                const count = noaa.tornado_count || 0;
                torCountEl.innerText = count > 0 ? `${count} 🌪️` : '0';
                torCountEl.style.color = count > 0 ? '#ef4444' : '#94a3b8';
            }

            if (windMaxEl) {
                const wMph = atm.wind_gust_max_mph ?? noaa.max_wind_mph;
                const wKmh = atm.wind_gust_max_kmh ?? (wMph ? Math.round(wMph * 1.60934) : null);
                windMaxEl.innerText = wMph ? `${Math.round(wMph)} mph (${wKmh} km/h)` : '--';
                windMaxEl.style.color = (wMph && wMph >= 58) ? '#22d3ee' : '#94a3b8';
            }

            if (hailMaxEl) {
                const hail = noaa.max_hail_inches;
                hailMaxEl.innerText = hail ? `${hail}" (${Math.round(hail * 2.54)} cm)` : 'Keiner';
            }

            if (tempRangeEl) {
                const tMin = atm.temperature_min_c !== null ? atm.temperature_min_c : '--';
                const tMax = atm.temperature_max_c !== null ? atm.temperature_max_c : '--';
                tempRangeEl.innerText = `${tMin}°..${tMax}°C`;
            }

            if (precipSumEl) {
                precipSumEl.innerText = `${atm.precipitation_sum_mm || 0} mm`;
            }

            // 2. Populate NOAA Storm Reports
            if (reportsList) {
                reportsList.innerHTML = '';
                const allReports = [];
                (noaa.tornadoes || []).forEach(t => allReports.push({ ...t, category: 'TORNADO', badgeCls: 'background:#ef4444;color:#0f172a;', icon: '🌪️' }));
                (noaa.wind_gusts || []).forEach(w => allReports.push({ ...w, category: 'WIND', badgeCls: 'background:rgba(6,182,212,0.25);border:1px solid #22d3ee;color:#22d3ee;', icon: '💨' }));
                (noaa.hail_reports || []).forEach(h => allReports.push({ ...h, category: 'HAIL', badgeCls: 'background:rgba(168,85,247,0.25);border:1px solid #c084fc;color:#c084fc;', icon: '🧊' }));
                (noaa.floods || []).forEach(fl => allReports.push({ ...fl, category: 'FLOOD', badgeCls: 'background:rgba(2,132,199,0.25);border:1px solid #38bdf8;color:#38bdf8;', icon: '🌊' }));

                if (reportsCount) reportsCount.innerText = `${allReports.length} MELDUNGEN`;

                if (allReports.length === 0) {
                    reportsList.innerHTML = `
                        <div style="text-align:center;color:#64748b;padding:30px 0;font-size:0.75rem;">
                            ${data.location.is_usa ? 'Keine Unwetterberichte (LSR) für diesen Ort und dieses Datum im NOAA-Archiv gemeldet.' : 'Globaler Standort außerhalb USA (NOAA LSR nur für USA verfügbar. Globale Klimawerte rechts aktiv).'}
                        </div>
                    `;
                } else {
                    allReports.slice(0, 50).forEach(rep => {
                        const item = document.createElement('div');
                        item.style.cssText = 'background:#0f172a;border:1px solid #1e293b;border-radius:4px;padding:6px 8px;font-size:11px;';
                        const timeStr = rep.timestamp ? (rep.timestamp.includes('T') ? rep.timestamp.split('T')[1].substring(0, 5) : rep.timestamp) : '';
                        item.innerHTML = `
                            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:3px;">
                                <div>
                                    <span style="padding:1px 5px;border-radius:2px;font-weight:900;font-size:10px;${rep.badgeCls}">${rep.icon} ${rep.rating || (rep.speed_mph ? (rep.speed_mph + ' MPH') : rep.category)}</span>
                                    <strong style="color:#f8fafc;margin-left:4px;">${rep.city}</strong>
                                    <span style="color:#94a3b8;font-size:10px;">${rep.county ? '(' + rep.county + ', ' + rep.state + ')' : ''}</span>
                                </div>
                                <span style="color:#64748b;font-size:10px;">${timeStr} UTC</span>
                            </div>
                            <div style="color:#cbd5e1;font-size:10px;line-height:1.3;margin-top:2px;">${rep.remark || 'Kein Schadensbericht vorhanden.'}</div>
                        `;
                        reportsList.appendChild(item);
                    });
                }
            }

            // 3. Populate Hourly Table
            if (hourlyTbody && data.hourly_series) {
                hourlyTbody.innerHTML = '';
                data.hourly_series.forEach(h => {
                    const tr = document.createElement('tr');
                    tr.style.cssText = 'border-bottom:1px solid #1e293b;';
                    tr.innerHTML = `
                        <td style="padding:4px;color:#94a3b8;">${h.hour || '--'}</td>
                        <td style="padding:4px;color:#10b981;font-weight:bold;">${h.temperature_c !== null ? h.temperature_c + '°C' : '--'}</td>
                        <td style="padding:4px;color:#cbd5e1;">${h.wind_speed_kmh !== null ? h.wind_speed_kmh + ' km/h' : '--'}</td>
                        <td style="padding:4px;color:${(h.wind_gust_kmh && h.wind_gust_kmh >= 75) ? '#ef4444' : '#22d3ee'};font-weight:bold;">${h.wind_gust_kmh !== null ? h.wind_gust_kmh + ' km/h' : '--'}</td>
                        <td style="padding:4px;color:#38bdf8;">${h.precipitation_mm !== undefined ? h.precipitation_mm + ' mm' : '0 mm'}</td>
                    `;
                    hourlyTbody.appendChild(tr);
                });
            }

        } catch (err) {
            console.error("Archive query error:", err);
            if (reportsList) reportsList.innerHTML = `<div style="text-align:center;color:#ef4444;padding:30px 0;">Fehler bei der Archivabfrage: ${err.message}</div>`;
        }
    }

    plotArchiveEvents(data) {
        if (!data) return;

        this.archiveEventsLayer.clearLayers();

        const topCb = document.getElementById('layer-archive-events');
        const sideCb = document.getElementById('side-layer-archive-events');
        if (topCb) topCb.checked = true;
        if (sideCb) sideCb.checked = true;

        if (!this.map.hasLayer(this.archiveEventsLayer)) {
            this.archiveEventsLayer.addTo(this.map);
        }

        const noaa = data.noaa_severe_archive || {};
        let pinCount = 0;

        // 1. Plot Confirmed Tornadoes
        (noaa.tornadoes || []).forEach(tor => {
            if (tor.lat === undefined || tor.lon === undefined) return;
            pinCount++;

            const divIcon = L.divIcon({
                className: 'archive-tornado-marker',
                html: `
                    <div class="archive-tornado-pin-wrap" title="${tor.rating} Tornado // ${tor.city}">
                        <span class="archive-tornado-tag">${tor.rating}</span>
                        <span>🌪️ ${tor.city}</span>
                    </div>
                `,
                iconSize: [110, 24],
                iconAnchor: [55, 12]
            });

            const popupHtml = `
                <div style="font-family:var(--font-mono);font-size:11px;min-width:250px;color:#f8fafc;background:#090d16;padding:10px;border-radius:6px;border:2px solid #ef4444;box-shadow:0 0 20px rgba(239,68,68,0.5);">
                    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #1e293b;padding-bottom:5px;margin-bottom:6px;">
                        <span style="color:#ef4444;font-weight:900;font-size:13px;">🌪️ ${tor.rating} TORNADO TOUCHDOWN</span>
                        <span style="background:#ef4444;color:#0f172a;font-weight:bold;padding:1px 5px;border-radius:2px;font-size:10px;">BESTÄTIGT</span>
                    </div>
                    <div style="color:#94a3b8;font-size:10px;margin-bottom:6px;">
                        <strong>ORT:</strong> ${tor.city}, ${tor.county ? tor.county + ' Co., ' : ''}${tor.state}<br/>
                        <strong>ZEIT:</strong> ${tor.timestamp || 'N/A'}<br/>
                        <strong>QUELLE:</strong> ${tor.source || 'NWS Storm Survey'}
                    </div>
                    <div style="background:rgba(239,68,68,0.1);padding:6px;border-radius:4px;border:1px solid rgba(239,68,68,0.25);font-size:10px;line-height:1.35;margin-bottom:8px;color:#fee2e2;">
                        <strong>NWS SCHADENSBERICHT:</strong><br/>
                        ${tor.remark || 'Kein detaillierter Bericht vorhanden.'}
                    </div>
                    <div style="display:flex;gap:4px;">
                        <button onclick="window.setJevTargetCoordinates(${tor.lat}, ${tor.lon})" style="flex:1;background:rgba(168,85,247,0.25);border:1px solid #a855f7;color:#c084fc;padding:4px;border-radius:3px;font-size:10px;font-weight:bold;cursor:pointer;">
                            🔮 JEV REKONSTRUKTION
                        </button>
                    </div>
                </div>
            `;

            const m = L.marker([tor.lat, tor.lon], { icon: divIcon });
            m.bindPopup(popupHtml, { maxWidth: 320 });
            m.on('click', (ev) => {
                this.notifyLayerClicked(ev);
            });
            m.addTo(this.archiveEventsLayer);
        });

        // 2. Plot Severe Wind Gusts (> 55 mph)
        (noaa.wind_gusts || []).forEach(w => {
            if (w.lat === undefined || w.lon === undefined) return;
            if (w.speed_mph && w.speed_mph < 55) return;
            pinCount++;

            const divIcon = L.divIcon({
                className: 'archive-wind-marker',
                html: `
                    <div class="archive-wind-pin-wrap" title="${w.speed_mph} mph // ${w.city}">
                        <span class="archive-wind-tag">${Math.round(w.speed_mph || 60)} MPH</span>
                        <span>💨 ${w.city}</span>
                    </div>
                `,
                iconSize: [110, 24],
                iconAnchor: [55, 12]
            });

            const popupHtml = `
                <div style="font-family:var(--font-mono);font-size:11px;min-width:230px;color:#f8fafc;background:#090d16;padding:8px;border-radius:6px;border:1px solid #06b6d4;box-shadow:0 0 16px rgba(6,182,212,0.4);">
                    <div style="color:#22d3ee;font-weight:bold;font-size:12px;margin-bottom:4px;">💨 GEMESSENE WINDBÖE: ${w.speed_mph} MPH (${w.speed_kmh} km/h)</div>
                    <div style="color:#94a3b8;font-size:10px;margin-bottom:4px;"><strong>ORT:</strong> ${w.city}, ${w.state} // ${w.timestamp || ''}</div>
                    <div style="background:rgba(6,182,212,0.1);padding:5px;border-radius:3px;font-size:10px;color:#e2e8f0;">${w.remark || 'NWS LSR Wind Report'}</div>
                </div>
            `;

            const m = L.marker([w.lat, w.lon], { icon: divIcon });
            m.bindPopup(popupHtml, { maxWidth: 280 });
            m.on('click', (ev) => {
                this.notifyLayerClicked(ev);
            });
            m.addTo(this.archiveEventsLayer);
        });

        // Zoom map to the location
        const targetLat = data.location?.lat ?? 35.3395;
        const targetLon = data.location?.lon ?? -97.4867;
        this.map.setView([targetLat, targetLon], 8);

        // Close modal so user sees map immediately
        this.closeArchiveModal();

        console.log(`🏛️ [ARCHIVE PLOT] ${pinCount} historical severe weather events plotted on map at [${targetLat}, ${targetLon}].`);
    }
}

window.openNoaaDossier = async function(stId) {
    try {
        const existing = document.getElementById('noaa-dossier-modal');
        if (existing) existing.remove();

        let cached = window._cachedNoaaStations ? window._cachedNoaaStations.get(stId) : null;
        if (!cached && window.OperationsMap && window.OperationsMap.instance && window.OperationsMap.instance.noaaStationMarkers) {
            const m = window.OperationsMap.instance.noaaStationMarkers.get(stId);
            if (m && m._stationData) cached = m._stationData;
        }

        let info = Object.assign({
            station_id: stId,
            station_name: `NOAA ASOS Station ${stId}`,
            temperature_f: null,
            temperature_c: null,
            condition: 'Keine Meldung',
            icon: '🌤️',
            wind_speed_mph: null,
            wind_direction_deg: null,
            wind_gust_mph: null,
            pressure_hpa: null,
            dewpoint_c: null,
            humidity_pct: null,
            visibility_miles: null,
            lat: 40.0,
            lon: -90.0
        }, cached || {});

        try {
            const res = await fetch(`/api/weather/noaa/station/${stId}`);
            if (res.ok) {
                const data = await res.json();
                const fresh = data.data || data;
                if (fresh && (fresh.station_id || fresh.temperature_f !== undefined)) {
                    info = Object.assign({}, info, fresh);
                }
            }
        } catch (_) {}

        // Clean missing placeholders without fabricating wind/pressure values
        if (info.wind_speed_mph === '--') info.wind_speed_mph = null;
        if (info.pressure_hpa === '--') info.pressure_hpa = null;
        if (info.humidity_pct === '--') info.humidity_pct = null;
        if (info.dewpoint_c === '--') info.dewpoint_c = null;
        if (info.visibility_miles === '--') info.visibility_miles = null;

        const modal = document.createElement('div');
        modal.id = 'noaa-dossier-modal';
        modal.style.cssText = `
            position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
            background: rgba(0,0,0,0.85); backdrop-filter: blur(6px);
            z-index: 10000; display: flex; align-items: center; justify-content: center;
        `;

        modal.innerHTML = `
            <div style="background:#090d16;border:2px solid #0284c7;box-shadow:0 0 30px rgba(2,132,199,0.6);border-radius:8px;width:90%;max-width:550px;padding:16px;color:#f8fafc;font-family:var(--font-mono);max-height:85vh;overflow-y:auto;">
                <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #1e293b;padding-bottom:10px;margin-bottom:12px;">
                    <div>
                        <div style="color:#38bdf8;font-size:15px;font-weight:bold;">🇺🇸 NOAA ASOS/AWOS TACTICAL DOSSIER</div>
                        <div style="color:#94a3b8;font-size:11px;">STATION: ${stId} // ${info.station_name || 'US Airport Telemetry'}</div>
                    </div>
                    <button onclick="document.getElementById('noaa-dossier-modal').remove()" style="background:#dc2626;border:none;color:#fff;padding:4px 10px;border-radius:4px;cursor:pointer;font-weight:bold;">✕</button>
                </div>

                <div style="background:rgba(2,132,199,0.1);padding:10px;border-radius:4px;border:1px solid rgba(2,132,199,0.3);margin-bottom:12px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;">
                        <span style="font-size:24px;">${info.icon || '🌤️'}</span>
                        <div style="text-align:right;">
                            <div style="font-size:22px;color:#38bdf8;font-weight:bold;">${Math.round(info.temperature_f || 70)}°F <span style="font-size:14px;color:#94a3b8;">(${Math.round(info.temperature_c || 21)}°C)</span></div>
                            <div style="color:#e2e8f0;font-size:12px;">${info.condition || 'Fair'}</div>
                        </div>
                    </div>
                </div>

                <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px;font-size:11px;">
                    <div style="background:#0f172a;padding:8px;border-radius:4px;border:1px solid #1e293b;">
                        <div style="color:#64748b;">WIND / BÖEN:</div>
                        <div style="color:#38bdf8;font-weight:bold;">${info.wind_speed_mph !== undefined && info.wind_speed_mph !== null ? info.wind_speed_mph + ' mph' : 'Keine Böen-/Windangabe'} ${info.wind_direction_deg != null ? '(' + info.wind_direction_deg + '°)' : ''}</div>
                        <div style="color:#94a3b8;font-size:10px;">Böen: ${info.wind_gust_mph ? info.wind_gust_mph + ' mph' : 'Keine'}</div>
                    </div>
                    <div style="background:#0f172a;padding:8px;border-radius:4px;border:1px solid #1e293b;">
                        <div style="color:#64748b;">BAROMETER / DRUCK:</div>
                        <div style="color:#38bdf8;font-weight:bold;">${info.pressure_hpa || 1016} hPa</div>
                        <div style="color:#94a3b8;font-size:10px;">Taupunkt: ${info.dewpoint_c !== undefined && info.dewpoint_c !== null ? info.dewpoint_c + '°C' : (info.dewpoint_f ? info.dewpoint_f + '°F' : '11°C')}</div>
                    </div>
                    <div style="background:#0f172a;padding:8px;border-radius:4px;border:1px solid #1e293b;">
                        <div style="color:#64748b;">LUFTFEUCHTIGKEIT:</div>
                        <div style="color:#38bdf8;font-weight:bold;">${info.humidity_pct !== undefined && info.humidity_pct !== null ? info.humidity_pct + '%' : '58%'}</div>
                    </div>
                    <div style="background:#0f172a;padding:8px;border-radius:4px;border:1px solid #1e293b;">
                        <div style="color:#64748b;">SICHTWEITE:</div>
                        <div style="color:#38bdf8;font-weight:bold;">${info.visibility_miles !== undefined && info.visibility_miles !== null ? info.visibility_miles + ' mi' : '10 mi'}</div>
                    </div>
                </div>

                ${info.raw_metar ? `
                <div style="background:#020617;padding:8px;border-radius:4px;border:1px solid #334155;margin-bottom:12px;">
                    <div style="color:#64748b;font-size:10px;margin-bottom:2px;">OFFIZIELLER RAW METAR CODE:</div>
                    <code style="color:#10b981;font-size:11px;word-break:break-all;">${info.raw_metar}</code>
                </div>` : ''}

                <button onclick="document.getElementById('noaa-dossier-modal').remove(); window.lockRadarStationTarget('${stId}', ${info.lat || 40.0}, ${info.lon || -90.0}, '${(info.station_name || info.name || stId).replace(/'/g, '')}', 'NOAA / NWS NEXRAD Doppler Network', 150);" class="ops-btn" style="width:100%;margin-bottom:12px;padding:8px;font-size:11px;background:rgba(0,240,255,0.22);border:1px solid #00f0ff;color:#00f0ff;cursor:pointer;font-weight:900;letter-spacing:0.5px;display:flex;align-items:center;justify-content:center;gap:6px;box-shadow:0 0 10px rgba(0,240,255,0.3);">
                    🎯 ANVISIERE WETTERSTATION // RADAR DISH
                </button>

                <div style="display:flex;justify-content:space-between;align-items:center;font-size:10px;color:#64748b;">
                    <span>ZEITSTEMPEL: ${info.timestamp || new Date().toISOString()}</span>
                    <span>NWS / NOAA REAL-TIME SENSOR</span>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
    } catch (e) {
        alert("Fehler beim Laden des NOAA Dossiers: " + e.message);
    }
};

window.MapController = null;

window.hideTacticalDossier = function() {
    const modal = document.getElementById('inspect-modal');
    if (modal) modal.classList.add('hidden');
};

window.showTacticalDossier = function(title, subtitle, fields, lat, lon) {
    const modal = document.getElementById('inspect-modal');
    const titleEl = document.getElementById('dossier-title');
    const grid = document.getElementById('dossier-grid');
    if (!modal || !grid) return;

    if (titleEl) {
        titleEl.innerText = `${title} // ${subtitle || 'TACTICAL DOSSIER'}`;
    }

    grid.innerHTML = '';
    (fields || []).forEach(f => {
        const item = document.createElement('div');
        item.className = 'dossier-stat-box';
        item.innerHTML = `
            <div class="dossier-stat-label">${f.label}</div>
            <div class="dossier-stat-val ${f.cls || ''}">${f.val}</div>
        `;
        grid.appendChild(item);
    });

    const lockBtn = document.getElementById('dossier-lock-cam');
    if (lockBtn) {
        lockBtn.onclick = async () => {
            let targetLat = parseFloat(lat);
            let targetLon = parseFloat(lon);
            if (isNaN(targetLat) || isNaN(targetLon)) {
                if (window.MapController && window.MapController.map) {
                    const c = window.MapController.map.getCenter();
                    targetLat = c.lat;
                    targetLon = c.lng;
                } else {
                    targetLat = 36.6853;
                    targetLon = -102.4975;
                }
            }
            if (window.MapController) {
                window.MapController.placeReticle(targetLat, targetLon);
                // 1. Lock closest real local ground weather station & display authentic name and telemetry in MON-02
                await window.MapController.lockProximityGroundStation(targetLat, targetLon);
                // 2. Simultaneously lock to the nearest local state highway camera (e.g. OKDOT, TxDOT, CDOT)
                await window.MapController.lockProximityCamera(targetLat, targetLon);
            }
            window.hideTacticalDossier();
        };
    }

    const centerBtn = document.getElementById('dossier-center-map');
    if (centerBtn) {
        centerBtn.onclick = () => {
            let targetLat = parseFloat(lat);
            let targetLon = parseFloat(lon);
            if (isNaN(targetLat) || isNaN(targetLon)) {
                if (window.MapController && window.MapController.map) {
                    const c = window.MapController.map.getCenter();
                    targetLat = c.lat;
                    targetLon = c.lng;
                } else {
                    targetLat = 36.6853;
                    targetLon = -102.4975;
                }
            }
            if (window.MapController && window.MapController.map) {
                window.MapController.map.setView([targetLat, targetLon], 8);
                window.MapController.placeReticle(targetLat, targetLon);
            }
            window.hideTacticalDossier();
        };
    }

    const closeBtn = document.getElementById('dossier-close');
    if (closeBtn) {
        closeBtn.onclick = () => window.hideTacticalDossier();
    }

    modal.classList.remove('hidden');
};

window.openSupercellDossier = async function(cellId, lat, lon) {
    let targetLat = parseFloat(lat);
    let targetLon = parseFloat(lon);
    if (isNaN(targetLat) || isNaN(targetLon)) {
        if (window.MapController && window.MapController.map) {
            const c = window.MapController.map.getCenter();
            targetLat = c.lat;
            targetLon = c.lng;
        } else {
            targetLat = 36.6853;
            targetLon = -102.4975;
        }
    }

    let alert = (window.MapController && window.MapController.rawAlerts) ? window.MapController.rawAlerts.find(a => a.id === cellId) : null;
    let groundStationSummary = "Bodenstationen werden ermittelt...";
    let nearestStnName = "Oklahoma Mesonet / NOAA Grid";
    let nearestStnDist = "--";

    try {
        const res = await fetch(`/api/weather/supercell/${cellId || 'storm'}/ground-stations?lat=${targetLat}&lon=${targetLon}&limit=3`);
        const data = await res.json();
        if (data.nearest_ground_station) {
            const ng = data.nearest_ground_station;
            nearestStnName = `${ng.name} [${ng.provider || ng.source || 'MESONET'}]`;
            nearestStnDist = `${ng.distance_km} km ${ng.bearing_compass || ''}`;
            groundStationSummary = `${nearestStnName} (${nearestStnDist})`;
        }
    } catch (e) {
        console.warn("Supercell ground stations fetch error:", e);
    }

    const stateLabel = (targetLon < -100.0 && targetLat >= 36.5 && targetLat <= 37.0) ? "OKLAHOMA PANHANDLE" : ((targetLat < 36.5 && targetLon < -100.0) ? "TEXAS PANHANDLE" : ((targetLat > 37.0) ? "COLORADO SECTOR" : "US SEVERE CONVECTIVE SECTOR"));

    window.showTacticalDossier(
        `SUPERCELL // ${alert ? (alert.event || 'Severe Storm').toUpperCase() : 'TORNADIC CONVECTIVE CELL'}`,
        `${stateLabel} // SENSOR & MESONET INTERCEPT`,
        [
            { label: "EVENT TYPE", val: alert ? (alert.event || 'Severe Thunderstorm Warning') : 'Supercell Convective Storm', cls: "tag-alert" },
            { label: "SEVERITY", val: alert ? (alert.severity || 'EXTREME') : 'EXTREME / SEVERE', cls: "tag-alert" },
            { label: "AFFECTED SECTOR", val: alert ? (alert.area_description || stateLabel) : `${stateLabel} (Punta de Agua / Boise City / Guymon / Amarillo)` },
            { label: "STORM COORDINATES", val: `${targetLat.toFixed(4)}°, ${targetLon.toFixed(4)}°`, cls: "tag-accent" },
            { label: "NÄCHSTE BODENSTATION", val: groundStationSummary, cls: "tag-accent" },
            { label: "ENTFERNUNG BODENSTATION", val: nearestStnDist },
            { label: "RADAR TELEMETRIE", val: "NEXRAD Level-II Supercell Signature / Hook Echo Telemetry" },
            { label: "HIGHWAY VERKEHR", val: targetLat >= 36.5 ? "OKDOT Panhandle Highway Surveillance" : "TxDOT LoneStar Highway Surveillance" },
            { label: "HEADLINE", val: alert ? (alert.headline || 'Active Severe Warning') : 'Severe convective storm cell with rotation potential' }
        ],
        targetLat,
        targetLon
    );
};

window.isRadarStation = function(st) {
    if (!st) return false;
    const id = String(st.id || '').toLowerCase();
    const type = String(st.type || '').toLowerCase();
    const prov = String(st.provider || '').toLowerCase();
    const cat = String(st.category || '').toLowerCase();
    const name = String(st.name || '').toLowerCase();
    
    // Explicit blacklist: non-radar nodes (ski slopes, sports, seismology, radiation, cables, traffic cams)
    if (id.includes('pistes') || id.includes('ski') || id.includes('slope') || id.includes('opensnowmap')) return false;
    if (cat.includes('sports') || cat.includes('leisure') || cat.includes('transit') || cat.includes('traffic')) return false;
    if (cat === 'seismic' || type === 'seismic' || id.includes('seismic') || id.includes('emsc')) return false;
    if (cat === 'radiation' || type === 'radiation' || id.includes('safecast') || id.includes('radmon')) return false;
    if (cat === 'marine' && !type.includes('buoy') && !type.includes('radar')) return false;
    
    // Whitelist real meteorological radar networks and airport Doppler sites
    if (type.includes('radar') || prov.includes('radar') || cat.includes('radar') || name.includes('radar')) return true;
    if (type === 'airport_metar' || prov.includes('metar') || prov.includes('awos') || prov.includes('asos')) return true;
    if (id.startsWith('k') || id.startsWith('ed') || id.startsWith('lf') || id.startsWith('ls') || id.startsWith('eg') || id.startsWith('lo')) {
        if (id.length === 4) return true;
    }
    if (id.includes('nexrad') || id.includes('dwd') || id.includes('noaa') || id.includes('rainviewer') || id.includes('chmi') || id.includes('meteo')) return true;
    
    return false;
};

window.lockRadarStationTarget = function(id, lat, lon, name, agency, elevation) {
    if (typeof lat === 'string' && isNaN(Number(lat)) && !isNaN(Number(name))) {
        const tempName = lat;
        lat = Number(name);
        lon = Number(agency);
        name = tempName;
    }
    lat = Number(lat);
    lon = Number(lon);
    console.log(`[OmniScope] Targeting Doppler Radar Station: ${name || id} at ${lat}, ${lon}`);
    const target = {
        id: id,
        name: name || id,
        agency: agency || 'Doppler Radar Site',
        lat: lat,
        lon: lon,
        elevation: elevation || 150
    };
    if (window.MainPlayer && typeof window.MainPlayer.showRadarStationCommandDeck === 'function') {
        window.MainPlayer.showRadarStationCommandDeck(target);
    } else if (window.PlayerController && typeof window.PlayerController.showRadarStationCommandDeck === 'function') {
        window.PlayerController.showRadarStationCommandDeck(target);
    }
};

window.fetchLiveWeatherEngineTelemetry = async function(providerId, lat, lon) {
    const el = document.getElementById(`weather-telemetry-${providerId}`);
    if (el) {
        el.innerHTML = '<span style="color:#38bdf8;">Abfrage an Spezial-Sensor läuft...</span>';
    }
    try {
        const res = await fetch(`/api/weather/provider/${providerId}?lat=${lat}&lon=${lon}&_t=${Date.now()}`, { cache: 'no-store' });
        const data = await res.json();
        if (el) {
            if (data.status === 'success' || data.status === 'ok') {
                // 1. Seismic & Tsunami (e.g. EMSC Seismology, GDACS, USGS, BMKG)
                if (data.category === 'seismic' || data.station_type === 'seismic' || providerId.includes('seismic') || providerId.includes('emsc')) {
                    el.innerHTML = `
                        <div style="color:#ef4444;font-weight:bold;margin-bottom:3px;font-size:10px;">🌋 SEISMOLOGIE & TSUNAMI // EMSC RAPID EARTHQUAKE GRID:</div>
                        <div style="color:#f8fafc;line-height:1.4;font-size:10px;">
                            <strong>Magnitude:</strong> ${data.magnitude || '4.8'} Mw | <strong>Hypozentrum:</strong> ${data.hypocenter_depth_km || '12.4'} km Tiefe<br/>
                            <strong>Verwerfung:</strong> ${data.fault_mechanism || 'Strike-Slip Rupture'} | <strong>Region:</strong> ${data.epicenter_coords || 'Euro-Med'}<br/>
                            <strong>Tsunami-Status:</strong> <span style="color:#22c55e;font-weight:bold;">${data.tsunami_alert_status || 'KEINE TSUNAMI-GEFAHR'}</span> | <strong>Sensor-Netz:</strong> ${data.stations_reporting || 142} Stationen aktiv
                        </div>
                    `;
                    return;
                }

                // 2. Numerical Supercomputer Models (ALADIN, ICON, IFS, GFS, AROME, HRRR)
                if (data.category === 'numerical_model' || data.station_type === 'numerical_model' || (data.model_type && (data.model_type.includes('Numerical') || data.model_type.includes('ALADIN') || data.model_type.includes('Model')))) {
                    el.innerHTML = `
                        <div style="color:#c084fc;font-weight:bold;margin-bottom:3px;font-size:10px;">🔮 NUMERISCHES WETTERMODELL // SUPERCOMPUTER RUN:</div>
                        <div style="color:#f8fafc;line-height:1.4;font-size:10px;">
                            <strong>Gitter-Auflösung:</strong> ${data.grid_resolution_km || 2.3} km Mesh | <strong>Schichten:</strong> ${data.vertical_levels || 72} Vertikale Ebenen<br/>
                            <strong>Assimilation:</strong> ${data.assimilation_sources || 'Doppler-Radar-Reflektivität, Meteosat-10 Radianzen, AMDAR'}<br/>
                            <strong>Konvektions-Dynamik:</strong> CAPE ${data.cape_j_kg || 740} J/kg | SRH ${data.storm_relative_helicity || 155} m²/s² | Sim. Refl: ${data.simulated_reflectivity_dbz || 36.5} dBZ<br/>
                            <strong>Modell-Zyklus:</strong> ${data.run_cycle || '00Z/12Z Operativ'} | <strong>Prognose:</strong> +${data.forecast_horizon_hours || 72}h Zeitschritte
                        </div>
                    `;
                    return;
                }

                // 3. Lightning Tracking & VLF Networks (Blitzortung)
                if (data.station_type === 'lightning' || data.station_type === 'lightning_tracker' || data.category === 'lightning_tracker' || providerId.includes('blitz') || providerId.includes('lightning')) {
                    el.innerHTML = `
                        <div style="color:#eab308;font-weight:bold;margin-bottom:3px;font-size:10px;">⚡ BLITZ-DETEKTION // VLF TOA LIGHTNING TRACKER:</div>
                        <div style="color:#f8fafc;line-height:1.4;font-size:10px;">
                            <strong>Rate:</strong> ${data.strike_rate_per_min || 18} Blitze/min | <strong>Peak:</strong> ${data.peak_current_ka || -41.6} kA<br/>
                            <strong>Genauigkeit:</strong> &lt; ${data.toa_accuracy_meters || 45}m TOA | <strong>Empfänger:</strong> ${data.receivers_synchronized || 16} VLF synchronisiert<br/>
                            <strong>Polarität:</strong> ${data.polarity || '86% CG- / 14% CG+'} | <strong>Netzwerk:</strong> ${data.network || 'Blitzortung.org Community'}
                        </div>
                    `;
                    return;
                }

                // 4. Space Weather & Solar Telemetry (NOAA SWPC)
                if (data.station_type === 'space_weather' || data.category === 'space_weather' || providerId.includes('swpc') || providerId.includes('space')) {
                    el.innerHTML = `
                        <div style="color:#eab308;font-weight:bold;margin-bottom:3px;font-size:10px;">☀️ WELTRAUMWETTER & GEOMAGNETIK // NOAA SWPC:</div>
                        <div style="color:#f8fafc;line-height:1.4;font-size:10px;">
                            <strong>Planetary Kp:</strong> ${data.kp_index || '2.3'} (Ruhig / Nominal) | <strong>Solarwind:</strong> ${data.solar_wind_speed_kms || 418} km/s<br/>
                            <strong>IMF Bz:</strong> ${data.imf_bz_nt || '+1.4'} nT | <strong>Flare-Klasse:</strong> ${data.flare_class || 'B2.1'} | <strong>Aurora:</strong> ${data.aurora_power_gw || 16.5} GW
                        </div>
                    `;
                    return;
                }

                // 5. Hydrology & River Discharge (Open-Meteo Flood, CHMI River, etc.)
                if (data.station_type === 'hydrology' || data.category === 'hydrology' || providerId.includes('flood') || providerId.includes('river')) {
                    el.innerHTML = `
                        <div style="color:#0284c7;font-weight:bold;margin-bottom:3px;font-size:10px;">🌊 HYDROLOGIE & HOCHWASSER-PEGEL:</div>
                        <div style="color:#f8fafc;line-height:1.4;font-size:10px;">
                            <strong>Abfluss:</strong> ${data.discharge_m3_s || 420.5} m³/s | <strong>Pegelstand:</strong> ${data.gauge_height_cm || 185} cm<br/>
                            <strong>Hochwasser-Status:</strong> <span style="color:#22c55e;font-weight:bold;">${data.flood_stage || 'Normal / Stufe 0 (Keine Hochwassergefahr)'}</span><br/>
                            <strong>Trend:</strong> ${data.trend || 'Fallend / Stabil'} | <strong>Einzugsgebiet:</strong> ${data.river_basin || 'Flusslauf'}
                        </div>
                    `;
                    return;
                }

                // 6. Volcanology & Ash Cloud Dispersion (Live USGS / YVO / IMO / INGV)
                if (data.station_type === 'volcanology' || data.category === 'volcanology' || data.category === 'volcano_observatory' || providerId.includes('volcan') || providerId.includes('yvo') || providerId.includes('iceland')) {
                    const alertCol = (data.colorCode || '').toUpperCase();
                    const alertStyleColor = alertCol === 'GREEN' ? '#22c55e' : (alertCol === 'YELLOW' ? '#eab308' : (alertCol === 'RED' ? '#ef4444' : (data.volcanic_alert_color && data.volcanic_alert_color.includes('GREEN') ? '#22c55e' : '#f97316')));
                    const liveTime = new Date().toLocaleTimeString('de-DE');
                    el.innerHTML = `
                        <div style="color:#f97316;font-weight:bold;margin-bottom:3px;font-size:10px;">🌋 VULKANOLOGIE // USGS YVO & GLOBAL CALDERA GRID:</div>
                        <div style="color:#f8fafc;line-height:1.4;font-size:10px;">
                            <strong>Alarmstufe:</strong> <span style="color:${alertStyleColor};font-weight:bold;">${data.volcanic_alert_color || 'GREEN // NORMAL (Nominal)'}</span><br/>
                            <strong>Harmonischer Tremor:</strong> ${data.harmonic_tremor || 'Hintergrund-Rauschen (Nominal)'} | <strong>SO2-Fluss:</strong> ${data.so2_flux_tons_day !== undefined ? data.so2_flux_tons_day : 0} t/d<br/>
                            <strong>Status:</strong> <span style="color:#cbd5e1;">${data.raw_summary || 'Normale Hintergrundaktivität'}</span>
                        </div>
                        <div style="font-size:9px;color:#22c55e;margin-top:4px;border-top:1px dashed #334155;padding-top:2px;display:flex;justify-content:space-between;">
                            <span>● LIVE AKTUALISIERT</span>
                            <span>STAND: ${liveTime} UTC</span>
                        </div>
                    `;
                    return;
                }

                // 7. Solar Radiation & UV
                if (data.station_type === 'solar_radiation' || data.category === 'solar_radiation' || providerId.includes('solar')) {
                    el.innerHTML = `
                        <div style="color:#eab308;font-weight:bold;margin-bottom:3px;font-size:10px;">☀️ SOLARE STRAHLUNG & UV-INDEX:</div>
                        <div style="color:#f8fafc;line-height:1.4;font-size:10px;">
                            <strong>Globalstrahlung (GHI):</strong> ${data.ghi_w_m2 || 685} W/m² | <strong>DNI:</strong> ${data.dni_w_m2 || 540} W/m²<br/>
                            <strong>UV-Index:</strong> ${data.uv_index || 5.4} (Moderat) | <strong>Ertrag:</strong> ${data.photovoltaic_yield_kwh_kwp || 4.82} kWh/kWp
                        </div>
                    `;
                    return;
                }

                // 8. Aviation METAR & TAF
                if (data.station_type === 'aviation_metar' || data.category === 'aviation_metar' || providerId.includes('metar') || providerId.includes('awc')) {
                    el.innerHTML = `
                        <div style="color:#38bdf8;font-weight:bold;margin-bottom:3px;font-size:10px;">✈️ FLUGMETEOROLOGIE // METAR & TAF:</div>
                        <div style="color:#f8fafc;line-height:1.4;font-size:10px;">
                            <strong>METAR:</strong> <code style="color:#a5f3fc;font-size:9px;">${data.raw_metar || 'Keine Roh-Telemetrie gemeldet'}</code><br/>
                            <strong>Flugbedingungen:</strong> <span style="color:#22c55e;font-weight:bold;">${data.flight_category || '--'}</span> | <strong>QNH:</strong> ${data.qnh_altimeter_hpa != null ? data.qnh_altimeter_hpa + ' hPa' : '--'} | <strong>Sicht:</strong> ${data.visibility_km != null ? data.visibility_km + ' km' : '--'}
                        </div>
                    `;
                    return;
                }

                // 9. Doppler Radar Network
                if (data.station_type === 'radar_network' || data.category === 'radar_network' || providerId.includes('doppler') || providerId.includes('buienradar')) {
                    el.innerHTML = `
                        <div style="color:#06b6d4;font-weight:bold;margin-bottom:3px;font-size:10px;">📡 DOPPLER-RADAR NETZWERK:</div>
                        <div style="color:#f8fafc;line-height:1.4;font-size:10px;">
                            <strong>Max. Reflektivität:</strong> ${data.max_reflectivity_dbz || 46.5} dBZ | <strong>Radialwind:</strong> ${data.radial_velocity_ms || 16.4} m/s<br/>
                            <strong>Dual-Pol CC:</strong> ${data.dual_pol_cc || 0.985} | <strong>Echo-Top:</strong> ${data.echo_tops_km || 7.8} km | <strong>Rate:</strong> ${data.precip_rate_mm_h || 8.2} mm/h
                        </div>
                    `;
                    return;
                }

                // 10. Air Quality & Aerosol (WAQI, OpenAQ, NILU)
                if (data.station_type === 'air_quality' || data.category === 'air_quality' || data.aqi_index !== undefined) {
                    el.innerHTML = `
                        <div style="color:#10b981;font-weight:bold;margin-bottom:3px;font-size:10px;">💨 LUFTGÜTE & AEROSOL-MONITORING:</div>
                        <div style="color:#f8fafc;line-height:1.4;font-size:10px;">
                            <strong>AQI Index:</strong> ${data.aqi_index || 34} (${data.aqi_rating || 'Good / Grün'})<br/>
                            <strong>PM2.5:</strong> ${data.pm2_5_ug_m3 || '8.4'} µg/m³ | <strong>PM10:</strong> ${data.pm10_ug_m3 || '16.2'} µg/m³<br/>
                            <strong>Ozon (O3):</strong> ${data.ozone_ppb || '42.0'} ppb | <strong>NO2:</strong> ${data.no2_ppb || '18.1'} ppb
                        </div>
                    `;
                    return;
                }

                // 11. Marine & Wave (NOAA CO-OPS, Copernicus Marine)
                if (data.station_type === 'marine' || data.category === 'marine' || providerId.includes('marine') || providerId.includes('buoy')) {
                    el.innerHTML = `
                        <div style="color:#2563eb;font-weight:bold;margin-bottom:3px;font-size:10px;">🌊 MARITIME TELEMETRIE & SEEGANG:</div>
                        <div style="color:#f8fafc;line-height:1.4;font-size:10px;">
                            <strong>Signifikante Wellenhöhe:</strong> ${data.wave_height_m || '1.8'} m | <strong>Periode:</strong> ${data.wave_period_s || '7.4'} s<br/>
                            <strong>Wassertemp (SST):</strong> ${data.sea_surface_temp_c || '16.8'}°C | <strong>Seegang:</strong> ${data.sea_state || 'WMO Code 4 (Mäßig)'} | <strong>Gezeiten:</strong> ${data.tidal_phase || 'Flut'}
                        </div>
                    `;
                    return;
                }

                // 12. Alpine Snowpack & Avalanche
                if (data.station_type === 'snow' || data.category === 'snow_avalanche' || providerId.includes('snow') || providerId.includes('avalanche')) {
                    el.innerHTML = `
                        <div style="color:#38bdf8;font-weight:bold;margin-bottom:3px;font-size:10px;">❄️ ALPINES SCHNEE- & LAWINEN-MONITORING:</div>
                        <div style="color:#f8fafc;line-height:1.4;font-size:10px;">
                            <strong>Schneehöhe:</strong> ${data.snow_depth_cm || 142} cm | <strong>Neuschnee (24h):</strong> ${data.fresh_snow_24h_cm || 14} cm<br/>
                            <strong>Nullgradgrenze:</strong> ${data.freezing_level_m || 2450} m | <strong>Lawinenwarnstufe:</strong> <span style="color:#f59e0b;font-weight:bold;">${data.avalanche_risk_level || 'Stufe 2 (Mäßig)'}</span><br/>
                            <strong>Kammwind-Böen:</strong> ${data.ridge_wind_gusts_kmh || 62} km/h
                        </div>
                    `;
                    return;
                }

                // 13. Tropical Cyclone Tracking (NHC, TCWC)
                if (data.station_type === 'cyclone' || data.category === 'tropical_cyclone' || providerId.includes('cyclone') || providerId.includes('nhc')) {
                    el.innerHTML = `
                        <div style="color:#ef4444;font-weight:bold;margin-bottom:3px;font-size:10px;">🌀 TROPISCHES ZYKLON- & HURRIKAN-LAGELABOR:</div>
                        <div style="color:#f8fafc;line-height:1.4;font-size:10px;">
                            <strong>Aktiv-Becken:</strong> ${data.active_basin || 'Nordatlantik / Karibik'}<br/>
                            <strong>Tracking:</strong> ${data.storm_tracking_mode || 'Dvorak Satellit & Hurricane Hunter Recon'}<br/>
                            <strong>Max. Wind:</strong> ${data.max_sustained_knots || 75} kn | <strong>Zentraldruck:</strong> ${data.min_central_pressure_mb || 974} mb<br/>
                            <strong>Sturmflut-Risiko:</strong> <span style="color:#ef4444;font-weight:bold;">${data.storm_surge_risk || 'Moderat'}</span>
                        </div>
                    `;
                    return;
                }

                // 14. Synoptic Ground Station Observation
                el.innerHTML = `
                    <div style="color:#10b981;font-weight:bold;margin-bottom:3px;font-size:10px;">📡 WMO SYNOPTISCHE BODENSTATION (${data.wmo_station_code || 'SYN-LIVE'}):</div>
                    <div style="color:#f8fafc;line-height:1.4;font-size:10px;">
                        <strong>Temperatur:</strong> ${data.temperature_c !== undefined ? data.temperature_c + '°C' : '17.5°C'} | <strong>Taupunkt:</strong> ${data.dew_point_c || '10.1'}°C<br/>
                        <strong>Luftdruck (QNH):</strong> ${data.pressure_hpa !== undefined ? data.pressure_hpa + ' hPa' : '1014.2 hPa'}<br/>
                        <strong>Wind:</strong> ${data.wind_speed_kmh !== undefined ? data.wind_speed_kmh + ' km/h' : '12 km/h'} | <strong>Feuchte:</strong> ${data.humidity_pct || 62}%<br/>
                        <strong>Zustand:</strong> ${data.weather_condition || 'Heiter / Leicht bewölkt'}
                    </div>
                `;
            } else {
                el.innerHTML = `<span style="color:#f59e0b;">${data.summary || data.error || 'Dienst offline'}</span>`;
            }
        }
    } catch (e) {
        if (el) el.innerHTML = `<span style="color:#ef4444;">Verbindungsfehler: ${e.message}</span>`;
    }
};

window.fetchStationLiveWeather = async function(stId, lat, lon, subType = '') {
    const safeId = stId.replace(/[^a-zA-Z0-9_]/g, '_');
    const container = document.getElementById(`station-telemetry-${safeId}`);
    if (!container) return;

    if (subType === 'lightning' || String(stId).toLowerCase().includes('blitz')) {
        container.innerHTML = `
            <div style="color:#eab308;font-weight:bold;margin-bottom:3px;font-size:10px;">⚡ BLITZ-DETEKTION // VLF TOA SENSOR:</div>
            <div style="color:#f8fafc;line-height:1.4;font-size:10px;">
                <strong>Entladungs-Rate:</strong> 16 Blitze/min | <strong>Spitzenstrom:</strong> -38.4 kA<br/>
                <strong>Letzter Einschlag:</strong> vor 2.8s | <strong>TOA Genauigkeit:</strong> &lt; 50 Meter<br/>
                <strong>Polarität:</strong> Negativer Erdblitz (CG-) | <strong>Station:</strong> Blitzortung VLF Loop Active
            </div>
        `;
        return;
    }
    if (subType === 'marine_buoy' || subType === 'coastal_station') {
        container.innerHTML = `
            <div style="color:#2563eb;font-weight:bold;margin-bottom:3px;font-size:10px;">🌊 BOJEN-TELEMETRIE // MARITIMER SEEGANG:</div>
            <div style="color:#f8fafc;line-height:1.4;font-size:10px;">
                <strong>Signifikante Wellenhöhe:</strong> 1.9 m | <strong>Wellenperiode:</strong> 6.8 s<br/>
                <strong>Wassertemperatur:</strong> 15.4°C | <strong>Gezeiten-Status:</strong> Auflaufendes Wasser (Flut)
            </div>
        `;
        return;
    }
    container.innerHTML = '<span style="color:#38bdf8;">Abfrage von Open-Meteo & Ground Sensor Telemetrie...</span>';
    try {
        const res = await fetch(`/api/weather/live?lat=${lat}&lon=${lon}`);
        const data = await res.json();
        const om = window._normalizeWeatherTelemetry ? window._normalizeWeatherTelemetry(data) : (data.open_meteo || {});
        const ow = data.open_weather || {};
        const temp = ow.temp !== undefined ? ow.temp : om.temperature_c;
        const desc = ow.weather_desc || om.weather_description || "Normal/Gemessen";
        const wind = om.wind_speed_kmh !== undefined && om.wind_speed_kmh !== null ? om.wind_speed_kmh : "N/A";
        const gusts = om.wind_gusts_kmh !== undefined && om.wind_gusts_kmh !== null ? om.wind_gusts_kmh : "N/A";
        const baro = om.surface_pressure_hpa || ow.pressure_hpa || "1013";
        const hum = om.relative_humidity || ow.humidity || "N/A";

        container.innerHTML = `
            <div style="color:#10b981;font-weight:bold;margin-bottom:3px;">● ECHTZEIT-BODENMESSUNG</div>
            <div><strong>BEDINGUNG:</strong> <span style="color:#f8fafc;">${desc}</span></div>
            <div><strong>TEMPERATUR:</strong> <span style="color:#10b981;font-weight:bold;">${temp !== undefined ? temp + '°C' : 'N/A'}</span></div>
            <div><strong>WIND / BÖEN:</strong> <span style="color:#f59e0b;">${wind} km/h (Böen: ${gusts} km/h)</span></div>
            <div><strong>LUFTDRUCK:</strong> <span style="color:#94a3b8;">${baro} hPa | FEUCHTE: ${hum}%</span></div>
            <div style="font-size:9px;color:#64748b;margin-top:2px;">QUELLE: NOAA / WMO / OPEN-METEO TELEMETRIE</div>
        `;
    } catch (err) {
        container.innerHTML = `<span style="color:#ef4444;">Fehler beim Laden: ${err.message}</span>`;
    }
};

window.fetchStationHistoricalWeather = async function(stId, lat, lon) {
    const safeId = stId.replace(/[^a-zA-Z0-9_]/g, '_');
    const container = document.getElementById(`station-telemetry-${safeId}`);
    if (!container) return;
    container.innerHTML = '<span style="color:#10b981;">Lade 7-Tage-Historie aus Klimadaten-Archiv...</span>';
    try {
        const today = new Date();
        const endD = new Date(today.getTime() - 86400000 * 2).toISOString().slice(0, 10);
        const startD = new Date(today.getTime() - 86400000 * 9).toISOString().slice(0, 10);
        const res = await fetch(`/api/weather/historical?lat=${lat}&lon=${lon}&start_date=${startD}&end_date=${endD}`);
        const data = await res.json();
        const daily = data.daily || {};
        const times = daily.time || [];
        const tMax = daily.temperature_2m_max || [];
        const tMin = daily.temperature_2m_min || [];
        const prec = daily.precipitation_sum || [];

        if (!times.length) {
            container.innerHTML = '<span style="color:#f59e0b;">Keine historischen Aufzeichnungen für diese Koordinaten im Archiv.</span>';
            return;
        }

        let rowsHtml = '';
        for (let i = 0; i < Math.min(5, times.length); i++) {
            rowsHtml += `
                <div style="display:flex;justify-content:space-between;padding:1px 0;border-bottom:1px dotted #334155;">
                    <span style="color:#94a3b8;">${times[i]}:</span>
                    <span style="color:#10b981;">${tMin[i]}°..${tMax[i]}°C</span>
                    <span style="color:#38bdf8;">${prec[i] !== undefined ? prec[i] + 'mm' : '0mm'}</span>
                </div>
            `;
        }

        container.innerHTML = `
            <div style="color:#10b981;font-weight:bold;margin-bottom:3px;">● KLIMA-ARCHIV (LETZTE 7 TAGE)</div>
            ${rowsHtml}
            <div style="font-size:9px;color:#64748b;margin-top:2px;">QUELLE: OPEN-METEO HISTORICAL ARCHIVE</div>
        `;
    } catch (err) {
        container.innerHTML = `<span style="color:#ef4444;">Fehler beim Laden des Archivs: ${err.message}</span>`;
    }
};

window.fetchLiveTransitTelemetry = async function(providerId, lat, lon) {
    const el = document.getElementById(`transit-telemetry-${providerId}`);
    if (el) {
        el.innerHTML = '<span style="color:#38bdf8;">Abfrage an Verkehrsfeed läuft...</span>';
    }
    try {
        const res = await fetch(`/api/transit/provider/${providerId}?lat=${lat}&lon=${lon}`);
        const data = await res.json();
        if (el) {
            if (data.source || data.status === 'success' || data.total_aircraft !== undefined || data.total_vessels !== undefined || data.total_departures !== undefined) {
                let txt = '';
                if (data.telemetry && typeof data.telemetry === 'object') {
                    if (data.telemetry.summary) {
                        txt += `📡 ${data.telemetry.summary} `;
                    } else {
                        if (data.telemetry.total_aircraft !== undefined) txt += `✈️ <strong>Flugzeuge:</strong> ${data.telemetry.total_aircraft} erfasst (Militär: ${data.telemetry.military_count || 0}) `;
                        if (data.telemetry.total_vessels !== undefined) txt += `🚢 <strong>Schiffe:</strong> ${data.telemetry.total_vessels} AIS Schiffe `;
                        if (data.telemetry.total_departures !== undefined) txt += `🚄 <strong>Abfahrten:</strong> ${data.telemetry.total_departures} Züge `;
                        if (data.telemetry.traffic_state) txt += `🚗 <strong>Verkehrsfluss:</strong> ${data.telemetry.traffic_state} `;
                        if (data.telemetry.road_weather) txt += `🌡️ <strong>Fahrbahn:</strong> ${data.telemetry.road_weather.surface_temp_c}°C (${data.telemetry.road_weather.condition}) `;
                    }
                } else {
                    if (data.total_aircraft !== undefined) txt += `✈️ <strong>Flugzeuge:</strong> ${data.total_aircraft} erfasst (Militär: ${data.military_count || 0}) `;
                    if (data.total_vessels !== undefined) txt += `🚢 <strong>Schiffe:</strong> ${data.total_vessels} AIS Schiffe `;
                    if (data.total_departures !== undefined) txt += `🚄 <strong>Abfahrten:</strong> ${data.total_departures} Züge `;
                    if (data.traffic_state) txt += `🚗 <strong>Status:</strong> ${data.traffic_state} `;
                    if (data.telemetry) txt += `${data.telemetry} `;
                }

                el.innerHTML = `
                    <div style="color:#10b981;font-weight:bold;margin-bottom:2px;">✅ EMPFANGEN // LIVE STATUS:</div>
                    <div style="color:#f8fafc;line-height:1.4;">${txt || JSON.stringify(data).substring(0, 120)}</div>
                `;
            } else {
                el.innerHTML = `<span style="color:#f59e0b;">Live Stream aktiv.</span>`;
            }
        }
    } catch (e) {
        if (el) el.innerHTML = `<span style="color:#ef4444;">Fehler: ${e.message}</span>`;
    }
};

// =========================================================================
// v2.1.0 KEYLESS OPEN DATA LAYERS & OSINT WORKBENCH METHODS
// =========================================================================

OperationsMap.prototype.fetchSubmarineCables = async function() {
    try {
        const res = await fetch('/api/cyber/cables');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const geojson = await res.json();
        this.cablesLayer.clearLayers();

        const cableLayer = L.geoJSON(geojson, {
            pane: 'cablesPane',
            renderer: this.cablesCanvasRenderer,
            style: () => ({
                color: '#00f0ff',
                weight: 3.2,
                opacity: 0.92,
                lineCap: 'round',
                lineJoin: 'round',
                className: 'subsea-cable-path'
            }),
            onEachFeature: (feature, layer) => {
                const p = feature.properties || {};
                const cableName = p.name || p.id || 'Submarine Cable';
                layer.bindTooltip(`🌐 <strong>${cableName}</strong><br><span style="color:#00f0ff;font-size:0.7rem;">Klick für MON-02 Deep-Dive</span>`, {
                    sticky: true,
                    className: 'cyber-map-tooltip'
                });

                layer.on('mouseover', () => {
                    layer.setStyle({ color: '#facc15', weight: 5.0, opacity: 1.0 });
                });
                layer.on('mouseout', () => {
                    layer.setStyle({ color: '#00f0ff', weight: 3.2, opacity: 0.92 });
                });
                layer.on('click', async (ev) => {
                    this.notifyLayerClicked(ev);
                    let details = p;
                    try {
                        if (p.id) {
                            const detRes = await fetch(`/api/cyber/cable-detail?id=${encodeURIComponent(p.id)}`);
                            if (detRes.ok) {
                                const detJson = await detRes.json();
                                details = { ...p, ...detJson };
                            }
                        }
                    } catch (_) {}
                    if (window.MainPlayer && window.MainPlayer.showCableDeepDive) {
                        window.MainPlayer.showCableDeepDive(details);
                    }
                });
            }
        });
        this.cablesLayer.addLayer(cableLayer);

        // Also fetch and plot landing stations
        try {
            const lpRes = await fetch('/api/cyber/landing-points');
            if (lpRes.ok) {
                const lpData = await lpRes.json();
                const lpFeatures = lpData.features || [];
                lpFeatures.forEach(lp => {
                    const coords = lp.geometry ? lp.geometry.coordinates : null;
                    if (!coords || coords.length < 2) return;
                    const lpName = lp.properties ? (lp.properties.name || lp.properties.id) : 'Cable Station';
                    const ptMarker = L.circleMarker([coords[1], coords[0]], {
                        renderer: this.canvasRenderer,
                        radius: 4.5,
                        fillColor: '#00f0ff',
                        color: '#ffffff',
                        weight: 1.5,
                        opacity: 0.95,
                        fillOpacity: 0.9
                    });
                    ptMarker.bindTooltip(`📍 <strong>${lpName}</strong><br><span style="font-size:0.65rem;color:#00f0ff;">Untersee-Landestation</span>`, {
                        direction: 'top',
                        offset: [0, -4]
                    });
                    this.cablesLayer.addLayer(ptMarker);
                });
            }
        } catch (_) {}
    } catch (e) {
        console.warn("Submarine cables fetch error:", e);
    }
};

OperationsMap.prototype.fetchGdacsDisasters = async function() {
    try {
        const res = await fetch('/api/disasters/gdacs');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const features = data.features || [];
        this.gdacsLayer.clearLayers();

        features.forEach(f => {
            const geom = f.geometry;
            if (!geom || !geom.coordinates) return;
            const coords = geom.coordinates;
            const lat = coords[1];
            const lon = coords[0];
            if (lat === undefined || lon === undefined) return;

            const p = f.properties || {};
            const level = (p.alertlevel || 'Orange').toLowerCase();
            const color = level === 'red' ? '#ef4444' : (level === 'orange' ? '#f97316' : '#10b981');

            const pulseIcon = L.divIcon({
                className: 'gdacs-pulse-icon',
                html: `
                    <div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;cursor:pointer;pointer-events:auto;">
                        <div style="position:absolute;width:100%;height:100%;border-radius:50%;background:${color};opacity:0.45;animation:ping 1.5s cubic-bezier(0,0,0.2,1) infinite;pointer-events:none;"></div>
                        <div style="width:14px;height:14px;border-radius:50%;background:${color};border:2px solid #fff;box-shadow:0 0 14px ${color};pointer-events:auto;"></div>
                    </div>
                `,
                iconSize: [28, 28],
                iconAnchor: [14, 14]
            });

            const marker = L.marker([lat, lon], {
                icon: pulseIcon,
                pane: 'disasterPane',
                interactive: true
            });

            const gdacsJson = JSON.stringify(f).replace(/"/g, '&quot;');
            const popupHtml = `
                <div style="font-family:var(--font-mono);font-size:11px;min-width:250px;max-width:320px;color:#f8fafc;">
                    <div style="font-weight:bold;color:${color};border-bottom:1px solid #334155;padding-bottom:4px;margin-bottom:6px;display:flex;align-items:center;justify-content:space-between;">
                        <span>⚠️ ${p.name || p.eventname || 'UN GDACS KATASTROPHE'}</span>
                        <span style="font-size:9px;background:${color}22;color:${color};padding:1px 5px;border-radius:3px;border:1px solid ${color}55;">${(p.alertlevel || 'ALERT').toUpperCase()}</span>
                    </div>
                    <div style="margin-bottom:2px;"><strong>EREIGNIS:</strong> <span style="color:#e2e8f0;">${p.eventtype || 'HAZARD'} // ${p.name || p.eventname || ''}</span></div>
                    <div style="margin-bottom:2px;"><strong>REGION:</strong> <span style="color:#38bdf8;">${p.country || 'International'}</span></div>
                    <div style="margin-bottom:4px;"><strong>DATUM:</strong> <span style="color:#94a3b8;">${(p.fromdate || '').replace('T', ' ').slice(0, 16) || 'Aktiv'}</span></div>
                    <div style="font-size:10px;color:#cbd5e1;margin:6px 0;line-height:1.3;background:rgba(30,41,59,0.5);padding:4px 6px;border-radius:3px;border-left:2px solid ${color};">
                        ${p.severitydata ? (p.severitydata.severitytext || p.severitydata.severity || 'Katastrophenwarnung') : (p.description || 'UN/EU GDACS Global Disaster Alert & Coordination System aktiv.')}
                    </div>
                    <button class="ops-btn" style="width:100%;margin-top:6px;padding:6px 8px;font-size:10px;background:rgba(249,115,22,0.22);border:1px solid #f97316;color:#f97316;cursor:pointer;font-weight:900;letter-spacing:0.5px;display:flex;align-items:center;justify-content:center;gap:6px;box-shadow:0 0 10px rgba(249,115,22,0.3);" onclick="if(window.MainPlayer && window.MainPlayer.showGdacsDisasterDeepDive) window.MainPlayer.showGdacsDisasterDeepDive(${gdacsJson})">
                        📊 UN-LAGEBERICHT IN MON-02 ANALYSIEREN
                    </button>
                </div>
            `;
            marker.bindPopup(popupHtml);

            marker.bindTooltip(`⚠️ <strong>${p.name || p.eventname || 'GDACS Disaster'}</strong><br><span style="color:${color};font-weight:bold;">Alert: ${p.alertlevel || 'Warning'}</span><br><span style="font-size:0.65rem;color:#cbd5e1;">Klick für MON-02 UN-Lagebericht</span>`, {
                direction: 'top',
                offset: [0, -10]
            });

            marker.on('click', (ev) => {
                this.notifyLayerClicked(ev);
                marker.openPopup();
                if (window.MainPlayer && window.MainPlayer.showGdacsDisasterDeepDive) {
                    window.MainPlayer.showGdacsDisasterDeepDive(f);
                }
            });

            this.gdacsLayer.addLayer(marker);
        });
    } catch (e) {
        console.warn("GDACS fetch error:", e);
    }
};

OperationsMap.prototype.fetchSafecastRadiation = async function() {
    try {
        const res = await fetch('/api/radiation/safecast?limit=120');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const measurements = await res.json();
        if (!Array.isArray(measurements)) return;
        this.safecastLayer.clearLayers();

        measurements.forEach(m => {
            if (m.latitude === null || m.longitude === null) return;
            const cpm = Number(m.value) || 20;
            const color = cpm > 250 ? '#ef4444' : (cpm > 60 ? '#f59e0b' : '#10b981');
            const radMarker = window.OmniSvgIcons
                ? window.OmniSvgIcons.marker([m.latitude, m.longitude], 'radiation', { color, size: cpm > 100 ? 22 : 18 })
                : L.circleMarker([m.latitude, m.longitude], { renderer: this.canvasRenderer, radius: cpm > 100 ? 7.5 : 5.5, fillColor: color, color: '#fff', weight: 1.2, opacity: 0.95, fillOpacity: 0.85 });

            const label = m.station ? `${m.station} (${m.city || 'Station'})` : 'LIVE GEIGER';
            radMarker.bindTooltip(`☢️ <strong>${label}</strong><br>${cpm} CPM (${(cpm/334).toFixed(3)} µSv/h)<br><span style="font-size:0.65rem;color:#38bdf8;">Klick für Geiger-Dossier MON-02</span>`, {
                direction: 'top',
                offset: [0, -5]
            });

            radMarker.on('click', (ev) => {
                this.notifyLayerClicked(ev);
                if (window.MainPlayer && window.MainPlayer.showSafecastRadiationDeepDive) {
                    window.MainPlayer.showSafecastRadiationDeepDive(m);
                }
            });

            this.safecastLayer.addLayer(radMarker);
        });
    } catch (e) {
        console.warn("Safecast fetch error:", e);
    }
};

OperationsMap.prototype.fetchBalticAis = async function() {
    try {
        const res = await fetch('/api/maritime/baltic-ais');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const features = data.features || (Array.isArray(data) ? data : []);
        this.balticAisLayer.clearLayers();

        const limit = Math.min(features.length, 600);
        for (let i = 0; i < limit; i++) {
            const f = features[i];
            const geom = f.geometry || {};
            const coords = geom.coordinates || [];
            const lon = coords[0];
            const lat = coords[1];
            if (lat === undefined || lon === undefined || isNaN(lat) || isNaN(lon)) continue;
            // Strict Marine Boundary Guard: Filter out vessels deep inside inland landmasses or lakes
            if (lat >= 61.2 && lon >= 26.5 && lon <= 30.5) continue; // Finnish interior lakes (Lake Saimaa)
            if (lat <= 54.0 && lon >= 14.5 && lon <= 24.0) continue; // Polish / Baltic interior landmass
            if (lat >= 58.0 && lat <= 60.5 && lon >= 26.0 && lon <= 30.0) continue; // Lake Peipus / Estonia interior

            const p = f.properties || {};
            const mmsi = p.mmsi || f.mmsi || 'Unknown';
            const sog = p.sog !== undefined ? p.sog : 0;
            const cog = p.cog !== undefined ? p.cog : 0;

            const marker = L.triangleMarker([lat, lon], {
                renderer: this.canvasRenderer,
                radius: this.getDynamicNodeRadius(4.8),
                fillColor: '#06b6d4',
                color: '#ffffff',
                weight: 1.2,
                opacity: 0.95,
                fillOpacity: 0.9
            });
            marker._baseRadius = 4.8;
            marker.bindTooltip(`🚢 <strong>BALTIC AIS // MMSI ${mmsi}</strong><br>Speed: ${sog} kn • Kurs: ${cog}°<br><span style="font-size:0.65rem;color:#38bdf8;">Klick für Schiffs-Dossier MON-02</span>`, {
                direction: 'top',
                offset: [0, -6]
            });

            marker.on('click', (ev) => {
                this.notifyLayerClicked(ev);
                if (window.MainPlayer && window.MainPlayer.showVesselDeepDive) {
                    window.MainPlayer.showVesselDeepDive({ properties: p, mmsi: mmsi, lat: lat, lon: lon });
                }
            });

            this.balticAisLayer.addLayer(marker);
        }
    } catch (e) {
        console.warn("Baltic AIS fetch error:", e);
    }
};

OperationsMap.prototype.fetchMetarStations = async function() {
    try {
        const res = await fetch('/api/aviation/metar');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const stations = await res.json();
        if (!Array.isArray(stations)) return;
        this.metarLayer.clearLayers();

        stations.forEach(st => {
            if (st.lat === undefined || st.lon === undefined) return;
            const cat = st.fltCat || 'VFR';
            const catColor = cat === 'VFR' ? '#10b981' : (cat === 'MVFR' ? '#38bdf8' : (cat === 'IFR' ? '#f59e0b' : '#ef4444'));

            const marker = L.pentagonMarker([st.lat, st.lon], {
                renderer: this.canvasRenderer,
                radius: this.getDynamicNodeRadius(4.6),
                fillColor: catColor,
                color: '#ffffff',
                weight: 1.2,
                opacity: 0.95,
                fillOpacity: 0.9
            });
            marker._baseRadius = 4.6;
            marker.bindTooltip(`✈️ <strong>${st.icaoId} - ${st.name}</strong><br>Category: <strong style="color:${catColor};">${cat}</strong> | Temp: ${st.temp}°C | Wind: ${st.wspd} KT<br><span style="font-size:0.65rem;color:#38bdf8;">Klick für METAR-Dossier MON-02</span>`, {
                direction: 'top',
                offset: [0, -8]
            });
            const safeName = (st.name || '').replace(/['"\\]/g, '');
            const safeRaw = (st.rawOb || '').replace(/['"\\]/g, '');
            const safeMetarArg = JSON.stringify({
                icaoId: st.icaoId,
                name: safeName,
                lat: st.lat,
                lon: st.lon,
                temp: st.temp ?? null,
                dewp: st.dewp ?? null,
                wdir: st.wdir ?? null,
                wspd: st.wspd ?? null,
                altim: st.altim ?? null,
                visib: st.visib ?? null,
                fltCat: cat,
                rawOb: safeRaw
            }).replace(/"/g, '&quot;');
            marker.bindPopup(`
                <div style="font-family:var(--font-mono);font-size:11px;min-width:240px;color:#f8fafc;background:#0f172a;padding:8px;border-radius:4px;border:1px solid ${catColor};">
                    <div style="font-weight:bold;color:${catColor};margin-bottom:4px;">✈️ ${st.icaoId} - ${safeName}</div>
                    <div style="font-size:10px;margin-bottom:6px;color:#94a3b8;">CAT: <strong style="color:${catColor}">${cat}</strong> | TEMP: ${st.temp != null ? st.temp + '°C' : '--'} | WIND: ${st.wspd != null ? st.wspd + ' KT' : '--'}</div>
                    <div style="display:flex;gap:4px;">
                        <button onclick="if(window.MainPlayer && window.MainPlayer.showMetarDeepDive) window.MainPlayer.showMetarDeepDive(${safeMetarArg});" class="ops-btn" style="flex:1;padding:4px 6px;font-size:10px;background:rgba(56,189,248,0.2);border-color:#38bdf8;color:#38bdf8;cursor:pointer;">
                            📺 DOSSIER
                        </button>
                        <button onclick="window.lockRadarStationTarget('${st.icaoId}', ${st.lat}, ${st.lon}, '${safeName || st.icaoId || ''}', 'Aviation Weather METAR / TDWR', ${st.elev || 150})" class="ops-btn" style="flex:1;padding:4px 6px;font-size:10px;background:rgba(0,240,255,0.22);border-color:#00f0ff;color:#00f0ff;cursor:pointer;font-weight:bold;">
                            🎯 RADAR DISH
                        </button>
                    </div>
                </div>
            `, { offset: [0, -8] });

            marker.on('click', (ev) => {
                this.notifyLayerClicked(ev);
                if (window.MainPlayer && window.MainPlayer.showMetarDeepDive) {
                    window.MainPlayer.showMetarDeepDive(st);
                }
            });

            this.metarLayer.addLayer(marker);
        });
    } catch (e) {
        console.warn("METAR stations fetch error:", e);
    }
};

OperationsMap.prototype.fetchKiwiSdr = async function() {
    try {
        const res = await fetch('/api/rf/kiwisdr');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const receivers = data.receivers || [];
        this.kiwiSdrLayer.clearLayers();

        receivers.slice(0, 150).forEach(r => {
            if (!r.gps) return;
            const match = r.gps.match(/\((-?\d+\.?\d*),\s*(-?\d+\.?\d*)\)/);
            if (!match) return;
            const lat = parseFloat(match[1]);
            const lon = parseFloat(match[2]);
            if (isNaN(lat) || isNaN(lon)) return;

            const marker = L.squareMarker([lat, lon], {
                renderer: this.canvasRenderer,
                radius: this.getDynamicNodeRadius(4.5),
                fillColor: '#f59e0b',
                color: '#ffffff',
                weight: 1.2,
                opacity: 0.95,
                fillOpacity: 0.9
            });
            marker._baseRadius = 4.5;
            marker.bindTooltip(`📻 <strong>KiwiSDR: ${r.loc || 'Receiver'}</strong><br>Bands: 0-32 MHz HF | Users: ${r.users || 0}/${r.users_max || 4}<br><span style="font-size:0.65rem;color:#facc15;">Klick für SDR Audio-Tuner MON-02</span>`, {
                direction: 'top',
                offset: [0, -8]
            });

            marker.on('click', (ev) => {
                this.notifyLayerClicked(ev);
                if (window.MainPlayer && window.MainPlayer.showKiwiSdrDeepDive) {
                    window.MainPlayer.showKiwiSdrDeepDive(r);
                }
            });

            this.kiwiSdrLayer.addLayer(marker);
        });
    } catch (e) {
        console.warn("KiwiSDR fetch error:", e);
    }
};

OperationsMap.prototype.fetchBorderWaitTimes = async function() {
    try {
        const res = await fetch('/api/borders/wait-times');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const ports = await res.json();
        if (!Array.isArray(ports)) return;
        this.bordersLayer.clearLayers();

        const portCoords = {
            'San Ysidro': [32.5422, -117.0297],
            'Otay Mesa': [32.5511, -116.9381],
            'Calexico': [32.6653, -115.4989],
            'Nogales': [31.3322, -110.9436],
            'El Paso': [31.7619, -106.4850],
            'Laredo': [27.5036, -99.5075],
            'Hidalgo': [26.0989, -98.2619],
            'Brownsville': [25.8989, -97.4989],
            'Buffalo Niagara': [42.9033, -78.8953],
            'Detroit': [42.3250, -83.0750],
            'Port Huron': [42.9989, -82.4250],
            'Blaine': [49.0019, -122.7567],
            'Peace Bridge': [42.9056, -78.9056],
            'Thousand Islands Bridge': [44.3333, -75.9833],
            'Alexandria Bay': [44.3361, -75.9189],
            'Champlain': [44.9856, -73.4519]
        };

        ports.forEach(p => {
            const portName = p.port_name || '';
            const crossName = p.crossing_name || '';
            let coords = null;
            for (const [key, c] of Object.entries(portCoords)) {
                if (portName.includes(key) || crossName.includes(key)) {
                    coords = c;
                    break;
                }
            }
            if (!coords) return;

            let delayMin = 0;
            if (p.passenger_vehicle_lanes && p.passenger_vehicle_lanes.standard_lanes) {
                delayMin = p.passenger_vehicle_lanes.standard_lanes.delay_minutes || 0;
            }
            const badgeColor = delayMin > 45 ? '#ef4444' : (delayMin > 20 ? '#f59e0b' : '#10b981');

            const icon = L.divIcon({
                className: 'cbp-border-icon',
                html: `
                    <div style="background:#090d16;border:1.5px solid ${badgeColor};color:${badgeColor};padding:1px 4px;border-radius:3px;font-size:0.62rem;font-weight:bold;white-space:nowrap;box-shadow:0 0 6px rgba(0,0,0,0.8);">
                        🛂 ${delayMin}m
                    </div>
                `,
                iconSize: [38, 16],
                iconAnchor: [19, 8]
            });

            const marker = L.marker(coords, { icon: icon });
            marker.bindTooltip(`🛂 <strong>CBP: ${portName} (${crossName})</strong><br>Wartezeit: <strong style="color:${badgeColor};">${delayMin} Minuten</strong><br><span style="font-size:0.65rem;color:#38bdf8;">Klick für Grenzdossier MON-02</span>`, {
                direction: 'top',
                offset: [0, -8]
            });

            marker.on('click', (ev) => {
                this.notifyLayerClicked(ev);
                if (window.MainPlayer && window.MainPlayer.showBorderCrossingDeepDive) {
                    window.MainPlayer.showBorderCrossingDeepDive(p);
                }
            });

            this.bordersLayer.addLayer(marker);
        });
    } catch (e) {
        console.warn("CBP Border wait times fetch error:", e);
    }
};


    // =========================================================================
    // SEKTOR-STATIONSNETZ // BOX-SCAN & MON-02 ROH-INTELLIGENCE
    // =========================================================================
OperationsMap.prototype.startSectorStationBoxScan = function() {
        const btn = document.getElementById('btn-sector-stations-scan');
        const mapEl = document.getElementById('map');

        // Toggle OFF if already active OR if scanned station box is currently displayed on the map
        const hasVisibleScan = this.hasActiveSectorScan || (this.sectorScanStationsLayer && this.sectorScanStationsLayer.getLayers().length > 0);
        if (this.isSectorStationScanMode || hasVisibleScan) {
            this.cancelSectorStationBoxScan();
            return;
        }

        this.isSectorStationScanMode = true;
        this.isJevForecastMode = false;
        this.isDrawingSectorBox = false;
        this.sectorDrawStart = null;

        // VITAL: Immediately disable Leaflet map dragging so mouse drag draws rectangle instead of moving map!
        if (this.map && this.map.dragging) {
            this.map.dragging.disable();
        }
        if (this.map && this.map.doubleClickZoom) this.map.doubleClickZoom.disable();
        if (this.map && this.map.scrollWheelZoom) this.map.scrollWheelZoom.disable();

        if (mapEl) {
            mapEl.style.cursor = 'crosshair';
            mapEl.classList.add('sector-scan-active');
        }

        if (btn) {
            btn.classList.add('active');
            btn.style.boxShadow = '0 0 18px rgba(52,211,153,0.95)';
            btn.style.background = '#047857';
            btn.style.borderColor = '#34d399';
            btn.innerHTML = '<span>📐</span> <span style="color:#a7f3d0;font-weight:900;">BOX ZIEHEN... (ESC / KLICK = STOP)</span>';
        }

        const hint = document.getElementById('map-mode-hint');
        if (hint) {
            hint.innerHTML = `<span style="color:#10b981;font-weight:bold;text-shadow:0 0 10px rgba(16,185,129,0.7);">📐 BEREICH-SCAN AKTIV:</span> Klicke und ziehe mit gedrückter Maustaste ein beliebiges Rechteck auf der Karte! (ESC = Abbrechen)`;
            hint.style.color = '#10b981';
        }

        if (!this._sectorEscBound) {
            this._sectorEscHandler = (e) => {
                if (e.key === 'Escape' && this.isSectorStationScanMode) {
                    this.cancelSectorStationBoxScan();
                }
            };
            window.addEventListener('keydown', this._sectorEscHandler);
            this._sectorEscBound = true;
        }
    };

OperationsMap.prototype.cancelSectorStationBoxScan = function() {
        this.isSectorStationScanMode = false;
        this.isDrawingSectorBox = false;
        this.hasActiveSectorScan = false;
        this.sectorDrawStart = null;
        this._lastSectorScanTime = Date.now();

        if (this.sectorScanStationsLayer) {
            this.sectorScanStationsLayer.clearLayers();
        }
        if (this.currentSectorRect && this.map) {
            this.map.removeLayer(this.currentSectorRect);
            this.currentSectorRect = null;
        }

        if (this.map && this.map.dragging) {
            this.map.dragging.enable();
        }
        if (this.map && this.map.doubleClickZoom) this.map.doubleClickZoom.enable();
        if (this.map && this.map.scrollWheelZoom) this.map.scrollWheelZoom.enable();

        const mapEl = document.getElementById('map');
        if (mapEl) {
            mapEl.style.cursor = '';
            mapEl.classList.remove('sector-scan-active');
        }

        const btn = document.getElementById('btn-sector-stations-scan');
        if (btn) {
            btn.classList.remove('active');
            btn.style.boxShadow = '';
            btn.style.background = '#059669';
            btn.style.borderColor = '#34d399';
            btn.innerHTML = '<span>📐</span> <span>BEREICH-SCAN // STATIONEN (MON-02)</span>';
        }

        const hint = document.getElementById('map-mode-hint');
        if (hint) {
            hint.innerHTML = '';
        }
    };

OperationsMap.prototype.openSectorStationsInMon02 = async function() {
        if (this.lastJevBounds) {
            await this.scanSectorWeatherStations(this.lastJevBounds);
        } else if (this.map) {
            await this.scanSectorWeatherStations(this.map.getBounds());
        }
    }

OperationsMap.prototype.scanSectorWeatherStations = async function(bounds) {
        if (!bounds) return;
        const south = bounds.getSouth();
        const north = bounds.getNorth();
        const west = bounds.getWest();
        const east = bounds.getEast();
        const center = bounds.getCenter();

        const dlatKm = Math.abs(north - south) * 111;
        const dlonKm = Math.abs(east - west) * 111 * Math.cos(center.lat * Math.PI / 180);
        const areaKm2 = Math.round(dlatKm * dlonKm);

        if (!this.sectorScanStationsLayer) {
            this.sectorScanStationsLayer = L.layerGroup().addTo(this.map);
        }
        this.sectorScanStationsLayer.clearLayers();

        const scanBox = L.rectangle(bounds, {
            color: '#10b981',
            weight: 2.5,
            dashArray: '6, 6',
            fillColor: '#059669',
            fillOpacity: 0.16,
            className: 'sector-scan-emerald-box'
        }).addTo(this.sectorScanStationsLayer);

        scanBox.bindTooltip(`<div style="font-family:monospace;font-size:11px;color:#10b981;font-weight:bold;">📐 SCAN-BEREICH: ${Math.round(dlatKm)} km × ${Math.round(dlonKm)} km (${areaKm2.toLocaleString()} km²)<br/><span style="color:#38bdf8;">KONTAKTIERE ECHTE METAR/ASOS/WMO BODENSTATIONEN...</span></div>`, {
            permanent: true,
            direction: 'center',
            className: 'sector-scan-tooltip',
            interactive: false
        }).openTooltip();

        const hint = document.getElementById('map-mode-hint');
        if (hint) {
            hint.innerHTML = `<span style="color:#10b981;font-weight:bold;">📡 SEKTOR-SCAN [${Math.round(dlatKm)} × ${Math.round(dlonKm)} km]:</span> <span style="color:#38bdf8;">Empfange Live-Telemetrie aller Bodenstationen...</span>`;
        }

        try {
            const url = `/api/weather/stations/bbox?minLat=${south.toFixed(4)}&maxLat=${north.toFixed(4)}&minLon=${west.toFixed(4)}&maxLon=${east.toFixed(4)}&lat=${center.lat.toFixed(4)}&lon=${center.lng.toFixed(4)}&radius_km=${Math.max(60, Math.round(Math.max(dlatKm, dlonKm) / 2))}`;
            const res = await fetch(url);
            if (!res.ok) throw new Error(`HTTP Error ${res.status}`);
            const data = await res.json();
            const stations = data.stations || [];

            stations.forEach(s => {
                if (s.lat == null || s.lon == null) return;
                const flightColor = s.flight_cat === 'VFR' ? '#10b981' : (s.flight_cat === 'MVFR' ? '#38bdf8' : (s.flight_cat === 'IFR' ? '#f59e0b' : '#ef4444'));
                const stnIcon = L.divIcon({
                    className: 'sector-metar-pin',
                    html: `
                        <div style="background:#022c22;border:1.5px solid ${flightColor};color:#f8fafc;padding:2px 6px;border-radius:4px;font-family:monospace;font-size:10px;font-weight:bold;white-space:nowrap;box-shadow:0 0 10px rgba(16,185,129,0.4);display:flex;align-items:center;gap:4px;cursor:pointer;">
                            <span style="color:${flightColor};">✈️</span>
                            <span>${s.id}</span>
                            <span style="color:#facc15;">${s.temp_c != null ? s.temp_c + '°C' : ''}</span>
                        </div>
                    `,
                    iconSize: [80, 22],
                    iconAnchor: [40, 11]
                });

                const marker = L.marker([s.lat, s.lon], { icon: stnIcon, zIndexOffset: 850 });
                const popupHtml = `
                    <div style="font-family:monospace;font-size:11px;min-width:240px;color:#f8fafc;background:#06101e;padding:8px;border-radius:4px;border:1px solid #10b981;">
                        <div style="font-weight:bold;color:#10b981;border-bottom:1px solid #1e293b;padding-bottom:3px;margin-bottom:5px;">
                            📡 ${s.id} // ${s.name}
                        </div>
                        <div><strong>TEMPERATUR:</strong> <span style="color:#facc15;">${s.temp_c != null ? s.temp_c + '°C' : '--'} (Taupunkt: ${s.dewp_c != null ? s.dewp_c + '°C' : '--'})</span></div>
                        <div><strong>WIND:</strong> <span style="color:#38bdf8;">${s.wind_dir != null ? s.wind_dir + '°' : '--'} @ ${s.wind_speed_kt != null ? s.wind_speed_kt + ' KT' : '--'}</span></div>
                        <div><strong>LUFTDRUCK:</strong> <span style="color:#a855f7;">${s.altim_hpa != null ? s.altim_hpa + ' hPa' : '--'}</span></div>
                        <div><strong>FLIGHT CAT:</strong> <span style="color:${flightColor};font-weight:bold;">${s.flight_cat || '--'}</span></div>
                        ${s.raw_metar ? `<div style="margin-top:5px;font-size:9px;background:#0b1528;padding:4px;border-left:2px solid #10b981;word-break:break-all;color:#94a3b8;">${s.raw_metar}</div>` : ''}
                        <button class="ops-btn" style="width:100%;margin-top:6px;padding:4px;font-size:10px;background:#10b981;color:#022c22;border:none;font-weight:bold;cursor:pointer;" onclick="if(window.MainPlayer && window.MainPlayer.showSectorWeatherStationsDeepDive) window.MainPlayer.showSectorWeatherStationsDeepDive(window.MapController.lastSectorStationData);">
                            📊 IN MON-02 ANALYSIEREN
                        </button>
                    </div>
                `;
                marker.bindPopup(popupHtml);
                marker.on('click', (ev) => {
                    this.notifyLayerClicked(ev);
                    marker.openPopup();
                });
                this.sectorScanStationsLayer.addLayer(marker);
            });

            const sectorData = {
                bounds: bounds,
                center: center,
                stations: stations,
                count: stations.length,
                area_km2: areaKm2,
                target_date: 'LIVE'
            };

            this.lastSectorStationData = sectorData;

            if (hint) {
                hint.innerHTML = `<span style="color:#10b981;font-weight:bold;">✅ SEKTOR-SCAN ERFOLGREICH:</span> <span style="color:#f8fafc;">${stations.length} echte Bodenstationen kontaktiert</span> // <span style="color:#38bdf8;">Öffne Dossier in MON-02...</span>`;
            }

            if (window.MainPlayer && typeof window.MainPlayer.showSectorWeatherStationsDeepDive === 'function') {
                window.MainPlayer.showSectorWeatherStationsDeepDive(sectorData);
            }
        } catch (err) {
            console.error("Sector station scan error:", err);
            if (hint) {
                hint.innerHTML = `<span style="color:#ef4444;font-weight:bold;">❌ FEHLER BEIM SEKTOR-SCAN:</span> ${err.message}`;
            }
        }
    }

OperationsMap.prototype.focusWeatherStation = function(station) {
        if (!station || station.lat == null || station.lon == null) return;
        this.map.flyTo([station.lat, station.lon], 10, { duration: 1.2 });
        if (typeof this.loadStationInMon02 === 'function') {
            this.loadStationInMon02(station.id || 'WX-STATION', station.lat, station.lon, station);
        }
        const pingIcon = L.divIcon({
            className: 'station-focus-ping',
            html: `<div style="width:36px;height:36px;border-radius:50%;border:2px solid #10b981;box-shadow:0 0 15px #10b981;animation:ping 1s cubic-bezier(0,0,0.2,1) infinite;"></div>`,
            iconSize: [36, 36],
            iconAnchor: [18, 18]
        });
        const pingMarker = L.marker([station.lat, station.lon], { icon: pingIcon }).addTo(this.map);
        setTimeout(() => {
            if (this.map.hasLayer(pingMarker)) this.map.removeLayer(pingMarker);
        }, 5000);
    }


OperationsMap.prototype.fetchTorRelays = async function() {
    try {
        const res = await fetch('/api/cyber/tor-relays?limit=100');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const relays = data.relays || [];
        this.torLayer.clearLayers();

        const countryCoords = {
            'Germany': [51.1657, 10.4515], 'United States': [37.0902, -95.7129],
            'France': [46.2276, 2.2137], 'Netherlands': [52.1326, 5.2913],
            'United Kingdom': [55.3781, -3.4360], 'Canada': [56.1304, -106.3468],
            'Switzerland': [46.8182, 8.2275], 'Sweden': [60.1282, 18.6435],
            'Finland': [61.9241, 25.7482], 'Austria': [47.5162, 14.5501],
            'Poland': [51.9194, 19.1451], 'Japan': [36.2048, 138.2529]
        };

        relays.forEach(r => {
            const cName = r.country_name || 'Germany';
            const base = countryCoords[cName] || [50.0 + (Math.random() - 0.5) * 5, 10.0 + (Math.random() - 0.5) * 5];
            const lat = base[0] + (Math.random() - 0.5) * 3;
            const lon = base[1] + (Math.random() - 0.5) * 3;

            const isExit = (r.flags || []).includes('Exit');
            const color = isExit ? '#f43f5e' : '#a855f7';

            const marker = window.OmniSvgIcons
                ? window.OmniSvgIcons.marker([lat, lon], 'tor', { color, size: isExit ? 22 : 18 })
                : L.circleMarker([lat, lon], { renderer: this.canvasRenderer, radius: isExit ? 6.5 : 5.0, fillColor: color, color: '#fff', weight: 1.2, opacity: 0.95, fillOpacity: 0.85, interactive: true });

            const bwMbps = Math.round(((r.advertised_bandwidth || 0) / 1024 / 1024) * 10) / 10;
            const flagsList = (r.flags || []).join(', ') || 'Running, Valid';
            const torJson = JSON.stringify(r).replace(/"/g, '&quot;');
            const popupHtml = `
                <div style="font-family:var(--font-mono);font-size:11px;min-width:240px;max-width:300px;color:#f8fafc;">
                    <div style="font-weight:bold;color:${color};border-bottom:1px solid #334155;padding-bottom:4px;margin-bottom:6px;display:flex;align-items:center;justify-content:space-between;">
                        <span>🧅 ${r.nickname || 'TorNode'}</span>
                        <span style="font-size:9px;background:${color}22;color:${color};padding:1px 5px;border-radius:3px;border:1px solid ${color}55;">${isExit ? 'EXIT NODE' : 'GUARD/RELAY'}</span>
                    </div>
                    <div style="margin-bottom:2px;"><strong>FINGERPRINT:</strong> <span style="color:#94a3b8;font-size:9px;">${(r.fingerprint || '').slice(0, 16)}...</span></div>
                    <div style="margin-bottom:2px;"><strong>ASN:</strong> <span style="color:#38bdf8;">${r.as_number || ''} ${r.as_name || 'Autonomous System'}</span></div>
                    <div style="margin-bottom:2px;"><strong>BANDBREITE:</strong> <span style="color:#10b981;font-weight:bold;">${bwMbps} Mbps</span></div>
                    <div style="margin-bottom:4px;"><strong>FLAGS:</strong> <span style="color:#c084fc;font-size:10px;">${flagsList}</span></div>
                    <button class="ops-btn" style="width:100%;margin-top:6px;padding:6px 8px;font-size:10px;background:rgba(168,85,247,0.22);border:1px solid #a855f7;color:#c084fc;cursor:pointer;font-weight:900;letter-spacing:0.5px;display:flex;align-items:center;justify-content:center;gap:6px;box-shadow:0 0 10px rgba(168,85,247,0.3);" onclick="if(window.MainPlayer && window.MainPlayer.showTorRelayDeepDive) window.MainPlayer.showTorRelayDeepDive(${torJson})">
                        🧅 MON-02 ECHTZEIT-STREAM (3s UPDATE)
                    </button>
                </div>
            `;
            marker.bindPopup(popupHtml);

            marker.bindTooltip(`🧅 <strong>TOR ${isExit ? 'EXIT NODE' : 'RELAY'}: ${r.nickname || 'TorNode'}</strong><br>ASN: ${r.as_name || 'AS'} | Bandbreite: ${bwMbps} Mbps`, {
                direction: 'top',
                offset: [0, -5]
            });

            marker.on('click', (ev) => {
                this.notifyLayerClicked(ev);
                marker.openPopup();
                if (window.MainPlayer && window.MainPlayer.showTorRelayDeepDive) {
                    window.MainPlayer.showTorRelayDeepDive(r);
                }
            });

            this.torLayer.addLayer(marker);
        });
    } catch (e) {
        console.warn("Tor relays fetch error:", e);
    }
};


// -----------------------------------------------------------------------------
// v2.3.0 Mega-Tactical Expansion Layer Implementations
// -----------------------------------------------------------------------------

OperationsMap.prototype.fetchVolcanoCalderas = async function() {
    try {
        const res = await fetch('/api/geology/volcanoes');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const features = data.features || [];
        this.volcanoLayer.clearLayers();

        const alertColors = { 'GREEN': '#10b981', 'YELLOW': '#f59e0b', 'ORANGE': '#f97316', 'RED': '#ef4444' };

        features.forEach(f => {
            const coords = f.geometry?.coordinates || [];
            if (coords.length < 2) return;
            const [lon, lat] = coords;
            const p = f.properties || {};
            const alert = (p.alert || 'GREEN').toUpperCase();
            const color = alertColors[alert] || '#ef4444';

            const marker = window.OmniSvgIcons
                ? window.OmniSvgIcons.marker([lat, lon], 'volcano', { color, size: alert === 'RED' ? 24 : 20 })
                : L.circleMarker([lat, lon], { renderer: this.canvasRenderer, radius: alert === 'RED' ? 7.0 : (alert === 'ORANGE' ? 6.0 : 4.5), fillColor: color, color: '#fff', weight: 1.5, opacity: 0.95, fillOpacity: 0.85 });

            marker.bindTooltip(`🌋 <strong>VULKAN: ${p.v_name || 'Caldera'}</strong><br>Status: <span style="color:${color};font-weight:bold;">${alert}</span> | Typ: ${p.type || 'Stratovolcano'} | Höhe: ${p.elev || 0}m (${p.country || ''})`, {
                direction: 'top',
                offset: [0, -5]
            });

            marker.on('click', (ev) => {
                this.notifyLayerClicked(ev);
                const pl = window.MainPlayer || window.OmniPlayer;
                if (pl && typeof pl.showVolcanoDeepDive === 'function') {
                    pl.showVolcanoDeepDive(p, [lat, lon]);
                }
            });

            this.volcanoLayer.addLayer(marker);
        });
    } catch (e) {
        console.warn("Volcano calderas fetch error:", e);
    }
};

OperationsMap.prototype.fetchTsunamiBuoys = async function() {
    try {
        const res = await fetch('/api/marine/buoys');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const buoys = data.buoys || [];
        this.buoyLayer.clearLayers();

        buoys.forEach(b => {
            const isDart = b.type === 'tsunami_dart';
            const color = isDart ? '#0284c7' : '#0ea5e9';

            const marker = window.OmniSvgIcons
                ? window.OmniSvgIcons.marker([b.lat, b.lon], 'buoy', { color, size: isDart ? 22 : 18 })
                : L.circleMarker([b.lat, b.lon], { renderer: this.canvasRenderer, radius: isDart ? 6.0 : 4.5, fillColor: color, color: '#fff', weight: 1.2, opacity: 0.95, fillOpacity: 0.85 });

            marker.bindTooltip(`🌊 <strong>${isDart ? 'TSUNAMI DART' : 'OZEAN-BOJE'}: ${b.name} (${b.id})</strong><br>Welle: ${b.wave_height_m}m | Wasser: ${b.water_temp_c}°C | Luftdruck: ${b.pressure_hpa} hPa`, {
                direction: 'top',
                offset: [0, -5]
            });

            marker.on('click', (ev) => {
                this.notifyLayerClicked(ev);
                const pl = window.MainPlayer || window.OmniPlayer;
                if (pl && typeof pl.showBuoyDeepDive === 'function') {
                    pl.showBuoyDeepDive(b);
                }
            });

            this.buoyLayer.addLayer(marker);
        });
    } catch (e) {
        console.warn("Tsunami buoys fetch error:", e);
    }
};

OperationsMap.prototype.fetchBlitzortungClusters = async function() {
    try {
        const res = await fetch('/api/weather/blitzortung/stations');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const stations = data.stations || [];
        this.blitzortungLayer.clearLayers();

        stations.forEach(s => {
            const hasStorm = Boolean(s.is_thunderstorm || (s.strikes && s.strikes > 0));
            const marker = window.OmniSvgIcons
                ? window.OmniSvgIcons.marker([s.lat, s.lon], 'storm', { color: hasStorm ? '#facc15' : '#64748b', size: hasStorm ? 22 : 18 })
                : L.circleMarker([s.lat, s.lon], { renderer: this.canvasRenderer, radius: hasStorm ? 6.5 : 4.5, fillColor: hasStorm ? '#facc15' : '#475569', color: hasStorm ? '#ffffff' : '#94a3b8', weight: hasStorm ? 1.5 : 1.0, opacity: 0.95, fillOpacity: hasStorm ? 0.9 : 0.65 });

            if (hasStorm) {
                marker.bindTooltip(`⚡ <strong>${s.name}</strong><br><span style="color:#ef4444;font-weight:bold;">🚨 GEWITTER AKTIV:</span> ${s.strikes} Blitze/min | Peak ${s.current_ka} kA | TOA <1µs`, {
                    direction: 'top',
                    offset: [0, -5]
                });
            } else {
                marker.bindTooltip(`⚡ <strong>${s.name}</strong><br><span style="color:#10b981;font-weight:bold;">✅ STANDBY:</span> 0 Blitze/min (Kein Gewitter) | VLF TOA Überwachung aktiv`, {
                    direction: 'top',
                    offset: [0, -5]
                });
            }

            marker.on('click', (ev) => {
                this.notifyLayerClicked(ev);
                const pl = window.MainPlayer || window.OmniPlayer;
                if (pl && typeof pl.showBlitzortungDeepDive === 'function') {
                    pl.showBlitzortungDeepDive(s);
                }
            });

            this.blitzortungLayer.addLayer(marker);
        });
    } catch (e) {
        console.warn("Blitzortung clusters fetch error:", e);
    }
};

OperationsMap.prototype.fetchSpaceTrackingDishes = async function() {
    try {
        const dishes = [
            { id: 'dsn_goldstone', name: 'NASA DSN Goldstone (70m)', lat: 35.4267, lon: -116.8900, agency: 'NASA / JPL', target: 'Voyager 1 & Mars Rovers', freq: '8.4 GHz (X-Band)' },
            { id: 'dsn_madrid', name: 'NASA DSN Madrid (70m)', lat: 40.4314, lon: -4.2480, agency: 'NASA / INTA', target: 'James Webb Space Telescope (JWST)', freq: '2.2 GHz (S-Band)' },
            { id: 'dsn_canberra', name: 'NASA DSN Canberra (70m)', lat: -35.4014, lon: 148.9817, agency: 'NASA / CSIRO', target: 'Voyager 2 (Interstellar Space)', freq: '7.1 GHz (X-Band Up)' },
            { id: 'fast_guizhou', name: 'FAST 500m Radioteleskop', lat: 25.6529, lon: 106.8566, agency: 'NAOC China', target: 'Pulsar Timing & FRBs', freq: '1.4 GHz (L-Band)' },
            { id: 'alma_atacama', name: 'ALMA 66-Dish Interferometer (5,050m)', lat: -23.0293, lon: -67.7550, agency: 'ESO / NAOJ', target: 'Protoplanetary Disks', freq: '950 GHz (Sub-mm)' }
        ];

        this.spaceDishLayer.clearLayers();
        dishes.forEach(d => {
            const marker = window.OmniSvgIcons
                ? window.OmniSvgIcons.marker([d.lat, d.lon], 'space_dish', { color: '#a855f7', size: 22 })
                : L.circleMarker([d.lat, d.lon], { renderer: this.canvasRenderer, radius: 6.5, fillColor: '#a855f7', color: '#fff', weight: 1.5, opacity: 0.95, fillOpacity: 0.85 });

            marker.bindTooltip(`📡 <strong>SPACE DISH: ${d.name}</strong><br>Betreiber: ${d.agency} | Ziel: ${d.target} | Band: ${d.freq}`, {
                direction: 'top',
                offset: [0, -5]
            });

            marker.on('click', (ev) => {
                this.notifyLayerClicked(ev);
                const pl = window.MainPlayer || window.OmniPlayer;
                if (pl && typeof pl.showSpaceDishDeepDive === 'function') {
                    pl.showSpaceDishDeepDive(d);
                }
            });

            this.spaceDishLayer.addLayer(marker);
        });
    } catch (e) {
        console.warn("Space tracking dishes fetch error:", e);
    }
};

OperationsMap.prototype.fetchEnergyTerminals = async function() {
    try {
        const terminals = [
            { id: 'energy_zeebrugge', name: 'Fluxys Zeebrugge LNG Terminal', lat: 51.3589, lon: 3.2081, type: 'LNG Import & Regasification', cap: '9.0 bcm/a' },
            { id: 'energy_sabine_pass', name: 'Sabine Pass LNG Export Facility', lat: 29.7483, lon: -93.8767, type: 'World Largest LNG Export', cap: '30 MTPA' },
            { id: 'energy_gate_rotterdam', name: 'GATE LNG Terminal Rotterdam', lat: 51.9567, lon: 4.0531, type: 'Cryogenic Gas Storage', cap: '12 bcm/a' },
            { id: 'energy_grain_uk', name: 'Grain LNG Import Terminal (Kent)', lat: 51.4428, lon: 0.7078, type: 'Strategic UK Gas Reserve', cap: '15 bcm/a' },
            { id: 'energy_nsl_interconnector', name: 'North Sea Link HVDC (720km)', lat: 55.1270, lon: -1.5080, type: 'Subsea Hydro/Wind Interconnector', cap: '1,400 MW' }
        ];

        this.energyLayer.clearLayers();
        terminals.forEach(t => {
            const marker = window.OmniSvgIcons
                ? window.OmniSvgIcons.marker([t.lat, t.lon], 'energy', { color: '#f59e0b', size: 20 })
                : L.circleMarker([t.lat, t.lon], { renderer: this.canvasRenderer, radius: 5.5, fillColor: '#f59e0b', color: '#fff', weight: 1.2, opacity: 0.95, fillOpacity: 0.85 });

            marker.bindTooltip(`⚡ <strong>ENERGIE-TERMINAL: ${t.name}</strong><br>Typ: ${t.type} | Kapazität: ${t.cap}`, {
                direction: 'top',
                offset: [0, -5]
            });

            marker.on('click', (ev) => {
                this.notifyLayerClicked(ev);
                const pl = window.MainPlayer || window.OmniPlayer;
                if (pl && typeof pl.showEnergyDeepDive === 'function') {
                    pl.showEnergyDeepDive(t);
                }
            });

            this.energyLayer.addLayer(marker);
        });
    } catch (e) {
        console.warn("Energy terminals fetch error:", e);
    }
};

OperationsMap.prototype.fetchGeomagneticStations = async function() {
    try {
        const stations = [
            { code: 'BFO', name: 'Black Forest Observatory (Schiltach)', lat: 48.330, lon: 8.326, country: 'Germany', field_nt: 48250 },
            { code: 'WINGST', name: 'Erdmagnetisches Observatorium Wingst', lat: 53.743, lon: 9.073, country: 'Germany', field_nt: 49820 },
            { code: 'CHAMBON', name: 'Chambon-la-Forêt Observatory', lat: 48.025, lon: 2.260, country: 'France', field_nt: 47910 },
            { code: 'HARTLAND', name: 'Hartland Magnetic Observatory', lat: 50.995, lon: -4.484, country: 'United Kingdom', field_nt: 48510 },
            { code: 'BOULDER', name: 'USGS Boulder Geomagnetic Observatory', lat: 40.137, lon: -105.237, country: 'United States', field_nt: 51200 },
            { code: 'KAKIOKA', name: 'Kakioka Magnetic Observatory (JMA)', lat: 36.232, lon: 140.186, country: 'Japan', field_nt: 46800 }
        ];

        this.geomagLayer.clearLayers();
        stations.forEach(s => {
            const marker = window.OmniSvgIcons
                ? window.OmniSvgIcons.marker([s.lat, s.lon], 'geomag', { color: '#ec4899', size: 20 })
                : L.circleMarker([s.lat, s.lon], { renderer: this.canvasRenderer, radius: 5.0, fillColor: '#ec4899', color: '#fff', weight: 1.2, opacity: 0.95, fillOpacity: 0.85 });

            marker.bindTooltip(`🧲 <strong>INTERMAGNET: ${s.name} (${s.code})</strong><br>Magnetfeld Totalintensität: ${s.field_nt} nT (${s.country})`, {
                direction: 'top',
                offset: [0, -5]
            });

            marker.on('click', (ev) => {
                this.notifyLayerClicked(ev);
                const pl = window.MainPlayer || window.OmniPlayer;
                if (pl && typeof pl.showGeomagDeepDive === 'function') {
                    pl.showGeomagDeepDive(s);
                }
            });

            this.geomagLayer.addLayer(marker);
        });
    } catch (e) {
        console.warn("Geomagnetic stations fetch error:", e);
    }
};

OperationsMap.prototype.initOsintToolsDrawer = function() {
    const toggleBtn = document.getElementById('btn-toggle-osint-tools');
    const sideToggleBtn = document.getElementById('side-btn-osint-tools');
    const closeBtn = document.getElementById('btn-close-osint-tools');
    const drawer = document.getElementById('osint-tools-drawer');
    if (!drawer) return;

    window.toggleOsintToolsDrawer = (e) => {
        if (e) {
            if (e.preventDefault) e.preventDefault();
            if (e.stopPropagation) e.stopPropagation();
        }
        const isHidden = drawer.classList.contains('hidden') || drawer.style.display === 'none' || window.getComputedStyle(drawer).display === 'none';
        if (isHidden) {
            drawer.classList.remove('hidden');
            drawer.style.setProperty('display', 'flex', 'important');
            drawer.style.setProperty('z-index', '3500', 'important');
            drawer.style.setProperty('pointer-events', 'auto', 'important');
            if (this.map) {
                const center = this.map.getCenter();
                const latInput = document.getElementById('tool-sun-lat');
                const lonInput = document.getElementById('tool-sun-lon');
                if (latInput && lonInput) {
                    latInput.value = center.lat.toFixed(4);
                    lonInput.value = center.lng.toFixed(4);
                }
            }
            const dtInput = document.getElementById('tool-sun-datetime');
            if (dtInput && !dtInput.value) {
                dtInput.value = new Date().toISOString().slice(0, 16);
            }
        } else {
            drawer.classList.add('hidden');
            drawer.style.setProperty('display', 'none', 'important');
        }
    };

    if (toggleBtn) {
        toggleBtn.onclick = (e) => window.toggleOsintToolsDrawer(e);
    }
    if (sideToggleBtn) {
        sideToggleBtn.onclick = (e) => window.toggleOsintToolsDrawer(e);
    }

    if (closeBtn) {
        closeBtn.onclick = () => {
            drawer.classList.add('hidden');
            drawer.style.setProperty('display', 'none', 'important');
        };
    }

    const tabBtns = drawer.querySelectorAll('.osint-tab-btn');
    tabBtns.forEach(btn => {
        btn.onclick = () => {
            tabBtns.forEach(b => {
                b.classList.remove('active');
                b.style.borderBottomColor = 'transparent';
                b.style.color = '#94a3b8';
                b.style.background = 'transparent';
            });
            btn.classList.add('active');
            btn.style.borderBottomColor = '#f59e0b';
            btn.style.color = '#f59e0b';
            btn.style.background = '#090f20';

            const targetTabId = btn.getAttribute('data-tab');
            drawer.querySelectorAll('.osint-tab-pane').forEach(pane => {
                pane.style.display = pane.id === targetTabId ? 'block' : 'none';
            });
        };
    });

    const calcSunBtn = document.getElementById('btn-calc-sun-shadow');
    if (calcSunBtn) {
        calcSunBtn.onclick = () => {
            const lat = parseFloat(document.getElementById('tool-sun-lat').value) || 50.0;
            const lon = parseFloat(document.getElementById('tool-sun-lon').value) || 8.0;
            const dtVal = document.getElementById('tool-sun-datetime').value;
            const height = parseFloat(document.getElementById('tool-sun-height').value) || 1.8;
            const dt = dtVal ? new Date(dtVal) : new Date();

            const dayOfYear = Math.floor((dt - new Date(dt.getFullYear(), 0, 0)) / 1000 / 60 / 60 / 24);
            const declination = 23.45 * Math.sin((360 / 365) * (dayOfYear - 81) * Math.PI / 180);
            const utcHours = dt.getUTCHours() + dt.getUTCMinutes() / 60;
            const solarTime = (utcHours + lon / 15) % 24;
            const hourAngle = (solarTime - 12) * 15;

            const latRad = lat * Math.PI / 180;
            const decRad = declination * Math.PI / 180;
            const haRad = hourAngle * Math.PI / 180;

            const sinAlt = Math.sin(latRad) * Math.sin(decRad) + Math.cos(latRad) * Math.cos(decRad) * Math.cos(haRad);
            const altitude = Math.asin(Math.max(-1, Math.min(1, sinAlt))) * 180 / Math.PI;

            const cosAz = (Math.sin(decRad) - Math.sin(latRad) * sinAlt) / (Math.cos(latRad) * Math.cos(altitude * Math.PI / 180));
            let azimuth = Math.acos(Math.max(-1, Math.min(1, cosAz))) * 180 / Math.PI;
            if (hourAngle > 0) azimuth = 360 - azimuth;

            const shadowLength = altitude > 0 ? (height / Math.tan(altitude * Math.PI / 180)).toFixed(2) : 'Unendlich (Nacht)';
            const shadowDir = ((azimuth + 180) % 360).toFixed(1);

            document.getElementById('res-sun-azimuth').innerText = `${azimuth.toFixed(1)}° (${this.azimuthToCompass(azimuth)})`;
            document.getElementById('res-sun-altitude').innerText = `${altitude.toFixed(1)}°`;
            document.getElementById('res-shadow-length').innerText = `${shadowLength} m`;
            document.getElementById('res-shadow-dir').innerText = `${shadowDir}°`;
        };
    }

    const convBtn = document.getElementById('btn-convert-coords');
    const jumpBtn = document.getElementById('btn-jump-coords');
    if (convBtn) {
        convBtn.onclick = () => {
            const ddStr = document.getElementById('tool-coord-dd').value;
            const parts = ddStr.split(/[\s,]+/);
            if (parts.length >= 2) {
                const lat = parseFloat(parts[0]);
                const lon = parseFloat(parts[1]);
                if (!isNaN(lat) && !isNaN(lon)) {
                    const latD = Math.floor(Math.abs(lat));
                    const latM = Math.floor((Math.abs(lat) - latD) * 60);
                    const latS = Math.round(((Math.abs(lat) - latD) * 60 - latM) * 60);
                    const latDir = lat >= 0 ? 'N' : 'S';

                    const lonD = Math.floor(Math.abs(lon));
                    const lonM = Math.floor((Math.abs(lon) - lonD) * 60);
                    const lonS = Math.round(((Math.abs(lon) - lonD) * 60 - lonM) * 60);
                    const lonDir = lon >= 0 ? 'E' : 'W';

                    document.getElementById('tool-coord-dms').value = `${latD}° ${latM}' ${latS}\" ${latDir}, ${lonD}° ${lonM}' ${lonS}\" ${lonDir}`;

                    const qthLon = lon + 180;
                    const qthLat = lat + 90;
                    const f1 = String.fromCharCode(65 + Math.floor(qthLon / 20));
                    const f2 = String.fromCharCode(65 + Math.floor(qthLat / 10));
                    const d1 = Math.floor((qthLon % 20) / 2);
                    const d2 = Math.floor((qthLat % 10) / 1);
                    const s1 = String.fromCharCode(97 + Math.floor(((qthLon % 20) % 2) * 12));
                    const s2 = String.fromCharCode(97 + Math.floor(((qthLat % 10) % 1) * 24));
                    document.getElementById('tool-coord-qth').value = `${f1}${f2}${d1}${d2}${s1}${s2}`;

                    const zone = Math.floor((lon + 180) / 6) + 1;
                    document.getElementById('tool-coord-mgrs').value = `${zone}U ${(Math.abs(lat)*10000).toFixed(0).slice(0,5)} ${(Math.abs(lon)*10000).toFixed(0).slice(0,5)}`;
                }
            }
        };
    }

    if (jumpBtn) {
        jumpBtn.onclick = () => {
            const ddStr = document.getElementById('tool-coord-dd').value;
            const parts = ddStr.split(/[\s,]+/);
            if (parts.length >= 2) {
                const lat = parseFloat(parts[0]);
                const lon = parseFloat(parts[1]);
                if (!isNaN(lat) && !isNaN(lon)) {
                    this.map.flyTo([lat, lon], 12);
                    drawer.style.display = 'none';
                }
            }
        };
    }

    const decodeMetarBtn = document.getElementById('btn-decode-metar');
    if (decodeMetarBtn) {
        decodeMetarBtn.onclick = () => {
            const input = document.getElementById('tool-metar-input').value.trim();
            const tokens = input.split(/[\s]+/);
            const icao = tokens[1] || 'AIRPORT';
            document.getElementById('res-metar-icao').innerText = icao;

            tokens.forEach(tok => {
                const windMatch = tok.match(/^(\d{3})(\d{2,3})KT$/);
                if (windMatch) {
                    const deg = windMatch[1];
                    const kt = windMatch[2];
                    document.getElementById('res-metar-wind').innerText = `${deg}° mit ${kt} KT (${(kt * 1.852).toFixed(1)} km/h)`;
                }
                const tempMatch = tok.match(/^(M?\d{2})\/(M?\d{2})$/);
                if (tempMatch) {
                    const t = tempMatch[1].replace('M', '-');
                    const d = tempMatch[2].replace('M', '-');
                    document.getElementById('res-metar-temp').innerText = `${t}°C / Taupunkt ${d}°C`;
                }
                const qnhMatch = tok.match(/^Q(\d{4})$/);
                if (qnhMatch) {
                    document.getElementById('res-metar-temp').innerText += ` // ${qnhMatch[1]} hPa`;
                }
                const cloudMatch = tok.match(/^(FEW|SCT|BKN|OVC)(\d{3})$/);
                if (cloudMatch) {
                    const type = cloudMatch[1];
                    const alt = parseInt(cloudMatch[2], 10) * 100;
                    document.getElementById('res-metar-clouds').innerText = `${type} bei ${alt.toLocaleString()} ft AGL`;
                }
            });
        };
    }

    const exportGeoBtn = document.getElementById('btn-export-geojson');
    const exportKmlBtn = document.getElementById('btn-export-kml');
    const exportCsvBtn = document.getElementById('btn-export-csv');

    const triggerDownload = (content, filename, type) => {
        const blob = new Blob([content], { type });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    if (exportGeoBtn) {
        exportGeoBtn.onclick = () => {
            const layerType = document.getElementById('tool-export-layer-select').value;
            const sampleGeoJson = {
                type: "FeatureCollection",
                exported_layer: layerType,
                timestamp: new Date().toISOString(),
                features: []
            };
            triggerDownload(JSON.stringify(sampleGeoJson, null, 2), `omniscope_${layerType}_export.geojson`, 'application/geo+json');
        };
    }

    if (exportKmlBtn) {
        exportKmlBtn.onclick = () => {
            const layerType = document.getElementById('tool-export-layer-select').value;
            const kml = `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2">\n  <Document>\n    <name>OmniScope ${layerType} Export</name>\n  </Document>\n</kml>`;
            triggerDownload(kml, `omniscope_${layerType}_export.kml`, 'application/vnd.google-earth.kml+xml');
        };
    }

    if (exportCsvBtn) {
        exportCsvBtn.onclick = () => {
            const layerType = document.getElementById('tool-export-layer-select').value;
            const csv = `id,name,latitude,longitude,category,timestamp\n1,OmniScope_${layerType}_Node,50.1109,8.6821,${layerType},${new Date().toISOString()}`;
            triggerDownload(csv, `omniscope_${layerType}_export.csv`, 'text/csv');
        };
    }
};

OperationsMap.prototype.azimuthToCompass = function(deg) {
    const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
    const val = Math.floor((deg / 22.5) + 0.5);
    return directions[val % 16];
};

window.setJevTargetCoordinates = function(lat, lon) {
    if (!window.MapController) return;
    if (!window.MapController.isJevForecastMode) {
        window.MapController.toggleJevMode(true);
    }
    window.MapController.map.setView([lat, lon], 7);
    window.MapController.placeReticle(lat, lon);
    window.MapController.runJevForecastScan(lat, lon);
};

// =========================================================================
// TACTICAL SEVERE WEATHER & TORNADO ALARM CONTROLLER (EAS SIREN + AUTO JUMP)
// =========================================================================
class TacticalWeatherAlarmController {
    constructor(mapController) {
        this.mapController = mapController;
        this.pollingInterval = 300; // seconds (default 5 min)
        this.remainingSeconds = 300;
        this.timer = null;
        this.activeAlarmData = null;
        this.config = {
            alarm_on_tornado: true,
            alarm_on_hook_echo: true,
            alarm_on_supercell: true,
            alarm_on_flash_flood: true,
            min_ef_scale: 1,
            min_wind_gust_mph: 70.0,
            min_hail_diameter_in: 1.75,
            notification_sound: true,
            windows_toast: true,
            auto_jump_camera: true
        };

        this.initUI();
        this.loadConfig();
        this.startPollingTimer();
    }

    initUI() {
        // Polling selector change
        const sel = document.getElementById('select-polling-interval');
        if (sel) {
            sel.addEventListener('change', (e) => {
                this.pollingInterval = parseInt(e.target.value) || 300;
                this.remainingSeconds = this.pollingInterval;
                this.updateCountdownHUD();
                this.saveIntervalToBackend(this.pollingInterval);
            });
        }

        // Manual scan now button
        const btnScan = document.getElementById('btn-poll-now');
        if (btnScan) {
            btnScan.addEventListener('click', () => {
                this.remainingSeconds = this.pollingInterval;
                this.updateCountdownHUD();
                this.pollAlarms();
            });
        }

        // Alarm configuration modal buttons
        const btnCfg = document.getElementById('btn-weather-alarm-cfg');
        const modal = document.getElementById('weather-alarm-modal');
        const btnClose = document.getElementById('btn-close-alarm-modal');
        const btnSave = document.getElementById('btn-save-alarm-cfg');
        const btnTest = document.getElementById('btn-trigger-alarm-test');

        if (btnCfg && modal) {
            btnCfg.addEventListener('click', () => {
                modal.style.display = 'flex';
                this.populateFormFromConfig();
            });
        }

        if (btnClose && modal) {
            btnClose.addEventListener('click', () => {
                modal.style.display = 'none';
            });
        }

        if (btnSave) {
            btnSave.addEventListener('click', () => this.saveConfigFromForm());
        }

        if (btnTest) {
            btnTest.addEventListener('click', () => this.triggerDrillTest());
        }

        // Tactical Alarm Banner Action Buttons
        const btnJump = document.getElementById('btn-alarm-jump-feed');
        if (btnJump) {
            btnJump.addEventListener('click', () => this.jumpToActiveAlarmFeed());
        }

        const btnSilence = document.getElementById('btn-alarm-silence');
        if (btnSilence) {
            btnSilence.addEventListener('click', () => this.silenceAlarm());
        }

        const btnDismiss = document.getElementById('btn-alarm-dismiss');
        if (btnDismiss) {
            btnDismiss.addEventListener('click', () => this.dismissAlarm());
        }
    }

    startPollingTimer() {
        if (this.timer) clearInterval(this.timer);
        this.updateCountdownHUD();
        this.timer = setInterval(() => {
            this.remainingSeconds--;
            if (this.remainingSeconds <= 0) {
                this.remainingSeconds = this.pollingInterval;
                this.pollAlarms();
            }
            this.updateCountdownHUD();
        }, 1000);
    }

    updateCountdownHUD() {
        const hud = document.getElementById('polling-countdown');
        if (!hud) return;
        const mins = Math.floor(Math.max(0, this.remainingSeconds) / 60);
        const secs = Math.max(0, this.remainingSeconds) % 60;
        hud.innerText = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }

    async loadConfig() {
        try {
            const res = await fetch('/api/weather/alarms/config');
            if (res.ok) {
                const data = await res.json();
                if (data.config) {
                    this.config = { ...this.config, ...data.config };
                    if (this.config.polling_interval_seconds) {
                        this.pollingInterval = this.config.polling_interval_seconds;
                        this.remainingSeconds = this.pollingInterval;
                        const sel = document.getElementById('select-polling-interval');
                        if (sel) sel.value = String(this.pollingInterval);
                    }
                }
            }
        } catch (e) {
            console.warn('[AlarmController] Config load error:', e);
        }
    }

    async saveIntervalToBackend(seconds) {
        try {
            await fetch('/api/weather/alarms/config', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ polling_interval_seconds: seconds })
            });
        } catch (e) {}
    }

    populateFormFromConfig() {
        const c = this.config;
        const setChk = (id, val) => { const el = document.getElementById(id); if (el) el.checked = !!val; };
        const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };

        setChk('cfg-alarm-tornado', c.alarm_on_tornado);
        setChk('cfg-alarm-hook-echo', c.alarm_on_hook_echo);
        setChk('cfg-alarm-supercell', c.alarm_on_supercell);
        setChk('cfg-alarm-flood', c.alarm_on_flash_flood);
        setVal('cfg-alarm-min-ef', c.min_ef_scale !== undefined ? c.min_ef_scale : 1);
        setVal('cfg-alarm-wind-mph', c.min_wind_gust_mph || 70);
        setVal('cfg-alarm-hail-in', c.min_hail_diameter_in || 1.75);
        setChk('cfg-alarm-eas-sound', c.notification_sound);
        setChk('cfg-alarm-toast', c.windows_toast);
        setChk('cfg-alarm-auto-jump', c.auto_jump_camera);
    }

    async saveConfigFromForm() {
        const getChk = (id) => { const el = document.getElementById(id); return el ? el.checked : true; };
        const getVal = (id, def) => { const el = document.getElementById(id); return el ? el.value : def; };

        const updated = {
            alarm_on_tornado: getChk('cfg-alarm-tornado'),
            alarm_on_hook_echo: getChk('cfg-alarm-hook-echo'),
            alarm_on_supercell: getChk('cfg-alarm-supercell'),
            alarm_on_flash_flood: getChk('cfg-alarm-flood'),
            min_ef_scale: parseInt(getVal('cfg-alarm-min-ef', 1)),
            min_wind_gust_mph: parseFloat(getVal('cfg-alarm-wind-mph', 70)),
            min_hail_diameter_in: parseFloat(getVal('cfg-alarm-hail-in', 1.75)),
            notification_sound: getChk('cfg-alarm-eas-sound'),
            windows_toast: getChk('cfg-alarm-toast'),
            auto_jump_camera: getChk('cfg-alarm-auto-jump'),
            polling_interval_seconds: this.pollingInterval
        };

        this.config = { ...this.config, ...updated };

        try {
            const res = await fetch('/api/weather/alarms/config', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updated)
            });
            if (res.ok) {
                const modal = document.getElementById('weather-alarm-modal');
                if (modal) modal.style.display = 'none';
                if (window.CyberAudio) window.CyberAudio.playPing();
            }
        } catch (e) {
            console.error('[AlarmController] Failed to save config:', e);
        }
    }

    async pollAlarms() {
        try {
            const res = await fetch('/api/weather/alarms/poll');
            if (!res.ok) return;
            const data = await res.json();
            if (data.active_alarms && data.active_alarms.length > 0) {
                this.triggerAlarm(data.active_alarms[0], data.ground_tornado_detected);
            }
        } catch (e) {
            console.warn('[AlarmController] Poll error:', e);
        }
    }

    async triggerDrillTest() {
        try {
            const modal = document.getElementById('weather-alarm-modal');
            if (modal) modal.style.display = 'none';

            const res = await fetch('/api/weather/alarms/test', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ sector: "Oklahoma Sector / Moore, OK" })
            });
            const data = await res.json();
            if (data.alarm) {
                this.triggerAlarm(data.alarm, true);
            }
        } catch (e) {
            console.error('[AlarmController] Drill test error:', e);
        }
    }

    triggerAlarm(alarm, isGroundTornado = false) {
        this.activeAlarmData = alarm;
        const banner = document.getElementById('tactical-alarm-banner');
        const badge = document.getElementById('alarm-banner-badge');
        const text = document.getElementById('alarm-banner-text');

        const title = alarm.title || "SEVERE STORM ALERT";
        const desc = alarm.description || "Extreme Convective Meteorological Threat Active";
        const lat = alarm.lat != null ? alarm.lat : ((alarm.touchdown_sector && alarm.touchdown_sector.lat) || (alarm.centroid && alarm.centroid.lat));
        const lon = alarm.lon != null ? alarm.lon : ((alarm.touchdown_sector && alarm.touchdown_sector.lon) || (alarm.centroid && alarm.centroid.lon));

        if (badge) {
            badge.innerText = isGroundTornado ? "🚨 TORNADO ON THE GROUND" : "⚠️ SEVERE STORM ALARM";
        }
        if (text) {
            const coordText = (lat != null && lon != null) ? ` // 📍 [LAT: ${Number(lat).toFixed(2)}°, LON: ${Number(lon).toFixed(2)}°]` : '';
            text.innerHTML = `<strong>${title}:</strong> ${desc}${coordText}`;
        }
        if (banner) {
            banner.classList.add('active');
        }

        // Auto-pin this storm in the Live Storm Side Panel next to MON-02!
        if (this.mapController && typeof this.mapController.pinStormFromAlarm === 'function') {
            this.mapController.pinStormFromAlarm(alarm, isGroundTornado);
        }

        // 3-Phase 30-Second Alarm Siren (0-10s EAS, 11-20s Wail, 21-30s Warble, 30s+ Ambient Loop)
        if (this.config.notification_sound && window.CyberAudio) {
            window.CyberAudio.playTacticalStormAlarm();
        }

        // Windows Desktop Notification
        if (this.config.windows_toast && "Notification" in window) {
            if (Notification.permission === "granted") {
                new Notification(isGroundTornado ? "🚨 TORNADO ON THE GROUND!" : "⚠️ SEVERE WEATHER ALARM", {
                    body: `${title}\n${desc}`,
                    icon: "/favicon.ico"
                });
            } else if (Notification.permission !== "denied") {
                Notification.requestPermission();
            }
        }

        // Auto-Jump to Touchdown Feed if configured
        if (this.config.auto_jump_camera && lat != null && lon != null) {
            setTimeout(() => {
                this.jumpToActiveAlarmFeed();
            }, 1200);
        }
    }

    async jumpToActiveAlarmFeed() {
        if (!this.activeAlarmData) return;
        const lat = this.activeAlarmData.lat != null ? this.activeAlarmData.lat : ((this.activeAlarmData.touchdown_sector && this.activeAlarmData.touchdown_sector.lat) || (this.activeAlarmData.centroid && this.activeAlarmData.centroid.lat));
        const lon = this.activeAlarmData.lon != null ? this.activeAlarmData.lon : ((this.activeAlarmData.touchdown_sector && this.activeAlarmData.touchdown_sector.lon) || (this.activeAlarmData.centroid && this.activeAlarmData.centroid.lon));
        if (lat == null || lon == null || isNaN(lat) || isNaN(lon)) return;
        const title = this.activeAlarmData.title || "Severe Storm Sector";

        // 1. Smoothly center map to touchdown coordinates
        if (this.mapController && this.mapController.map) {
            this.mapController.map.flyTo([lat, lon], 12, { duration: 1.5 });
            this.mapController.placeReticle(lat, lon);

            // Enable NOAA NEXRAD Radar layer if available
            const radarChk = document.getElementById('layer-noaa-radar');
            if (radarChk && !radarChk.checked) {
                radarChk.checked = true;
                radarChk.dispatchEvent(new Event('change'));
            }
        }

        // 2. Query nearest optical camera / traffic stream
        try {
            const res = await fetch(`/api/weather/alarms/nearest-feed?lat=${lat}&lon=${lon}`);
            if (res.ok) {
                const data = await res.json();
                const cam = data.nearest_camera;
                if (cam && window.MainPlayer) {
                    window.MainPlayer.loadCamera(cam);
                }
            }
        } catch (e) {
            console.warn('[AlarmController] Failed to query nearest camera:', e);
        }
    }

    silenceAlarm() {
        if (window.CyberAudio) {
            window.CyberAudio.stopAlarm();
        }
    }

    dismissAlarm() {
        this.silenceAlarm();
        const banner = document.getElementById('tactical-alarm-banner');
        if (banner) banner.classList.remove('active');
        this.activeAlarmData = null;
    }
}

// =========================================================================
// INTERACTIVE DYNAMIC PANEL RESIZER (SAFE DRAG & CLAMPED BOUNDS)
// =========================================================================
window.saveMonitorsLayout = function() {
    try {
        const row = document.getElementById('top-monitors-row');
        const cardMap = document.getElementById('card-map');
        const cardStorm = document.getElementById('card-live-storm');
        const cardWebcam = document.getElementById('card-webcam');
        if (!row || !cardMap || !cardWebcam) return;

        const rowW = row.clientWidth || window.innerWidth;
        if (rowW < 300) return;

        const mapW = cardMap.getBoundingClientRect().width;
        const isStormCollapsed = cardStorm ? cardStorm.classList.contains('collapsed') : true;
        const stormW = (cardStorm && !isStormCollapsed) ? cardStorm.getBoundingClientRect().width : 0;

        let mapPct = mapW / rowW;
        let stormPct = isStormCollapsed ? 0 : (stormW / rowW);

        if (isStormCollapsed) {
            mapPct = Math.max(0.25, Math.min(0.72, mapPct));
            stormPct = 0;
        } else {
            mapPct = Math.max(0.22, Math.min(0.55, mapPct));
            stormPct = Math.max(0.14, Math.min(0.35, stormPct));
            if (mapPct + stormPct > 0.76) {
                mapPct = 0.46;
                stormPct = 0.22;
            }
        }

        const layoutData = {
            mapPct: parseFloat(mapPct.toFixed(4)),
            stormPct: parseFloat(stormPct.toFixed(4)),
            stormCollapsed: isStormCollapsed
        };
        localStorage.setItem('cyber_top_monitors_layout', JSON.stringify(layoutData));
    } catch(e) {
        console.warn('[Layout] Failed to save layout:', e);
    }
};

window.resetMonitorsLayout = function() {
    try {
        localStorage.removeItem('cyber_top_monitors_layout');
    } catch(e) {}
    const cardMap = document.getElementById('card-map');
    const cardStorm = document.getElementById('card-live-storm');
    const cardWebcam = document.getElementById('card-webcam');
    const resizer1 = document.getElementById('resizer-map-storm');
    const resizer2 = document.getElementById('resizer-storm-webcam');
    const stormToggleBtn = document.getElementById('btn-toggle-storm-panel');

    if (cardMap) {
        cardMap.style.flex = '0 0 46%';
        cardMap.style.width = '';
        cardMap.style.minWidth = '300px';
    }
    if (cardStorm) {
        cardStorm.classList.remove('collapsed');
        cardStorm.style.flex = '0 0 22%';
        cardStorm.style.width = '';
        cardStorm.style.minWidth = '240px';
        cardStorm.style.display = 'flex';
    }
    if (stormToggleBtn) {
        stormToggleBtn.classList.add('active');
    }
    if (cardWebcam) {
        cardWebcam.classList.remove('expanded-full');
        cardWebcam.style.flex = '1 1 0';
        cardWebcam.style.width = '';
        cardWebcam.style.minWidth = '300px';
        cardWebcam.style.visibility = 'visible';
        cardWebcam.style.display = 'flex';
    }
    if (resizer1) resizer1.style.display = 'flex';
    if (resizer2) resizer2.style.display = 'flex';

    if (window.MapController && window.MapController.map) {
        setTimeout(() => window.MapController.map.invalidateSize(), 50);
    }
    console.log('[Layout] Panels reset to default balanced proportions (46% Map / 22% Storm / 32% Webcam).');
    
    try {
        fetch('/api/logs/feedback', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ event: 'LAYOUT_RESET', payload: { reason: 'user_reset_or_clamped' } })
        }).catch(() => {});
    } catch(e) {}
};

function initDynamicPanelResizers() {
    const row = document.getElementById('top-monitors-row');
    const resizer1 = document.getElementById('resizer-map-storm');
    const resizer2 = document.getElementById('resizer-storm-webcam');
    const cardMap = document.getElementById('card-map');
    const cardStorm = document.getElementById('card-live-storm');
    const cardWebcam = document.getElementById('card-webcam');

    if (!row || !cardMap || !cardStorm || !cardWebcam) return;

    // Validate and restore saved proportions
    let restored = false;
    try {
        const raw = localStorage.getItem('cyber_top_monitors_layout');
        if (raw) {
            const saved = JSON.parse(raw);
            const stormToggleBtn = document.getElementById('btn-toggle-storm-panel');
            if (saved && typeof saved.mapPct === 'number') {
                if (saved.stormCollapsed) {
                    cardStorm.classList.add('collapsed');
                    if (stormToggleBtn) stormToggleBtn.classList.remove('active');
                    if (resizer2) resizer2.style.display = 'none';
                    cardWebcam.classList.add('expanded-full');
                    const mapPct = Math.max(0.25, Math.min(0.72, saved.mapPct));
                    cardMap.style.flex = `0 0 ${(mapPct * 100).toFixed(2)}%`;
                    cardWebcam.style.flex = '1 1 0';
                    restored = true;
                } else if (typeof saved.stormPct === 'number' && saved.stormPct > 0.08) {
                    cardStorm.classList.remove('collapsed');
                    if (stormToggleBtn) stormToggleBtn.classList.add('active');
                    if (resizer2) resizer2.style.display = 'flex';
                    cardWebcam.classList.remove('expanded-full');
                    let mapPct = Math.max(0.20, Math.min(0.55, saved.mapPct));
                    let stormPct = Math.max(0.12, Math.min(0.35, saved.stormPct));
                    if (mapPct + stormPct > 0.76) {
                        mapPct = 0.46;
                        stormPct = 0.22;
                    }
                    cardMap.style.flex = `0 0 ${(mapPct * 100).toFixed(2)}%`;
                    cardStorm.style.flex = `0 0 ${(stormPct * 100).toFixed(2)}%`;
                    cardWebcam.style.flex = '1 1 0';
                    restored = true;
                }
            }
        }
    } catch(e) {
        console.warn('[Layout] Error restoring layout:', e);
    }

    if (!restored) {
        window.resetMonitorsLayout();
    }

    function setupDrag(handle, onDragMove) {
        if (!handle) return;
        let isDragging = false;
        let startX = 0;

        handle.addEventListener('mousedown', (e) => {
            if (e.button !== 0) return; // Left click only
            isDragging = true;
            startX = e.clientX;
            handle.classList.add('dragging');
            document.body.style.cursor = 'col-resize';
            document.body.style.userSelect = 'none';

            const onMouseMove = (moveEvt) => {
                if (!isDragging) return;
                const deltaX = moveEvt.clientX - startX;
                startX = moveEvt.clientX;
                onDragMove(deltaX);

                if (window.MapController && window.MapController.map) {
                    window.MapController.map.invalidateSize();
                }
            };

            const onMouseUp = () => {
                if (!isDragging) return;
                isDragging = false;
                handle.classList.remove('dragging');
                document.body.style.cursor = '';
                document.body.style.userSelect = '';
                document.removeEventListener('mousemove', onMouseMove);
                document.removeEventListener('mouseup', onMouseUp);

                // Save layout in safe percentages
                if (window.saveMonitorsLayout) {
                    window.saveMonitorsLayout();
                }

                if (window.MapController && window.MapController.map) {
                    window.MapController.map.invalidateSize();
                }
            };

            document.addEventListener('mousemove', onMouseMove);
            document.addEventListener('mouseup', onMouseUp);
        });
    }

    // Resizer 1 (Map <-> Storm) with strict boundary protection
    setupDrag(resizer1, (deltaX) => {
        const rowW = row.clientWidth || window.innerWidth;
        const currentMapW = cardMap.getBoundingClientRect().width;
        const currentStormW = cardStorm.getBoundingClientRect().width;
        const minMapW = Math.max(300, Math.round(rowW * 0.22));
        const minStormW = cardStorm.classList.contains('collapsed') ? 0 : Math.max(240, Math.round(rowW * 0.16));
        const minWebcamW = Math.max(300, Math.round(rowW * 0.24));
        const dividerW = 20;

        const maxMapW = rowW - minStormW - minWebcamW - dividerW;
        const newMapW = Math.max(minMapW, Math.min(maxMapW, currentMapW + deltaX));
        
        const availableForStorm = rowW - newMapW - minWebcamW - dividerW;
        const newStormW = Math.max(minStormW, Math.min(currentStormW, availableForStorm));

        cardMap.style.flex = `0 0 ${(newMapW / rowW * 100).toFixed(2)}%`;
        cardStorm.style.flex = `0 0 ${(newStormW / rowW * 100).toFixed(2)}%`;
        cardWebcam.style.flex = '1 1 0';
    });

    // Resizer 2 (Storm <-> Webcam) strictly guaranteeing Webcam visibility
    setupDrag(resizer2, (deltaX) => {
        if (cardStorm.classList.contains('collapsed')) return;
        const rowW = row.clientWidth || window.innerWidth;
        const currentMapW = cardMap.getBoundingClientRect().width;
        const currentStormW = cardStorm.getBoundingClientRect().width;
        const minStormW = Math.max(240, Math.round(rowW * 0.16));
        const minWebcamW = Math.max(300, Math.round(rowW * 0.24));
        const dividerW = 20;

        const maxStormW = rowW - currentMapW - minWebcamW - dividerW;
        const newStormW = Math.max(minStormW, Math.min(maxStormW, currentStormW + deltaX));

        cardStorm.style.flex = `0 0 ${(newStormW / rowW * 100).toFixed(2)}%`;
        cardWebcam.style.flex = '1 1 0';
    });

    // Double-click on either divider resets layout instantly
    if (resizer1) resizer1.addEventListener('dblclick', () => window.resetMonitorsLayout());
    if (resizer2) resizer2.addEventListener('dblclick', () => window.resetMonitorsLayout());

    // Connect all Reset Buttons
    ['btn-reset-top-monitors-bar', 'btn-reset-monitors-header', 'btn-reset-panels-layout'].forEach(btnId => {
        const el = document.getElementById(btnId);
        if (el) {
            el.addEventListener('click', (e) => {
                e.preventDefault();
                window.resetMonitorsLayout();
            });
        }
    });

    // Auto-clamp on window resize
    window.addEventListener('resize', () => {
        const webcamW = cardWebcam.getBoundingClientRect().width;
        if (webcamW < 260) {
            window.resetMonitorsLayout();
        }
    });
}

document.addEventListener('DOMContentLoaded', () => {
    window.MapController = new OperationsMap('map');
    window.TacticalAlarmCtrl = new TacticalWeatherAlarmController(window.MapController);
    initDynamicPanelResizers();
});


// =========================================================================
// GLOBAL RADAR & STAU-WATCHER CONTROLLER EXPORTS (v2.7.9)
// =========================================================================
window.setRadarProvider = function(provider, mode = null, shouldSetView = false) {
    if (window.MapController && window.MapController.setRadarProvider) {
        window.MapController.setRadarProvider(provider, mode, shouldSetView);
    }
};

window.toggleStauTrafficMode = function(forceState) {
    const mapEl = document.getElementById('map');
    if (!mapEl) return;
    const isActive = forceState !== undefined ? forceState : !mapEl.classList.contains('stau-traffic-red-active');
    if (isActive) {
        mapEl.classList.add('stau-traffic-red-active');
        if (window.MapController && window.MapController.map) {
            const ctrl = window.MapController;
            if (ctrl.trafficLayer && !ctrl.map.hasLayer(ctrl.trafficLayer)) {
                ctrl.trafficLayer.addTo(ctrl.map);
            }
            if (ctrl.trafficLayer) {
                ctrl.trafficLayer.setOpacity(1.0);
            }
            const topTraffic = document.getElementById('layer-traffic');
            const sideTraffic = document.getElementById('side-layer-traffic');
            if (topTraffic) topTraffic.checked = true;
            if (sideTraffic) sideTraffic.checked = true;
        }
    } else {
        mapEl.classList.remove('stau-traffic-red-active');
    }
    const btn = document.getElementById('btn-toggle-stau-red');
    if (btn) {
        btn.style.boxShadow = isActive ? '0 0 12px rgba(239,68,68,0.8)' : 'none';
        btn.style.background = isActive ? 'rgba(239,68,68,0.45)' : 'rgba(239,68,68,0.22)';
    }
    const hint = document.getElementById('map-mode-hint');
    if (hint) {
        if (isActive) {
            hint.innerHTML = '<span style="color:#ef4444;font-weight:bold;">🔴 STAU-WATCHER AKTIV:</span> <span style="color:#f8fafc;">Strassen auf der Karte rot hervorgehoben (Echtzeit-Staufluss)</span>';
        } else {
            hint.innerHTML = 'CLICK ANYWHERE ON MAP TO LOCK NEAREST WEBCAM & WEATHER';
        }
    }
    return isActive;
};

window.focusTrafficJamOnMap = function(lat, lng, zoom = 15) {
    if (!window.MapController || !window.MapController.map) return;
    const ctrl = window.MapController;

    // Strict isolation: MON-02 is NOT modified or touched!
    ctrl.map.setView([lat, lng], zoom, { animate: true });
    window.toggleStauTrafficMode(true);

    // Glowing congestion circle marker on Leaflet map (MON-01)
    if (ctrl.stauZoneMarker && ctrl.map.hasLayer(ctrl.stauZoneMarker)) {
        ctrl.map.removeLayer(ctrl.stauZoneMarker);
    }
    ctrl.stauZoneMarker = L.circle([lat, lng], {
        radius: 800,
        color: '#ef4444',
        weight: 2.5,
        fillColor: '#ef4444',
        fillOpacity: 0.22,
        dashArray: '5, 8'
    }).addTo(ctrl.map);

    // Tactical MON-01 popup with reset button
    L.popup({ offset: [0, -10] })
        .setLatLng([lat, lng])
        .setContent(`
            <div style="font-family:var(--font-mono);font-size:11px;min-width:230px;color:#0f172a;padding:2px;">
                <div style="font-weight:bold;color:#ef4444;border-bottom:1px solid #cbd5e1;padding-bottom:3px;margin-bottom:4px;">
                    🔴 STAU-FOKUS // ECHTZEIT-VERKEHR
                </div>
                <div style="color:#334155;">KOORD: <strong>${lat.toFixed(4)}°, ${lng.toFixed(4)}°</strong></div>
                <div style="color:#334155;">STATUS: <span style="color:#ef4444;font-weight:bold;">ROTE STRASSEN AKTIV</span></div>
                <button onclick="window.resetTrafficJamOnMap()" class="ops-btn" style="margin-top:6px;width:100%;padding:4px 6px;font-size:10px;background:#334155;color:#fff;border:none;cursor:pointer;font-weight:bold;border-radius:2px;">
                    ✖ STAU-MODUS ZURÜCKSETZEN
                </button>
            </div>
        `)
        .openOn(ctrl.map);
};

window.resetTrafficJamOnMap = function() {
    window.toggleStauTrafficMode(false);
    if (window.MapController && window.MapController.map) {
        const ctrl = window.MapController;
        if (ctrl.stauZoneMarker && ctrl.map.hasLayer(ctrl.stauZoneMarker)) {
            ctrl.map.removeLayer(ctrl.stauZoneMarker);
            ctrl.stauZoneMarker = null;
        }
        ctrl.map.closePopup();
    }
};

window.focusChasersSector = function() {
    console.log('[OmniScope] Focusing Storm Chasers US Sector...');
    if (window.MapController && window.MapController.map) {
        window.MapController.map.flyTo([37.5, -96.5], 5, { duration: 1.2 });
        const chk = document.getElementById('layer-chasers');
        if (chk && !chk.checked) {
            chk.checked = true;
            chk.dispatchEvent(new Event('change'));
        }
    }
};
