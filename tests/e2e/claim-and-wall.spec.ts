import { test, expect } from "@playwright/test";

test.describe("Bounty Wall happy path: claim, pay (test mode), appears on wall", () => {
  test("founder claims a bounty, completes test UPI checkout, and sees poster on the wall", async ({
    page,
  }) => {
    const uniqueName = `LassoTestApp-${Date.now().toString().slice(-4)}`;
    const uniqueUrl = `https://${uniqueName.toLowerCase()}.com`;

    // 1. Visit home page & confirm wall, search bar toggle, input placeholder & custom territory dropdown render
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Claim #1 for|Claim your spot/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /Most Wanted/i }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Search products and territories" }).click();
    await expect(
      page.getByPlaceholder("Search products and territories..."),
    ).toBeVisible();
    await page.getByPlaceholder("Search products and territories...").fill("AI");
    await expect(
      page.getByRole("link", { name: /AI Agents & Infrastructure/i }).first(),
    ).toBeVisible();
    await page.getByRole("button", { name: "Close search" }).click();
    await expect(
      page.getByPlaceholder("Your product URL or @handle"),
    ).toBeVisible();
    await page.getByRole("button", { name: "Territory" }).click();
    await expect(page.getByRole("listbox", { name: "Select territory" })).toBeVisible();
    await page.getByRole("option", { name: /AI Agents & Infrastructure/i }).click();

    // 2. Navigate to /post claim flow (when Hero input is empty)
    await page.getByRole("button", { name: /Post Bounty/i }).click();
    await expect(page).toHaveURL(/\/post/);

    // 3. Step 1: Product details
    await page.getByLabel("Product Name *").fill(uniqueName);
    await page
      .getByLabel("Tagline *")
      .fill("Automated wanted poster test product");
    await page.getByLabel("HTTPS URL or @handle *").fill(uniqueUrl);
    await page
      .getByLabel("Territory *")
      .selectOption("ai-agents-infrastructure");
    await page
      .getByLabel("Description (optional)")
      .fill("Playwright end-to-end test listing.");
    await page.getByRole("button", { name: /Next: Logo Upload/i }).click();

    // 4. Step 2: Logo upload (valid tiny 1x1 PNG)
    const pngBase64 =
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    await page.getByLabel("Upload product logo").setInputFiles({
      name: "logo.png",
      mimeType: "image/png",
      buffer: Buffer.from(pngBase64, "base64"),
    });
    await page.getByRole("button", { name: /Next: Set Bounty/i }).click();

    // 5. Step 3: Set Bounty (choose Claim #1 so it ranks #1 on AI Agents wall) & submit
    await page.getByRole("button", { name: /Claim #1 in AI Agents/i }).click();
    await page.getByLabel(/Phone/i).fill("9876543210");
    await page.getByRole("button", { name: /Pay \$/i }).click();

    // 6. Redirected to YouPI-PG test checkout -> Complete Test Payment (RECONCILED webhook)
    await expect(page).toHaveURL(/\/checkout\/test/);
    await expect(page.getByText("YOUPI-PG TEST MODE (UPI)")).toBeVisible();
    await expect(page.getByText(/UPI Scan Amount: ₹/i)).toBeVisible();
    await page
      .getByRole("button", { name: /Complete Test Payment/i })
      .click();

    // 7. Redirected to poster page with celebration banner
    await expect(page).toHaveURL(/\/poster\/.*\?payment=success/);
    await expect(page.getByText(/BOUNTY CLAIMED!/i)).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: uniqueName })).toBeVisible();

    const posterPath = new URL(page.url()).pathname;
    const posterSlug = posterPath.replace("/poster/", "");

    // Verify dynamic OG image and embeddable badge SVG render 200 OK
    const ogResponse = await page.request.get(`/api/og/${posterSlug}`);
    expect(ogResponse.status()).toBe(200);
    expect(ogResponse.headers()["content-type"]).toContain("image/png");

    const badgeResponse = await page.request.get(`/badge/${posterSlug}.svg`);
    expect(badgeResponse.status()).toBe(200);
    expect(badgeResponse.headers()["content-type"]).toContain("image/svg+xml");

    // 8. Verify poster appears on the AI Agents territory wall at #1
    await page.goto("/territory/ai-agents-infrastructure");
    await expect(page.getByText(uniqueName).first()).toBeVisible();
    await expect(page.getByText("MOST WANTED").first()).toBeVisible();

    // 9. Verify poster appears on global Most Wanted wall (without timer countdown), hover claim pill, & see details view
    await page.goto("/");
    await expect(page.getByText(uniqueName).first()).toBeVisible();
    await expect(page.getByText(/\d+d \d+h left/i)).toHaveCount(0);
    await expect(page.getByRole("link", { name: /Claim #1 for \$/i }).first()).toBeAttached();

    await page.getByRole("link", { name: "see details" }).first().click();
    await expect(page).toHaveURL(/\/poster\//);
    await expect(page.getByText("Territory Rank", { exact: true })).toBeVisible();
    await expect(page.getByText("Overall", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "About this ranking" })).toBeVisible();

    await page.goto("/territories");
    await expect(
      page.getByRole("heading", { level: 1, name: "Territories" }),
    ).toBeVisible();
    await expect(page.getByText(uniqueName).first()).toBeVisible();

    // 10. Raising an already-live URL via Hero charges ONLY the difference
    await page.goto("/");
    await page.getByPlaceholder("Your product URL or @handle").fill(uniqueUrl);
    await page.getByRole("button", { name: "Territory" }).click();
    await page.getByRole("option", { name: /AI Agents & Infrastructure/i }).click();
    await page.getByRole("button", { name: "Increase bounty by $1" }).click();
    await page.getByRole("button", { name: /Post Bounty/i }).click();

    await expect(page.getByRole("heading", { name: "Confirm this rank" })).toBeVisible();
    await expect(page.getByText("Due now (difference)")).toBeVisible();
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: /Continue to checkout/i }).click();
    await expect(page).toHaveURL(/\/checkout\/test\?.*amountCents=200\b/);
  });

  test("quick-claim from hero input opens Confirm this rank modal and launches YouPI-PG checkout", async ({
    page,
  }) => {
    await page.goto("/");
    const postBtn = page.getByRole("button", { name: /Post Bounty/i });
    await expect(postBtn).toBeDisabled();

    await page
      .getByPlaceholder("Your product URL or @handle")
      .fill("quickhero.io");
    await expect(postBtn).toBeDisabled();

    await page.getByRole("button", { name: "Territory" }).click();
    await page.getByRole("option", { name: /AI Agents & Infrastructure/i }).click();
    await expect(postBtn).toBeEnabled();
    await postBtn.click();

    // Confirmation modal opens right on homepage
    await expect(
      page.getByRole("heading", { name: "Confirm this rank" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Terms of Service" })).toBeVisible();

    const continueBtn = page.getByRole("button", {
      name: /Continue to checkout/i,
    });
    await expect(continueBtn).toBeDisabled();

    await page.getByRole("checkbox").check();
    await expect(continueBtn).toBeEnabled();
    await continueBtn.click();

    await expect(page).toHaveURL(/\/checkout\/test/);
    await expect(page.getByText("YOUPI-PG TEST MODE (UPI)")).toBeVisible();
  });
});
