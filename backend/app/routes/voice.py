"""Transcribe short Hindi and Punjabi field measurements."""
import io
import logging
import os
import threading
import wave
from functools import lru_cache
from typing import Literal

import numpy as np
from fastapi import APIRouter, HTTPException, Request
from starlette.concurrency import run_in_threadpool

router = APIRouter()
log = logging.getLogger(__name__)
sample_rate = 16000
duration_limit = 12
byte_limit = sample_rate * duration_limit * 2 + 256
transcribing = threading.BoundedSemaphore(1)


@lru_cache(maxsize=1)
def model():
    from faster_whisper import WhisperModel

    return WhisperModel(os.getenv("AGRI_VOICE_MODEL", "small"), device="cpu", compute_type="int8")


def transcribe(audio, language):
    if not transcribing.acquire(blocking=False):
        raise HTTPException(429, "Voice entry is busy. Try again in a moment.")
    try:
        segments, _ = model().transcribe(
            audio, language=language, beam_size=3, condition_on_previous_text=False,
            vad_filter=True, vad_parameters={"min_speech_duration_ms": 120},
        )
        return " ".join(segment.text.strip() for segment in segments).strip()
    except HTTPException:
        raise
    except Exception:
        log.exception("AgriOptima voice transcription is unavailable")
        raise HTTPException(503, "Voice entry is unavailable. You can still type the value.") from None
    finally:
        transcribing.release()


@router.post("/voice/transcribe")
async def voice(request: Request, language: Literal["hi", "pa"]):
    if request.headers.get("content-type", "").split(";", 1)[0] != "audio/wav":
        raise HTTPException(415, "Send a WAV voice recording.")
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > byte_limit:
            raise HTTPException(413, "Record one value in under 12 seconds.")
        body.extend(chunk)
    try:
        with wave.open(io.BytesIO(body), "rb") as recording:
            if (recording.getnchannels(), recording.getsampwidth(), recording.getframerate()) != (1, 2, sample_rate):
                raise ValueError
            frames = recording.getnframes()
            if not 0 < frames <= sample_rate * duration_limit:
                raise ValueError
            pcm = recording.readframes(frames)
            if len(pcm) != frames * 2:
                raise ValueError
    except (EOFError, ValueError, wave.Error):
        raise HTTPException(422, "The voice recording could not be read.") from None
    audio = np.frombuffer(pcm, dtype="<i2").astype(np.float32) / 32768.0
    transcript = await run_in_threadpool(transcribe, audio, language)
    if not transcript:
        raise HTTPException(422, "No speech was detected. Try saying one value clearly.")
    return {"transcript": transcript}
