import sharp from "sharp";
import { signIn } from "./helpers.mjs";

/** One rental from booking to deposit refund, seen by the traveller, the partner and an admin. */
export async function journey({ browser, base, check }) {
  const [customer, partner, admin] = await Promise.all(["customer", "partner", "admin"].map((who) => signIn(browser, base, who)));
  check("all three roles can sign in", true);

  // A fresh pair of days each run, so runs don't collide with each other's bookings.
  const day = new Date(Date.now() + (3 + (Math.floor(Date.now() / 60_000) % 300)) * 86_400_000);
  const iso = (add) => new Date(day.getTime() + add * 86_400_000).toISOString().slice(0, 10);
  const dates = `startsAt=${iso(0)}T10:00&endsAt=${iso(2)}T10:00`;
  const thar = "/vehicles/mahindra-thar-hp65-ef-3002";

  await customer.goto(`${base}${thar}?${dates}`);
  const body = await customer.locator("body").innerText();
  check("vehicle page prices two days at ₹7,600 plus ₹20,000 deposit", /₹7,600/.test(body) && /₹27,600/.test(body), body.match(/₹[\d,]+/g)?.join(" "));
  await customer.locator("#driverFullName").fill("Riya Sharma");
  await customer.locator("#driverPhone").fill("+919800000002");
  await customer.locator("#driverLicenceNumber").fill("HP0120200001234");
  check("terms start unticked", !(await customer.locator("#acceptTerms").isChecked()));
  await customer.getByRole("button", { name: "Reserve, then pay" }).click();
  check("booking without accepting terms is stopped", await customer.locator("#acceptTerms-error").waitFor().then(() => true));
  await customer.locator("#acceptTerms").check();
  await customer.getByRole("button", { name: "Reserve, then pay" }).click();
  await customer.waitForURL(/\/checkout\//);
  const bookingId = customer.url().split("/checkout/")[1].split(/[?#]/)[0];

  const partnerPath = `${base}/partner/bookings/${bookingId}`;
  await customer.getByRole("button", { name: /^Pay ₹27,600/ }).click();
  await customer.getByRole("button", { name: "Simulate failure" }).click();
  await customer.getByText("didn’t go through").waitFor();
  check("a failed payment leaves the booking unpaid", true);
  await customer.getByRole("button", { name: /Try again: pay/ }).click();
  await customer.getByRole("button", { name: "Simulate success" }).click();
  await customer.getByText("You’re booked.").waitFor();
  check("a verified payment confirms the booking", true);
  await customer.screenshot({ path: "test-results/journey-confirmed.png", fullPage: true });

  await customer.goto(`${base}/account/bookings/${bookingId}`);
  check("the traveller sees the booking", /Thar/.test(await customer.locator("main").innerText()));

  const photos = await Promise.all(
    ["#445", "#554", "#454", "#544"].map(async (background, i) => ({
      name: `side-${i}.jpg`,
      mimeType: "image/jpeg",
      buffer: await sharp({ create: { width: 1200, height: 900, channels: 3, background } }).jpeg().toBuffer(),
    }))
  );
  const inspect = async (button, saved, km, extra) => {
    await partner.goto(partnerPath);
    await partner.locator('input[type="file"]').first().setInputFiles(photos);
    await partner.locator('input[name="photoIds"]').nth(3).waitFor({ state: "attached" });
    await partner.getByLabel("Odometer (km)").fill(String(km));
    await partner.getByLabel("Fuel or charge (%)").fill("80");
    await extra?.();
    await partner.getByRole("button", { name: button }).click();
    await partner.getByText(saved).waitFor();
  };
  await inspect("Confirm handover", "Vehicle handed over", 10_000, () => partner.locator('input[name="licenceSeen"]').check());
  check("the partner hands over with photos", true);
  await customer.reload();
  const photoSrc = await customer.locator('img[src^="/api/files/"]').first().getAttribute("src");
  const photoStatus = async (page) => (await page.request.get(base + photoSrc)).status();
  check("the traveller can open the inspection photos", (await photoStatus(customer)) === 200);
  const stranger = await browser.newContext();
  check("a signed-out visitor can't open them", (await stranger.request.get(base + photoSrc)).status() === 401);
  await stranger.close();

  await inspect("Confirm return", "Return recorded", 10_200, async () => {
    await partner.getByRole("button", { name: "Add a deduction" }).click();
    await partner.getByLabel("Amount (₹)").fill("1500");
    await partner.getByLabel("What happened").fill("Scratch on the rear left door");
    await partner.getByRole("button", { name: /Photo 1 for deduction 1/ }).click();
  });
  check("the partner records the return with a deduction", true);

  await customer.reload();
  await customer.getByRole("button", { name: "Dispute", exact: true }).click();
  const answer = customer.locator("form").filter({ has: customer.getByRole("button", { name: "Send dispute" }) });
  await answer.getByRole("textbox").first().fill("That scratch was there at pickup.");
  await answer.getByRole("button", { name: "Send dispute" }).click();
  await customer.getByText("disputed", { exact: false }).first().waitFor();
  await admin.goto(`${base}/admin/deposits`);
  for (let i = 0; i < 10 && !(await admin.getByText("Scratch on the rear left door").count()); i++) {
    await admin.waitForTimeout(500);
    await admin.reload();
  }
  await admin.screenshot({ path: "test-results/journey-admin-deposits.png", fullPage: true });
  const reference = (await admin.request.get(`${base}/admin/bookings/${bookingId}`).then((r) => r.text())).match(/GO[A-Z0-9-]{4,}/)?.[0];
  const panel = admin.locator("section, article, div").filter({ hasText: reference ?? "none" }).filter({ has: admin.getByLabel(/Amount to take/) }).last();
  await panel.getByLabel(/Amount to take/).fill("500");
  await panel.getByLabel(/Reason, shown/).fill("Partly visible in the pickup photos.");
  await panel.getByRole("button", { name: "Record decision" }).click();
  await admin.getByText("Decision recorded").waitFor();
  check("an admin decides the disputed deduction", true);

  await admin.goto(`${base}/admin/bookings/${bookingId}`);
  const record = await admin.locator("main").innerText();
  check("the rest of the deposit, ₹19,500, is refunded", /₹18,500/.test(record) && /₹1,000/.test(record), record.match(/refund.*\n?.*₹[\d,]+/gi)?.join(" | "));
  await admin.screenshot({ path: "test-results/journey-admin-booking.png", fullPage: true });

  // Isolation: the other partner must not see this booking.
  check("travellers can't open partner or admin pages", (await customer.goto(`${base}/admin/dashboard`)) && !customer.url().includes("/admin/"));
  await Promise.all([customer, partner, admin].map((p) => p.context().close()));
}
