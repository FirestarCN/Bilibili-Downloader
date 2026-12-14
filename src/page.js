export async function inspectPage() {
  try {
    const url = new URL(location.href);
    const later = /^\/list\/watchlater\/?$/.test(url.pathname);
    const id = later
      ? url.searchParams.get("bvid")
      : url.pathname.match(/^\/video\/(BV\w+|av\d+)(?:\/|$)/i)?.[1];
    if (
      url.origin !== "https://www.bilibili.com" ||
      !/^(BV[0-9a-zA-Z]{10}|av\d+)$/.test(id || "")
    )
      return {
        error: later
          ? "请先在「稍后再看」中选中视频，等地址栏出现 bvid 后再读取。"
          : "请在普通视频或「稍后再看」播放页点击扩展图标。",
      };
    const p = Number(url.searchParams.get("p") || 1);
    async function api(path, args) {
      const r = await fetch(
        "https://api.bilibili.com/x/web-interface/" +
          path +
          "?" +
          new URLSearchParams(args),
        { credentials: "include", signal: AbortSignal.timeout(12000) },
      );
      const j = await r.json();
      if (j.code !== 0) throw Error(j.message);
      return j.data;
    }
    let info = window.__INITIAL_STATE__?.videoData;
    if (later || !info || ![info.bvid, "av" + info.aid].includes(id))
      info = await api(
        "view",
        id.startsWith("av") ? { aid: id.slice(2) } : { bvid: id },
      );
    const part = info.pages?.[p - 1],
      cid = part?.cid || (p === 1 && info.cid);
    if (!cid) throw Error("找不到当前分 P");
    let data;
    try {
      const r = await fetch(
        "https://api.bilibili.com/x/player/playurl?" +
          new URLSearchParams({
            bvid: info.bvid,
            cid,
            qn: 127,
            fnval: 4048,
            fourk: 1,
            fnver: 0,
          }),
        { credentials: "include", signal: AbortSignal.timeout(12000) },
      );
      data = (await r.json()).data;
    } catch {}
    if (
      !later &&
      !data?.dash &&
      performance.getEntriesByType("navigation")[0]?.name === location.href &&
      Number(info.cid) === Number(cid)
    )
      data = window.__playinfo__?.data;
    if (!data?.dash || data.is_preview || data.drm_type)
      throw Error("未找到可保存的完整 DASH 音视频流，请刷新视频页后重试");
    if (
      location.href !== url.href &&
      new URL(location.href).searchParams.get("bvid") !==
        url.searchParams.get("bvid")
    )
      throw Error("已切换视频，请重新读取");
    return {
      title:
        info.title + (info.pages?.length > 1 ? ` - P${p} ${part.part}` : ""),
      id: info.bvid,
      duration: data.dash.duration,
      video: data.dash.video,
      audio: data.dash.audio,
      labels: data.support_formats,
    };
  } catch (e) {
    return { error: "读取失败。" + e.message };
  }
}
