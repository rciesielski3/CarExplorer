// Git hooks export GIT_DIR, GIT_INDEX_FILE, ... If they leak into tests, the `git init`/`commit`/`tag`
// calls that target temp dirs act on the real repo instead (junk commits, tags, core.bare=true).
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

describe("test environment", () => {
  it.each(REPO_LOCATION_VARS)("does not expose %s to tests", (name) => {
    expect(process.env[name]).toBeUndefined();
  });
});
