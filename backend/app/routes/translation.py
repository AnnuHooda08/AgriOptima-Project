import logging
from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.services.translation import detect_language, translate

router = APIRouter()
logger = logging.getLogger(__name__)
Language = Literal["en", "hi", "pa"]


class TranslationRequest(BaseModel):
    text: str = Field(min_length=1, max_length=600)
    source: Literal["auto", "en", "hi", "pa"] = "auto"
    target: Language


class TranslationResponse(BaseModel):
    text: str
    source: Language
    fallback: bool


@router.post("/translate", response_model=TranslationResponse)
def translate_message(request: TranslationRequest):
    source = detect_language(request.text) if request.source == "auto" else request.source
    try:
        result, fallback = translate(request.text, source, request.target)
    except Exception as error:
        # Do not expose internal paths or user content in translation failures.
        logger.warning("Translation unavailable (%s)", type(error).__name__)
        result, fallback = request.text, True
    return TranslationResponse(text=result, source=source, fallback=fallback)
