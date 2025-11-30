from flask import Blueprint, jsonify, render_template, request

from services.image_utils import decode_base64_image
from services.quickdraw import LEVEL4_ALLOWED_WORDS, generate_level4_predictions

level4_bp = Blueprint('level4', __name__)


@level4_bp.route('/level4')
def level4_page():
    return render_template('level4.html', allowed_words=LEVEL4_ALLOWED_WORDS)


@level4_bp.route('/level4/analyze_drawing', methods=['POST'])
def analyze_level4_drawing():
    data = request.get_json(silent=True) or {}
    base64_img = data.get('image')

    frame = decode_base64_image(base64_img)
    if frame is None:
        return jsonify({'predictions': [], 'captions': [], 'error': 'Geçersiz çizim verisi'}), 400

    try:
        scored_predictions = generate_level4_predictions(frame)
    except RuntimeError as exc:  
        return jsonify({'predictions': [], 'error': str(exc)}), 500

    payload = [
        {'word': label, 'score': float(round(score, 4))}
        for label, score in scored_predictions[:5]
    ]
    return jsonify({'predictions': payload})
