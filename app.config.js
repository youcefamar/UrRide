// Keep Expo Go and local web builds usable without native push credentials.
module.exports = ({ config }) => {
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON;
  const bundleIdentifier = process.env.IOS_BUNDLE_IDENTIFIER;
  return {
    ...config,
    android: {
      ...config.android,
      ...(googleServicesFile && { googleServicesFile }),
    },
    ios: {
      ...config.ios,
      ...(bundleIdentifier && { bundleIdentifier }),
    },
  };
};
