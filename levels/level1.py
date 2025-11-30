from __future__ import annotations

import base64
import math
import time

import cv2
import mediapipe as mp
import numpy as np
from flask import Blueprint, render_template
from flask_socketio import emit

level1_bp = Blueprint('level1', __name__)

mp_hands = mp.solutions.hands
hands = mp_hands.Hands(
    static_image_mode=False,
    max_num_hands=1,
    min_detection_confidence=0.7,
    min_tracking_confidence=0.5,
)
mp_drawing = mp.solutions.drawing_utils
mp_face_mesh = mp.solutions.face_mesh
face_mesh = mp_face_mesh.FaceMesh(
    static_image_mode=False,
    max_num_faces=1,
    refine_landmarks=True,
    min_detection_confidence=0.5,
    min_tracking_confidence=0.5,
)

WAVE_THRESHOLD = 5
wave_timer = 0.0
last_detection_time = time.time()

LEFT_EYE_IDX = [33, 160, 158, 133, 153, 144]
RIGHT_EYE_IDX = [362, 385, 387, 263, 373, 380]
BLINK_THRESHOLD = 0.21
BLINK_COOLDOWN = 0.8
last_blink_time = 0.0


@level1_bp.route('/')
def index() -> str:
    return render_template('index.html')


def _landmark_distance(p1, p2) -> float:
    return float(math.sqrt(((p1.x - p2.x) ** 2) + ((p1.y - p2.y) ** 2)))


def _eye_aspect_ratio(landmarks, indices) -> float:
    try:
        points = [landmarks[i] for i in indices]
    except IndexError:
        return 1.0

    vertical_1 = _landmark_distance(points[1], points[5])
    vertical_2 = _landmark_distance(points[2], points[4])
    horizontal = _landmark_distance(points[0], points[3])
    if horizontal == 0:
        return 1.0
    return (vertical_1 + vertical_2) / (2.0 * horizontal)


def _detect_blink(landmarks) -> bool:
    if not landmarks:
        return False
    left_ear = _eye_aspect_ratio(landmarks, LEFT_EYE_IDX)
    right_ear = _eye_aspect_ratio(landmarks, RIGHT_EYE_IDX)
    avg_ear = (left_ear + right_ear) / 2.0
    return avg_ear < BLINK_THRESHOLD


def register_level1_socketio(socketio) -> None:
    @socketio.on('video_frame')
    def handle_video_frame(data):
        global wave_timer, last_detection_time, last_blink_time

        try:
            base64_img = data.split(',')[1]
            nparr = np.frombuffer(base64.b64decode(base64_img), np.uint8)
            frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            frame_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        except Exception:
            emit('game_status', {'status': 'ERROR', 'progress': 0})
            return

        is_waving = False
        annotated_frame = frame.copy()

        results = hands.process(frame_rgb)
        face_results = face_mesh.process(frame_rgb)
        hand_payload = {'visible': False}

        if results.multi_hand_landmarks:
            is_waving = True
            first_hand = results.multi_hand_landmarks[0]
            xs = [lm.x for lm in first_hand.landmark]
            ys = [lm.y for lm in first_hand.landmark]
            min_x, max_x = min(xs), max(xs)
            min_y, max_y = min(ys), max(ys)
            span = max(max_x - min_x, max_y - min_y)
            center_x = (min_x + max_x) / 2
            center_y = (min_y + max_y) / 2
            hand_payload = {
                'visible': True,
                'x': float(np.clip(center_x, 0.0, 1.0)),
                'y': float(np.clip(center_y, 0.0, 1.0)),
                'size': float(np.clip(span, 0.01, 0.5)),
            }

            for hand_landmarks in results.multi_hand_landmarks:
                mp_drawing.draw_landmarks(
                    annotated_frame, hand_landmarks, mp_hands.HAND_CONNECTIONS
                )

        current_time = time.time()
        if face_results.multi_face_landmarks:
            blink_landmarks = face_results.multi_face_landmarks[0].landmark
            if _detect_blink(blink_landmarks):
                if current_time - last_blink_time >= BLINK_COOLDOWN:
                    last_blink_time = current_time
                    emit('blink_event', {'timestamp': current_time})

        time_diff = current_time - last_detection_time
        last_detection_time = current_time

        if is_waving:
            wave_timer += time_diff
        else:
            wave_timer = max(0, wave_timer - time_diff * 0.8)

        progress = min(100, (wave_timer / WAVE_THRESHOLD) * 100)

        game_status = 'WAITING'
        if is_waving:
            game_status = 'WAVING'

        if wave_timer >= WAVE_THRESHOLD:
            game_status = 'LEVEL_PASSED'
            progress = 100
            emit('level_up_message', {'message': "🎉 Level 1 Tamamlandı! El Tespiti Başarılı. 🎉"})

        _, buffer = cv2.imencode('.jpeg', annotated_frame, [cv2.IMWRITE_JPEG_QUALITY, 60])
        encoded_frame = base64.b64encode(buffer).decode('utf-8')

        emit('processed_frame', 'data:image/jpeg;base64,' + encoded_frame)
        emit('game_status', {'status': game_status, 'progress': progress})
        emit('hand_position', hand_payload)

    @socketio.on('connect')
    def handle_connect():
        print('Client connected')

    @socketio.on('disconnect')
    def handle_disconnect():
        print('Client disconnected')
