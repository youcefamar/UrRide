import type { Ride } from "@/types/type";

export function hasReceipt(ride: Ride) {
  return (
    ride.ride_status === "completed" &&
    ride.payment_method === "cash" &&
    (ride.payment_status === "due" || ride.payment_status === "paid") &&
    ride.fare_dzd != null &&
    ride.fare_dzd > 0
  );
}
export function validRating(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 5
  );
}
