import { rideText as en } from "@/constants/en";
import { Image, Text, View } from "react-native";

import { icons } from "@/constants";
import { formatDate, formatTime, formatDzd } from "@/lib/utils";
import { Ride } from "@/types/type";

const RideCard = ({ ride }: { ride: Ride }) => {
  return (
    <View className="flex flex-row items-center justify-center bg-white dark:bg-night-surface rounded-lg shadow-sm shadow-neutral-300 dark:shadow-black mb-3">
      <View className="flex flex-col items-start justify-center p-3">
        <View className="flex flex-row items-center justify-between">
          <Image
            source={{
              uri: `https://maps.geoapify.com/v1/staticmap?style=osm-bright&width=600&height=400&center=lonlat:${ride.destination_longitude},${ride.destination_latitude}&zoom=14&apiKey=${process.env.EXPO_PUBLIC_GEOAPIFY_API_KEY}`,
            }}
            className="w-[80px] h-[90px] rounded-lg"
          />

          <View className="flex flex-col mx-5 gap-y-5 flex-1">
            <View className="flex flex-row items-center gap-x-2">
              <Image source={icons.to} className="w-5 h-5" />
              <Text
                className="text-md font-JakartaMedium dark:text-white"
                numberOfLines={1}
              >
                {ride.origin_address}
              </Text>
            </View>

            <View className="flex flex-row items-center gap-x-2">
              <Image source={icons.point} className="w-5 h-5" />
              <Text
                className="text-md font-JakartaMedium dark:text-white"
                numberOfLines={1}
              >
                {ride.destination_address}
              </Text>
            </View>
          </View>
        </View>

        <View className="flex flex-col w-full mt-5 bg-general-500 dark:bg-night-page rounded-lg p-3 items-start justify-center">
          <View className="flex flex-row items-center w-full justify-between mb-5">
            <Text className="text-md font-JakartaMedium text-gray-500 dark:text-night-muted">
              Date & Time
            </Text>
            <Text
              className="text-md font-JakartaBold dark:text-white"
              numberOfLines={1}
            >
              {formatDate(ride.created_at)}, {formatTime(ride.ride_time)}
            </Text>
          </View>

          <View className="flex flex-row items-center w-full justify-between mb-5">
            <Text className="text-md font-JakartaMedium text-gray-500 dark:text-night-muted">
              Driver
            </Text>
            <Text className="text-md font-JakartaBold dark:text-white">
              {ride.driver?.first_name} {ride.driver?.last_name}
            </Text>
          </View>

          <View className="flex flex-row items-center w-full justify-between mb-5">
            <Text className="text-md font-JakartaMedium text-gray-500 dark:text-night-muted">
              Car Seats
            </Text>
            <Text className="text-md font-JakartaBold dark:text-white">
              {ride.driver?.car_seats}
            </Text>
          </View>

          <View className="flex flex-row items-center w-full justify-between mb-5">
            <Text className="text-md font-JakartaMedium text-gray-500 dark:text-night-muted">
              {en.fare}
            </Text>
            <Text className="text-md font-JakartaBold text-[#0CC25F]">
              {ride.fare_dzd == null ? en.previous : formatDzd(ride.fare_dzd)}
            </Text>
          </View>

          <View className="flex flex-row items-center w-full justify-between">
            <Text className="text-md font-JakartaMedium text-gray-500 dark:text-night-muted">
              {ride.ride_status === "requested" ? en.requested : "Payment"}
            </Text>
            <Text className="font-JakartaBold text-emerald-700 dark:text-emerald-300">
              {ride.payment_method === "cash"
                ? ride.payment_status === "due"
                  ? en.cashDue
                  : en.cashPaid
                : ride.payment_status}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
};

export default RideCard;
