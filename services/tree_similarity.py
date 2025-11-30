import cv2
import numpy as np


def calculate_tree_similarity(frame: np.ndarray) -> int:
    if frame is None or frame.size == 0:
        return 0

    height, width = frame.shape[:2]
    total_pixels = max(1, height * width)

    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    _, drawing_mask = cv2.threshold(gray, 235, 255, cv2.THRESH_BINARY_INV)
    kernel = np.ones((3, 3), np.uint8)
    drawing_mask = cv2.morphologyEx(drawing_mask, cv2.MORPH_OPEN, kernel)
    drawing_mask = cv2.medianBlur(drawing_mask, 3)
    drawn_pixels = cv2.countNonZero(drawing_mask)

    if drawn_pixels < 300:
        return 0

    coverage_score = min(1.0, drawn_pixels / (0.02 * total_pixels))

    hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)

    leaf_ranges = [
        (np.array([35, 40, 30], dtype=np.uint8), np.array([95, 255, 255], dtype=np.uint8)),
        (np.array([95, 30, 30], dtype=np.uint8), np.array([140, 255, 255], dtype=np.uint8)),
    ]
    trunk_ranges = [
        (np.array([5, 40, 20], dtype=np.uint8), np.array([30, 255, 200], dtype=np.uint8)),
        (np.array([0, 50, 50], dtype=np.uint8), np.array([10, 255, 200], dtype=np.uint8)),
    ]

    leaf_mask = np.zeros_like(drawing_mask)
    for lower, upper in leaf_ranges:
        leaf_mask = cv2.bitwise_or(leaf_mask, cv2.inRange(hsv, lower, upper))

    trunk_mask = np.zeros_like(drawing_mask)
    for lower, upper in trunk_ranges:
        trunk_mask = cv2.bitwise_or(trunk_mask, cv2.inRange(hsv, lower, upper))

    leaf_mask = cv2.bitwise_and(leaf_mask, drawing_mask)
    trunk_mask = cv2.bitwise_and(trunk_mask, drawing_mask)

    upper_limit = int(height * 0.65)
    lower_start = int(height * 0.4)

    upper_drawn_pixels = max(1, cv2.countNonZero(drawing_mask[:upper_limit, :]))
    lower_drawn_pixels = max(1, cv2.countNonZero(drawing_mask[lower_start:, :]))

    leaf_upper_pixels = cv2.countNonZero(leaf_mask[:upper_limit, :])
    trunk_lower_pixels = cv2.countNonZero(trunk_mask[lower_start:, :])

    leaf_ratio = min(1.0, leaf_upper_pixels / upper_drawn_pixels)
    trunk_ratio = min(1.0, trunk_lower_pixels / lower_drawn_pixels)

    structure_score = 0.5 * leaf_ratio + 0.5 * trunk_ratio
    color_balance = min(1.0, (leaf_upper_pixels + trunk_lower_pixels) / drawn_pixels)

    composite_score = (0.45 * coverage_score) + (0.35 * structure_score) + (0.2 * color_balance)
    similarity = int(round(min(1.0, composite_score) * 100))
    return similarity
