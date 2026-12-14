import {
  Input,
  MP4,
  UrlSource,
  Output,
  StreamTarget,
  Mp4OutputFormat,
  MkvOutputFormat,
  Mp3OutputFormat,
  EncodedAudioPacketSource,
  EncodedVideoPacketSource,
  EncodedPacketSink,
  Conversion,
} from "mediabunny";
import { registerMp3Encoder } from "@mediabunny/mp3-encoder";
globalThis[Symbol.for("@mediabunny/mp3-encoder:workerUrl")] =
  chrome.runtime.getURL("mp3.worker.js");
registerMp3Encoder();
export const domains = ["bilivideo.com", "bilivideo.cn"];
export function urls(t) {
  return [t.baseUrl, t.base_url, ...(t.backupUrl || t.backup_url || [])].filter(
    (x) => {
      try {
        const u = new URL(x);
        return (
          u.protocol === "https:" &&
          domains.some((d) => u.hostname.endsWith("." + d))
        );
      } catch {
        return false;
      }
    },
  );
}
export async function saveMedia(fmt, v, a, file, signal, progress) {
  const inputs = [];
  const open = (t) => {
    const list = urls(t);
    const fetchFn = async (_, init) => {
      for (const url of list) {
        signal.throwIfAborted();
        try {
          const r = await fetch(url, init);
          if (r.ok) return r;
          await r.body?.cancel();
        } catch (e) {
          if (init?.signal?.aborted) throw e;
        }
      }
      throw Error("媒体链接不可用，请重新读取或切换画质");
    };
    const input = new Input({
      formats: [MP4],
      source: new UrlSource(list[0], {
        fetchFn,
        maxCacheSize: 12 * 1024 * 1024,
        getRetryDelay: () => null,
      }),
    });
    inputs.push(input);
    return input;
  };
  const dispose = () => inputs.forEach((i) => i.dispose());
  signal.addEventListener("abort", dispose);
  try {
    if (fmt === "m4s" || fmt === "m4a") {
      const list = urls(fmt === "m4s" ? v : a);
      for (const url of list) {
        const r = await fetch(url, { signal }).catch(() => null);
        if (r?.status !== 200) continue;
        const total = Number(r.headers.get("content-length"));
        let size = 0;
        for await (const chunk of r.body) {
          await file.write(chunk);
          size += chunk.length;
          progress(total ? size / total : null);
        }
        if (!size || (total && size !== total)) throw Error("下载不完整");
        return;
      }
      throw Error("原始流不可用，请重新读取");
    }
    const target = new StreamTarget(
      new WritableStream({ write: (chunk) => file.write(chunk) }),
      { chunked: true, chunkSize: 2097152 },
    );
    const output = new Output({
      target,
      format:
        fmt === "mp3"
          ? new Mp3OutputFormat()
          : fmt === "mkv"
            ? new MkvOutputFormat()
            : new Mp4OutputFormat({ fastStart: false }),
    });
    const audio = open(a);
    if (fmt === "mp3") {
      const task = await Conversion.init({
        input: audio,
        output,
        audio: { codec: "mp3", bitrate: 192000 },
      });
      if (!task.isValid) throw Error("Edge 无法解码此音轨，请改用 M4A");
      task.onProgress = progress;
      await task.execute();
      return;
    }
    const tracks = await Promise.all([
      open(v).getPrimaryVideoTrack(),
      audio.getPrimaryAudioTrack(),
    ]);
    const streams = await Promise.all(
      tracks.map(async (t, i) => {
        if (!t) throw Error("缺少音频或视频轨道");
        const codec = await t.getCodec();
        const source = i
          ? new EncodedAudioPacketSource(codec)
          : new EncodedVideoPacketSource(codec);
        if (i) output.addAudioTrack(source);
        else output.addVideoTrack(source);
        return {
          source,
          decoderConfig: await t.getDecoderConfig(),
          duration: await t.computeDuration(),
          sink: new EncodedPacketSink(t),
        };
      }),
    );
    await output.start();
    await Promise.all(
      streams.map(async ({ source, decoderConfig, duration, sink }, i) => {
        let count = 0;
        for await (const packet of sink.packets()) {
          signal.throwIfAborted();
          await source.add(packet, count++ ? undefined : { decoderConfig });
          if (!i && count % 15 === 0) progress(packet.timestamp / duration);
        }
        if (!count) throw Error("轨道为空");
        source.close();
      }),
    );
    await output.finalize();
  } finally {
    signal.removeEventListener("abort", dispose);
    dispose();
  }
}
