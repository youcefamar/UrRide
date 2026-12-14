import { DriverStore, LocationStore, MarkerData } from "@/types/type";
import { create } from "zustand";

export const useLocationStore = create<LocationStore>((set) => ({
    userAddress: null,
    userLatitude: null,
    userLongitude: null,
    destinationAddress: null,
    destinationLatitude: null,
    destinationLongitude: null,
    setUserLocation: ({ 
        latitude, longitude, address 
    }: { 
            latitude : number, longitude : number, address : string 
        }) => {
            useDriverStore.setState({ drivers: [], selectedDriver: null });
            set(() => ({
                userLatitude: latitude,
                userLongitude: longitude,
                userAddress: address,
            }));
    }, 
        setDestinationLocation: ({ 
            latitude, longitude, address 
        }: { 
                latitude : number, longitude : number, address : string 
            }) => {
                useDriverStore.setState({ drivers: [], selectedDriver: null });
                set(() => ({
                    destinationLatitude: latitude,
                    destinationLongitude: longitude,
                    destinationAddress: address,
                }));
        }, 
        clearDestinationLocation: () => {
            useDriverStore.setState({ drivers: [], selectedDriver: null });
            set(() => ({
                destinationLatitude: null,
                destinationLongitude: null,
                destinationAddress: null,
            }));
        },
}));

export const useDriverStore = create<DriverStore>((set) => ({
    drivers: [] as MarkerData[],
    selectedDriver: null,
    setSelectedDriver: (driverId: number) => 
        set(() => ({ selectedDriver : driverId })),
    setDrivers: (drivers: MarkerData[]) => set(() => ({ drivers: drivers })),
    clearSelectedDriver: () => set (() => ({ selectedDriver: null }))

}))