import sharp from "sharp";
import { signIn } from "./helpers.mjs";

const PDF = { name: "document.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%test document\n%%EOF") };

/** A new partner from application to a live listing, then support and policy approval. */
export async function operations({ browser, base, check }) {
  const run = Date.now().toString(36).toUpperCase();
  const business = `Test Rentals ${run}`;
  const admin = await signIn(browser, base, "admin");
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  context.setDefaultTimeout(20_000);
  const partner = await context.newPage();

  const upload = async (button) => {
    const [chooser] = await Promise.all([partner.waitForEvent("filechooser"), button.click()]);
    await chooser.setFiles(PDF);
  };
  const uploadRequired = async () => {
    for (;;) {
      const row = partner.locator("li").filter({ hasText: "(required)" }).filter({ has: partner.getByRole("button", { name: /^Upload / }) }).first();
      if (!(await row.count())) return;
      const label = await row.getByRole("button").getAttribute("aria-label");
      await upload(row.getByRole("button"));
      await partner.getByRole("button", { name: label.replace("Upload", "Replace") }).waitFor();
    }
  };
  const approveDocuments = async () => {
    while (await admin.getByRole("button", { name: "Approve", exact: true }).and(admin.locator('form:has(input[name="documentId"]) button')).count()) {
      const form = admin.locator('form:has(input[name="documentId"])').first();
      const before = await admin.locator('form:has(input[name="documentId"])').count();
      const expiry = form.locator('input[name="expiresOn"]');
      if (await expiry.count()) await expiry.fill(`${new Date().getFullYear() + 2}-06-30`);
      await form.getByRole("button", { name: "Approve" }).click();
      await admin.waitForFunction((n) => document.querySelectorAll('form:has(input[name="documentId"])').length < n, before);
    }
  };

  await partner.goto(`${base}/partner/apply`);
  await partner.locator('[name="fullName"]').fill("Test Owner");
  await partner.locator('[name="email"]').fill(`owner-${run.toLowerCase()}@example.com`);
  await partner.locator('[name="phone"]').fill("+919800000011");
  await partner.locator('[name="password"]').fill("a-long-test-password");
  await partner.locator('[name="businessName"]').fill(business);
  await partner.locator('[name="contactPhone"]').fill("+919800000012");
  await partner.locator("#city").selectOption("Kullu");
  await partner.locator('[name="addressLine1"]').fill("1 Test Road");
  await partner.locator('[name="acceptTerms"]').check();
  await partner.getByRole("button", { name: "Create partner account" }).click();
  await partner.waitForURL((u) => !u.pathname.endsWith("/apply"));
  await partner.goto(`${base}/partner/verification`);
  await uploadRequired();
  await partner.getByRole("button", { name: /Submit/ }).click();
  await partner.getByText("Application submitted").waitFor();
  check("a partner can apply with documents", true);

  await partner.goto(`${base}/partner/locations`);
  const counter = partner.locator("form").filter({ has: partner.getByRole("button", { name: "Add counter" }) });
  await counter.locator('[name="name"]').fill("Test counter");
  await counter.locator('[name="town"]').selectOption("Kullu");
  await counter.locator('[name="area"]').fill("Dhalpur");
  await counter.locator('[name="addressLine"]').fill("1 Test Road, Kullu");
  await counter.getByRole("button", { name: "Add counter" }).click();
  await partner.getByText("Counter added").waitFor();

  await admin.goto(`${base}/admin/partners`);
  await admin.getByRole("link", { name: new RegExp(business) }).first().click();
  await admin.waitForURL(/\/admin\/partners\/.+/);
  await approveDocuments();
  await admin.getByRole("button", { name: "Approve", exact: true }).click();
  await admin.getByRole("alertdialog").getByRole("button", { name: "Approve" }).click();
  await admin.getByText("Partner approved").waitFor();
  check("an admin approves the documents, then the partner", true);

  const plate = `HP99-${run.slice(-6)}`;
  await partner.goto(`${base}/partner/vehicles/new`);
  await partner.locator('[name="category"]').selectOption("motorcycle");
  await partner.locator('[name="make"]').fill("Testmake");
  await partner.locator('[name="model"]').fill(`Rider ${run}`);
  await partner.locator('[name="registrationNumber"]').fill(plate);
  await partner.locator('[name="dailyRatePaise"]').fill("1500");
  await partner.locator('[name="securityDepositPaise"]').fill("3000");
  await partner.getByRole("button", { name: "Continue to photos" }).click();
  await partner.waitForURL(/\/partner\/vehicles\/[0-9a-f-]{36}/);
  const vehiclePath = new URL(partner.url()).pathname;

  const photos = await Promise.all(
    ["#844", "#484", "#448", "#884", "#488"].map(async (background, i) => ({ name: `bike-${i}.jpg`, mimeType: "image/jpeg", buffer: await sharp({ create: { width: 1600, height: 1200, channels: 3, background } }).jpeg().toBuffer() }))
  );
  const add = async (files) => {
    const [chooser] = await Promise.all([partner.waitForEvent("filechooser"), partner.getByRole("button", { name: "Add photos" }).click()]);
    await chooser.setFiles(files);
  };
  await add([{ name: "not-a-photo.jpg", mimeType: "image/jpeg", buffer: Buffer.from("just text") }]);
  await partner.getByRole("button", { name: "Dismiss" }).click();
  check("a file that isn't a photo is refused with a message", true);
  await add(photos);
  await partner.getByText("5 added.").waitFor();
  const second = await partner.getByRole("img", { name: "Photo 2" }).getAttribute("src");
  await partner.getByRole("button", { name: "Make photo 2 the cover" }).click();
  await partner.waitForFunction((src) => document.querySelector('img[alt="Photo 1"]')?.getAttribute("src") === src, second);
  await partner.waitForTimeout(800);
  await partner.reload();
  check("photos upload, and a new cover is kept", (await partner.getByRole("img", { name: "Photo 1" }).getAttribute("src")) === second);
  await uploadRequired();
  await partner.getByRole("button", { name: /^Submit/ }).click();
  await partner.getByText("Submitted for review").waitFor();
  await partner.screenshot({ path: "test-results/operations-vehicle.png", fullPage: true });

  await admin.goto(`${base}/admin/vehicles`);
  await admin.getByRole("link", { name: new RegExp(run) }).first().click();
  await admin.waitForURL(/\/admin\/vehicles\/.+/);
  await approveDocuments();
  await admin.getByRole("button", { name: "Approve and publish" }).click();
  await admin.getByRole("button", { name: "Publish", exact: true }).click();
  await admin.getByText("Vehicle is live").waitFor();
  check("an admin publishes the vehicle", true);

  const visitor = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  await visitor.goto(`${base}/motorcycles?town=Kullu`);
  await visitor.getByRole("link", { name: new RegExp(run) }).first().click();
  await visitor.waitForURL(/\/vehicles\/.+/);
  await visitor.locator('main img[src*="media"]').first().waitFor();
  check("travellers find it with its photos", true);
  check("the number plate isn't shown to them", !(await visitor.content()).includes(plate));
  await visitor.screenshot({ path: "test-results/operations-listing.png" });
  const listing = visitor.url();

  const other = await signIn(browser, base, "partner");
  check("another partner can't open it for editing", (await other.goto(base + vehiclePath)).status() === 404);
  await partner.goto(base + vehiclePath);
  await partner.getByRole("button", { name: /^Pause/ }).click();
  await partner.getByText("Listing paused").waitFor();
  check("pausing takes it off the site", (await visitor.goto(listing)).status() === 404);

  const customer = await signIn(browser, base, "customer");
  await customer.goto(`${base}/account/support`);
  await customer.locator('[name="category"]').selectOption({ index: 1 });
  await customer.locator('[name="subject"]').fill(`Question ${run}`);
  await customer.locator('[name="body"]').first().fill("Where do I collect the helmet?");
  await customer.getByRole("button", { name: "Send request" }).click();
  await customer.waitForURL(/\/account\/support\/.+/);
  await admin.goto(`${base}/admin/support`);
  await admin.getByRole("link", { name: new RegExp(`Question ${run}`) }).click();
  await admin.waitForURL(/\/admin\/support\/.+/);
  await admin.locator('[name="body"]').fill("Private: ask the partner first.");
  await admin.locator('[name="internal"]').check();
  await admin.getByRole("button", { name: "Save" }).click();
  await admin.getByText("Private: ask the partner first.").first().waitFor();
  await admin.reload();
  await admin.locator('[name="body"]').fill("At the counter, with the keys.");
  await admin.getByRole("button", { name: "Save" }).click();
  await admin.locator("section, div, li").filter({ hasText: "At the counter, with the keys." }).first().waitFor();
  await admin.waitForTimeout(800);
  await customer.reload();
  const thread = await customer.locator("main").innerText();
  check("support replies reach the traveller, and internal notes don't", thread.includes("At the counter") && !thread.includes("Private:"));

  await admin.goto(`${base}/admin/settings`);
  await admin.locator('[name="bookingsEnabled"]').check();
  await admin.getByRole("button", { name: "Save", exact: true }).click();
  await admin.waitForTimeout(1500);
  await admin.reload();
  check("bookings can't be opened while required items are missing", !(await admin.locator('[name="bookingsEnabled"]').isChecked()));
  await Promise.all([admin, partner, visitor, other, customer].map((p) => p.context().close()));
}
