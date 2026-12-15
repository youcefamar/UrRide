export const stages = [
  "requested",
  "accepted",
  "arriving",
  "arrived",
  "inProgress",
  "completed",
] as const;
export const reasons = ["plansChanged", "pickupWrong", "waitTooLong"] as const;
export const systemReasons = ["timeout", "noDriver"] as const;
export const isActive = (s: string | null) =>
  stages.slice(0, -1).some((stage) => stage === s);
export const canCancel = (s: string | null) =>
  isActive(s) && s !== "inProgress";
export function nextStage(s: string | null) {
  return isActive(s) ? stages[stages.findIndex((x) => x === s) + 1] : undefined;
}
export function tripLabel(s: string | null, reason?: string | null) {
  return s === "cancelled"
    ? ([...reasons, ...systemReasons].find((r) => r === reason) ?? "cancelled")
    : stages.find((x) => x === s);
}
export function transition(
  current: string | null,
  body: { expected?: string; next?: string; reason?: string },
  simulate: boolean,
) {
  if (!isActive(current) || current !== body.expected) return null;
  if (
    body.next === "cancelled" &&
    canCancel(current) &&
    reasons.some((r) => r === body.reason)
  )
    return {
      ride_status: "cancelled",
      cancellation_reason: body.reason!,
      payment_status: "void",
      cancelled_by: "rider",
    };
  if (!simulate) return null;
  if (
    current === "requested" &&
    body.next === "cancelled" &&
    body.reason === "noDriver"
  )
    return {
      ride_status: "cancelled",
      cancellation_reason: "noDriver",
      payment_status: "void",
      cancelled_by: "system",
    };
  if (body.next !== nextStage(current)) return null;
  return {
    ride_status: body.next!,
    cancellation_reason: null,
    payment_status: "due",
    cancelled_by: null,
  };
}

export const watchTrips = (
  rides: { ride_status: string | null; payment_status?: string }[],
) =>
  rides.some(
    (r) =>
      isActive(r.ride_status) ||
      (r.ride_status === "completed" && r.payment_status === "due"),
  );
