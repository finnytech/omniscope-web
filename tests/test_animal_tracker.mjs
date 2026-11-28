import assert from 'node:assert/strict';
import fs from 'node:fs';
import worker from '../_worker.js';

console.log('=== OMNISCOPE v3.0.0 ANIMAL TRACKER VERIFICATION SUITE ===');

// 1. Validate animal_cams.json Zero-Fake integrity
const cams = JSON.parse(fs.readFileSync(new URL('../data/animal_cams.json', import.meta.url), 'utf8'));
assert.ok(Array.isArray(cams) && cams.length >= 6, 'animal_cams.json should contain verified wildlife cams & LILA archives');
for (const c of cams) {
  assert.ok(c.id && c.name && c.species && isFinite(c.lat) && isFinite(c.lon), `Invalid cam entry: ${c.id}`);
  if (c.stream?.type === 'youtube') {
    assert.ok(c.stream.videoId && c.stream.embedUrl.includes(c.stream.videoId), `Invalid YouTube embed for ${c.id}`);
  }
}
console.log(`✅ Verified ${cams.length} authentic wildlife cams & LILA BC datasets`);

// 2. Verify Worker /api/telemetry/animals (live/cams & live providers)
const mockEnv = {
  ASSETS: {
    fetch: async (req) => {
      const p = new URL(req.url).pathname;
      if (p === '/data/animal_cams.json') {
        return new Response(JSON.stringify(cams), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response('Not Found', { status: 404 });
    }
  }
};

const resCams = await worker.fetch(new Request('https://omniscope-web.pages.dev/api/telemetry/animals?source=cams'), mockEnv, {});
assert.equal(resCams.status, 200);
const dataCams = await resCams.json();
assert.equal(dataCams.status, 'ok');
assert.ok(dataCams.count >= 6, `Expected >=6 cam items, got ${dataCams.count}`);
console.log(`✅ Worker /api/telemetry/animals?source=cams returned ${dataCams.count} entries`);

// 3. Verify Worker /api/telemetry/animals?source=birdweather (keyless real-time GraphQL)
const resBw = await worker.fetch(new Request('https://omniscope-web.pages.dev/api/telemetry/animals?source=birdweather'), mockEnv, {});
assert.equal(resBw.status, 200);
const dataBw = await resBw.json();
assert.equal(dataBw.status, 'ok');
assert.ok(Array.isArray(dataBw.animals), 'animals must be an array');
console.log(`✅ Worker /api/telemetry/animals?source=birdweather HTTP 200 (${dataBw.count} live acoustic detections)`);

// 4. Verify Worker /api/telemetry/animals/track endpoint (ERDDAP track Haversine distance)
const trackUrl = 'https://omniscope-web.pages.dev/api/telemetry/animals/track?id=atn-test&provider=erddap&dataset=atn_85877_spotted-seal_trajectory_20100506-20100626';
const resTrack = await worker.fetch(new Request(trackUrl), mockEnv, {});
assert.equal(resTrack.status, 200);
const dataTrack = await resTrack.json();
assert.equal(dataTrack.status, 'ok');
assert.ok(dataTrack.count >= 2 && dataTrack.distance_km > 0, `Expected real seal track points + km, got count=${dataTrack.count}, km=${dataTrack.distance_km}`);
console.log(`✅ Worker /api/telemetry/animals/track ERDDAP trajectory: ${dataTrack.count} fixes, ${dataTrack.distance_km} km`);

// 5. Verify LILA BC real bucket streaming (/lila-stream + /lila-frame JPEG byte-range)
const resLila = await worker.fetch(new Request('https://omniscope-web.pages.dev/api/telemetry/animals/lila-stream?dataset=lindenthal'), mockEnv, {});
assert.equal(resLila.status, 200);
const dataLila = await resLila.json();
assert.equal(dataLila.status, 'ok');
assert.ok(Array.isArray(dataLila.sequences) && dataLila.sequences.length >= 1, 'Expected >=1 Lindenthal sequences');
const firstFrameUrl = dataLila.sequences[0]?.frames?.[0]?.url;
assert.ok(firstFrameUrl && firstFrameUrl.includes('/api/telemetry/animals/lila-frame'), `Expected frame proxy URL, got ${firstFrameUrl}`);
const resFrame = await worker.fetch(new Request('https://omniscope-web.pages.dev' + firstFrameUrl), mockEnv, {});
assert.equal(resFrame.status, 200);
assert.equal(resFrame.headers.get('content-type'), 'image/jpeg');
const jpgBytes = new Uint8Array(await resFrame.arrayBuffer());
assert.ok(jpgBytes[0] === 0xff && jpgBytes[1] === 0xd8 && jpgBytes[2] === 0xff, 'Expected authentic JPEG header FF D8 FF');
console.log(`✅ Worker LILA BC bucket stream: ${dataLila.sequences.length} sequences, verified live JPEG (${jpgBytes.length} bytes)`);
