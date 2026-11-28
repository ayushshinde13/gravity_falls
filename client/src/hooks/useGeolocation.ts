'use client';

import { useCallback, useState } from 'react';

export interface GeoLocationInfo {
  label: string;
  coordinates?: { lat: number; lng: number };
}

export function useGeolocation() {
  const [location, setLocation] = useState<GeoLocationInfo>({
    label: 'Gariahat, Kolkata',
  });

  const fetchLocation = useCallback((): Promise<GeoLocationInfo> => {
    return new Promise((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        resolve({ label: 'Gariahat, Kolkata (Demo)' });
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = {
            lat: Number(pos.coords.latitude.toFixed(4)),
            lng: Number(pos.coords.longitude.toFixed(4)),
          };
          const info: GeoLocationInfo = {
            label: `Kolkata (${coords.lat}° N, ${coords.lng}° E)`,
            coordinates: coords,
          };
          setLocation(info);
          resolve(info);
        },
        () => {
          const fallback: GeoLocationInfo = {
            label: 'Gariahat, Kolkata (Approximate)',
          };
          setLocation(fallback);
          resolve(fallback);
        },
        { timeout: 3500, enableHighAccuracy: true }
      );
    });
  }, []);

  return { location, fetchLocation };
}
