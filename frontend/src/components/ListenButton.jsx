import React, { useEffect, useRef, useState } from "react";
import { Square, Volume2 } from "lucide-react";
import { useLanguage } from "../i18n";

let stopActiveAudio;

export default function ListenButton({ text, pageGuide = false }) {
  const { language, t } = useLanguage();
  const [voices, setVoices] = useState([]);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  const ownPlayback = useRef(null);
  const speech = window.speechSynthesis;
  const locale = `${language}-IN`;
  const voice = voices.find(item => item.lang.replace("_", "-").toLowerCase() === locale.toLowerCase())
    ?? voices.find(item => item.lang.toLowerCase().split(/[-_]/)[0] === language);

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

  async function toggleAudio(rate = 1) {
    const wasPlaying = Boolean(ownPlayback.current);
    stopActiveAudio?.();
    if (wasPlaying && rate === 1) return;

    setError(false);
    let cancel = () => {};

    function finish() {
      if (stopActiveAudio !== stop) return;
      stopActiveAudio = null;
      ownPlayback.current = null;
      setPlaying(false);
      setLoading(false);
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

    let context;
    let resumed;
    try {
      if (localSpeech) {
        context = new AudioContext();
        resumed = context.resume();
      }
    } catch {
      if (context) void context.close().catch(() => {});
      context = null;
    }
    const controller = new AbortController();
    let cancelNative = () => {};
    cancel = () => {
      controller.abort();
      cancelNative();
      if (context) void context.close().catch(() => {});
    };

    async function playBuffer(buffer) {
      const audio = await context.decodeAudioData(buffer);
      await resumed;
      if (ownPlayback.current !== stop) return;
      const source = context.createBufferSource();
      source.buffer = audio;
      source.connect(context.destination);
      source.onended = () => {
        if (ownPlayback.current === stop) stop();
      };
      setLoading(false);
      source.start();
    }

    async function playOffline() {
      if (ownPlayback.current !== stop) return;
      if (!context) return fail();
      setLoading(true);
      try {
        const { synthesizeSpeech } = await import("./localSpeech");
        if (ownPlayback.current !== stop) return;
        await playBuffer(await synthesizeSpeech(text, language, rate));
      } catch {
        fail();
      }
    }

    if (context) {
      // Start the context in the click handler so buffered audio can play on mobile.
      void resumed.catch(() => {});
      setLoading(true);
      const timeout = setTimeout(() => controller.abort(), 5500);
      try {
        const response = await fetch("/api/narration", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, language, slow: rate < 1 }),
          signal: controller.signal,
        });
        if (response.ok && response.headers.get("content-type")?.startsWith("audio/")) {
          const buffer = await response.arrayBuffer();
          if (ownPlayback.current !== stop) return;
          await playBuffer(buffer);
          return;
        }
      } catch {
        // The matching device voice or bundled speech can still read the result.
      } finally {
        clearTimeout(timeout);
      }
    }

    if (ownPlayback.current !== stop) return;
    if (!nativeVoice) {
      await playOffline();
      return;
    }

    try {
      const message = new SpeechSynthesisUtterance(text);
      message.lang = voice?.lang ?? locale;
      message.rate = 0.92 * rate;
      if (voice) message.voice = voice;
      message.onstart = () => {
        if (ownPlayback.current === stop) setLoading(false);
      };
      message.onend = () => {
        if (ownPlayback.current === stop) stop();
      };
      message.onerror = () => { void playOffline(); };
      cancelNative = () => speech.cancel();
      speech.speak(message);
    } catch {
      await playOffline();
    }
  }

  const label = t(playing ? "Stop audio" : pageGuide ? "Listen to page guide" : "Listen to result");
  const Icon = playing ? Square : Volume2;
  return (
    <>
      <button type="button" className={pageGuide ? "farm-nav-link farm-listen" : "btn btn-secondary result-listen"}
        aria-label={label} title={pageGuide ? label : undefined} onClick={() => toggleAudio()}>
        <Icon size={19} aria-hidden="true" />
        {!pageGuide && label}
      </button>
      {!pageGuide && <button type="button" className="btn btn-secondary result-listen result-listen-slow"
        aria-label={t("Listen slowly")} onClick={() => toggleAudio(0.8)}>
        {t("Listen slowly")}
      </button>}
      {loading && <span className="listen-error" role="status">{t("Preparing audio…")}</span>}
      {error && <span className="listen-error" role="status">{t("Audio could not play. Try again.")}</span>}
    </>
  );
}
