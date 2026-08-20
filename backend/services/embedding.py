import hashlib
import math
import re


def create_embedding(text):
    normalized = (text or '').strip().lower()
    vector = [0.0] * 64
    for token in re.findall(r'[a-z0-9]+', normalized):
        digest = hashlib.sha256(token.encode('utf-8')).digest()
        index = int.from_bytes(digest[:2], 'big') % len(vector)
        vector[index] += 1.0 if digest[2] % 2 else -1.0
    magnitude = math.sqrt(sum(value * value for value in vector)) or 1.0
    return {
        'vector': [round(value / magnitude, 6) for value in vector],
        'embedding_size': len(vector),
        'fingerprint': hashlib.sha256(normalized.encode('utf-8')).hexdigest()
    }
