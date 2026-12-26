import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Typography,
  useTheme,
} from '@mui/material';
import { IconArrowRight, IconEye, IconEyeOff, IconShieldLock } from '@tabler/icons-react';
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

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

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
        if (err.code === 'EMAIL_NOT_FOUND' || err.code === 'WRONG_PASSWORD') {
          setError('Invalid admin email or password.');
        } else {
          setError(err.message);
        }
      } else {
        setError('Unable to sign in. Check that the API server is running.');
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
          icon={<IconShieldLock size={14} />}
          label={API_CONFIG.useMocks ? 'Mock Preview Mode' : 'Operations Sign-In'}
          size="small"
          sx={{
            mb: 2.5,
            bgcolor: isDark ? 'rgba(255,193,7,0.16)' : '#FFF6D6',
            color: isDark ? BRAND.gold : '#855C00',
            fontWeight: 700,
          }}
        />

        <Typography variant="h4" fontWeight={700} sx={{ mb: 0.75 }}>
          Admin Portal
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          BRIGHT Door Step Car Wash · Mehsana, Gujarat
        </Typography>

        {error && (
          <Alert severity="error" sx={{ textAlign: 'left', mb: 2.5, borderRadius: 2.5, fontSize: '0.82rem' }}>
            {error}
          </Alert>
        )}

        <Box component="form" onSubmit={handleSubmit} noValidate>
          {!API_CONFIG.useMocks && (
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
              <TextField
                fullWidth
                required
                type={showPassword ? 'text' : 'password'}
                label="Password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={submitting}
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        edge="end"
                        size="small"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword((v) => !v)}
                        onMouseDown={(e) => e.preventDefault()}
                        disabled={submitting}
                      >
                        {showPassword ? <IconEyeOff size={18} /> : <IconEye size={18} />}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />
            </Stack>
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

        <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 2.5 }}>
          Support: +91 91574 90456 · @bright_car_07
        </Typography>
      </Card>
    </Box>
  );
};
