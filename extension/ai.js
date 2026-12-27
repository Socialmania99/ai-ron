let worker,
  seq = 0,
  pending = new Map();
export function stopModel() {
  worker?.terminate();
  worker = null;
  for (const entry of pending.values())
    entry.reject(new Error("Operation cancelled."));
  pending.clear();
}
export function model(task, input, opts = {}, progress = () => {}) {
  if (!worker) {
    worker = new Worker("compute.js", { type: "module" });
    worker.onmessage = ({ data: { id, value, error, info } }) => {
      const entry = pending.get(id);
      if (!entry) return;
      if (info) {
        entry.progress(info);
        return;
      }
      pending.delete(id);
      if (error) entry.reject(new Error(error));
      else entry.resolve(value);
    };
    worker.onerror = (event) => {
      console.error(event.message);
      stopModel();
    };
  }
  const id = ++seq;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject, progress });
    worker.postMessage({ id, task, input, opts });
  });
}
