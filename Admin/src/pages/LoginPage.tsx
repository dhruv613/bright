import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, Card, Chip, Stack, TextField, Typography, useTheme } from '@mui/material';
import { IconArrowLeft, IconArrowRight, IconKey, IconMailCode, IconShieldLock } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { BrightLogo } from '@/components/common/BrightLogo';
import { BRAND } from '@/theme/palette';
import { API_CONFIG, ApiError, authService, type AuthUser } from '@/services';

interface LoginPageProps {
  onLogin: (user?: AuthUser) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLogin }) => {
  const isDark = useTheme().palette.mode === 'dark';
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'otp'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Email OTP Reset state
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [otpCooldown, setOtpCooldown] = useState(0);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setOtpCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpCooldown]);

  const clearFeedback = () => {
    setError(null);
    setErrorCode(null);
    setInfoMessage(null);
  };

  const switchMode = (next: 'login' | 'otp') => {
    clearFeedback();
    if (next === 'otp') {
      setOtpSent(false);
      setOtpCode('');
      setNewPassword('');
      setConfirmNewPassword('');
    }
    setMode(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();

    if (API_CONFIG.useMocks) {
      onLogin();
      navigate('/');
      return;
    }

    if (!email.trim() || !password) {
      setError('Enter your admin email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authService.login(email.trim(), password);
      if (res.user.role !== 'ADMIN') {
        await authService.logout();
        setError('This account does not have Admin access. Use the Worker portal instead.');
        return;
      }
      onLogin(res.user);
      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setErrorCode(err.code ?? null);
      } else {
        setError('Unable to sign in. Check that the API server is running.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    clearFeedback();
    if (!email.trim() || !email.includes('@')) {
      setError('Enter your admin email address.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await authService.requestEmailOtp(email.trim());
      setOtpSent(true);
      setOtpCooldown(30);
      setInfoMessage(res.message);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setErrorCode(err.code ?? null);
      } else {
        setError('Unable to send OTP right now. Try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtpReset = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    const digits = otpCode.replace(/\D/g, '');
    if (digits.length !== 6) {
      setError('Enter the 6-digit verification code sent to your email.');
      return;
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await authService.verifyOtpAndResetPassword(email.trim(), digits, newPassword);
      if (res.user.role !== 'ADMIN') {
        await authService.logout();
        setError('This account does not have Admin access.');
        return;
      }
      onLogin(res.user);
      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setErrorCode(err.code ?? null);
      } else {
        setError('Unable to verify code right now. Try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: 'background.default',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        p: 2,
      }}
    >
      <Card
        sx={{
          width: '100%',
          maxWidth: 440,
          p: { xs: 3, sm: 4.5 },
          textAlign: 'center',
        }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
          <BrightLogo size="lg" />
        </Box>

        <Chip
          icon={mode === 'otp' ? <IconMailCode size={14} /> : <IconShieldLock size={14} />}
          label={
            mode === 'otp'
              ? 'Email OTP Verification'
              : API_CONFIG.useMocks
                ? 'Mock Preview Mode'
                : 'Operations Sign-In'
          }
          size="small"
          sx={{
            mb: 2.5,
            bgcolor: isDark ? 'rgba(255,193,7,0.16)' : '#FFF6D6',
            color: isDark ? BRAND.gold : '#855C00',
            fontWeight: 700,
          }}
        />

        <Typography variant="h4" fontWeight={700} sx={{ mb: 0.75 }}>
          {mode === 'otp' ? 'Reset Admin Password' : 'Admin Portal'}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          BRIGHT Door Step Car Wash · Mehsana, Gujarat
        </Typography>

        {infoMessage && (
          <Alert severity="info" sx={{ textAlign: 'left', mb: 2, borderRadius: 2.5, fontSize: '0.82rem' }}>
            {infoMessage}
          </Alert>
        )}

        {error && (
          <Alert severity="error" sx={{ textAlign: 'left', mb: 2.5, borderRadius: 2.5, fontSize: '0.82rem' }}>
            <Typography variant="body2">{error}</Typography>
            {mode === 'login' && !API_CONFIG.useMocks && errorCode === 'WRONG_PASSWORD' && (
              <Button
                size="small"
                variant="contained"
                startIcon={<IconMailCode size={15} />}
                onClick={() => switchMode('otp')}
                sx={{ mt: 1.25, borderRadius: '10px' }}
              >
                Verify via Email OTP &amp; Reset Password
              </Button>
            )}
          </Alert>
        )}

        {mode === 'login' && (
          <Box component="form" onSubmit={handleSubmit} noValidate>
            {!API_CONFIG.useMocks && (
              <>
                <Stack spacing={2} sx={{ mb: 1.5, textAlign: 'left' }}>
                  <TextField
                    fullWidth
                    required
                    type="email"
                    label="Admin Email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={submitting}
                  />
                  <TextField
                    fullWidth
                    required
                    type="password"
                    label="Password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={submitting}
                  />
                </Stack>
                <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
                  <Button
                    size="small"
                    variant="text"
                    startIcon={<IconKey size={15} />}
                    onClick={() => switchMode('otp')}
                    disabled={submitting}
                    sx={{ textTransform: 'none', fontWeight: 600 }}
                  >
                    Forgot password? Reset via Email OTP
                  </Button>
                </Box>
              </>
            )}

            <Button
              fullWidth
              type="submit"
              size="large"
              variant="contained"
              disabled={submitting}
              endIcon={<IconArrowRight size={18} />}
              sx={{ py: 1.25, borderRadius: '12px', fontSize: '0.95rem' }}
            >
              {submitting
                ? 'Signing in...'
                : API_CONFIG.useMocks
                  ? 'Enter Mock Dashboard'
                  : 'Sign In to Admin'}
            </Button>
          </Box>
        )}

        {mode === 'otp' && !otpSent && (
          <Box component="form" onSubmit={handleRequestOtp} noValidate>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2, textAlign: 'left' }}>
              Enter your admin email to receive a 6-digit OTP verification code and reset your password.
            </Typography>
            <Stack spacing={2} sx={{ mb: 2.5, textAlign: 'left' }}>
              <TextField
                fullWidth
                required
                type="email"
                label="Admin Email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={submitting}
              />
            </Stack>
            <Button
              fullWidth
              type="submit"
              size="large"
              variant="contained"
              disabled={submitting}
              endIcon={<IconMailCode size={18} />}
              sx={{ py: 1.25, borderRadius: '12px', mb: 1.5 }}
            >
              {submitting ? 'Sending OTP...' : 'Send 6-Digit Email OTP'}
            </Button>
            <Button
              fullWidth
              size="small"
              variant="text"
              startIcon={<IconArrowLeft size={15} />}
              onClick={() => switchMode('login')}
              disabled={submitting}
            >
              Back to Sign In
            </Button>
          </Box>
        )}

        {mode === 'otp' && otpSent && (
          <Box component="form" onSubmit={handleVerifyOtpReset} noValidate>
            <Stack spacing={1.75} sx={{ mb: 2.5, textAlign: 'left' }}>
              <TextField fullWidth label="Admin Email" value={email} disabled />
              <TextField
                fullWidth
                required
                label="6-Digit Verification Code"
                placeholder="123456"
                inputProps={{ inputMode: 'numeric', maxLength: 6, pattern: '[0-9]*' }}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                disabled={submitting}
              />
              <TextField
                fullWidth
                required
                type="password"
                label="New Password (min 8 chars)"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={submitting}
              />
              <TextField
                fullWidth
                required
                type="password"
                label="Confirm New Password"
                autoComplete="new-password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                disabled={submitting}
              />
            </Stack>
            <Button
              fullWidth
              type="submit"
              size="large"
              variant="contained"
              disabled={submitting}
              endIcon={<IconArrowRight size={18} />}
              sx={{ py: 1.25, borderRadius: '12px', mb: 1.5 }}
            >
              {submitting ? 'Verifying & Signing In...' : 'Verify OTP & Sign In'}
            </Button>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Button
                size="small"
                variant="text"
                startIcon={<IconArrowLeft size={15} />}
                onClick={() => switchMode('login')}
                disabled={submitting}
              >
                Back to Sign In
              </Button>
              <Button
                size="small"
                variant="text"
                onClick={() => void handleRequestOtp()}
                disabled={submitting || otpCooldown > 0}
              >
                {otpCooldown > 0 ? `Resend in ${otpCooldown}s` : 'Resend OTP'}
              </Button>
            </Stack>
          </Box>
        )}

        <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 2.5 }}>
          Support: +91 91574 90456 · @bright_car_07
        </Typography>
      </Card>
    </Box>
  );
};
