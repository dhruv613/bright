import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  LocateFixed,
  LogOut,
  MapPin,
  Phone,
  Trash2,
} from 'lucide-react';
import {
  PublicApiError,
  addDaysIso,
  formatInr,
  formatIstDate,
  formatSlotTime,
  getTodayIst,
  publicApi,
  toTelHref,
  type BookingConfirmation,
  type SlotItem,
  type VehicleCategoryKey,
} from '@/services/api';
import { BUSINESS_FALLBACK, MEDIA } from '@/config/media';
import { useCustomerAuth } from '@/hooks/useCustomerAuth';
import { BrightWordmark } from '@/components/BrightWordmark';
import { CarModelCombobox } from '@/components/CarModelCombobox';
import {
  buildPinPreviewUrl,
  getCurrentBrowserPosition,
  isGeoError,
  matchServiceArea,
  parseCoordinatesInput,
  reverseGeocode,
  type GeoCoords,
  type ReverseGeocodeResult,
} from '@/utils/location';

type GpsTone = 'info' | 'success' | 'warning' | 'error';

const GPS_BANNER_STYLES: Record<GpsTone, React.CSSProperties> = {
  info: { background: '#f8fafc', border: '1px solid #cbd5e1', color: '#1e293b' },
  success: { background: '#f0fdf4', border: '1px solid #86efac', color: '#14532d' },
  warning: { background: '#fffbeb', border: '1px solid #fcd34d', color: '#92400e' },
  error: { background: '#fef2f2', border: '1px solid #fca5a5', color: '#991b1b' },
};

const makeKey = () => `bk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

export const BookPage: React.FC = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { customer, loading: authLoading, setCustomer, logout } = useCustomerAuth();

  const { data: catalog, isLoading, isError } = useQuery({
    queryKey: ['public-catalog'],
    queryFn: () => publicApi.getCatalog(),
  });

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [serviceAreaId, setServiceAreaId] = useState<string>('');
  const [outOfArea, setOutOfArea] = useState(false);
  const [vehicleCategory, setVehicleCategory] = useState<VehicleCategoryKey>(() => {
    const v = params.get('vehicle');
    return v === 'hatchback' || v === 'suv_muv' || v === 'sedan' ? v : 'sedan';
  });
  const [serviceId, setServiceId] = useState<string>(params.get('service') ?? 'pkg_inside_out');
  const [bookingDate, setBookingDate] = useState<string>('');
  const [slotMinutes, setSlotMinutes] = useState<number | null>(null);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [address, setAddress] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [landmark, setLandmark] = useState('');
  const [accessNotes, setAccessNotes] = useState('');
  const [hasParkingPermission, setHasParkingPermission] = useState(true);
  const [hasWater, setHasWater] = useState(true);
  const [hasPower, setHasPower] = useState(true);
  const [coords, setCoords] = useState<GeoCoords | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsPhase, setGpsPhase] = useState<'idle' | 'locating' | 'geocoding'>('idle');
  const [gpsMessage, setGpsMessage] = useState<{ tone: GpsTone; text: string } | null>(null);
  const [detectedGeo, setDetectedGeo] = useState<ReverseGeocodeResult | null>(null);
  const [addressAutoFilled, setAddressAutoFilled] = useState(false);
  const [pinAutoFilled, setPinAutoFilled] = useState(false);
  const [landmarkAutoFilled, setLandmarkAutoFilled] = useState(false);
  const [manualPinOpen, setManualPinOpen] = useState(false);
  const [manualPinInput, setManualPinInput] = useState('');
  const [manualPinError, setManualPinError] = useState<string | null>(null);

  const geoAbortRef = useRef<AbortController | null>(null);
  const addressStateRef = useRef({
    address,
    pinCode,
    landmark,
    addressAutoFilled,
    pinAutoFilled,
    landmarkAutoFilled,
  });
  addressStateRef.current = {
    address,
    pinCode,
    landmark,
    addressAutoFilled,
    pinAutoFilled,
    landmarkAutoFilled,
  };

  useEffect(() => () => geoAbortRef.current?.abort(), []);

  useEffect(() => {
    if (!customer) return;
    setCustomerName((prev) => (prev.trim() ? prev : customer.name));
    setCustomerPhone((prev) => (prev.trim() ? prev : customer.phone));
  }, [customer]);

  const [idempotencyKey, setIdempotencyKey] = useState(makeKey);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [alternatives, setAlternatives] = useState<SlotItem[]>([]);
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null);
  const [copied, setCopied] = useState(false);

  const activeAreas = catalog?.serviceAreas ?? [];
  const packages = catalog?.packages ?? [];
  const selectedPkg = packages.find((p) => p.id === serviceId) ?? packages[0];
  const selectedArea = activeAreas.find((a) => a.id === serviceAreaId);
  const todayIst = catalog?.todayIst ?? getTodayIst();
  const effectiveDate = bookingDate || addDaysIso(todayIst, 1);
  const businessPhone = catalog?.business.phone ?? BUSINESS_FALLBACK.phone;
  const telHref = toTelHref(businessPhone);

  const dateChoices = useMemo(
    () => Array.from({ length: catalog?.business.maxAdvanceDays ?? 14 }, (_, i) => addDaysIso(todayIst, i)),
    [todayIst, catalog?.business.maxAdvanceDays],
  );

  const { data: availability, isFetching: slotsLoading } = useQuery({
    queryKey: ['availability', effectiveDate, selectedPkg?.id, serviceAreaId],
    queryFn: () => publicApi.getAvailability(effectiveDate, selectedPkg!.id, serviceAreaId),
    enabled: step === 3 && Boolean(selectedPkg && serviceAreaId),
    staleTime: 0,
  });

  const currentPriceInr = selectedPkg ? selectedPkg.prices[vehicleCategory] : 0;
  const currentPricePaise = selectedPkg ? selectedPkg.pricesPaise[vehicleCategory] : 0;

  const applyDetectedCoords = async (nextCoords: GeoCoords, context: 'step1' | 'step4') => {
    geoAbortRef.current?.abort();
    const ctrl = new AbortController();
    geoAbortRef.current = ctrl;

    setCoords(nextCoords);
    setManualPinError(null);
    setGpsPhase('geocoding');

    const geo = await reverseGeocode(nextCoords.lat, nextCoords.lng, ctrl.signal);
    if (ctrl.signal.aborted) return;

    setDetectedGeo(geo);

    const latest = addressStateRef.current;
    let filledAddressNow = false;
    const areaNameForFallback = selectedArea?.name;

    if (geo?.streetAddress) {
      if (!latest.address.trim() || latest.addressAutoFilled) {
        setAddress(geo.streetAddress);
        setAddressAutoFilled(true);
        filledAddressNow = true;
      }
    } else if (context === 'step4' && (!latest.address.trim() || latest.addressAutoFilled)) {
      const fallbackAddr = `GPS Pin (${nextCoords.lat.toFixed(5)}, ${nextCoords.lng.toFixed(5)})${areaNameForFallback ? `, ${areaNameForFallback}` : ''}`;
      setAddress(fallbackAddr);
      setAddressAutoFilled(true);
      filledAddressNow = true;
    }

    if (geo?.pinCode && (!latest.pinCode.trim() || latest.pinAutoFilled)) {
      setPinCode(geo.pinCode);
      setPinAutoFilled(true);
    }
    if (geo?.landmark && (!latest.landmark.trim() || latest.landmarkAutoFilled)) {
      setLandmark(geo.landmark);
      setLandmarkAutoFilled(true);
    }

    if (context === 'step1' || !serviceAreaId) {
      const match = matchServiceArea(nextCoords, activeAreas, geo);
      if (match.areaId) {
        setServiceAreaId(match.areaId);
        setOutOfArea(false);
        setSlotMinutes(null);
        const placeLabel = geo?.localityHint || match.areaName;
        setGpsMessage({
          tone: 'success',
          text: `Detected near ${placeLabel} — selected ${match.areaName} and attached GPS pin.`,
        });
      } else if (match.outsideMehsana) {
        const cityNote = geo?.city ? ` (${geo.city})` : '';
        const distNote = match.distanceKm !== null ? ` (~${match.distanceKm} km away)` : '';
        setGpsMessage({
          tone: 'warning',
          text: `Current location detected${cityNote} — outside Mehsana coverage${distNote}. Your GPS pin is saved; pick a Mehsana locality below to continue, or tap "My area is not listed".`,
        });
      } else {
        setGpsMessage({
          tone: 'success',
          text: `GPS pin attached (${nextCoords.lat.toFixed(5)}, ${nextCoords.lng.toFixed(5)}). Choose your Mehsana locality below.`,
        });
      }
      return;
    }

    if (geo?.streetAddress) {
      if (filledAddressNow) {
        setGpsMessage({
          tone: 'success',
          text: 'Current location attached and address filled. Add flat/house no. if needed.',
        });
      } else {
        setGpsMessage({
          tone: 'success',
          text: 'GPS pin attached. Your typed address was kept — tap "Use detected address" below to replace it.',
        });
      }
    } else {
      setGpsMessage({
        tone: 'success',
        text: `GPS pin attached (${nextCoords.lat.toFixed(5)}, ${nextCoords.lng.toFixed(5)}). Please add your house/flat no. or society name.`,
      });
    }
  };

  const requestCurrentLocation = async (context: 'step1' | 'step4') => {
    if (gpsLoading) return;
    setGpsLoading(true);
    setGpsPhase('locating');
    setManualPinError(null);
    setGpsMessage({ tone: 'info', text: 'Detecting your current location...' });
    try {
      const nextCoords = await getCurrentBrowserPosition();
      await applyDetectedCoords(nextCoords, context);
    } catch (err) {
      const message = isGeoError(err)
        ? err.message
        : 'Unable to read your current location. Try again, paste a Google Maps link, or enter your address manually.';
      setGpsMessage({ tone: 'error', text: message });
      if (context === 'step4') {
        setManualPinOpen(true);
      }
    } finally {
      setGpsLoading(false);
      setGpsPhase('idle');
    }
  };

  const handleAttachManualPin = async (context: 'step1' | 'step4') => {
    const parsed = parseCoordinatesInput(manualPinInput);
    if (!parsed.coords) {
      setManualPinError(parsed.error ?? 'Enter valid coordinates or a Google Maps URL.');
      return;
    }
    setManualPinError(null);
    setManualPinInput('');
    setManualPinOpen(false);
    setGpsLoading(true);
    try {
      await applyDetectedCoords(parsed.coords, context);
    } finally {
      setGpsLoading(false);
      setGpsPhase('idle');
    }
  };

  const applyDetectedAddressToForm = () => {
    if (detectedGeo?.streetAddress) {
      setAddress(detectedGeo.streetAddress);
      setAddressAutoFilled(true);
      if (detectedGeo.pinCode) {
        setPinCode(detectedGeo.pinCode);
        setPinAutoFilled(true);
      }
      if (detectedGeo.landmark) {
        setLandmark(detectedGeo.landmark);
        setLandmarkAutoFilled(true);
      }
      setGpsMessage({
        tone: 'success',
        text: 'Address updated from detected location. Add flat/house no. if needed.',
      });
    } else if (coords) {
      setAddress(
        `GPS Pin (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)})${selectedArea ? `, ${selectedArea.name}` : ''}`,
      );
      setAddressAutoFilled(true);
    }
  };

  const clearGpsPin = () => {
    geoAbortRef.current?.abort();
    setCoords(null);
    setDetectedGeo(null);
    setGpsMessage(null);
    setManualPinError(null);
  };

  const handleSubmit = async () => {
    if (!selectedPkg || !serviceAreaId || slotMinutes === null) return;
    setSubmitting(true);
    setErrorMsg(null);
    setAlternatives([]);
    try {
      const res = await publicApi.createBooking(
        {
          serviceAreaId,
          vehicleCategory,
          serviceId: selectedPkg.id,
          bookingDate: effectiveDate,
          slotMinutes,
          expectedPricePaise: currentPricePaise,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          vehicleModel: vehicleModel.trim(),
          address: address.trim(),
          pinCode: pinCode.trim() || null,
          landmark: landmark.trim() || null,
          lat: coords?.lat ?? null,
          lng: coords?.lng ?? null,
          accessNotes: accessNotes.trim() || null,
          hasParkingPermission,
          hasWater,
          hasPower,
        },
        idempotencyKey,
      );
      setConfirmation(res);
    } catch (err) {
      if (err instanceof PublicApiError) {
        if (err.status === 401) {
          setCustomer(null);
          navigate(`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`, { replace: true });
          return;
        }
        setErrorMsg(err.message);
        if (err.code === 'QUOTE_CHANGED') {
          setIdempotencyKey(makeKey());
        }
        if (err.code === 'SLOT_FULL' && Array.isArray(err.data?.alternatives)) {
          setAlternatives(err.data.alternatives as SlotItem[]);
          setIdempotencyKey(makeKey());
        }
      } else {
        setErrorMsg('Unable to submit request. Check your connection and try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading) {
    return (
      <div>
        <header className="br-app-header">
          <Link to="/" className="br-icon-btn" aria-label="Back to home"><ArrowLeft size={20} /></Link>
          <BrightWordmark color="dark" size="1.3rem" />
          <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Mehsana</span>
        </header>
        <main className="br-app-shell" style={{ padding: '32px 18px' }}>Checking account...</main>
      </div>
    );
  }

  if (!customer) {
    return (
      <Navigate
        to={`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`}
        replace
      />
    );
  }

  const copyLink = async () => {
    if (!confirmation) return;
    const fullUrl = `${window.location.origin}${confirmation.trackingPath}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  if (confirmation) {
    const fullTrackUrl = `${window.location.origin}${confirmation.trackingPath}`;
    return (
      <div>
        <header className="br-app-header">
          <Link to="/" className="br-icon-btn" aria-label="Back to home"><ArrowLeft size={20} /></Link>
          <BrightWordmark color="dark" size="1.3rem" />
          <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Mehsana</span>
        </header>
        <main className="br-app-shell" style={{ padding: '28px 18px 64px' }}>
          <div style={{ border: '1px solid #111', padding: 20, marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, fontWeight: 700 }}>
              <Check size={18} /> Request received
            </div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '2.2rem', margin: '0 0 6px', textTransform: 'uppercase' }}>
              {confirmation.reference}
            </h1>
            <p style={{ margin: '0 0 12px', color: '#444', fontSize: '0.9rem' }}>
              {confirmation.serviceName} · {confirmation.locality} · {formatIstDate(confirmation.bookingDate)} · {formatSlotTime(confirmation.slotMinutes)} IST
            </p>
            <div style={{ fontSize: '1.1rem', fontWeight: 800 }}>
              Total: {formatInr(confirmation.amountInr)} (pay after wash)
            </div>
          </div>

          <p style={{ fontSize: '0.86rem', color: '#444', lineHeight: 1.6 }}>
            Save your private tracking link below. Your reference number alone cannot expose your booking.
          </p>
          <div style={{ background: '#f5f5f5', padding: 12, fontSize: '0.78rem', wordBreak: 'break-all', marginBottom: 14 }}>
            {fullTrackUrl}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button
              type="button"
              className="br-btn-dark"
              style={{ width: '100%' }}
              onClick={() => navigate(confirmation.trackingPath)}
            >
              Track Booking Status <ArrowRight size={16} />
            </button>
            <button
              type="button"
              onClick={() => void copyLink()}
              style={{ minHeight: 46, border: '1px solid #111', background: '#fff', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
            >
              <Copy size={16} /> {copied ? 'Copied private link!' : 'Copy private tracking link'}
            </button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div>
      <header className="br-app-header">
        <button
          type="button"
          className="br-icon-btn"
          aria-label="Back"
          onClick={() => (step === 1 ? navigate('/') : setStep((s) => (s - 1) as 1 | 2 | 3 | 4 | 5))}
        >
          <ArrowLeft size={20} />
        </button>
        <BrightWordmark color="dark" size="1.3rem" />
        <button
          type="button"
          onClick={() => {
            void logout().then(() => navigate('/'));
          }}
          title={`Signed in as ${customer.name} — Sign out`}
          style={{
            border: 0,
            background: 'transparent',
            fontSize: '0.78rem',
            fontWeight: 600,
            color: '#444',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
          }}
        >
          <span>{customer.name.split(' ')[0]}</span>
          <LogOut size={14} />
        </button>
      </header>

      <main className="br-app-shell">
        {isLoading && <div style={{ padding: 24 }}>Loading booking options...</div>}
        {isError && (
          <div style={{ padding: 24, color: '#b91c1c' }}>
            Unable to load booking catalog from server. Please try again.
          </div>
        )}

        {/* STEP 1: COVERAGE */}
        {!isLoading && !isError && step === 1 && (
          <div style={{ padding: '24px 18px' }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.14em', color: '#666' }}>STEP 1 OF 5</div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '2.2rem', margin: '6px 0 8px', textTransform: 'uppercase' }}>
              CHECK COVERAGE
            </h1>
            <p style={{ fontSize: '0.88rem', color: '#555', margin: '0 0 14px', lineHeight: 1.55 }}>
              Select your locality in Mehsana to check doorstep availability.
            </p>

            <div style={{ marginBottom: 16 }}>
              <button
                type="button"
                disabled={gpsLoading}
                onClick={() => void requestCurrentLocation('step1')}
                style={{
                  width: '100%',
                  minHeight: 46,
                  padding: '10px 14px',
                  border: '1.5px solid #111',
                  background: '#fff',
                  color: '#111',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  cursor: gpsLoading ? 'wait' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  opacity: gpsLoading ? 0.75 : 1,
                }}
              >
                {gpsLoading ? (
                  <Loader2 size={16} className="br-spin" aria-hidden="true" />
                ) : (
                  <LocateFixed size={16} aria-hidden="true" />
                )}
                <span>
                  {gpsLoading
                    ? gpsPhase === 'geocoding'
                      ? 'Matching coverage area...'
                      : 'Detecting current location...'
                    : coords
                      ? 'Update Current Location'
                      : 'Use My Current Location'}
                </span>
              </button>

              {gpsMessage && (
                <div
                  role="status"
                  aria-live="polite"
                  style={{
                    ...GPS_BANNER_STYLES[gpsMessage.tone],
                    marginTop: 10,
                    padding: '10px 12px',
                    fontSize: '0.8rem',
                    lineHeight: 1.45,
                    wordBreak: 'break-word',
                  }}
                >
                  {gpsMessage.text}
                </div>
              )}

              {coords && (
                <div
                  style={{
                    marginTop: 8,
                    padding: '8px 10px',
                    border: '1px solid #d4d4d4',
                    background: '#fafafa',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 8,
                    fontSize: '0.76rem',
                    color: '#222',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <MapPin size={14} aria-hidden="true" />
                    GPS Pin: {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                  </span>
                  <button
                    type="button"
                    onClick={clearGpsPin}
                    style={{
                      border: 0,
                      background: 'transparent',
                      color: '#991b1b',
                      fontWeight: 700,
                      fontSize: '0.76rem',
                      textDecoration: 'underline',
                      cursor: 'pointer',
                      padding: '4px 2px',
                    }}
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {activeAreas.map((area) => (
                <button
                  key={area.id}
                  type="button"
                  onClick={() => {
                    setServiceAreaId(area.id);
                    setOutOfArea(false);
                    setSlotMinutes(null);
                  }}
                  style={{
                    minHeight: 54,
                    padding: '12px 14px',
                    textAlign: 'left',
                    border: serviceAreaId === area.id ? '2px solid #111' : '1px solid #d4d4d4',
                    background: serviceAreaId === area.id ? '#f8f8f8' : '#fff',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontWeight: 700 }}>{area.name}</div>
                  <div style={{ fontSize: '0.78rem', color: '#666' }}>{area.zoneLabel}</div>
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setServiceAreaId('');
                  setOutOfArea(true);
                }}
                style={{
                  minHeight: 48,
                  padding: '10px 14px',
                  textAlign: 'left',
                  border: outOfArea ? '2px solid #111' : '1px dashed #aaa',
                  background: '#fff',
                  cursor: 'pointer',
                }}
              >
                My area is not listed
              </button>
            </div>

            {outOfArea && (
              <div style={{ marginTop: 16, padding: 14, background: '#fff7ed', border: '1px solid #fdba74', fontSize: '0.86rem', lineHeight: 1.55 }}>
                This area is outside our listed coverage zones. Please call or WhatsApp BRIGHT at{' '}
                <a href={telHref} style={{ fontWeight: 700, textDecoration: 'underline' }}>
                  {businessPhone}
                </a>{' '}
                to check availability.
              </div>
            )}

            <button
              type="button"
              className="br-btn-dark"
              style={{ width: '100%', marginTop: 24 }}
              disabled={!serviceAreaId}
              onClick={() => setStep(2)}
            >
              Continue to Wash Selection <ArrowRight size={16} />
            </button>

            <div style={{ marginTop: 16, textAlign: 'center', fontSize: '0.82rem', color: '#555' }}>
              Prefer calling?{' '}
              <a href={telHref} style={{ fontWeight: 700, textDecoration: 'underline', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Phone size={13} /> Call Booking: {businessPhone}
              </a>
            </div>
          </div>
        )}

        {/* STEP 2: VEHICLE & PACKAGE (matches Bright-Mobile.png View 03) */}
        {!isLoading && !isError && step === 2 && (
          <div>
            <div className="br-step-banner">
              <img src={MEDIA.details[2].src} alt={MEDIA.details[2].alt} />
              <div style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.16em' }}>STEP 2 OF 5</div>
              <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '2.35rem', margin: '4px 0 0', lineHeight: 0.96, textTransform: 'uppercase' }}>
                CHOOSE YOUR WASH
              </h1>
            </div>

            <div style={{ padding: '20px 18px' }}>
              <div style={{ marginBottom: 18 }}>
                <CarModelCombobox
                  inputId="step2-car-model"
                  label="Car Brand & Model (search & select)"
                  value={vehicleModel}
                  onChange={setVehicleModel}
                  preferredCategory={vehicleCategory}
                  onSelectModel={(opt) => {
                    setVehicleModel(opt.label);
                    setVehicleCategory(opt.category);
                    setSlotMinutes(null);
                  }}
                  placeholder="Type Tata Nexon, Swift, Creta, City, BMW X1..."
                  helperText="Selecting your model auto-selects Hatchback, Sedan, or SUV / MUV pricing."
                />
              </div>

              <div style={{ fontSize: '0.86rem', fontWeight: 700, marginBottom: 10 }}>Vehicle type</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', border: '1px solid #d4d4d4', marginBottom: 22 }}>
                {(
                  [
                    { key: 'hatchback', label: 'Hatchback' },
                    { key: 'sedan', label: 'Sedan' },
                    { key: 'suv_muv', label: 'SUV / MUV' },
                  ] as const
                ).map((c) => {
                  const active = vehicleCategory === c.key;
                  return (
                    <button
                      key={c.key}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setVehicleCategory(c.key)}
                      style={{
                        minHeight: 46,
                        border: 0,
                        background: active ? '#111111' : '#FFFFFF',
                        color: active ? '#FFFFFF' : '#111111',
                        fontWeight: 700,
                        fontSize: '0.82rem',
                        cursor: 'pointer',
                      }}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
                <span style={{ fontSize: '0.86rem', fontWeight: 700 }}>Wash package</span>
                <span style={{ fontSize: '0.75rem', color: '#666' }}>Transparent rates</span>
              </div>

              <div style={{ borderTop: '1px solid #e5e5e5' }}>
                {packages.map((pkg) => {
                  const selected = pkg.id === selectedPkg?.id;
                  return (
                    <label
                      key={pkg.id}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        gap: 12,
                        padding: '16px 0',
                        borderBottom: '1px solid #e5e5e5',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, minWidth: 0 }}>
                        <input
                          type="radio"
                          name="wash-pkg"
                          checked={selected}
                          onChange={() => {
                            setServiceId(pkg.id);
                            setSlotMinutes(null);
                          }}
                          style={{ marginTop: 4, width: 18, height: 18, accentColor: '#111' }}
                        />
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>{pkg.name}</div>
                          <div style={{ fontSize: '0.79rem', color: '#555', lineHeight: 1.45, marginTop: 2 }}>
                            {pkg.durationMinutes} min · {pkg.inclusions.join(', ')}
                          </div>
                        </div>
                      </div>
                      <div style={{ fontWeight: 800, fontSize: '0.96rem', whiteSpace: 'nowrap' }}>
                        {formatInr(pkg.prices[vehicleCategory])}
                      </div>
                    </label>
                  );
                })}
              </div>

              <p style={{ fontSize: '0.8rem', color: '#555', margin: '16px 0 18px' }}>
                Pay after the wash by cash or UPI.
              </p>

              <button
                type="button"
                className="br-btn-dark"
                style={{ width: '100%', justifyContent: 'space-between', padding: '0 20px' }}
                onClick={() => setStep(3)}
              >
                <span>CHOOSE A TIME</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  {formatInr(currentPriceInr)} <ArrowRight size={16} />
                </span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: DATE & TIME (IST) */}
        {!isLoading && !isError && step === 3 && (
          <div style={{ padding: '24px 18px' }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.14em', color: '#666' }}>STEP 3 OF 5</div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '2.2rem', margin: '6px 0 8px', textTransform: 'uppercase' }}>
              DATE & TIME (IST)
            </h1>
            <p style={{ fontSize: '0.84rem', color: '#555', margin: '0 0 16px' }}>
              Live availability for {selectedArea?.name} · {selectedPkg?.name} ({selectedPkg?.durationMinutes} min).
            </p>

            <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 10, marginBottom: 18 }}>
              {dateChoices.map((d) => {
                const active = d === effectiveDate;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setBookingDate(d);
                      setSlotMinutes(null);
                    }}
                    style={{
                      flex: '0 0 auto',
                      minHeight: 46,
                      padding: '8px 14px',
                      border: active ? '2px solid #111' : '1px solid #d4d4d4',
                      background: active ? '#111' : '#fff',
                      color: active ? '#fff' : '#111',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                    }}
                  >
                    {formatIstDate(d)}
                  </button>
                );
              })}
            </div>

            {slotsLoading ? (
              <div style={{ color: '#666', padding: '20px 0' }}>Checking live worker shifts...</div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                {(availability?.slots ?? []).map((slot) => {
                  const active = slotMinutes === slot.slotMinutes;
                  return (
                    <button
                      key={slot.slotMinutes}
                      type="button"
                      disabled={!slot.available}
                      onClick={() => setSlotMinutes(slot.slotMinutes)}
                      style={{
                        minHeight: 46,
                        border: active ? '2px solid #111' : '1px solid #d4d4d4',
                        background: !slot.available ? '#f3f3f3' : active ? '#111' : '#fff',
                        color: !slot.available ? '#999' : active ? '#fff' : '#111',
                        fontWeight: 700,
                        fontSize: '0.8rem',
                        cursor: slot.available ? 'pointer' : 'not-allowed',
                      }}
                    >
                      {slot.label}
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              className="br-btn-dark"
              style={{ width: '100%', marginTop: 24 }}
              disabled={slotMinutes === null}
              onClick={() => setStep(4)}
            >
              Visit Details <ArrowRight size={16} />
            </button>
          </div>
        )}

        {/* STEP 4: VISIT DETAILS */}
        {!isLoading && !isError && step === 4 && (
          <div style={{ padding: '24px 18px' }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.14em', color: '#666' }}>STEP 4 OF 5</div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '2.2rem', margin: '6px 0 16px', textTransform: 'uppercase' }}>
              VISIT DETAILS
            </h1>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <label>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: 4 }}>Full Name *</div>
                <input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  style={{ width: '100%', minHeight: 44, padding: '8px 12px', border: '1px solid #ccc' }}
                  placeholder="Your name"
                />
              </label>
              <label>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: 4 }}>Mobile Number (India) *</div>
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  style={{ width: '100%', minHeight: 44, padding: '8px 12px', border: '1px solid #ccc' }}
                  placeholder="+91 98XXXXXXXX"
                />
              </label>
              <CarModelCombobox
                inputId="step4-car-model"
                label="Vehicle Model *"
                value={vehicleModel}
                onChange={setVehicleModel}
                preferredCategory={vehicleCategory}
                onSelectModel={(opt) => setVehicleModel(opt.label)}
                placeholder="Type & select (e.g., Tata Nexon, Honda City, Hyundai Creta)"
              />

              <div
                style={{
                  border: coords ? '1px solid #86efac' : '1px solid #d4d4d4',
                  background: coords ? '#f0fdf4' : '#fafafa',
                  padding: 14,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#111' }}>
                    Current Location &amp; GPS Pin (Optional)
                  </span>
                  {coords && (
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.06em',
                        padding: '2px 8px',
                        background: '#14532d',
                        color: '#fff',
                      }}
                    >
                      Attached
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  disabled={gpsLoading}
                  onClick={() => void requestCurrentLocation('step4')}
                  style={{
                    width: '100%',
                    minHeight: 44,
                    padding: '10px 14px',
                    border: '1.5px solid #111',
                    background: '#fff',
                    color: '#111',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    cursor: gpsLoading ? 'wait' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    opacity: gpsLoading ? 0.75 : 1,
                  }}
                >
                  {gpsLoading ? (
                    <Loader2 size={15} className="br-spin" aria-hidden="true" />
                  ) : (
                    <LocateFixed size={15} aria-hidden="true" />
                  )}
                  <span>
                    {gpsLoading
                      ? gpsPhase === 'geocoding'
                        ? 'Fetching address...'
                        : 'Detecting current location...'
                      : coords
                        ? 'Update Current Location'
                        : 'Use My Current Location & Attach GPS Pin'}
                  </span>
                </button>

                {coords && (
                  <div style={{ fontSize: '0.78rem', color: '#14532d', lineHeight: 1.5, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontWeight: 600 }}>
                      <MapPin size={14} aria-hidden="true" />
                      <span>
                        {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                        {coords.accuracyMeters ? ` · ±${coords.accuracyMeters} m` : ''}
                      </span>
                    </div>

                    {detectedGeo?.streetAddress && (
                      <div style={{ color: '#166534', wordBreak: 'break-word' }}>
                        <strong>Detected:</strong> {detectedGeo.streetAddress}
                      </div>
                    )}

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', marginTop: 2 }}>
                      <a
                        href={buildPinPreviewUrl(coords)}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          fontWeight: 700,
                          color: '#111',
                          textDecoration: 'underline',
                        }}
                      >
                        View on Google Maps <ExternalLink size={13} aria-hidden="true" />
                      </a>

                      {detectedGeo?.streetAddress && detectedGeo.streetAddress.trim() !== address.trim() && (
                        <button
                          type="button"
                          onClick={applyDetectedAddressToForm}
                          style={{
                            border: '1px solid #14532d',
                            background: '#fff',
                            color: '#14532d',
                            fontWeight: 700,
                            fontSize: '0.74rem',
                            padding: '4px 10px',
                            cursor: 'pointer',
                          }}
                        >
                          Use detected address
                        </button>
                      )}

                      {!detectedGeo?.streetAddress && address.trim().length < 5 && (
                        <button
                          type="button"
                          onClick={applyDetectedAddressToForm}
                          style={{
                            border: '1px solid #14532d',
                            background: '#fff',
                            color: '#14532d',
                            fontWeight: 700,
                            fontSize: '0.74rem',
                            padding: '4px 10px',
                            cursor: 'pointer',
                          }}
                        >
                          Use GPS pin as address
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={clearGpsPin}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          border: 0,
                          background: 'transparent',
                          color: '#991b1b',
                          fontWeight: 700,
                          fontSize: '0.76rem',
                          textDecoration: 'underline',
                          cursor: 'pointer',
                          padding: 0,
                        }}
                      >
                        <Trash2 size={13} aria-hidden="true" /> Remove pin
                      </button>
                    </div>
                  </div>
                )}

                {gpsMessage && (
                  <div
                    role="status"
                    aria-live="polite"
                    style={{
                      ...GPS_BANNER_STYLES[gpsMessage.tone],
                      padding: '9px 11px',
                      fontSize: '0.78rem',
                      lineHeight: 1.45,
                      wordBreak: 'break-word',
                    }}
                  >
                    {gpsMessage.text}
                  </div>
                )}

                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setManualPinOpen((v) => !v);
                      setManualPinError(null);
                    }}
                    style={{
                      border: 0,
                      background: 'transparent',
                      padding: 0,
                      color: '#333',
                      fontSize: '0.76rem',
                      fontWeight: 600,
                      textDecoration: 'underline',
                      cursor: 'pointer',
                    }}
                  >
                    {manualPinOpen
                      ? 'Hide Google Maps link / coordinates'
                      : "Can't use GPS? Paste Google Maps link or coordinates"}
                  </button>

                  {manualPinOpen && (
                    <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <label htmlFor="manual-gps-input" style={{ fontSize: '0.76rem', fontWeight: 700, color: '#222' }}>
                        Google Maps URL or Latitude, Longitude
                      </label>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        <input
                          id="manual-gps-input"
                          type="text"
                          value={manualPinInput}
                          onChange={(e) => {
                            setManualPinInput(e.target.value);
                            if (manualPinError) setManualPinError(null);
                          }}
                          placeholder="e.g., 23.5979, 72.3693 or Google Maps URL"
                          style={{
                            flex: '1 1 180px',
                            minWidth: 0,
                            minHeight: 42,
                            padding: '8px 10px',
                            border: '1px solid #999',
                            background: '#fff',
                            fontSize: '0.8rem',
                          }}
                        />
                        <button
                          type="button"
                          disabled={gpsLoading}
                          onClick={() => void handleAttachManualPin('step4')}
                          style={{
                            minHeight: 42,
                            padding: '0 14px',
                            border: '1px solid #111',
                            background: '#111',
                            color: '#fff',
                            fontWeight: 700,
                            fontSize: '0.78rem',
                            cursor: gpsLoading ? 'wait' : 'pointer',
                          }}
                        >
                          Attach Pin
                        </button>
                      </div>
                      {manualPinError && (
                        <div style={{ fontSize: '0.76rem', color: '#991b1b', lineHeight: 1.4 }}>
                          {manualPinError}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <label>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: 4 }}>House / Society & Street Address *</div>
                <textarea
                  value={address}
                  onChange={(e) => {
                    setAddress(e.target.value);
                    setAddressAutoFilled(false);
                  }}
                  rows={2}
                  style={{ width: '100%', padding: '10px 12px', border: '1px solid #ccc' }}
                  placeholder="House/Flat no., society name"
                />
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <label>
                  <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: 4 }}>PIN Code</div>
                  <input
                    value={pinCode}
                    onChange={(e) => {
                      setPinCode(e.target.value);
                      setPinAutoFilled(false);
                    }}
                    style={{ width: '100%', minHeight: 44, padding: '8px 12px', border: '1px solid #ccc' }}
                    placeholder="384002"
                  />
                </label>
                <label>
                  <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: 4 }}>Landmark (optional)</div>
                  <input
                    value={landmark}
                    onChange={(e) => {
                      setLandmark(e.target.value);
                      setLandmarkAutoFilled(false);
                    }}
                    style={{ width: '100%', minHeight: 44, padding: '8px 12px', border: '1px solid #ccc' }}
                  />
                </label>
              </div>

              <div style={{ border: '1px solid #e5e5e5', padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>Parking & Utilities</div>
                <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: '0.86rem' }}>
                  <input type="checkbox" checked={hasParkingPermission} onChange={(e) => setHasParkingPermission(e.target.checked)} />
                  Permission to wash at parking spot
                </label>
                <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: '0.86rem' }}>
                  <input type="checkbox" checked={hasWater} onChange={(e) => setHasWater(e.target.checked)} />
                  Water available nearby
                </label>
                <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: '0.86rem' }}>
                  <input type="checkbox" checked={hasPower} onChange={(e) => setHasPower(e.target.checked)} />
                  Power socket available nearby
                </label>
              </div>

              <label>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: 4 }}>Parking / Access Notes (optional)</div>
                <input value={accessNotes} onChange={(e) => setAccessNotes(e.target.value)} style={{ width: '100%', minHeight: 44, padding: '8px 12px', border: '1px solid #ccc' }} />
              </label>

              <button
                type="button"
                className="br-btn-dark"
                style={{ width: '100%', marginTop: 8 }}
                disabled={!customerName.trim() || !customerPhone.trim() || !vehicleModel.trim() || address.trim().length < 5}
                onClick={() => setStep(5)}
              >
                Review Request <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 5: REVIEW & SUBMIT */}
        {!isLoading && !isError && step === 5 && selectedPkg && slotMinutes !== null && (
          <div style={{ padding: '24px 18px' }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.14em', color: '#666' }}>STEP 5 OF 5</div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '2.2rem', margin: '6px 0 16px', textTransform: 'uppercase' }}>
              REVIEW & SUBMIT
            </h1>

            {errorMsg && (
              <div style={{ marginBottom: 16, padding: 14, background: '#fef2f2', border: '1px solid #fca5a5', color: '#991b1b', fontSize: '0.86rem' }}>
                {errorMsg}
                {alternatives.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                    {alternatives.map((alt) => (
                      <button
                        key={alt.slotMinutes}
                        type="button"
                        onClick={() => {
                          setSlotMinutes(alt.slotMinutes);
                          setAlternatives([]);
                          setErrorMsg(null);
                        }}
                        style={{ padding: '6px 12px', border: '1px solid #111', background: '#fff', fontWeight: 700, cursor: 'pointer' }}
                      >
                        Use {alt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div style={{ border: '1px solid #e5e5e5', padding: 16, display: 'flex', flexDirection: 'column', gap: 12, fontSize: '0.88rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span><strong>Area:</strong> {selectedArea?.name}</span>
                <button type="button" onClick={() => setStep(1)} style={{ border: 0, background: 'transparent', textDecoration: 'underline', cursor: 'pointer' }}>Edit</button>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span><strong>Wash:</strong> {selectedPkg.name} ({vehicleCategory})</span>
                <button type="button" onClick={() => setStep(2)} style={{ border: 0, background: 'transparent', textDecoration: 'underline', cursor: 'pointer' }}>Edit</button>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span><strong>Time:</strong> {formatIstDate(effectiveDate)} · {formatSlotTime(slotMinutes)} IST</span>
                <button type="button" onClick={() => setStep(3)} style={{ border: 0, background: 'transparent', textDecoration: 'underline', cursor: 'pointer' }}>Edit</button>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                <span><strong>Visit:</strong> {customerName}, {vehicleModel}</span>
                <button type="button" onClick={() => setStep(4)} style={{ border: 0, background: 'transparent', textDecoration: 'underline', cursor: 'pointer', flexShrink: 0 }}>Edit</button>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                <span style={{ wordBreak: 'break-word' }}>
                  <strong>Address:</strong> {address.trim()}{pinCode.trim() ? `, ${pinCode.trim()}` : ''}
                </span>
                <button type="button" onClick={() => setStep(4)} style={{ border: 0, background: 'transparent', textDecoration: 'underline', cursor: 'pointer', flexShrink: 0 }}>Edit</button>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                <span>
                  <strong>GPS Pin:</strong>{' '}
                  {coords ? `Attached (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)})` : 'Not attached'}
                </span>
                <button type="button" onClick={() => setStep(4)} style={{ border: 0, background: 'transparent', textDecoration: 'underline', cursor: 'pointer', flexShrink: 0 }}>Edit</button>
              </div>
              <div style={{ borderTop: '1px solid #111', paddingTop: 12, display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '1.05rem' }}>
                <span>Estimated Total</span>
                <span>{formatInr(currentPriceInr)}</span>
              </div>
            </div>

            <p style={{ fontSize: '0.78rem', color: '#555', lineHeight: 1.55, margin: '14px 0 20px' }}>
              Pay after the wash by cash or UPI. Your contact details are shared with the assigned
              specialist only after acceptance.
            </p>

            <button
              type="button"
              className="br-btn-dark"
              style={{ width: '100%' }}
              disabled={submitting}
              onClick={() => void handleSubmit()}
            >
              {submitting ? 'Submitting Request...' : `Confirm Request · ${formatInr(currentPriceInr)}`}
            </button>
          </div>
        )}
      </main>
    </div>
  );
};
