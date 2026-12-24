/**
 * Deterministic delivery estimator. This is an estimate built from
 * the restaurant and saved delivery coordinates, not a real delivery
 * partner ETA. Assumptions:
 * - Travel speed: 25 km/h average city speed.
 * - Preparation time: the longest prep_minutes among the dishes.
 * - Handling buffer: 10 minutes for packing and handover.
 */
export const ASSUMED_TRAVEL_SPEED_KMH = 25;
export const DELIVERY_BUFFER_MINUTES = 10;

const EARTH_RADIUS_KM = 6371;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
}

export interface DeliveryEstimate {
  distanceKm: number;
  prepMinutes: number;
  travelMinutes: number;
  bufferMinutes: number;
  totalMinutes: number;
  estimatedAt: Date;
}

export function estimateDelivery(args: {
  restaurantLat: number;
  restaurantLng: number;
  deliveryLat: number;
  deliveryLng: number;
  prepMinutes: number;
  now?: Date;
}): DeliveryEstimate {
  const distanceKm =
    Math.round(
      haversineKm(
        args.restaurantLat,
        args.restaurantLng,
        args.deliveryLat,
        args.deliveryLng,
      ) * 100,
    ) / 100;
  const travelMinutes = Math.ceil(
    (distanceKm / ASSUMED_TRAVEL_SPEED_KMH) * 60,
  );
  const totalMinutes = args.prepMinutes + travelMinutes + DELIVERY_BUFFER_MINUTES;
  const now = args.now ?? new Date();
  return {
    distanceKm,
    prepMinutes: args.prepMinutes,
    travelMinutes,
    bufferMinutes: DELIVERY_BUFFER_MINUTES,
    totalMinutes,
    estimatedAt: new Date(now.getTime() + totalMinutes * 60_000),
  };
}
