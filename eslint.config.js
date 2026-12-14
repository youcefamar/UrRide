const expo = require("eslint-config-expo/flat");
const prettier = require("eslint-config-prettier");

module.exports = [
  ...expo,
  prettier,
  {
    plugins: { prettier: require("eslint-plugin-prettier") },
    rules: { "prettier/prettier": "error" },
  },
  { ignores: [".expo/**", "dist/**"] },
];
