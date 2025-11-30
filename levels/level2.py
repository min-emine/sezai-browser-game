from flask import Blueprint, jsonify, render_template, request

from services.image_utils import decode_base64_image
from services.tree_similarity import calculate_tree_similarity

level2_bp = Blueprint('level2', __name__)


@level2_bp.route('/level2')
def level2_page():
    return render_template('level2.html')


@level2_bp.route('/classify_drawing', methods=['POST'])
def classify_drawing():
    data = request.get_json(silent=True) or {}
    base64_img = data.get('image')

    if not base64_img:
        return jsonify({'similarity': 0, 'error': 'Missing image data'}), 400

    frame = decode_base64_image(base64_img)
    if frame is None:
        return jsonify({'similarity': 0, 'error': 'Invalid image data'}), 400

    similarity_percent = calculate_tree_similarity(frame)
    return jsonify({'similarity': similarity_percent})
