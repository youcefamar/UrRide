export const rideText = {
  choose: "Choose a driver",
  loading: "Checking fares and pickup times…",
  unavailable: "No fares available",
  retryHint:
    "We couldn't calculate a route. Try again or change your pickup or destination.",
  retry: "Try again",
  review: "Review ride",
  confirm: "Confirm ride",
  sending: "Requesting ride…",
  cash: "Cash at drop-off",
  cashDue: "Cash due",
  cashPaid: "Cash received",
  requested: "Ride requested",
  instructions: (fare: string) => `Pay the driver ${fare} in cash at drop-off.`,
  pickup: (minutes: number) => `${minutes} min to pickup`,
  seats: (n: number) => `${n} seats`,
  trip: "Your trip",
  fare: "Fare",
  previous: "Previous fare unavailable",
  expired:
    "This quote expired or the driver is unavailable. Review the updated fare before confirming.",
  refresh: "Review route",
  failed:
    "We couldn't confirm the request. Retry this booking or check your ride history.",
};
