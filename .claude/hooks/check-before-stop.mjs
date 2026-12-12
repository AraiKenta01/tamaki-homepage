// Stop: 作業ツリーに変更があれば `npm run check` を実行し、失敗したら終了させずにエラーを返す。
// 直したあとの2回目のStop（stop_hook_active）では止めない。直せないエラーで無限に回るのを避けるため。
import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

let input = "";
for await (const chunk of process.stdin) input += chunk;
const { stop_hook_active: alreadyRetried } = JSON.parse(input || "{}");

const cwd = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const run = (cmd) => execSync(cmd, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

if (run("git status --porcelain").trim() === "") process.exit(0);

try {
  if (!existsSync(join(cwd, "worker-configuration.d.ts"))) run("npx --no-install wrangler types");
  run("npm run --silent check");
} catch (error) {
  const output = `${error.stdout ?? ""}${error.stderr ?? ""}`.slice(-6000);
  if (alreadyRetried) {
    console.log(JSON.stringify({ systemMessage: "npm run check がまだ失敗しています。" }));
    process.exit(0);
  }
  process.stderr.write(`npm run check が失敗しました。直してから終えてください。\n\n${output}`);
  process.exit(2);
}
