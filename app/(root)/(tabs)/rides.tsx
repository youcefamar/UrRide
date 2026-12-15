import { watchTrips } from "@/lib/trip";
import { Text } from "@/components/Text";
import { usePassenger } from "@/lib/demo";
import { useT } from "@/lib/language";

import { ActivityIndicator, FlatList, Image, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import RideCard from "@/components/RideCard";
import { images } from "@/constants";
import { useFetch } from "@/lib/fetch";
import { Ride } from "@/types/type";

const Rides = () => {
  const t = useT();
  const user = usePassenger();

  const {
    data: recentRides,
    loading,
    error,
    refetch,
  } = useFetch<Ride[]>(user?.id ? `/(api)/ride/${user.id}` : null, watchTrips);

  return (
    <SafeAreaView className="flex-1 bg-white dark:bg-night-page">
      <FlatList
        data={recentRides ?? []}
        renderItem={({ item }) => <RideCard ride={item} />}
        keyExtractor={(item, index) =>
          (item as any)?.ride_id?.toString() ?? index.toString()
        }
        className="px-5"
        keyboardShouldPersistTaps="handled"
        refreshing={loading}
        onRefresh={refetch}
        contentContainerStyle={{
          paddingBottom: 100,
        }}
        ListEmptyComponent={() => (
          <View className="flex flex-col items-center justify-center">
            {!loading ? (
              <>
                <Image
                  source={images.noResult}
                  style={{ width: 100, height: 100 }}
                  alt={t.empty}
                  resizeMode="contain"
                />
                <Text className="text-sm dark:text-white">
                  {error ? t.historyError : t.empty}
                </Text>
              </>
            ) : (
              <ActivityIndicator size="small" color="#0BA762" />
            )}
          </View>
        )}
        ListHeaderComponent={
          <>
            <Text className="text-2xl font-JakartaBold my-5 dark:text-white">
              {t.all}
            </Text>
          </>
        }
      />
    </SafeAreaView>
  );
};

export default Rides;
