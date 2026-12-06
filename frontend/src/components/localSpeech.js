import createEngine from "espeak-ng";
import wasmUrl from "espeak-ng/dist/espeak-ng.wasm?url";

export async function synthesizeSpeech(text, language, rate = 1) {
  const engine = await createEngine({
    locateFile: () => wasmUrl,
    arguments: ["-b", "1", "-v", language, "-s", String(Math.round(145 * rate)), "-w", "speech.wav", "--", text],
  });
  return engine.FS.readFile("speech.wav").slice().buffer;
}
