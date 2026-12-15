/* eslint-disable @typescript-eslint/no-require-imports */
const appConfig = require('../../app.config.js');

describe('app.config.js', () => {
  it('delays AdMob measurement init until consent is resolved', () => {
    const { plugins } = appConfig({ config: {} });
    const admob = plugins.find(
      (p: unknown) => Array.isArray(p) && p[0] === 'react-native-google-mobile-ads',
    );

    expect(admob).toBeDefined();
    expect(admob[1].delayAppMeasurementInit).toBe(true);
  });
});
