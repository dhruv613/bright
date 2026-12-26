import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check, Copy, LocateFixed } from 'lucide-react';
import {
  PublicApiError,
  addDaysIso,
  formatInr,
  formatIstDate,
  formatSlotTime,
  publicApi,
  type BookingConfirmation,
  type SlotItem,
  type VehicleCategoryKey,
} from '@/services/api';
import { BUSINESS_FALLBACK, MEDIA } from '@/config/media';
import { BrightWordmark } from '@/components/BrightWordmark';
import { CarModelCombobox } from '@/components/CarModelCombobox';

const makeKey = () => `bk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

export const BookPage: React.FC = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();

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
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);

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
  const todayIst = catalog?.todayIst ?? '2026-12-23';
  const effectiveDate = bookingDate || addDaysIso(todayIst, 1);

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

  const requestGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Location is unavailable on this browser. Enter address manually.');
      return;
    }
    setGpsStatus('Requesting location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: Number(pos.coords.latitude.toFixed(6)), lng: Number(pos.coords.longitude.toFixed(6)) });
        setGpsStatus('Location attached. You can still edit the address manually.');
      },
      () => {
        setGpsStatus('Location denied — please enter your address manually below.');
      },
      { timeout: 8000 },
    );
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
        <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Mehsana</span>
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
            <p style={{ fontSize: '0.88rem', color: '#555', margin: '0 0 18px', lineHeight: 1.55 }}>
              Select your locality in Mehsana (demo coverage areas until confirmed by owner).
            </p>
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
                This area is outside our current demo coverage list. Please call or WhatsApp BRIGHT at{' '}
                <a href={BUSINESS_FALLBACK.telHref} style={{ fontWeight: 700, textDecoration: 'underline' }}>
                  {BUSINESS_FALLBACK.phone}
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
                <span style={{ fontSize: '0.75rem', color: '#666' }}>Demo prices</span>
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
              <label>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: 4 }}>House / Society & Street Address *</div>
                <textarea
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  rows={2}
                  style={{ width: '100%', padding: '10px 12px', border: '1px solid #ccc' }}
                  placeholder="House/Flat no., society name"
                />
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <label>
                  <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: 4 }}>PIN Code</div>
                  <input value={pinCode} onChange={(e) => setPinCode(e.target.value)} style={{ width: '100%', minHeight: 44, padding: '8px 12px', border: '1px solid #ccc' }} placeholder="384002" />
                </label>
                <label>
                  <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: 4 }}>Landmark (optional)</div>
                  <input value={landmark} onChange={(e) => setLandmark(e.target.value)} style={{ width: '100%', minHeight: 44, padding: '8px 12px', border: '1px solid #ccc' }} />
                </label>
              </div>

              <div>
                <button
                  type="button"
                  onClick={requestGps}
                  style={{ minHeight: 42, padding: '0 14px', border: '1px solid #111', background: '#fff', fontWeight: 600, fontSize: '0.8rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8 }}
                >
                  <LocateFixed size={15} /> Attach GPS Pin (Optional)
                </button>
                {gpsStatus && <div style={{ fontSize: '0.76rem', color: '#555', marginTop: 6 }}>{gpsStatus}</div>}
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
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span><strong>Visit:</strong> {customerName}, {vehicleModel}</span>
                <button type="button" onClick={() => setStep(4)} style={{ border: 0, background: 'transparent', textDecoration: 'underline', cursor: 'pointer' }}>Edit</button>
              </div>
              <div style={{ borderTop: '1px solid #111', paddingTop: 12, display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '1.05rem' }}>
                <span>Estimated Total (Demo)</span>
                <span>{formatInr(currentPriceInr)}</span>
              </div>
            </div>

            <p style={{ fontSize: '0.78rem', color: '#555', lineHeight: 1.55, margin: '14px 0 20px' }}>
              Pay after the wash by cash or UPI. Your contact details are shared with the assigned
              specialist only after acceptance. Demo booking — no real SMS or payment charge occurs.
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
