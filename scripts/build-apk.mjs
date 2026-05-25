import { copyFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const env = { ...process.env };
const localJdk = resolve(root, ".tools", "jdk-21");
const localSdk = resolve(root, ".tools", "android-sdk");

if (existsSync(localJdk)) {
  env.JAVA_HOME = localJdk;
  env.PATH = `${join(localJdk, "bin")};${env.PATH || ""}`;
}

if (existsSync(localSdk)) {
  env.ANDROID_HOME = localSdk;
  env.ANDROID_SDK_ROOT = localSdk;
  env.PATH = `${join(localSdk, "platform-tools")};${join(localSdk, "cmdline-tools", "latest", "bin")};${env.PATH || ""}`;
}

run("npm.cmd run sync:android", root);
run("gradlew.bat assembleDebug", join(root, "android"));

await copyFile(
  join(root, "android", "app", "build", "outputs", "apk", "debug", "app-debug.apk"),
  join(root, "Tempo-Amor-Fraterno-debug.apk")
);

function run(command, cwd) {
  const result = spawnSync(command, {
    cwd,
    env,
    stdio: "inherit",
    shell: true
  });

  if (result.status !== 0) {
    if (result.error) console.error(result.error.message);
    process.exit(result.status || 1);
  }
}
