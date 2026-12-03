import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const routes = [
  { path: "/", portrait: false },
  { path: "/about/", portrait: true },
];
const themes = ["light", "dark"] as const;

for (const width of [375, 768, 1024, 1440, 1920, 2560]) {
  for (const { path, portrait } of routes) {
    test(`${path} has one seamless 4 px matrix in both themes at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({
        colorScheme: "light",
        reducedMotion: "reduce",
      });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);

      const band = page.locator(".hero__band");
      const matrix = await band.evaluate((element) => {
        const { left, right, top, bottom, height } =
          element.getBoundingClientRect();
        const art = element.parentElement!.getBoundingClientRect();
        const title = element
          .closest(".hero__body")!
          .querySelector(".hero__title")!
          .getBoundingClientRect();
        const wings = [...element.children].map((wing) => {
          const rect = wing.getBoundingClientRect();
          return {
            left: rect.left,
            right: rect.right,
            top: rect.top,
            bottom: rect.bottom,
            width: rect.width,
            mask: getComputedStyle(wing).maskSize,
          };
        });
        return {
          left,
          right,
          top,
          bottom,
          height,
          art: art.toJSON(),
          title: title.toJSON(),
          wings,
        };
      });
      const [leftWing, rightWing] = matrix.wings;
      expect(matrix.left).toBe(0);
      expect(matrix.right).toBe(width);
      expect(matrix.height % 4).toBe(0);
      expect(leftWing.right).toBe(matrix.art.left);
      expect(rightWing.left).toBe(matrix.art.right);
      expect(leftWing.left).toBeGreaterThanOrEqual(0);
      expect(leftWing.left).toBeLessThan(4);
      expect(rightWing.right).toBeLessThanOrEqual(width);
      expect(width - rightWing.right).toBeLessThan(4);
      if (width < 576) {
        expect(matrix.title.top).toBeGreaterThan(matrix.bottom);
      } else {
        expect(matrix.title.left - matrix.art.left).toBe(16);
        expect(matrix.bottom - matrix.title.bottom).toBe(16);
        expect(matrix.title.height % 4).toBe(0);
        expect(matrix.title.width % 4).toBe(0);
      }
      for (const wing of matrix.wings) {
        expect(wing.width % 4).toBe(0);
        expect(wing.top).toBe(matrix.top);
        expect(wing.bottom).toBe(matrix.bottom);
        expect(wing.mask).toBe("8192px 512px");
      }

      const art = page.locator(".dots-box .dot-picture");
      await expect(art).toHaveAttribute("aria-hidden", "true");
      await expect(art.locator(".dot-picture__still")).toHaveCSS(
        "mask-size",
        "8192px 512px",
      );
      const light = await band.screenshot();
      await page.getByRole("button", { name: "Switch to dark" }).click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      expect((await band.screenshot()).equals(light)).toBe(true);

      const edgeCapture = await page.screenshot({
        clip: {
          x: 0,
          y: matrix.top - 1,
          width,
          height: matrix.height + 2,
        },
      });
      const pixels = await page.evaluate(
        async ({ png, width, leftWing, rightWing, portrait }) => {
          const image = new Image();
          image.src = `data:image/png;base64,${png}`;
          await image.decode();
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = image.height;
          const ctx = canvas.getContext("2d")!;
          ctx.drawImage(image, 0, 0);
          const { data } = ctx.getImageData(0, 0, width, image.height);
          const pixel = (x: number, y: number) => (y * width + x) * 4;
          const rgb = (i: number) =>
            (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
          const linear = Array.from({ length: 256 }, (_, value) => {
            const srgb = value / 255;
            return srgb <= 0.04045
              ? srgb / 12.92
              : ((srgb + 0.055) / 1.055) ** 2.4;
          });
          let straight = true;
          let blackPixels = 0;
          let peakWing = 0;
          let maxChannelDifference = 0;
          for (let x = 0; x < width; x++) {
            const pageColor = rgb(0);
            straight &&=
              rgb(pixel(x, 0)) === pageColor &&
              rgb(pixel(x, image.height - 1)) === pageColor &&
              rgb(pixel(x, 1)) !== pageColor &&
              rgb(pixel(x, image.height - 2)) !== pageColor;
          }
          for (let y = 1; y < image.height - 1; y++) {
            for (let x = 0; x < width; x++) {
              const offset = pixel(x, y);
              if (rgb(offset) === 0) blackPixels++;
              if (x >= leftWing.right && x < rightWing.left) continue;
              const luminance =
                0.2126 * linear[data[offset]] +
                0.7152 * linear[data[offset + 1]] +
                0.0722 * linear[data[offset + 2]];
              peakWing = Math.max(peakWing, luminance);

              const wing = x < leftWing.right ? leftWing : rightWing;
              if (x < wing.left || x >= wing.right) continue;
              const phase = (x - wing.left) % 4;
              const artEdge = x < leftWing.right ? wing.right : wing.left - 4;
              const expected = portrait
                ? pixel(artEdge + phase, y)
                : pixel(wing.left + phase, 1 + ((y - 1) % 4));
              for (let channel = 0; channel < 3; channel++) {
                maxChannelDifference = Math.max(
                  maxChannelDifference,
                  Math.abs(data[offset + channel] - data[expected + channel]),
                );
              }
            }
          }
          return { straight, blackPixels, peakWing, maxChannelDifference };
        },
        {
          png: edgeCapture.toString("base64"),
          width,
          leftWing,
          rightWing,
          portrait,
        },
      );
      expect(pixels.straight).toBe(true);
      expect(pixels.blackPixels).toBe(0);
      if (portrait) {
        expect(pixels.peakWing).toBeGreaterThan(0.2);
      } else {
        expect(pixels.peakWing).toBeLessThanOrEqual(0.35);
      }
      // Mobile resamples the still and its isolated edge column separately.
      expect(pixels.maxChannelDifference).toBeLessThanOrEqual(
        portrait && width === 375 ? 4 : 0,
      );
    });
  }
}

for (const width of [375, 1440, 1920]) {
  test(`Home and About pass axe in both themes at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const colorScheme of themes) {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      for (const { path } of routes) {
        await page.goto(path);
        expect((await new AxeBuilder({ page }).analyze()).violations).toEqual(
          [],
        );
      }
    }
  });
}

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  for (const width of [375, 1440]) {
    test(`both themes load the static 4 px art and full-width band at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const { path, portrait } of routes) {
        const crop = width === 375 ? "mobile-129x43" : "wide-192x64";
        const assetName = portrait
          ? `c6-cool-sage-shared-${crop}`
          : "meter-dark-120x40";
        for (const colorScheme of themes) {
          await page.emulateMedia({ colorScheme });
          const asset = page.waitForResponse(
            (response) =>
              new URL(response.url()).pathname === `/hero/${assetName}.png`,
          );
          await page.goto(path);
          expect([200, 304]).toContain((await asset).status());
          await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
          await expect(page.locator(".hero__band")).toHaveCSS(
            "width",
            `${width}px`,
          );
          await expect(page.locator(".dots-box .dot-picture__still")).toHaveCSS(
            "mask-size",
            "8192px 512px",
          );
          await expect(page.locator(".dots-box canvas")).toHaveCount(0);
          await expect(page.locator(".hero-wrap button")).toHaveCount(0);
        }
      }
    });
  }
});

test("the matrix study route is excluded from the build", async ({
  request,
}) => {
  expect((await request.get("/dev/dark-matrix/")).status()).toBe(404);
});
