/**
 * OmniScope OSINT // Automated Mesocyclone, Tornado & Velocity Couplet Detector (v1.0)
 * Multi-Source Fusion: NOAA NWS + OpenGeo NEXRAD Velocity / Dual-Pol + IEM LSR + Spotter + Open-Meteo CAPE/Shear
 * Color Tiers:
 *   - Stage 1 GREEN  (#22c55e): Tornado Risk / In-Cloud Mesocyclone
 *   - Stage 2 YELLOW (#eab308): Probable Tornado / Strong Couplet / Possible Touchdown
 *   - Stage 3 RED    (#ef4444): Confirmed Tornado on Ground (Observed / TDS / LSR Verified)
 *   - Override PURPLE (#a855f7): Heading Toward Inhabited City / Metro Sector
 */
(function (globalScope) {
    'use strict';

    const DETECTOR_CITIES = [
        // Tornado Alley & Southern Plains
        ['Oklahoma City', 'OK', 35.4676, -97.5164, 3], ['Moore', 'OK', 35.3395, -97.4867, 2],
        ['Norman', 'OK', 35.2226, -97.4395, 2], ['Tulsa', 'OK', 36.1540, -95.9928, 3],
        ['El Reno', 'OK', 35.5323, -97.9550, 2], ['Lawton', 'OK', 34.6036, -98.3959, 2],
        ['Enid', 'OK', 36.3956, -97.8784, 1], ['Stillwater', 'OK', 36.1156, -97.0584, 2],
        ['Dallas', 'TX', 32.7767, -96.7970, 3], ['Fort Worth', 'TX', 32.7555, -97.3308, 3],
        ['Arlington', 'TX', 32.7357, -97.1081, 3], ['Wichita Falls', 'TX', 33.9137, -98.4934, 2],
        ['Lubbock', 'TX', 33.5779, -101.8552, 2], ['Amarillo', 'TX', 35.2220, -101.8313, 2],
        ['Abilene', 'TX', 32.4487, -99.7331, 2], ['Midland', 'TX', 31.9973, -102.0779, 2],
        ['San Angelo', 'TX', 31.4638, -100.4370, 2], ['Waco', 'TX', 31.5493, -97.1467, 2],
        ['Austin', 'TX', 30.2672, -97.7431, 3], ['San Antonio', 'TX', 29.4241, -98.4936, 3],
        ['Houston', 'TX', 29.7604, -95.3698, 3], ['Tyler', 'TX', 32.3513, -95.3011, 2],
        ['Wichita', 'KS', 37.6872, -97.3301, 3], ['Topeka', 'KS', 39.0473, -95.6752, 2],
        ['Dodge City', 'KS', 37.7528, -100.0171, 1], ['Salina', 'KS', 38.8403, -97.6114, 1],
        ['Greensburg', 'KS', 37.6028, -99.2923, 1], ['Kansas City', 'MO', 39.0997, -94.5786, 3],
        ['Joplin', 'MO', 37.0842, -94.5133, 2], ['Springfield', 'MO', 37.2090, -93.2923, 2],
        ['St. Louis', 'MO', 38.6270, -90.1994, 3], ['Columbia', 'MO', 38.9517, -92.3341, 2],
        ['Omaha', 'NE', 41.2565, -95.9345, 3], ['Lincoln', 'NE', 40.8136, -96.7026, 2],
        ['Grand Island', 'NE', 40.9264, -98.3420, 1], ['North Platte', 'NE', 41.1239, -100.7654, 1],
        ['Des Moines', 'IA', 41.5868, -93.6250, 3], ['Cedar Rapids', 'IA', 41.9779, -91.6656, 2],
        ['Sioux Falls', 'SD', 43.5460, -96.7313, 2], ['Rapid City', 'SD', 44.0805, -103.2310, 2],
        ['Fargo', 'ND', 46.8772, -96.7898, 2], ['Bismarck', 'ND', 46.8083, -100.7837, 2],
        // Dixie Alley, Midwest & Southeast
        ['Little Rock', 'AR', 34.7465, -92.2896, 3], ['Fort Smith', 'AR', 35.3859, -94.3985, 2],
        ['Jonesboro', 'AR', 35.8423, -90.7043, 2], ['Mayfield', 'KY', 36.7417, -88.6367, 1],
        ['Bowling Green', 'KY', 36.9685, -86.4808, 2], ['Louisville', 'KY', 38.2527, -85.7585, 3],
        ['Lexington', 'KY', 38.0406, -84.5037, 2], ['Nashville', 'TN', 36.1627, -86.7816, 3],
        ['Memphis', 'TN', 35.1495, -90.0490, 3], ['Knoxville', 'TN', 35.9606, -83.9207, 2],
        ['Chattanooga', 'TN', 35.0456, -85.3097, 2], ['Jackson', 'MS', 32.2988, -90.1848, 2],
        ['Tupelo', 'MS', 34.2576, -88.7034, 1], ['Hattiesburg', 'MS', 31.3271, -89.2903, 1],
        ['Birmingham', 'AL', 33.5186, -86.8104, 3], ['Tuscaloosa', 'AL', 33.2098, -87.5692, 2],
        ['Huntsville', 'AL', 34.7304, -86.5861, 2], ['Montgomery', 'AL', 32.3792, -86.3077, 2],
        ['Mobile', 'AL', 30.6954, -88.0399, 2], ['Shreveport', 'LA', 32.5252, -93.7502, 2],
        ['Baton Rouge', 'LA', 30.4515, -91.1871, 2], ['New Orleans', 'LA', 29.9511, -90.0715, 3],
        ['Atlanta', 'GA', 33.7490, -84.3880, 3], ['Macon', 'GA', 32.8407, -83.6324, 2],
        ['Savannah', 'GA', 32.0809, -81.0912, 2], ['Jacksonville', 'FL', 30.3322, -81.6557, 3],
        ['Tampa', 'FL', 27.9506, -82.4572, 3], ['Orlando', 'FL', 28.5383, -81.3792, 3],
        ['Miami', 'FL', 25.7617, -80.1918, 3], ['Tallahassee', 'FL', 30.4383, -84.2807, 2],
        ['Charlotte', 'NC', 35.2271, -80.8431, 3], ['Raleigh', 'NC', 35.7796, -78.6382, 3],
        ['Columbia', 'SC', 34.0007, -81.0348, 2], ['Charleston', 'SC', 32.7765, -79.9311, 2],
        // Midwest, Great Lakes, East & West
        ['Chicago', 'IL', 41.8781, -87.6298, 3], ['Peoria', 'IL', 40.6936, -89.5890, 2],
        ['Springfield', 'IL', 39.7817, -89.6501, 2], ['Indianapolis', 'IN', 39.7684, -86.1581, 3],
        ['Fort Wayne', 'IN', 41.0793, -85.1394, 2], ['Evansville', 'IN', 37.9716, -87.5711, 2],
        ['Columbus', 'OH', 39.9612, -82.9988, 3], ['Cincinnati', 'OH', 39.1031, -84.5120, 3],
        ['Cleveland', 'OH', 41.4993, -81.6944, 3], ['Dayton', 'OH', 39.7589, -84.1916, 2],
        ['Detroit', 'MI', 42.3314, -83.0458, 3], ['Grand Rapids', 'MI', 42.9634, -85.6681, 2],
        ['Milwaukee', 'WI', 43.0389, -87.9065, 3], ['Madison', 'WI', 43.0731, -89.4012, 2],
        ['Minneapolis', 'MN', 44.9778, -93.2650, 3], ['Denver', 'CO', 39.7392, -104.9903, 3],
        ['Colorado Springs', 'CO', 38.8339, -104.8214, 2], ['Albuquerque', 'NM', 35.0844, -106.6504, 3],
        ['Phoenix', 'AZ', 33.4484, -112.0740, 3], ['Tucson', 'AZ', 32.2226, -110.9747, 3],
        ['Las Vegas', 'NV', 36.1699, -115.1398, 3], ['Salt Lake City', 'UT', 40.7608, -111.8910, 3],
        ['Los Angeles', 'CA', 34.0522, -118.2437, 3], ['San Francisco', 'CA', 37.7749, -122.4194, 3],
        ['Seattle', 'WA', 47.6062, -122.3321, 3], ['Portland', 'OR', 45.5152, -122.6784, 3],
        ['New York', 'NY', 40.7128, -74.0060, 3], ['Philadelphia', 'PA', 39.9526, -75.1652, 3],
        ['Washington', 'DC', 38.9072, -77.0369, 3], ['Boston', 'MA', 42.3601, -71.0589, 3],
        // Europe / DACH
        ['Berlin', 'DE', 52.5200, 13.4050, 3], ['München', 'DE', 48.1351, 11.5820, 3],
        ['Hamburg', 'DE', 53.5511, 9.9937, 3], ['Frankfurt am Main', 'DE', 50.1109, 8.6821, 3],
        ['Köln', 'DE', 50.9375, 6.9603, 3], ['Stuttgart', 'DE', 48.7758, 9.1829, 3],
        ['Leipzig', 'DE', 51.3397, 12.3731, 2], ['Dresden', 'DE', 51.0504, 13.7373, 2],
        ['Nürnberg', 'DE', 49.4521, 11.0767, 2], ['Hannover', 'DE', 52.3759, 9.7320, 2],
        ['Wien', 'AT', 48.2082, 16.3738, 3], ['Innsbruck', 'AT', 47.2692, 11.4041, 2],
        ['Graz', 'AT', 47.0707, 15.4395, 2], ['Salzburg', 'AT', 47.8095, 13.0550, 2],
        ['Zürich', 'CH', 47.3769, 8.5417, 3], ['Basel', 'CH', 47.5596, 7.5886, 2],
        ['Genf', 'CH', 46.2044, 6.1432, 2], ['Paris', 'FR', 48.8566, 2.3522, 3],
        ['London', 'GB', 51.5072, -0.1276, 3], ['Amsterdam', 'NL', 52.3676, 4.9041, 3],
        ['Prag', 'CZ', 50.0755, 14.4378, 3], ['Warschau', 'PL', 52.2297, 21.0122, 3]
    ];

    const COMPASS_MAP = {
        N: 0, NNE: 22.5, NE: 45, ENE: 67.5, E: 90, ESE: 112.5, SE: 135, SSE: 157.5,
        S: 180, SSW: 202.5, SW: 225, WSW: 247.5, W: 270, WNW: 292.5, NW: 315, NNW: 337.5,
        NORTH: 0, NORTHEAST: 45, EAST: 90, SOUTHEAST: 135, SOUTH: 180, SOUTHWEST: 225, WEST: 270, NORTHWEST: 315
    };

    const RAD_DEG = Math.PI / 180;

    function haversineKm(lat1, lon1, lat2, lon2) {
        const dLat = (lat2 - lat1) * RAD_DEG;
        const dLon = (lon2 - lon1) * RAD_DEG;
        const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * RAD_DEG) * Math.cos(lat2 * RAD_DEG) * Math.sin(dLon / 2) ** 2;
        return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    function bearingDeg(lat1, lon1, lat2, lon2) {
        const y = Math.sin((lon2 - lon1) * RAD_DEG) * Math.cos(lat2 * RAD_DEG);
        const x = Math.cos(lat1 * RAD_DEG) * Math.sin(lat2 * RAD_DEG) -
            Math.sin(lat1 * RAD_DEG) * Math.cos(lat2 * RAD_DEG) * Math.cos((lon2 - lon1) * RAD_DEG);
        return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
    }

    function angularDiffDeg(a, b) {
        const d = Math.abs(a - b) % 360;
        return d > 180 ? 360 - d : d;
    }

    /**
     * Extracts direction TOWARD which the storm moves (in degrees 0..360) and speed in knots.
     * Note: NWS `240DEG 35KT` means FROM 240 deg (moving TOWARD 60 deg ENE).
     * Text like `MOVING NORTHEAST AT 40 MPH` is already TOWARD direction.
     */
    function extractMotionVector(candidate) {
        if (!candidate || typeof candidate !== 'object') return { towardDeg: null, kts: null, rawLabel: null };
        if (candidate.motionTowardDeg != null && isFinite(candidate.motionTowardDeg)) {
            const kts = isFinite(candidate.motion_kts) ? Number(candidate.motion_kts) : (isFinite(candidate.motionKts) ? Number(candidate.motionKts) : null);
            return {
                towardDeg: ((Number(candidate.motionTowardDeg) % 360) + 360) % 360,
                kts,
                rawLabel: candidate.motion_vector || `${Math.round(((Number(candidate.motionTowardDeg) % 360) + 360) % 360)}° TOWARD${kts ? ` @ ${Math.round(kts)} KTS` : ''}`
            };
        }
        const mvStr = String(candidate.motion_vector || '');
        const degKt = mvStr.match(/(\d{1,3})[\s.]*DEG[\s.]+(\d{1,3})[\s.]*KT/i) || mvStr.match(/(\d{1,3})°(?:\s*[A-Z]{1,3})?\s*@\s*(\d{1,3})\s*KTS?/i);
        if (degKt) {
            // Standard meteorological vector `249DEG 29KT` is direction FROM; formatted `69° ENE @ 29 KTS` (with compass) or `TOWARD` is direction TOWARD
            const deg = parseInt(degKt[1], 10);
            const kts = parseInt(degKt[2], 10);
            const isAlreadyToward = /TOWARD|^\d+°\s+[A-Z]{1,3}\s+@/i.test(mvStr);
            const towardDeg = isAlreadyToward ? deg : (deg + 180) % 360;
            const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
            const cleanLabel = `${towardDeg}° ${dirs[Math.round(towardDeg / 22.5) % 16]} @ ${kts} KTS`;
            return { towardDeg, kts, rawLabel: cleanLabel };
        }
        if (candidate.motion_deg != null && isFinite(candidate.motion_deg)) {
            const deg = Number(candidate.motion_deg);
            const kts = isFinite(candidate.motion_kts) ? Number(candidate.motion_kts) : null;
            return {
                towardDeg: (deg + 180) % 360,
                kts,
                rawLabel: mvStr || `${Math.round(deg)}°${kts ? ` @ ${Math.round(kts)} KTS` : ''}`
            };
        }
        const text = `${candidate.headline || ''} ${candidate.description || ''}`;
        const mText = text.match(/MOVING\s+(NORTHWEST|NORTHEAST|SOUTHWEST|SOUTHEAST|NORTH|SOUTH|EAST|WEST|NNE|ENE|ESE|SSE|SSW|WSW|WNW|NNW)\s+AT\s+(\d{1,3})\s*(MPH|KT|KTS)/i);
        if (mText) {
            const dir = COMPASS_MAP[mText[1].toUpperCase()];
            const spd = parseInt(mText[2], 10);
            const unit = mText[3].toUpperCase();
            const kts = unit === 'MPH' ? Math.round(spd * 0.868976) : spd;
            if (dir !== undefined) {
                return { towardDeg: dir, kts, rawLabel: `${Math.round(dir)}° TOWARD @ ${kts} KTS` };
            }
        }
        return { towardDeg: null, kts: null, rawLabel: mvStr || null };
    }

    function analyzeCityTrajectory(lat, lon, towardDeg, speedKts, customCities = null) {
        if (!isFinite(lat) || !isFinite(lon) || towardDeg == null || !isFinite(towardDeg)) return null;
        const speedKmh = (speedKts != null && isFinite(speedKts) && speedKts > 0) ? (speedKts * 1.852) : 50;
        const horizonMin = 50;
        const maxRangeKm = Math.min(85, Math.max(22, speedKmh * (horizonMin / 60)));
        const list = Array.isArray(customCities) && customCities.length ? customCities : DETECTOR_CITIES;

        const matchedCities = [];
        for (let i = 0; i < list.length; i++) {
            const [city, state, cLat, cLon, popTier] = list[i];
            const distKm = haversineKm(lat, lon, cLat, cLon);
            if (distKm > maxRangeKm) continue;

            const brg = bearingDeg(lat, lon, cLat, cLon);
            const diffDeg = angularDiffDeg(towardDeg, brg);
            // Inside storm or heading directly toward city corridor (<= ~32 deg cone, <= 16 km cross-track)
            const crossTrackKm = distKm * Math.sin(diffDeg * RAD_DEG);
            const coneHalfWidth = Math.max(7.5, Math.min(16, distKm * 0.28));
            const isDirectHitZone = distKm <= 8;
            const headingMatch = isDirectHitZone || (diffDeg <= 32 && crossTrackKm <= coneHalfWidth);
            if (!headingMatch) continue;

            const etaMin = isDirectHitZone ? Math.max(1, Math.round((distKm / Math.max(25, speedKmh)) * 60)) : Math.max(3, Math.round((distKm / Math.max(25, speedKmh)) * 60));
            // Closest imminent city wins first unless cross-track is off-axis compared to a direct hit
            const scorePriority = (isDirectHitZone ? 500 : 0) + (popTier || 1) * 40 - distKm * 3 - crossTrackKm * 4;
            matchedCities.push({
                headingTowardCity: true,
                city,
                state,
                distKm: Math.round(distKm * 10) / 10,
                etaMin,
                crossTrackKm: Math.round(crossTrackKm * 10) / 10,
                diffDeg: Math.round(diffDeg),
                _prio: scorePriority
            });
        }
        if (!matchedCities.length) return null;
        matchedCities.sort((a, b) => b._prio - a._prio);
        const best = Object.assign({}, matchedCities[0]);
        delete best._prio;
        best.corridorCities = matchedCities.slice(0, 3).map(c => c.city);
        return best;
    }

    const DEFAULT_DETECTOR_CONFIG = {
        enabled: true,
        minConfidence: 25,
        triggers: {
            tornado: true,      // Tornado / Mesocyclone / Velocity Couplet (Green/Yellow/Red)
            supercell: true,    // Severe Supercells (Hail >= 1.5", Wind >= 65 mph, Hook Echo)
            cityThreat: true    // Purple City-Heading Priority Override
        }
    };

    /**
     * Core deterministic multi-signal Tornado / Mesocyclone / Supercell evaluator.
     * Returns null if suppressed/below threshold, or a rich detection object:
     *   { stage: 1|2|3, markerColor, markerTier, isCityThreat, confidencePct, reasons[], recommendedMode, cityThreat }
     */
    function evaluateStormCandidate(cand, userConfig = DEFAULT_DETECTOR_CONFIG) {
        if (!cand || !isFinite(cand.lat) || !isFinite(cand.lon)) return null;
        const cfg = {
            enabled: userConfig?.enabled !== false,
            minConfidence: Number(userConfig?.minConfidence ?? 25),
            triggers: {
                tornado: userConfig?.triggers?.tornado !== false,
                supercell: userConfig?.triggers?.supercell !== false,
                cityThreat: userConfig?.triggers?.cityThreat !== false
            }
        };
        if (!cfg.enabled) return null;

        const evtUpper = String(cand.event || '').toUpperCase();
        const headlineUpper = String(cand.headline || '').toUpperCase();
        const descUpper = String(cand.description || '').toUpperCase();
        const combined = `${evtUpper} ${headlineUpper} ${descUpper}`;

        const velKts = Number(cand.velocityDeltaKts ?? cand.velocity_delta_kts ?? 0);
        const ccVal = cand.dualPolCC != null ? Number(cand.dualPolCC) : (cand.dual_pol_cc != null ? Number(cand.dual_pol_cc) : null);
        const dbz = Number(cand.reflectivityDbz ?? cand.reflectivity_dbz ?? 0);
        const echoTop = Number(cand.echoTopsKft ?? cand.echo_tops_kft ?? 0);
        const windMph = Number(cand.windGustMph ?? cand.wind_gust_mph ?? 0);
        const hailIn = Number(cand.hailInches ?? cand.hail_size_inches ?? 0);
        const cape = Number(cand.openMeteoCape ?? cand.cape ?? 0);
        const shearKt = Number(cand.openMeteoShearKt ?? cand.shear_kt ?? 0);

        const hookEcho = Boolean(cand.hookEchoDetected || cand.hook_echo || combined.includes('HOOK ECHO'));
        const lsrTornado = Boolean(cand.lsrTornadoConfirmed || cand.lsr_tornado);
        const lsrFunnel = Boolean(cand.lsrFunnelCloud || cand.lsr_funnel || combined.includes('FUNNEL CLOUD'));
        const spotterTouch = Boolean(cand.spotterVisualTornado || cand.spotter_tornado || cand.is_ground_confirmed);
        const pixelCouplet = Boolean(cand.radarPixelCouplet);

        const isTorEmergency = combined.includes('TORNADO EMERGENCY') || combined.includes('CATASTROPHIC');
        const isTorObserved = combined.includes('TORNADO...OBSERVED') || combined.includes('CONFIRMED TORNADO') || combined.includes('ON THE GROUND') || combined.includes('LARGE AND EXTREMELY DANGEROUS TORNADO') || spotterTouch || lsrTornado;
        const isTornadoWarning = evtUpper.includes('TORNADO WARNING') || Boolean(cand.isTornadoWarning);
        const isTornadoWatch = evtUpper.includes('TORNADO WATCH');
        const isTornadoPossible = combined.includes('TORNADO...POSSIBLE') || combined.includes('TORNADO POSSIBLE') || combined.includes('TORNADO DAMAGE THREAT');
        const isRadarIndicatedTor = combined.includes('RADAR INDICATED') && (evtUpper.includes('TORNADO') || isTornadoWarning);
        const isSvrWarn = evtUpper.includes('SEVERE THUNDERSTORM WARNING');
        const isNonConvectiveOnly = /\b(HIGH WIND WATCH|HIGH WIND WARNING|WIND ADVISORY|WINTER WEATHER|WINTER STORM|FLOOD|COASTAL|GALE|FREEZE|HEAT|FROST|FOG|MARINE|RIP CURRENT|AVALANCHE|RED FLAG)\b/.test(evtUpper) && !isTornadoWarning && !isTornadoWatch && !isSvrWarn;

        // Evidence checks
        const hasStrongRadarRotation = velKts >= 45 || (velKts >= 35 && hookEcho) || pixelCouplet;
        const hasWeakRotation = velKts >= 25 || lsrFunnel || hookEcho;
        const hasDebrisBall = (ccVal !== null && isFinite(ccVal) && ccVal <= 0.74) || combined.includes('DEBRIS SIGNATURE') || combined.includes('TDS');
        const hasModDebris = (ccVal !== null && isFinite(ccVal) && ccVal <= 0.84);
        const isHeavySupercell = isSvrWarn && (hailIn >= 1.5 || windMph >= 68 || dbz >= 60);

        // False-positive guard for non-convective advisories or calm conditions
        if (isNonConvectiveOnly && !hasStrongRadarRotation && !isTorObserved && !lsrFunnel && !hasDebrisBall) {
            return null;
        }
        if (!isTornadoWarning && !isTornadoWatch && !isTorObserved && !isTornadoPossible && !hasWeakRotation && !hasDebrisBall && !isHeavySupercell) {
            // Standalone high CAPE without rotation or severe warning should never fire a phantom tornado
            return null;
        }

        const reasons = [];
        let score = 0;

        // 1. Official NWS & Ground Verification
        if (isTorEmergency) {
            score += 72;
            reasons.push('🚨 NOAA NWS: Tornado Emergency / Katastrophale Bedrohung');
        } else if (isTorObserved) {
            score += 64;
            if (spotterTouch) reasons.push('👁️ Bestätigter Bodenkontakt (Observed / Spotter)');
            else if (lsrTornado) reasons.push('📍 Verifizierter IEM Tornado-Bodenreport (LSR)');
            else reasons.push('🚨 NOAA NWS: Tornado Observed / On the Ground');
        } else if (isTornadoWarning) {
            score += 46;
            reasons.push('⚠️ Offizielle NOAA Tornado-Warnung aktiv');
        } else if (isTornadoPossible) {
            score += 30;
            reasons.push('🌪️ NWS Tag: TORNADO POSSIBLE in Superzelle');
        } else if (isTornadoWatch) {
            score += 20;
            reasons.push('🟢 NOAA Tornado Watch (Erhöhtes Mesozzyklonen-Risiko)');
        } else if (isHeavySupercell) {
            score += 18;
            reasons.push('⛈️ Schwere Superzellen-Warnung (Severe Thunderstorm)');
        }

        if (isRadarIndicatedTor && !isTorObserved) {
            score += 14;
            reasons.push('📡 Radar-indizierte Rotation (NWS)');
        }

        // 2. Doppler Velocity & Dual-Pol Radar Signatures
        if (velKts >= 70) {
            score += 34;
            reasons.push(`💨 Extremes Velocity-Couplet: ${Math.round(velKts)} kt Gate-to-Gate Shear`);
        } else if (velKts >= 45) {
            score += 24;
            reasons.push(`💨 Starkes Doppler Velocity-Couplet: ${Math.round(velKts)} kt`);
        } else if (velKts >= 25) {
            score += 13;
            reasons.push(`🌀 Mesozzyklonen-Rotation im Velocity-Scan: ${Math.round(velKts)} kt`);
        } else if (pixelCouplet) {
            score += 16;
            reasons.push('💨 Automatischer Radar-Pixel-Vortex-Gradient erkannt');
        }

        if (hasDebrisBall) {
            score += 36;
            reasons.push(`🔬 Dual-Pol Tornado Debris Ball (TDS${ccVal !== null ? `, CC=${ccVal.toFixed(2)}` : ''})`);
        } else if (hasModDebris) {
            score += 14;
            reasons.push(`🔬 Dual-Pol CC-Einbruch (${ccVal.toFixed(2)}) — Hagel/Trümmer-Risiko`);
        }

        if (hookEcho) {
            score += 14;
            reasons.push('🪝 Hook-Echo-Struktur im Reflektivitäts-Radar');
        }
        if (lsrFunnel) {
            score += 22;
            reasons.push('🌪️ IEM / Spotter Meldung: Trichterwolke (Funnel Cloud)');
            if (!isTornadoWarning && !isTorObserved && velKts < 25 && !hookEcho && dbz < 55) {
                reasons.push('ℹ️ Keine aktive Doppler-Rotation bestätigt (mgl. Kaltluft-Trichter / abziehende Zelle)');
            }
        }
        if (dbz >= 62) {
            score += 9;
            reasons.push(`📡 Intensiver Superzellen-Kern (${Math.round(dbz)} dBZ)`);
        } else if (dbz >= 52) {
            score += 4;
        }
        if (echoTop >= 48) {
            score += 7;
            reasons.push(`⬆️ Overshooting Top (EET ${Math.round(echoTop)} kft)`);
        }

        // 3. Atmospheric Consensus & Severe Gust/Hail
        if (cape >= 2200) {
            score += 7;
            reasons.push(`⚡ Explosive Instabilität (Open-Meteo CAPE ${Math.round(cape)} J/kg)`);
        } else if (cape >= 1200) {
            score += 4;
        } else if (cape > 0 && cape < 200 && !isTorObserved && !hasDebrisBall && !isTornadoWarning) {
            score -= 12;
        }

        if (shearKt >= 35) {
            score += 7;
            reasons.push(`🌬️ Starke Windscherung (${Math.round(shearKt)} kt)`);
        } else if (shearKt >= 22) {
            score += 4;
        }

        if (windMph >= 75) score += 9;
        else if (windMph >= 60) score += 4;
        if (hailIn >= 2.0) score += 8;
        else if (hailIn >= 1.25) score += 4;

        // Enforce strict separation between ordinary hail/wind supercells without rotation vs true mesocyclones/tornadoes
        const hasTornadicSignature = isTornadoWarning || isTornadoWatch || isTorObserved || isTornadoPossible || hasWeakRotation || hasDebrisBall || isRadarIndicatedTor;
        if (!hasTornadicSignature) {
            if (!cfg.triggers.supercell) return null;
            // Pure non-rotating severe supercell caps at Stage 1 (Green Risk)
            score = Math.min(46, score);
        }

        const confidencePct = Math.max(0, Math.min(99, Math.round(score)));
        if (confidencePct < cfg.minConfidence) return null;

        // Determine 3 Base Stages strictly (prevents false Stage-3 Red on radar-only Stage-2 warnings):
        // Stage 3 (RED): Ground confirmation (OBSERVED / Tornado Emergency / Spotter / LSR Tornado) OR confirmed Dual-Pol TDS Debris Ball (CC<=0.74) w/ rotation, OR extreme TVS >=75kt + hook + 62dBZ
        // Stage 2 (YELLOW): Probable Tornado / Radar-Indicated Warning / Strong Couplet (>=45 kt) / Funnel + Hook / Moderate TDS
        // Stage 1 (GREEN): Risk / In-Cloud Mesocyclone / Watch / Tornado-Possible / Severe Supercell
        let stage = 1;
        const extremeTvs = (velKts >= 75 && hookEcho && dbz >= 62);
        const verifiedTds = (hasDebrisBall && (velKts >= 45 || isTornadoWarning));
        if (isTorEmergency || isTorObserved || verifiedTds || extremeTvs) {
            stage = 3;
            // Ground-confirmed / TDS tornadoes carry high objective certainty
            score = Math.max(score, 90);
        } else if (isTornadoWarning || isRadarIndicatedTor || (hasTornadicSignature && score >= 52) || velKts >= 45 || (lsrFunnel && (hookEcho || dbz >= 55))) {
            stage = 2;
            // Cap radar-only Stage 2 below 88 unless corroborated
            score = Math.min(87, Math.max(55, score));
        } else {
            stage = 1;
            score = Math.min(54, score);
        }
        const finalConfidencePct = Math.max(0, Math.min(99, Math.round(score)));

        // Check City-Heading Trajectory Override (PURPLE / VIOLET)
        const motion = extractMotionVector(cand);
        const cityThreat = analyzeCityTrajectory(cand.lat, cand.lon, motion.towardDeg, motion.kts);
        const isCityThreat = Boolean(cfg.triggers.cityThreat && cityThreat && cityThreat.headingTowardCity && (hasTornadicSignature || stage >= 2 || windMph >= 70));

        if (isCityThreat) {
            reasons.unshift(`🟣 STADT-BEDROHUNG: Zugbahn (${Math.round(motion.towardDeg)}°${motion.kts ? ` @ ${Math.round(motion.kts)} kt` : ''}) trifft ${cityThreat.city}, ${cityThreat.state} in ~${cityThreat.etaMin} Min (${cityThreat.distKm} km)`);
        }

        // Stage filter check against OPS-1 config
        if (!isCityThreat && !cfg.triggers.tornado && !cfg.triggers.supercell) return null;
        if (!hasTornadicSignature && !cfg.triggers.supercell) return null;
        if (hasTornadicSignature && !cfg.triggers.tornado && !(isCityThreat && cfg.triggers.cityThreat)) return null;

        let markerColor = '#22c55e'; // GREEN: Stage 1 Risk
        let tierLabel = 'STAGE 1 // TORNADO-RISIKO / MESOZYKLONE';
        if (stage === 2) {
            markerColor = '#eab308'; // YELLOW: Stage 2 Probable / Possible Touchdown
            tierLabel = 'STAGE 2 // TORNADO WAHRSCHEINLICH (MÖGL. TOUCHDOWN)';
        }
        if (stage === 3) {
            markerColor = '#ef4444'; // RED: Stage 3 Confirmed Ground Contact
            tierLabel = 'STAGE 3 // BESTÄTIGTER TORNADO AM BODEN';
        }
        if (isCityThreat) {
            markerColor = '#a855f7'; // PURPLE: Heading Toward City
            tierLabel = `STADT-ALARM // ZUGBAHN AUF ${cityThreat.city.toUpperCase()} (STAGE ${stage})`;
        }

        let recommendedMode = 'velocity';
        if (hasDebrisBall || hasModDebris) recommendedMode = 'dual_pol_cc';
        else if (hailIn >= 1.75 && velKts < 45 && !isTorObserved) recommendedMode = 'differential_z';

        return {
            id: cand.id || `det_${Number(cand.lat).toFixed(3)}_${Number(cand.lon).toFixed(3)}`,
            lat: Number(cand.lat),
            lon: Number(cand.lon),
            title: cand.headline || cand.title || cand.event || 'Storm Cell Detection',
            area: cand.area || cand.area_description || 'Active Storm Sector',
            event: cand.event || 'Automated Mesocyclone Detection',
            stage,
            isCityThreat,
            markerColor,
            tierLabel,
            confidencePct: finalConfidencePct,
            reasons,
            recommendedMode,
            cityThreat,
            motionTowardDeg: motion.towardDeg,
            motionKts: motion.kts,
            motionLabel: motion.rawLabel,
            hasTornadicSignature
        };
    }

    // -------------------------------------------------------------------------
    // BROWSER CONTROLLER: LIVE MULTI-SOURCE SCAN + OPS-1 UI + MAP NODES
    // -------------------------------------------------------------------------
    const STORAGE_CFG_KEY = 'omni_tornado_detector_cfg_v1';

    function loadSavedConfig() {
        try {
            if (typeof localStorage !== 'undefined') {
                const raw = localStorage.getItem(STORAGE_CFG_KEY);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    return {
                        enabled: parsed.enabled !== false,
                        soundEnabled: parsed.soundEnabled !== false,
                        minConfidence: Number(parsed.minConfidence ?? 25),
                        triggers: {
                            tornado: parsed.triggers?.tornado !== false,
                            supercell: parsed.triggers?.supercell !== false,
                            cityThreat: parsed.triggers?.cityThreat !== false
                        }
                    };
                }
            }
        } catch (_) {}
        return Object.assign({ soundEnabled: true }, JSON.parse(JSON.stringify(DEFAULT_DETECTOR_CONFIG)));
    }

    function saveConfig(cfg) {
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem(STORAGE_CFG_KEY, JSON.stringify(cfg));
            }
        } catch (_) {}
    }

    function getDetectionTierKey(det) {
        if (!det) return 'none';
        if (det.isCityThreat) return 'purple';
        if (det.stage === 3) return 'red';
        if (det.stage === 2) return 'yellow';
        return 'green';
    }

    function getDetectionSignature(det) {
        return `${det.id}|${getDetectionTierKey(det)}`;
    }

    const TIER_PRIORITY = { green: 1, yellow: 2, red: 3, purple: 4 };

    function selectActiveAlarmTarget(detections, mutedSignaturesSet, soundEnabled = true) {
        if (!soundEnabled || !Array.isArray(detections) || !detections.length) return null;
        const unmuted = detections.filter(d => !mutedSignaturesSet || !mutedSignaturesSet.has(getDetectionSignature(d)));
        if (!unmuted.length) return null;
        unmuted.sort((a, b) => (TIER_PRIORITY[getDetectionTierKey(b)] - TIER_PRIORITY[getDetectionTierKey(a)]) || (b.confidencePct - a.confidencePct));
        const top = unmuted[0];
        return {
            detection: top,
            tier: getDetectionTierKey(top),
            signature: getDetectionSignature(top)
        };
    }

    class OmniTornadoDetectorController {
        constructor() {
            this.config = loadSavedConfig();
            this.detections = [];
            this.layerGroup = null;
            this._scanTimer = null;
            this._capeCache = new Map();
            this._mutedSignatures = new Set();
            this._audioCtx = null;
            this._sirenTimer = null;
            this._continuousNodes = null;
            this._activeSirenTier = null;
            this._audioUnlocked = false;
        }

        attach(mc) {
            if (!mc || !mc.map) return;
            this.mc = mc;
            if (!this.layerGroup) {
                this.layerGroup = L.layerGroup().addTo(mc.map);
            }
            this._bindAudioUnlock();
            this.injectOps1Controls();
            this.runLiveScan();
            if (this._scanTimer) clearInterval(this._scanTimer);
            this._scanTimer = setInterval(() => this.runLiveScan(), 25000);
        }

        _bindAudioUnlock() {
            if (this._unlockBound || typeof document === 'undefined') return;
            this._unlockBound = true;
            const unlock = () => {
                try {
                    const AudioCtx = window.AudioContext || window.webkitAudioContext;
                    if (!AudioCtx) return;
                    if (!this._audioCtx) this._audioCtx = new AudioCtx();
                    if (this._audioCtx.state === 'suspended') {
                        this._audioCtx.resume().catch(() => {});
                    }
                    this._audioUnlocked = true;
                    this._evaluateAndPlaySiren();
                } catch (_) {}
            };
            ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, unlock, { passive: true }));
        }

        _ensureAudioCtx() {
            if (typeof window === 'undefined') return null;
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return null;
            if (!this._audioCtx) this._audioCtx = new AudioCtx();
            if (this._audioCtx.state === 'suspended') {
                this._audioCtx.resume().catch(() => {});
            }
            return this._audioCtx;
        }

        _stopSirenAudio() {
            if (this._sirenTimer) {
                clearInterval(this._sirenTimer);
                this._sirenTimer = null;
            }
            if (this._continuousNodes) {
                try {
                    const { osc1, osc2, lfo, gain } = this._continuousNodes;
                    if (gain && this._audioCtx) {
                        gain.gain.setTargetAtTime(0.0001, this._audioCtx.currentTime, 0.04);
                    }
                    setTimeout(() => {
                        try { osc1?.stop(); } catch (_) {}
                        try { osc2?.stop(); } catch (_) {}
                        try { lfo?.stop(); } catch (_) {}
                    }, 90);
                } catch (_) {}
                this._continuousNodes = null;
            }
            this._activeSirenTier = null;
        }

        _playPulseBurst(tier) {
            const ctx = this._ensureAudioCtx();
            if (!ctx || ctx.state === 'suspended') return;
            const now = ctx.currentTime;

            if (tier === 'green') {
                // Soft gentle double beep
                [560, 700].forEach((freq, idx) => {
                    const o = ctx.createOscillator();
                    const g = ctx.createGain();
                    o.type = 'sine';
                    o.frequency.setValueAtTime(freq, now + idx * 0.20);
                    g.gain.setValueAtTime(0.0001, now + idx * 0.20);
                    g.gain.exponentialRampToValueAtTime(0.055, now + idx * 0.20 + 0.025);
                    g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.20 + 0.16);
                    o.connect(g);
                    g.connect(ctx.destination);
                    o.start(now + idx * 0.20);
                    o.stop(now + idx * 0.20 + 0.18);
                });
            } else if (tier === 'yellow') {
                // Faster & noticeably louder 2-tone escalation
                [640, 960, 640].forEach((freq, idx) => {
                    const o = ctx.createOscillator();
                    const g = ctx.createGain();
                    o.type = 'triangle';
                    const t0 = now + idx * 0.22;
                    o.frequency.setValueAtTime(freq, t0);
                    g.gain.setValueAtTime(0.0001, t0);
                    g.gain.exponentialRampToValueAtTime(0.16, t0 + 0.02);
                    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.19);
                    o.connect(g);
                    g.connect(ctx.destination);
                    o.start(t0);
                    o.stop(t0 + 0.21);
                });
            } else if (tier === 'red') {
                // Aggressive rapid loud tornado siren sweep
                const o1 = ctx.createOscillator();
                const o2 = ctx.createOscillator();
                const filter = ctx.createBiquadFilter();
                const g = ctx.createGain();
                o1.type = 'sawtooth';
                o2.type = 'square';
                o1.frequency.setValueAtTime(720, now);
                o1.frequency.linearRampToValueAtTime(1380, now + 0.36);
                o1.frequency.linearRampToValueAtTime(740, now + 0.78);
                o2.frequency.setValueAtTime(724, now);
                o2.frequency.linearRampToValueAtTime(1386, now + 0.36);
                o2.frequency.linearRampToValueAtTime(744, now + 0.78);
                filter.type = 'lowpass';
                filter.frequency.setValueAtTime(2400, now);
                g.gain.setValueAtTime(0.001, now);
                g.gain.exponentialRampToValueAtTime(0.28, now + 0.04);
                g.gain.setValueAtTime(0.28, now + 0.68);
                g.gain.exponentialRampToValueAtTime(0.0001, now + 0.84);
                o1.connect(filter);
                o2.connect(filter);
                filter.connect(g);
                g.connect(ctx.destination);
                o1.start(now);
                o2.start(now);
                o1.stop(now + 0.86);
                o2.stop(now + 0.86);
            }
        }

        _startContinuousPurpleAlarm() {
            const ctx = this._ensureAudioCtx();
            if (!ctx || ctx.state === 'suspended' || this._continuousNodes) return;
            const now = ctx.currentTime;
            const osc1 = ctx.createOscillator();
            const osc2 = ctx.createOscillator();
            const lfo = ctx.createOscillator();
            const lfoGain = ctx.createGain();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();

            osc1.type = 'sawtooth';
            osc2.type = 'square';
            osc1.frequency.setValueAtTime(1060, now);
            osc2.frequency.setValueAtTime(1067, now);

            lfo.type = 'sine';
            lfo.frequency.setValueAtTime(1.45, now); // Continuous aggressive wail cycle
            lfoGain.gain.setValueAtTime(440, now);
            lfo.connect(lfoGain);
            lfoGain.connect(osc1.frequency);
            lfoGain.connect(osc2.frequency);

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(2800, now);
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.exponentialRampToValueAtTime(0.36, now + 0.08);

            osc1.connect(filter);
            osc2.connect(filter);
            filter.connect(gain);
            gain.connect(ctx.destination);

            osc1.start(now);
            osc2.start(now);
            lfo.start(now);
            this._continuousNodes = { osc1, osc2, lfo, gain };
        }

        _evaluateAndPlaySiren() {
            // Prune stale signatures that are no longer active so if a node disappears and later re-forms, it alerts again cleanly
            const currentSigs = new Set(this.detections.map(getDetectionSignature));
            for (const sig of Array.from(this._mutedSignatures)) {
                if (!currentSigs.has(sig)) this._mutedSignatures.delete(sig);
            }

            const target = selectActiveAlarmTarget(this.detections, this._mutedSignatures, this.config.soundEnabled);
            this._renderAlertMuteHud(target);

            if (!target) {
                this._stopSirenAudio();
                return;
            }

            const tier = target.tier;
            if (this._activeSirenTier === tier && (this._sirenTimer || this._continuousNodes)) {
                return;
            }

            this._stopSirenAudio();
            this._activeSirenTier = tier;

            if (tier === 'purple') {
                this._startContinuousPurpleAlarm();
                // Retry once ctx is unlocked if it was still suspended
                this._sirenTimer = setInterval(() => {
                    if (!this._continuousNodes && this._activeSirenTier === 'purple') {
                        this._startContinuousPurpleAlarm();
                    }
                }, 800);
            } else {
                const intervalMs = tier === 'red' ? 980 : (tier === 'yellow' ? 2000 : 4600);
                this._playPulseBurst(tier);
                this._sirenTimer = setInterval(() => {
                    if (this._activeSirenTier === tier) this._playPulseBurst(tier);
                }, intervalMs);
            }
        }

        muteCurrentNodes() {
            this.detections.forEach(d => this._mutedSignatures.add(getDetectionSignature(d)));
            this._stopSirenAudio();
            this._renderAlertMuteHud(null);
            this.updateOps1Badge();
        }

        setSoundEnabled(enabled) {
            this.config.soundEnabled = Boolean(enabled);
            saveConfig(this.config);
            if (!this.config.soundEnabled) {
                this._stopSirenAudio();
            }
            const chk = document.getElementById('ops1-det-sound');
            if (chk) chk.checked = this.config.soundEnabled;
            this._evaluateAndPlaySiren();
            this.updateOps1Badge();
        }

        _renderAlertMuteHud(activeTarget) {
            if (typeof document === 'undefined') return;
            const mapEl = document.getElementById('map');
            if (!mapEl) return;
            let pill = document.getElementById('omni-tornado-siren-hud');
            if (!activeTarget) {
                if (pill) pill.style.display = 'none';
                return;
            }
            if (!pill) {
                pill = document.createElement('div');
                pill.id = 'omni-tornado-siren-hud';
                pill.style.cssText = 'position:absolute;top:12px;left:50%;transform:translateX(-50%);z-index:1100;display:flex;align-items:center;gap:8px;padding:5px 10px;border-radius:5px;font-family:var(--font-mono);font-size:0.72rem;font-weight:800;box-shadow:0 0 18px rgba(0,0,0,0.85);backdrop-filter:blur(6px);';
                mapEl.appendChild(pill);
            }
            const d = activeTarget.detection;
            const col = d.markerColor;
            const modeTxt = activeTarget.tier === 'purple' ? 'DAUERALARM (STADT)' : (activeTarget.tier === 'red' ? 'BESTÄTIGT' : (activeTarget.tier === 'yellow' ? 'MGL. TOUCHDOWN' : 'RISIKO'));
            pill.style.display = 'flex';
            pill.style.background = 'rgba(3,7,18,0.94)';
            pill.style.border = `2px solid ${col}`;
            pill.style.color = '#f8fafc';
            pill.innerHTML = `
                <span style="color:${col};">🚨 ${modeTxt} (${d.confidencePct}%)</span>
                <button id="btn-hud-mute-tornado" class="ops-btn" style="padding:2px 8px;font-size:0.68rem;background:#dc2626;color:#fff;border:1px solid #fca5a5;font-weight:800;cursor:pointer;border-radius:3px;">🔇 MUTE BIS NEUE NODE</button>
            `;
            document.getElementById('btn-hud-mute-tornado')?.addEventListener('click', (e) => {
                e.stopPropagation();
                this.muteCurrentNodes();
            });
        }

        /**
         * Samples visible radar tile pixel gradients in MON-01 when CORS permits (never throws on cross-origin tainted tiles).
         * Strictly separates Velocity tiles (sr_bvel / radar-mode-velocity) from Reflectivity tiles and ignores Traffic/BaseMaps.
         */
        sampleRadarTileVelocityHint(lat, lon) {
            try {
                if (!this.mc || !this.mc.map) return null;
                const container = this.mc.map.getContainer();
                if (!container) return null;
                const isVelocityMode = this.mc.activeRadarMode === 'velocity';
                const imgs = container.querySelectorAll('.leaflet-tile-pane img');
                if (!imgs.length) return null;
                const pt = this.mc.map.latLngToContainerPoint([lat, lon]);
                const mapRect = container.getBoundingClientRect();
                for (let i = 0; i < imgs.length; i++) {
                    const img = imgs[i];
                    if (!img.complete || img.naturalWidth < 16) continue;
                    // Never sample Traffic, Satellite VIS, or Base Map tiles as Doppler radar
                    if (img.classList.contains('traffic-tile-layer') || img.classList.contains('sat-vis-overlay')) continue;
                    const src = String(img.src || '').toLowerCase();
                    const isVelocityTile = img.classList.contains('radar-mode-velocity') || src.includes('sr_bvel');
                    const isReflectivityTile = !isVelocityTile && (
                        img.classList.contains('radar-tile-layer') ||
                        src.includes('rainviewer') ||
                        src.includes('conus_bref') ||
                        src.includes('conus_cref') ||
                        src.includes('nexrad-n0q')
                    );
                    if (!isVelocityTile && !isReflectivityTile) continue;
                    if (isVelocityTile && !isVelocityMode) continue;

                    const r = img.getBoundingClientRect();
                    const px = pt.x - (r.left - mapRect.left);
                    const py = pt.y - (r.top - mapRect.top);
                    if (px < 8 || py < 8 || px >= r.width - 8 || py >= r.height - 8) continue;
                    const canvas = document.createElement('canvas');
                    canvas.width = 24;
                    canvas.height = 24;
                    const ctx = canvas.getContext('2d');
                    if (!ctx) continue;
                    const sx = Math.max(0, Math.round((px / r.width) * img.naturalWidth) - 12);
                    const sy = Math.max(0, Math.round((py / r.height) * img.naturalHeight) - 12);
                    ctx.drawImage(img, sx, sy, 24, 24, 0, 0, 24, 24);
                    const data = ctx.getImageData(0, 0, 24, 24).data;
                    let greenInbound = 0, redOutbound = 0, purpleCore = 0;
                    for (let k = 0; k < data.length; k += 4) {
                        const a = data[k + 3];
                        if (a < 40) continue;
                        const R = data[k], G = data[k + 1], B = data[k + 2];
                        if (G > 140 && R < 90 && B < 120) greenInbound++;
                        if (R > 165 && G < 85 && B < 95) redOutbound++;
                        if (R > 160 && B > 160 && G < 110) purpleCore++;
                    }
                    if (isVelocityTile && isVelocityMode && greenInbound >= 8 && redOutbound >= 8) {
                        return { coupletDetected: true, estDeltaKts: Math.min(85, 38 + Math.round((greenInbound + redOutbound) / 3)) };
                    }
                    if (isReflectivityTile && purpleCore >= 10) {
                        return { heavyCoreDbz: 64 };
                    }
                }
            } catch (_) {
                // Cross-origin canvas without ACAO safely ignored
            }
            return null;
        }

        async fetchCapeForTopCells(cells) {
            const out = new Map();
            const top = cells.slice(0, 4);
            await Promise.all(top.map(async (c) => {
                const key = `${c.lat.toFixed(1)},${c.lon.toFixed(1)}`;
                const cached = this._capeCache.get(key);
                if (cached && (Date.now() - cached.ts) < 300000) {
                    out.set(c.id, cached);
                    return;
                }
                try {
                    const url = `https://api.open-meteo.com/v1/forecast?latitude=${c.lat.toFixed(2)}&longitude=${c.lon.toFixed(2)}&current=cape,wind_gusts_10m&forecast_days=1`;
                    const r = await fetch(url);
                    if (r.ok) {
                        const j = await r.json();
                        const cur = j.current || {};
                        const entry = { cape: Number(cur.cape || 0), gustKmh: Number(cur.wind_gusts_10m || 0), ts: Date.now() };
                        this._capeCache.set(key, entry);
                        out.set(c.id, entry);
                    }
                } catch (_) {}
            }));
            return out;
        }

        async runLiveScan() {
            const mc = this.mc || window.MapController;
            if (!mc || !mc.map) return;
            if (!this.layerGroup) {
                this.layerGroup = L.layerGroup().addTo(mc.map);
            }
            this.layerGroup.clearLayers();
            if (!this.config.enabled) {
                this.detections = [];
                this.updateOps1Badge();
                return;
            }

            const candidates = new Map();
            const addCand = (raw, extra = {}) => {
                const lat = Number(raw.lat ?? raw.centroid?.lat);
                const lon = Number(raw.lon ?? raw.centroid?.lon);
                if (!isFinite(lat) || !isFinite(lon)) return;
                const key = `${lat.toFixed(2)}_${lon.toFixed(2)}`;
                const prev = candidates.get(key) || { lat, lon };
                candidates.set(key, Object.assign(prev, raw, extra, { lat, lon }));
            };

            if (Array.isArray(mc.rawTornadoGroundAlerts)) {
                mc.rawTornadoGroundAlerts.forEach(tg => addCand(tg, { isTornadoWarning: true }));
            }
            if (Array.isArray(mc.rawAlerts)) {
                mc.rawAlerts.forEach(al => addCand(al));
            }
            // Match recent LSR local storm reports (<= 90 min old) to storm candidates or standalone Tornado/Funnel LSRs
            if (Array.isArray(mc.rawLsrReports)) {
                const nowMs = Date.now();
                mc.rawLsrReports.forEach(rep => {
                    const t = String(rep.type || '').toUpperCase();
                    if (!t.includes('TORNADO') && !t.includes('FUNNEL') && !t.includes('WALL CLOUD') && !t.includes('HAIL')) return;
                    if (rep.valid) {
                        const ts = Date.parse(rep.valid);
                        if (Number.isFinite(ts) && ((nowMs - ts) / 60000) > 90) return;
                    }
                    const rLat = Number(rep.lat), rLon = Number(rep.lon);
                    if (!isFinite(rLat) || !isFinite(rLon)) return;
                    let matched = false;
                    for (const c of candidates.values()) {
                        if (haversineKm(c.lat, c.lon, rLat, rLon) <= 30) {
                            if (t.includes('TORNADO')) c.lsrTornadoConfirmed = true;
                            if (t.includes('FUNNEL') || t.includes('WALL CLOUD')) c.lsrFunnelCloud = true;
                            if (t.includes('HAIL') && rep.magnitude) c.hailInches = Math.max(Number(c.hailInches || 0), Number(rep.magnitude) || 0);
                            matched = true;
                        }
                    }
                    if (!matched && (t.includes('TORNADO') || t.includes('FUNNEL'))) {
                        addCand({
                            id: `lsr_${rLat.toFixed(3)}_${rLon.toFixed(3)}`,
                            lat: rLat,
                            lon: rLon,
                            event: t.includes('TORNADO') ? 'TORNADO REPORT (IEM LSR)' : 'FUNNEL CLOUD REPORT (IEM LSR)',
                            headline: `${rep.type} — ${rep.city || ''}, ${rep.state || ''}`,
                            area: `${rep.city || 'Sector'}, ${rep.state || 'US'}`,
                            description: rep.remark || '',
                            lsrTornadoConfirmed: t.includes('TORNADO'),
                            lsrFunnelCloud: t.includes('FUNNEL')
                        });
                    }
                });
            }

            // Enrich top tornado/severe candidates with Radar Pixel Hint + live Open-Meteo CAPE
            const candArr = Array.from(candidates.values());
            candArr.forEach(c => {
                const pxHint = this.sampleRadarTileVelocityHint(c.lat, c.lon);
                if (pxHint?.coupletDetected) {
                    c.radarPixelCouplet = true;
                    c.velocityDeltaKts = Math.max(Number(c.velocityDeltaKts || 0), pxHint.estDeltaKts || 45);
                }
                if (pxHint?.heavyCoreDbz) {
                    c.reflectivityDbz = Math.max(Number(c.reflectivityDbz || 0), pxHint.heavyCoreDbz);
                }
            });

            const capeMap = await this.fetchCapeForTopCells(candArr.filter(c => /tornado|thunderstorm/i.test(c.event || '') || c.lsrTornadoConfirmed));

            const detected = [];
            candArr.forEach(c => {
                const wx = capeMap.get(c.id);
                if (wx) c.openMeteoCape = wx.cape;
                const res = evaluateStormCandidate(c, this.config);
                if (res) detected.push(res);
            });

            // Sort: Purple city threat & Stage 3 first, then Stage 2, then Stage 1
            detected.sort((a, b) => ((b.isCityThreat ? 400 : b.stage * 100) + b.confidencePct) - ((a.isCityThreat ? 400 : a.stage * 100) + a.confidencePct));
            this.detections = detected;
            this.renderDetectionsOnMap(mc);
            this._evaluateAndPlaySiren();
            this.updateOps1Badge();
            if (typeof mc.updateLiveStormSidePanel === 'function') {
                mc.updateLiveStormSidePanel();
            }
        }

        renderDetectionsOnMap(mc) {
            if (!this.layerGroup || !mc || !mc.map) return;
            this.layerGroup.clearLayers();
            const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

            this.detections.forEach(det => {
                const c = det.markerColor;
                const iconHtml = `
                    <div style="position:relative;display:flex;align-items:center;justify-content:center;width:28px;height:28px;">
                        <span style="position:absolute;inset:0;border-radius:50%;border:2px solid ${c};background:${c}33;box-shadow:0 0 12px ${c};"></span>
                        <span style="position:relative;font-size:12px;line-height:1;">${det.isCityThreat ? '🏙️' : (det.stage === 3 ? '🚨' : (det.stage === 2 ? '🌪️' : '🌀'))}</span>
                        <span style="position:absolute;bottom:-9px;background:#030712;color:${c};border:1px solid ${c};border-radius:3px;padding:0 3px;font-family:monospace;font-size:8px;font-weight:900;white-space:nowrap;">${det.confidencePct}%</span>
                    </div>
                `;
                const marker = L.marker([det.lat, det.lon], {
                    icon: L.divIcon({ className: 'omni-tornado-detector-node', html: iconHtml, iconSize: [28, 34], iconAnchor: [14, 14] }),
                    zIndexOffset: det.isCityThreat ? 950 : (det.stage * 200)
                });

                const reasonsHtml = det.reasons.map(r => `<div style="margin:2px 0;color:#e2e8f0;">• ${esc(r)}</div>`).join('');
                const modeLabel = det.recommendedMode === 'dual_pol_cc'
                    ? '🔬 DUAL-POL (BDHC / TDS) ÖFFNEN'
                    : (det.recommendedMode === 'differential_z' ? '🧊 PRECIP TYPE / HAGEL ÖFFNEN' : '💨 VELOCITY DOPPLER ÖFFNEN');

                const popupHtml = `
                    <div style="font-family:var(--font-mono);font-size:11px;min-width:265px;max-width:340px;color:#f8fafc;">
                        <div style="background:${c}22;border-left:4px solid ${c};padding:5px 7px;border-radius:3px;margin-bottom:6px;">
                            <div style="color:${c};font-weight:900;font-size:11px;">${esc(det.tierLabel)}</div>
                            <div style="color:#94a3b8;font-size:10px;display:flex;justify-content:space-between;margin-top:2px;">
                                <span>SICHERHEIT: <strong style="color:${c};">${det.confidencePct}%</strong></span>
                                <span>STAGE ${det.stage}/3</span>
                            </div>
                        </div>
                        <div style="font-weight:bold;color:#fff;margin-bottom:3px;">${esc(det.title)}</div>
                        <div style="color:#94a3b8;font-size:10px;margin-bottom:6px;">📍 ${det.lat.toFixed(4)}°, ${det.lon.toFixed(4)}° // ${esc(det.area)}</div>
                        <div style="background:#090f1d;border:1px solid #1e293b;padding:6px;border-radius:4px;font-size:10px;margin-bottom:8px;">
                            <div style="color:#38bdf8;font-weight:bold;margin-bottom:3px;">ERKENNUNGSGRÜNDE (MULTI-SENSOR):</div>
                            ${reasonsHtml}
                        </div>
                        <div style="display:flex;flex-direction:column;gap:4px;">
                            <button class="ops-btn" style="width:100%;padding:5px 8px;font-size:10px;background:#0284c7;color:#fff;border:1px solid #38bdf8;font-weight:bold;cursor:pointer;border-radius:3px;" onclick="window.OmniTornadoDetector && window.OmniTornadoDetector.inspectInDoppler(${det.lat}, ${det.lon}, '${det.recommendedMode}')">
                                ${modeLabel}
                            </button>
                            <div style="display:flex;gap:4px;">
                                <button class="ops-btn" style="flex:1;padding:4px 6px;font-size:10px;background:rgba(16,185,129,0.22);border:1px solid #10b981;color:#34d399;font-weight:bold;cursor:pointer;border-radius:3px;" onclick="window.OmniTornadoDetector && window.OmniTornadoDetector.inspectInDoppler(${det.lat}, ${det.lon}, 'velocity')">
                                    💨 BASE VELOCITY
                                </button>
                                <button class="ops-btn" style="flex:1;padding:4px 6px;font-size:10px;background:rgba(168,85,247,0.22);border:1px solid #a855f7;color:#c084fc;font-weight:bold;cursor:pointer;border-radius:3px;" onclick="window.OmniTornadoDetector && window.OmniTornadoDetector.inspectInDoppler(${det.lat}, ${det.lon}, 'dual_pol_cc')">
                                    🔬 DUAL-POL BDHC
                                </button>
                            </div>
                            <button class="ops-btn" style="width:100%;padding:4px 6px;font-size:10px;background:rgba(220,38,38,0.22);border:1px solid #ef4444;color:#fca5a5;font-weight:bold;cursor:pointer;border-radius:3px;" onclick="window.OmniTornadoDetector && window.OmniTornadoDetector.muteCurrentNodes()">
                                🔇 SIRENE MUTEN (BIS NEUE NODE)
                            </button>
                        </div>
                    </div>
                `;
                marker.bindPopup(popupHtml);
                marker.bindTooltip(`${det.tierLabel} (${det.confidencePct}%)`, { direction: 'top', offset: [0, -14] });
                marker.addTo(this.layerGroup);

                // If Purple City Threat, also render trajectory corridor line toward target city
                if (det.isCityThreat && det.cityThreat) {
                    const targetCity = DETECTOR_CITIES.find(ct => ct[0] === det.cityThreat.city && ct[1] === det.cityThreat.state);
                    if (targetCity) {
                        L.polyline([[det.lat, det.lon], [targetCity[2], targetCity[3]]], {
                            color: '#a855f7', weight: 2.5, dashArray: '6,5', opacity: 0.9
                        }).bindTooltip(`🟣 Kurs -> ${targetCity[0]}, ${targetCity[1]} (~${det.cityThreat.etaMin} Min)`).addTo(this.layerGroup);
                    }
                }
            });
        }

        inspectInDoppler(lat, lon, mode = 'velocity') {
            const mc = this.mc || window.MapController;
            if (!mc) return;
            if (mc.map) {
                mc.map.setView([lat, lon], Math.max(mc.map.getZoom() || 7, 8));
            }
            if (typeof mc.setRadarProvider === 'function') {
                const inNorthAmerica = (lat >= 15 && lat <= 72 && lon >= -170 && lon <= -52);
                if (inNorthAmerica) {
                    mc.setRadarProvider('nexrad_l3', mode || 'velocity', false);
                } else if (lat >= 46 && lat <= 55.5 && lon >= 5 && lon <= 16) {
                    mc.setRadarProvider('dwd', 'composite', false);
                } else {
                    mc.setRadarProvider('rainviewer', 'composite', false);
                }
            }
            if (typeof mc.placeReticle === 'function') {
                mc.placeReticle(lat, lon);
            }
        }

        updateOps1Badge() {
            const cnt = this.detections.length;
            const redOrPurple = this.detections.filter(d => d.stage === 3 || d.isCityThreat).length;
            const badge = document.getElementById('ops1-detector-count');
            if (badge) {
                badge.textContent = `${cnt} AKTIV` + (redOrPurple ? ` (${redOrPurple} KRIT)` : '');
                badge.style.color = redOrPurple ? '#ef4444' : (cnt ? '#eab308' : '#22c55e');
            }
        }

        injectOps1Controls() {
            const sidebarScroll = document.querySelector('#map-tactical-sidebar .map-sidebar-scroll');
            if (!sidebarScroll || document.getElementById('ops1-tornado-detector-group')) return;

            const grp = document.createElement('div');
            grp.id = 'ops1-tornado-detector-group';
            grp.className = 'sidebar-layer-group';
            grp.style.borderLeft = '2px solid #a855f7';
            grp.innerHTML = `
                <div class="sidebar-group-header" style="justify-content:space-between;">
                    <label class="layer-switch-lbl">
                        <input type="checkbox" id="ops1-det-enabled" ${this.config.enabled ? 'checked' : ''} />
                        <span class="switch-custom"></span>
                        <span class="layer-name" style="color:#c084fc;font-weight:800;">🎯 OPS-1 AUTO TORNADO DETEKTOR</span>
                    </label>
                    <span id="ops1-detector-count" style="font-size:0.62rem;font-family:var(--font-mono);font-weight:bold;color:#22c55e;">0 AKTIV</span>
                </div>
                <div class="sidebar-sub-panel" style="display:flex;flex-direction:column;gap:4px;font-size:0.66rem;">
                    <label style="display:flex;align-items:center;gap:5px;cursor:pointer;color:#cbd5e1;">
                        <input type="checkbox" id="ops1-trig-tornado" ${this.config.triggers.tornado ? 'checked' : ''} />
                        <span>🟢/🟡/🔴 Tornado & Mesozzyklone</span>
                    </label>
                    <label style="display:flex;align-items:center;gap:5px;cursor:pointer;color:#cbd5e1;">
                        <input type="checkbox" id="ops1-trig-city" ${this.config.triggers.cityThreat ? 'checked' : ''} />
                        <span>🟣 Stadt-Kurs Warnung (Trajektorie)</span>
                    </label>
                    <label style="display:flex;align-items:center;gap:5px;cursor:pointer;color:#cbd5e1;">
                        <input type="checkbox" id="ops1-trig-supercell" ${this.config.triggers.supercell ? 'checked' : ''} />
                        <span>⛈️ Schwere Superzellen (Hagel / Böen)</span>
                    </label>
                    <label style="display:flex;align-items:center;gap:5px;cursor:pointer;color:#cbd5e1;">
                        <input type="checkbox" id="ops1-det-sound" ${this.config.soundEnabled !== false ? 'checked' : ''} />
                        <span>🔊 Akustischer Sirenen-Alarm (Grün/Gelb/Rot/Violett)</span>
                    </label>
                    <div class="sub-ctrl-row" style="margin-top:2px;">
                        <span class="sub-lbl">MIN. SICHERHEIT:</span>
                        <select id="ops1-det-minconf" class="sidebar-select" style="flex:1;">
                            <option value="20" ${this.config.minConfidence <= 20 ? 'selected' : ''}>20% (Sensibel // Risk + Meso)</option>
                            <option value="25" ${this.config.minConfidence === 25 ? 'selected' : ''}>25% (Standard // Alle 3 Stufen)</option>
                            <option value="50" ${this.config.minConfidence === 50 ? 'selected' : ''}>50% (Nur Wahrscheinlich + Bestätigt)</option>
                            <option value="85" ${this.config.minConfidence >= 85 ? 'selected' : ''}>85% (Nur Bestätigt / Stadt-Alarm)</option>
                        </select>
                    </div>
                    <div style="display:flex;gap:4px;margin-top:3px;">
                        <button id="ops1-det-scan-now" class="ops-btn" style="flex:1;padding:3px 6px;font-size:0.65rem;background:rgba(168,85,247,0.22);border:1px solid #a855f7;color:#e9d5ff;font-weight:bold;cursor:pointer;">
                            🔍 SCAN NOW
                        </button>
                        <button id="ops1-det-mute-now" class="ops-btn" style="flex:1;padding:3px 6px;font-size:0.65rem;background:rgba(220,38,38,0.25);border:1px solid #ef4444;color:#fca5a5;font-weight:bold;cursor:pointer;" title="Stumm bis ein neuer Tornado-Node erkannt wird">
                            🔇 MUTE NODE
                        </button>
                    </div>
                </div>
                <div class="sidebar-hint" style="color:#c084fc;">🟢 Risiko · 🟡 Mgl. Touchdown · 🔴 Bestätigt · 🟣 Stadt-Alarm</div>
            `;

            const firstGrp = sidebarScroll.querySelector('.sidebar-layer-group');
            if (firstGrp && firstGrp.nextSibling) {
                sidebarScroll.insertBefore(grp, firstGrp.nextSibling);
            } else {
                sidebarScroll.prepend(grp);
            }

            const bind = () => {
                this.config.enabled = Boolean(document.getElementById('ops1-det-enabled')?.checked);
                this.config.soundEnabled = Boolean(document.getElementById('ops1-det-sound')?.checked);
                this.config.triggers.tornado = Boolean(document.getElementById('ops1-trig-tornado')?.checked);
                this.config.triggers.cityThreat = Boolean(document.getElementById('ops1-trig-city')?.checked);
                this.config.triggers.supercell = Boolean(document.getElementById('ops1-trig-supercell')?.checked);
                this.config.minConfidence = Number(document.getElementById('ops1-det-minconf')?.value ?? 25);
                saveConfig(this.config);
                if (!this.config.enabled || !this.config.soundEnabled) this._stopSirenAudio();
                this.runLiveScan();
            };

            ['ops1-det-enabled', 'ops1-det-sound', 'ops1-trig-tornado', 'ops1-trig-city', 'ops1-trig-supercell', 'ops1-det-minconf'].forEach(id => {
                document.getElementById(id)?.addEventListener('change', bind);
            });
            document.getElementById('ops1-det-scan-now')?.addEventListener('click', () => this.runLiveScan());
            document.getElementById('ops1-det-mute-now')?.addEventListener('click', () => this.muteCurrentNodes());
        }
    }

    const controller = new OmniTornadoDetectorController();

    const api = {
        DETECTOR_CITIES,
        DEFAULT_DETECTOR_CONFIG,
        haversineKm,
        bearingDeg,
        extractMotionVector,
        analyzeCityTrajectory,
        evaluateStormCandidate,
        getDetectionTierKey,
        getDetectionSignature,
        selectActiveAlarmTarget,
        controller,
        attach: (mc) => controller.attach(mc),
        runLiveScan: () => controller.runLiveScan(),
        inspectInDoppler: (lat, lon, mode) => controller.inspectInDoppler(lat, lon, mode),
        muteCurrentNodes: () => controller.muteCurrentNodes(),
        setSoundEnabled: (v) => controller.setSoundEnabled(v),
        getDetections: () => controller.detections
    };

    if (typeof window !== 'undefined') {
        window.OmniTornadoDetector = api;
        const waitMc = setInterval(() => {
            if (window.MapController && window.MapController.map) {
                clearInterval(waitMc);
                controller.attach(window.MapController);
            }
        }, 350);
    }
    if (typeof globalScope !== 'undefined') {
        globalScope.OmniTornadoDetector = api;
    }
})(typeof globalThis !== 'undefined' ? globalThis : this);
