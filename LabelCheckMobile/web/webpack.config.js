// Web build of the React Native app (react-native-web).
//   npm run web        → dev server on http://localhost:8080
//   npm run build:web  → static site in web-build/
//
// Build-time environment variables:
//   API_URL        API server base URL (default: the hosted demo server)
//   DEMO_MODE      "true" shows one-tap demo sign-in buttons
//   DEMO_PASSWORD  password of the public demo accounts
//   REPO_URL       link shown on the desktop showcase page
const path = require('path');
const webpack = require('webpack');
const HtmlWebpackPlugin = require('html-webpack-plugin');

const root = path.resolve(__dirname, '..');

// Render passes the API service's bare host name (e.g. "labelcheck-server.onrender.com").
const apiUrl = (() => {
  const value = (process.env.API_URL || '').trim().replace(/\/+$/, '');
  if (!value) return '';
  return /^https?:\/\//.test(value) ? value : `https://${value}`;
})();

// Packages that ship untranspiled JSX/TypeScript/Flow and must go through Babel.
const compileModules = [
  'react-native-vector-icons',
  'react-native-safe-area-context',
  'react-native-screens',
  'react-native-web',
  '@react-navigation',
  '@react-native-async-storage',
  '@react-native/assets-registry',
];

module.exports = (_env, argv) => {
  const isProd = argv.mode === 'production';
  return {
    mode: isProd ? 'production' : 'development',
    entry: path.join(__dirname, 'index.web.js'),
    output: {
      path: path.join(root, 'web-build'),
      filename: isProd
        ? 'static/js/[name].[contenthash:8].js'
        : 'static/js/[name].js',
      publicPath: '/',
      clean: true,
    },
    devtool: isProd ? false : 'eval-cheap-module-source-map',
    resolve: {
      extensions: [
        '.web.tsx',
        '.web.ts',
        '.web.js',
        '.tsx',
        '.ts',
        '.js',
        '.json',
      ],
      alias: { 'react-native$': 'react-native-web' },
    },
    module: {
      rules: [
        // Some packages are marked strict ESM ("type": "module") but still use extensionless
        // imports and require(); treat them as regular modules.
        { test: /\.m?js$/, resolve: { fullySpecified: false } },
        {
          test: /\.js$/,
          include: path.join(root, 'node_modules'),
          type: 'javascript/auto',
        },
        {
          test: /\.[jt]sx?$/,
          include: [
            path.join(root, 'App.tsx'),
            path.join(root, 'ScanScreen.tsx'),
            path.join(root, 'src'),
            __dirname,
            ...compileModules.map(name =>
              path.join(root, 'node_modules', name),
            ),
          ],
          use: {
            loader: 'babel-loader',
            options: {
              cacheDirectory: true,
              babelrc: false,
              configFile: false,
              sourceType: 'unambiguous',
              // Keep ES modules for webpack (mixing in CommonJS breaks "exports" at runtime).
              presets: [
                [
                  'module:@react-native/babel-preset',
                  { disableImportExportTransform: true },
                ],
              ],
              plugins: ['react-native-web'],
            },
          },
        },
        { test: /\.css$/, use: ['style-loader', 'css-loader'] },
        {
          test: /\.(png|jpe?g|gif|svg)$/i,
          type: 'asset/resource',
          generator: { filename: 'static/media/[name].[hash:8][ext]' },
        },
        {
          test: /\.ttf$/,
          type: 'asset/resource',
          generator: { filename: 'static/fonts/[name].[hash:8][ext]' },
        },
      ],
    },
    plugins: [
      new HtmlWebpackPlugin({
        template: path.join(__dirname, 'index.html'),
        favicon: path.join(root, 'assets', 'mobile_app.png'),
      }),
      new webpack.DefinePlugin({
        __DEV__: JSON.stringify(!isProd),
        'process.env.NODE_ENV': JSON.stringify(
          isProd ? 'production' : 'development',
        ),
        'process.env.API_URL': JSON.stringify(apiUrl),
        'process.env.DEMO_MODE': JSON.stringify(process.env.DEMO_MODE || ''),
        'process.env.DEMO_PASSWORD': JSON.stringify(
          process.env.DEMO_PASSWORD || '',
        ),
        'process.env.REPO_URL': JSON.stringify(
          process.env.REPO_URL || 'https://github.com/johnsimmonay/ThesisFinal',
        ),
      }),
    ],
    devServer: {
      port: 8080,
      historyApiFallback: true,
      hot: true,
    },
    performance: { hints: false },
  };
};
