export const buildGoogleMapsDirectionsUrl = (
  address: string,
  locality: string,
  coordinates?: { lat: number; lng: number },
): string => {
  const destination = coordinates
    ? `${coordinates.lat},${coordinates.lng}`
    : `${address}, ${locality}, Mehsana, Gujarat`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
};
