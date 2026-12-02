import createEngine from "espeak-ng";
import wasmUrl from "espeak-ng/dist/espeak-ng.wasm?url";

export async function synthesizeSpeech(text, language) {
  const engine = await createEngine({
    locateFile: () => wasmUrl,
    arguments: ["-b", "1", "-v", language, "-s", "145", "-w", "speech.wav", "--", text],
  });
  return engine.FS.readFile("speech.wav").slice().buffer;
}
