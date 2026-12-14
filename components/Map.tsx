import { icons } from "@/constants";
import { useFetch } from "@/lib/fetch";
import { calculateDriverTimes, calculateRegion, generateMarkersFromData } from "@/lib/map";
import { useDriverStore, useLocationStore } from "@/store";
import { Driver, MarkerData } from "@/types/type";
import { useEffect, useState } from "react";
import { ActivityIndicator, Platform, Text, View } from "react-native";
import { useNightMode } from "@/lib/theme";
import MapView, { Marker, PROVIDER_DEFAULT } from "react-native-maps";
import MapViewDirections from "react-native-maps-directions";


const Map = ({ mapRef }: { mapRef?: React.Ref<MapView> }) => {
    const night = useNightMode();
    const { data: drivers, loading, error } = useFetch<Driver[]>("/(api)/driver")
     const { 
        userLongitude, 
        userLatitude, 
        destinationLongitude, 
        destinationLatitude, 
        } = useLocationStore();
        const { selectedDriver, setDrivers } = useDriverStore();
        const [ markers, setMarkers ] = useState<MarkerData[]>([])

    const region = calculateRegion({
        userLatitude,
        userLongitude,
        destinationLatitude,
        destinationLongitude,
    });

    useEffect(() => {
        
        if(Array.isArray(drivers)) {
            if( !userLatitude || !userLongitude ) return;

            const newMarkers = generateMarkersFromData({
                data: drivers,
                userLatitude,
                userLongitude,
            });

            setMarkers(newMarkers)
        }
    }, [drivers, userLatitude, userLongitude]) 

    useEffect (() => {
        if (markers.length > 0 && destinationLatitude  && destinationLongitude ) 
            {
            calculateDriverTimes({
                markers, 
                userLatitude,
                userLongitude,
                destinationLatitude,
                destinationLongitude
            }).then((driver) => {
                setDrivers(driver as MarkerData[]);
            });
        }
    }, [markers, destinationLatitude, destinationLongitude]);

    if (loading || userLatitude == null || userLongitude == null){
        return (
            <View className="flex justify-between items-center w-full" >
                <ActivityIndicator size="small" color="#0BA762" />
            </View>
            )
        }

        if(error) {
            return (
            <View className="flex justify-between items-center w-full" >
                <Text className="dark:text-white">Error: {error}</Text>
            </View>
            )
        }

    return (
    <MapView
        provider={PROVIDER_DEFAULT}
        ref={mapRef}
        style={{ width: "100%", height: "100%" }}
        tintColor={night ? "#55DEAA" : "#07835C"}
        mapType={Platform.OS === "ios" && !night ? "mutedStandard" : "standard"}
        showsMyLocationButton={!mapRef}
        initialRegion={region}
        showsUserLocation={true}
        userInterfaceStyle={night ? "dark" : "light"}
    >
        {markers.map((marker) => (
            <Marker 
                key={marker.id}
                coordinate={{
                    latitude: marker.latitude,
                    longitude: marker.longitude,
                }}
                title={marker.title}
                image={
                    selectedDriver === marker.id ? icons.selectedMarker : icons.marker
                }
            />
        ))}

        {destinationLatitude && destinationLongitude && (
            <>
            <Marker 
                key="destination"
                coordinate={{
                    latitude: destinationLatitude,
                    longitude: destinationLongitude
                }}
                title="Destination"
                image={icons.pin}
                />

                <MapViewDirections 
                    origin={{
                        latitude: userLatitude!,
                        longitude: userLongitude!,
                    }}
                    destination={{
                        latitude: destinationLatitude,
                        longitude: destinationLongitude
                    }}
                    apikey={process.env.EXPO_PUBLIC_GOOGLE_API_KEY || ""}
                    strokeColor="#0286ff"
                    strokeWidth={3}
                />
            </>
        )}
    </MapView>
    )
}

export default Map;
