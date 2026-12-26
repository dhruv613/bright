import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  buildPinPreviewUrl,
  getCurrentBrowserPosition,
  isGeoError,
  matchServiceArea,
  parseCoordinatesInput,
  reverseGeocode,
  type ReverseGeocodeResult,
} from '../src/utils/location.ts';
import type { ServiceArea } from '../src/services/api.ts';

const SAMPLE_AREAS: ServiceArea[] = [
  { id: 'area_radhanpur', name: 'Radhanpur Road', zoneLabel: 'West Mehsana', travelBufferMinutes: 20, active: true, notes: '' },
  { id: 'area_modhera', name: 'Modhera Road', zoneLabel: 'North-West Mehsana', travelBufferMinutes: 20, active: true, notes: '' },
  { id: 'area_ramosana', name: 'Ramosana', zoneLabel: 'South-East Mehsana', travelBufferMinutes: 20, active: true, notes: '' },
  { id: 'area_palavasna', name: 'Palavasna', zoneLabel: 'South Mehsana', travelBufferMinutes: 20, active: true, notes: '' },
  { id: 'area_gidc', name: 'Mehsana GIDC', zoneLabel: 'Industrial Belt', travelBufferMinutes: 25, active: true, notes: '' },
  { id: 'area_visnagar', name: 'Visnagar Road', zoneLabel: 'East Mehsana', travelBufferMinutes: 20, active: true, notes: '' },
  { id: 'area_nagalpur', name: 'Nagalpur', zoneLabel: 'Central-East Mehsana', travelBufferMinutes: 20, active: true, notes: '' },
];

const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
const originalFetch = globalThis.fetch;

const setGlobal = (key: 'window' | 'navigator', value: unknown) => {
  Object.defineProperty(globalThis, key, {
    value,
    configurable: true,
    writable: true,
  });
};

afterEach(() => {
  if (originalWindow) {
    Object.defineProperty(globalThis, 'window', originalWindow);
  } else {
    delete (globalThis as Record<string, unknown>).window;
  }
  if (originalNavigator) {
    Object.defineProperty(globalThis, 'navigator', originalNavigator);
  } else {
    delete (globalThis as Record<string, unknown>).navigator;
  }
  globalThis.fetch = originalFetch;
});

describe('parseCoordinatesInput', () => {
  it('parses plain comma-separated and space-separated coordinates', () => {
    assert.deepEqual(parseCoordinatesInput('23.597969, 72.369325'), {
      coords: { lat: 23.597969, lng: 72.369325 },
      error: null,
    });
    assert.deepEqual(parseCoordinatesInput('  -33.86882 151.20929  '), {
      coords: { lat: -33.86882, lng: 151.20929 },
      error: null,
    });
  });

  it('prioritizes !3d/!4d pin coords over @lat,lng viewport coords', () => {
    const url =
      'https://www.google.com/maps/place/Test/@23.600000,72.370000,17z/data=!3m1!4b1!4m6!3m5!1s0x0!8m2!3d23.599123!4d72.353456!16s%2Fg';
    assert.deepEqual(parseCoordinatesInput(url), {
      coords: { lat: 23.599123, lng: 72.353456 },
      error: null,
    });
  });

  it('parses Google Maps @lat,lng, ?q=, %2C-encoded query params, and geo: URI', () => {
    assert.deepEqual(
      parseCoordinatesInput('https://www.google.com/maps/@23.597969,72.369325,17z'),
      { coords: { lat: 23.597969, lng: 72.369325 }, error: null },
    );
    assert.deepEqual(
      parseCoordinatesInput('https://maps.google.com/?q=23.588000%2C72.369300'),
      { coords: { lat: 23.588, lng: 72.3693 }, error: null },
    );
    assert.deepEqual(
      parseCoordinatesInput('geo:23.585,72.393'),
      { coords: { lat: 23.585, lng: 72.393 }, error: null },
    );
  });

  it('rejects short Google Maps links with actionable guidance', () => {
    const res = parseCoordinatesInput('https://maps.app.goo.gl/abc123XYZ');
    assert.equal(res.coords, null);
    assert.match(res.error ?? '', /Short Google Maps links/i);
  });

  it('rejects empty, out-of-range, and (0, 0) inputs', () => {
    assert.equal(parseCoordinatesInput('   ').coords, null);
    assert.equal(parseCoordinatesInput('95.12, 72.36').coords, null);
    assert.equal(parseCoordinatesInput('23.59, 190.1').coords, null);
    assert.equal(parseCoordinatesInput('0, 0').coords, null);
  });
});

describe('matchServiceArea', () => {
  it('matches by reverse-geocoded area name first', () => {
    const geo: ReverseGeocodeResult = {
      formattedAddress: 'Shanti Society, Radhanpur Road, Mehsana, Gujarat',
      streetAddress: 'Shanti Society, Radhanpur Road, Mehsana',
      localityHint: 'Radhanpur Road',
      city: 'Mehsana',
      pinCode: '384002',
      landmark: '',
      provider: 'nominatim',
    };
    const match = matchServiceArea({ lat: 23.592, lng: 72.365 }, SAMPLE_AREAS, geo);
    assert.equal(match.areaId, 'area_radhanpur');
    assert.equal(match.outsideMehsana, false);
    assert.equal(match.matchSource, 'name');
  });

  it('matches by area keyword (dediyasan -> area_gidc)', () => {
    const geo: ReverseGeocodeResult = {
      formattedAddress: 'Phase 2, Dediyasan, Mehsana, Gujarat',
      streetAddress: 'Phase 2, Dediyasan, Mehsana',
      localityHint: 'Dediyasan',
      city: 'Mehsana',
      pinCode: '384002',
      landmark: '',
      provider: 'nominatim',
    };
    const match = matchServiceArea({ lat: 23.586, lng: 72.346 }, SAMPLE_AREAS, geo);
    assert.equal(match.areaId, 'area_gidc');
    assert.equal(match.matchSource, 'name');
  });

  it('falls back to nearest Mehsana area when geo is null', () => {
    const match = matchServiceArea({ lat: 23.605, lng: 72.36 }, SAMPLE_AREAS, null);
    assert.equal(match.areaId, 'area_modhera');
    assert.equal(match.outsideMehsana, false);
    assert.equal(match.matchSource, 'nearest');
  });

  it('marks locations outside Mehsana (>18 km) as outsideMehsana without selecting an area', () => {
    const match = matchServiceArea({ lat: 23.0225, lng: 72.5714 }, SAMPLE_AREAS, null);
    assert.equal(match.areaId, null);
    assert.equal(match.outsideMehsana, true);
    assert.equal(match.matchSource, 'none');
    assert.ok((match.distanceKm ?? 0) > 50);
  });
});

describe('getCurrentBrowserPosition', () => {
  it('returns INSECURE_CONTEXT when window.isSecureContext is false', async () => {
    setGlobal('window', { isSecureContext: false });
    setGlobal('navigator', { geolocation: { getCurrentPosition: () => {} } });

    await assert.rejects(
      () => getCurrentBrowserPosition(),
      (err: unknown) => isGeoError(err) && err.code === 'INSECURE_CONTEXT',
    );
  });

  it('returns UNSUPPORTED when navigator.geolocation is absent', async () => {
    setGlobal('window', { isSecureContext: true });
    setGlobal('navigator', {});

    await assert.rejects(
      () => getCurrentBrowserPosition(),
      (err: unknown) => isGeoError(err) && err.code === 'UNSUPPORTED',
    );
  });

  it('returns normalized coords on Stage 1 high-accuracy success', async () => {
    setGlobal('window', { isSecureContext: true });
    const seenOpts: PositionOptions[] = [];
    setGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (
          success: PositionCallback,
          _error: PositionErrorCallback,
          opts: PositionOptions,
        ) => {
          seenOpts.push(opts);
          success({
            coords: {
              latitude: 23.59901234,
              longitude: 72.35304567,
              accuracy: 18.6,
              altitude: null,
              altitudeAccuracy: null,
              heading: null,
              speed: null,
              toJSON: () => ({}),
            },
            timestamp: Date.now(),
            toJSON: () => ({}),
          });
        },
      },
    });

    const coords = await getCurrentBrowserPosition();
    assert.deepEqual(coords, { lat: 23.599012, lng: 72.353046, accuracyMeters: 19 });
    assert.equal(seenOpts.length, 1);
    assert.equal(seenOpts[0].enableHighAccuracy, true);
  });

  it('retries Stage 2 with low-accuracy after Stage 1 TIMEOUT or POSITION_UNAVAILABLE', async () => {
    setGlobal('window', { isSecureContext: true });
    const seenOpts: PositionOptions[] = [];
    setGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (
          success: PositionCallback,
          error: PositionErrorCallback,
          opts: PositionOptions,
        ) => {
          seenOpts.push(opts);
          if (seenOpts.length === 1) {
            error({ code: 3, message: 'timeout', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
            return;
          }
          success({
            coords: {
              latitude: 23.588,
              longitude: 72.3693,
              accuracy: 65,
              altitude: null,
              altitudeAccuracy: null,
              heading: null,
              speed: null,
              toJSON: () => ({}),
            },
            timestamp: Date.now(),
            toJSON: () => ({}),
          });
        },
      },
    });

    const coords = await getCurrentBrowserPosition();
    assert.deepEqual(coords, { lat: 23.588, lng: 72.3693, accuracyMeters: 65 });
    assert.equal(seenOpts.length, 2);
    assert.equal(seenOpts[0].enableHighAccuracy, true);
    assert.equal(seenOpts[1].enableHighAccuracy, false);
  });

  it('fails immediately without Stage 2 retry on PERMISSION_DENIED', async () => {
    setGlobal('window', { isSecureContext: true });
    let calls = 0;
    setGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (_s: PositionCallback, error: PositionErrorCallback) => {
          calls += 1;
          error({ code: 1, message: 'denied', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
        },
      },
    });

    await assert.rejects(
      () => getCurrentBrowserPosition(),
      (err: unknown) => isGeoError(err) && err.code === 'PERMISSION_DENIED',
    );
    assert.equal(calls, 1);
  });

  it('reports TIMEOUT (not PERMISSION_DENIED) if both stages time out', async () => {
    setGlobal('window', { isSecureContext: true });
    let calls = 0;
    setGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (_s: PositionCallback, error: PositionErrorCallback) => {
          calls += 1;
          error({ code: 3, message: 'timeout', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
        },
      },
    });

    await assert.rejects(
      () => getCurrentBrowserPosition(),
      (err: unknown) => isGeoError(err) && err.code === 'TIMEOUT',
    );
    assert.equal(calls, 2);
  });
});

describe('reverseGeocode', () => {
  it('parses Nominatim response for street, 6-digit PIN, landmark, and city', async () => {
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          display_name: '12, Radhanpur Road, Mehsana, Gujarat, 384002, India',
          address: {
            house_number: '12',
            road: 'Radhanpur Road',
            suburb: 'Shanti Nagar',
            city: 'Mehsana',
            postcode: '384 002',
            amenity: 'Shanti Circle',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )) as typeof fetch;

    const result = await reverseGeocode(23.599, 72.353);
    assert.ok(result);
    assert.equal(result.provider, 'nominatim');
    assert.equal(result.streetAddress, '12 Radhanpur Road, Shanti Nagar, Mehsana');
    assert.equal(result.pinCode, '384002');
    assert.equal(result.landmark, 'Shanti Circle');
    assert.equal(result.city, 'Mehsana');
  });

  it('falls back to BigDataCloud when Nominatim fails', async () => {
    let callCount = 0;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      callCount += 1;
      const url = String(input);
      if (url.includes('nominatim')) {
        return new Response('rate limited', { status: 429 });
      }
      return new Response(
        JSON.stringify({
          locality: 'Radhanpur Road',
          city: 'Mehsana',
          principalSubdivision: 'Gujarat',
          postcode: '384002',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof fetch;

    const result = await reverseGeocode(23.599, 72.353);
    assert.equal(callCount, 2);
    assert.ok(result);
    assert.equal(result.provider, 'bigdatacloud');
    assert.equal(result.streetAddress, 'Radhanpur Road, Mehsana, Gujarat');
    assert.equal(result.pinCode, '384002');
  });

  it('returns null gracefully when both providers fail', async () => {
    globalThis.fetch = (async () => {
      throw new Error('offline');
    }) as typeof fetch;

    const result = await reverseGeocode(23.599, 72.353);
    assert.equal(result, null);
  });
});

describe('buildPinPreviewUrl', () => {
  it('builds a clean Google Maps query URL for coordinates', () => {
    assert.equal(
      buildPinPreviewUrl({ lat: 23.599012, lng: 72.353046 }),
      'https://www.google.com/maps?q=23.599012%2C72.353046',
    );
  });
});
