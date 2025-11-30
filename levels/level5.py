from flask import Blueprint, render_template

level5_bp = Blueprint('level5', __name__)


@level5_bp.route('/level5')
def level5_page():
    return render_template('level5.html')
