module.exports = {
  preset: 'react-native',
  setupFiles: ['<rootDir>/jest.setup.js'],
  // These packages ship untranspiled ESM and must go through Babel.
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-navigation|react-native-vector-icons|react-native-safe-area-context|react-native-screens|react-native-maps|react-native-image-picker|react-native-geolocation-service)/)',
  ],
  testPathIgnorePatterns: ['/node_modules/', '/web-build/'],
};
