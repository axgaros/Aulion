import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const codexHome = process.env.CODEX_HOME || join(homedir(), ".codex");
const env = { ...process.env, CODEX_HOME: codexHome };
const cwd = process.cwd();

function runCodex(args) {
  const result = spawnSync("codex", args, {
    cwd,
    env,
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
    windowsHide: true,
  });
  if (![0, 1].includes(result.status)) {
    throw new Error(`codex ${args.join(" ")} failed: ${result.stderr}`);
  }
  return result.stdout;
}

const doctor = JSON.parse(runCodex(["doctor", "--json", "--no-color"]));
const modelCatalog = JSON.parse(runCodex(["debug", "models"]));
const activeModels = modelCatalog.models
  .filter((model) => ["deepseek-flash", "deepseek-v4-pro"].includes(model.slug))
  .map((model) => ({
    slug: model.slug,
    displayName: model.display_name,
    defaultReasoning: model.default_reasoning_level,
    reasoningLevels: model.supported_reasoning_levels.map((item) => item.effort),
    inputModalities: model.input_modalities,
    multiAgentVersion: model.multi_agent_version,
    contextWindow: model.context_window,
  }));

const agentDirectory = join(cwd, ".codex", "agents");
const agentFiles = readdirSync(agentDirectory)
  .filter((name) => name.endsWith(".toml"))
  .sort();

const report = {
  codexVersion: doctor.codexVersion,
  cwd: doctor.checks["config.load"]?.details?.cwd,
  model: doctor.checks["config.load"]?.details?.model,
  provider: doctor.checks["config.load"]?.details?.["model provider"],
  providerReachability:
    doctor.checks["network.provider_reachability"]?.summary ?? "not reported",
  configWarnings:
    doctor.checks["config.load"]?.details?.["startup warning"] ?? null,
  activeModels,
  agentFiles,
};

process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);

if (report.model !== "deepseek-flash") {
  process.stderr.write(
    "Project config did not select deepseek-flash; verify project trust and active thread overrides.\n",
  );
  process.exitCode = 2;
}
