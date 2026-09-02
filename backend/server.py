from fastapi import FastAPI, APIRouter, HTTPException, Header, Depends, UploadFile, File, Form, Query
from fastapi.responses import Response
from fastapi.concurrency import run_in_threadpool
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import uuid
import secrets
import requests
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
from datetime import datetime, timezone, timedelta

import bcrypt
import httpx

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

EMERGENT_AUTH_URL = "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data"
SESSION_DAYS = 7

COUNTIES = ["Garland", "Pulaski", "White", "Saline", "Woodruff"]
CATEGORIES = ["Home", "Auto"]
PLATFORM_FEE_PCT = 10

# ---------------------------------------------------------------------------
# Object storage
# ---------------------------------------------------------------------------
STORAGE_BASE = (os.environ.get("INTEGRATION_PROXY_URL") or "").strip() or "https://integrations.emergentagent.com"
STORAGE_URL = STORAGE_BASE.rstrip("/") + "/objstore/api/v1/storage"
EMERGENT_KEY = os.environ.get("EMERGENT_LLM_KEY")
APP_NAME = "i-know-a-guy"
_storage_key = None


def init_storage():
    global _storage_key
    if _storage_key:
        return _storage_key
    resp = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": EMERGENT_KEY}, timeout=30)
    resp.raise_for_status()
    _storage_key = resp.json()["storage_key"]
    return _storage_key


def put_object(path: str, data: bytes, content_type: str) -> dict:
    global _storage_key
    key = init_storage()
    resp = requests.put(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key, "Content-Type": content_type},
        data=data,
        timeout=120,
    )
    if resp.status_code == 503:
        _storage_key = None
        key = init_storage()
        resp = requests.put(
            f"{STORAGE_URL}/objects/{path}",
            headers={"X-Storage-Key": key, "Content-Type": content_type},
            data=data,
            timeout=120,
        )
    if resp.status_code == 402:
        raise HTTPException(status_code=402, detail="Storage quota exceeded")
    resp.raise_for_status()
    return resp.json()


def get_object(path: str):
    global _storage_key
    key = init_storage()
    resp = requests.get(f"{STORAGE_URL}/objects/{path}", headers={"X-Storage-Key": key}, timeout=60)
    if resp.status_code == 503:
        _storage_key = None
        key = init_storage()
        resp = requests.get(f"{STORAGE_URL}/objects/{path}", headers={"X-Storage-Key": key}, timeout=60)
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def iso(dt: datetime) -> str:
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.isoformat()


# ---------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------
class RegisterInput(BaseModel):
    email: EmailStr
    password: str
    name: str
    role: str  # "client" or "contractor"
    counties: List[str] = []
    categories: List[str] = []


class LoginInput(BaseModel):
    email: EmailStr
    password: str


class SessionInput(BaseModel):
    session_id: str
    role: Optional[str] = None


class JobInput(BaseModel):
    title: str
    description: str
    category: str
    county: str
    budget: float
    location: Optional[str] = ""
    bid_days: int = 7  # client-defined length of the bidding window (in days)


class BidInput(BaseModel):
    amount: float
    message: str = ""
    eta_days: Optional[int] = None


class RoleInput(BaseModel):
    role: str
    counties: List[str] = []
    categories: List[str] = []


class ReviewInput(BaseModel):
    stars: int
    comment: str = ""


class MessageInput(BaseModel):
    contractor_id: str
    text: str


# ---------------------------------------------------------------------------
# Auth helpers
# ---------------------------------------------------------------------------
def hash_pw(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_pw(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def public_user(u: dict) -> dict:
    return {
        "user_id": u["user_id"],
        "email": u["email"],
        "name": u.get("name", ""),
        "role": u.get("role"),
        "counties": u.get("counties", []),
        "categories": u.get("categories", []),
        "picture": u.get("picture"),
        "rating": round(u.get("rating", 0), 1),
        "rating_count": u.get("rating_count", 0),
        "jobs_done": u.get("jobs_done", 0),
        "terms_accepted": u.get("terms_accepted", False),
    }


async def create_session(user_id: str) -> str:
    token = secrets.token_urlsafe(32)
    await db.user_sessions.insert_one({
        "session_token": token,
        "user_id": user_id,
        "created_at": now_utc(),
        "expires_at": now_utc() + timedelta(days=SESSION_DAYS),
    })
    return token


async def get_current_user(authorization: Optional[str] = Header(None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Not authenticated")
    token = authorization.split(" ", 1)[1].strip()
    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=401, detail="Invalid session")
    exp = session["expires_at"]
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp < now_utc():
        raise HTTPException(status_code=401, detail="Session expired")
    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


# ---------------------------------------------------------------------------
# Auth routes
# ---------------------------------------------------------------------------
@api_router.get("/")
async def root():
    return {"message": "ArkWork API", "counties": COUNTIES, "categories": CATEGORIES}


@api_router.post("/auth/register")
async def register(body: RegisterInput):
    existing = await db.users.find_one({"email": body.email.lower()})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    if body.role not in ("client", "contractor"):
        raise HTTPException(status_code=400, detail="Invalid role")
    user = {
        "user_id": f"user_{uuid.uuid4().hex[:12]}",
        "email": body.email.lower(),
        "name": body.name,
        "password_hash": hash_pw(body.password),
        "role": body.role,
        "counties": body.counties,
        "categories": body.categories,
        "picture": None,
        "rating": 0,
        "rating_count": 0,
        "jobs_done": 0,
        "terms_accepted": False,
        "created_at": now_utc(),
    }
    await db.users.insert_one(user)
    token = await create_session(user["user_id"])
    return {"session_token": token, "user": public_user(user)}


@api_router.post("/auth/login")
async def login(body: LoginInput):
    user = await db.users.find_one({"email": body.email.lower()})
    if not user or not user.get("password_hash") or not verify_pw(body.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = await create_session(user["user_id"])
    return {"session_token": token, "user": public_user(user)}


@api_router.post("/auth/session")
async def google_session(body: SessionInput):
    async with httpx.AsyncClient(timeout=15) as hc:
        resp = await hc.get(EMERGENT_AUTH_URL, headers={"X-Session-ID": body.session_id})
    if resp.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid session")
    data = resp.json()
    email = data.get("email", "").lower()
    existing = await db.users.find_one({"email": email})
    if existing:
        user = existing
        if body.role and not user.get("role"):
            await db.users.update_one({"user_id": user["user_id"]}, {"$set": {"role": body.role}})
            user["role"] = body.role
    else:
        user = {
            "user_id": f"user_{uuid.uuid4().hex[:12]}",
            "email": email,
            "name": data.get("name", ""),
            "password_hash": None,
            "role": body.role,
            "counties": [],
            "categories": [],
            "picture": data.get("picture"),
            "rating": 0,
            "rating_count": 0,
            "jobs_done": 0,
            "terms_accepted": False,
            "created_at": now_utc(),
        }
        await db.users.insert_one(user)
    token = await create_session(user["user_id"])
    return {"session_token": token, "user": public_user(user)}


@api_router.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return public_user(user)


@api_router.post("/auth/role")
async def set_role(body: RoleInput, user: dict = Depends(get_current_user)):
    if body.role not in ("client", "contractor"):
        raise HTTPException(status_code=400, detail="Invalid role")
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$set": {"role": body.role, "counties": body.counties, "categories": body.categories}},
    )
    updated = await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0})
    return public_user(updated)


@api_router.post("/auth/accept-terms")
async def accept_terms(user: dict = Depends(get_current_user)):
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$set": {"terms_accepted": True, "terms_accepted_at": now_utc()}},
    )
    updated = await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0})
    return public_user(updated)


@api_router.post("/auth/logout")
async def logout(authorization: Optional[str] = Header(None)):
    if authorization and authorization.startswith("Bearer "):
        token = authorization.split(" ", 1)[1].strip()
        await db.user_sessions.delete_one({"session_token": token})
    return {"ok": True}


# ---------------------------------------------------------------------------
# Jobs
# ---------------------------------------------------------------------------
def public_job(j: dict, bid_count: int = 0) -> dict:
    close_at = j.get("bid_close_at")
    bids_open = j["status"] == "open"
    if close_at is not None:
        c = close_at if close_at.tzinfo else close_at.replace(tzinfo=timezone.utc)
        if c < now_utc():
            bids_open = False
    return {
        "job_id": j["job_id"],
        "title": j["title"],
        "description": j["description"],
        "category": j["category"],
        "county": j["county"],
        "budget": j["budget"],
        "location": j.get("location", ""),
        "status": j["status"],
        "client_id": j["client_id"],
        "client_name": j.get("client_name", ""),
        "contractor_id": j.get("contractor_id"),
        "contractor_name": j.get("contractor_name"),
        "accepted_bid_id": j.get("accepted_bid_id"),
        "accepted_amount": j.get("accepted_amount"),
        "bid_count": bid_count,
        "bid_days": j.get("bid_days"),
        "bid_close_at": iso(close_at) if close_at is not None else None,
        "bids_open": bids_open,
        "before_photos": j.get("before_photos", []),
        "after_photos": j.get("after_photos", []),
        "created_at": iso(j["created_at"]),
    }


@api_router.get("/config")
async def config():
    return {"counties": COUNTIES, "categories": CATEGORIES, "platform_fee_pct": PLATFORM_FEE_PCT}


@api_router.get("/jobs")
async def list_jobs(
    county: Optional[str] = None,
    category: Optional[str] = None,
    status: Optional[str] = "open",
    user: dict = Depends(get_current_user),
):
    query = {}
    if county and county != "All":
        query["county"] = county
    if category and category != "All":
        query["category"] = category
    if status and status != "all":
        query["status"] = status
    jobs = await db.jobs.find(query, {"_id": 0}).sort("created_at", -1).to_list(200)
    result = []
    for j in jobs:
        count = await db.bids.count_documents({"job_id": j["job_id"]})
        result.append(public_job(j, count))
    return result


@api_router.post("/jobs")
async def create_job(body: JobInput, user: dict = Depends(get_current_user)):
    if user.get("role") != "client":
        raise HTTPException(status_code=403, detail="Only clients can post jobs")
    if body.county not in COUNTIES:
        raise HTTPException(status_code=400, detail="Invalid county")
    if body.category not in CATEGORIES:
        raise HTTPException(status_code=400, detail="Invalid category")
    bid_days = body.bid_days if body.bid_days and body.bid_days > 0 else 7
    job = {
        "job_id": f"job_{uuid.uuid4().hex[:12]}",
        "title": body.title,
        "description": body.description,
        "category": body.category,
        "county": body.county,
        "budget": body.budget,
        "location": body.location,
        "status": "open",
        "client_id": user["user_id"],
        "client_name": user.get("name", ""),
        "contractor_id": None,
        "contractor_name": None,
        "accepted_bid_id": None,
        "accepted_amount": None,
        "bid_days": bid_days,
        "bid_close_at": now_utc() + timedelta(days=bid_days),
        "created_at": now_utc(),
    }
    await db.jobs.insert_one(job)
    return public_job(job, 0)


@api_router.get("/jobs/{job_id}")
async def get_job(job_id: str, user: dict = Depends(get_current_user)):
    j = await db.jobs.find_one({"job_id": job_id}, {"_id": 0})
    if not j:
        raise HTTPException(status_code=404, detail="Job not found")
    count = await db.bids.count_documents({"job_id": job_id})
    return public_job(j, count)


def public_bid(b: dict) -> dict:
    return {
        "bid_id": b["bid_id"],
        "job_id": b["job_id"],
        "contractor_id": b["contractor_id"],
        "contractor_name": b.get("contractor_name", ""),
        "contractor_rating": b.get("contractor_rating", 0),
        "contractor_rating_count": b.get("contractor_rating_count", 0),
        "contractor_jobs_done": b.get("contractor_jobs_done", 0),
        "amount": b["amount"],
        "message": b.get("message", ""),
        "eta_days": b.get("eta_days"),
        "status": b["status"],
        "created_at": iso(b["created_at"]),
    }


@api_router.get("/jobs/{job_id}/bids")
async def list_bids(job_id: str, user: dict = Depends(get_current_user)):
    bids = await db.bids.find({"job_id": job_id}, {"_id": 0}).to_list(200)
    result = []
    for b in bids:
        contractor = await db.users.find_one({"user_id": b["contractor_id"]}, {"_id": 0})
        item = public_bid(b)
        if contractor:
            item["contractor_rating"] = round(contractor.get("rating", 0), 1)
            item["contractor_rating_count"] = contractor.get("rating_count", 0)
            item["contractor_jobs_done"] = contractor.get("jobs_done", 0)
        result.append(item)
    # Highly-rated contractors rise to the top of the bid list.
    result.sort(key=lambda x: (x.get("contractor_rating", 0), x.get("contractor_rating_count", 0)), reverse=True)
    return result


@api_router.post("/jobs/{job_id}/bids")
async def create_bid(job_id: str, body: BidInput, user: dict = Depends(get_current_user)):
    if user.get("role") != "contractor":
        raise HTTPException(status_code=403, detail="Only contractors can bid")
    job = await db.jobs.find_one({"job_id": job_id})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    if job["status"] != "open":
        raise HTTPException(status_code=400, detail="Job is no longer open for bids")
    close_at = job.get("bid_close_at")
    if close_at is not None:
        c = close_at if close_at.tzinfo else close_at.replace(tzinfo=timezone.utc)
        if c < now_utc():
            raise HTTPException(status_code=400, detail="The bidding window for this job has closed")
    existing = await db.bids.find_one({"job_id": job_id, "contractor_id": user["user_id"]})
    if existing:
        raise HTTPException(status_code=400, detail="You already placed a bid on this job")
    bid = {
        "bid_id": f"bid_{uuid.uuid4().hex[:12]}",
        "job_id": job_id,
        "contractor_id": user["user_id"],
        "contractor_name": user.get("name", ""),
        "contractor_rating": user.get("rating", 0),
        "amount": body.amount,
        "message": body.message,
        "eta_days": body.eta_days,
        "status": "pending",
        "created_at": now_utc(),
    }
    await db.bids.insert_one(bid)
    return public_bid(bid)


@api_router.post("/bids/{bid_id}/accept")
async def accept_bid(bid_id: str, user: dict = Depends(get_current_user)):
    bid = await db.bids.find_one({"bid_id": bid_id})
    if not bid:
        raise HTTPException(status_code=404, detail="Bid not found")
    job = await db.jobs.find_one({"job_id": bid["job_id"]})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    if job["client_id"] != user["user_id"]:
        raise HTTPException(status_code=403, detail="Only the job owner can accept a bid")
    if job["status"] != "open":
        raise HTTPException(status_code=400, detail="A bid has already been accepted")
    await db.jobs.update_one(
        {"job_id": job["job_id"]},
        {"$set": {
            "status": "assigned",
            "contractor_id": bid["contractor_id"],
            "contractor_name": bid["contractor_name"],
            "accepted_bid_id": bid_id,
            "accepted_amount": bid["amount"],
        }},
    )
    await db.bids.update_one({"bid_id": bid_id}, {"$set": {"status": "accepted"}})
    await db.bids.update_many(
        {"job_id": job["job_id"], "bid_id": {"$ne": bid_id}},
        {"$set": {"status": "rejected"}},
    )
    updated = await db.jobs.find_one({"job_id": job["job_id"]}, {"_id": 0})
    return public_job(updated, await db.bids.count_documents({"job_id": job["job_id"]}))


# ---------------------------------------------------------------------------
# Payments (10% platform fee ledger)
# ---------------------------------------------------------------------------
def fee_split(amount_cents: int):
    fee = (amount_cents * PLATFORM_FEE_PCT + 50) // 100
    return fee, amount_cents - fee


@api_router.get("/jobs/{job_id}/payment-quote")
async def payment_quote(job_id: str, user: dict = Depends(get_current_user)):
    job = await db.jobs.find_one({"job_id": job_id})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    if job["client_id"] != user["user_id"]:
        raise HTTPException(status_code=403, detail="Not your job")
    if not job.get("accepted_amount"):
        raise HTTPException(status_code=400, detail="No accepted bid to pay")
    amount_cents = int(round(job["accepted_amount"] * 100))
    fee, payout = fee_split(amount_cents)
    return {
        "job_id": job_id,
        "job_title": job["title"],
        "contractor_name": job.get("contractor_name"),
        "amount_cents": amount_cents,
        "platform_fee_cents": fee,
        "contractor_owed_cents": payout,
        "platform_fee_pct": PLATFORM_FEE_PCT,
    }


@api_router.post("/jobs/{job_id}/pay")
async def pay_job(job_id: str, user: dict = Depends(get_current_user)):
    job = await db.jobs.find_one({"job_id": job_id})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    if job["client_id"] != user["user_id"]:
        raise HTTPException(status_code=403, detail="Not your job")
    if job["status"] != "completed":
        raise HTTPException(status_code=400, detail="The 10% fee is collected after the job is completed")
    amount_cents = int(round(job["accepted_amount"] * 100))
    fee, payout = fee_split(amount_cents)
    payment = {
        "payment_id": f"pay_{uuid.uuid4().hex[:12]}",
        "job_id": job_id,
        "bid_id": job.get("accepted_bid_id"),
        "client_id": user["user_id"],
        "contractor_id": job.get("contractor_id"),
        "amount_cents": amount_cents,
        "platform_fee_cents": fee,
        "contractor_owed_cents": payout,
        "status": "succeeded",
        "payout_status": "pending",
        "created_at": now_utc(),
    }
    await db.payments.insert_one(payment)
    await db.jobs.update_one({"job_id": job_id}, {"$set": {"status": "paid"}})
    await db.users.update_one({"user_id": job.get("contractor_id")}, {"$inc": {"jobs_done": 1}})
    return {
        "payment_id": payment["payment_id"],
        "status": "succeeded",
        "amount_cents": amount_cents,
        "platform_fee_cents": fee,
        "contractor_owed_cents": payout,
    }


# ---------------------------------------------------------------------------
# Dashboards
# ---------------------------------------------------------------------------
@api_router.get("/my/jobs")
async def my_jobs(user: dict = Depends(get_current_user)):
    jobs = await db.jobs.find({"client_id": user["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)
    result = []
    for j in jobs:
        count = await db.bids.count_documents({"job_id": j["job_id"]})
        result.append(public_job(j, count))
    return result


@api_router.get("/my/bids")
async def my_bids(user: dict = Depends(get_current_user)):
    bids = await db.bids.find({"contractor_id": user["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)
    result = []
    for b in bids:
        job = await db.jobs.find_one({"job_id": b["job_id"]}, {"_id": 0})
        item = public_bid(b)
        item["job"] = public_job(job) if job else None
        result.append(item)
    return result


@api_router.get("/my/earnings")
async def my_earnings(user: dict = Depends(get_current_user)):
    payments = await db.payments.find({"contractor_id": user["user_id"]}, {"_id": 0}).to_list(500)
    total = sum(p["contractor_owed_cents"] for p in payments)
    return {"total_earned_cents": total, "jobs_paid": len(payments)}


# ---------------------------------------------------------------------------
# Job completion (photo-proof gate) + reviews
# ---------------------------------------------------------------------------
@api_router.post("/jobs/{job_id}/complete")
async def complete_job(job_id: str, user: dict = Depends(get_current_user)):
    job = await db.jobs.find_one({"job_id": job_id})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    if job["client_id"] != user["user_id"]:
        raise HTTPException(status_code=403, detail="Only the client can confirm completion")
    if job["status"] != "assigned":
        raise HTTPException(status_code=400, detail="Only an in-progress job can be marked complete")
    if not job.get("after_photos"):
        raise HTTPException(status_code=400, detail="The contractor must upload an 'after' photo first")
    await db.jobs.update_one({"job_id": job_id}, {"$set": {"status": "completed", "completed_at": now_utc()}})
    updated = await db.jobs.find_one({"job_id": job_id}, {"_id": 0})
    return public_job(updated, await db.bids.count_documents({"job_id": job_id}))


def public_review(r: dict) -> dict:
    return {
        "review_id": r["review_id"],
        "job_id": r["job_id"],
        "rater_id": r["rater_id"],
        "rater_name": r.get("rater_name", ""),
        "ratee_id": r["ratee_id"],
        "stars": r["stars"],
        "comment": r.get("comment", ""),
        "created_at": iso(r["created_at"]),
    }


async def recompute_rating(user_id: str):
    reviews = await db.reviews.find({"ratee_id": user_id}, {"_id": 0}).to_list(1000)
    if reviews:
        avg = sum(r["stars"] for r in reviews) / len(reviews)
    else:
        avg = 0
    await db.users.update_one(
        {"user_id": user_id},
        {"$set": {"rating": avg, "rating_count": len(reviews)}},
    )


@api_router.post("/jobs/{job_id}/review")
async def create_review(job_id: str, body: ReviewInput, user: dict = Depends(get_current_user)):
    if body.stars < 1 or body.stars > 5:
        raise HTTPException(status_code=400, detail="Stars must be 1-5")
    job = await db.jobs.find_one({"job_id": job_id})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    if job["status"] not in ("completed", "paid"):
        raise HTTPException(status_code=400, detail="You can review after the job is completed")
    uid = user["user_id"]
    if uid == job["client_id"]:
        ratee = job.get("contractor_id")
    elif uid == job.get("contractor_id"):
        ratee = job["client_id"]
    else:
        raise HTTPException(status_code=403, detail="You were not part of this job")
    existing = await db.reviews.find_one({"job_id": job_id, "rater_id": uid})
    if existing:
        raise HTTPException(status_code=400, detail="You already reviewed this job")
    review = {
        "review_id": f"rev_{uuid.uuid4().hex[:12]}",
        "job_id": job_id,
        "rater_id": uid,
        "rater_name": user.get("name", ""),
        "ratee_id": ratee,
        "stars": body.stars,
        "comment": body.comment,
        "created_at": now_utc(),
    }
    await db.reviews.insert_one(review)
    await recompute_rating(ratee)
    return public_review(review)


@api_router.get("/jobs/{job_id}/reviews")
async def job_reviews(job_id: str, user: dict = Depends(get_current_user)):
    reviews = await db.reviews.find({"job_id": job_id}, {"_id": 0}).to_list(50)
    mine = next((r for r in reviews if r["rater_id"] == user["user_id"]), None)
    return {"reviews": [public_review(r) for r in reviews], "my_review": public_review(mine) if mine else None}


@api_router.get("/users/{user_id}/reviews")
async def user_reviews(user_id: str, _: dict = Depends(get_current_user)):
    reviews = await db.reviews.find({"ratee_id": user_id}, {"_id": 0}).sort("created_at", -1).to_list(100)
    u = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    return {
        "user": public_user(u) if u else None,
        "reviews": [public_review(r) for r in reviews],
    }


# ---------------------------------------------------------------------------
# In-app chat (available once a contractor has bid on the job)
# ---------------------------------------------------------------------------
def public_message(m: dict) -> dict:
    return {
        "message_id": m["message_id"],
        "job_id": m["job_id"],
        "contractor_id": m["contractor_id"],
        "sender_id": m["sender_id"],
        "text": m["text"],
        "created_at": iso(m["created_at"]),
    }


@api_router.get("/conversations")
async def conversations(user: dict = Depends(get_current_user)):
    uid = user["user_id"]
    threads = []
    if user.get("role") == "client":
        jobs = await db.jobs.find({"client_id": uid}, {"_id": 0}).to_list(200)
        for j in jobs:
            bids = await db.bids.find({"job_id": j["job_id"]}, {"_id": 0}).to_list(200)
            for b in bids:
                threads.append((j, b["contractor_id"], b.get("contractor_name", "")))
    else:
        bids = await db.bids.find({"contractor_id": uid}, {"_id": 0}).to_list(200)
        for b in bids:
            j = await db.jobs.find_one({"job_id": b["job_id"]}, {"_id": 0})
            if j:
                threads.append((j, uid, user.get("name", "")))

    result = []
    for j, contractor_id, contractor_name in threads:
        last = await db.messages.find_one(
            {"job_id": j["job_id"], "contractor_id": contractor_id}, {"_id": 0}, sort=[("created_at", -1)]
        )
        if user.get("role") == "client":
            counterpart_id, counterpart_name = contractor_id, contractor_name
        else:
            counterpart_id, counterpart_name = j["client_id"], j.get("client_name", "")
        result.append({
            "job_id": j["job_id"],
            "job_title": j["title"],
            "job_status": j["status"],
            "contractor_id": contractor_id,
            "counterpart_id": counterpart_id,
            "counterpart_name": counterpart_name,
            "last_message": last["text"] if last else None,
            "last_at": iso(last["created_at"]) if last else iso(j["created_at"]),
        })
    result.sort(key=lambda x: x["last_at"], reverse=True)
    return result


async def _thread_access(job_id: str, contractor_id: str, user: dict):
    job = await db.jobs.find_one({"job_id": job_id})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    uid = user["user_id"]
    if uid != job["client_id"] and uid != contractor_id:
        raise HTTPException(status_code=403, detail="Not part of this conversation")
    bid = await db.bids.find_one({"job_id": job_id, "contractor_id": contractor_id})
    if not bid:
        raise HTTPException(status_code=400, detail="Chat opens after a bid is placed")
    return job


@api_router.get("/jobs/{job_id}/messages")
async def get_messages(job_id: str, contractor_id: str = Query(...), user: dict = Depends(get_current_user)):
    await _thread_access(job_id, contractor_id, user)
    msgs = await db.messages.find(
        {"job_id": job_id, "contractor_id": contractor_id}, {"_id": 0}
    ).sort("created_at", 1).to_list(500)
    return [public_message(m) for m in msgs]


@api_router.post("/jobs/{job_id}/messages")
async def send_message(job_id: str, body: MessageInput, user: dict = Depends(get_current_user)):
    if not body.text.strip():
        raise HTTPException(status_code=400, detail="Message cannot be empty")
    await _thread_access(job_id, body.contractor_id, user)
    msg = {
        "message_id": f"msg_{uuid.uuid4().hex[:12]}",
        "job_id": job_id,
        "contractor_id": body.contractor_id,
        "sender_id": user["user_id"],
        "text": body.text.strip(),
        "created_at": now_utc(),
    }
    await db.messages.insert_one(msg)
    return public_message(msg)


# ---------------------------------------------------------------------------
# Before / After job photos (uploaded by the assigned contractor)
# ---------------------------------------------------------------------------
ALLOWED_IMG = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic"}


@api_router.post("/jobs/{job_id}/photos")
async def upload_job_photo(
    job_id: str,
    phase: str = Form(...),
    file: UploadFile = File(...),
    user: dict = Depends(get_current_user),
):
    if phase not in ("before", "after"):
        raise HTTPException(status_code=400, detail="phase must be 'before' or 'after'")
    job = await db.jobs.find_one({"job_id": job_id})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    if job.get("contractor_id") != user["user_id"]:
        raise HTTPException(status_code=403, detail="Only the assigned contractor can upload photos")
    if job.get("status") not in ("assigned", "paid", "completed"):
        raise HTTPException(status_code=400, detail="Photos can be added after a bid is accepted")

    content = await file.read()
    if len(content) > 12 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image too large (max 12MB)")
    ctype = file.content_type or "image/jpeg"
    ext = ALLOWED_IMG.get(ctype, "jpg")
    path = f"{APP_NAME}/uploads/{user['user_id']}/{uuid.uuid4().hex}.{ext}"
    await run_in_threadpool(put_object, path, content, ctype)

    entry = {"path": path, "uploaded_at": iso(now_utc())}
    field = "before_photos" if phase == "before" else "after_photos"
    await db.jobs.update_one({"job_id": job_id}, {"$push": {field: entry}})
    updated = await db.jobs.find_one({"job_id": job_id}, {"_id": 0})
    return public_job(updated, await db.bids.count_documents({"job_id": job_id}))


@api_router.get("/files/{path:path}")
async def serve_file(path: str, token: Optional[str] = Query(None), authorization: Optional[str] = Header(None)):
    tok = None
    if authorization and authorization.startswith("Bearer "):
        tok = authorization.split(" ", 1)[1].strip()
    elif token:
        tok = token
    if not tok:
        raise HTTPException(status_code=401, detail="Not authenticated")
    session = await db.user_sessions.find_one({"session_token": tok}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=401, detail="Invalid session")
    try:
        content, ctype = await run_in_threadpool(get_object, path)
    except Exception:
        raise HTTPException(status_code=404, detail="File not found")
    return Response(content=content, media_type=ctype, headers={"Cache-Control": "public, max-age=31536000"})


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.users.create_index("user_id", unique=True)
    await db.user_sessions.create_index("session_token", unique=True)
    await db.user_sessions.create_index("expires_at", expireAfterSeconds=0)
    await db.jobs.create_index("job_id", unique=True)
    await db.bids.create_index("bid_id", unique=True)
    await db.reviews.create_index([("job_id", 1), ("rater_id", 1)], unique=True)
    await db.reviews.create_index("ratee_id")
    await db.messages.create_index([("job_id", 1), ("contractor_id", 1), ("created_at", 1)])
    try:
        await run_in_threadpool(init_storage)
        logger.info("Object storage initialized")
    except Exception as e:
        logger.warning(f"Storage init failed (will retry on demand): {e}")


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
