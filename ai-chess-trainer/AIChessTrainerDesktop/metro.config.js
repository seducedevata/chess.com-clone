const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');

/**
 * Metro configuration
 * https://facebook.github.io/metro/docs/configuration
 */
const config = {
  server: {
    port: 8083, // Use port 8083 to avoid conflict with backend on 8081
  },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
