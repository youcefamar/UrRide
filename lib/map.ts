import type { Driver, MarkerData } from "@/types/type";

const directionsAPI = process.env.EXPO_PUBLIC_GOOGLE_API_KEY;

export const generateMarkersFromData = ({
  data,
  userLatitude,
  userLongitude,
}: {
  data: Driver[];
  userLatitude: number;
  userLongitude: number;
}): MarkerData[] => {
  return data.map((driver) => {
    const latOffset = (Math.random() - 0.5) * 0.01; // Random offset between -0.005 and 0.005
    const lngOffset = (Math.random() - 0.5) * 0.01; // Random offset between -0.005 and 0.005

    return {
      latitude: userLatitude + latOffset,
      longitude: userLongitude + lngOffset,
      title: `${driver.first_name} ${driver.last_name}`,
      ...driver,
      id: (driver as any).id ?? driver.driver_id,
    };
  });
};

export const calculateRegion = ({
  userLatitude,
  userLongitude,
  destinationLatitude,
  destinationLongitude,
}: {
  userLatitude: number | null;
  userLongitude: number | null;
  destinationLatitude?: number | null;
  destinationLongitude?: number | null;
}) => {
  if (userLatitude == null || userLongitude == null) {
    return {
      latitude: 37.78825,
      longitude: -122.4324,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    };
  }

  if (destinationLatitude == null || destinationLongitude == null) {
    return {
      latitude: userLatitude,
      longitude: userLongitude,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    };
  }

  const minLat = Math.min(userLatitude, destinationLatitude);
  const maxLat = Math.max(userLatitude, destinationLatitude);
  const minLng = Math.min(userLongitude, destinationLongitude);
  const maxLng = Math.max(userLongitude, destinationLongitude);

  const latitudeDelta = (maxLat - minLat) * 1.3; // Adding some padding
  const longitudeDelta = (maxLng - minLng) * 1.3; // Adding some padding

  const latitude = (userLatitude + destinationLatitude) / 2;
  const longitude = (userLongitude + destinationLongitude) / 2;

  return {
    latitude,
    longitude,
    latitudeDelta,
    longitudeDelta,
  };
};

async function durationSeconds(
  origin: string,
  destination: string,
  signal?: AbortSignal,
) {
  if (!directionsAPI) throw new Error("Directions key unavailable");
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal?.aborted) cancel();
  signal?.addEventListener("abort", cancel);
  const timer = setTimeout(cancel, 12000);
  try {
    const response = await fetch(
      `https://maps.googleapis.com/maps/api/directions/json?origin=${origin}&destination=${destination}&key=${directionsAPI}`,
      { signal: controller.signal },
    );
    if (!response.ok) throw new Error("Directions request failed");
    const data = await response.json();
    const seconds = data?.routes?.[0]?.legs?.[0]?.duration?.value;
    if (data?.status !== "OK" || !Number.isFinite(seconds) || seconds <= 0) {
      throw new Error("No valid route duration");
    }
    return seconds as number;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
}

export async function calculateDriverTimes({
  markers,
  userLatitude,
  userLongitude,
  destinationLatitude,
  destinationLongitude,
  signal,
}: {
  markers: MarkerData[];
  userLatitude: number;
  userLongitude: number;
  destinationLatitude: number;
  destinationLongitude: number;
  signal?: AbortSignal;
}): Promise<MarkerData[]> {
  const pickup = [userLatitude, userLongitude].join(",");
  const destination = [destinationLatitude, destinationLongitude].join(",");
  const trip = await durationSeconds(pickup, destination, signal);
  const results = await Promise.allSettled(
    markers.map(async (marker) => {
      const approach = await durationSeconds(
        [marker.latitude, marker.longitude].join(","),
        pickup,
        signal,
      );
      const time = (approach + trip) / 60;
      if (!Number.isFinite(time)) throw new Error("Invalid travel time");
      return { ...marker, time, price: (time * 0.5).toFixed(2) };
    }),
  );
  return results.flatMap((result) =>
    result.status === "fulfilled" ? [result.value] : [],
  );
}

export function hasFare(driver?: MarkerData) {
  return (
    !!driver &&
    Number.isFinite(driver.time) &&
    Number(driver.time) > 0 &&
    Number.isFinite(Number(driver.price)) &&
    Number(driver.price) > 0
  );
}
