import { inspectPage } from "./page.js";
import { saveMedia, urls, domains } from "./media.js";
const $ = (s) => document.querySelector(s),
  status = $("p"),
  bar = $("progress"),
  form = $("fieldset"),
  retry = $("#retry"),
  cancel = $("#cancel");
let info,
  format = "mp4";
const formats = {
  mp4: "视频 · 含声音",
  mkv: "视频 · 含声音",
  m4s: "原视频轨 · 无声",
  m4a: "原音频 · AAC",
  mp3: "音频 · 192 kbps",
};
function select(f) {
  format = f;
  for (const b of $("#options").children)
    b.setAttribute("aria-pressed", b.value === f);
  $("#quality").hidden = ["mp3", "m4a"].includes(f);
  $("#sound").hidden = f === "m4s";
}
for (const [key, label] of Object.entries(formats)) {
  const b = document.createElement("button");
  b.value = key;
  b.append(key.toUpperCase());
  b.appendChild(document.createElement("small")).textContent = label;
  b.onclick = () => select(key);
  $("#options").append(b);
}
async function load() {
  retry.disabled = form.disabled = true;
  bar.hidden = true;
  status.textContent = "";
  $("#meta").textContent = "正在读取当前分 P…";
  $("#title").textContent = "准备下载";
  try {
    const tabId = Number(new URLSearchParams(location.search).get("tab"));
    const tab = await chrome.tabs.get(tabId);
    if (!tab.url?.startsWith("https://www.bilibili.com/video/"))
      throw Error("请打开 B 站普通视频播放页，再点击扩展图标。");
    const [r] = await chrome.scripting.executeScript({
      target: { tabId },
      world: "MAIN",
      func: inspectPage,
    });
    info = r.result;
    if (!info || info.error) throw Error(info?.error || "请刷新视频页后重试");
    await chrome.declarativeNetRequest.updateSessionRules({
      removeRuleIds: [1],
      addRules: [
        {
          id: 1,
          action: {
            type: "modifyHeaders",
            requestHeaders: [
              {
                header: "Referer",
                operation: "set",
                value: "https://www.bilibili.com/",
              },
            ],
          },
          condition: {
            initiatorDomains: [chrome.runtime.id],
            requestDomains: domains,
            resourceTypes: ["xmlhttprequest"],
          },
        },
      ],
    });
    const avc = (t) => Number(t.codecs?.startsWith("avc"));
    info.video = (info.video || [])
      .filter((t) => urls(t).length)
      .sort(
        (a, b) =>
          b.height - a.height || avc(b) - avc(a) || b.bandwidth - a.bandwidth,
      );
    info.audio = (info.audio || [])
      .filter((t) => urls(t).length && t.codecs?.startsWith("mp4a"))
      .sort((a, b) => b.bandwidth - a.bandwidth);
    const rate = (t) => Math.round(t.bandwidth / 1000) + " kbps";
    $("#video").replaceChildren(
      ...info.video.map(
        (t, i) =>
          new Option(
            `${info.labels?.find((x) => x.quality === t.id)?.new_description || t.height + "p"} · ${t.width}×${t.height} · ${{ 7: "H.264", 12: "HEVC", 13: "AV1" }[t.codecid] || t.codecs} · ${rate(t)}`,
            i,
          ),
      ),
    );
    $("#audio").replaceChildren(
      ...info.audio.map((t, i) => new Option("AAC · " + rate(t), i)),
    );
    for (const b of $("#options").children)
      b.disabled =
        (!info.video.length && !["m4a", "mp3"].includes(b.value)) ||
        (!info.audio.length && b.value !== "m4s");
    const first = [...$("#options").children].find((b) => !b.disabled);
    if (!first) throw Error("没有找到支持的轨道");
    select(first.value);
    $("#title").textContent = info.title;
    $("#meta").textContent =
      info.id +
      "  /  " +
      Math.floor(info.duration / 60) +
      " 分 " +
      Math.floor(info.duration % 60) +
      " 秒";
    form.disabled = false;
  } catch (e) {
    $("#title").textContent = "未能读取视频";
    $("#meta").textContent = "Fire's Bilibili Downloader";
    status.textContent = e.message;
  } finally {
    retry.disabled = false;
  }
}
retry.onclick = load;
load();
$("#save").onclick = async () => {
  const controller = new AbortController();
  let file;
  cancel.onclick = () => controller.abort();
  try {
    const suggestedName =
      info.title.replace(/[\\/:*?"<>|\x00-\x1f]/g, "_").slice(0, 95) +
      "." +
      format;
    const handle = await showSaveFilePicker({ suggestedName });
    form.disabled = retry.disabled = true;
    file = await handle.createWritable();
    bar.hidden = cancel.hidden = false;
    const update = (n) => {
      if (n == null) bar.removeAttribute("value");
      else bar.value = Math.min(0.999, Math.max(0, n));
      status.textContent =
        "正在下载并处理 " +
        format.toUpperCase() +
        (n == null ? "" : " · " + Math.floor(bar.value * 100) + "%");
    };
    update(null);
    await saveMedia(
      format,
      info.video[$("#video").value],
      info.audio[$("#audio").value],
      file,
      controller.signal,
      update,
    );
    controller.signal.throwIfAborted();
    cancel.hidden = true;
    await file.close();
    bar.value = 1;
    status.textContent = "已保存 " + handle.name;
  } catch (e) {
    await file?.abort().catch(() => {});
    bar.hidden = true;
    status.textContent =
      controller.signal.aborted || e.name === "AbortError"
        ? "已取消"
        : "保存失败，" + e.message;
  } finally {
    cancel.hidden = true;
    retry.disabled = form.disabled = false;
  }
};
