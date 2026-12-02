import React, { useEffect, useRef, useState } from "react";
import { Square, Volume2 } from "lucide-react";
import { useLanguage } from "../i18n";

let stopActiveAudio;

export default function ListenButton({ text, pageGuide = false }) {
  const { language, t } = useLanguage();
  const [voices, setVoices] = useState([]);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  const ownPlayback = useRef(null);
  const speech = window.speechSynthesis;
  const voice = voices.find(item => item.lang.toLowerCase().split(/[-_]/)[0] === language);

  useEffect(() => {
    if (!speech) return;
    const update = () => setVoices(speech.getVoices());
    update();
    speech.addEventListener("voiceschanged", update);
    return () => speech.removeEventListener("voiceschanged", update);
  }, [speech]);

  useEffect(() => {
    setError(false);
    return () => ownPlayback.current?.();
  }, [text, language]);

  const nativeVoice = speech && window.SpeechSynthesisUtterance && (voice || language === "en");
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  const localSpeech = AudioContext && (language === "hi" || language === "pa");
  if (!nativeVoice && !localSpeech) return null;

  async function toggleAudio() {
    const wasPlaying = Boolean(ownPlayback.current);
    stopActiveAudio?.();
    if (wasPlaying) return;

    setError(false);
    let cancel = () => {};

    function finish() {
      if (stopActiveAudio !== stop) return;
      stopActiveAudio = null;
      ownPlayback.current = null;
      setPlaying(false);
    }
    function stop() {
      finish();
      cancel();
    }

    function fail() {
      if (ownPlayback.current !== stop) return;
      stop();
      setError(true);
    }

    stopActiveAudio = stop;
    ownPlayback.current = stop;
    setPlaying(true);

    try {
      if (localSpeech) {
        const context = new AudioContext();
        cancel = () => { void context.close().catch(() => {}); };
        const [, { synthesizeSpeech }] = await Promise.all([context.resume(), import("./localSpeech")]);
        if (ownPlayback.current !== stop) return;
        const wav = await synthesizeSpeech(text, language);
        if (ownPlayback.current !== stop) return;
        const audio = await context.decodeAudioData(wav);
        if (ownPlayback.current !== stop) return;
        const source = context.createBufferSource();
        source.buffer = audio;
        source.connect(context.destination);
        source.onended = () => {
          if (ownPlayback.current === stop) stop();
        };
        source.start();
        return;
      }

      const message = new SpeechSynthesisUtterance(text);
      message.lang = voice?.lang ?? "en-IN";
      if (voice) message.voice = voice;
      message.onend = finish;
      message.onerror = fail;
      cancel = () => speech.cancel();
      speech.speak(message);
    } catch {
      fail();
    }
  }

  const label = t(playing ? "Stop audio" : pageGuide ? "Listen to page guide" : "Listen to result");
  const Icon = playing ? Square : Volume2;
  return (
    <>
      <button type="button" className={pageGuide ? "farm-nav-link farm-listen" : "btn btn-secondary result-listen"}
        aria-label={label} title={pageGuide ? label : undefined} onClick={toggleAudio}>
        <Icon size={19} aria-hidden="true" />
        {!pageGuide && label}
      </button>
      {error && <span className="listen-error" role="status">{t("Audio could not play. Try again.")}</span>}
    </>
  );
}
