import { describe, expect, it } from 'vitest';
import {
  buildDirectionsUrl,
  formatCountdown,
  formatInrPaise,
  mapOfferErrorMessage,
} from './utils/workerFormat';

describe('workerFormat utilities', () => {
  it('formats paise into en-IN INR', () => {
    expect(formatInrPaise(59900)).toBe('₹599');
    expect(formatInrPaise(119900)).toBe('₹1,199');
  });

  it('computes countdown and marks expired', () => {
    const base = Date.parse('2026-12-23T10:00:00Z');
    const active = formatCountdown('2026-12-23T10:08:42Z', base);
    expect(active.expired).toBe(false);
    expect(active.label).toBe('08:42');

    const exp = formatCountdown('2026-12-23T09:59:50Z', base);
    expect(exp.expired).toBe(true);
    expect(exp.label).toBe('Expired');
  });

  it('maps conflict codes cleanly without exposing private info', () => {
    expect(mapOfferErrorMessage('ALREADY_CLAIMED')).toBe('Another worker accepted this wash.');
    expect(mapOfferErrorMessage('EXPIRED')).toBe('This offer window has expired.');
    expect(mapOfferErrorMessage('WITHDRAWN')).toBe('Dispatch withdrew this offer.');
    expect(mapOfferErrorMessage('SLOT_CONFLICT')).toContain('overlaps');
  });

  it('builds safe URL-encoded Google Maps directions URLs', () => {
    const url = buildDirectionsUrl('B-12 Orchid Society', 'Radhanpur Road');
    expect(url).toContain('https://www.google.com/maps/dir/?api=1&destination=');
    expect(url).toContain('Radhanpur');
    expect(url).toContain('Mehsana');
  });
});
