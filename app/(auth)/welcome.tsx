import { router } from "expo-router";
import { Image, ScrollView, useWindowDimensions, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRef, useState } from "react";
import { onboarding } from "@/constants";
import CustomButton from "@/components/CustomButton";

const Onboarding = ()  => {
    const swiperRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
    const { width } = useWindowDimensions();
    const [activeIndex, setActiveIndex] = useState(0);
    const isLastSlide = activeIndex === onboarding.length - 1;
    return(
        <SafeAreaView className="flex h-full items-center justify-between bg-white dark:bg-night-page">
            <TouchableOpacity
            onPress={() => {
                router.replace("/(auth)/sign-up");
            }}
            className="w-full flex justify-end items-end p-5"
            >
                <Text className="text-black text-md font-JakartaBold dark:text-white">Skip</Text>
            </TouchableOpacity>
            <ScrollView
                ref={swiperRef}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onMomentumScrollEnd={({ nativeEvent }) =>
                    setActiveIndex(Math.round(nativeEvent.contentOffset.x / width))
                }
            >
                {onboarding.map((item) => (
                    <View key={item.id} style={{ width }} className="flex items-center justify-center p-5">
                        <Image 
                        source={item.image}
                        className="w-full h-[300px]"
                        resizeMode="contain"
                        />
                    <View className="flex flex-row items-center justify-center w-full mt-10">
                        <Text className="text-black text-3xl font-bold mx-10 text-center dark:text-white">{item.title}</Text>
                    </View>
                    <Text className="text-lg font-JakartaSemiBold text-center text-[#858585] mx-10 mt-3 dark:text-night-muted">{item.description}</Text>
                    </View>
                ))}
            </ScrollView>
            <View className="flex-row">
                {onboarding.map((item, index) => (
                    <View key={item.id} className="w-8 h-1 mx-1 rounded-full"
                        style={{ backgroundColor: index === activeIndex ? "#0286FF" : "#E2E8F0" }} />
                ))}
            </View>

            <CustomButton 
            title={isLastSlide ? "Get Started" : "Next"}
            onPress={()=> isLastSlide 
                ? router.replace('/(auth)/sign-up') 
                : swiperRef.current?.scrollTo({ x: width * (activeIndex + 1) })}
            className="w-11/12 mt-10" 
            />
        </SafeAreaView>
    );
};

export default Onboarding;
