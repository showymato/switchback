export const ACCOUNTS = {
  customer: ["customer@switchback.test", process.env.DEMO_ACCOUNT_PASSWORD],
  partner: ["highpass@switchback.test", process.env.DEMO_ACCOUNT_PASSWORD],
  admin: [process.env.ADMIN_BOOTSTRAP_EMAIL || "admin@switchback.test", process.env.ADMIN_BOOTSTRAP_PASSWORD],
};

export async function signIn(browser, base, who, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: "Asia/Kolkata", ...options });
  context.setDefaultTimeout(20_000);
  const page = await context.newPage();
  const [email, password] = ACCOUNTS[who];
  await page.goto(`${base}/login`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  return page;
}
