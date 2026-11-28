from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Optional
from backend.anki_bridge import gateway_status, add_sentence_to_anki, add_sentences_bulk_to_anki
from backend import claude_translator

router = APIRouter(prefix="/api/anki")

class SentenceModel(BaseModel):
    sentence: str
    translation: Optional[str] = ""

class BulkSentenceItem(BaseModel):
    sentence: str
    translation: Optional[str] = ""

class BulkSentenceModel(BaseModel):
    items: List[BulkSentenceItem]

@router.api_route("/status", methods=["GET", "HEAD"])
def get_anki_status():
    return gateway_status()

@router.post("/add-sentence")
def add_sentence(data: SentenceModel):
    res = add_sentence_to_anki(data.sentence, data.translation)
    if res.get("success"):
        return res
    if "duplicate" in str(res.get("error", "")).lower():
        return {"success": True, "duplicate": True}
    raise HTTPException(status_code=400, detail=res.get("error", "Failed to add card"))

@router.post("/add-sentences-bulk")
def add_sentences_bulk(data: BulkSentenceModel):
    items = [
        {"sentence": item.sentence.strip(), "translation": (item.translation or "").strip()}
        for item in data.items
        if item.sentence.strip()
    ]
    if not items:
        return {"success": True, "count": 0, "total": 0, "skipped": 0}

    missing_indices = [i for i, item in enumerate(items) if not item["translation"]]
    if missing_indices:
        translations = claude_translator.translate_sentences_batch(
            [items[i]["sentence"] for i in missing_indices],
        )
        for idx, trans in zip(missing_indices, translations):
            if trans:
                items[idx]["translation"] = trans

    res = add_sentences_bulk_to_anki(items)
    if res.get("success"):
        return res
    raise HTTPException(status_code=400, detail=res.get("error", "Failed to bulk add cards"))
