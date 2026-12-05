// 실물 레버 → RoomKit 기기. ESP32(switch.py)의 시리얼 줄을 읽어 lever:* 트리거를 서버에 보낸다.
// rk dev와 함께 뜨지 않는다 — 직접 실행한다.
//
// usage: node reader.mjs [code] [--port <path>] [--server <url>] [--no-serial] [--verbose]
//   code         기기 코드(기본 lever). 테스트 세션이면 그 세션의 rk-… 코드
//   --port       시리얼 포트(예: COM5, /dev/cu.usbserial-0001). 없으면 자동으로 찾는다
//   --server     RoomKit 서버(기본: ROOMKIT_URL, 없으면 ../roomkit.json의 server)
//   --no-serial  하드웨어 없이 수동 입력만
//   --verbose    클라이언트 통신 로그
// 실행 중 입력: attach · detach · down · up · mid · status · sync · help · quit
import { readFileSync, readdirSync } from "node:fs";
import { createInterface } from "node:readline";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import { RoomKitClient } from "@roomkit/client";
import { SerialPort, ReadlineParser } from "serialport";
import { TRIGGER, createLever, parseLine } from "./logic.mjs";

const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    port: { type: "string" },
    server: { type: "string" },
    "no-serial": { type: "boolean", default: false },
    verbose: { type: "boolean", default: false },
  },
});
const deviceCode = positionals[0] ?? "lever";
const serverUrl =
  opt.server ??
  process.env.ROOMKIT_URL ??
  JSON.parse(readFileSync(new URL("../roomkit.json", import.meta.url), "utf8")).server;

const log = (...args) => console.log(new Date().toTimeString().slice(0, 8), ...args);

// ── RoomKit ──
const client = new RoomKitClient({
  serverUrl,
  deviceCode,
  deviceName: "lever",
  persistTestCode: false,
  retryOnFatalError: true, // 세션·코드가 생기기 전에 켜 두어도 계속 기다린다
  debug: opt.verbose,
});
let welcomed = false;
const online = () => welcomed && client.status === "connected";
const running = () => client.sessionState?.state === "running";

// 끊긴 동안의 트리거는 버린다(socket.io가 쌓아 두었다가 재접속 뒤 보내면 뒤늦게 당긴 것이 된다).
// 연결 상태는 (재)접속 때 report()가 다시 맞춘다.
function send(trigger, source) {
  if (!online()) return log(`[${source}] ${trigger} (offline, dropped)`);
  client.trigger(trigger);
  log(`[${source}] ${trigger} (sent${running() ? "" : " — 세션이 진행 중이 아니라 서버가 받지 않을 수 있다"})`);
}

let source = "serial";
const lever = createLever({ emit: (trigger) => send(trigger, source) });
const input = (from, fn) => {
  source = from;
  fn();
  source = "serial"; // 디바운스 뒤 확정되는 것은 시리얼 보고뿐이다
};

// 지금 연결 상태를 다시 알린다(서버 이벤트가 멱등이라 겹쳐도 된다). 당김(down·up)은 다시 보내지 않는다.
function report(from) {
  const { attached, pos } = lever.state;
  send(attached ? TRIGGER.attached : TRIGGER.detached, from);
  if (pos === "mid") send(TRIGGER.mid, from);
}

let reported = null; // 마지막으로 연결 상태를 알린 세션
client.on("status", (status, detail) => {
  if (status !== "connected") welcomed = false;
  log(`[roomkit] ${status}${detail ? ` (${detail})` : ""}`);
});
client.on("welcome", (welcome) => {
  welcomed = true;
  reported = null;
  log(`[roomkit] welcome — ${welcome.device.displayName}, session ${welcome.session.sessionId} (${welcome.session.mode}, ${welcome.session.state})`);
});
// 세션이 진행 중이 되면(접속 직후·시작·재개·다음 세션) 한 번 알린다.
client.on("sessionState", (session) => {
  const key = `${session.sessionId}:${session.state}`;
  if (key === reported) return;
  reported = key;
  if (session.state === "running") report("sync");
  else log(`[roomkit] session ${session.state}`);
});
// 레버 기기에는 재생·웹사이트가 오지 않는다. 오더라도 시퀀스가 멈추지 않게 바로 끝낸다.
client.on("play", (_cmd, done) => done());
client.on("navigate", (_url, _cmd, done) => done());
client.connect();
log(`[roomkit] ${serverUrl} — code ${deviceCode}`);

// ── 수동 입력(디버깅) — 실물과 같은 상태 기계를 지난다 ──
const HELP = `  attach (a, 연결)   레버 꽂힘
  detach (d, 해제)   레버 뽑힘
  down   (dn, 내림)  레버 아래로 — 1초 뒤 중립으로 돌아온다
  up     (u, 올림)   레버 위로 — 1초 뒤 중립으로 돌아온다
  mid    (m, 중립)   레버 중립
  status (s)         지금 상태
  sync               연결 상태를 서버에 다시 보낸다
  quit   (q)         끝내기`;
const ALIAS = { a: "attach", 연결: "attach", d: "detach", 해제: "detach", dn: "down", 내림: "down", u: "up", 올림: "up", m: "mid", 중립: "mid", s: "status", q: "quit", exit: "quit", "?": "help" };
let spring = null;
function command(line) {
  const word = line.trim().toLowerCase();
  const cmd = ALIAS[word] ?? word;
  // 위치·연결을 바꾸는 명령만 중립 복귀를 취소한다 — status 등이 취소하면 down으로 남아 다음 down이 조용히 무시된다.
  if (["attach", "detach", "down", "up", "mid"].includes(cmd)) clearTimeout(spring);
  switch (cmd) {
    case "":
      return;
    case "attach":
      return input("manual", () => lever.attach());
    case "detach":
      return input("manual", () => lever.detach());
    case "down":
    case "up":
      input("manual", () => lever.set(cmd));
      spring = setTimeout(() => input("manual", () => lever.set("mid")), 1000);
      return;
    case "mid":
      return input("manual", () => lever.set("mid"));
    case "status": {
      const s = client.sessionState;
      return log(`[status] lever ${JSON.stringify(lever.state)} · roomkit ${client.status}${s ? ` · session ${s.sessionId} ${s.state}` : ""}`);
    }
    case "sync":
      return report("manual");
    case "help":
      return console.log(HELP);
    case "quit":
      client.disconnect();
      return process.exit(0);
    default:
      return console.log(`모르는 명령: ${word}\n${HELP}`);
  }
}
createInterface({ input: process.stdin }).on("line", command);
if (process.stdin.isTTY) console.log(`수동 입력:\n${HELP}`);

// ── 시리얼: 포트가 잡히면 꽂힘, 사라지면 뽑힘 ──
async function findPort() {
  if (opt.port) return opt.port;
  if (process.platform === "darwin") {
    const name = readdirSync("/dev").find((f) => f.startsWith("cu.usbserial-"));
    return name && `/dev/${name}`;
  }
  const ports = await SerialPort.list();
  // 다른 USB 시리얼 기기(Arduino 등)가 같이 꽂혀 있어도 레버 보드 칩(CP210x·CH340·FTDI)을 먼저 고른다. 확실히 하려면 --port.
  const chip = ports.find((p) => ["10c4", "1a86", "0403"].includes(p.vendorId?.toLowerCase()));
  return (chip ?? ports.find((p) => p.vendorId))?.path;
}

// Windows: serialport의 읽기 스레드가 보내는 깨우기(uv_async_send)가 잠든 이벤트 루프를 깨우지 못해,
// 시리얼 데이터가 다른 일(소켓 ping 등)이 생길 때까지 8~30초씩 쌓였다가 한꺼번에 들어온다.
// 포트가 열려 있는 동안 짧은 무동작 타이머로 루프를 계속 돌려 둔다(지연 상한 ≈ 20ms).
const WAKE_MS = 20;

let lastSerialError = ""; // 같은 오류(포트 사용 중·권한 없음)를 500ms마다 다시 찍지 않는다
function read(path) {
  return new Promise((done) => {
    const port = new SerialPort({ path, baudRate: 115200 });
    let opened = false;
    const wake = process.platform === "win32" ? setInterval(() => {}, WAKE_MS) : null;
    const finish = (result) => {
      clearInterval(wake);
      done(result);
    };
    port.on("open", () => {
      opened = true;
      lastSerialError = "";
      log(`[serial] connected ${path}`);
      input("serial", () => lever.attach({ baseline: true }));
    });
    port.pipe(new ReadlineParser({ delimiter: "\n" })).on("data", (line) => {
      line = line.trim();
      if (!line) return;
      const pos = parseLine(line);
      if (opt.verbose || !pos) log(`[serial] ${line}${pos ? "" : " (ignored)"}`);
      if (pos) input("serial", () => lever.report(pos));
    });
    port.on("error", (err) => {
      if (err.message !== lastSerialError) log(`[serial] ${path}: ${(lastSerialError = err.message)}`);
      if (port.isOpen) port.close(() => finish(opened));
      else finish(opened);
    });
    port.on("close", () => finish(opened));
  });
}

while (!opt["no-serial"]) {
  const path = await findPort().catch(() => undefined);
  if (!path) {
    await sleep(500);
    continue;
  }
  if (await read(path)) {
    log("[serial] disconnected");
    input("serial", () => lever.detach());
  }
  await sleep(500);
}
