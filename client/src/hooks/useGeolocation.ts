'use client';

import { useCallback, useState } from 'react';

export interface GeoLocationInfo {
  label: string;
  coordinates?: { lat: number; lng: number };
}

export function useGeolocation() {
  const [location, setLocation] = useState<GeoLocationInfo>({
    label: 'Green Park, New Delhi',
  });

  const fetchLocation = useCallback((): Promise<GeoLocationInfo> => {
    return new Promise((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        resolve({ label: 'Green Park, New Delhi (Demo)' });
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = {
            lat: Number(pos.coords.latitude.toFixed(4)),
            lng: Number(pos.coords.longitude.toFixed(4)),
          };
          const info: GeoLocationInfo = {
            label: `India (${coords.lat}° N, ${coords.lng}° E)`,
            coordinates: coords,
          };
          setLocation(info);
          resolve(info);
        },
        () => {
          const fallback: GeoLocationInfo = {
            label: 'Green Park, New Delhi (Approximate)',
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
