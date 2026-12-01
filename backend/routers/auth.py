
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, HTTPException, Depends
from dependencies import get_current_user
from psycopg.rows import dict_row
from psycopg.errors import UniqueViolation
from pwdlib import PasswordHash

from db import get_connection
from schemas import (
    UserRegister,
    UserLogin,
    RefreshRequest,
    PasswordResetRequest,
    PasswordResetConfirm
)

from security import (
    create_access_token,
    create_random_token,
    hash_token,
    REFRESH_TOKEN_EXPIRE_DAYS,
    PASSWORD_RESET_EXPIRE_MINUTES
)


router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)

password_hash = PasswordHash.recommended()

# GET CURRENT LOGGED-IN USER

@router.get("/me")
def get_me(
    current_user: dict = Depends(get_current_user)
):
    return current_user


# REGISTER

@router.post("/register", status_code=201)
def register_user(user: UserRegister):

    hashed_password = password_hash.hash(user.password)

    try:
        with get_connection() as conn:
            with conn.cursor(row_factory=dict_row) as cur:
                cur.execute(
                    """
                    INSERT INTO users (name, email, hashed_password)
                    VALUES (%s, %s, %s)
                    RETURNING id, name, email, created_at;
                    """,
                    (user.name, user.email, hashed_password)
                )

                new_user = cur.fetchone()

    except UniqueViolation:
        raise HTTPException(
            status_code=409,
            detail="Email is already registered"
        )

    return {
        "message": "User registered successfully",
        "user": new_user
    }


# LOGIN

@router.post("/login")
def login_user(user: UserLogin):

    with get_connection() as conn:
        with conn.cursor(row_factory=dict_row) as cur:
            cur.execute(
                """
                SELECT id, name, email, hashed_password
                FROM users
                WHERE email = %s;
                """,
                (user.email,)
            )

            db_user = cur.fetchone()

    if db_user is None:
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    if not password_hash.verify(
        user.password,
        db_user["hashed_password"]
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    refresh_token = create_random_token()
    refresh_hash = hash_token(refresh_token)

    refresh_expiry = datetime.now(timezone.utc) + timedelta(
        days=REFRESH_TOKEN_EXPIRE_DAYS
    )

    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO refresh_tokens
                (user_id, token_hash, expires_at)
                VALUES (%s, %s, %s);
                """,
                (
                    db_user["id"],
                    refresh_hash,
                    refresh_expiry
                )
            )

    access_token = create_access_token(db_user["id"])

    return {
        "message": "Login successful",
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user": {
            "id": db_user["id"],
            "name": db_user["name"],
            "email": db_user["email"]
        }
    }


# REFRESH ACCESS TOKEN

@router.post("/refresh")
def refresh_access_token(data: RefreshRequest):

    old_hash = hash_token(data.refresh_token)

    new_refresh_token = create_random_token()
    new_refresh_hash = hash_token(new_refresh_token)

    new_expiry = datetime.now(timezone.utc) + timedelta(
        days=REFRESH_TOKEN_EXPIRE_DAYS
    )

    with get_connection() as conn:
        with conn.cursor(row_factory=dict_row) as cur:

            cur.execute(
                """
                SELECT id, user_id, expires_at, revoked_at
                FROM refresh_tokens
                WHERE token_hash = %s
                FOR UPDATE;
                """,
                (old_hash,)
            )

            old_token = cur.fetchone()

            if (
                old_token is None
                or old_token["revoked_at"] is not None
                or old_token["expires_at"] <= datetime.now(timezone.utc)
            ):
                raise HTTPException(
                    status_code=401,
                    detail="Invalid or expired refresh token"
                )

            cur.execute(
                """
                UPDATE refresh_tokens
                SET revoked_at = CURRENT_TIMESTAMP
                WHERE id = %s;
                """,
                (old_token["id"],)
            )

            cur.execute(
                """
                INSERT INTO refresh_tokens
                (user_id, token_hash, expires_at)
                VALUES (%s, %s, %s);
                """,
                (
                    old_token["user_id"],
                    new_refresh_hash,
                    new_expiry
                )
            )

    return {
        "message": "Access token refreshed successfully",
        "access_token": create_access_token(old_token["user_id"]),
        "refresh_token": new_refresh_token,
        "token_type": "bearer"
    }


# LOGOUT

@router.post("/logout")
def logout_user(data: RefreshRequest):

    token_hash_value = hash_token(data.refresh_token)

    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE refresh_tokens
                SET revoked_at = CURRENT_TIMESTAMP
                WHERE token_hash = %s
                  AND revoked_at IS NULL;
                """,
                (token_hash_value,)
            )

    return {
        "message": "Logged out successfully"
    }


# REQUEST PASSWORD RESET

@router.post("/forgot-password")
def forgot_password(data: PasswordResetRequest):

    with get_connection() as conn:
        with conn.cursor(row_factory=dict_row) as cur:
            cur.execute(
                """
                SELECT id, email
                FROM users
                WHERE email = %s;
                """,
                (data.email,)
            )

            db_user = cur.fetchone()

    response = {
        "message": "If the account exists, a password reset link has been generated."
    }

    if db_user is None:
        return response

    reset_token = create_random_token()
    reset_hash = hash_token(reset_token)

    reset_expiry = datetime.now(timezone.utc) + timedelta(
        minutes=PASSWORD_RESET_EXPIRE_MINUTES
    )

    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO password_reset_tokens
                (user_id, token_hash, expires_at)
                VALUES (%s, %s, %s);
                """,
                (
                    db_user["id"],
                    reset_hash,
                    reset_expiry
                )
            )

    # Development only.
    # Replace this with email delivery before production.

    response["development_reset_token"] = reset_token

    return response


# RESET PASSWORD

@router.post("/reset-password")
def reset_password(data: PasswordResetConfirm):

    reset_hash = hash_token(data.reset_token)

    with get_connection() as conn:
        with conn.cursor(row_factory=dict_row) as cur:

            cur.execute(
                """
                SELECT id, user_id, expires_at, used_at
                FROM password_reset_tokens
                WHERE token_hash = %s
                FOR UPDATE;
                """,
                (reset_hash,)
            )

            reset_record = cur.fetchone()

            if (
                reset_record is None
                or reset_record["used_at"] is not None
                or reset_record["expires_at"] <= datetime.now(timezone.utc)
            ):
                raise HTTPException(
                    status_code=400,
                    detail="Invalid or expired password reset token"
                )

            new_password_hash = password_hash.hash(
                data.new_password
            )

            cur.execute(
                """
                UPDATE users
                SET hashed_password = %s
                WHERE id = %s;
                """,
                (
                    new_password_hash,
                    reset_record["user_id"]
                )
            )

            cur.execute(
                """
                UPDATE password_reset_tokens
                SET used_at = CURRENT_TIMESTAMP
                WHERE id = %s;
                """,
                (reset_record["id"],)
            )

            # Revoke all refresh sessions after password reset.

            cur.execute(
                """
                UPDATE refresh_tokens
                SET revoked_at = CURRENT_TIMESTAMP
                WHERE user_id = %s
                  AND revoked_at IS NULL;
                """,
                (reset_record["user_id"],)
            )

    return {
        "message": "Password reset successfully. Please log in again."
    }
