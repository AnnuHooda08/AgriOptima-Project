async function readImage(image) {
  const [{ createWorker }, { default: workerPath }, { default: corePath }, { default: languageUrl }] =
    await Promise.all([
      import("tesseract.js"),
      import("tesseract.js/dist/worker.min.js?url"),
      import("tesseract.js-core/tesseract-core-lstm.wasm.js?url"),
      import("@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz?url"),
    ]);
  const langPath = new URL(".", new URL(languageUrl, window.location.href)).href.replace(/\/$/, "");
  const worker = await createWorker("eng", 1, { workerPath, corePath, langPath });
  try {
    const { data } = await worker.recognize(image);
    return data.text;
  } finally {
    await worker.terminate();
  }
}

async function pdfText(page) {
  const content = await page.getTextContent();
  // PDF tables frequently store each cell as its own text item.
  const rows = new Map();
  for (const item of content.items) {
    if (!item.str?.trim()) continue;
    const y = item.transform[5];
    const row = [...rows.keys()].find(line => Math.abs(line - y) <= 3) ?? y;
    if (!rows.has(row)) rows.set(row, []);
    rows.get(row).push(item);
  }
  return [...rows.entries()].sort(([a], [b]) => b - a)
    .map(([, items]) => items.sort((a, b) => a.transform[4] - b.transform[4]).map(item => item.str).join(" "))
    .join("\n");
}

export async function extractSoilCard(file) {
  if (/\.(?:jpe?g|png|webp)$/i.test(file.name)) return readImage(file);
  const pdfjs = await import("pdfjs-dist");
  const { default: workerUrl } = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const task = pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false });
  try {
    const document = await task.promise;
    if (document.numPages > 4) throw new Error("Too many pages");
    const pages = [];
    for (let index = 1; index <= document.numPages; index += 1) {
      const page = await document.getPage(index);
      const text = await pdfText(page);
      if (text.replace(/\s/g, "").length >= 35) {
        pages.push(text);
        continue;
      }
      const canvas = window.document.createElement("canvas");
      const full = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: Math.min(2.5, 2200 / Math.max(full.width, full.height)) });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport }).promise;
      pages.push(await readImage(canvas));
    }
    return pages.join("\n");
  } finally {
    await task.destroy();
  }
}
