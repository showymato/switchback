import { signIn } from "./helpers.mjs";

const PUBLIC = [
  "/", "/vehicles", "/motorcycles", "/scooters", "/cars", "/suvs", "/vehicles?town=Shimla", "/vehicles/mahindra-thar-hp65-ef-3002", "/radar", "/compare",
  "/about", "/how-it-works", "/how-reviews-work", "/help", "/contact", "/legal", "/terms", "/privacy", "/cancellation-policy", "/refund-policy",
  "/security-deposit-policy", "/rental-requirements", "/rental-agreement", "/vehicle-damage-policy", "/insurance-policy", "/late-return-policy",
  "/fuel-and-mileage-policy", "/partner-terms", "/community-guidelines", "/cookie-policy", "/disclaimer", "/grievance-redressal", "/safety",
  "/bike-rentals/manali", "/car-rentals/manali", "/scooter-rentals/manali", "/thar-rentals/manali", "/royal-enfield-rentals/manali",
  "/field-guide", "/field-guide/return-day-and-your-deposit", "/field-guide/driving-mountain-roads", "/partner", "/partner/apply", "/login", "/signup", "/forgot-password",
];
const PRIVATE = {
  customer: ["/account", "/account/bookings", "/account/profile", "/account/support", "/account/privacy", "/account/notifications"],
  partner: ["/partner/dashboard", "/partner/vehicles", "/partner/vehicles/new", "/partner/bookings", "/partner/calendar", "/partner/earnings", "/partner/locations", "/partner/notifications", "/partner/reviews", "/partner/support", "/partner/team", "/partner/verification"],
  admin: ["/admin/dashboard", "/admin/partners", "/admin/vehicles", "/admin/bookings", "/admin/support", "/admin/payments", "/admin/refunds", "/admin/deposits", "/admin/disputes", "/admin/payouts", "/admin/reviews", "/admin/users", "/admin/requests", "/admin/policies", "/admin/policies/terms", "/admin/settings", "/admin/audit-logs"],
};
const SHOTS = new Set(["/", "/vehicles", "/vehicles/mahindra-thar-hp65-ef-3002", "/radar", "/terms", "/partner/dashboard", "/partner/vehicles", "/admin/dashboard", "/admin/settings", "/account", "/vehicles?town=Shimla"]);

/** Every page at phone and desktop width: loads, no script errors, no sideways scroll, one h1. */
export async function crawl({ browser, base, check }) {
  const visit = async (page, path, width) => {
    const problems = [];
    const onError = (e) => problems.push(`script error: ${String(e.message).slice(0, 160)}`);
    const onConsole = (m) => m.type() === "error" && problems.push(`console: ${m.text().slice(0, 200)}`);
    page.on("pageerror", onError);
    page.on("console", onConsole);
    const res = await page.goto(base + path, { waitUntil: "load" });
    await page.waitForTimeout(250);
    if (!res?.ok()) problems.push(`status ${res?.status()}`);
    if (new URL(page.url()).pathname !== path.split("?")[0]) problems.push(`landed on ${page.url()}`);
    const facts = await page.evaluate(() => ({
      over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      h1: document.querySelectorAll("h1").length,
      unnamed: [...document.querySelectorAll("button, a[href], input:not([type=hidden]), select, textarea")].filter((e) => !e.hidden && !(e.textContent?.trim() || e.getAttribute("aria-label") || e.getAttribute("aria-labelledby") || e.labels?.length || e.getAttribute("title") || e.querySelector("img[alt]:not([alt=''])"))).map((e) => e.outerHTML.slice(0, 120)),
      images: [...document.querySelectorAll("img:not([alt])")].length,
    }));
    if (facts.over > 1) problems.push(`scrolls sideways by ${facts.over}px`);
    if (facts.h1 !== 1) problems.push(`${facts.h1} h1 headings`);
    if (facts.unnamed.length) problems.push(`controls without a name: ${facts.unnamed.join(" ")}`);
    if (facts.images) problems.push(`${facts.images} images without alt`);
    if (SHOTS.has(path)) {
      // Loads the images further down before the picture is taken.
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 700) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 40));
        }
        window.scrollTo(0, 0);
      });
      await page.screenshot({ path: `test-results/${width}${path.replace(/[^a-z]+/gi, "-") || "-home"}.png`, fullPage: true });
    }
    page.off("pageerror", onError);
    page.off("console", onConsole);
    check(`${path} at ${width}`, problems.length === 0, [...new Set(problems)].join("\n      "));
  };
  const both = async (paths, open) => {
    for (const width of [375, 1440]) {
      const page = await open({ viewport: { width, height: width < 500 ? 812 : 900 }, reducedMotion: "reduce" });
      for (const path of paths) await visit(page, path, width);
      await page.context().close();
    }
  };
  const visitor = async (options) => {
    const context = await browser.newContext(options);
    context.setDefaultTimeout(20_000);
    return context.newPage();
  };
  const half = Math.ceil(PUBLIC.length / 2);
  await Promise.all([
    both(PUBLIC.slice(0, half), visitor),
    both(PUBLIC.slice(half), visitor),
    (async () => {
      for (const [who, paths] of Object.entries(PRIVATE)) await both(paths, (options) => signIn(browser, base, who, options));
    })(),
  ]);

  const map = await visitor({ viewport: { width: 1280, height: 900 } });
  await map.goto(`${base}/radar`);
  await map.locator("[data-marker]").first().waitFor({ timeout: 15_000 });
  await map.waitForTimeout(2500);
  check("Radar draws the real map with its pickup points", (await map.getByRole("button", { name: "Try again" }).count()) === 0);
  await map.screenshot({ path: "test-results/radar-map.png" });
  await map.context().close();

  const radar = await visitor({ viewport: { width: 1280, height: 900 } });
  await radar.route(/openfreemap/, (route) => route.abort());
  await radar.goto(`${base}/radar`);
  await radar.getByRole("button", { name: "Try again" }).waitFor({ timeout: 20_000 });
  check("Radar offers a retry and still lists vehicles when the map provider fails", (await radar.getByText(/Thar/).count()) > 0);
  await radar.screenshot({ path: "test-results/radar-failed.png" });
  await radar.context().close();
}
