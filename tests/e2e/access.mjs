import { signIn } from "./helpers.mjs";

const PAGES = ["/", "/vehicles", "/vehicles/mahindra-thar-hp65-ef-3002", "/radar", "/terms", "/legal", "/contact", "/login", "/signup", "/partner", "/how-it-works"];

/** WCAG A and AA rules that a machine can check, and sideways scrolling at the remaining widths. */
export async function access({ browser, base, check }) {
  const audit = async (page, path) => {
    await page.goto(base + path, { waitUntil: "load" });
    await page.waitForTimeout(900); // the page fade-in would otherwise be measured half way
    await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" }).catch(() => null);
    const found = await page.evaluate(async () => {
      const { violations } = await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] });
      return violations.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 3).map((n) => `${n.target.join(" ")} ${n.any[0]?.data?.contrastRatio ?? ""}`).join(" | ")}`);
    });
    check(`${path} has no accessibility errors a tool can find`, found.length === 0, found.join("\n      "));
  };
  const visitor = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce", bypassCSP: true });
  const inside = async (who, paths) => {
    const page = await signIn(browser, base, who, { reducedMotion: "reduce", bypassCSP: true });
    for (const path of paths) await audit(page, path);
  };
  await Promise.all([
    (async () => {
      const page = await visitor.newPage();
      for (const path of PAGES) await audit(page, path);
    })(),
    inside("partner", ["/partner/dashboard", "/partner/vehicles/new", "/partner/calendar"]),
    inside("admin", ["/admin/dashboard", "/admin/settings", "/admin/bookings"]),
    inside("customer", ["/account", "/account/bookings", "/account/profile"]),
    (async () => {
      const page = await (await browser.newContext({ reducedMotion: "reduce" })).newPage();
      for (const width of [320, 360, 390, 430, 768, 1024, 1280, 1920]) {
        await page.setViewportSize({ width, height: 850 });
        const wide = [];
        for (const path of ["/", "/vehicles", "/vehicles/mahindra-thar-hp65-ef-3002", "/radar", "/terms"]) {
          await page.goto(base + path, { waitUntil: "load" });
          const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
          if (over > 1) wide.push(`${path} by ${over}px`);
        }
        check(`nothing scrolls sideways at ${width}`, wide.length === 0, wide.join(", "));
      }
    })(),
  ]);
}
