require("./load-env");
const { spawn } = require("node:child_process");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const commands = [
  ["menu API", path.join(__dirname, "index.js")],
  ["React app", path.join(root, "node_modules", "react-scripts", "scripts", "start.js")],
];
const children = commands.map(([name, script]) => {
  const child = spawn(process.execPath, [script], {
    cwd: root,
    env: process.env,
    stdio: "inherit",
  });
  child.on("error", (error) => console.error(`${name} failed to start:`, error.message));
  child.on("exit", (code, signal) => {
    if (!shuttingDown) {
      console.error(`${name} stopped${signal ? ` (${signal})` : ` with exit code ${code}`}.`);
      shutdown(code || 1);
    }
  });
  return child;
});

let shuttingDown = false;
function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) child.kill();
  }
  process.exitCode = code;
}

process.on("SIGINT", () => shutdown());
process.on("SIGTERM", () => shutdown());
console.log("Starting the menu API and React app. Open http://localhost:3000.");
