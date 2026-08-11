import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

const androidDirectory = resolve("android");
const keystorePath = resolve(androidDirectory, "immigre-release.keystore");
const propertiesPath = resolve(androidDirectory, "keystore.properties");

if (existsSync(keystorePath) || existsSync(propertiesPath)) {
  console.log("Android release keystore already exists. Nothing changed.");
  process.exit(0);
}

const password = randomBytes(30).toString("base64url");
const localJdk = resolve(".android-tools", "jdk21", "jdk-21.0.12+8", "bin", "keytool.exe");
const keytool = existsSync(localJdk) ? localJdk : "keytool";

execFileSync(keytool, [
  "-genkeypair",
  "-v",
  "-keystore", keystorePath,
  "-alias", "immigre-app",
  "-keyalg", "RSA",
  "-keysize", "4096",
  "-validity", "10000",
  "-storepass", password,
  "-keypass", password,
  "-dname", "CN=Immigre Production, O=Immigre Production, C=FR",
], { stdio: "inherit" });

await writeFile(propertiesPath, [
  "storeFile=immigre-release.keystore",
  `storePassword=${password}`,
  "keyAlias=immigre-app",
  `keyPassword=${password}`,
  "",
].join("\n"), "utf8");

console.log("Android release keystore generated. Back up android/immigre-release.keystore and android/keystore.properties.");
