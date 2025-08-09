const tsConfigPaths = require('tsconfig-paths');
const path = require('path');

// Load tsconfig.json
const baseUrl = path.join(__dirname);
const { paths } = require('./tsconfig.json').compilerOptions;

// Register paths
tsConfigPaths.register({
  baseUrl,
  paths
});