import React, { useEffect } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  Grid,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useSettings, useUpdateSettings } from '@/hooks/useAdminData';
import { PageHeader } from '@/components/common/PageHeader';
import { AppCard } from '@/components/common/AppCard';
import { inputTimeToMinutes, minutesToInputTime } from '@/utils/format';

const schema = z.object({
  companyName: z.string().min(2),
  city: z.string().min(2),
  state: z.string().min(2),
  phone: z.string().min(8),
  whatsapp: z.string().min(8),
  instagram: z.string().min(2),
  email: z.string().email(),
  operatingStart: z.string(),
  operatingEnd: z.string(),
  slotIncrementMinutes: z.coerce.number().min(15).max(120),
  advanceNoticeMinutes: z.coerce.number().min(0).max(240),
  travelBufferMinutes: z.coerce.number().min(0).max(90),
  offerExpiryMinutes: z.coerce.number().min(1).max(60),
  maxAdvanceDays: z.coerce.number().min(1).max(60),
  singleWorkerOfferMode: z.boolean(),
});

type FormValues = z.infer<typeof schema>;

const LAUNCH_CHECKLIST = [
  'Confirm final Wash Package prices & inclusions with Bright owner',
  'Replace Mehsana demo zones with approved coverage list & PINs',
  'Connect FastAPI backend + Neon PostgreSQL pooled & unpooled URLs',
  'Enable Argon2id admin/worker login, HttpOnly cookies & CSRF checks',
  'Verify consent, data retention, and worker access removal policies',
];

export const CompanySettingsPage: React.FC = () => {
  const { data: settings } = useSettings();
  const updateSettings = useUpdateSettings();

  const { control, handleSubmit, reset } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      companyName: 'BRIGHT Door Step Car Wash',
      city: 'Mehsana',
      state: 'Gujarat',
      phone: '+91 91574 90456',
      whatsapp: '+91 91574 90456',
      instagram: '@bright_car_07',
      email: 'operations@brightcarwash.demo',
      operatingStart: '08:00',
      operatingEnd: '18:00',
      slotIncrementMinutes: 30,
      advanceNoticeMinutes: 60,
      travelBufferMinutes: 20,
      offerExpiryMinutes: 10,
      maxAdvanceDays: 14,
      singleWorkerOfferMode: true,
    },
  });

  useEffect(() => {
    if (settings) {
      reset({
        companyName: settings.companyName,
        city: settings.city,
        state: settings.state,
        phone: settings.phone,
        whatsapp: settings.whatsapp,
        instagram: settings.instagram,
        email: settings.email,
        operatingStart: minutesToInputTime(settings.operatingStartMinutes),
        operatingEnd: minutesToInputTime(settings.operatingEndMinutes),
        slotIncrementMinutes: settings.slotIncrementMinutes,
        advanceNoticeMinutes: settings.advanceNoticeMinutes,
        travelBufferMinutes: settings.travelBufferMinutes,
        offerExpiryMinutes: settings.offerExpiryMinutes,
        maxAdvanceDays: settings.maxAdvanceDays,
        singleWorkerOfferMode: settings.singleWorkerOfferMode,
      });
    }
  }, [settings, reset]);

  const onSubmit = (values: FormValues) => {
    updateSettings.mutate({
      companyName: values.companyName,
      city: values.city,
      state: values.state,
      phone: values.phone,
      whatsapp: values.whatsapp,
      instagram: values.instagram,
      email: values.email,
      currency: 'INR',
      timezone: 'Asia/Kolkata',
      operatingStartMinutes: inputTimeToMinutes(values.operatingStart),
      operatingEndMinutes: inputTimeToMinutes(values.operatingEnd),
      slotIncrementMinutes: values.slotIncrementMinutes,
      advanceNoticeMinutes: values.advanceNoticeMinutes,
      travelBufferMinutes: values.travelBufferMinutes,
      offerExpiryMinutes: values.offerExpiryMinutes,
      singleWorkerOfferMode: values.singleWorkerOfferMode,
      dispatchMode: values.singleWorkerOfferMode ? 'SINGLE_TARGET' : 'GROUP_BROADCAST',
      maxAdvanceDays: values.maxAdvanceDays,
    });
  };

  return (
    <Box>
      <PageHeader
        title="Company Settings"
        subtitle="Manage Bright business identity, IST operating hours, and dispatch parameters"
        breadcrumb={[{ label: 'Dashboard', to: '/' }, { label: 'Company Settings' }]}
      />

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 8fr) minmax(0, 4fr)' } }}>
        <form onSubmit={handleSubmit(onSubmit)}>
          <AppCard title="Business Identity & Scheduling Rules" subtitle="All edits persist directly in PostgreSQL via FastAPI">
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Controller name="companyName" control={control} render={({ field }) => <TextField {...field} fullWidth size="small" label="Company Name" />} />
              </Grid>
              <Grid item xs={12} sm={3}>
                <Controller name="city" control={control} render={({ field }) => <TextField {...field} fullWidth size="small" label="City" />} />
              </Grid>
              <Grid item xs={12} sm={3}>
                <Controller name="state" control={control} render={({ field }) => <TextField {...field} fullWidth size="small" label="State" />} />
              </Grid>
              <Grid item xs={12} sm={4}>
                <Controller name="phone" control={control} render={({ field }) => <TextField {...field} fullWidth size="small" label="Phone" />} />
              </Grid>
              <Grid item xs={12} sm={4}>
                <Controller name="whatsapp" control={control} render={({ field }) => <TextField {...field} fullWidth size="small" label="WhatsApp" />} />
              </Grid>
              <Grid item xs={12} sm={4}>
                <Controller name="instagram" control={control} render={({ field }) => <TextField {...field} fullWidth size="small" label="Instagram" />} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <Controller name="email" control={control} render={({ field }) => <TextField {...field} fullWidth size="small" label="Support Email (Demo)" />} />
              </Grid>
              <Grid item xs={6} sm={3}>
                <Controller name="operatingStart" control={control} render={({ field }) => <TextField {...field} type="time" fullWidth size="small" label="Opening (IST)" InputLabelProps={{ shrink: true }} />} />
              </Grid>
              <Grid item xs={6} sm={3}>
                <Controller name="operatingEnd" control={control} render={({ field }) => <TextField {...field} type="time" fullWidth size="small" label="Closing (IST)" InputLabelProps={{ shrink: true }} />} />
              </Grid>
              <Grid item xs={6} sm={3}>
                <Controller name="slotIncrementMinutes" control={control} render={({ field }) => <TextField {...field} type="number" fullWidth size="small" label="Slot Step (min)" />} />
              </Grid>
              <Grid item xs={6} sm={3}>
                <Controller name="advanceNoticeMinutes" control={control} render={({ field }) => <TextField {...field} type="number" fullWidth size="small" label="Notice (min)" />} />
              </Grid>
              <Grid item xs={6} sm={3}>
                <Controller name="travelBufferMinutes" control={control} render={({ field }) => <TextField {...field} type="number" fullWidth size="small" label="Travel Buffer (m)" />} />
              </Grid>
              <Grid item xs={6} sm={3}>
                <Controller name="offerExpiryMinutes" control={control} render={({ field }) => <TextField {...field} type="number" fullWidth size="small" label="Offer Expiry (m)" />} />
              </Grid>
              <Grid item xs={12}>
                <Controller
                  name="singleWorkerOfferMode"
                  control={control}
                  render={({ field }) => (
                    <FormControlLabel
                      control={<Switch checked={!field.value} onChange={(e) => field.onChange(!e.target.checked)} />}
                      label="Shared nearby-worker broadcast dispatch (recommended — first valid PostgreSQL commit wins)"
                    />
                  )}
                />
              </Grid>
              <Grid item xs={12}>
                <Alert severity="info" sx={{ borderRadius: 2, fontSize: '0.8rem', mb: 1.5 }}>
                  Currency locked to <strong>INR (₹)</strong> and timezone locked to <strong>Asia/Kolkata</strong> for report reconciliation.
                </Alert>
                <Button type="submit" variant="contained" disabled={updateSettings.isPending}>
                  {updateSettings.isPending ? 'Saving...' : 'Save Settings'}
                </Button>
              </Grid>
            </Grid>
          </AppCard>
        </form>

        <AppCard title="Owner Pre-Launch Checklist" subtitle="Required before going live with real customers">
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
            {LAUNCH_CHECKLIST.map((item) => (
              <FormControlLabel
                key={item}
                control={<Checkbox size="small" />}
                label={<Typography fontSize="0.82rem">{item}</Typography>}
                sx={{ alignItems: 'flex-start', '& .MuiCheckbox-root': { pt: 0.3 } }}
              />
            ))}
          </Box>
        </AppCard>
      </Box>
    </Box>
  );
};
