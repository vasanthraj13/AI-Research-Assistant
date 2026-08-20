import logging

from flask import Flask, jsonify, request
from flask_cors import CORS

from routes.upload import upload_bp
from routes.rag import rag_bp
from routes.documents import documents_bp
from routes.academic import academic_bp
from services.auth_service import authenticate_user, create_user
from services.security import sanitize_name, validate_email, validate_password

app = Flask(__name__)
logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(name)s %(message)s')
app.logger.setLevel(logging.INFO)
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024
CORS(app)

app.register_blueprint(upload_bp, url_prefix='/api/upload')
app.register_blueprint(rag_bp, url_prefix='/api/rag')
app.register_blueprint(documents_bp, url_prefix='/api/documents')
app.register_blueprint(academic_bp, url_prefix='/api/academic')


@app.get('/')
def health_check():
    return jsonify({
        'status': 'ok',
        'message': 'AI Research Assistant backend is running.'
    })


@app.post('/api/auth/signup')
def signup():
    payload = request.get_json(silent=True) or {}
    name = (payload.get('name') or '').strip()
    email = (payload.get('email') or '').strip().lower()
    password = payload.get('password') or ''

    if not name or not email or not password:
        return jsonify({'error': 'Name, email and password are required.'}), 400
    if not validate_email(email):
        return jsonify({'error': 'Please provide a valid email address.'}), 400
    if not validate_password(password):
        return jsonify({'error': 'Password must be at least 8 characters and contain uppercase, lowercase, and a number.'}), 400

    name = sanitize_name(name)
    user = create_user({'name': name, 'email': email, 'password': password})
    return jsonify({'message': 'User created', 'user': {'name': user['name'], 'email': user['email']}})


@app.post('/api/auth/login')
def login():
    payload = request.get_json(silent=True) or {}
    email = (payload.get('email') or '').strip().lower()
    password = payload.get('password') or ''

    user = authenticate_user(email, password)
    if not user:
        return jsonify({'error': 'Invalid credentials'}), 401

    return jsonify({'message': 'Login successful', 'user': user})


@app.errorhandler(ValueError)
def handle_value_error(error):
    return jsonify({'error': str(error)}), 409


@app.errorhandler(Exception)
def handle_unexpected_error(error):
    app.logger.exception('Unhandled request error: %s', error)
    return jsonify({'error': 'The server could not complete that request.'}), 500


if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
