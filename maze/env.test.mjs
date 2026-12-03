import assert from "node:assert/strict";
import test from "node:test";
import { grade, reset, shortestPath, verify, withChoices } from "./env.mjs";

test("cùng seed tạo cùng bản đồ và lời giải tham chiếu đi được", () => {
  for (let seed = 1; seed <= 100; seed++) {
    const task = reset(seed);
    assert.deepEqual(reset(seed), task);
    assert.equal(verify(task, shortestPath(task)).status, "PASS");
  }
});

test("đường có đích đúng nếu bỏ qua tường bị chặn ở bước 2", () => {
  const task = reset(1);
  assert.deepEqual(verify(task, "RRRR"), {
    status: "FAIL", reason: "wall", step: 2, blocked: [1, 2], trace: [[1, 0], [1, 1]],
  });
});

test("loại bước ra biên, đường dở dang, quá dài và đầu ra sai định dạng", () => {
  const task = reset(1);
  for (const [output, reason] of [
    ["L", "outside"], ["DR", "unfinished"], ["R".repeat(21), "limit"], ["Answer: DRRRUR", "format"],
  ]) {
    const result = verify(task, output);
    assert.equal(result.status, "FAIL");
    assert.equal(result.reason, reason);
  }
});

test("mỗi mê cung trắc nghiệm có đúng một đường hợp lệ", () => {
  for (let seed = 1; seed <= 100; seed++) {
    const task = withChoices(reset(seed));
    const scores = Object.keys(task.choices).map((choice) => grade(task, JSON.stringify({ choice })));
    assert.equal(scores.length, 3);
    assert.equal(scores.filter(({ status }) => status === "PASS").length, 1);
    assert.equal(grade(task, '{"choice":"Z"}').reason, "choice_format");
  }
});
