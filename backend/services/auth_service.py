import hashlib
import json
import os
from pathlib import Path
from threading import Lock

from pymongo import MongoClient
from pymongo.errors import ServerSelectionTimeoutError


MONGO_URI = os.getenv('MONGO_URI', 'mongodb://localhost:27017')
DB_NAME = os.getenv('MONGO_DB_NAME', 'ai_research_assistant')
LOCAL_USERS_FILE = Path(__file__).resolve().parents[1] / 'uploads' / 'users.json'
_LOCAL_USERS_LOCK = Lock()


def get_client():
    return MongoClient(MONGO_URI, serverSelectionTimeoutMS=5000)


def get_users_collection():
    client = get_client()
    db = client[DB_NAME]
    return db['users']


def _hash_password(password: str) -> str:
    return hashlib.sha256(password.encode('utf-8')).hexdigest()


def _read_local_users():
    if not LOCAL_USERS_FILE.exists():
        return []
    try:
        return json.loads(LOCAL_USERS_FILE.read_text(encoding='utf-8'))
    except (OSError, json.JSONDecodeError):
        return []


def _write_local_users(users):
    LOCAL_USERS_FILE.parent.mkdir(parents=True, exist_ok=True)
    LOCAL_USERS_FILE.write_text(json.dumps(users, indent=2), encoding='utf-8')


def _create_local_user(payload):
    with _LOCAL_USERS_LOCK:
        users = _read_local_users()
        if any(user.get('email') == payload['email'] for user in users):
            raise ValueError('An account with this email already exists.')
        users.append(payload)
        _write_local_users(users)
    return payload


def _authenticate_local_user(email, password):
    with _LOCAL_USERS_LOCK:
        user = next((user for user in _read_local_users() if user.get('email') == email), None)
    if user and user.get('password_hash') == _hash_password(password):
        return {'name': user.get('name', ''), 'email': user.get('email', '')}
    return None


def create_user(user_data):
    payload = {
        'name': user_data.get('name', '').strip(),
        'email': user_data.get('email', '').strip().lower(),
        'password_hash': _hash_password(user_data.get('password', '')),
    }
    try:
        get_users_collection().insert_one(dict(payload))
        return payload
    except ServerSelectionTimeoutError:
        return _create_local_user(payload)


def authenticate_user(email: str, password: str):
    normalized_email = email.lower().strip()
    try:
        user = get_users_collection().find_one({'email': normalized_email})
    except ServerSelectionTimeoutError:
        return _authenticate_local_user(normalized_email, password)
    if not user:
        return None
    if user.get('password_hash') == _hash_password(password):
        return {
            'name': user.get('name', ''),
            'email': user.get('email', ''),
        }
    return None
