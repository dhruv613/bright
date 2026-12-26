import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, Circle, Phone } from 'lucide-react';
import {
  addDaysIso,
  customerAuthApi,
  formatInr,
  formatIstDate,
  publicApi,
  PublicApiError,
  toTelHref,
  type TrackingView,
} from '@/services/api';
import { BUSINESS_FALLBACK } from '@/config/media';
import { useCustomerAuth } from '@/hooks/useCustomerAuth';
import { BrightWordmark } from '@/components/BrightWordmark';

export const TrackPage: React.FC = () => {
  const qc = useQueryClient();
  const { customer } = useCustomerAuth();
  const [exchanging, setExchanging] = useState(true);
  const [exchangeErr, setExchangeErr] = useState<string | null>(null);
  const [selectedRef, setSelectedRef] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [cancelConfirm, setCancelConfirm] = useState(false);
  const [cancelReason, setCancelReason] = useState('Change of plans');
  const [reschedOpen, setReschedOpen] = useState(false);
  const [reschedDate, setReschedDate] = useState('');
  const [reschedSlot, setReschedSlot] = useState(660);
  const [reschedReason, setReschedReason] = useState('');

  const exchangeStarted = useRef(false);

  // Exchange the #t=<token> fragment for an HttpOnly cookie, then remove the fragment.
  useEffect(() => {
    if (exchangeStarted.current) return;
    exchangeStarted.current = true;
    const match = window.location.hash.match(/t=([^&]+)/);
    if (!match) {
      setExchanging(false);
      return;
    }
    const dropFragment = () => {
      if (window.location.hash.includes('t=')) {
        window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
      }
    };
    publicApi
      .exchangeTrackingToken(decodeURIComponent(match[1]))
      .then(() => {
        dropFragment();
        setExchangeErr(null);
        void qc.invalidateQueries({ queryKey: ['track-me'] });
      })
      .catch((err) => {
        if (err instanceof PublicApiError && err.status === 404) dropFragment();
        setExchangeErr(err instanceof PublicApiError ? err.message : 'Tracking link is invalid.');
      })
      .finally(() => setExchanging(false));
  }, [qc]);

  const { data: trackData, isLoading: trackLoading } = useQuery({
    queryKey: ['track-me'],
    queryFn: () => publicApi.getTrackMe(),
    enabled: !exchanging && !exchangeErr,
    retry: false,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });

  const { data: myBookingsData, isLoading: myLoading } = useQuery({
    queryKey: ['customer-my-bookings'],
    queryFn: () => customerAuthApi.getMyBookings(),
    enabled: Boolean(customer),
    retry: false,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });

  const myBookings = myBookingsData?.bookings ?? [];

  // Prefer explicit #t= tracked booking if present, else signed-in customer's selected/latest booking.
  const usingCustomerList = !trackData && Boolean(customer) && myBookings.length > 0;
  const activeBooking: TrackingView | null = usingCustomerList
    ? (myBookings.find((b) => b.reference === selectedRef) ?? myBookings[0] ?? null)
    : (trackData ?? null);

  const handleCancel = async () => {
    if (!activeBooking) return;
    setActionMsg(null);
    try {
      if (usingCustomerList) {
        await customerAuthApi.cancelMyBooking(activeBooking.reference, cancelReason);
        void qc.invalidateQueries({ queryKey: ['customer-my-bookings'] });
      } else {
        await publicApi.cancelBooking(cancelReason);
        void qc.invalidateQueries({ queryKey: ['track-me'] });
      }
      setCancelConfirm(false);
      setActionMsg('Your booking has been cancelled.');
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Unable to cancel booking.');
    }
  };

  const handleReschedule = async () => {
    if (!activeBooking) return;
    setActionMsg(null);
    try {
      if (usingCustomerList) {
        await customerAuthApi.requestMyReschedule(activeBooking.reference, reschedDate, reschedSlot, reschedReason);
        void qc.invalidateQueries({ queryKey: ['customer-my-bookings'] });
      } else {
        await publicApi.requestReschedule(reschedDate, reschedSlot, reschedReason);
        void qc.invalidateQueries({ queryKey: ['track-me'] });
      }
      setReschedOpen(false);
      setActionMsg('Reschedule request sent. Your original time remains booked until approved.');
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Unable to send reschedule request.');
    }
  };

  const loading = exchanging || trackLoading || (Boolean(customer) && myLoading && !trackData);

  return (
    <div>
      <header className="br-app-header">
        <Link to="/" className="br-icon-btn" aria-label="Back to home"><ArrowLeft size={20} /></Link>
        <BrightWordmark color="dark" size="1.3rem" />
        <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>{customer ? 'My Bookings' : 'Track'}</span>
      </header>

      <main className="br-app-shell" style={{ padding: '24px 18px 64px' }}>
        {loading ? (
          <div>Loading your booking status...</div>
        ) : !activeBooking ? (
          <div style={{ border: '1px solid #e5e5e5', padding: 20 }}>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '2rem', margin: '0 0 8px', textTransform: 'uppercase' }}>
              {customer ? 'NO BOOKINGS YET' : 'PRIVATE TRACKING'}
            </h1>
            <p style={{ color: '#555', fontSize: '0.9rem', lineHeight: 1.6 }}>
              {exchangeErr ??
                (customer
                  ? 'You have not booked a wash from this account yet. Book your first doorstep wash below.'
                  : 'Sign in to view your bookings, or open the private tracking link you received after booking.')}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 18 }}>
              {!customer && (
                <Link to="/login?redirect=/track" className="br-btn-dark">
                  Sign In to View My Bookings
                </Link>
              )}
              <Link to="/book" className={customer ? 'br-btn-dark' : 'br-call-btn-light'}>
                Book a New Wash
              </Link>
              <a
                href={BUSINESS_FALLBACK.telHref}
                style={{
                  textAlign: 'center',
                  fontSize: '0.86rem',
                  padding: '10px 0',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <Phone size={14} /> Call Booking: {BUSINESS_FALLBACK.phone}
              </a>
            </div>
          </div>
        ) : (
          <div>
            {usingCustomerList && myBookings.length > 1 && (
              <div style={{ marginBottom: 18 }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.12em', color: '#666', marginBottom: 8 }}>
                  YOUR BOOKINGS ({myBookings.length})
                </div>
                <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 6 }}>
                  {myBookings.map((b) => {
                    const isSel = b.reference === activeBooking.reference;
                    return (
                      <button
                        key={b.reference}
                        type="button"
                        onClick={() => {
                          setSelectedRef(b.reference);
                          setCancelConfirm(false);
                          setReschedOpen(false);
                          setActionMsg(null);
                        }}
                        style={{
                          flex: '0 0 auto',
                          padding: '8px 12px',
                          border: isSel ? '2px solid #111' : '1px solid #d4d4d4',
                          background: isSel ? '#111' : '#fff',
                          color: isSel ? '#fff' : '#111',
                          fontWeight: 700,
                          fontSize: '0.78rem',
                          cursor: 'pointer',
                        }}
                      >
                        {b.reference} · {formatIstDate(b.bookingDate)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.14em', color: '#666' }}>
              BOOKING STATUS
            </div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '2.3rem', margin: '6px 0 4px', textTransform: 'uppercase' }}>
              {activeBooking.statusLabel}
            </h1>
            <div style={{ fontSize: '0.88rem', color: '#555', marginBottom: 18 }}>
              {activeBooking.reference} · {activeBooking.serviceName} · {formatInr(activeBooking.amountInr)}
            </div>

            {actionMsg && (
              <div style={{ marginBottom: 16, padding: 12, background: '#f4f7fb', border: '1px solid #cbd5e1', fontSize: '0.86rem' }}>
                {actionMsg}
              </div>
            )}

            <div style={{ border: '1px solid #e5e5e5', padding: 16, marginBottom: 18, fontSize: '0.88rem', lineHeight: 1.6 }}>
              <div><strong>Date:</strong> {formatIstDate(activeBooking.bookingDate)} · {activeBooking.timeLabel} IST</div>
              <div><strong>Area:</strong> {activeBooking.locality}</div>
              <div><strong>Vehicle:</strong> {activeBooking.vehicleModel}</div>
              {activeBooking.workerFirstName && (
                <div><strong>Specialist:</strong> {activeBooking.workerFirstName}</div>
              )}
              <div><strong>Payment:</strong> {activeBooking.paymentLabel}</div>
            </div>

            {activeBooking.pendingReschedule && (
              <div style={{ marginBottom: 18, padding: 14, background: '#fffbeb', border: '1px solid #fcd34d', fontSize: '0.84rem' }}>
                <strong>Pending reschedule request:</strong> {formatIstDate(activeBooking.pendingReschedule.requestedDate)} ·{' '}
                {activeBooking.pendingReschedule.timeLabel} IST. Your original visit stays confirmed until approved.
              </div>
            )}

            <div style={{ border: '1px solid #e5e5e5', padding: 16, marginBottom: 20 }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.1em', color: '#666', marginBottom: 12 }}>
                STATUS TIMELINE
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {activeBooking.timeline.map((step) => (
                  <div key={step.stage} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {step.done ? <CheckCircle2 size={18} color="#111" /> : <Circle size={18} color="#bbb" />}
                    <span style={{ fontWeight: step.done ? 700 : 400, color: step.done ? '#111' : '#888', fontSize: '0.9rem' }}>
                      {step.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {(activeBooking.canCancel || activeBooking.canReschedule) && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
                {activeBooking.canReschedule && (
                  <button
                    type="button"
                    className="br-btn-dark"
                    onClick={() => {
                      setReschedDate(addDaysIso(activeBooking.bookingDate, 1));
                      setReschedOpen(true);
                    }}
                  >
                    Request New Time
                  </button>
                )}
                {activeBooking.canCancel && (
                  <button
                    type="button"
                    onClick={() => setCancelConfirm(true)}
                    style={{ minHeight: 46, border: '1px solid #b91c1c', color: '#b91c1c', background: '#fff', fontWeight: 700, cursor: 'pointer' }}
                  >
                    Cancel Booking
                  </button>
                )}
              </div>
            )}

            {cancelConfirm && (
              <div style={{ border: '1px solid #b91c1c', padding: 16, marginBottom: 18 }}>
                <div style={{ fontWeight: 700, marginBottom: 8 }}>Confirm cancellation?</div>
                <input
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  style={{ width: '100%', minHeight: 40, padding: '6px 10px', border: '1px solid #ccc', marginBottom: 10 }}
                />
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" onClick={() => void handleCancel()} style={{ flex: 1, minHeight: 42, background: '#b91c1c', color: '#fff', border: 0, fontWeight: 700, cursor: 'pointer' }}>
                    Yes, Cancel
                  </button>
                  <button type="button" onClick={() => setCancelConfirm(false)} style={{ flex: 1, minHeight: 42, background: '#fff', border: '1px solid #ccc', fontWeight: 600, cursor: 'pointer' }}>
                    Keep Visit
                  </button>
                </div>
              </div>
            )}

            {reschedOpen && (
              <div style={{ border: '1px solid #111', padding: 16, marginBottom: 18 }}>
                <div style={{ fontWeight: 700, marginBottom: 10 }}>Request New Date & Time (IST)</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <input type="date" value={reschedDate} onChange={(e) => setReschedDate(e.target.value)} style={{ minHeight: 40, padding: '6px 10px', border: '1px solid #ccc' }} />
                  <select value={reschedSlot} onChange={(e) => setReschedSlot(Number(e.target.value))} style={{ minHeight: 40, padding: '6px 10px', border: '1px solid #ccc' }}>
                    <option value={540}>9:00 AM</option>
                    <option value={600}>10:00 AM</option>
                    <option value={660}>11:00 AM</option>
                    <option value={720}>12:00 PM</option>
                    <option value={840}>2:00 PM</option>
                    <option value={900}>3:00 PM</option>
                    <option value={960}>4:00 PM</option>
                  </select>
                  <input value={reschedReason} onChange={(e) => setReschedReason(e.target.value)} placeholder="Reason (optional)" style={{ minHeight: 40, padding: '6px 10px', border: '1px solid #ccc' }} />
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="br-btn-dark" style={{ flex: 1 }} onClick={() => void handleReschedule()}>
                      Send Request
                    </button>
                    <button type="button" onClick={() => setReschedOpen(false)} style={{ flex: 1, minHeight: 44, background: '#fff', border: '1px solid #ccc', cursor: 'pointer' }}>
                      Close
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div style={{ fontSize: '0.84rem', color: '#555', borderTop: '1px solid #e5e5e5', paddingTop: 14 }}>
              Support: <a href={toTelHref(activeBooking.support.phone)} style={{ fontWeight: 700 }}>{activeBooking.support.phone}</a> · {activeBooking.support.city}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
