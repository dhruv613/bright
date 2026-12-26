import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  Divider,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Typography,
  useTheme,
} from '@mui/material';
import {
  IconArrowLeft,
  IconArrowRight,
  IconCheck,
  IconClockHour4,
  IconEye,
  IconEyeOff,
  IconKey,
  IconMailCode,
  IconShieldLock,
  IconUserPlus,
} from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { BrightLogo } from '@/components/BrightLogo';
import { BRAND } from '@/theme/palette';
import { WorkerApiError, workerService } from '@/services/workerHttpService';
import type { WorkerUser } from '@/types/worker';

interface WorkerLoginPageProps {
  onLogin: (user: WorkerUser) => void;
}

type AuthMode = 'login' | 'register' | 'registered' | 'otp';

interface PublicArea {
  id: string;
  name: string;
  zoneLabel: string;
}

export const WorkerLoginPage: React.FC<WorkerLoginPageProps> = ({ onLogin }) => {
  const isDark = useTheme().palette.mode === 'dark';
  const navigate = useNavigate();

  const [mode, setMode] = useState<AuthMode>('login');

  // Shared / Login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Registration state
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [selectedAreas, setSelectedAreas] = useState<string[]>([]);
  const [publicAreas, setPublicAreas] = useState<PublicArea[]>([]);
  const [registeredEmail, setRegisteredEmail] = useState('');

  // Email OTP Reset state
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [otpCooldown, setOtpCooldown] = useState(0);

  // Password visibility toggles
  const [showPassword, setShowPassword] = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirmPassword, setShowRegConfirmPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);

  const passwordAdornment = (visible: boolean, toggle: () => void) => (
    <InputAdornment position="end">
      <IconButton
        edge="end"
        size="small"
        aria-label={visible ? 'Hide password' : 'Show password'}
        onClick={toggle}
        onMouseDown={(e) => e.preventDefault()}
        disabled={loading}
      >
        {visible ? <IconEyeOff size={18} /> : <IconEye size={18} />}
      </IconButton>
    </InputAdornment>
  );

  useEffect(() => {
    if (mode !== 'register' || publicAreas.length > 0) return;
    let active = true;
    workerService
      .getPublicAreas()
      .then((areas) => {
        if (active) setPublicAreas(areas);
      })
      .catch(() => {
        // Areas are optional on registration; admin can assign them during approval.
      });
    return () => {
      active = false;
    };
  }, [mode, publicAreas.length]);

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

  const switchMode = (next: AuthMode) => {
    clearFeedback();
    setShowPassword(false);
    setShowRegPassword(false);
    setShowRegConfirmPassword(false);
    setShowNewPassword(false);
    setShowConfirmNewPassword(false);
    if (next === 'otp') {
      setOtpSent(false);
      setOtpCode('');
      setNewPassword('');
      setConfirmNewPassword('');
    }
    setMode(next);
  };

  const toggleArea = (areaId: string) => {
    setSelectedAreas((prev) =>
      prev.includes(areaId) ? prev.filter((id) => id !== areaId) : [...prev, areaId],
    );
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (!email.trim() || !password) {
      setError('Enter your worker email and password.');
      return;
    }
    setLoading(true);
    try {
      const res = await workerService.login(email.trim(), password);
      if (res.user.role !== 'WORKER') {
        await workerService.logout();
        setError('This account is not a worker profile. Use the Admin portal instead.');
        return;
      }
      onLogin(res.user);
      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof WorkerApiError) {
        setError(err.message);
        setErrorCode(err.code ?? null);
      } else {
        setError('Unable to reach server. Try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (regName.trim().length < 2) {
      setError('Enter your full name (at least 2 characters).');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    if (regPhone.replace(/\D/g, '').length < 10) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    if (regPassword.length < 8) {
      setError('Choose a password with at least 8 characters.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await workerService.registerWorker({
        name: regName.trim(),
        email: email.trim(),
        phone: regPhone.trim(),
        password: regPassword,
        serviceAreaIds: selectedAreas,
      });
      setRegisteredEmail(res.email);
      setInfoMessage(res.message);
      setRegPassword('');
      setRegConfirmPassword('');
      setMode('registered');
    } catch (err) {
      if (err instanceof WorkerApiError) {
        setError(err.message);
        setErrorCode(err.code ?? null);
      } else {
        setError('Unable to submit registration right now. Try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    clearFeedback();
    if (!email.trim() || !email.includes('@')) {
      setError('Enter your registered worker email address.');
      return;
    }
    setLoading(true);
    try {
      const res = await workerService.requestEmailOtp(email.trim());
      setOtpSent(true);
      setOtpCooldown(30);
      setInfoMessage(res.message);
    } catch (err) {
      if (err instanceof WorkerApiError) {
        setError(err.message);
        setErrorCode(err.code ?? null);
      } else {
        setError('Unable to send OTP right now. Try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtpAndReset = async (e: React.FormEvent) => {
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
    setLoading(true);
    try {
      const res = await workerService.verifyOtpAndResetPassword(email.trim(), digits, newPassword);
      if (res.user.role !== 'WORKER') {
        await workerService.logout();
        setError('This account is not a worker profile.');
        return;
      }
      onLogin(res.user);
      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof WorkerApiError) {
        setError(err.message);
        setErrorCode(err.code ?? null);
      } else {
        setError('Unable to verify code right now. Try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const chipMeta =
    mode === 'register'
      ? { icon: <IconUserPlus size={14} />, label: 'New Worker Registration' }
      : mode === 'registered'
        ? { icon: <IconClockHour4 size={14} />, label: 'Pending Admin Approval' }
        : mode === 'otp'
          ? { icon: <IconMailCode size={14} />, label: 'Email OTP Verification' }
          : { icon: <IconShieldLock size={14} />, label: 'Field Staff Sign-In' };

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
      <Card sx={{ width: '100%', maxWidth: 460, p: { xs: 3, sm: 4 }, textAlign: 'center' }}>
        <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
          <BrightLogo size="lg" />
        </Box>
        <Chip
          icon={chipMeta.icon}
          label={chipMeta.label}
          size="small"
          sx={{
            mb: 2,
            bgcolor: isDark ? BRAND.goldSoftDark : BRAND.goldSoftLight,
            color: isDark ? BRAND.gold : BRAND.goldReadableLight,
            fontWeight: 700,
          }}
        />
        <Typography variant="h4" sx={{ mb: 0.5 }}>
          {mode === 'register'
            ? 'Join BRIGHT Team'
            : mode === 'registered'
              ? 'Application Submitted'
              : mode === 'otp'
                ? 'Verify Email OTP'
                : 'Worker Portal'}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          BRIGHT Door Step Car Wash · Mehsana, Gujarat
        </Typography>

        {infoMessage && (
          <Alert severity="info" sx={{ textAlign: 'left', mb: 2, borderRadius: 2.5 }}>
            {infoMessage}
          </Alert>
        )}

        {error && (
          <Alert
            severity={errorCode === 'PENDING_APPROVAL' ? 'info' : errorCode === 'EMAIL_NOT_FOUND' ? 'warning' : 'error'}
            sx={{ textAlign: 'left', mb: 2, borderRadius: 2.5 }}
          >
            <Typography variant="body2" sx={{ fontWeight: 500 }}>
              {error}
            </Typography>
            {mode === 'login' && errorCode === 'EMAIL_NOT_FOUND' && (
              <Button
                size="small"
                variant="contained"
                startIcon={<IconUserPlus size={15} />}
                onClick={() => switchMode('register')}
                sx={{ mt: 1.25, borderRadius: '10px' }}
              >
                Register as New Worker
              </Button>
            )}
            {mode === 'login' && errorCode === 'WRONG_PASSWORD' && (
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
            {mode === 'otp' && errorCode === 'EMAIL_NOT_FOUND' && (
              <Button
                size="small"
                variant="contained"
                startIcon={<IconUserPlus size={15} />}
                onClick={() => switchMode('register')}
                sx={{ mt: 1.25, borderRadius: '10px' }}
              >
                Register as New Worker
              </Button>
            )}
          </Alert>
        )}

        {mode === 'login' && (
          <Box component="form" onSubmit={handleLoginSubmit} noValidate>
            <Stack spacing={2} sx={{ mb: 2, textAlign: 'left' }}>
              <TextField
                fullWidth
                required
                type="email"
                label="Worker Email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
              />
              <TextField
                fullWidth
                required
                type={showPassword ? 'text' : 'password'}
                label="Password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
                InputProps={{
                  endAdornment: passwordAdornment(showPassword, () => setShowPassword((v) => !v)),
                }}
              />
            </Stack>

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
              <Button
                size="small"
                variant="text"
                startIcon={<IconKey size={15} />}
                onClick={() => switchMode('otp')}
                disabled={loading}
                sx={{ textTransform: 'none', fontWeight: 600 }}
              >
                Forgot password? Verify with Email OTP
              </Button>
            </Box>

            <Button
              fullWidth
              type="submit"
              variant="contained"
              size="large"
              disabled={loading}
              endIcon={<IconArrowRight size={18} />}
              sx={{ minHeight: 48, borderRadius: '12px' }}
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </Button>

            <Divider sx={{ my: 2.5 }}>
              <Typography variant="caption" color="text.secondary">
                New to BRIGHT?
              </Typography>
            </Divider>

            <Button
              fullWidth
              variant="outlined"
              size="medium"
              startIcon={<IconUserPlus size={17} />}
              onClick={() => switchMode('register')}
              disabled={loading}
              sx={{ minHeight: 44, borderRadius: '12px', fontWeight: 700 }}
            >
              New Worker? Register Here
            </Button>
          </Box>
        )}

        {mode === 'register' && (
          <Box component="form" onSubmit={handleRegisterSubmit} noValidate>
            <Alert severity="info" sx={{ textAlign: 'left', mb: 2, borderRadius: 2.5, fontSize: '0.82rem' }}>
              Your registration will be reviewed and approved by the BRIGHT Admin before you can sign in and receive jobs.
            </Alert>
            <Stack spacing={1.75} sx={{ mb: 2.5, textAlign: 'left' }}>
              <TextField
                fullWidth
                required
                label="Full Name"
                autoComplete="name"
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                disabled={loading}
              />
              <TextField
                fullWidth
                required
                type="email"
                label="Email Address"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
              />
              <TextField
                fullWidth
                required
                type="tel"
                label="Mobile Number"
                placeholder="+91 98765 43210"
                autoComplete="tel"
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
                disabled={loading}
              />
              <TextField
                fullWidth
                required
                type={showRegPassword ? 'text' : 'password'}
                label="Create Password (min 8 chars)"
                autoComplete="new-password"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                disabled={loading}
                InputProps={{
                  endAdornment: passwordAdornment(showRegPassword, () => setShowRegPassword((v) => !v)),
                }}
              />
              <TextField
                fullWidth
                required
                type={showRegConfirmPassword ? 'text' : 'password'}
                label="Confirm Password"
                autoComplete="new-password"
                value={regConfirmPassword}
                onChange={(e) => setRegConfirmPassword(e.target.value)}
                disabled={loading}
                InputProps={{
                  endAdornment: passwordAdornment(showRegConfirmPassword, () => setShowRegConfirmPassword((v) => !v)),
                }}
              />

              {publicAreas.length > 0 && (
                <Box>
                  <Typography variant="caption" color="text.secondary" fontWeight={700} display="block" sx={{ mb: 0.75 }}>
                    PREFERRED SERVICE AREAS (OPTIONAL)
                  </Typography>
                  <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                    {publicAreas.map((area) => {
                      const active = selectedAreas.includes(area.id);
                      return (
                        <Chip
                          key={area.id}
                          label={area.name}
                          size="small"
                          clickable
                          icon={active ? <IconCheck size={14} /> : undefined}
                          color={active ? 'warning' : 'default'}
                          variant={active ? 'filled' : 'outlined'}
                          onClick={() => toggleArea(area.id)}
                          sx={{ fontWeight: active ? 700 : 500 }}
                        />
                      );
                    })}
                  </Stack>
                </Box>
              )}
            </Stack>

            <Button
              fullWidth
              type="submit"
              variant="contained"
              size="large"
              disabled={loading}
              endIcon={<IconUserPlus size={18} />}
              sx={{ minHeight: 48, borderRadius: '12px', mb: 1.5 }}
            >
              {loading ? 'Submitting Registration...' : 'Submit Worker Registration'}
            </Button>

            <Button
              fullWidth
              variant="text"
              size="small"
              startIcon={<IconArrowLeft size={16} />}
              onClick={() => switchMode('login')}
              disabled={loading}
            >
              Back to Sign In
            </Button>
          </Box>
        )}

        {mode === 'registered' && (
          <Stack spacing={2} sx={{ textAlign: 'left' }}>
            <Alert severity="success" sx={{ borderRadius: 2.5 }}>
              <Typography variant="body2" fontWeight={700} sx={{ mb: 0.5 }}>
                Registration submitted for {registeredEmail || email}
              </Typography>
              <Typography variant="body2">
                An admin has been notified and will approve your account after reviewing your shift and coverage areas.
                Once approved, sign in using your email and password.
              </Typography>
            </Alert>
            <Button
              fullWidth
              variant="contained"
              size="large"
              startIcon={<IconArrowLeft size={18} />}
              onClick={() => switchMode('login')}
              sx={{ minHeight: 48, borderRadius: '12px' }}
            >
              Back to Sign In
            </Button>
          </Stack>
        )}

        {mode === 'otp' && !otpSent && (
          <Box component="form" onSubmit={handleRequestOtp} noValidate>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2, textAlign: 'left' }}>
              Enter your registered worker email to receive a 6-digit OTP code. After verifying the code, you can set a
              new password and sign in right away.
            </Typography>
            <Stack spacing={2} sx={{ mb: 2.5, textAlign: 'left' }}>
              <TextField
                fullWidth
                required
                type="email"
                label="Registered Worker Email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
              />
            </Stack>
            <Button
              fullWidth
              type="submit"
              variant="contained"
              size="large"
              disabled={loading}
              endIcon={<IconMailCode size={18} />}
              sx={{ minHeight: 48, borderRadius: '12px', mb: 1.5 }}
            >
              {loading ? 'Sending OTP...' : 'Send 6-Digit Email OTP'}
            </Button>
            <Button
              fullWidth
              variant="text"
              size="small"
              startIcon={<IconArrowLeft size={16} />}
              onClick={() => switchMode('login')}
              disabled={loading}
            >
              Back to Sign In
            </Button>
          </Box>
        )}

        {mode === 'otp' && otpSent && (
          <Box component="form" onSubmit={handleVerifyOtpAndReset} noValidate>
            <Stack spacing={1.75} sx={{ mb: 2.5, textAlign: 'left' }}>
              <TextField
                fullWidth
                label="Worker Email"
                value={email}
                disabled
              />
              <TextField
                fullWidth
                required
                label="6-Digit Verification Code"
                placeholder="123456"
                inputProps={{ inputMode: 'numeric', maxLength: 6, pattern: '[0-9]*' }}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                disabled={loading}
              />
              <TextField
                fullWidth
                required
                type={showNewPassword ? 'text' : 'password'}
                label="New Password (min 8 chars)"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={loading}
                InputProps={{
                  endAdornment: passwordAdornment(showNewPassword, () => setShowNewPassword((v) => !v)),
                }}
              />
              <TextField
                fullWidth
                required
                type={showConfirmNewPassword ? 'text' : 'password'}
                label="Confirm New Password"
                autoComplete="new-password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                disabled={loading}
                InputProps={{
                  endAdornment: passwordAdornment(showConfirmNewPassword, () => setShowConfirmNewPassword((v) => !v)),
                }}
              />
            </Stack>
            <Button
              fullWidth
              type="submit"
              variant="contained"
              size="large"
              disabled={loading}
              endIcon={<IconArrowRight size={18} />}
              sx={{ minHeight: 48, borderRadius: '12px', mb: 1.5 }}
            >
              {loading ? 'Verifying & Signing In...' : 'Verify OTP & Sign In'}
            </Button>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Button
                size="small"
                variant="text"
                startIcon={<IconArrowLeft size={15} />}
                onClick={() => switchMode('login')}
                disabled={loading}
              >
                Back to Sign In
              </Button>
              <Button
                size="small"
                variant="text"
                onClick={() => void handleRequestOtp()}
                disabled={loading || otpCooldown > 0}
              >
                {otpCooldown > 0 ? `Resend in ${otpCooldown}s` : 'Resend OTP'}
              </Button>
            </Stack>
          </Box>
        )}

        <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 2.5 }}>
          Dispatch support: +91 99247 27716
        </Typography>
      </Card>
    </Box>
  );
};
