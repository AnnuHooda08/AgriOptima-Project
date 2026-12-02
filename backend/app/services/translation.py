"""Local CPU translation. Prediction inputs and outputs never pass through this service."""

import os
import re
from functools import lru_cache
from pathlib import Path
from threading import Lock

CHECKPOINTS = {
    "en-inc": "27e9217e4acb5d504f27e59d753e4c0c9939a03e",
    "inc-en": "b237db6975a3f7973fb149adc7166bfa30f8f224",
}
TARGET_TAGS = {"hi": ">>hin<<", "pa": ">>pan_Guru<<"}
SCRIPTS = {"en": r"[A-Za-z]", "hi": r"[\u0904-\u0939]", "pa": r"[\u0a05-\u0a39]"}
# Preserve numbers, currency, percentages, units and named data sources.
PROTECTED_TOKENS = re.compile(
    r"[+-]?\d+(?:[.,]\d+)*|[%₹]|°[CF]?|"
    r"(?<!\w)(?:t/ha|kg/ha|Rs\.|ha|qtl|mm|kg|pH|AGMARKNET|NABCONS)(?!\w)"
)
MODEL_DIR = Path(os.getenv("AGRI_TRANSLATION_MODELS", "~/.cache/agrioptima/translation")).expanduser()
INFERENCE_LOCK = Lock()


def detect_language(text: str) -> str:
    """Identify the dominant supported script. Latin text is treated as English."""
    counts = {language: len(re.findall(script, text)) for language, script in SCRIPTS.items()}
    return max(counts, key=counts.get)


@lru_cache(maxsize=2)
def load_model(direction: str):
    from transformers import MarianMTModel, MarianTokenizer

    model_name = f"opus-mt-{direction}"
    local = MODEL_DIR / model_name
    model_path = str(local) if (local / "pytorch_model.bin").is_file() else f"Helsinki-NLP/{model_name}"
    options = {"local_files_only": True, "revision": CHECKPOINTS[direction]}
    tokenizer = MarianTokenizer.from_pretrained(model_path, **options)
    model = MarianMTModel.from_pretrained(model_path, **options)
    return tokenizer, model.eval()


def run_model(text: str, target: str) -> str:
    import torch

    tokenizer, model = load_model("inc-en" if target == "en" else "en-inc")
    model_input = f"{TARGET_TAGS[target]} {text}" if target in TARGET_TAGS else text
    encoded = tokenizer(model_input, return_tensors="pt")
    if encoded.input_ids.shape[1] > 512:
        raise ValueError("Text exceeds the translation model context.")
    with torch.inference_mode():
        output = model.generate(**encoded, max_new_tokens=384, num_beams=4)
    return tokenizer.decode(output[0], skip_special_tokens=True).strip()


@lru_cache(maxsize=512)
def translate(text: str, source: str, target: str) -> tuple[str, bool]:
    if source == target:
        return text, False
    with INFERENCE_LOCK:
        # The checkpoints support both Indic languages through English.
        intermediate = run_model(text, "en") if source != "en" and target != "en" else text
        result = run_model(intermediate, target)
    if not re.search(SCRIPTS[target], result) or PROTECTED_TOKENS.findall(text) != PROTECTED_TOKENS.findall(result):
        return text, True
    return result, False


if __name__ == "__main__":
    from huggingface_hub import snapshot_download

    for direction, revision in CHECKPOINTS.items():
        snapshot_download(
            f"Helsinki-NLP/opus-mt-{direction}",
            revision=revision,
            allow_patterns=["*.json", "*.spm", "pytorch_model.bin"],
        )
