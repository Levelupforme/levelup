import assert from 'node:assert/strict';
import test from 'node:test';

import { dwellSatisfied, haversineMeters, type GeoSample } from './gpsDwell.ts';

const place = { lat: 37.5665, lng: 126.978, radiusM: 100, dwellMinutes: 15 };

test('haversineMeters is ~0 for identical points', () => {
  const d = haversineMeters({ lat: 37.5, lng: 127, atMs: 0 }, { lat: 37.5, lng: 127 });
  assert.ok(d < 0.01);
});

test('haversineMeters is about 111m for 0.001 deg latitude', () => {
  const d = haversineMeters({ lat: 37.0, lng: 127, atMs: 0 }, { lat: 37.001, lng: 127 });
  assert.ok(d > 100 && d < 120);
});

test('dwellSatisfied is false when stay is shorter than dwellMinutes', () => {
  const t0 = Date.UTC(2025, 11, 1, 10, 0, 0);
  const samples: GeoSample[] = [
    { lat: place.lat, lng: place.lng, atMs: t0 },
    { lat: place.lat, lng: place.lng, atMs: t0 + 10 * 60_000 },
  ];
  assert.equal(dwellSatisfied(samples, place), false);
});

test('dwellSatisfied is true for continuous 15+ minute stay inside radius', () => {
  const t0 = Date.UTC(2025, 11, 1, 10, 0, 0);
  const samples: GeoSample[] = [];
  for (let m = 0; m <= 15; m += 1) {
    samples.push({
      lat: place.lat + (m % 2) * 0.0001,
      lng: place.lng,
      atMs: t0 + m * 60_000,
    });
  }
  assert.equal(dwellSatisfied(samples, place), true);
});

test('dwellSatisfied resets when a gap exceeds 2 minutes', () => {
  const t0 = Date.UTC(2025, 11, 1, 10, 0, 0);
  const samples: GeoSample[] = [
    { lat: place.lat, lng: place.lng, atMs: t0 },
    { lat: place.lat, lng: place.lng, atMs: t0 + 60_000 },
    // 3-minute gap → reset
    { lat: place.lat, lng: place.lng, atMs: t0 + 4 * 60_000 },
    { lat: place.lat, lng: place.lng, atMs: t0 + 5 * 60_000 },
  ];
  assert.equal(dwellSatisfied(samples, place), false);
});

test('dwellSatisfied ignores samples outside the geofence', () => {
  const t0 = Date.UTC(2025, 11, 1, 10, 0, 0);
  const samples: GeoSample[] = [];
  for (let m = 0; m <= 8; m += 1) {
    samples.push({ lat: place.lat, lng: place.lng, atMs: t0 + m * 60_000 });
  }
  // Jump outside then return — breaks the continuous inside segment
  samples.push({ lat: place.lat + 0.05, lng: place.lng, atMs: t0 + 9 * 60_000 });
  for (let m = 10; m <= 16; m += 1) {
    samples.push({ lat: place.lat, lng: place.lng, atMs: t0 + m * 60_000 });
  }
  assert.equal(dwellSatisfied(samples, place), false);
});
