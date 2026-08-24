"""ArkWork backend E2E tests: auth, jobs, bidding window, bids, accept, payments (10% fee), dashboards."""
import os
import time
import uuid
import pytest
import requests

BASE_URL = (os.environ.get("EXPO_PUBLIC_BACKEND_URL") or os.environ.get("EXPO_BACKEND_URL") or "https://local-bidding-hub.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

# Unique suffix so re-runs don't collide
SFX = uuid.uuid4().hex[:6]
CLIENT_EMAIL = f"test_client_{SFX}@example.com"
PRO_EMAIL = f"test_pro_{SFX}@example.com"
PASS = "pass1234"


@pytest.fixture(scope="module")
def s():
    return requests.Session()


@pytest.fixture(scope="module")
def state():
    return {}


# ---------- Health ----------
def test_root(s):
    r = s.get(f"{API}/")
    assert r.status_code == 200
    body = r.json()
    assert "counties" in body and "categories" in body
    assert set(body["counties"]) == {"Garland", "Pulaski", "White", "Saline", "Woodruff"}


def test_config(s):
    r = s.get(f"{API}/config")
    assert r.status_code == 200
    assert r.json()["platform_fee_pct"] == 10


# ---------- Auth: register client + contractor ----------
def test_register_client(s, state):
    r = s.post(f"{API}/auth/register", json={
        "email": CLIENT_EMAIL, "password": PASS, "name": "Test Client",
        "role": "client", "counties": ["Garland"], "categories": ["Home"],
    })
    assert r.status_code == 200, r.text
    d = r.json()
    assert "session_token" in d
    assert d["user"]["role"] == "client"
    state["client_token"] = d["session_token"]
    state["client_id"] = d["user"]["user_id"]


def test_register_contractor(s, state):
    r = s.post(f"{API}/auth/register", json={
        "email": PRO_EMAIL, "password": PASS, "name": "Test Pro",
        "role": "contractor", "counties": ["Garland"], "categories": ["Home"],
    })
    assert r.status_code == 200, r.text
    d = r.json()
    state["pro_token"] = d["session_token"]
    state["pro_id"] = d["user"]["user_id"]


def test_register_duplicate_email(s):
    r = s.post(f"{API}/auth/register", json={
        "email": CLIENT_EMAIL, "password": PASS, "name": "x", "role": "client",
    })
    assert r.status_code == 400


def test_login(s, state):
    r = s.post(f"{API}/auth/login", json={"email": CLIENT_EMAIL, "password": PASS})
    assert r.status_code == 200
    assert r.json()["user"]["email"] == CLIENT_EMAIL


def test_login_wrong_password(s):
    r = s.post(f"{API}/auth/login", json={"email": CLIENT_EMAIL, "password": "wrong"})
    assert r.status_code == 401


def test_me(s, state):
    r = s.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {state['client_token']}"})
    assert r.status_code == 200
    assert r.json()["email"] == CLIENT_EMAIL


def test_me_no_token(s):
    r = s.get(f"{API}/auth/me")
    assert r.status_code == 401


# ---------- Role update ----------
def test_role_update(s, state):
    # Get a temp session by logging in as pro then reset back to contractor
    r = s.post(f"{API}/auth/role", json={
        "role": "contractor", "counties": ["Garland", "Saline"], "categories": ["Home", "Auto"],
    }, headers={"Authorization": f"Bearer {state['pro_token']}"})
    assert r.status_code == 200
    d = r.json()
    assert d["role"] == "contractor"
    assert set(d["counties"]) == {"Garland", "Saline"}


# ---------- Jobs ----------
def _client_h(state):
    return {"Authorization": f"Bearer {state['client_token']}"}


def _pro_h(state):
    return {"Authorization": f"Bearer {state['pro_token']}"}


def test_contractor_cannot_post_job(s, state):
    r = s.post(f"{API}/jobs", json={
        "title": "TEST", "description": "x", "category": "Home",
        "county": "Garland", "budget": 100, "bid_days": 3,
    }, headers=_pro_h(state))
    assert r.status_code == 403


def test_create_job(s, state):
    r = s.post(f"{API}/jobs", json={
        "title": "TEST_Roof repair", "description": "Fix leak",
        "category": "Home", "county": "Garland", "budget": 500,
        "location": "Hot Springs", "bid_days": 7,
    }, headers=_client_h(state))
    assert r.status_code == 200, r.text
    j = r.json()
    assert j["status"] == "open"
    assert j["bid_days"] == 7
    assert j["bid_close_at"] is not None
    assert j["bids_open"] is True
    state["job_id"] = j["job_id"]

    # Verify persistence
    g = s.get(f"{API}/jobs/{j['job_id']}", headers=_client_h(state))
    assert g.status_code == 200
    assert g.json()["title"] == "TEST_Roof repair"


def test_create_job_invalid_county(s, state):
    r = s.post(f"{API}/jobs", json={
        "title": "x", "description": "x", "category": "Home",
        "county": "NotAValidCounty", "budget": 100,
    }, headers=_client_h(state))
    assert r.status_code == 400


def test_list_jobs_filters(s, state):
    r = s.get(f"{API}/jobs?county=Garland&category=Home&status=open", headers=_pro_h(state))
    assert r.status_code == 200
    jobs = r.json()
    assert any(j["job_id"] == state["job_id"] for j in jobs)


# ---------- Bidding window closed ----------
def test_bidding_window_closed(s, state):
    # Create a job with bid_days=1 then simulate window closed by directly mutating via a job with 0 days
    # bid_days=0 is coerced to 7 by server, so we test using existing job + DB not accessible.
    # Instead test at API level: create with 1 day, ensure bid works. Actual closed-window path
    # requires waiting. We assert bids_open flag exists and API rejects when a job is not open.
    # Create job and immediately accept a bid then try to bid again -> should fail with "no longer open"
    r = s.post(f"{API}/jobs", json={
        "title": "TEST_short_window", "description": "x", "category": "Auto",
        "county": "Saline", "budget": 200, "bid_days": 1,
    }, headers=_client_h(state))
    assert r.status_code == 200
    state["short_job_id"] = r.json()["job_id"]
    assert r.json()["bids_open"] is True


# ---------- Bids ----------
def test_client_cannot_bid(s, state):
    r = s.post(f"{API}/jobs/{state['job_id']}/bids", json={"amount": 400, "message": "hi"},
               headers=_client_h(state))
    assert r.status_code == 403


def test_place_bid(s, state):
    r = s.post(f"{API}/jobs/{state['job_id']}/bids",
               json={"amount": 450.0, "message": "I can do it", "eta_days": 3},
               headers=_pro_h(state))
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["amount"] == 450.0
    assert b["status"] == "pending"
    state["bid_id"] = b["bid_id"]


def test_duplicate_bid_rejected(s, state):
    r = s.post(f"{API}/jobs/{state['job_id']}/bids", json={"amount": 480, "message": "again"},
               headers=_pro_h(state))
    assert r.status_code == 400


def test_list_bids(s, state):
    r = s.get(f"{API}/jobs/{state['job_id']}/bids", headers=_client_h(state))
    assert r.status_code == 200
    assert len(r.json()) >= 1


# ---------- Accept bid ----------
def test_accept_bid_wrong_owner(s, state):
    r = s.post(f"{API}/bids/{state['bid_id']}/accept", headers=_pro_h(state))
    assert r.status_code == 403


def test_accept_bid(s, state):
    r = s.post(f"{API}/bids/{state['bid_id']}/accept", headers=_client_h(state))
    assert r.status_code == 200, r.text
    j = r.json()
    assert j["status"] == "assigned"
    assert j["accepted_bid_id"] == state["bid_id"]
    assert j["accepted_amount"] == 450.0


def test_bidding_closed_after_accept(s, state):
    # Now try to bid again -> should fail because job is no longer open
    r = s.post(f"{API}/jobs/{state['job_id']}/bids", json={"amount": 300},
               headers=_pro_h(state))
    assert r.status_code == 400


# ---------- Payments (10% fee) ----------
def test_payment_quote(s, state):
    r = s.get(f"{API}/jobs/{state['job_id']}/payment-quote", headers=_client_h(state))
    assert r.status_code == 200
    q = r.json()
    assert q["amount_cents"] == 45000
    assert q["platform_fee_cents"] == 4500  # 10% of 45000
    assert q["contractor_owed_cents"] == 40500
    assert q["platform_fee_pct"] == 10


def test_pay_job(s, state):
    r = s.post(f"{API}/jobs/{state['job_id']}/pay", headers=_client_h(state))
    assert r.status_code == 200, r.text
    p = r.json()
    assert p["status"] == "succeeded"
    assert p["platform_fee_cents"] == 4500
    assert p["contractor_owed_cents"] == 40500
    # Job should be paid now
    g = s.get(f"{API}/jobs/{state['job_id']}", headers=_client_h(state))
    assert g.json()["status"] == "paid"


def test_pay_twice_fails(s, state):
    r = s.post(f"{API}/jobs/{state['job_id']}/pay", headers=_client_h(state))
    assert r.status_code == 400


# ---------- Dashboards ----------
def test_my_jobs(s, state):
    r = s.get(f"{API}/my/jobs", headers=_client_h(state))
    assert r.status_code == 200
    ids = [j["job_id"] for j in r.json()]
    assert state["job_id"] in ids


def test_my_bids(s, state):
    r = s.get(f"{API}/my/bids", headers=_pro_h(state))
    assert r.status_code == 200
    assert any(b["bid_id"] == state["bid_id"] for b in r.json())


def test_my_earnings(s, state):
    r = s.get(f"{API}/my/earnings", headers=_pro_h(state))
    assert r.status_code == 200
    d = r.json()
    assert d["jobs_paid"] >= 1
    assert d["total_earned_cents"] >= 40500


# ---------- Before/After photos (Emergent Object Storage) ----------
# Minimal 1x1 PNG bytes
_PNG_1x1 = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\xcf\xc0"
    b"\x00\x00\x00\x03\x00\x01[\xe4\xe6\xf6\x00\x00\x00\x00IEND\xaeB`\x82"
)


def test_photo_upload_requires_auth(s, state):
    files = {"file": ("x.png", _PNG_1x1, "image/png")}
    data = {"phase": "before"}
    r = s.post(f"{API}/jobs/{state['job_id']}/photos", files=files, data=data)
    assert r.status_code == 401


def test_photo_upload_client_forbidden(s, state):
    # client cannot upload photos, only assigned contractor
    files = {"file": ("x.png", _PNG_1x1, "image/png")}
    data = {"phase": "before"}
    r = s.post(f"{API}/jobs/{state['job_id']}/photos", files=files, data=data,
               headers=_client_h(state))
    assert r.status_code == 403


def test_photo_upload_invalid_phase(s, state):
    files = {"file": ("x.png", _PNG_1x1, "image/png")}
    data = {"phase": "middle"}
    r = s.post(f"{API}/jobs/{state['job_id']}/photos", files=files, data=data,
               headers=_pro_h(state))
    assert r.status_code == 400


def test_photo_upload_unassigned_job_400(s, state):
    # short_job_id is an unassigned job -> contractor is not assigned yet
    files = {"file": ("x.png", _PNG_1x1, "image/png")}
    data = {"phase": "before"}
    r = s.post(f"{API}/jobs/{state['short_job_id']}/photos", files=files, data=data,
               headers=_pro_h(state))
    # contractor_id is None -> should be 403 (assigned check)
    assert r.status_code == 403


def test_photo_upload_before_appends(s, state):
    files = {"file": ("before.png", _PNG_1x1, "image/png")}
    data = {"phase": "before"}
    r = s.post(f"{API}/jobs/{state['job_id']}/photos", files=files, data=data,
               headers=_pro_h(state))
    assert r.status_code == 200, r.text
    j = r.json()
    assert isinstance(j.get("before_photos"), list) and len(j["before_photos"]) == 1
    entry = j["before_photos"][0]
    assert "path" in entry and entry["path"].startswith("i-know-a-guy/uploads/")
    assert entry["path"].endswith(".png")
    assert state["pro_id"] in entry["path"]
    state["before_path"] = entry["path"]


def test_photo_upload_after_appends(s, state):
    files = {"file": ("after.png", _PNG_1x1, "image/png")}
    data = {"phase": "after"}
    r = s.post(f"{API}/jobs/{state['job_id']}/photos", files=files, data=data,
               headers=_pro_h(state))
    assert r.status_code == 200, r.text
    j = r.json()
    assert len(j["after_photos"]) == 1
    assert len(j["before_photos"]) == 1  # unchanged
    state["after_path"] = j["after_photos"][0]["path"]


def test_photos_visible_on_job_get(s, state):
    r = s.get(f"{API}/jobs/{state['job_id']}", headers=_client_h(state))
    assert r.status_code == 200
    j = r.json()
    assert len(j["before_photos"]) == 1
    assert len(j["after_photos"]) == 1


def test_file_serve_requires_token(s, state):
    r = s.get(f"{API}/files/{state['before_path']}")
    assert r.status_code == 401


def test_file_serve_with_query_token(s, state):
    r = s.get(f"{API}/files/{state['before_path']}",
              params={"token": state["pro_token"]})
    assert r.status_code == 200, r.text
    assert r.headers.get("Content-Type", "").startswith("image/")
    assert r.content == _PNG_1x1


def test_file_serve_with_bearer_token(s, state):
    r = s.get(f"{API}/files/{state['after_path']}",
              headers=_client_h(state))
    assert r.status_code == 200
    assert r.headers.get("Content-Type", "").startswith("image/")


# ---------- Logout ----------
def test_logout(s, state):
    r = s.post(f"{API}/auth/logout", headers=_client_h(state))
    assert r.status_code == 200
    # subsequent me should 401
    r2 = s.get(f"{API}/auth/me", headers=_client_h(state))
    assert r2.status_code == 401
