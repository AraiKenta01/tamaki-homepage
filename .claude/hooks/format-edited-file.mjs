// PostToolUse(Edit|Write): Claudeが編集したファイルだけにPrettierをかける。
// 対象外の拡張子・.prettierignoreに載っているファイルはPrettier自身がスキップする。
import { execFileSync } from "node:child_process";

let input = "";
for await (const chunk of process.stdin) input += chunk;

const filePath = JSON.parse(input)?.tool_input?.file_path;
if (!filePath) process.exit(0);

try {
  execFileSync("npx", ["--no-install", "prettier", "--write", "--ignore-unknown", filePath], {
    cwd: process.env.CLAUDE_PROJECT_DIR,
    stdio: ["ignore", "ignore", "pipe"],
  });
} catch (error) {
  // 構文エラーなどで整形できないときは、Claudeに伝えるが作業は止めない。
  process.stderr.write(`prettier could not format ${filePath}:\n${error.stderr ?? error}`);
}
