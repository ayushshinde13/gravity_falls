export interface MockCabBooking {
  bookingId: string;
  provider: string;
  driverName: string;
  vehicleNumber: string;
  pickup: string;
  drop: string;
  fare: number;
  etaMinutes: number;
  isDemo: true;
}

const PROVIDER_ETA: Record<string, number> = {
  ola: 4,
  uber: 5,
  rapido: 3,
  blusmart: 6,
  indrive: 5,
};

export function mockBookCab(
  pickup: string,
  drop: string,
  ac: boolean,
  fareEstimate: number,
  provider = 'Ola'
): MockCabBooking {
  const etaMinutes = PROVIDER_ETA[provider.toLowerCase()] ?? 4;
  return {
    bookingId: `CAB-DEMO-${Math.floor(1000 + Math.random() * 9000)}`,
    provider,
    driverName: 'Rajesh Kumar',
    vehicleNumber: 'DL-01-CAB-4192',
    pickup,
    drop,
    fare: fareEstimate || (ac ? 220 : 180),
    etaMinutes,
    isDemo: true,
  };
}
