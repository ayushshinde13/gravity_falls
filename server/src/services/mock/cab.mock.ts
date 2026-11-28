export interface MockCabBooking {
  bookingId: string;
  driverName: string;
  vehicleNumber: string;
  pickup: string;
  drop: string;
  fare: number;
  etaMinutes: number;
  isDemo: true;
}

export function mockBookCab(pickup: string, drop: string, ac: boolean, fareEstimate: number): MockCabBooking {
  return {
    bookingId: `CAB-DEMO-${Math.floor(1000 + Math.random() * 9000)}`,
    driverName: 'Biswajit Das',
    vehicleNumber: 'WB-02-AK-4192 (Yellow Taxi)',
    pickup,
    drop,
    fare: fareEstimate || (ac ? 220 : 180),
    etaMinutes: 4,
    isDemo: true,
  };
}
