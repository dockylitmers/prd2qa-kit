/**
 * `bun run prd2qa:shoot` — refreshes a QA board screen's shot from the
 * running web app, so the board shows the screen as it now is.
 *
 *   bun run prd2qa:shoot --list
 *       Every screen: its ID, path and shot states.
 *   bun run prd2qa:shoot home --state default
 *       Shoots the screen's path and replaces the shot named asia.
 *   bun run prd2qa:shoot home --state new --click "[role=tab]:has-text('신상품')"
 *       Clicks first (repeatable), for a state that takes a tap to reach.
 *   bun run prd2qa:shoot product-detail --state default --url /products/sample-1
 *       A page whose path has a [param], or needs a query.
 *   bun run prd2qa:shoot home --state sale --new "할인 배너|Sale banner"
 *       Adds the state as a new shot with this Korean|English name.
 *   bun run prd2qa:shoot --none "only a test changed"
 *       Records that this change shows nothing new on a board screen.
 *
 * Options: --base <url> (default $PRD2QA_SHOOT_BASE, else http://localhost:3400),
 * --storage <file> (a Playwright storage state, for screens behind a
 * sign-in), --viewport <width>x<height> (a new shot's size; by default the
 * screen's other shots', else 1440x900 for admin and partner portal pages
 * and 390x844 for the rest).
 *
 * The shot is taken at the screen's viewport (2x at a phone width, 1x on a
 * desktop), saved as WebP of at most 100 KB where the screen file names it,
 * and its capturedAt set to now (KST). An overlay of the screen's elements
 * on the new shot is written to the temp folder: open it and check each box
 * still sits on what it names, and fix box/pt in the screen file if not.
 * Keep element numbers; posts link to them.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { type Browser, chromium } from "@playwright/test";

import {
  loadPrd2qaContent,
  resolvePrd2qaPaths,
} from "@/features/prd2qa/lib/content-files";
import type { Screen } from "@/features/prd2qa/types/content";

const MAX_BYTES = 100 * 1024;
const QUALITIES = [0.72, 0.62, 0.52, 0.42, 0.34];
const PHONE_UA =
  "Mozilla/5.0 (Linux; Android 15; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36";
// The Next dev tools badge is not part of the screen.
const HIDE_DEV_TOOLS = "nextjs-portal{display:none!important}";

type Args = {
  screenId?: string;
  state?: string;
  url?: string;
  base: string;
  clicks: string[];
  storage?: string;
  newName?: string;
  viewport?: [number, number];
  none?: string;
  list: boolean;
};

function readArgs(argv: string[]): Args {
  const args: Args = {
    base: (process.env.PRD2QA_SHOOT_BASE || "http://localhost:3400").replace(
      /\/$/,
      "",
    ),
    clicks: [],
    list: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const value = () => {
      const next = argv[i + 1];
      if (next === undefined) fail(`${arg} needs a value`);
      i += 1;
      return next;
    };
    if (arg === "--list") args.list = true;
    else if (arg === "--state") args.state = value();
    else if (arg === "--url") args.url = value();
    else if (arg === "--base") args.base = value().replace(/\/$/, "");
    else if (arg === "--click") args.clicks.push(value());
    else if (arg === "--storage") args.storage = value();
    else if (arg === "--new") args.newName = value();
    else if (arg === "--viewport") {
      const match = /^(\d+)x(\d+)$/.exec(value());
      if (!match) fail("--viewport is <width>x<height>, e.g. 1440x900");
      args.viewport = [Number(match[1]), Number(match[2])];
    } else if (arg === "--none") args.none = value();
    else if (arg.startsWith("--")) fail(`Unknown option ${arg}`);
    else args.screenId = arg;
  }
  return args;
}

function fail(message: string): never {
  console.error(`prd2qa:shoot ${message}`);
  process.exit(1);
}

/** Now in Korea, as content files write it: `YYYY-MM-DD HH:mm`. */
function kstStamp(now = new Date()) {
  return new Date(now.getTime() + 9 * 3600 * 1000)
    .toISOString()
    .slice(0, 16)
    .replace("T", " ");
}

/**
 * Tells the Stop hook a shot was refreshed (or none was needed) after the
 * last screen change; it stops reminding until the next one.
 */
function recordForHook(repoRoot: string, entry: Record<string, string>) {
  const dir = path.join(repoRoot, ".claude", "hooks", "state");
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    path.join(dir, "prd2qa-shoot-last.json"),
    `${JSON.stringify({ timestamp: new Date().toISOString(), ...entry }, null, 2)}\n`,
  );
}

async function launch(): Promise<Browser> {
  try {
    return await chromium.launch();
  } catch {
    // No Playwright browser downloaded: the installed Chrome does as well.
    return chromium.launch({ channel: "chrome" });
  }
}

/** A new shot's size: the screen's other shots', else by the kind of page. */
function defaultViewport(screen: Screen): [number, number] {
  if (screen.shots[0]) return screen.shots[0].viewport;
  // Admin and partner portal pages are desktop pages; the storefront is not.
  return /\/(admin|partners-admin)(\/|$)/.test(screen.path)
    ? [1440, 900]
    : [390, 844];
}

/** The PNG as WebP, at the best quality that fits MAX_BYTES. */
async function toWebp(browser: Browser, png: Buffer) {
  const page = await browser.newPage();
  try {
    const dataUrl = await page.evaluate(
      async ({ src, qualities, max }) => {
        const image = new Image();
        image.src = src;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        canvas.getContext("2d")?.drawImage(image, 0, 0);
        for (const quality of qualities) {
          const url = canvas.toDataURL("image/webp", quality);
          if ((url.length - url.indexOf(",") - 1) * 0.75 <= max) return url;
        }
        return "too-large";
      },
      {
        src: `data:image/png;base64,${png.toString("base64")}`,
        qualities: QUALITIES,
        max: MAX_BYTES,
      },
    );
    if (dataUrl === "too-large") {
      fail(
        `the shot is over ${MAX_BYTES / 1024} KB even at the lowest quality`,
      );
    }
    if (!dataUrl.startsWith("data:image/webp")) {
      fail("this browser cannot write WebP");
    }
    return Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
  } finally {
    await page.close();
  }
}

/** The screen's elements drawn over the new shot, for a look. */
async function writeOverlay(
  browser: Browser,
  screen: Screen,
  png: Buffer,
  viewport: [number, number],
  out: string,
) {
  const [width, height] = viewport;
  const marks = screen.elements
    .map((element) => {
      const tag = `<b style="position:absolute;right:0;top:0;background:#d00;color:#fff;font:12px sans-serif;padding:0 3px">${element.no}</b>`;
      if (element.box) {
        const [left, top, w, h] = element.box;
        return `<div style="position:absolute;left:${left}%;top:${top}%;width:${w}%;height:${h}%;outline:2px solid #d00">${tag}</div>`;
      }
      if (element.pt) {
        const [x, y] = element.pt;
        return `<div style="position:absolute;left:calc(${x}% - 10px);top:calc(${y}% - 10px);width:20px;height:20px;border-radius:50%;background:#d00;color:#fff;font:12px sans-serif;text-align:center;line-height:20px">${element.no}</div>`;
      }
      return "";
    })
    .join("");
  const page = await browser.newPage({ viewport: { width, height } });
  try {
    await page.setContent(
      `<body style="margin:0"><div style="position:relative;width:${width}px;height:${height}px"><img src="data:image/png;base64,${png.toString("base64")}" style="width:100%;height:100%">${marks}</div></body>`,
    );
    await page.screenshot({ path: out });
  } finally {
    await page.close();
  }
}

/** Sets the shot's capturedAt, or adds the shot when it is new. */
function updateScreenFile(
  file: string,
  screen: Screen,
  state: string,
  stamp: string,
  added?: { ko: string; en: string; viewport: [number, number] },
) {
  const lines = readFileSync(file, "utf8").split("\n");
  if (added) {
    const shot = `  - {state: ${state}, name: {ko: "${added.ko}", en: "${added.en}"}, file: /prd2qa/shots/${screen.id}/${state}.webp, capturedAt: "${stamp}", viewport: [${added.viewport.join(", ")}]}`;
    const start = lines.findIndex((line) => line.startsWith("shots:"));
    if (start === -1) fail(`${screen.id}: the screen file has no shots: list`);
    let end = start + 1;
    while (lines[end]?.startsWith("  - ")) end += 1;
    // An empty list (`shots: []`) becomes a block list.
    if (lines[start].trim() === "shots: []") lines[start] = "shots:";
    lines.splice(end, 0, shot);
  } else {
    const at = lines.findIndex((line) =>
      new RegExp(`^  - \\{state: ${state}[,}]`).test(line),
    );
    if (at === -1) fail(`${screen.id}: no shot line for state ${state}`);
    lines[at] = lines[at].replace(
      /capturedAt: "[^"]*"/,
      `capturedAt: "${stamp}"`,
    );
  }
  writeFileSync(file, lines.join("\n"));
}

async function main() {
  const args = readArgs(process.argv.slice(2));
  const { contentDir } = resolvePrd2qaPaths();
  // `bun run prd2qa:shoot` runs from the repository root.
  const repoRoot = process.cwd();
  const { content } = loadPrd2qaContent(contentDir);

  if (args.none !== undefined) {
    if (!args.none.trim()) fail("--none needs a reason");
    recordForHook(repoRoot, { none: args.none.trim() });
    console.log(`prd2qa:shoot recorded: no board shot needed (${args.none})`);
    return;
  }
  if (args.list) {
    for (const screen of content.screens) {
      const states = screen.shots.map((shot) => shot.state).join(", ");
      console.log(`${screen.id}\t${screen.path}\t${states || "(no shots)"}`);
    }
    return;
  }

  const screen = content.screens.find((s) => s.id === args.screenId);
  if (!screen) {
    fail(
      args.screenId
        ? `no screen ${args.screenId}; see bun run prd2qa:shoot --list`
        : "name a screen ID; see bun run prd2qa:shoot --list",
    );
  }
  const state = args.state ?? screen.shots[0]?.state;
  if (!state) fail(`${screen.id}: name the shot with --state`);
  const existing = screen.shots.find((shot) => shot.state === state);
  let added: { ko: string; en: string; viewport: [number, number] } | undefined;
  if (!existing) {
    if (!args.newName) {
      fail(`${screen.id} has no shot ${state}; add it with --new "<ko>|<en>"`);
    }
    const [ko, en = ko] = args.newName.split("|").map((part) => part.trim());
    added = { ko, en, viewport: args.viewport ?? defaultViewport(screen) };
  }
  const viewport = existing?.viewport ?? added?.viewport ?? [390, 844];
  const isPhone = viewport[0] < 800;
  const target = args.url ?? screen.path;
  if (target.includes("[")) {
    fail(`${screen.id}: its path ${target} has a [param]; pass --url`);
  }

  const browser = await launch();
  try {
    const context = await browser.newContext({
      viewport: { width: viewport[0], height: viewport[1] },
      deviceScaleFactor: isPhone ? 2 : 1,
      isMobile: isPhone,
      hasTouch: isPhone,
      userAgent: isPhone ? PHONE_UA : undefined,
      locale: "ko-KR",
      timezoneId: "Asia/Seoul",
      storageState: args.storage,
    });
    const page = await context.newPage();
    const settle = async () => {
      await page
        .waitForLoadState("networkidle", { timeout: 15000 })
        .catch(() => {});
      await page.waitForTimeout(1200);
    };
    await page.goto(`${args.base}${target}`, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    await page.addStyleTag({ content: HIDE_DEV_TOOLS });
    await settle();
    for (const selector of args.clicks) {
      await page.locator(selector).first().click();
      await settle();
    }
    const png = await page.screenshot();
    const webp = await toWebp(browser, png);

    const shotUrl =
      existing?.file ?? `/prd2qa/shots/${screen.id}/${state}.webp`;
    const shotFile = path.join(
      contentDir,
      "shots",
      shotUrl.replace(/^\/prd2qa\/shots\//, ""),
    );
    mkdirSync(path.dirname(shotFile), { recursive: true });
    writeFileSync(shotFile, webp);
    const stamp = kstStamp();
    updateScreenFile(
      path.join(contentDir, "screens", `${screen.id}.yaml`),
      screen,
      state,
      stamp,
      added,
    );
    const overlay = path.join(
      os.tmpdir(),
      `prd2qa-${screen.id}-${state}-overlay.png`,
    );
    await writeOverlay(browser, screen, png, viewport, overlay);
    recordForHook(repoRoot, { screen: screen.id, state });

    console.log(
      `prd2qa:shoot ${screen.id}/${state} — ${path.relative(repoRoot, shotFile)} (${Math.round(webp.length / 1024)} KB), capturedAt ${stamp}`,
    );
    console.log(
      `  Check the elements on ${overlay}, then run bun run prd2qa:check.`,
    );
  } finally {
    await browser.close();
  }
}

await main();
