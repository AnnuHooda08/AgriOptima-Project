import os
import re
from typing import Annotated, Literal
from xml.sax.saxutils import escape

import requests
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, StringConstraints

from app.routes.auth import limit, origin_guard

router = APIRouter()
VOICES = {"hi": ("hi-IN", "hi-IN-SwaraNeural"), "pa": ("pa-IN", "pa-IN-OjasNeural")}
NO_STORE = {"Cache-Control": "no-store"}


class NarrationRequest(BaseModel):
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=900)]
    language: Literal["hi", "pa"]
    slow: bool = False


@router.post("/narration", dependencies=[Depends(origin_guard)])
def narrate(payload: NarrationRequest, request: Request) -> Response:
    key = os.getenv("AZURE_SPEECH_KEY", "").strip()
    region = os.getenv("AZURE_SPEECH_REGION", "").strip()
    if not key or not re.fullmatch(r"[a-z0-9]{1,32}", region):
        return Response(status_code=204, headers=NO_STORE)

    limit(request, "narration", 30)
    locale, voice = VOICES[payload.language]
    rate = "-25%" if payload.slow else "-8%"
    text = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", payload.text)
    ssml = (
        f'<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="{locale}">'
        f'<voice name="{voice}"><prosody rate="{rate}">{escape(text)}</prosody></voice></speak>'
    )
    try:
        result = requests.post(
            f"https://{region}.tts.speech.microsoft.com/cognitiveservices/v1",
            data=ssml.encode("utf-8"),
            headers={
                "Ocp-Apim-Subscription-Key": key,
                "Content-Type": "application/ssml+xml",
                "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
                "User-Agent": "AgriOptima",
            },
            timeout=(2, 4),
            allow_redirects=False,
        )
        if result.status_code != 200 or not result.content:
            raise HTTPException(502, "Narration service unavailable.", headers=NO_STORE)
    except requests.RequestException:
        raise HTTPException(502, "Narration service unavailable.", headers=NO_STORE) from None
    return Response(result.content, media_type="audio/mpeg", headers=NO_STORE)
