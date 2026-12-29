// The test helper that apps copy (eve/sample/todo/app/lib/gwt.mjs): a field that is undefined counts as
// not there, because saving an event drops it. Null and wrong values still differ.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const helper = new URL("../../sample/todo/app/lib/gwt.mjs", import.meta.url).href;

// Run one scenario in its own process, and say whether it passed.
function passes(scenario) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "eve-gwt-"));
  try {
    const file = path.join(dir, "spec.mjs");
    fs.writeFileSync(file, `import { command, view } from ${JSON.stringify(helper)};\n${scenario}\n`);
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT; delete env.EVE_BUILT_DIR;
    const run = spawnSync(process.execPath, [file], { env, encoding: "utf8" });
    assert.match(run.stdout, /tests 1\b/, "the scenario didn't run: " + run.stderr);
    return run.status === 0;
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
const adds = (returned, expected) => passes(`command("AddTodo", () => ({ events: [{ type: "TodoAdded", data: ${returned} }] }))
  .scenario("Adds a todo").given([]).when({}).then([{ type: "TodoAdded", data: ${expected} }]);`);
const shows = (returned, expected) => passes(`view("TodoList", () => (${returned})).scenario("Shows it").given([]).shows(${expected});`);

test("an optional field left undefined doesn't fail an event", () => {
  assert.equal(adds(`{ title: "Buy milk", due: undefined }`, `{ title: "Buy milk" }`), true);
  assert.equal(adds(`{ todo: { title: "Buy milk", due: undefined } }`, `{ todo: { title: "Buy milk" } }`), true);
});
test("null, a wrong value, a missing or an extra field still fail an event", () => {
  assert.equal(adds(`{ title: "Buy milk", due: null }`, `{ title: "Buy milk" }`), false);
  assert.equal(adds(`{ title: "Buy tea" }`, `{ title: "Buy milk" }`), false);
  assert.equal(adds(`{ title: undefined }`, `{ title: "Buy milk" }`), false);
  assert.equal(adds(`{ title: "Buy milk", due: "today" }`, `{ title: "Buy milk" }`), false);
});
test("a view is compared the same way", () => {
  assert.equal(shows(`[{ title: "Buy milk", due: undefined }]`, `[{ title: "Buy milk" }]`), true);
  assert.equal(shows(`[{ title: "Buy milk" }, undefined]`, `[{ title: "Buy milk" }]`), false);
});
