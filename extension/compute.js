// Only bundled assets are read. Provide chunked weights to Transformers as a virtual local file.
const asset = (path) => new URL(path, import.meta.url).href;
const read = fetch.bind(self);
const chunksReady = read(asset("models/chunks.json")).then((r) => r.json());
let chunks = {};
async function weights(name) {
  return new Blob(
    await Promise.all(
      chunks[name].map(async (part) => {
        const r = await read(asset("models/" + part));
        if (!r.ok)
          throw Error(
            "Missing model part. Extract the whole ZIP and try again.",
          );
        return r.blob();
      }),
    ),
  );
}
self.fetch = async (url, ...rest) => {
  const full = typeof url === "string" ? asset(url) : url.url || url.href;
  const name = full.slice(asset("models/").length);
  if (full.startsWith(asset("models/")) && chunks[name]) {
    const blob = await weights(name);
    return new Response(blob, {
      headers: { "content-length": String(blob.size) },
    });
  }
  return read(url, ...rest);
};
let llama, ort, flite, transcriber, translator, language, matte;
async function compute(task, input, opts, progress) {
  chunks = await chunksReady;
  if (task === "say") {
    const { WASI, File, OpenFile, PreopenDirectory, ConsoleStdout } =
      await import("./vendor/wasi.js");
    flite ??= await WebAssembly.compileStreaming(fetch("vendor/flite.wasm"));
    const out = new File([]),
      stdout = ConsoleStdout.lineBuffered(console.log);
    const wasi = new WASI(
      [
        "flite",
        "-voice",
        opts.voice || "slt",
        "-set",
        "duration_stretch=" + 1 / (opts.rate || 1),
        "-set",
        "int_f0_target_mean=" + Number(opts.pitch || 135),
        "-t",
        input,
        "-o",
        "voice.wav",
      ],
      [],
      [
        new OpenFile(new File([])),
        stdout,
        stdout,
        new PreopenDirectory(".", [["voice.wav", out]]),
      ],
    );
    const inst = await WebAssembly.instantiate(flite, {
      wasi_snapshot_preview1: wasi.wasiImport,
    });
    wasi.start(inst);
    if (out.data.length < 46)
      throw Error("Use English text to generate speech.");
    return out.data;
  }
  if (task === "chat") {
    const { Wllama } = await import("./vendor/llama.js");
    if (!llama) {
      progress("Loading SmolLM2 from this extension…");
      const instance = new Wllama(
        { default: asset("vendor/wllama.wasm") },
        { suppressNativeLog: true },
      );
      await instance.loadModel([await weights("local.gguf")], {
        n_threads: 1,
        n_ctx: 2048,
        n_gpu_layers: 0,
      });
      llama = instance;
    }
    progress("Drafting on this device…");
    const res = await llama.createChatCompletion({
      messages: [
        {
          role: "system",
          content:
            opts.role ||
            "You are a helpful assistant. Answer directly in clear, concise English.",
        },
        { role: "user", content: input },
      ],
      max_tokens: opts.max || 215,
      temperature: opts.temp ?? 0.35,
      top_k: 35,
      top_p: 0.9,
      repeat_penalty: 1.14,
    });
    return res.choices[0].message.content.trim();
  }
  if (!ort) {
    ort = await import("./vendor/transformers.js");
    const { env } = ort;
    env.allowRemoteModels = false;
    env.allowLocalModels = true;
    env.localModelPath = asset("models/");
    env.useBrowserCache = false;
    env.useFS = false;
    Object.assign(env.backends.onnx.wasm, {
      wasmPaths: asset("vendor/"),
      numThreads: 1,
      proxy: false,
    });
  }
  const local = { dtype: "q8", device: "wasm", local_files_only: true };
  if (task === "mask") {
    matte ??= await ort.AutoModel.from_pretrained("modnet", local);
    const size = 512 * 512,
      pixels = new Float32Array(3 * size);
    for (let i = 0; i < size; i++)
      for (let c = 0; c < 3; c++)
        pixels[c * size + i] = input[i * 4 + c] / 127.5 - 1;
    const result = await matte({
      input: new ort.Tensor("float32", pixels, [1, 3, 512, 512]),
    });
    return Object.values(result)[0].data;
  }
  if (task === "stt") {
    progress("Loading Whisper Tiny • English");
    transcriber ??= await ort.pipeline(
      "automatic-speech-recognition",
      "whisper-tiny.en",
      local,
    );
    progress("Listening locally…");
    const result = await transcriber(input, {
      chunk_length_s: 28,
      stride_length_s: 4,
      return_timestamps: true,
    });
    return (
      result.chunks
        ?.map(
          (c) =>
            "[" +
            Math.floor(c.timestamp[0] / 60) +
            ":" +
            String(Math.floor(c.timestamp[0] % 60)).padStart(2, "0") +
            "] " +
            c.text.trim(),
        )
        .join("\n") || result.text
    );
  }
  if (task === "hi" || task === "es") {
    if (language !== task) {
      await translator?.dispose();
      translator = null;
      language = task;
    }
    translator ??= await ort.pipeline(
      "translation",
      "opus-mt-en-" + task,
      local,
    );
    const blocks = input
      .split(/\n+|(?<=[.!?])\s+/)
      .filter((x) => x.trim())
      .flatMap((x) => x.match(/[\s\S]{1,350}(?:\s|$)|[\s\S]{1,350}/g) || []);
    const lines = [];
    for (const block of blocks) {
      progress(
        "Translating section " + (lines.length + 1) + " of " + blocks.length,
      );
      lines.push(
        (
          await translator(block.trim(), { max_new_tokens: 256, num_beams: 2 })
        )[0].translation_text,
      );
    }
    return lines.join("\n");
  }
  throw Error("Unknown operation");
}
let queue = Promise.resolve();
onmessage = ({ data: { id, task, input, opts } }) => {
  queue = queue.then(async () => {
    try {
      postMessage({
        id,
        value: await compute(task, input, opts, (info) =>
          postMessage({ id, info }),
        ),
      });
    } catch (err) {
      postMessage({ id, error: err.message || String(err) });
    }
  });
};
