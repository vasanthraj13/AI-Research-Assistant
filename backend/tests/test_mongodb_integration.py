from types import SimpleNamespace

from services import auth_service


class DummyCollection:
    def __init__(self):
        self.docs = []

    def find_one(self, query):
        for doc in self.docs:
            if doc.get('email') == query.get('email'):
                return doc
        return None

    def insert_one(self, document):
        self.docs.append(document)
        return SimpleNamespace(inserted_id='dummy-id')


def test_create_user_stores_a_hashed_record(monkeypatch):
    collection = DummyCollection()
    monkeypatch.setattr(auth_service, 'get_users_collection', lambda: collection)

    user = auth_service.create_user({
        'name': 'Asha',
        'email': 'asha@example.com',
        'password': 'secret123'
    })

    assert user['email'] == 'asha@example.com'
    assert user['password_hash']
    assert collection.docs[0]['email'] == 'asha@example.com'


def test_authenticate_user_returns_user_when_password_matches(monkeypatch):
    collection = DummyCollection()
    monkeypatch.setattr(auth_service, 'get_users_collection', lambda: collection)
    auth_service.create_user({
        'name': 'Asha',
        'email': 'asha@example.com',
        'password': 'secret123'
    })

    authenticated = auth_service.authenticate_user('asha@example.com', 'secret123')

    assert authenticated is not None
    assert authenticated['email'] == 'asha@example.com'
