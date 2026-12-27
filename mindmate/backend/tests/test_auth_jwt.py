"""JWT verification and the get_current_user_id dependency (no network)."""

import json
import time
import uuid

import httpx
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec, rsa
from fastapi import FastAPI
from fastapi.testclient import TestClient
from jwt.algorithms import ECAlgorithm, RSAAlgorithm

from app.api import deps
from app.api.deps import (
    AuthConfigError,
    check_auth_settings,
    get_auth_settings,
    get_current_user_id,
)
from app.auth import DEV_USER_ID, AuthError, JwksVerifier
from app.config import AuthSettings
from app.main import create_app

URL = "https://proj.supabase.co"
ISS = f"{URL}/auth/v1"
USER = str(uuid.uuid4())

EC_KEY = ec.generate_private_key(ec.SECP256R1())
RSA_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)


def _jwk(algo, key, kid, alg):
    d = json.loads(algo.to_jwk(key.public_key()))
    d.update(kid=kid, alg=alg, use="sig")
    return d


EC_JWK = _jwk(ECAlgorithm, EC_KEY, "ec1", "ES256")
RSA_JWK = _jwk(RSAAlgorithm, RSA_KEY, "rsa1", "RS256")


def token(key=EC_KEY, alg="ES256", kid="ec1", **over):
    claims = {
        "sub": USER,
        "aud": "authenticated",
        "iss": ISS,
        "exp": int(time.time()) + 600,
        "email": "a@example.com",
    }
    claims.update(over)
    claims = {k: v for k, v in claims.items() if v is not None}
    return jwt.encode(claims, key, algorithm=alg, headers={"kid": kid})


class Jwks:
    """Mock JWKS endpoint that counts hits."""

    def __init__(self, keys):
        self.keys = keys
        self.hits = 0

    def client(self):
        def handler(request):
            assert str(request.url) == f"{ISS}/.well-known/jwks.json"
            self.hits += 1
            return httpx.Response(200, json={"keys": self.keys})

        return httpx.Client(transport=httpx.MockTransport(handler))


@pytest.fixture
def jwks():
    return Jwks([EC_JWK, RSA_JWK])


@pytest.fixture
def verifier(jwks):
    return JwksVerifier(URL + "/", http=jwks.client())


def make_client(monkeypatch, jwks=None, **settings):
    """App with a real verifier backed by the mock JWKS and explicit settings."""
    app = create_app()
    s = AuthSettings(_env_file=None, supabase_url=URL, **settings)
    app.dependency_overrides[get_auth_settings] = lambda: s
    verifiers = {}
    if jwks is not None:
        verifiers[URL] = JwksVerifier(URL, http=jwks.client())
    monkeypatch.setattr(deps, "_verifiers", verifiers)
    return TestClient(app)


def bearer(t):
    return {"Authorization": f"Bearer {t}"}


# --- verifier -------------------------------------------------------------


def test_valid_es256(verifier):
    user = verifier.verify(token())
    assert user.user_id == USER and user.email == "a@example.com"


def test_valid_rs256(verifier):
    assert verifier.verify(token(RSA_KEY, "RS256", "rsa1")).user_id == USER


@pytest.mark.parametrize(
    "over",
    [
        {"exp": int(time.time()) - 3600},
        {"aud": "other"},
        {"iss": "https://evil.example/auth/v1"},
        {"sub": "not-a-uuid"},
        {"sub": None},
    ],
)
def test_bad_claims_rejected(verifier, over):
    with pytest.raises(AuthError):
        verifier.verify(token(**over))


def test_tampered_signature_rejected(verifier):
    head, payload, sig = token().split(".")
    other = token(sub=str(uuid.uuid4())).split(".")[1]
    with pytest.raises(AuthError):
        verifier.verify(f"{head}.{other}.{sig}")


def test_hs256_rejected(verifier):
    t = jwt.encode(
        {"sub": USER, "aud": "authenticated", "iss": ISS, "exp": time.time() + 99},
        "x" * 40,
        algorithm="HS256",
        headers={"kid": "ec1"},
    )
    with pytest.raises(AuthError):
        verifier.verify(t)


def test_alg_none_rejected(verifier):
    t = jwt.encode(
        {"sub": USER, "aud": "authenticated", "iss": ISS, "exp": time.time() + 99},
        None,
        algorithm="none",
        headers={"kid": "ec1"},
    )
    with pytest.raises(AuthError):
        verifier.verify(t)


def test_alg_header_must_match_key_type(verifier):
    # Header says ES256 but kid points at the RSA key.
    t = token(EC_KEY, "ES256", "rsa1")
    with pytest.raises(AuthError):
        verifier.verify(t)


def test_unknown_kid_refetches_once_then_succeeds(jwks):
    jwks.keys = [RSA_JWK]
    v = JwksVerifier(URL, http=jwks.client())
    v.verify(token(RSA_KEY, "RS256", "rsa1"))  # primes the cache
    assert jwks.hits == 1
    jwks.keys = [RSA_JWK, EC_JWK]  # key rotated in
    assert v.verify(token()).user_id == USER
    assert jwks.hits == 2


def test_unknown_kid_refetches_once_then_fails(jwks):
    v = JwksVerifier(URL, http=jwks.client())
    v.verify(token())  # primes the cache
    with pytest.raises(AuthError):
        v.verify(token(kid="nope"))
    assert jwks.hits == 2

def test_unknown_kid_refetch_is_rate_limited(jwks):
    clock = {"t": 0.0}
    v = JwksVerifier(URL, http=jwks.client(), clock=lambda: clock["t"])
    bad = token(kid="nope")
    for _ in range(5):
        with pytest.raises(AuthError):
            v.verify(bad)
    assert jwks.hits == 2  # initial + one forced refetch
    clock["t"] = 31
    with pytest.raises(AuthError):
        v.verify(bad)
    assert jwks.hits == 3


def test_jwks_cached_across_requests(verifier, jwks):
    for _ in range(5):
        verifier.verify(token())
    assert jwks.hits == 1


def test_jwks_refetched_after_cache_expiry(jwks):
    clock = {"t": 0.0}
    v = JwksVerifier(URL, http=jwks.client(), cache_seconds=10, clock=lambda: clock["t"])
    v.verify(token())
    clock["t"] = 11
    v.verify(token())
    assert jwks.hits == 2


def test_jwks_endpoint_failure_is_auth_error():
    client = httpx.Client(transport=httpx.MockTransport(lambda r: httpx.Response(500)))
    with pytest.raises(AuthError):
        JwksVerifier(URL, http=client).verify(token())


def test_garbage_token_rejected(verifier):
    with pytest.raises(AuthError):
        verifier.verify("not.a.jwt")


# --- dependency / routes ---------------------------------------------------


def test_missing_header_401(monkeypatch, jwks):
    c = make_client(monkeypatch, jwks)
    r = c.get("/v1/consent")
    assert r.status_code == 401
    assert r.headers["WWW-Authenticate"] == "Bearer"
    assert r.json()["detail"] == "missing_token"


def test_non_bearer_scheme_401(monkeypatch, jwks):
    c = make_client(monkeypatch, jwks)
    r = c.get("/v1/consent", headers={"Authorization": f"Basic {token()}"})
    assert r.status_code == 401
    assert r.headers["WWW-Authenticate"] == "Bearer"


def test_protected_route_with_valid_token(monkeypatch, jwks):
    c = make_client(monkeypatch, jwks)
    assert c.get("/v1/consent", headers=bearer(token())).status_code == 200


@pytest.mark.parametrize(
    "t",
    [
        lambda: token(exp=int(time.time()) - 3600),
        lambda: token(aud="x"),
        lambda: token(iss="https://x/auth/v1"),
        lambda: token(kid="unknown"),
        lambda: jwt.encode({"sub": USER}, "s" * 40, algorithm="HS256"),
    ],
)
def test_bad_tokens_401(monkeypatch, jwks, t):
    c = make_client(monkeypatch, jwks)
    r = c.get("/v1/memory", headers=bearer(t()))
    assert r.status_code == 401
    assert r.headers["WWW-Authenticate"] == "Bearer"
    assert r.json()["detail"] == "invalid_token"
    assert "eyJ" not in r.text


def test_jwks_fetched_once_across_requests(monkeypatch, jwks):
    c = make_client(monkeypatch, jwks)
    for _ in range(4):
        assert c.get("/v1/consent", headers=bearer(token())).status_code == 200
    assert jwks.hits == 1


def test_auth_not_configured_401(monkeypatch):
    app = create_app()
    s = AuthSettings(_env_file=None)
    app.dependency_overrides[get_auth_settings] = lambda: s
    r = TestClient(app).get("/v1/memory", headers=bearer(token()))
    assert r.status_code == 401
    assert r.json()["detail"] == "auth_not_configured"


def test_dev_mode_no_header_uses_dev_user(monkeypatch):
    c = make_client(monkeypatch, app_env="development", auth_mode="dev-anonymous")
    assert c.get("/v1/consent").status_code == 200
    s = AuthSettings(_env_file=None, auth_mode="dev-anonymous")
    assert get_current_user_id(None, s) == DEV_USER_ID


def test_dev_mode_still_verifies_a_supplied_token(monkeypatch, jwks):
    c = make_client(
        monkeypatch, jwks, app_env="development", auth_mode="dev-anonymous"
    )
    assert c.get("/v1/memory", headers=bearer("garbage")).status_code == 401


def test_jwt_mode_in_development_does_not_allow_anonymous(monkeypatch, jwks):
    c = make_client(monkeypatch, jwks, app_env="development", auth_mode="jwt")
    assert c.get("/v1/memory").status_code == 401


def test_dev_mode_refused_outside_development(monkeypatch):
    bad = AuthSettings(_env_file=None, app_env="production", auth_mode="dev-anonymous")
    with pytest.raises(AuthConfigError):
        check_auth_settings(bad)
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("AUTH_MODE", "dev-anonymous")
    with pytest.raises(AuthConfigError):
        create_app()
    app = FastAPI()
    app.get("/x")(lambda: get_auth_settings())
    monkeypatch.setattr(deps, "_cached_auth_settings", lambda: bad)
    with pytest.raises(AuthConfigError):
        get_auth_settings()


def test_health_works_without_secrets():
    assert TestClient(create_app()).get("/health").status_code == 200
