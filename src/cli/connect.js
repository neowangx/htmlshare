import { spawn } from "node:child_process";
import { loadConfig } from "../lib/config.js";

const origin = "https://htmlshare.si";

function launch(url) {
  if (process.env.SSH_CONNECTION || process.env.SSH_TTY || process.env.CI) return;
  const command = process.platform === "darwin" ? ["/usr/bin/open"]
    : process.platform === "win32" ? ["rundll32.exe", "url.dll,FileProtocolHandler"]
    : process.env.DISPLAY || process.env.WAYLAND_DISPLAY ? ["xdg-open"] : null;
  if (!command) return;
  const child = spawn(command[0], [...command.slice(1), url], { stdio: "ignore", detached: true });
  child.on("error", () => {}); // The CLI always prints a manual fallback.
  child.unref();
}

export async function connect(parsed, { loginCloud, stdout, stderr, configDir, fetchFn = fetch, openBrowser = launch, loginIntervalMs }) {
  if (parsed.file || Object.keys(parsed.flags).some(key => key !== "no-browser")) {
    stderr.write("Usage: htmlshare connect [--no-browser]\n");
    return 2;
  }
  const request = (url, init) => fetchFn(url, { ...init, redirect: "error", signal: AbortSignal.timeout(15000) });
  const me = token => request(origin + "/api/me", { headers: { authorization: `Bearer ${token}` } });
  try {
    const { cloud } = loadConfig(configDir);
    if (cloud && (cloud.baseUrl || cloud.token) && String(cloud.baseUrl).replace(/\/+$/, "") !== origin) {
      stderr.write("CONNECT: existing private cloud configuration preserved. Use your configured target.\n");
      return 2;
    }
    let response = cloud?.token && await me(cloud.token);
    if (!response || response.status === 401) {
      const result = await loginCloud({
        baseUrl: origin, configDir, stdout, stderr, intervalMs: loginIntervalMs, fetchFn: request,
        onPair(code) {
          const url = origin + "/console/activate#code=" + code;
          stdout.write(`Open: ${url}\nCompare with this device code before approving: ${code}\n`);
          if (!parsed.flags["no-browser"]) openBrowser(url);
        }
      });
      response = await me(result.token);
    }
    if (!response.ok) throw new Error();
    const { service, plan } = await response.json();
    if (typeof service?.active !== "boolean") throw new Error();
    if (!service.active) {
      stderr.write("CONNECT: signed in. Publishing paused. Renew at https://htmlshare.si/console\n");
      return 4;
    }
    const until = service.validUntil || service[service.state === "trial" ? "trialEndsAt" : "paidUntil"];
    const end = until ? " until " + new Date(until).toISOString() : "";
    stdout.write(`CONNECT: ready (--target cloud). ${service.state === "trial" ? "Trial" : plan}${end}\n`);
    return 0;
  } catch (error) {
    stderr.write(error?.code === "EXPIRED" ? "CONNECT: pairing expired. Run htmlshare connect again.\n"
      : "CONNECT: could not verify access. Check your connection and retry.\n");
    return 4;
  }
}
