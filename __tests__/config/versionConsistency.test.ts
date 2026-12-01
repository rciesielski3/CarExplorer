import path from "path";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { readVersions } = require("../../scripts/version/read.js");

const ROOT = path.resolve(__dirname, "../..");

describe("real repo version consistency", () => {
  const v = readVersions(ROOT);

  it("every version name equals package.json", () => {
    expect({
      lockVersion: v.lockVersion,
      lockRoot: v.lockRoot,
      gradleName: v.gradleName,
      appVersion: v.appVersion,
    }).toEqual({
      lockVersion: v.packageJson,
      lockRoot: v.packageJson,
      gradleName: v.packageJson,
      appVersion: v.packageJson,
    });
  });

  it("gradle versionCode equals app.json versionCode", () => {
    expect(v.gradleCode).toBe(v.appCode);
  });
});
