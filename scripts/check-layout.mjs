// Layout smoke check: opens every tab at the laptop window sizes the app
// targets and fails if anything is visibly broken — a console error, the
// page scrolling sideways, the page scrolling vertically at a height it
// should fit, or a control cut off by the panel it sits in.
//
// usage: npm run check:layout [-- --screenshots <dir>] [--port 5173]
//
// Needs the app running (`npm run dev`) and Microsoft Edge or Google
// Chrome installed; it drives the installed browser, so there is nothing
// to download. Not part of CI.
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { chromium } from "playwright-core";

const ROUTES = [
  "overview",
  "inventory",
  "background",
  "companions",
  "calculator",
  "journal",
  "assets",
];

const VIEWPORTS = [
  { width: 1280, height: 720 },
  { width: 1366, height: 768 },
  { width: 1536, height: 864 },
  { width: 1920, height: 1080 },
];

// Controls that must be wholly visible inside their panel. Panels clip
// their overflow, so one of these poking out means it is cut off on screen.
const MUST_FIT = [
  ".tab-bar-link",
  ".health-stat",
  ".health-stepper-button",
  ".resource-box",
  ".resource-rest",
  ".actions-filter-strip button",
  ".actions-category-tabs button",
  // Not individual .action-tile elements: a group keeps its overflow
  // tiles out of sight on purpose until it is given the whole bar.
  ".actions-grid-cluster",
  ".metamagic-tile",
  ".spellcasting-card",
  ".doll-rail .slot-tile",
  ".combat-tile",
  ".inventory-filter-chip",
  ".attack-actions button",
  ".calculator-actions button",
];

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index !== -1 && args[index + 1] ? args[index + 1] : fallback;
};
const port = flag("port", "5173");
const screenshotDir = flag("screenshots", null);
const baseUrl = `http://localhost:${port}`;

const launch = async () => {
  for (const channel of ["msedge", "chrome"]) {
    try {
      return await chromium.launch({ channel });
    } catch {
      // Try the next installed browser.
    }
  }
  throw new Error("Couldn't start Microsoft Edge or Google Chrome.");
};

// Runs in the page: every MUST_FIT element that sticks out of its panel
// (or, for the tab bar, out of the window).
const findClipped = (selectors) => {
  const problems = [];
  const describe = (element) =>
    `${element.tagName.toLowerCase()}.${[...element.classList].join(".")}`;

  for (const selector of selectors) {
    for (const element of document.querySelectorAll(selector)) {
      const rect = element.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;

      const container = element.closest(".panel");
      const bounds = container
        ? container.getBoundingClientRect()
        : {
            left: 0,
            top: 0,
            right: document.documentElement.clientWidth,
            bottom: document.documentElement.clientHeight,
          };

      // A scrolling list may legitimately hold rows below the fold.
      let scroller = element.parentElement;
      let isInScroller = false;
      while (scroller && scroller !== container) {
        const overflowY = getComputedStyle(scroller).overflowY;
        if (overflowY === "auto" || overflowY === "scroll") {
          isInScroller = true;
          break;
        }
        scroller = scroller.parentElement;
      }
      if (isInScroller) continue;
      if (container) {
        const overflowY = getComputedStyle(container).overflowY;
        if (overflowY === "auto" || overflowY === "scroll") continue;
      }

      const tolerance = 1.5;
      if (
        rect.left < bounds.left - tolerance ||
        rect.top < bounds.top - tolerance ||
        rect.right > bounds.right + tolerance ||
        rect.bottom > bounds.bottom + tolerance
      ) {
        problems.push(`${selector} is cut off (${describe(element)})`);
        break;
      }
    }
  }
  return problems;
};

const main = async () => {
  try {
    const response = await fetch(baseUrl);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
  } catch {
    console.error(
      `The app isn't answering at ${baseUrl}. Start it with \`npm run dev\` first.`,
    );
    process.exit(2);
  }

  if (screenshotDir) {
    fs.mkdirSync(screenshotDir, { recursive: true });
  }

  const browser = await launch();
  const failures = [];
  let checked = 0;

  for (const viewport of VIEWPORTS) {
    const page = await browser.newPage({ viewport });
    const errors = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(error.message));

    for (const route of ROUTES) {
      errors.length = 0;
      await page.goto(`${baseUrl}/${route}`, { waitUntil: "networkidle" });
      await page.waitForTimeout(300);

      const label = `${route} @ ${viewport.width}×${viewport.height}`;
      const problems = [];

      for (const error of new Set(errors)) {
        problems.push(`console error: ${error.slice(0, 200)}`);
      }

      const scroll = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        scrollHeight: document.documentElement.scrollHeight,
        clientHeight: document.documentElement.clientHeight,
      }));
      if (scroll.scrollWidth > scroll.clientWidth + 1) {
        problems.push(
          `page scrolls sideways (${scroll.scrollWidth}px wide in a ${scroll.clientWidth}px window)`,
        );
      }
      if (scroll.scrollHeight > scroll.clientHeight + 1) {
        problems.push(
          `page scrolls vertically (${scroll.scrollHeight}px tall in a ${scroll.clientHeight}px window)`,
        );
      }

      problems.push(...(await page.evaluate(findClipped, MUST_FIT)));

      if (screenshotDir) {
        await page.screenshot({
          path: path.join(
            screenshotDir,
            `${route}-${viewport.width}x${viewport.height}.png`,
          ),
        });
      }

      checked += 1;
      if (problems.length > 0) {
        failures.push({ label, problems });
        console.log(`✗ ${label}`);
        for (const problem of problems) console.log(`    ${problem}`);
      } else {
        console.log(`✓ ${label}`);
      }
    }

    await page.close();
  }

  await browser.close();

  console.log(
    failures.length === 0
      ? `\nAll ${checked} views are fine.`
      : `\n${failures.length} of ${checked} views have problems.`,
  );
  process.exit(failures.length === 0 ? 0 : 1);
};

main().catch((error) => {
  console.error(error.message);
  process.exit(2);
});
