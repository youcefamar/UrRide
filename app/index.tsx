import { Redirect } from "expo-router";
import { useAuth } from '@clerk/expo'



const Page = () => {
    const { isSignedIn, isLoaded } = useAuth();
    if (!isLoaded) return null;

  if (isSignedIn) {
    return <Redirect href="/(root)/(tabs)/home" />;
  }

    return <Redirect href="/(auth)/welcome" />
};

export default Page;