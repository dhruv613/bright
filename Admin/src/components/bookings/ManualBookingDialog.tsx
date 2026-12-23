import React, { useMemo } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormHelperText,
  Grid,
  InputLabel,
  MenuItem,
  Select,
  TextField,
  Typography,
  useTheme,
} from '@mui/material';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { ServiceArea, VehicleCategoryKey, WashPackage } from '@/types';
import { DEMO_TODAY_IST, formatInr, formatSlotTime } from '@/utils/format';
import { useCreateBooking } from '@/hooks/useAdminData';

const schema = z.object({
  customerName: z.string().min(2, 'Enter customer name'),
  customerPhone: z.string().min(10, 'Enter valid Indian mobile number'),
  vehicleModel: z.string().min(2, 'Enter car model'),
  vehicleCategory: z.enum(['hatchback', 'sedan', 'suv_muv']),
  serviceId: z.string().min(1, 'Select a wash package'),
  bookingDate: z.string().min(10, 'Pick a date'),
  slotMinutes: z.coerce.number().min(480).max(1050),
  locality: z.string().min(1, 'Select locality'),
  address: z.string().min(4, 'Enter house/society address'),
  landmark: z.string().optional(),
  accessNotes: z.string().optional(),
  hasParkingPermission: z.boolean(),
  hasWater: z.boolean(),
  hasPower: z.boolean(),
  source: z.enum(['PHONE_MANUAL', 'WHATSAPP_ENQUIRY', 'WEBSITE']),
});

type FormValues = z.infer<typeof schema>;

const SLOT_OPTIONS = Array.from({ length: 19 }, (_, idx) => 480 + idx * 30); // 08:00 AM - 05:00 PM

interface ManualBookingDialogProps {
  open: boolean;
  packages: WashPackage[];
  areas: ServiceArea[];
  onClose: () => void;
}

export const ManualBookingDialog: React.FC<ManualBookingDialogProps> = ({
  open,
  packages,
  areas,
  onClose,
}) => {
  const isDark = useTheme().palette.mode === 'dark';
  const createBooking = useCreateBooking();
  const activeAreas = areas.filter((a) => a.active);
  const activePackages = packages.filter((p) => p.active);

  const {
    control,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      customerName: '',
      customerPhone: '',
      vehicleModel: '',
      vehicleCategory: 'sedan',
      serviceId: activePackages[1]?.id ?? activePackages[0]?.id ?? 'pkg_inside_out',
      bookingDate: DEMO_TODAY_IST,
      slotMinutes: 720,
      locality: activeAreas[0]?.name ?? 'Radhanpur Road',
      address: '',
      landmark: '',
      accessNotes: '',
      hasParkingPermission: true,
      hasWater: true,
      hasPower: true,
      source: 'PHONE_MANUAL',
    },
  });

  const watchedServiceId = watch('serviceId');
  const watchedCategory = watch('vehicleCategory') as VehicleCategoryKey;

  const selectedPkg = useMemo(
    () => packages.find((p) => p.id === watchedServiceId),
    [packages, watchedServiceId],
  );

  const livePrice = selectedPkg ? selectedPkg.prices[watchedCategory] : 0;

  const onSubmit = (values: FormValues) => {
    createBooking.mutate(values, {
      onSuccess: () => {
        reset();
        onClose();
      },
    });
  };

  return (
    <Dialog open={open} onClose={createBooking.isPending ? undefined : onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ fontWeight: 700, pb: 0.5 }}>Create Manual Booking</DialogTitle>
      <form onSubmit={handleSubmit(onSubmit)}>
        <DialogContent sx={{ pt: 1.5 }}>
          <Alert severity="warning" sx={{ mb: 2.5, borderRadius: 2.5, fontSize: '0.8rem' }}>
            Demo prices shown below. New manual bookings enter the <strong>Requested</strong>{' '}
            queue so a dispatcher can broadcast a 10-minute group offer.
          </Alert>

          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <Controller
                name="customerName"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    size="small"
                    label="Customer Name *"
                    error={Boolean(errors.customerName)}
                    helperText={errors.customerName?.message}
                  />
                )}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller
                name="customerPhone"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    size="small"
                    label="Phone Number *"
                    placeholder="+91 98XXX XXXXX"
                    error={Boolean(errors.customerPhone)}
                    helperText={errors.customerPhone?.message}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} sm={6}>
              <Controller
                name="vehicleModel"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    size="small"
                    label="Vehicle Model *"
                    placeholder="e.g. Honda City"
                    error={Boolean(errors.vehicleModel)}
                    helperText={errors.vehicleModel?.message}
                  />
                )}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller
                name="vehicleCategory"
                control={control}
                render={({ field }) => (
                  <FormControl fullWidth size="small" error={Boolean(errors.vehicleCategory)}>
                    <InputLabel id="manualbookingdialog-select-1">Vehicle Category *</InputLabel>
                    <Select labelId="manualbookingdialog-select-1" {...field} label="Vehicle Category *">
                      <MenuItem value="hatchback">Hatchback</MenuItem>
                      <MenuItem value="sedan">Sedan</MenuItem>
                      <MenuItem value="suv_muv">SUV/MUV</MenuItem>
                    </Select>
                    <FormHelperText>{errors.vehicleCategory?.message}</FormHelperText>
                  </FormControl>
                )}
              />
            </Grid>

            <Grid item xs={12} sm={6}>
              <Controller
                name="serviceId"
                control={control}
                render={({ field }) => (
                  <FormControl fullWidth size="small" error={Boolean(errors.serviceId)}>
                    <InputLabel id="manualbookingdialog-select-2">Wash Package *</InputLabel>
                    <Select labelId="manualbookingdialog-select-2" {...field} label="Wash Package *">
                      {activePackages.map((pkg) => (
                        <MenuItem key={pkg.id} value={pkg.id}>
                          {pkg.name} ({pkg.durationMinutes} min · {formatInr(pkg.prices[watchedCategory])})
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                )}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller
                name="source"
                control={control}
                render={({ field }) => (
                  <FormControl fullWidth size="small">
                    <InputLabel id="manualbookingdialog-select-3">Booking Source</InputLabel>
                    <Select labelId="manualbookingdialog-select-3" {...field} label="Booking Source">
                      <MenuItem value="PHONE_MANUAL">Phone Enquiry</MenuItem>
                      <MenuItem value="WHATSAPP_ENQUIRY">WhatsApp Enquiry</MenuItem>
                      <MenuItem value="WEBSITE">Website</MenuItem>
                    </Select>
                  </FormControl>
                )}
              />
            </Grid>

            <Grid item xs={12} sm={4}>
              <Controller
                name="bookingDate"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    size="small"
                    type="date"
                    label="Date (IST) *"
                    InputLabelProps={{ shrink: true }}
                    error={Boolean(errors.bookingDate)}
                    helperText={errors.bookingDate?.message}
                  />
                )}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <Controller
                name="slotMinutes"
                control={control}
                render={({ field }) => (
                  <FormControl fullWidth size="small">
                    <InputLabel id="manualbookingdialog-select-4">Time Slot (IST) *</InputLabel>
                    <Select labelId="manualbookingdialog-select-4" {...field} label="Time Slot (IST) *">
                      {SLOT_OPTIONS.map((mins) => (
                        <MenuItem key={mins} value={mins}>
                          {formatSlotTime(mins)}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                )}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <Controller
                name="locality"
                control={control}
                render={({ field }) => (
                  <FormControl fullWidth size="small">
                    <InputLabel id="manualbookingdialog-select-5">Locality (Mehsana) *</InputLabel>
                    <Select labelId="manualbookingdialog-select-5" {...field} label="Locality (Mehsana) *">
                      {activeAreas.map((a) => (
                        <MenuItem key={a.id} value={a.name}>
                          {a.name}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                )}
              />
            </Grid>

            <Grid item xs={12} sm={7}>
              <Controller
                name="address"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    size="small"
                    label="House / Society Address *"
                    error={Boolean(errors.address)}
                    helperText={errors.address?.message}
                  />
                )}
              />
            </Grid>
            <Grid item xs={12} sm={5}>
              <Controller
                name="landmark"
                control={control}
                render={({ field }) => (
                  <TextField {...field} fullWidth size="small" label="Landmark (optional)" />
                )}
              />
            </Grid>

            <Grid item xs={12}>
              <Controller
                name="accessNotes"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    size="small"
                    label="Parking / Gate Instructions (optional)"
                  />
                )}
              />
            </Grid>

            <Grid item xs={12}>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                <Controller
                  name="hasParkingPermission"
                  control={control}
                  render={({ field }) => (
                    <FormControlLabel
                      control={<Checkbox checked={field.value} onChange={field.onChange} size="small" />}
                      label={<Typography variant="body2">Parking permission confirmed</Typography>}
                    />
                  )}
                />
                <Controller
                  name="hasWater"
                  control={control}
                  render={({ field }) => (
                    <FormControlLabel
                      control={<Checkbox checked={field.value} onChange={field.onChange} size="small" />}
                      label={<Typography variant="body2">Water available</Typography>}
                    />
                  )}
                />
                <Controller
                  name="hasPower"
                  control={control}
                  render={({ field }) => (
                    <FormControlLabel
                      control={<Checkbox checked={field.value} onChange={field.onChange} size="small" />}
                      label={<Typography variant="body2">Power available</Typography>}
                    />
                  )}
                />
              </Box>
            </Grid>

            <Grid item xs={12}>
              <Box
                sx={{
                  p: 2,
                  borderRadius: '12px',
                  bgcolor: isDark ? 'rgba(255,193,7,0.1)' : '#FFF8E1',
                  border: isDark ? '1px solid rgba(255,193,7,0.28)' : '1px solid #FFE082',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 1,
                }}
              >
                <Box>
                  <Typography fontWeight={700} fontSize="0.9rem">
                    {selectedPkg?.name} · {selectedPkg?.durationMinutes} mins
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Pay after wash via Cash or UPI (Demo pricing snapshot)
                  </Typography>
                </Box>
                <Typography variant="h5" fontWeight={800}>
                  {formatInr(livePrice)}
                </Typography>
              </Box>
            </Grid>
          </Grid>
        </DialogContent>

        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button variant="outlined" onClick={onClose} disabled={createBooking.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={createBooking.isPending}>
            {createBooking.isPending ? 'Creating...' : 'Create Booking'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};
