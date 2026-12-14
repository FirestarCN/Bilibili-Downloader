const { chromium } = require("playwright-core"),
  fs = require("fs"),
  path = require("path"),
  { execFileSync } = require("child_process");
const ext = path.resolve("Edge-Bili");
const ff = (...args) =>
  execFileSync(
    path.resolve(
      __dirname,
      "node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe",
    ),
    ["-loglevel", "error", "-y", ...args],
  );
(async () => {
  const ctx = await chromium.launchPersistentContext("", {
    channel: "msedge",
    headless: true,
    args: ["--disable-extensions-except=" + ext, "--load-extension=" + ext],
  });
  try {
    const worker =
      ctx.serviceWorkers()[0] ||
      (await ctx.waitForEvent("serviceworker", { timeout: 8000 }));
    const page = await ctx.newPage();
    page.on("pageerror", (e) => console.log(e.message));
    const url = new URL("index.html?tab=1", worker.url()).href;
    const temp = fs.mkdtempSync(require("os").tmpdir() + "\\test-media-");
    process.chdir(temp);
    ff(
      "-f",
      "lavfi",
      "-i",
      "testsrc2=size=320x180:duration=4",
      "-c:v",
      "libx264",
      "-movflags",
      "dash",
      "v.mp4",
    );
    ff(
      "-f",
      "lavfi",
      "-i",
      "sine=duration=4",
      "-c:a",
      "aac",
      "-movflags",
      "dash",
      "a.mp4",
    );
    await page.route("https://test.bilivideo.com/**", (route) => {
      const req = route.request(),
        buf = fs.readFileSync(path.basename(req.url())),
        range = req.headers().range;
      if (!range) return route.fulfill({ body: buf });
      const [s, e] = range.slice(6).split("-");
      const end = Math.min(Number(e || buf.length - 1), buf.length - 1);
      return route.fulfill({
        status: 206,
        headers: { "content-range": `bytes ${s}-${end}/${buf.length}` },
        body: buf.subarray(+s, end + 1),
      });
    });
    await page.addInitScript(() => {
      chrome.tabs.get = async () => ({
        url: "https://www.bilibili.com/video/BVtest",
      });
      chrome.scripting.executeScript = async () => [
        {
          result: {
            title: "初冬的海岸线 · P2 日落时分",
            id: "BVtest",
            duration: 4,
            video: [
              {
                baseUrl: "https://test.bilivideo.com/v.mp4",
                codecs: "avc1",
                height: 180,
                width: 320,
                bandwidth: 128000,
              },
            ],
            audio: [
              {
                baseUrl: "https://test.bilivideo.com/a.mp4",
                codecs: "mp4a.40.2",
                bandwidth: 128000,
              },
            ],
          },
        },
      ];
      window.showSaveFilePicker = async ({ suggestedName }) =>
        (await navigator.storage.getDirectory()).getFileHandle(suggestedName, {
          create: true,
        });
    });
    await page.goto(url);
    await page.waitForFunction(
      () => !document.querySelector("#retry").disabled,
    );
    require("node:assert/strict").equal(
      await page.title(),
      "Fire's Bilibili Downloader · 保存音视频",
    );
    if (process.env.UPDATE_SCREENSHOT) {
      await page.setViewportSize({ width: 720, height: 840 });
      await page.screenshot({
        path: path.join(__dirname, "preview.png"),
        fullPage: true,
      });
    }
    for (const f of ["mp4", "mkv", "mp3", "m4a", "m4s"]) {
      await page.click(`button[value=${f}]`, { timeout: 2000 });
      await page.click("#save");
      await page.waitForFunction(
        (f) =>
          document.querySelector("p").textContent.endsWith("." + f) ||
          document.querySelector("p").textContent.includes("失败"),
        f,
        { timeout: 12000 },
      );
      console.log(await page.innerText("p"));
      if (!(await page.innerText("p")).includes("已保存")) {
        process.exitCode = 1;
        continue;
      }
      const bytes = await page.evaluate(
        async (f) =>
          Array.from(
            new Uint8Array(
              await (
                await (
                  await (
                    await navigator.storage.getDirectory()
                  ).getFileHandle("初冬的海岸线 · P2 日落时分." + f)
                ).getFile()
              ).arrayBuffer(),
            ),
          ),
        f,
      );
      fs.writeFileSync("out." + f, Buffer.from(bytes));
      ff(
        "-xerror",
        "-i",
        "out." + f,
        ...(["mp4", "mkv"].includes(f) ? ["-map", "0:v", "-map", "0:a"] : []),
        "-f",
        "null",
        "-",
      );
    }
  } finally {
    await ctx.close();
  }
})();
