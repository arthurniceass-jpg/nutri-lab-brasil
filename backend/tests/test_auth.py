from sqlalchemy import select

from app import ratelimit
from app.models import Customer
from app.security import OWNER_COOKIE, CUSTOMER_COOKIE

OWNER = {"email": "dono@nutrilab.test", "password": "Dono!Segura2026"}
CADASTRO = {
    "name": "Ana Souza", "email": "ana@exemplo.com", "password": "Treino!Forte42", "cpf": "529.982.247-25",
    "cep": "50000-000", "address": "Rua das Flores", "number": "10", "city": "Recife", "state": "pe",
}


# ---------- dono ----------
def test_owner_login_sets_secure_cookie(client):
    r = client.post("/api/auth", json=OWNER)
    assert r.status_code == 200 and r.json() == {"ok": True}
    cookie = r.headers["set-cookie"].lower()
    assert OWNER_COOKIE in cookie and "httponly" in cookie and "samesite=lax" in cookie
    assert client.get("/api/sessao").json()["role"] == "OWNER"


def test_owner_wrong_password_is_generic_401(client):
    r = client.post("/api/auth", json={**OWNER, "password": "errada"})
    assert r.status_code == 401 and r.json() == {"error": "Credenciais invalidas."}
    assert OWNER_COOKIE not in r.headers.get("set-cookie", "")


def test_owner_bruteforce_is_blocked_with_retry_after(client):
    for _ in range(2):
        assert client.post("/api/auth", json={**OWNER, "password": "chute"}).status_code == 401
    r = client.post("/api/auth", json={**OWNER, "password": "chute"})  # o 3º erro já bloqueia
    assert r.status_code == 429 and int(r.headers["retry-after"]) > 0
    assert r.json() == {"error": "Muitas tentativas. Por segurança, tente de novo em 15 minutos."}
    # bloqueado também com a senha CERTA: força bruta não pode "acertar de sorte" durante o bloqueio
    assert client.post("/api/auth", json=OWNER).status_code == 429


def test_owner_success_resets_failure_counter(client):
    for _ in range(2):
        client.post("/api/auth", json={**OWNER, "password": "chute"})
    assert client.post("/api/auth", json=OWNER).status_code == 200
    for _ in range(2):  # contador zerou: mais 2 falhas ainda não bloqueiam
        assert client.post("/api/auth", json={**OWNER, "password": "chute"}).status_code == 401


def test_owner_missing_fields_and_garbage_body(client):
    assert client.post("/api/auth", json={"email": "x"}).status_code == 400
    assert client.post("/api/auth", content=b"nao-e-json", headers={"content-type": "application/json"}).status_code == 400
    assert client.post("/api/auth", json=["lista"]).status_code == 400


def test_owner_logout_clears_cookie(client):
    client.post("/api/auth", json=OWNER)
    r = client.delete("/api/auth")
    assert r.status_code == 200
    assert client.get("/api/sessao").json()["role"] is None


# ---------- clientes ----------
def test_register_then_login_flow(client, db_session):
    r = client.post("/api/conta/registrar", json=CADASTRO)
    assert r.status_code == 200 and CUSTOMER_COOKIE in r.headers["set-cookie"]
    row = db_session.scalar(select(Customer).where(Customer.email == "ana@exemplo.com"))
    assert row and row.passwordHash.startswith("$2") and "Treino" not in row.passwordHash
    assert row.cpf == "52998224725" and row.state == "PE" and row.updatedAt is not None

    client.post("/api/conta/logout")
    ok = client.post("/api/conta/login", json={"email": "ANA@exemplo.com ", "password": "Treino!Forte42"})
    assert ok.status_code == 200
    assert client.get("/api/sessao").json() == {"role": "CUSTOMER", "name": "Ana Souza", "email": "ana@exemplo.com"}


def test_register_rejects_bad_input(client, db_session):
    cases = [
        ({**CADASTRO, "password": "123456"}, "8 caracteres"),
        ({**CADASTRO, "password": "senha123"}, "comum"),
        ({**CADASTRO, "cpf": "111.111.111-11"}, "CPF"),
        ({**CADASTRO, "email": "sem-arroba"}, "Email"),
        ({**CADASTRO, "cep": "123"}, "CEP"),
        ({**CADASTRO, "address": ""}, "endereço"),
        ({"name": "", "email": "", "password": ""}, "Preencha"),
    ]
    for payload, expected in cases:
        ratelimit.reset_all_limiters(db_session)  # cada caso é independente do limite de cadastros por hora
        r = client.post("/api/conta/registrar", json=payload)
        assert r.status_code == 400 and expected in r.json()["error"], (payload, r.json())


def test_duplicate_email_is_409(client):
    assert client.post("/api/conta/registrar", json=CADASTRO).status_code == 200
    assert client.post("/api/conta/registrar", json=CADASTRO).status_code == 409


def test_one_account_per_cpf(client):
    assert client.post("/api/conta/registrar", json=CADASTRO).status_code == 200
    client.post("/api/conta/logout")
    # mesmo CPF (com ou sem pontuação) em outro email: recusado
    r = client.post("/api/conta/registrar", json={**CADASTRO, "email": "outra@exemplo.com", "cpf": "52998224725"})
    assert r.status_code == 409 and r.json() == {"error": "Já existe uma conta com este CPF."}


def _cpf(seed: int) -> str:
    d = [int(c) for c in f"{seed:09d}"]
    for n in (9, 10):
        d.append((sum(d[i] * (n + 1 - i) for i in range(n)) * 10 % 11) % 10)
    return "".join(map(str, d))


def test_register_typos_do_not_use_up_the_limit(client):
    """Erro de digitação não conta para o limite de 6 contas; só o teto anti-robô (30 tentativas/h)."""
    codes = [client.post("/api/conta/registrar", json={**CADASTRO, "cpf": "000"}).status_code for _ in range(31)]
    assert codes[:30] == [400] * 30 and codes[30] == 429


def test_register_limits_accounts_created_per_ip(client):
    for i in range(6):
        r = client.post("/api/conta/registrar", json={**CADASTRO, "email": f"c{i}@exemplo.com", "cpf": _cpf(100000001 + i)})
        assert r.status_code == 200
    r = client.post("/api/conta/registrar", json={**CADASTRO, "email": "c7@exemplo.com", "cpf": _cpf(100000099)})
    assert r.status_code == 429


def test_customer_login_does_not_reveal_whether_email_exists(client):
    client.post("/api/conta/registrar", json=CADASTRO)
    client.post("/api/conta/logout")
    wrong_pw = client.post("/api/conta/login", json={"email": "ana@exemplo.com", "password": "errada123"})
    no_user = client.post("/api/conta/login", json={"email": "ninguem@exemplo.com", "password": "errada123"})
    assert wrong_pw.status_code == no_user.status_code == 401
    assert wrong_pw.json() == no_user.json() == {"error": "Email ou senha incorretos."}


def test_customer_login_bruteforce_blocked(client):
    client.post("/api/conta/registrar", json=CADASTRO)
    client.post("/api/conta/logout")
    for _ in range(2):
        assert client.post("/api/conta/login", json={"email": "ana@exemplo.com", "password": "chute1234"}).status_code == 401
    assert client.post("/api/conta/login", json={"email": "ana@exemplo.com", "password": "chute1234"}).status_code == 429
    r = client.post("/api/conta/login", json={"email": "ana@exemplo.com", "password": "Treino!Forte42"})
    assert r.status_code == 429


def test_oversized_body_is_rejected(client):
    r = client.post("/api/auth", content=b"x" * (70 * 1024), headers={"content-type": "application/json"})
    assert r.status_code == 413


def test_api_security_headers_present(client):
    r = client.get("/health")
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["x-frame-options"] == "DENY"
    assert r.headers["cache-control"] == "no-store"


# ---------- força bruta com IP falsificado ----------
def test_spoofed_forwarded_header_does_not_dodge_the_limit(client):
    """Sem TRUST_PROXY, o cabeçalho X-Forwarded-For é ignorado: trocar de 'IP' não reinicia o limite."""
    for i in range(2):
        r = client.post("/api/auth", json={**OWNER, "password": "chute"}, headers={"x-forwarded-for": f"9.9.9.{i}"})
        assert r.status_code == 401
    r = client.post("/api/auth", json={**OWNER, "password": "chute"}, headers={"x-forwarded-for": "1.1.1.1"})
    assert r.status_code == 429


def test_account_limit_stops_attacker_who_rotates_real_ips(client, monkeypatch):
    """Mesmo se cada tentativa vier de um IP diferente (proxy confiável), a CONTA do dono trava em 20."""
    from app.config import get_settings

    monkeypatch.setenv("TRUST_PROXY", "true")
    get_settings.cache_clear()
    try:
        codes = [client.post("/api/auth", json={**OWNER, "password": "chute"}, headers={"x-real-ip": f"10.1.0.{i}"}).status_code for i in range(22)]
        assert codes[:20] == [401] * 20 and codes[20:] == [429, 429]
        # com a senha certa também fica bloqueado enquanto durar o ataque (IP desconhecido)
        assert client.post("/api/auth", json=OWNER, headers={"x-real-ip": "10.1.0.250"}).status_code == 429
    finally:
        monkeypatch.setenv("TRUST_PROXY", "false")
        get_settings.cache_clear()


def test_attack_from_many_ips_does_not_lock_owner_out_of_trusted_device(client, monkeypatch):
    """O dono já entrou deste IP: o ataque de muitos IPs trava a conta para os outros, não para ele."""
    from app.config import get_settings

    monkeypatch.setenv("TRUST_PROXY", "true")
    get_settings.cache_clear()
    try:
        home = {"x-real-ip": "10.9.9.9"}
        assert client.post("/api/auth", json=OWNER, headers=home).status_code == 200
        for i in range(22):
            client.post("/api/auth", json={**OWNER, "password": "chute"}, headers={"x-real-ip": f"10.2.0.{i}"})
        assert client.post("/api/auth", json=OWNER, headers={"x-real-ip": "10.2.0.250"}).status_code == 429  # desconhecido
        assert client.post("/api/auth", json=OWNER, headers=home).status_code == 200  # aparelho de confiança
        # no aparelho de confiança, 3 erros ainda bloqueiam
        codes = [client.post("/api/auth", json={**OWNER, "password": "chute"}, headers=home).status_code for _ in range(3)]
        assert codes == [401, 401, 429]
    finally:
        monkeypatch.setenv("TRUST_PROXY", "false")
        get_settings.cache_clear()
