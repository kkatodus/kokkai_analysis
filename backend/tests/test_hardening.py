"""API hardening (DEV-16 / H3): fail-closed auth, id validation, generic errors,
donation limits, docs off outside local/dev, masked settings.

Run from backend/: python -m pytest tests -q   (needs httpx for TestClient)
"""
import importlib
import json
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "app"))

from core import config as config_module  # noqa: E402
from core.storage import S3Storage  # noqa: E402

API_KEY = "test-key"
ENV_VARS = (
	"ENVIRONMENT",
	"ALLOW_INSECURE_LOCAL",
	"API_KEY",
	"STORAGE_BACKEND",
	"LOCAL_DATA_ROOT",
	"STRIPE_SECRET_KEY",
	"CORS_ALLOW_ORIGINS",
	"ALLOWED_HOSTS",
)


@pytest.fixture
def data_root(tmp_path: Path) -> Path:
	person = tmp_path / "kokkai-doc" / "repr_speeches_id_organized" / "3158"
	person.mkdir(parents=True)
	(person / "Economy.jsonl").write_text(
		"\n".join(json.dumps({"n": i}) for i in range(25)), encoding="utf-8"
	)
	topics = tmp_path / "kokkai-doc" / "topics"
	topics.mkdir(parents=True)
	(topics / "topics.json").write_text(json.dumps({"topics": []}), encoding="utf-8")
	return tmp_path


def make_client(monkeypatch, data_root: Path, **env: str) -> TestClient:
	"""Build a fresh app with exactly the given env vars (others unset)."""
	monkeypatch.chdir(data_root)  # no stray .env file is picked up
	for name in ENV_VARS:
		monkeypatch.delenv(name, raising=False)
	monkeypatch.setenv("API_KEY", API_KEY)
	monkeypatch.setenv("STORAGE_BACKEND", "local")
	monkeypatch.setenv("LOCAL_DATA_ROOT", str(data_root))
	for name, value in env.items():
		monkeypatch.setenv(name, value)
	config_module.get_settings.cache_clear()
	import main  # noqa: PLC0415

	main = importlib.reload(main)
	return TestClient(main.app)


@pytest.fixture(autouse=True)
def _reset_settings():
	yield
	config_module.get_settings.cache_clear()


# --- 1. fail closed on auth ---------------------------------------------------


def test_environment_unset_defaults_to_prod_and_requires_key(monkeypatch, data_root):
	client = make_client(monkeypatch, data_root)
	assert config_module.get_settings().env == config_module.Environment.PROD
	r = client.get("/speeches/topics")
	assert r.status_code == 401
	assert r.json() == {"detail": "Missing API key"}
	assert client.get("/speeches/topics", headers={"X-API-KEY": "wrong"}).status_code == 401
	assert client.get("/speeches/topics", headers={"X-API-KEY": API_KEY}).status_code == 200


def test_local_without_flag_still_requires_key(monkeypatch, data_root):
	client = make_client(monkeypatch, data_root, ENVIRONMENT="local")
	assert client.get("/speeches/topics").status_code == 401


def test_flag_without_local_still_requires_key(monkeypatch, data_root):
	client = make_client(monkeypatch, data_root, ENVIRONMENT="prod", ALLOW_INSECURE_LOCAL="1")
	assert client.get("/speeches/topics").status_code == 401


def test_local_plus_flag_skips_key(monkeypatch, data_root):
	client = make_client(monkeypatch, data_root, ENVIRONMENT="local", ALLOW_INSECURE_LOCAL="1")
	assert client.get("/speeches/topics").status_code == 200


def test_health_stays_open(monkeypatch, data_root):
	client = make_client(monkeypatch, data_root)
	assert client.get("/health").json() == {"status": "ok"}


# --- 2. input validation --------------------------------------------------------

AUTH = {"X-API-KEY": API_KEY}


@pytest.mark.parametrize("person_id", ["../3158", "3158/../..", "abc", "31 58", "3158.jsonl", ""])
def test_invalid_person_id_is_422(monkeypatch, data_root, person_id):
	client = make_client(monkeypatch, data_root)
	for path in (
		"/speeches/available",
		"/speeches/get_first_page_of_all_topics",
		"/speeches/quality/person",
	):
		r = client.get(path, params={"person_id": person_id}, headers=AUTH)
		assert r.status_code == 422, (path, r.status_code)
	r = client.get(
		"/speeches/get",
		params={"person_id": person_id, "topic": "Economy", "page_number": 0},
		headers=AUTH,
	)
	assert r.status_code == 422


@pytest.mark.parametrize("topic", ["../../topics/topics", "Economy.jsonl", "経済", "a/b", ""])
def test_invalid_topic_is_422(monkeypatch, data_root, topic):
	client = make_client(monkeypatch, data_root)
	r = client.get(
		"/speeches/get", params={"person_id": "3158", "topic": topic, "page_number": 0}, headers=AUTH
	)
	assert r.status_code == 422


def test_negative_page_is_422(monkeypatch, data_root):
	client = make_client(monkeypatch, data_root)
	r = client.get(
		"/speeches/get", params={"person_id": "3158", "topic": "Economy", "page_number": -1}, headers=AUTH
	)
	assert r.status_code == 422


@pytest.mark.parametrize("issue_id", ["../x", "a.b", "x/y"])
def test_invalid_issue_id_is_422(monkeypatch, data_root, issue_id):
	client = make_client(monkeypatch, data_root)
	r = client.get("/speeches/get_issue_by_id", params={"issue_id": issue_id}, headers=AUTH)
	assert r.status_code == 422


def test_valid_ids_still_work(monkeypatch, data_root):
	client = make_client(monkeypatch, data_root)
	r = client.get("/speeches/available", params={"person_id": "3158"}, headers=AUTH)
	assert r.json() == {"available_speeches": ["Economy.jsonl"]}
	r = client.get(
		"/speeches/get", params={"person_id": "3158", "topic": "Economy", "page_number": 2}, headers=AUTH
	)
	assert r.status_code == 200
	assert r.json()["number_of_lines"] == 5


# --- 3. no raw error text -------------------------------------------------------


def test_not_found_is_generic(monkeypatch, data_root):
	client = make_client(monkeypatch, data_root)
	cases = [
		("/speeches/available", {"person_id": "999999"}),
		("/speeches/get_first_page_of_all_topics", {"person_id": "999999"}),
		("/speeches/get", {"person_id": "3158", "topic": "Nope", "page_number": 0}),
		("/speeches/get_issue_by_id", {"issue_id": "nope"}),
	]
	for path, params in cases:
		r = client.get(path, params=params, headers=AUTH)
		assert r.status_code == 404, path
		assert r.json() == {"detail": "Not found"}, path
		assert str(data_root) not in r.text and "No such file" not in r.text


def test_stripe_error_is_generic(monkeypatch, data_root):
	client = make_client(monkeypatch, data_root, STRIPE_SECRET_KEY="sk_test_dummy_not_real")
	import stripe  # noqa: PLC0415

	def boom(**_kwargs):
		raise RuntimeError("Invalid API Key provided: sk_test_dummy_not_real (internal detail)")

	monkeypatch.setattr(stripe.checkout.Session, "create", boom)
	body = {"items": {"s": {"quantity": 1}}}
	for path in ("/payment/create-payment-session", "/payment/create-subscription-session"):
		r = client.post(path, json=body, headers=AUTH)
		assert r.status_code == 500
		assert r.json() == {"detail": "Payment provider error"}
		assert "sk_test" not in r.text and "internal detail" not in r.text


# --- 4. donation limits -----------------------------------------------------------


@pytest.mark.parametrize(
	"body",
	[
		{"items": {"s": {"quantity": 51}}},  # per-item cap
		{"items": {"s": {"quantity": 50}, "m": {"quantity": 50}, "l": {"quantity": 1}}},  # total cap
		{"items": {f"k{i}": {"quantity": 0} for i in range(11)}},  # too many keys
		{"items": {"s": {"quantity": -1}}},
		{"items": {"s": {"quantity": 1, "name": "x" * 101}}},
	],
)
def test_donation_limits_are_422(monkeypatch, data_root, body):
	client = make_client(monkeypatch, data_root, STRIPE_SECRET_KEY="sk_test_dummy_not_real")
	assert client.post("/payment/create-payment-session", json=body, headers=AUTH).status_code == 422


@pytest.mark.parametrize(
	"customer",
	[
		{"email": "not-an-email"},
		{"email": "a@b"},
		{"email": "a b@example.com"},
		{"email": "x@example.com", "name": "n" * 101},
	],
)
def test_payment_intent_customer_validation(monkeypatch, data_root, customer):
	client = make_client(monkeypatch, data_root, STRIPE_SECRET_KEY="sk_test_dummy_not_real")
	body = {"items": {"s": {"quantity": 1}}, "customer": customer}
	assert client.post("/payment/create-payment-intent", json=body, headers=AUTH).status_code == 422


def test_customer_portal_email_validation(monkeypatch, data_root):
	client = make_client(monkeypatch, data_root, STRIPE_SECRET_KEY="sk_test_dummy_not_real")
	r = client.post("/payment/create-customer-portal", json={"email": "nope"}, headers=AUTH)
	assert r.status_code == 422


def test_donation_within_limits_reaches_stripe(monkeypatch, data_root):
	client = make_client(monkeypatch, data_root, STRIPE_SECRET_KEY="sk_test_dummy_not_real")
	import stripe  # noqa: PLC0415

	seen = {}

	class FakeSession:
		url = "https://checkout.example/session"

	def fake_create(**kwargs):
		seen.update(kwargs)
		return FakeSession()

	monkeypatch.setattr(stripe.checkout.Session, "create", fake_create)
	body = {"items": {"s": {"quantity": 50}, "m": {"quantity": 50}, "l": {"quantity": 0}}}
	r = client.post("/payment/create-payment-session", json=body, headers=AUTH)
	assert r.status_code == 200
	assert r.json() == {"url": "https://checkout.example/session"}
	assert [li["quantity"] for li in seen["line_items"]] == [50, 50]


# --- 5. docs only in local/dev ------------------------------------------------------


@pytest.mark.parametrize("env", [None, "prod", "staging"])
def test_docs_off_outside_local_dev(monkeypatch, data_root, env):
	kwargs = {"ENVIRONMENT": env} if env else {}
	client = make_client(monkeypatch, data_root, **kwargs)
	for path in ("/docs", "/redoc", "/openapi.json"):
		assert client.get(path).status_code == 404, (env, path)


@pytest.mark.parametrize("env", ["local", "dev"])
def test_docs_on_in_local_dev(monkeypatch, data_root, env):
	client = make_client(monkeypatch, data_root, ENVIRONMENT=env)
	assert client.get("/openapi.json").status_code == 200
	assert client.get("/docs").status_code == 200


# --- 7. config hygiene ----------------------------------------------------------------


def test_settings_str_masks_secrets(monkeypatch, data_root):
	make_client(monkeypatch, data_root, STRIPE_SECRET_KEY="sk_test_dummy_not_real")
	text = str(config_module.get_settings())
	assert API_KEY not in text and "sk_test_dummy_not_real" not in text
	assert "api_key=***" in text and "stripe_secret_key=***" in text


# --- S3 prefix matching ------------------------------------------------------------------


def test_s3_read_directory_uses_trailing_slash():
	keys = [
		"kokkai-doc/repr_speeches_id_organized/12/Economy.jsonl",
		"kokkai-doc/repr_speeches_id_organized/123/Defence.jsonl",
	]
	seen = {}

	class FakeObjects:
		def filter(self, Prefix):  # noqa: N803 (boto3 signature)
			seen["prefix"] = Prefix
			return [type("O", (), {"key": k}) for k in keys if k.startswith(Prefix)]

	class FakeBucket:
		objects = FakeObjects()

	class FakeS3:
		def Bucket(self, _name):  # noqa: N802 (boto3 signature)
			return FakeBucket()

	storage = object.__new__(S3Storage)
	storage.bucket_name = "b"
	storage._s3 = FakeS3()
	assert storage.read_directory("kokkai-doc/repr_speeches_id_organized/12") == ["Economy.jsonl"]
	assert seen["prefix"] == "kokkai-doc/repr_speeches_id_organized/12/"
