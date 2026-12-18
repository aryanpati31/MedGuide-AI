
import json
from pathlib import Path
from functools import lru_cache

import faiss
import numpy as np
from sentence_transformers import SentenceTransformer

from app.config import settings

INDEX_PATH = Path(settings.faiss_index_path)
METADATA_PATH = INDEX_PATH.with_suffix(".json")


@lru_cache(maxsize=1)
def get_embedding_model():
    return SentenceTransformer(settings.embedding_model)


def embed(texts):
    vectors = get_embedding_model().encode(
        texts,
        convert_to_numpy=True,
        normalize_embeddings=True
    )
    return np.asarray(vectors, dtype="float32")


def create_index():
    INDEX_PATH.parent.mkdir(parents=True, exist_ok=True)

    dimension = get_embedding_model().get_sentence_embedding_dimension()
    index = faiss.IndexFlatIP(dimension)

    return index, []


def add_to_index(index, metadata, texts, pages, filename):
    vectors = embed(texts)
    index.add(vectors)

    for text, page in zip(texts, pages):
        metadata.append({
            "page": page,
            "text": text,
            "file": filename
        })


def save_index(index, metadata):
    INDEX_PATH.parent.mkdir(parents=True, exist_ok=True)

    faiss.write_index(index, str(INDEX_PATH))

    with open(METADATA_PATH, "w", encoding="utf-8") as file:
        json.dump(metadata, file, ensure_ascii=False, indent=2)


def ensure_index():
    if not INDEX_PATH.exists() or not METADATA_PATH.exists():
        raise FileNotFoundError(
            "FAISS index not found. Run ingest.py first."
        )

    index = faiss.read_index(str(INDEX_PATH))

    with open(METADATA_PATH, "r", encoding="utf-8") as file:
        metadata = json.load(file)

    return index, metadata


def search_kb(query, top_k=5):
    try:
        index, metadata = ensure_index()
    except FileNotFoundError:
        return []

    if index.ntotal == 0:
        return []

    vector = embed([query])
    scores, indices = index.search(
        vector,
        min(top_k, index.ntotal)
    )

    results = []

    for score, idx in zip(scores[0], indices[0]):
        if idx < 0 or score < 0.30:
            continue

        item = metadata[idx]

        results.append({
            "page": item["page"],
            "text": item["text"],
            "score": round(float(score), 3),
            "source": "Gale Encyclopedia of Medicine (2002)"
        })

    return results
