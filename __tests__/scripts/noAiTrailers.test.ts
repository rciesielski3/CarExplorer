import { spawnSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";

const script = path.resolve(__dirname, "../../.husky/no-ai-trailers.sh");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "noai-"));
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

const run = (message: string) => {
  const file = path.join(dir, "COMMIT_EDITMSG");
  fs.writeFileSync(file, message);
  return spawnSync("sh", [script, file], { encoding: "utf8" });
};

describe("no-ai-trailers.sh", () => {
  it.each([
    ["Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"],
    ["co-authored-by: ChatGPT <x@openai.com>"],
    ["Assisted-By: Copilot"],
    ["Co-authored-by: AI <ai@example.com>"],
    ["Generated with Claude Code"],
    ["Claude-Session: abc123"],
    ["🤖 Generated with something"],
    ["Co-authored-by : Claude <a@b.c>"],
    ["Co-authored-by: Devin <devin@example.com>"],
    ["Generated with AI"],
    ["Written using Claude Code"],
    ["Created by [Cursor](https://cursor.com)"],
  ])("rejects %s", (trailer) => {
    const r = run(`feat: add thing\n\nbody\n\n${trailer}\n`);
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/no-ai-trailers: rejected/);
  });

  it.each([
    ["feat: add thing\n"],
    ["fix: handle claim of ownership\n\nSigned-off-by: Dev <dev@example.com>\n"],
    ["Co-authored-by: Real Person <person@example.com>\n"],
    ["chore: maintain the training dataset\n"],
    ["fix: cursor position written with cursor\n"],
    ["fix: tests made by opus\n"],
    ["feat: add thing\n\n# Generated with Claude\n# Co-authored-by: Claude\n"],
    [
      "feat: add thing\n\n# ------------------------ >8 ------------------------\n" +
        "diff --git a/x b/x\n+    [\"Generated with Claude Code\"],\n+Co-authored-by: Claude\n",
    ],
  ])("accepts %j", (message) => {
    expect(run(message).status).toBe(0);
  });

  it("fails loudly when the message file is missing", () => {
    const r = spawnSync("sh", [script, path.join(dir, "nope")], { encoding: "utf8" });
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/not found/);
  });
});
