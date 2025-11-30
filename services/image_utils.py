from typing import Optional

import base64
import cv2
import numpy as np


def decode_base64_image(data_uri: str) -> Optional[np.ndarray]:
    if not data_uri:
        return None

    try:
        payload = data_uri.split(',', 1)[1] if ',' in data_uri else data_uri
        image_bytes = base64.b64decode(payload)
        nparr = np.frombuffer(image_bytes, np.uint8)
        frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        return frame
    except Exception:
        return None
