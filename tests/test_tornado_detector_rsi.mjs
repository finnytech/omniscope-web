/**
 * RSI Benchmark & Accuracy Verification Suite for OmniTornadoDetector
 * Target: >= 90.0% Overall Classification Accuracy, Zero JS Errors, City-Vector Precision >= 90%.
 */
import assert from 'node:assert/strict';
import '../js/tornado_detector.js';

const det = globalThis.OmniTornadoDetector;
assert.ok(det && typeof det.evaluateStormCandidate === 'function', 'OmniTornadoDetector API must load cleanly');

const CASES = [
  // --- STAGE 3: CONFIRMED GROUND TORNADOES (RED) ---
  {
    name: 'NWS Tornado Emergency Moore OK',
    input: { lat: 35.33, lon: -97.49, event: 'Tornado Warning', headline: 'TORNADO EMERGENCY FOR MOORE AND OKC', description: 'TORNADO...OBSERVED AND ON THE GROUND WITH DEBRIS SIGNATURE', velocityDeltaKts: 78, dualPolCC: 0.61, reflectivityDbz: 68 },
    expect: { detected: true, stage: 3, minConf: 90 }
  },
  {
    name: 'Observed Ground Tornado w/ LSR Confirmation (Non-City)',
    input: { lat: 36.85, lon: -99.60, event: 'Tornado Warning', headline: 'Tornado Warning', description: 'Confirmed tornado on the ground moving northeast', lsrTornadoConfirmed: true, velocityDeltaKts: 68, dualPolCC: 0.69 },
    expect: { detected: true, stage: 3, cityThreat: false, minConf: 90 }
  },
  {
    name: 'Spotter Touchdown + TDS Debris Drop',
    input: { lat: 37.90, lon: -101.20, event: 'Tornado Warning', spotterVisualTornado: true, dualPolCC: 0.64, velocityDeltaKts: 60, hookEchoDetected: true },
    expect: { detected: true, stage: 3, minConf: 90 }
  },
  {
    name: 'Extreme Velocity Couplet + TDS Ball (Rural Plains)',
    input: { lat: 34.10, lon: -99.80, event: 'Tornado Warning', velocityDeltaKts: 82, dualPolCC: 0.65, hookEchoDetected: true, reflectivityDbz: 66 },
    expect: { detected: true, stage: 3, minConf: 90 }
  },
  {
    name: 'LSR Tornado Verified + Severe Storm Warning',
    input: { lat: 38.20, lon: -98.90, event: 'Severe Thunderstorm Warning', lsrTornadoConfirmed: true, velocityDeltaKts: 50, openMeteoCape: 2600 },
    expect: { detected: true, stage: 3, minConf: 88 }
  },
  {
    name: 'Large & Extremely Dangerous Tornado Text',
    input: { lat: 33.40, lon: -91.50, event: 'Tornado Warning', description: 'LARGE AND EXTREMELY DANGEROUS TORNADO OBSERVED NEARBY', velocityDeltaKts: 58 },
    expect: { detected: true, stage: 3, minConf: 88 }
  },

  // --- STAGE 2: PROBABLE TORNADO / STRONG COUPLET / POSSIBLE TOUCHDOWN (YELLOW) ---
  {
    name: 'Radar-Indicated Tornado Warning (Rural)',
    input: { lat: 36.10, lon: -100.30, event: 'Tornado Warning', description: 'HAZARD...TORNADO SOURCE...RADAR INDICATED ROTATION', velocityDeltaKts: 52, hookEchoDetected: true },
    expect: { detected: true, stage: 2, cityThreat: false }
  },
  {
    name: 'Strong 55kt Velocity Couplet + Funnel Cloud (Pre-Warning)',
    input: { lat: 39.20, lon: -99.10, event: 'Severe Thunderstorm Warning', lsrFunnelCloud: true, velocityDeltaKts: 55, hookEchoDetected: true, reflectivityDbz: 61 },
    expect: { detected: true, stage: 2 }
  },
  {
    name: 'NWS Tornado Warning Radar Indicated w/o Ground TDS',
    input: { lat: 41.00, lon: -97.60, event: 'Tornado Warning', description: 'Radar indicated rotation capable of producing a tornado', velocityDeltaKts: 44, dualPolCC: 0.94 },
    expect: { detected: true, stage: 2 }
  },
  {
    name: 'Moderate Velocity Couplet 48kt + CC Drop 0.80',
    input: { lat: 35.90, lon: -91.20, event: 'Tornado Warning', velocityDeltaKts: 48, dualPolCC: 0.80, reflectivityDbz: 60 },
    expect: { detected: true, stage: 2 }
  },
  {
    name: 'Pixel Radar Couplet + Funnel Cloud',
    input: { lat: 37.30, lon: -96.10, event: 'Severe Thunderstorm Warning', radarPixelCouplet: true, lsrFunnelCloud: true, hookEchoDetected: true, openMeteoCape: 2400 },
    expect: { detected: true, stage: 2 }
  },
  {
    name: 'Tornado Warning + Moderate Shear + Echo Tops',
    input: { lat: 33.80, lon: -89.40, event: 'Tornado Warning', echoTopsKft: 52, reflectivityDbz: 59, openMeteoCape: 1900 },
    expect: { detected: true, stage: 2 }
  },

  // --- STAGE 1: TORNADO RISK / IN-CLOUD MESOCYCLONE / SUPERCELL (GREEN) ---
  {
    name: 'Severe Thunderstorm Warning w/ Tornado Possible Tag',
    input: { lat: 36.60, lon: -98.80, event: 'Severe Thunderstorm Warning', description: 'TORNADO...POSSIBLE. 60 MPH wind gusts and quarter size hail.', windGustMph: 60, hailInches: 1.0 },
    expect: { detected: true, stage: 1 }
  },
  {
    name: 'Weak Velocity Rotation 30kt in High-CAPE Watch',
    input: { lat: 38.60, lon: -99.80, event: 'Tornado Watch', velocityDeltaKts: 30, openMeteoCape: 2500, openMeteoShearKt: 40 },
    expect: { detected: true, stage: 1 }
  },
  {
    name: 'Hook Echo Only (Unwarned Incipient Supercell)',
    input: { lat: 35.10, lon: -100.80, event: 'Special Weather Statement', hookEchoDetected: true, reflectivityDbz: 58, openMeteoCape: 1800, velocityDeltaKts: 28 },
    expect: { detected: true, stage: 1 }
  },
  {
    name: 'Severe Supercell 75mph + 2.0" Hail (Non-Rotating)',
    input: { lat: 40.20, lon: -99.40, event: 'Severe Thunderstorm Warning', windGustMph: 75, hailInches: 2.0, reflectivityDbz: 63 },
    expect: { detected: true, stage: 1 }
  },
  {
    name: 'Tornado Watch w/ Supportive Shear & CAPE',
    input: { lat: 34.40, lon: -96.30, event: 'Tornado Watch', openMeteoCape: 2400, openMeteoShearKt: 38 },
    expect: { detected: true, stage: 1 }
  },

  // --- CITY-HEADING OVERRIDE (PURPLE / VIOLET) ---
  {
    name: 'City Heading PURPLE: WSW Storm Toward Oklahoma City',
    input: { lat: 35.30, lon: -97.72, event: 'Tornado Warning', motion_deg: 240, motion_kts: 35, velocityDeltaKts: 58, headline: 'Tornado Warning moving toward OKC' },
    expect: { detected: true, cityThreat: true, expectedCity: 'Oklahoma City' }
  },
  {
    name: 'City Heading PURPLE: West-Moving Cell Toward Dallas TX (over Irving)',
    input: { lat: 32.78, lon: -96.96, event: 'Tornado Warning', motion_deg: 270, motion_kts: 40, velocityDeltaKts: 65, dualPolCC: 0.66 },
    expect: { detected: true, stage: 3, cityThreat: true, expectedCity: 'Dallas' }
  },
  {
    name: 'City Heading PURPLE: Arlington Immediate Hit -> Dallas Corridor',
    input: { lat: 32.74, lon: -97.12, event: 'Tornado Warning', motion_deg: 270, motion_kts: 38, velocityDeltaKts: 58 },
    expect: { detected: true, stage: 2, cityThreat: true, expectedCity: 'Arlington' }
  },
  {
    name: 'City Heading PURPLE: Text MOVING NORTHEAST Toward Tulsa OK',
    input: { lat: 35.98, lon: -96.18, event: 'Tornado Warning', description: 'TORNADO WARNING MOVING NORTHEAST AT 45 MPH', velocityDeltaKts: 50 },
    expect: { detected: true, cityThreat: true, expectedCity: 'Tulsa' }
  },
  {
    name: 'City Heading PURPLE: Storm Inside Moore OK Moving ENE',
    input: { lat: 35.33, lon: -97.50, event: 'Tornado Warning', description: 'TORNADO...OBSERVED', motion_deg: 240, motion_kts: 30, velocityDeltaKts: 70 },
    expect: { detected: true, stage: 3, cityThreat: true, expectedCity: 'Moore' }
  },
  {
    name: 'Non-City Trajectory: Moving AWAY from Dallas (Eastward away)',
    input: { lat: 32.78, lon: -96.50, event: 'Tornado Warning', motion_deg: 270, motion_kts: 35, velocityDeltaKts: 50 },
    expect: { detected: true, stage: 2, cityThreat: false }
  },

  // --- FALSE POSITIVE NEGATIVES (MUST NOT TRIGGER!) ---
  {
    name: 'FP Guard: High Wind Watch NM (50 MPH, No Rotation)',
    input: { lat: 34.8788, lon: -104.9590, event: 'High Wind Watch', windGustMph: 50 },
    expect: { detected: false }
  },
  {
    name: 'FP Guard: Winter Weather Advisory AK',
    input: { lat: 61.20, lon: -149.80, event: 'Winter Weather Advisory', windGustMph: 40 },
    expect: { detected: false }
  },
  {
    name: 'FP Guard: Special Weather Statement (Cold Rain, Low CAPE)',
    input: { lat: 47.60, lon: -122.30, event: 'Special Weather Statement', openMeteoCape: 80 },
    expect: { detected: false }
  },
  {
    name: 'FP Guard: Flash Flood Warning (No Rotation, Heavy Rain)',
    input: { lat: 30.10, lon: -95.40, event: 'Flash Flood Warning', reflectivityDbz: 48 },
    expect: { detected: false }
  },
  {
    name: 'FP Guard: High CAPE Summer Day Without Storm or Rotation',
    input: { lat: 32.50, lon: -97.10, event: 'Heat Advisory', openMeteoCape: 3200 },
    expect: { detected: false }
  },
  {
    name: 'FP Guard: Minor Severe Thunderstorm (Straight-Line 58mph, No Hail, No Rotation)',
    input: { lat: 41.20, lon: -96.00, event: 'Severe Thunderstorm Warning', windGustMph: 58, hailInches: 0.75 },
    expect: { detected: false }
  },
  {
    name: 'FP Guard: Invalid Null Coordinates',
    input: { lat: NaN, lon: -97.0, event: 'Tornado Warning' },
    expect: { detected: false }
  },

  // --- EU / DACH & OPS-1 TRIGGER CONFIG EDGE CASES ---
  {
    name: 'EU/DACH PURPLE: Severe Mesocyclone Approaching München DE',
    input: { lat: 48.05, lon: 11.35, event: 'Severe Thunderstorm Warning', headline: 'Tornado Possible Supercell', description: 'TORNADO POSSIBLE MOVING NORTHEAST AT 45 MPH', velocityDeltaKts: 50, hookEchoDetected: true },
    expect: { detected: true, stage: 2, cityThreat: true, expectedCity: 'München' }
  },
  {
    name: 'EU/DACH PURPLE: Funnel + Couplet Heading to Berlin DE',
    input: { lat: 52.40, lon: 13.15, event: 'Tornado Warning', description: 'MOVING ENE AT 40 MPH', lsrFunnelCloud: true, velocityDeltaKts: 48 },
    expect: { detected: true, stage: 2, cityThreat: true, expectedCity: 'Berlin' }
  },
  {
    name: 'Unwarned Dual-Pol TDS Drop (CC 0.68) + High Velocity (66kt) -> Stage 3',
    input: { lat: 37.10, lon: -98.50, event: 'Severe Thunderstorm Warning', dualPolCC: 0.68, velocityDeltaKts: 66, hookEchoDetected: true },
    expect: { detected: true, stage: 3, minConf: 90 }
  },
  {
    name: 'Extreme TVS (78kt) + Hook + 65 dBZ Core -> Stage 3',
    input: { lat: 34.90, lon: -99.30, event: 'Tornado Warning', velocityDeltaKts: 78, hookEchoDetected: true, reflectivityDbz: 65 },
    expect: { detected: true, stage: 3, minConf: 90 }
  },
  {
    name: 'Pure Supercell Suppressed When triggers.supercell=false',
    input: { lat: 40.20, lon: -99.40, event: 'Severe Thunderstorm Warning', windGustMph: 75, hailInches: 2.0, reflectivityDbz: 63 },
    config: { enabled: true, minConfidence: 20, triggers: { tornado: true, supercell: false, cityThreat: true } },
    expect: { detected: false }
  },
  {
    name: 'Stage 1 Excluded When minConfidence=60',
    input: { lat: 36.60, lon: -98.80, event: 'Severe Thunderstorm Warning', description: 'TORNADO...POSSIBLE', windGustMph: 60 },
    config: { enabled: true, minConfidence: 60, triggers: { tornado: true, supercell: true, cityThreat: true } },
    expect: { detected: false }
  },
  {
    name: 'Detector Disabled in OPS-1 Panel -> Returns Null',
    input: { lat: 35.33, lon: -97.49, event: 'Tornado Warning', description: 'TORNADO...OBSERVED', velocityDeltaKts: 78 },
    config: { enabled: false },
    expect: { detected: false }
  },
  {
    name: 'City Override Disabled -> Keeps Pure Stage 3 RED',
    input: { lat: 35.30, lon: -97.72, event: 'Tornado Warning', description: 'TORNADO...OBSERVED', motion_deg: 240, motion_kts: 35, velocityDeltaKts: 65 },
    config: { enabled: true, minConfidence: 25, triggers: { tornado: true, supercell: true, cityThreat: false } },
    expect: { detected: true, stage: 3, cityThreat: false }
  }
];

let passed = 0;
let failures = [];

for (const tc of CASES) {
  const res = det.evaluateStormCandidate(tc.input, tc.config);
  let ok = true;
  let why = '';
  if (tc.expect.detected === false) {
    if (res !== null) {
      ok = false;
      why = `Expected null, got stage=${res.stage} conf=${res.confidencePct}%`;
    }
  } else {
    if (!res) {
      ok = false;
      why = 'Expected detection, got null';
    } else {
      if (tc.expect.stage != null && res.stage !== tc.expect.stage) {
        ok = false;
        why += `stage expected ${tc.expect.stage} got ${res.stage}; `;
      }
      if (tc.expect.cityThreat !== undefined && res.isCityThreat !== tc.expect.cityThreat) {
        ok = false;
        why += `cityThreat expected ${tc.expect.cityThreat} got ${res.isCityThreat} (${res.cityThreat?.city || 'none'}); `;
      }
      if (tc.expect.expectedCity && res.cityThreat?.city !== tc.expect.expectedCity) {
        ok = false;
        why += `city expected ${tc.expect.expectedCity} got ${res.cityThreat?.city}; `;
      }
      if (tc.expect.minConf != null && res.confidencePct < tc.expect.minConf) {
        ok = false;
        why += `minConf expected >=${tc.expect.minConf} got ${res.confidencePct}; `;
      }
    }
  }
  if (ok) passed++;
  else failures.push({ name: tc.name, why });
}

const accuracy = Math.round((passed / CASES.length) * 1000) / 10;
console.log(`=== RSI TORNADO DETECTOR BENCHMARK ===`);
console.log(`Passed: ${passed}/${CASES.length} (${accuracy}%)`);
if (failures.length) {
  console.log('Failures:', JSON.stringify(failures, null, 2));
}
assert.ok(accuracy >= 90.0, `Accuracy ${accuracy}% is below required 90.0% threshold!`);
console.log('VERDICT: PASS (>= 90.0% ACCURACY CERTIFIED)');

// --- SIREN TIER & MUTE-UNTIL-NEW-NODE STATE MACHINE TESTS ---
const detGreen = det.evaluateStormCandidate({ lat: 36.60, lon: -98.80, event: 'Severe Thunderstorm Warning', description: 'TORNADO...POSSIBLE', windGustMph: 60 });
const detYellow = det.evaluateStormCandidate({ lat: 36.10, lon: -100.30, event: 'Tornado Warning', description: 'RADAR INDICATED', velocityDeltaKts: 52 });
const detRed = det.evaluateStormCandidate({ lat: 36.85, lon: -99.60, event: 'Tornado Warning', description: 'TORNADO...OBSERVED', lsrTornadoConfirmed: true, velocityDeltaKts: 68 });
const detPurple = det.evaluateStormCandidate({ lat: 35.30, lon: -97.72, event: 'Tornado Warning', motion_deg: 240, motion_kts: 35, velocityDeltaKts: 58 });

assert.equal(det.getDetectionTierKey(detGreen), 'green');
assert.equal(det.getDetectionTierKey(detYellow), 'yellow');
assert.equal(det.getDetectionTierKey(detRed), 'red');
assert.equal(det.getDetectionTierKey(detPurple), 'purple');

// Priority pick selects purple continuous alarm over red/yellow/green
let alarm = det.selectActiveAlarmTarget([detGreen, detYellow, detRed, detPurple], new Set(), true);
assert.equal(alarm?.tier, 'purple');

// Mute current nodes -> muted stays silent across identical rescan
const mutedSet = new Set([detGreen, detYellow].map(det.getDetectionSignature));
assert.equal(det.selectActiveAlarmTarget([detGreen, detYellow], mutedSet, true), null);

// New node arrives -> wakes up siren cleanly!
alarm = det.selectActiveAlarmTarget([detGreen, detYellow, detRed], mutedSet, true);
assert.equal(alarm?.tier, 'red');

// Escalation of muted node (same coords/id escalates yellow -> red) -> wakes up siren cleanly!
const escalated = Object.assign({}, detYellow, { stage: 3, isCityThreat: false });
assert.equal(det.selectActiveAlarmTarget([escalated], mutedSet, true)?.tier, 'red');

// Disabled sound toggle suppresses all audio
assert.equal(det.selectActiveAlarmTarget([detPurple], new Set(), false), null);
console.log('SIREN TIER & MUTE-UNTIL-NEW-NODE STATE MACHINE: PASS');

// --- NWS TRIPLE-DOT EVENT MOTION DESCRIPTION PARSING TEST ---
const nwsRawMotion = det.evaluateStormCandidate({
  lat: 47.41, lon: -122.13,
  event: 'Severe Thunderstorm Warning',
  description: 'TORNADO...POSSIBLE. Strong gusty winds up to 65 mph and hail.',
  windGustMph: 65,
  motion_vector: '2026-11-26T20:44:00-00:00...storm...249DEG...29KT...47.41,-122.13'
});
assert.ok(nwsRawMotion, 'NWS raw triple-dot motion candidate should evaluate cleanly');
assert.match(nwsRawMotion.motionLabel || '', /69° ENE @ 29 KTS/, `Expected parsed '69° ENE @ 29 KTS', got '${nwsRawMotion.motionLabel}'`);
console.log('NWS TRIPLE-DOT MOTION PARSER TEST: PASS');
