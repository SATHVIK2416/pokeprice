module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // Strip console.* from production bundles (LogCat/PII leak hardening).
    // Dev builds keep console for debugging.
    env: {
      production: {
        plugins: ['transform-remove-console'],
      },
    },
  };
};
