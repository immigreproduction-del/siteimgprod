import { existsSync, mkdirSync, copyFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const mode = process.argv[2] || "apk";
const tasks = {
  debug: { gradle: "assembleDebug", source: "android/app/build/outputs/apk/debug/app-debug.apk", output: "releases/Immigre-App-debug.apk" },
  apk: { gradle: "assembleRelease", source: "android/app/build/outputs/apk/release/app-release.apk", output: "releases/Immigre-App-v2.1.0.apk", webOutput: "public/assets/downloads/Immigre-App-v2.1.0.apk", signed: true },
  bundle: { gradle: "bundleRelease", source: "android/app/build/outputs/bundle/release/app-release.aab", output: "releases/Immigre-App-v2.1.0.aab", signed: true },
};

const task = tasks[mode];
if (!task) {
  console.error("Mode inconnu. Utilise debug, apk ou bundle.");
  process.exit(1);
}

const localJdk = resolve(".android-tools", "jdk21", "jdk-21.0.12+8");
const localSdk = resolve(".android-tools", "sdk");
const env = { ...process.env };
if (existsSync(localJdk)) {
  env.JAVA_HOME = localJdk;
  env.PATH = `${resolve(localJdk, "bin")};${env.PATH || ""}`;
}
if (existsSync(localSdk)) {
  env.ANDROID_HOME = localSdk;
  env.ANDROID_SDK_ROOT = localSdk;
}

function run(command, args, cwd = process.cwd()) {
  const result = spawnSync(command, args, { cwd, env, stdio: "inherit", shell: false });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}

run(process.execPath, ["scripts/prepare-android.mjs"]);
run(process.execPath, [resolve("node_modules", "@capacitor", "cli", "bin", "capacitor"), "sync", "android"]);

if (task.signed && (!existsSync("android/immigre-release.keystore") || !existsSync("android/keystore.properties"))) {
  run(process.execPath, ["scripts/generate-android-keystore.mjs"]);
}

if (process.platform === "win32") {
  const commandPrompt = process.env.ComSpec || resolve(process.env.SystemRoot || "C:\\Windows", "System32", "cmd.exe");
  run(commandPrompt, ["/d", "/s", "/c", `.\\gradlew.bat ${task.gradle}`], resolve("android"));
} else {
  run("./gradlew", [task.gradle], resolve("android"));
}

mkdirSync(resolve("releases"), { recursive: true });
copyFileSync(resolve(task.source), resolve(task.output));
// La copie servie par le site ne se fait que sur demande : l'APK est d'abord essayée sur un vrai téléphone.
if (task.webOutput && process.argv.includes("--publish")) {
  mkdirSync(resolve("public", "assets", "downloads"), { recursive: true });
  copyFileSync(resolve(task.source), resolve(task.webOutput));
}
console.log(`\nBuild Android prêt : ${resolve(task.output)}`);
