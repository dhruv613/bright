import React, { useState } from 'react';
import { Alert, Box, Button, Card, Chip, Stack, TextField, Typography, useTheme } from '@mui/material';
import { IconArrowRight, IconShieldLock } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { BrightLogo } from '@/components/BrightLogo';
import { BRAND } from '@/theme/palette';
import { WorkerApiError, workerService } from '@/services/workerHttpService';
import type { WorkerUser } from '@/types/worker';

interface WorkerLoginPageProps {
  onLogin: (user: WorkerUser) => void;
}

export const WorkerLoginPage: React.FC<WorkerLoginPageProps> = ({ onLogin }) => {
  const isDark = useTheme().palette.mode === 'dark';
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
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
      setError(err instanceof WorkerApiError ? err.message : 'Unable to reach server. Try again.');
    } finally {
      setLoading(false);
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
      <Card sx={{ width: '100%', maxWidth: 420, p: { xs: 3, sm: 4 }, textAlign: 'center' }}>
        <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
          <BrightLogo size="lg" />
        </Box>
        <Chip
          icon={<IconShieldLock size={14} />}
          label="Field Staff Sign-In"
          size="small"
          sx={{
            mb: 2,
            bgcolor: isDark ? BRAND.goldSoftDark : BRAND.goldSoftLight,
            color: isDark ? BRAND.gold : BRAND.goldReadableLight,
            fontWeight: 700,
          }}
        />
        <Typography variant="h4" sx={{ mb: 0.5 }}>
          Worker Portal
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          BRIGHT Door Step Car Wash · Mehsana, Gujarat
        </Typography>

        {error && (
          <Alert severity="error" sx={{ textAlign: 'left', mb: 2, borderRadius: 2.5 }}>
            {error}
          </Alert>
        )}

        <Box component="form" onSubmit={handleSubmit} noValidate>
          <Stack spacing={2} sx={{ mb: 2.5, textAlign: 'left' }}>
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
              type="password"
              label="Password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
            />
          </Stack>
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
        </Box>

        <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 2.5 }}>
          Dispatch support: +91 91574 90456
        </Typography>
      </Card>
    </Box>
  );
};
