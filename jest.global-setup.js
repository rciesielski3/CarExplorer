// Runs once before the workers start. See __tests__/scripts/gitEnvIsolation.test.ts.
const REPO_LOCATION_VARS = [
  "GIT_DIR",
  "GIT_WORK_TREE",
  "GIT_INDEX_FILE",
  "GIT_COMMON_DIR",
  "GIT_OBJECT_DIRECTORY",
  "GIT_ALTERNATE_OBJECT_DIRECTORIES",
  "GIT_PREFIX",
  "GIT_NAMESPACE",
];

module.exports = async () => {
  for (const name of REPO_LOCATION_VARS) delete process.env[name];
};
