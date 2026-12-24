/**
 * What visitors would get on the live site today: APP_ENV=production, no keys, demo data only.
 * Run through run.mjs, which starts a second copy of the site for it.
 */
export async function prelaunch({ browser, base, check }) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`${base}/vehicles`);
  check("demo vehicles are hidden", !/Mahindra Thar|Himalayan 450/.test(await page.locator("main").innerText()));
  check("a demo vehicle's own page is gone", (await page.goto(`${base}/vehicles/mahindra-thar-hp65-ef-3002`)).status() === 404);
  await page.goto(base);
  const home = await page.locator("body").innerText();
  check("the home page says bookings aren't open", /aren.t open|not open|open soon|opening soon/i.test(home), home.slice(0, 500));
  check("no placeholder contact details", !/example\.(com|test)|goibex\.example/i.test(await page.content()));
  const status = async (path, options) => (await context.request.fetch(base + path, options)).status();
  check("the simulated payment address doesn't exist", (await status("/api/payments/sandbox-confirm", { method: "POST", data: {} })) === 404);
  check("payment notices are refused without keys", (await status("/api/payments/webhook", { method: "POST", data: {} })) === 503);
  check("uploads need an account", [401, 403].includes(await status("/api/uploads", { method: "POST", multipart: { purpose: "listing" } })));
  const health = await (await context.request.get(`${base}/api/health`)).text();
  check("the health address reveals nothing but its status", health === '{"status":"ok"}', health);
  const headers = (await context.request.get(base)).headers();
  check("security headers are present", ["content-security-policy", "strict-transport-security", "x-content-type-options", "referrer-policy"].every((h) => headers[h]) && !headers["x-powered-by"]);
  await page.screenshot({ path: "test-results/prelaunch-home.png" });
  await context.close();
}
