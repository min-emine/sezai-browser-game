from __future__ import annotations

import threading
from typing import Any, Dict, List, Tuple

import cv2
import numpy as np

try:
    from datasets import load_dataset
    QUICKDRAW_DATASET_ERROR = None
except Exception as dataset_exc:  
    load_dataset = None
    QUICKDRAW_DATASET_ERROR = dataset_exc

QUICKDRAW_DATASET_NAME = "google/quickdraw"
QUICKDRAW_LABELS: Dict[str, str] = {
    'ağaç': 'tree',
    'güneş': 'sun',
    'çiçek': 'flower',
    'balık': 'fish',
    'kuş': 'bird',
    'araba': 'car',
    'ev': 'house',
    'kedi': 'cat',
    'köpek': 'dog',
    'yıldız': 'star',
}
QUICKDRAW_SAMPLES_PER_CLASS = 400
QUICKDRAW_SCORE_DECAY = 3.2
QUICKDRAW_MIN_SCORE = 0.24
LEVEL4_ALLOWED_WORDS = list(QUICKDRAW_LABELS.keys())

_quickdraw_index: Dict[str, np.ndarray] | None = None
_quickdraw_lock = threading.Lock()


def _vectorize_canvas_for_quickdraw(frame: np.ndarray) -> np.ndarray | None:
    if frame is None or frame.size == 0:
        return None
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    resized = cv2.resize(gray, (28, 28), interpolation=cv2.INTER_AREA)
    inverted = 255 - resized
    normalized = (inverted.astype(np.float32) / 255.0).reshape(-1)
    return normalized


def _score_from_distance(distance: float) -> float:
    return float(np.exp(-distance * QUICKDRAW_SCORE_DECAY))


def get_quickdraw_index() -> Dict[str, np.ndarray]:
    if load_dataset is None:
        raise RuntimeError(f"datasets kütüphanesi yüklenemedi: {QUICKDRAW_DATASET_ERROR}")

    global _quickdraw_index
    if _quickdraw_index is not None:
        return _quickdraw_index

    with _quickdraw_lock:
        if _quickdraw_index is not None:
            return _quickdraw_index

        vectors: List[np.ndarray] = []
        labels: List[str] = []

        for turkish_label, hf_config in QUICKDRAW_LABELS.items():
            split_spec = f"train[:{QUICKDRAW_SAMPLES_PER_CLASS}]"
            dataset = load_dataset(QUICKDRAW_DATASET_NAME, hf_config, split=split_spec)
            for example in dataset:
                image = example.get('image')
                if image is None:
                    continue
                if hasattr(image, 'convert'):
                    image = image.convert('L')
                array = np.array(image, dtype=np.float32) / 255.0
                vectors.append(array.reshape(-1))
                labels.append(turkish_label)

        if not vectors:
            raise RuntimeError('QuickDraw veri seti örnekleri yüklenemedi.')

        matrix = np.stack(vectors, axis=0).astype(np.float32)
        _quickdraw_index = {'vectors': matrix, 'labels': np.array(labels)}
    return _quickdraw_index


def generate_level4_predictions(frame: np.ndarray) -> List[Tuple[str, float]]:
    vector = _vectorize_canvas_for_quickdraw(frame)
    if vector is None:
        return []

    index = get_quickdraw_index()
    diffs = index['vectors'] - vector
    distances = np.linalg.norm(diffs, axis=1)

    best_scores: Dict[str, Dict[str, float]] = {}
    for label, distance in zip(index['labels'], distances):
        score = _score_from_distance(float(distance))
        current = best_scores.get(label)
        if current is None or distance < current['distance']:
            best_scores[label] = {'distance': float(distance), 'score': score}

    ordered = [
        (label, stats['score'])
        for label, stats in best_scores.items()
        if stats['score'] >= QUICKDRAW_MIN_SCORE
    ]
    ordered.sort(key=lambda item: item[1], reverse=True)
    return ordered
