"""Autenticação: login do dono, login/cadastro/saída de clientes.

Caminhos, corpos e respostas iguais aos das rotas atuais do Next.js (/api/auth, /api/conta/*),
para o site poder trocar para o Python só com um redirecionamento (rewrite), sem mexer nas telas.
"""
from __future__ import annotations

import logging
import re

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy import select
from sqlalchemy import text as sql_text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .. import ratelimit as rl
from ..config import get_settings
from ..db import get_db
from ..http import ApiError, json_body, text
from ..models import Customer, utcnow
from ..security import (
    CUSTOMER_COOKIE,
    CUSTOMER_MAX_AGE,
    OWNER_COOKIE,
    OWNER_MAX_AGE,
    create_customer_token,
    create_owner_token,
    decode_token,
    hash_password,
    is_valid_cpf,
    new_id,
    password_problem,
    verify_owner,
    verify_password,
)

log = logging.getLogger("nutrilab.auth")
router = APIRouter()

_EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


def _set_cookie(response: Response, name: str, token: str, max_age: int) -> None:
    response.set_cookie(
        name, token, max_age=max_age, path="/", httponly=True, samesite="lax",
        secure=get_settings().is_prod,
    )


def _guard(blocked_seconds: int) -> None:
    if blocked_seconds:
        raise rl.too_many(blocked_seconds)  # 429; o handler converte para {"error": ...}


# ---------------- dono ----------------
@router.post("/api/auth")
def owner_login(request: Request, response: Response, body: dict = Depends(json_body), db: Session = Depends(get_db)):
    email, password = text(body.get("email"), 254), str(body.get("password") or "")[:256]
    if not email or not password:
        raise ApiError(400, "Informe email e senha.")

    ip, acct = rl.client_ip(request), email.lower()
    k_pair = f"{ip}|{acct}"
    checks = [(rl.owner_fail_by_ip_email, k_pair), (rl.owner_fail_by_ip, ip)]
    if not rl.owner_trusted.seen(db, k_pair):  # aparelho de confiança não sofre a trava da conta
        checks.append((rl.owner_fail_by_account, acct))
    _guard(rl.first_block(db, *checks))

    if not verify_owner(email, password):
        for window, key in ((rl.owner_fail_by_ip_email, k_pair), (rl.owner_fail_by_ip, ip), (rl.owner_fail_by_account, acct)):
            window.add(db, key)
        log.warning("login do dono FALHOU ip=%s", ip)  # nunca registrar a senha
        _guard(rl.owner_fail_by_ip_email.blocked(db, k_pair))  # o 3º erro já bloqueia
        raise ApiError(401, "Credenciais invalidas.")

    rl.owner_fail_by_ip_email.clear(db, k_pair)
    rl.owner_trusted.mark(db, k_pair)
    _set_cookie(response, OWNER_COOKIE, create_owner_token(email.strip().lower()), OWNER_MAX_AGE)
    return {"ok": True}


@router.delete("/api/auth")
def owner_logout(response: Response):
    response.delete_cookie(OWNER_COOKIE, path="/")
    return {"ok": True}


# ---------------- clientes ----------------
@router.post("/api/conta/login")
def customer_login(request: Request, response: Response, body: dict = Depends(json_body), db: Session = Depends(get_db)):
    email, password = text(body.get("email"), 254).lower(), str(body.get("password") or "")[:256]
    if not email or not password:
        raise ApiError(400, "Informe email e senha.")

    ip = rl.client_ip(request)
    k_pair = f"{ip}|{email}"
    checks = [(rl.customer_fail_by_ip_email, k_pair), (rl.customer_fail_by_ip, ip)]
    if not rl.customer_trusted.seen(db, k_pair):  # aparelho de confiança não sofre a trava da conta
        checks.append((rl.customer_fail_by_account, email))
    _guard(rl.first_block(db, *checks))

    customer = db.scalar(select(Customer).where(Customer.email == email))
    # Mesmo tempo de resposta com e sem conta (verify_password usa um hash falso quando não há conta).
    if not verify_password(password, customer.passwordHash if customer else None):
        for window, key in ((rl.customer_fail_by_ip_email, k_pair), (rl.customer_fail_by_ip, ip), (rl.customer_fail_by_account, email)):
            window.add(db, key)
        _guard(rl.customer_fail_by_ip_email.blocked(db, k_pair))  # o 3º erro já bloqueia
        raise ApiError(401, "Email ou senha incorretos.")

    rl.customer_fail_by_ip_email.clear(db, k_pair)
    rl.customer_trusted.mark(db, k_pair)
    _set_cookie(response, CUSTOMER_COOKIE, create_customer_token(customer.id, customer.name, customer.email), CUSTOMER_MAX_AGE)
    return {"ok": True}


def _reject_duplicate(db: Session, email: str, cpf: str) -> None:
    if db.scalar(select(Customer.id).where(Customer.email == email)):
        raise ApiError(409, "Já existe uma conta com este email.")
    # Uma conta por CPF
    if db.scalar(select(Customer.id).where(Customer.cpf == cpf)):
        raise ApiError(409, "Já existe uma conta com este CPF.")


@router.post("/api/conta/registrar")
def customer_register(request: Request, response: Response, b: dict = Depends(json_body), db: Session = Depends(get_db)):
    ip = rl.client_ip(request)
    _guard(rl.first_block(db, (rl.register_by_ip, ip), (rl.register_attempts_by_ip, ip)))
    rl.register_attempts_by_ip.add(db, ip)  # toda tentativa conta só para o teto anti-robô (30/h)

    name, email = text(b.get("name"), 80), text(b.get("email"), 254).lower()
    password = str(b.get("password") or "")
    if not name or not email or not password:
        raise ApiError(400, "Preencha nome, email e senha.")
    if not _EMAIL_RE.match(email):
        raise ApiError(400, "Email inválido.")
    problem = password_problem(password, email=email, name=name)
    if problem:
        raise ApiError(400, problem)

    cpf = re.sub(r"\D", "", str(b.get("cpf") or ""))
    cep = re.sub(r"\D", "", str(b.get("cep") or ""))
    if not is_valid_cpf(cpf):
        raise ApiError(400, "CPF inválido.")
    if len(cep) < 8:
        raise ApiError(400, "CEP deve ter no mínimo 8 digitos.")
    address, number = text(b.get("address"), 160), text(b.get("number"), 20)
    if not address:
        raise ApiError(400, "Informe o endereço.")
    if not number:
        raise ApiError(400, "Informe o número.")

    _reject_duplicate(db, email, cpf)  # checagem barata antes do bcrypt (tentativa repetida não pesa)
    password_hash = hash_password(password)  # antes da trava: o bcrypt é lento

    # Cadastros simultâneos com o mesmo CPF/email (clique duplo, robô) esperam a vez: a trava vale
    # até o fim da transação, então a checagem abaixo e o INSERT ficam atômicos. Sempre na mesma
    # ordem (CPF, depois email) para não haver deadlock.
    if db.get_bind().dialect.name == "postgresql":
        for key in (f"cpf:{cpf}", f"email:{email}"):
            db.execute(sql_text("SELECT pg_advisory_xact_lock(hashtext(:k))"), {"k": key})

    _reject_duplicate(db, email, cpf)  # de novo, agora com a trava

    now = utcnow()
    customer = Customer(
        id=new_id(), name=name, email=email, passwordHash=password_hash, cpf=cpf, cep=cep[:8],
        address=address, number=number, complement=text(b.get("complement"), 80) or None,
        neighborhood=text(b.get("neighborhood"), 80) or None, city=text(b.get("city"), 80) or None,
        state=text(b.get("state"), 2).upper() or None, createdAt=now, updatedAt=now,
    )
    db.add(customer)
    try:
        db.commit()
    except IntegrityError:  # email único no banco: última defesa (ex.: banco sem a trava acima)
        db.rollback()
        raise ApiError(409, "Já existe uma conta com este email.")
    rl.register_by_ip.add(db, ip)  # só conta criada entra no limite de 6 por hora

    _set_cookie(response, CUSTOMER_COOKIE, create_customer_token(customer.id, customer.name, customer.email), CUSTOMER_MAX_AGE)
    return {"ok": True}


@router.post("/api/conta/logout")
def customer_logout(response: Response):
    response.delete_cookie(CUSTOMER_COOKIE, path="/")
    return {"ok": True}


@router.get("/api/sessao")
def whoami(request: Request):
    """Quem está logado (dono, cliente ou ninguém). Útil para o front e para diagnóstico."""
    owner = decode_token(request.cookies.get(OWNER_COOKIE), "OWNER")
    if owner:
        return {"role": "OWNER", "email": owner["sub"]}
    cust = decode_token(request.cookies.get(CUSTOMER_COOKIE), "CUSTOMER")
    if cust:
        return {"role": "CUSTOMER", "name": cust.get("name", ""), "email": cust.get("email", "")}
    return {"role": None}
