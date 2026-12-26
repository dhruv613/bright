import type { ServiceArea } from '../services/api';

export interface GeoCoords {
  lat: number;
  lng: number;
  accuracyMeters?: number;
}

export interface ReverseGeocodeResult {
  formattedAddress: string;
  streetAddress: string;
  localityHint: string;
  city: string;
  pinCode: string;
  landmark: string;
  provider: 'nominatim' | 'bigdatacloud';
}

export type GeoErrorCode =
  | 'UNSUPPORTED'
  | 'INSECURE_CONTEXT'
  | 'PERMISSION_DENIED'
  | 'POSITION_UNAVAILABLE'
  | 'TIMEOUT'
  | 'UNKNOWN';

export interface GeoError {
  code: GeoErrorCode;
  message: string;
}

export interface AreaMatchResult {
  areaId: string | null;
  areaName: string | null;
  distanceKm: number | null;
  outsideMehsana: boolean;
  matchSource: 'name' | 'nearest' | 'none';
}

export const isGeoError = (err: unknown): err is GeoError =>
  typeof err === 'object' &&
  err !== null &&
  'code' in err &&
  'message' in err &&
  typeof (err as { code: unknown }).code === 'string' &&
  typeof (err as { message: unknown }).message === 'string';

const PERMISSION_DENIED_MESSAGE =
  'Location permission is blocked for this site. Allow Location in your browser site settings (tap the lock/settings icon in the address bar) and tap Try Again, or paste a Google Maps link / enter your address manually.';

const POSITION_UNAVAILABLE_MESSAGE =
  'Could not get a GPS fix from your device. Turn on Location / GPS in your device settings and tap Try Again, or paste a Google Maps link / enter your address manually.';

const TIMEOUT_MESSAGE =
  'Location request timed out. Check your device Location settings and tap Try Again, or paste a Google Maps link / enter your address manually.';

const UNKNOWN_ERROR_MESSAGE =
  'Unable to read your current location. Try again, paste a Google Maps link, or enter your address manually.';

const readPosition = (options: PositionOptions): Promise<GeolocationPosition> =>
  new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });

const normalizePosition = (pos: GeolocationPosition): GeoCoords => ({
  lat: Number(pos.coords.latitude.toFixed(6)),
  lng: Number(pos.coords.longitude.toFixed(6)),
  accuracyMeters: Number.isFinite(pos.coords.accuracy) ? Math.round(pos.coords.accuracy) : undefined,
});

const mapPositionError = (err: unknown): GeoError => {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? Number((err as { code: unknown }).code)
      : 0;
  if (code === 1) {
    return { code: 'PERMISSION_DENIED', message: PERMISSION_DENIED_MESSAGE };
  }
  if (code === 2) {
    return { code: 'POSITION_UNAVAILABLE', message: POSITION_UNAVAILABLE_MESSAGE };
  }
  if (code === 3) {
    return { code: 'TIMEOUT', message: TIMEOUT_MESSAGE };
  }
  return { code: 'UNKNOWN', message: UNKNOWN_ERROR_MESSAGE };
};

export const getCurrentBrowserPosition = async (): Promise<GeoCoords> => {
  if (typeof window !== 'undefined' && window.isSecureContext === false) {
    throw {
      code: 'INSECURE_CONTEXT',
      message:
        'Browser GPS requires HTTPS (or localhost). Open the HTTPS site, or paste a Google Maps link or coordinates below.',
    } satisfies GeoError;
  }

  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    throw {
      code: 'UNSUPPORTED',
      message:
        'Location is unavailable on this browser. Enter your address manually or paste a Google Maps link below.',
    } satisfies GeoError;
  }

  try {
    const pos = await readPosition({
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 30000,
    });
    return normalizePosition(pos);
  } catch (err) {
    const mapped = mapPositionError(err);
    if (mapped.code === 'PERMISSION_DENIED') {
      throw mapped;
    }
    if (mapped.code === 'POSITION_UNAVAILABLE' || mapped.code === 'TIMEOUT') {
      try {
        const fallbackPos = await readPosition({
          enableHighAccuracy: false,
          timeout: 15000,
          maximumAge: 300000,
        });
        return normalizePosition(fallbackPos);
      } catch (fallbackErr) {
        throw mapPositionError(fallbackErr);
      }
    }
    throw mapped;
  }
};

const fetchJsonWithTimeout = async <T>(
  url: string,
  timeoutMs = 6000,
  outerSignal?: AbortSignal,
): Promise<T | null> => {
  if (typeof fetch !== 'function' || outerSignal?.aborted) {
    return null;
  }

  const controller = new AbortController();
  const onOuterAbort = () => controller.abort();
  outerSignal?.addEventListener('abort', onOuterAbort, { once: true });
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    outerSignal?.removeEventListener('abort', onOuterAbort);
  }
};

const dedupeParts = (parts: Array<string | undefined | null>): string[] => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of parts) {
    const val = (raw ?? '').trim();
    if (!val) continue;
    const key = val.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(val);
  }
  return out;
};

const extractSixDigitPin = (raw?: string | null): string => {
  if (!raw) return '';
  const cleaned = raw.replace(/\s+/g, '');
  return /^\d{6}$/.test(cleaned) ? cleaned : '';
};

interface NominatimResponse {
  display_name?: string;
  address?: {
    house_number?: string;
    building?: string;
    house_name?: string;
    amenity?: string;
    shop?: string;
    tourism?: string;
    leisure?: string;
    road?: string;
    residential?: string;
    pedestrian?: string;
    neighbourhood?: string;
    suburb?: string;
    quarter?: string;
    city_district?: string;
    city?: string;
    town?: string;
    village?: string;
    county?: string;
    postcode?: string;
  };
}

interface BigDataCloudResponse {
  locality?: string;
  city?: string;
  principalSubdivision?: string;
  postcode?: string;
}

const parseNominatim = (data: NominatimResponse | null): ReverseGeocodeResult | null => {
  if (!data) return null;
  const addr = data.address ?? {};
  const roadLine = addr.road || addr.residential || addr.pedestrian || '';
  const primaryLead = addr.house_number && roadLine
    ? `${addr.house_number} ${roadLine}`
    : addr.building || addr.house_name || addr.amenity || '';
  const secondaryRoad = addr.house_number && roadLine ? '' : roadLine;
  const areaLine = addr.neighbourhood || addr.suburb || addr.quarter || addr.city_district || '';
  const cityLine = addr.city || addr.town || addr.village || addr.county || '';

  const structuredParts = dedupeParts([primaryLead, secondaryRoad, areaLine, cityLine]);
  const fallbackParts = (data.display_name ?? '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, 3);

  const streetAddress = structuredParts.length > 0 ? structuredParts.join(', ') : fallbackParts.join(', ');
  if (!streetAddress) return null;

  const pinCode = extractSixDigitPin(addr.postcode);
  const landmarkCandidate =
    addr.amenity || addr.shop || addr.tourism || addr.leisure || addr.neighbourhood || addr.suburb || '';
  const landmark =
    landmarkCandidate && landmarkCandidate.trim().toLowerCase() !== streetAddress.trim().toLowerCase()
      ? landmarkCandidate.trim()
      : '';
  const localityHint =
    addr.suburb ||
    addr.neighbourhood ||
    addr.road ||
    addr.city_district ||
    addr.village ||
    addr.town ||
    addr.city ||
    '';

  return {
    formattedAddress: (data.display_name ?? streetAddress).trim(),
    streetAddress,
    localityHint: localityHint.trim(),
    city: cityLine.trim(),
    pinCode,
    landmark,
    provider: 'nominatim',
  };
};

const parseBigDataCloud = (data: BigDataCloudResponse | null): ReverseGeocodeResult | null => {
  if (!data) return null;
  const parts = dedupeParts([data.locality, data.city, data.principalSubdivision]);
  const streetAddress = parts.join(', ');
  if (!streetAddress) return null;

  return {
    formattedAddress: streetAddress,
    streetAddress,
    localityHint: (data.locality || data.city || '').trim(),
    city: (data.city || data.locality || '').trim(),
    pinCode: extractSixDigitPin(data.postcode),
    landmark: '',
    provider: 'bigdatacloud',
  };
};

export const reverseGeocode = async (
  lat: number,
  lng: number,
  signal?: AbortSignal,
): Promise<ReverseGeocodeResult | null> => {
  if (signal?.aborted) return null;

  const nominatimUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lng))}&addressdetails=1&zoom=18&accept-language=en`;
  const nominatimRaw = await fetchJsonWithTimeout<NominatimResponse>(nominatimUrl, 6000, signal);
  if (signal?.aborted) return null;
  const nominatimParsed = parseNominatim(nominatimRaw);
  if (nominatimParsed) return nominatimParsed;

  const bdcUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(String(lat))}&longitude=${encodeURIComponent(String(lng))}&localityLanguage=en`;
  const bdcRaw = await fetchJsonWithTimeout<BigDataCloudResponse>(bdcUrl, 6000, signal);
  if (signal?.aborted) return null;
  return parseBigDataCloud(bdcRaw);
};

export const parseCoordinatesInput = (
  raw: string,
): { coords: GeoCoords | null; error: string | null } => {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      coords: null,
      error: 'Paste a Google Maps link or latitude, longitude (e.g., 23.5979, 72.3693).',
    };
  }

  if (/(?:maps\.app\.goo\.gl|goo\.gl\/maps)/i.test(trimmed)) {
    return {
      coords: null,
      error:
        'Short Google Maps links cannot be expanded in the browser. Open the link in Maps, long-press the pin to copy coordinates (e.g., 23.5979, 72.3693), and paste them here.',
    };
  }

  let decoded = trimmed;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    decoded = trimmed;
  }

  const patterns: RegExp[] = [
    /!3d(-?\d{1,2}(?:\.\d+)?)!4d(-?\d{1,3}(?:\.\d+)?)/,
    /[?&](?:q|query|ll|destination|center|daddr)=(?:loc:)?(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/i,
    /@(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/,
    /geo:(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/i,
    /^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,\s]+\s*(-?\d{1,3}(?:\.\d+)?)\s*$/,
  ];

  for (const regex of patterns) {
    const match = decoded.match(regex);
    if (!match) continue;
    const lat = Number(match[1]);
    const lng = Number(match[2]);
    if (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180 &&
      !(lat === 0 && lng === 0)
    ) {
      return {
        coords: {
          lat: Number(lat.toFixed(6)),
          lng: Number(lng.toFixed(6)),
        },
        error: null,
      };
    }
    return {
      coords: null,
      error: 'Coordinates are out of valid range. Latitude must be -90..90 and longitude -180..180.',
    };
  }

  return {
    coords: null,
    error:
      'Could not find valid coordinates. Paste a full Google Maps URL or coordinates like 23.5979, 72.3693.',
  };
};

const MEHSANA_CENTER = { lat: 23.588, lng: 72.3693 };

const AREA_HINTS: Record<string, { lat: number; lng: number; keywords: string[] }> = {
  area_radhanpur: { lat: 23.599, lng: 72.353, keywords: ['radhanpur'] },
  area_modhera: { lat: 23.606, lng: 72.361, keywords: ['modhera'] },
  area_ramosana: { lat: 23.575, lng: 72.388, keywords: ['ramosana'] },
  area_palavasna: { lat: 23.562, lng: 72.371, keywords: ['palavasna'] },
  area_gidc: { lat: 23.586, lng: 72.345, keywords: ['gidc', 'dediyasan'] },
  area_visnagar: { lat: 23.602, lng: 72.4, keywords: ['visnagar'] },
  area_nagalpur: { lat: 23.585, lng: 72.393, keywords: ['nagalpur'] },
  area_highway: { lat: 23.591, lng: 72.374, keywords: ['highway'] },
};

const haversineKm = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

export const matchServiceArea = (
  coords: GeoCoords,
  activeAreas: ServiceArea[],
  geo: ReverseGeocodeResult | null,
): AreaMatchResult => {
  const distToMehsana = haversineKm(coords.lat, coords.lng, MEHSANA_CENTER.lat, MEHSANA_CENTER.lng);

  if (distToMehsana <= 25 && geo) {
    const haystack = `${geo.formattedAddress} ${geo.streetAddress} ${geo.localityHint}`.toLowerCase();
    for (const area of activeAreas) {
      const areaNameLower = area.name.trim().toLowerCase();
      if (areaNameLower && haystack.includes(areaNameLower)) {
        return {
          areaId: area.id,
          areaName: area.name,
          distanceKm: Number(distToMehsana.toFixed(1)),
          outsideMehsana: false,
          matchSource: 'name',
        };
      }
      const hint = AREA_HINTS[area.id];
      if (hint && hint.keywords.some((kw) => haystack.includes(kw))) {
        return {
          areaId: area.id,
          areaName: area.name,
          distanceKm: Number(distToMehsana.toFixed(1)),
          outsideMehsana: false,
          matchSource: 'name',
        };
      }
    }
  }

  if (distToMehsana <= 18) {
    let bestArea: ServiceArea | null = null;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const area of activeAreas) {
      const hint = AREA_HINTS[area.id];
      if (!hint) continue;
      const d = haversineKm(coords.lat, coords.lng, hint.lat, hint.lng);
      if (d < bestDist) {
        bestDist = d;
        bestArea = area;
      }
    }
    if (bestArea) {
      return {
        areaId: bestArea.id,
        areaName: bestArea.name,
        distanceKm: Number(bestDist.toFixed(1)),
        outsideMehsana: false,
        matchSource: 'nearest',
      };
    }
    return {
      areaId: null,
      areaName: null,
      distanceKm: Number(distToMehsana.toFixed(1)),
      outsideMehsana: false,
      matchSource: 'none',
    };
  }

  return {
    areaId: null,
    areaName: null,
    distanceKm: Number(distToMehsana.toFixed(1)),
    outsideMehsana: true,
    matchSource: 'none',
  };
};

export const buildPinPreviewUrl = (coords: GeoCoords): string =>
  `https://www.google.com/maps?q=${encodeURIComponent(`${coords.lat},${coords.lng}`)}`;
