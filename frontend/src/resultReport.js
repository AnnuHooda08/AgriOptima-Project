import { jsPDF } from "jspdf";

const scriptFonts = { hi: "Noto Sans Devanagari", pa: "Noto Sans Gurmukhi" };
const pageWidth = 1190;
const pageHeight = 1684;
const margin = 84;
const contentWidth = pageWidth - 2 * margin;
const pageBottom = pageHeight - 126;
const ink = "#203b2c";
const muted = "#44574b";
const paper = "#fffef9";

function wrap(context, value, maxWidth) {
  const lines = [];
  let line = "";
  for (const word of String(value).trim().split(/\s+/)) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && context.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export async function createResultReport({ language, kind, title, details, value, sections }) {
  const script = scriptFonts[language];
  const family = script ? `"${script}", sans-serif` : "sans-serif";
  const sample = [title, details, value, JSON.stringify(sections)].join(" ");
  if (script) {
    const fonts = await Promise.all([
      document.fonts.load(`400 30px "${script}"`, sample),
      document.fonts.load(`700 40px "${script}"`, sample),
    ]);
    if (fonts.some(loaded => !loaded.length)) throw new Error("Report font unavailable");
  }

  const canvas = document.createElement("canvas");
  canvas.lang = language;
  canvas.width = pageWidth;
  canvas.height = pageHeight;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Report canvas unavailable");

  const pdf = new jsPDF({ format: "a4", compress: true });
  pdf.setProperties({ title: `AgriOptima - ${title}`, creator: "AgriOptima" });
  const pages = [];
  let page = 1;
  let y;

  function textBlock(text, size, weight, maxWidth) {
    const font = `${weight} ${size}px ${family}`;
    context.font = font;
    return { font, lines: wrap(context, text, maxWidth), lineHeight: size * 1.36, maxWidth };
  }

  function paint(block, x, top, color = ink) {
    context.font = block.font;
    context.fillStyle = color;
    for (const [index, line] of block.lines.entries()) {
      context.fillText(line, x, top + (index + 0.81) * block.lineHeight, block.maxWidth);
    }
    return block.lines.length * block.lineHeight;
  }

  function startPage() {
    context.fillStyle = paper;
    context.fillRect(0, 0, pageWidth, pageHeight);
    context.fillStyle = "#2a513a";
    context.fillRect(0, 0, pageWidth, 16);
    paint(textBlock("AgriOptima", 31, 700, contentWidth), margin, 48);
    y = 126;
  }

  function addPage() {
    context.fillStyle = "#dce4d6";
    context.fillRect(margin, pageBottom + 30, contentWidth, 2);
    paint(textBlock(String(page), 24, 700, 100), margin, pageBottom + 48, muted);
    if (page > 1) pdf.addPage();
    const image = canvas.toDataURL("image/jpeg", 0.92);
    pages.push(image);
    pdf.addImage(image, "JPEG", 0, 0, 210, 297);
  }

  function ensureRoom(height) {
    if (y + height <= pageBottom) return;
    addPage();
    page += 1;
    startPage();
  }

  startPage();
  y += paint(textBlock(title, 51, 700, contentWidth), margin, y) + 12;
  y += paint(textBlock(details, 32, 400, contentWidth), margin, y, muted) + 22;

  const result = textBlock(value, 59, 700, contentWidth - 56);
  const resultHeight = result.lines.length * result.lineHeight + 36;
  context.fillStyle = "#e9f1e2";
  context.fillRect(margin, y, contentWidth, resultHeight);
  paint(result, margin + 28, y + 16, "#1b5539");
  y += resultHeight + 30;

  for (const section of sections) {
    const heading = textBlock(section.heading, 35, 700, contentWidth);
    ensureRoom(heading.lines.length * heading.lineHeight + 112);
    y += paint(heading, margin, y) + 10;

    if (section.text) {
      const note = textBlock(section.text, 29, 400, contentWidth);
      ensureRoom(note.lines.length * note.lineHeight);
      y += paint(note, margin, y, muted);
    }

    const labelWidth = Math.round(contentWidth * 0.39);
    for (const [index, [key, value]] of (section.rows ?? []).entries()) {
      const label = textBlock(key, 27, 700, labelWidth - 28);
      const data = textBlock(value, 27, 400, contentWidth - labelWidth - 24);
      const rowHeight = Math.max(label.lines.length * label.lineHeight, data.lines.length * data.lineHeight) + 22;
      ensureRoom(rowHeight);
      context.fillStyle = index % 2 ? "#fcfcf7" : "#f0f3ea";
      context.fillRect(margin, y, contentWidth, rowHeight);
      paint(label, margin + 12, y + 10);
      paint(data, margin + labelWidth, y + 10, muted);
      y += rowHeight;
    }
    y += 25;
  }
  addPage();
  return {
    pages,
    download: () => pdf.save(`agrioptima-${kind}-report-${language}.pdf`),
  };
}
