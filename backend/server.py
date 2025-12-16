from __future__ import annotations

import json
import logging
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

import requests
from dotenv import load_dotenv
from fastapi import APIRouter, FastAPI, Header, HTTPException, Request
from motor.motor_asyncio import AsyncIOMotorClient
from starlette.middleware.cors import CORSMiddleware

from emergentintegrations.llm.chat import FileContent, LlmChat, UserMessage

from agrit_models import (
    PhotoHistoryItem,
    AiChatRequest,
    AiChatResponse,
    AiPhotoRequest,
    AiPhotoResponse,
    Asset,
    Chat,
    CommunityUser,
    CreateGroupChat,
    CreatePrivateChat,
    EquipmentCreate,
    Farm,
    FarmCreate,
    FieldCreate,
    GreenhouseCreate,
    Lesson,
    LivestockCreate,
    MarketListing,
    MarketListingCreate,
    Message,
    NewsItem,
    PostMessage,
    Profile,
    ProfileUpdate,
    RentalListing,
    RentalListingCreate,
    Task,
    TaskCreate,
    WeatherCurrent,
 )
from agrit_seed import ensure_demo_seed, reset_demo
from agrit_utils import (
    get_device_id,
    get_role,
    new_id,
    now_utc,
    normalize_image_base64_to_png,
    region_to_latlon,
    weather_icon,
)


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

logger = logging.getLogger("agrit")
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

app = FastAPI(title="AGRIT API")
api_router = APIRouter(prefix="/api")


# ----------------------------
# Helpers
# ----------------------------


def _mongo_clean(doc: Dict[str, Any]) -> Dict[str, Any]:
    doc.pop("_id", None)
    return doc


async def _get_profile(device_id: str) -> Optional[Dict[str, Any]]:
    return await db.profiles.find_one({"device_id": device_id}, {"_id": 0})


async def _ensure_profile_in_directory(profile: Dict[str, Any]) -> None:
    await db.users_directory.update_one(
        {"id": profile["id"]},
        {
            "$set": {
                "id": profile["id"],
                "name": profile["name"],
                "region": profile["region"],
                "profile_photo_base64": None,
                "farm_type": "Dehqonchilik",
                "crop_type": None,
            }
        },
        upsert=True,
    )


def _status_from_risk(idx: int) -> str:
    if idx >= 70:
        return "red"
    if idx >= 40:
        return "yellow"
    return "green"


def _compute_field_intel(data: Dict[str, Any]) -> Dict[str, Any]:
    size = float(data.get("size_ha") or 0)
    crop = (data.get("crop_type") or "").lower()
    irrigation = (data.get("irrigation_type") or "").lower()

    base_yield_ton_per_ha = 35
    if "pomidor" in crop:
        base_yield_ton_per_ha = 45
    elif "bodring" in crop:
        base_yield_ton_per_ha = 38
    elif "bug" in crop:
        base_yield_ton_per_ha = 5

    yield_prediction = int(size * base_yield_ton_per_ha)

    water_factor = 1.0
    if "tomchi" in irrigation:
        water_factor = 0.75
    elif "ariq" in irrigation or "kanal" in irrigation:
        water_factor = 1.2

    water_needs = int(size * 120 * water_factor)

    pest_score = 35
    if "pomidor" in crop:
        pest_score = 48
    if "bodring" in crop:
        pest_score = 43

    soil = (data.get("soil_type") or "").lower()
    if "sho" in soil or "tuz" in soil:
        pest_score += 12

    risk_index = min(100, max(0, pest_score + int((water_factor - 0.9) * 25)))

    pest_risk = "past"
    if risk_index >= 65:
        pest_risk = "yuqori"
    elif risk_index >= 40:
        pest_risk = "o‘rtacha"

    return {
        "yield_prediction_ton": yield_prediction,
        "water_needs_m3_week": water_needs,
        "pest_risk": pest_risk,
        "agro_risk_index": risk_index,
        "cost_profit": {
            "estimated_cost_uzs": int(size * 5_500_000),
            "estimated_revenue_uzs": int(yield_prediction * 1_200_000),
        },
        "crop_rotation_tip": "Keyingi mavsumda dukkakli ekin bilan almashlash tavsiya etiladi.",
        "soil_health": "Organik o‘g‘it qo‘shish foydali.",
    }


def _compute_greenhouse_intel(data: Dict[str, Any]) -> Dict[str, Any]:
    t = float(data.get("temperature_c") or 0)
    h = float(data.get("humidity_pct") or 0)
    crop = (data.get("crop") or "").lower()

    ideal_temp = (22, 28)
    ideal_hum = (60, 75)
    if "bodring" in crop:
        ideal_hum = (65, 85)

    alerts = []
    suggestions = []

    if t < ideal_temp[0]:
        alerts.append("Harorat past")
        suggestions.append("Isitishni yoqing yoki issiqlikni ushlang")
    if t > ideal_temp[1]:
        alerts.append("Harorat yuqori")
        suggestions.append("Ventilyatsiyani oching va soyabonga e’tibor bering")

    if h < ideal_hum[0]:
        alerts.append("Namlik past")
        suggestions.append("Namlagich/sug‘orish rejimini tekshiring")
    if h > ideal_hum[1]:
        alerts.append("Namlik yuqori")
        suggestions.append("Havo almashinuvini oshiring, zamburug‘ xavfini pasaytiring")

    risk_index = 30 + 10 * len(alerts)
    if (data.get("ventilation_status") or "") == "closed" and t > ideal_temp[1]:
        risk_index += 15

    return {
        "ideal_temp_c": [ideal_temp[0], ideal_temp[1]],
        "ideal_humidity_pct": [ideal_hum[0], ideal_hum[1]],
        "alerts": alerts,
        "suggestions": suggestions,
        "agro_risk_index": min(100, risk_index),
        "iot_ready": True,
    }


def _compute_livestock_intel(data: Dict[str, Any]) -> Dict[str, Any]:
    qty = int(data.get("quantity") or 0)
    alerts = []

    dates = data.get("vaccination_dates") or []
    upcoming = None
    try:
        parsed = [datetime.fromisoformat(d) for d in dates if isinstance(d, str)]
        parsed.sort()
        now = datetime.now(timezone.utc)
        for d in parsed:
            if d.replace(tzinfo=timezone.utc) > now:
                upcoming = d.date().isoformat()
                break
    except Exception:
        upcoming = None

    if upcoming:
        alerts.append(f"Keyingi emlash: {upcoming}")

    risk_index = 15 + (10 if qty >= 20 else 0)
    feeding_tip = "Mineral va vitamin qo‘shimcha balansini saqlang"

    return {
        "health_status": "yaxshi",
        "alerts": alerts,
        "feeding_tip": feeding_tip,
        "agro_risk_index": min(100, risk_index),
    }


def _compute_equipment_intel(data: Dict[str, Any]) -> Dict[str, Any]:
    hours = int(data.get("next_service_hours") or 0)
    risk = 10
    if hours < 50:
        risk = 45
    tip = "Yog‘, filtr, shinalar bosimini tekshiring"
    return {"service_tip": tip, "agro_risk_index": risk}


def _auto_tasks_for_field(field_data: Dict[str, Any], farm_id: str, asset_id: str, device_id: str) -> List[Dict[str, Any]]:
    try:
        planting = datetime.fromisoformat(field_data.get("planting_date"))
    except Exception:
        planting = datetime.now(timezone.utc)

    def d(days: int) -> str:
        return (planting + timedelta(days=days)).date().isoformat()

    tasks = [
        ("Sug‘orish", d(3)),
        ("O‘g‘itlash", d(10)),
        ("Zararkunanda nazorati", d(15)),
        ("Hosil yig‘imi", d(75)),
    ]
    out = []
    for title, due in tasks:
        out.append(
            {
                "id": new_id(),
                "device_id": device_id,
                "farm_id": farm_id,
                "asset_id": asset_id,
                "title": f"{title} ({field_data.get('name','dala')})",
                "due_date": due,
                "status": "open",
                "source": "auto",
                "created_at": now_utc(),
                "completed_at": None,
            }
        )
    return out


async def _weather_current(region: str) -> WeatherCurrent:
    lat, lon = region_to_latlon(region)
    cache = await db.weather_cache.find_one({"region": region}, {"_id": 0})
    if cache:
        try:
            fetched_at = cache["fetched_at"]
            if isinstance(fetched_at, str):
                fetched_at = datetime.fromisoformat(fetched_at)
            if fetched_at.tzinfo is None:
                fetched_at = fetched_at.replace(tzinfo=timezone.utc)
        except Exception:
            fetched_at = datetime.now(timezone.utc) - timedelta(hours=10)

        if datetime.now(timezone.utc) - fetched_at < timedelta(minutes=30):
            return WeatherCurrent(
                region=region,
                temp_c=float(cache.get("temp_c", 0)),
                icon=str(cache.get("icon", "cloud")),
                fetched_at=fetched_at,
                is_cached=True,
            )

    try:
        url = (
            "https://api.open-meteo.com/v1/forecast"
            f"?latitude={lat}&longitude={lon}&current_weather=true"
        )
        r = requests.get(url, timeout=10)
        r.raise_for_status()
        data = r.json()
        cw = data.get("current_weather") or {}
        temp = float(cw.get("temperature"))
        code = cw.get("weathercode")
        icon = weather_icon(code)

        doc = {
            "id": f"weather-{region}",
            "region": region,
            "lat": lat,
            "lon": lon,
            "temp_c": temp,
            "icon": icon,
            "alerts": [],
            "fetched_at": now_utc().isoformat(),
        }
        await db.weather_cache.update_one({"region": region}, {"$set": doc}, upsert=True)
        return WeatherCurrent(region=region, temp_c=temp, icon=icon, fetched_at=now_utc(), is_cached=False)
    except Exception:
        if cache:
            return WeatherCurrent(
                region=region,
                temp_c=float(cache.get("temp_c", 0)),
                icon=str(cache.get("icon", "cloud")),
                fetched_at=datetime.now(timezone.utc),
                is_cached=True,
            )
        return WeatherCurrent(region=region, temp_c=0.0, icon="cloud", fetched_at=now_utc(), is_cached=True)


def _trend_indicator(price_history: List[Dict[str, Any]]) -> str:
    if not price_history or len(price_history) < 2:
        return "flat"
    try:
        first = int(price_history[0]["price_uzs"])
        last = int(price_history[-1]["price_uzs"])
        if last > first * 1.04:
            return "up"
        if last < first * 0.96:
            return "down"
        return "flat"
    except Exception:
        return "flat"


def _sell_now_or_wait(trend: str, risk_idx: int) -> str:
    # simple heuristic
    if trend == "down":
        return "Soting (tez)"
    if trend == "up" and risk_idx < 60:
        return "Kutib turing"
    return "Soting / Kuting (barqaror)"


# ----------------------------
# Bootstrap / Demo
# ----------------------------


@api_router.get("/")
async def root():
    return {"message": "AGRIT API ishlayapti"}


@api_router.post("/demo/seed")
async def demo_seed(x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    result = await ensure_demo_seed(db, device_id)
    return {"ok": True, **result}


@api_router.post("/demo/reset")
async def demo_reset(x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    await reset_demo(db, device_id)
    return {"ok": True}


@api_router.get("/bootstrap")
async def bootstrap(x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)

    profile = await _get_profile(device_id)
    if not profile:
        raise HTTPException(status_code=404, detail="Profil topilmadi")

    farms = await db.farms.find({"device_id": device_id}, {"_id": 0}).to_list(100)
    farm_id = farms[0]["id"] if farms else None

    assets = []
    if farm_id:
        assets = await db.assets.find({"device_id": device_id, "farm_id": farm_id}, {"_id": 0}).to_list(200)

    tasks = []
    if farm_id:
        tasks = await db.tasks.find({"device_id": device_id, "farm_id": farm_id}, {"_id": 0}).to_list(200)

    weather = await _weather_current(profile.get("region", "Toshkent"))

    return {
        "profile": profile,
        "farms": farms,
        "assets": assets,
        "tasks": tasks,
        "weather": weather.model_dump(),
        "app": {
            "offline_mode": True,
            "demo_mode": True,
            "language": "uz",
            "nav_order": [
                "my-farms",
                "market",
                "ai",
                "rentals",
                "community",
                "lessons",
                "news",
                "settings",
            ],
        },
    }


# ----------------------------
# Profile / Settings
# ----------------------------


@api_router.get("/profile", response_model=Profile)
async def get_profile(x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)
    profile = await _get_profile(device_id)
    if not profile:
        raise HTTPException(status_code=404, detail="Profil topilmadi")
    return Profile(**profile)


@api_router.put("/profile", response_model=Profile)
async def update_profile(payload: ProfileUpdate, x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)
    profile = await _get_profile(device_id)
    if not profile:
        raise HTTPException(status_code=404, detail="Profil topilmadi")

    update: Dict[str, Any] = {}
    if payload.name is not None:
        update["name"] = payload.name
    if payload.region is not None:
        update["region"] = payload.region
    if payload.language is not None:
        update["language"] = payload.language
    if payload.email is not None:
        update["email"] = payload.email
    if payload.phone is not None:
        update["phone"] = payload.phone

    if update:
        await db.profiles.update_one({"device_id": device_id}, {"$set": update})

    profile = await _get_profile(device_id)
    await _ensure_profile_in_directory(profile)
    return Profile(**profile)


# ----------------------------
# Farms
# ----------------------------


@api_router.get("/farms", response_model=List[Farm])
async def list_farms(x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)
    farms = await db.farms.find({"device_id": device_id}, {"_id": 0}).to_list(200)
    return [Farm(**f) for f in farms]


@api_router.post("/farms", response_model=Farm)
async def create_farm(payload: FarmCreate, x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)

    lat, lon = region_to_latlon(payload.region)
    if payload.lat is not None:
        lat = payload.lat
    if payload.lon is not None:
        lon = payload.lon

    farm = {
        "id": new_id(),
        "device_id": device_id,
        "name": payload.name,
        "region": payload.region,
        "lat": lat,
        "lon": lon,
        "created_at": now_utc(),
    }
    await db.farms.insert_one(farm)
    return Farm(**farm)


@api_router.get("/farms/{farm_id}", response_model=Farm)
async def get_farm(farm_id: str, x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    farm = await db.farms.find_one({"device_id": device_id, "id": farm_id}, {"_id": 0})
    if not farm:
        raise HTTPException(status_code=404, detail="Xo‘jalik topilmadi")
    return Farm(**farm)


@api_router.put("/farms/{farm_id}", response_model=Farm)
async def update_farm(farm_id: str, payload: FarmCreate, x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    lat, lon = region_to_latlon(payload.region)
    await db.farms.update_one(
        {"device_id": device_id, "id": farm_id},
        {"$set": {"name": payload.name, "region": payload.region, "lat": lat, "lon": lon}},
    )
    farm = await db.farms.find_one({"device_id": device_id, "id": farm_id}, {"_id": 0})
    if not farm:
        raise HTTPException(status_code=404, detail="Xo‘jalik topilmadi")
    return Farm(**farm)


@api_router.delete("/farms/{farm_id}")
async def delete_farm(farm_id: str, x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    await db.farms.delete_one({"device_id": device_id, "id": farm_id})
    await db.assets.delete_many({"device_id": device_id, "farm_id": farm_id})
    await db.tasks.delete_many({"device_id": device_id, "farm_id": farm_id})
    return {"ok": True}


# ----------------------------
# Assets
# ----------------------------


@api_router.get("/assets", response_model=List[Asset])
async def list_assets(
    farm_id: Optional[str] = None,
    type: Optional[str] = None,  # noqa: A002
    x_agrit_device_id: Optional[str] = Header(default=None),
):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)
    q: Dict[str, Any] = {"device_id": device_id}
    if farm_id:
        q["farm_id"] = farm_id
    if type:
        q["type"] = type
    assets = await db.assets.find(q, {"_id": 0}).to_list(500)
    return [Asset(**a) for a in assets]


@api_router.post("/assets/field", response_model=Asset)
async def create_field(payload: FieldCreate, x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)

    data = payload.model_dump()
    farm_id = data.pop("farm_id")

    computed = _compute_field_intel(data)
    status = _status_from_risk(int(computed["agro_risk_index"]))
    asset_id = new_id()

    asset = {
        "id": asset_id,
        "device_id": device_id,
        "farm_id": farm_id,
        "type": "field",
        "data": data,
        "computed": computed,
        "status": status,
        "next_task": "Agro-kalendarni tekshiring",
        "risk_indicator": f"Agro-risk: {computed['agro_risk_index']}",
        "created_at": now_utc(),
        "updated_at": now_utc(),
    }
    await db.assets.insert_one(asset)

    # Auto tasks
    tasks = _auto_tasks_for_field(data, farm_id=farm_id, asset_id=asset_id, device_id=device_id)
    if tasks:
        await db.tasks.insert_many(tasks)

    return Asset(**asset)


@api_router.post("/assets/greenhouse", response_model=Asset)
async def create_greenhouse(payload: GreenhouseCreate, x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)

    data = payload.model_dump()
    farm_id = data.pop("farm_id")

    computed = _compute_greenhouse_intel(data)
    status = _status_from_risk(int(computed["agro_risk_index"]))
    asset = {
        "id": new_id(),
        "device_id": device_id,
        "farm_id": farm_id,
        "type": "greenhouse",
        "data": data,
        "computed": computed,
        "status": status,
        "next_task": "Mikroiqlimni sozlang",
        "risk_indicator": f"Agro-risk: {computed['agro_risk_index']}",
        "created_at": now_utc(),
        "updated_at": now_utc(),
    }
    await db.assets.insert_one(asset)
    return Asset(**asset)


@api_router.post("/assets/livestock", response_model=Asset)
async def create_livestock(payload: LivestockCreate, x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)

    data = payload.model_dump()
    farm_id = data.pop("farm_id")

    computed = _compute_livestock_intel(data)
    status = _status_from_risk(int(computed["agro_risk_index"]))
    asset = {
        "id": new_id(),
        "device_id": device_id,
        "farm_id": farm_id,
        "type": "livestock",
        "data": data,
        "computed": computed,
        "status": status,
        "next_task": "Sog‘liq nazorati",
        "risk_indicator": f"Agro-risk: {computed['agro_risk_index']}",
        "created_at": now_utc(),
        "updated_at": now_utc(),
    }
    await db.assets.insert_one(asset)
    return Asset(**asset)


@api_router.post("/assets/equipment", response_model=Asset)
async def create_equipment(payload: EquipmentCreate, x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)

    data = payload.model_dump()
    farm_id = data.pop("farm_id")

    computed = _compute_equipment_intel(data)
    status = _status_from_risk(int(computed["agro_risk_index"]))
    asset = {
        "id": new_id(),
        "device_id": device_id,
        "farm_id": farm_id,
        "type": "equipment",
        "data": data,
        "computed": computed,
        "status": status,
        "next_task": "Texnik ko‘rik",
        "risk_indicator": f"Agro-risk: {computed['agro_risk_index']}",
        "created_at": now_utc(),
        "updated_at": now_utc(),
    }
    await db.assets.insert_one(asset)
    return Asset(**asset)


@api_router.put("/assets/{asset_id}", response_model=Asset)
async def update_asset(asset_id: str, payload: Dict[str, Any], x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    asset = await db.assets.find_one({"device_id": device_id, "id": asset_id}, {"_id": 0})
    if not asset:
        raise HTTPException(status_code=404, detail="Asset topilmadi")

    data = asset.get("data") or {}
    data.update(payload.get("data") or {})

    computed = asset.get("computed") or {}
    if asset["type"] == "field":
        computed = _compute_field_intel(data)
    elif asset["type"] == "greenhouse":
        computed = _compute_greenhouse_intel(data)
    elif asset["type"] == "livestock":
        computed = _compute_livestock_intel(data)
    elif asset["type"] == "equipment":
        computed = _compute_equipment_intel(data)

    status = _status_from_risk(int(computed.get("agro_risk_index", 0)))

    await db.assets.update_one(
        {"device_id": device_id, "id": asset_id},
        {"$set": {"data": data, "computed": computed, "status": status, "updated_at": now_utc()}},
    )

    asset = await db.assets.find_one({"device_id": device_id, "id": asset_id}, {"_id": 0})
    return Asset(**asset)


@api_router.delete("/assets/{asset_id}")
async def delete_asset(asset_id: str, x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    await db.assets.delete_one({"device_id": device_id, "id": asset_id})
    await db.tasks.delete_many({"device_id": device_id, "asset_id": asset_id})
    return {"ok": True}


# ----------------------------
# Tasks (Agro-kalendar)
# ----------------------------


@api_router.get("/tasks", response_model=List[Task])
async def list_tasks(farm_id: Optional[str] = None, x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)
    q: Dict[str, Any] = {"device_id": device_id}
    if farm_id:
        q["farm_id"] = farm_id
    tasks = await db.tasks.find(q, {"_id": 0}).sort("due_date", 1).to_list(1000)
    return [Task(**t) for t in tasks]


@api_router.post("/tasks", response_model=Task)
async def create_task(payload: TaskCreate, x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)

    task = {
        "id": new_id(),
        "device_id": device_id,
        "farm_id": payload.farm_id,
        "asset_id": payload.asset_id,
        "title": payload.title,
        "due_date": payload.due_date,
        "status": "open",
        "source": "manual",
        "created_at": now_utc(),
        "completed_at": None,
    }
    await db.tasks.insert_one(task)
    return Task(**task)


@api_router.post("/tasks/{task_id}/complete")
async def complete_task(task_id: str, x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    await db.tasks.update_one(
        {"device_id": device_id, "id": task_id},
        {"$set": {"status": "done", "completed_at": now_utc()}},
    )
    return {"ok": True}


# ----------------------------
# Nazorat (Intelligence center)
# ----------------------------


@api_router.get("/risks")
async def get_risks(farm_id: str, x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)
    assets = await db.assets.find({"device_id": device_id, "farm_id": farm_id}, {"_id": 0}).to_list(500)
    if not assets:
        return {"agro_risk_index": 0, "pest_alerts": [], "weather_warnings": [], "financial_risk": "past"}

    idxs = [int((a.get("computed") or {}).get("agro_risk_index", 0)) for a in assets]
    agro_risk = int(sum(idxs) / max(1, len(idxs)))

    pest_alerts = []
    for a in assets:
        if a.get("type") == "field":
            pr = (a.get("computed") or {}).get("pest_risk")
            if pr in ("yuqori", "o‘rtacha"):
                pest_alerts.append(f"{a.get('data', {}).get('name','dala')}: zararkunanda riski {pr}")

    weather = await _weather_current((await _get_profile(device_id)).get("region", "Toshkent"))
    weather_warnings = []
    if weather.icon in ("storm", "rain") and weather.temp_c < 5:
        weather_warnings.append("Sovuq va yog‘ingarchilik: sug‘orish/o‘g‘itlashni qayta rejalang")

    financial_risk = "past"
    if agro_risk >= 70:
        financial_risk = "yuqori"
    elif agro_risk >= 40:
        financial_risk = "o‘rtacha"

    return {
        "agro_risk_index": agro_risk,
        "pest_alerts": pest_alerts,
        "weather_warnings": weather_warnings,
        "financial_risk": financial_risk,
    }


# ----------------------------
# Weather
# ----------------------------


@api_router.get("/weather/current", response_model=WeatherCurrent)
async def weather_current(region: str, x_agrit_device_id: Optional[str] = Header(default=None)):
    _ = get_device_id(x_agrit_device_id)
    return await _weather_current(region)


@api_router.get("/weather/alerts")
async def weather_alerts(region: str, x_agrit_device_id: Optional[str] = Header(default=None)):
    _ = get_device_id(x_agrit_device_id)
    w = await _weather_current(region)
    alerts = []
    if w.icon in ("storm",):
        alerts.append("Kuchli shamol / bo‘ron ehtimoli")
    if w.temp_c >= 35:
        alerts.append("Issiq to‘lqin: suv rejimini kuchaytiring")
    if w.temp_c <= 0:
        alerts.append("Sovuq: issiqxona va chorvani himoya qiling")
    return {"region": region, "alerts": alerts, "fetched_at": w.fetched_at}


# ----------------------------
# Market
# ----------------------------


@api_router.get("/market/listings", response_model=List[MarketListing])
async def list_market_listings(
    tab: Optional[str] = None,
    region: Optional[str] = None,
    q: Optional[str] = None,
    x_agrit_device_id: Optional[str] = Header(default=None),
    x_agrit_role: Optional[str] = Header(default=None),
):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)

    query: Dict[str, Any] = {}
    role = get_role(x_agrit_role)
    if role != "admin":
        query["status"] = "approved"

    if tab and tab in ("crops", "livestock", "equipment"):
        query["category"] = tab
    if region:
        query["region"] = region
    if q:
        query["name"] = {"$regex": q, "$options": "i"}

    items = await db.market_listings.find(query, {"_id": 0}).sort("created_at", -1).to_list(500)
    return [MarketListing(**i) for i in items]


@api_router.post("/market/listings", response_model=MarketListing)
async def create_market_listing(
    payload: MarketListingCreate,
    x_agrit_device_id: Optional[str] = Header(default=None),
):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)

    prof = await _get_profile(device_id)
    await _ensure_profile_in_directory(prof)

    item = {
        "id": new_id(),
        "device_id": device_id,
        "seller_user_id": prof["id"],
        "status": "pending",
        **payload.model_dump(),
        "availability": payload.availability or "available",
        "price_history": [
            {"day": datetime.now(timezone.utc).date().isoformat(), "price_uzs": payload.price_uzs}
        ],
        "created_at": now_utc(),
    }
    await db.market_listings.insert_one(item)
    return MarketListing(**item)


@api_router.post("/market/listings/{listing_id}/approve")
async def approve_market_listing(
    listing_id: str,
    x_agrit_device_id: Optional[str] = Header(default=None),
    x_agrit_role: Optional[str] = Header(default=None),
):
    _ = get_device_id(x_agrit_device_id)
    if get_role(x_agrit_role) != "admin":
        raise HTTPException(status_code=403, detail="Admin kerak")
    await db.market_listings.update_one({"id": listing_id}, {"$set": {"status": "approved"}})
    return {"ok": True}


@api_router.post("/market/listings/{listing_id}/reject")
async def reject_market_listing(
    listing_id: str,
    x_agrit_device_id: Optional[str] = Header(default=None),
    x_agrit_role: Optional[str] = Header(default=None),
):
    _ = get_device_id(x_agrit_device_id)
    if get_role(x_agrit_role) != "admin":
        raise HTTPException(status_code=403, detail="Admin kerak")
    await db.market_listings.update_one({"id": listing_id}, {"$set": {"status": "rejected"}})
    return {"ok": True}


@api_router.get("/market/insights")
async def market_insights(
    region: str,
    category: str,
    x_agrit_device_id: Optional[str] = Header(default=None),
):
    _ = get_device_id(x_agrit_device_id)
    listings = await db.market_listings.find(
        {"status": "approved", "region": region, "category": category}, {"_id": 0}
    ).to_list(200)

    if not listings:
        return {"region": region, "category": category, "trend": "flat", "recommendation": "Ma’lumot yetarli emas"}

    # pseudo risk index from avg price volatility
    trends = [_trend_indicator(i.get("price_history") or []) for i in listings]
    up = trends.count("up")
    down = trends.count("down")
    trend = "flat"
    if up > down:
        trend = "up"
    elif down > up:
        trend = "down"

    risk_idx = 35 if trend == "up" else 55 if trend == "down" else 45
    rec = _sell_now_or_wait(trend, risk_idx)
    return {"region": region, "category": category, "trend": trend, "recommendation": rec}


# ----------------------------
# Rentals
# ----------------------------


@api_router.get("/rentals/listings", response_model=List[RentalListing])
async def list_rental_listings(
    tab: Optional[str] = None,
    ownership: Optional[str] = None,
    region: Optional[str] = None,
    x_agrit_device_id: Optional[str] = Header(default=None),
    x_agrit_role: Optional[str] = Header(default=None),
):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)

    query: Dict[str, Any] = {}
    role = get_role(x_agrit_role)
    if role != "admin":
        query["status"] = "approved"

    if tab and tab in ("machine", "land", "building"):
        query["type"] = tab
    if ownership and ownership in ("private", "state"):
        query["ownership"] = ownership
    if region:
        query["region"] = region

    items = await db.rental_listings.find(query, {"_id": 0}).sort("created_at", -1).to_list(500)
    return [RentalListing(**i) for i in items]


@api_router.post("/rentals/listings", response_model=RentalListing)
async def create_rental_listing(payload: RentalListingCreate, x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)

    prof = await _get_profile(device_id)
    await _ensure_profile_in_directory(prof)

    item = {
        "id": new_id(),
        "device_id": device_id,
        "owner_user_id": prof["id"],
        "status": "pending",
        **payload.model_dump(),
        "created_at": now_utc(),
    }
    await db.rental_listings.insert_one(item)
    return RentalListing(**item)


@api_router.post("/rentals/listings/{listing_id}/approve")
async def approve_rental_listing(listing_id: str, x_agrit_role: Optional[str] = Header(default=None)):
    if get_role(x_agrit_role) != "admin":
        raise HTTPException(status_code=403, detail="Admin kerak")
    await db.rental_listings.update_one({"id": listing_id}, {"$set": {"status": "approved"}})
    return {"ok": True}


@api_router.post("/rentals/listings/{listing_id}/reject")
async def reject_rental_listing(listing_id: str, x_agrit_role: Optional[str] = Header(default=None)):
    if get_role(x_agrit_role) != "admin":
        raise HTTPException(status_code=403, detail="Admin kerak")
    await db.rental_listings.update_one({"id": listing_id}, {"$set": {"status": "rejected"}})
    return {"ok": True}


# ----------------------------
# AI
# ----------------------------


def _llm_chat(session_id: str, key_override: Optional[str] = None) -> LlmChat:
    api_key = (key_override or "").strip() or os.environ.get("EMERGENT_LLM_KEY")
    if not api_key:
        raise RuntimeError("EMERGENT_LLM_KEY topilmadi")
    system_message = (
        "Siz AGRIT ilovasi uchun qishloq xo‘jaligi yordamchisiz. "
        "Javoblar Uzbek tilida, juda sodda, qisqa va amaliy bo‘lsin. "
        "Fermerlar interneti zaif bo‘lishi mumkin — ortiqcha matn yozmang."
    )
    return LlmChat(api_key=api_key, session_id=session_id, system_message=system_message).with_model("openai", "gpt-5.1")


async def _save_ai_message(device_id: str, session_id: str, role: str, content: Any) -> None:
    await db.ai_sessions.update_one(
        {"device_id": device_id, "session_id": session_id},
        {
            "$setOnInsert": {"id": new_id(), "device_id": device_id, "session_id": session_id, "created_at": now_utc()},
            "$push": {"messages": {"role": role, "content": content, "created_at": now_utc()}},
        },
        upsert=True,
    )


@api_router.post("/ai/chat", response_model=AiChatResponse)
async def ai_chat(
    payload: AiChatRequest,
    x_agrit_device_id: Optional[str] = Header(default=None),
    x_agrit_llm_key: Optional[str] = Header(default=None),
):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)

    await _save_ai_message(device_id, payload.session_id, "user", payload.text)

    chat = _llm_chat(payload.session_id, key_override=x_agrit_llm_key)
    try:
        answer = await chat.send_message(UserMessage(text=payload.text))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    await _save_ai_message(device_id, payload.session_id, "assistant", answer)
    return AiChatResponse(session_id=payload.session_id, answer_text=answer)


@api_router.post("/ai/photo", response_model=AiPhotoResponse)
async def ai_photo(
    payload: AiPhotoRequest,
    x_agrit_device_id: Optional[str] = Header(default=None),
    x_agrit_llm_key: Optional[str] = Header(default=None),
):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)

    prompt = (
        "Quyidagi o‘simlik rasmini tahlil qiling va faqat JSON qaytaring. "
        "JSON format: {"
        "\"disease_or_pest\": string, "
        "\"nutrient_deficiency\": string, "
        "\"growth_stage\": string, "
        "\"severity\": one of ['past','o\u2018rtacha','yuqori'], "
        "\"action_steps\": [string, ...], "
        "\"recommended_task\": string"
        "}. "
        "Agar aniq bo‘lmasa, taxminiy deb yozing."
    )

    chat = _llm_chat(payload.session_id, key_override=x_agrit_llm_key)
    safe_png_b64 = normalize_image_base64_to_png(payload.image_base64)

    msg = UserMessage(
        text=prompt,
        file_contents=[FileContent(content_type="image", file_content_base64=safe_png_b64)],
    )

    await _save_ai_message(device_id, payload.session_id, "user", {"type": "photo", "text": prompt})

    try:
        answer = await chat.send_message(msg)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    await _save_ai_message(device_id, payload.session_id, "assistant", answer)

    parsed: Dict[str, Any] = {}
    raw = answer

    try:
        parsed = json.loads(answer)
    except Exception:
        # attempt to extract JSON block
        try:
            start = answer.find("{")
            end = answer.rfind("}")
            if start >= 0 and end >= 0 and end > start:
                parsed = json.loads(answer[start : end + 1])
        except Exception:
            parsed = {
                "disease_or_pest": "Aniq emas",
                "nutrient_deficiency": "Aniq emas",
                "growth_stage": "Aniq emas",
                "severity": "o‘rtacha",
                "action_steps": ["Yaqinroq rasm yuboring", "Barg ostini ham tekshiring"],
                "recommended_task": "Agro-kalendar: ko‘rik",
            }

    # Save Photo AI history (archive) - best effort
    try:
        await db.photo_ai_history.insert_one(
            {
                "id": new_id(),
                "device_id": device_id,
                "session_id": payload.session_id,
                "image_base64": safe_png_b64,
                "result": parsed,
                "created_at": now_utc(),
            }
        )
    except Exception:
        pass

    return AiPhotoResponse(session_id=payload.session_id, result=parsed, raw_text=raw)



@api_router.get("/ai/history/photos", response_model=List[PhotoHistoryItem])
async def ai_photo_history(
    limit: int = 50,
    x_agrit_device_id: Optional[str] = Header(default=None),
):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)

    limit = max(1, min(200, int(limit)))
    items = await db.photo_ai_history.find({"device_id": device_id}, {"_id": 0}).sort("created_at", -1).to_list(limit)
    return [PhotoHistoryItem(**i) for i in items]


# ----------------------------
# Community (NO AI)
# ----------------------------


@api_router.get("/community/users", response_model=List[CommunityUser])
async def community_users(
    region: Optional[str] = None,
    q: Optional[str] = None,
    x_agrit_device_id: Optional[str] = Header(default=None),
):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)

    query: Dict[str, Any] = {}
    if region:
        query["region"] = region
    if q:
        query["name"] = {"$regex": q, "$options": "i"}

    users = await db.users_directory.find(query, {"_id": 0}).to_list(500)
    return [CommunityUser(**u) for u in users]


@api_router.get("/community/chats", response_model=List[Chat])
async def community_chats(x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)
    prof = await _get_profile(device_id)
    chats = await db.chats.find({"member_ids": prof["id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return [Chat(**c) for c in chats]


@api_router.post("/community/chats/private", response_model=Chat)
async def create_private_chat(payload: CreatePrivateChat, x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)
    me = await _get_profile(device_id)

    # deterministic id (sorted ids)
    a, b = sorted([me["id"], payload.contact_id])
    chat_id = f"p-{a[:8]}-{b[:8]}"

    existing = await db.chats.find_one({"id": chat_id}, {"_id": 0})
    if existing:
        return Chat(**existing)

    chat = {
        "id": chat_id,
        "type": "private",
        "member_ids": [me["id"], payload.contact_id],
        "name": None,
        "photo_base64": None,
        "created_at": now_utc(),
    }
    await db.chats.insert_one(chat)
    return Chat(**chat)


@api_router.post("/community/chats/group", response_model=Chat)
async def create_group_chat(payload: CreateGroupChat, x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)
    me = await _get_profile(device_id)

    member_ids = list(dict.fromkeys([me["id"], *payload.member_ids]))
    chat = {
        "id": new_id(),
        "type": "group",
        "member_ids": member_ids,
        "name": payload.name,
        "photo_base64": payload.photo_base64,
        "created_at": now_utc(),
    }
    await db.chats.insert_one(chat)

    # system message
    msg = {
        "id": new_id(),
        "chat_id": chat["id"],
        "sender_id": "system",
        "type": "text",
        "text": f"Guruh ochildi: {payload.name}",
        "media_base64": None,
        "created_at": now_utc(),
        "likes": [],
        "bookmarks": [],
    }
    await db.messages.insert_one(msg)

    return Chat(**chat)


@api_router.get("/community/messages", response_model=List[Message])
async def community_messages(chat_id: str, x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)
    msgs = await db.messages.find({"chat_id": chat_id}, {"_id": 0}).sort("created_at", 1).to_list(2000)
    return [Message(**m) for m in msgs]


@api_router.post("/community/messages", response_model=Message)
async def post_message(payload: PostMessage, x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)
    me = await _get_profile(device_id)

    if payload.type == "text" and not payload.text:
        raise HTTPException(status_code=400, detail="Matn kiriting")

    msg = {
        "id": new_id(),
        "chat_id": payload.chat_id,
        "sender_id": me["id"],
        "type": payload.type,
        "text": payload.text,
        "media_base64": payload.media_base64,
        "created_at": now_utc(),
        "likes": [],
        "bookmarks": [],
    }
    await db.messages.insert_one(msg)
    return Message(**msg)


@api_router.post("/community/messages/{message_id}/like")
async def like_message(message_id: str, x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)
    me = await _get_profile(device_id)

    msg = await db.messages.find_one({"id": message_id}, {"_id": 0})
    if not msg:
        raise HTTPException(status_code=404, detail="Xabar topilmadi")

    if me["id"] in (msg.get("likes") or []):
        await db.messages.update_one({"id": message_id}, {"$pull": {"likes": me["id"]}})
    else:
        await db.messages.update_one({"id": message_id}, {"$addToSet": {"likes": me["id"]}})
    return {"ok": True}


@api_router.post("/community/messages/{message_id}/bookmark")
async def bookmark_message(message_id: str, x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)
    me = await _get_profile(device_id)

    msg = await db.messages.find_one({"id": message_id}, {"_id": 0})
    if not msg:
        raise HTTPException(status_code=404, detail="Xabar topilmadi")

    if me["id"] in (msg.get("bookmarks") or []):
        await db.messages.update_one({"id": message_id}, {"$pull": {"bookmarks": me["id"]}})
    else:
        await db.messages.update_one({"id": message_id}, {"$addToSet": {"bookmarks": me["id"]}})
    return {"ok": True}


@api_router.delete("/community/messages/{message_id}")
async def delete_message(
    message_id: str,
    x_agrit_device_id: Optional[str] = Header(default=None),
    x_agrit_role: Optional[str] = Header(default=None),
):
    _ = get_device_id(x_agrit_device_id)
    if get_role(x_agrit_role) != "admin":
        raise HTTPException(status_code=403, detail="Admin kerak")
    await db.messages.delete_one({"id": message_id})
    return {"ok": True}


@api_router.post("/community/chats/{chat_id}/remove_member")
async def remove_member(
    chat_id: str,
    member_id: str,
    x_agrit_device_id: Optional[str] = Header(default=None),
    x_agrit_role: Optional[str] = Header(default=None),
):
    _ = get_device_id(x_agrit_device_id)
    if get_role(x_agrit_role) != "admin":
        raise HTTPException(status_code=403, detail="Admin kerak")
    await db.chats.update_one({"id": chat_id}, {"$pull": {"member_ids": member_id}})
    return {"ok": True}


# ----------------------------
# Lessons / News
# ----------------------------


@api_router.get("/lessons", response_model=List[Lesson])
async def list_lessons(category: Optional[str] = None):
    q: Dict[str, Any] = {}
    if category:
        q["category"] = category
    lessons = await db.lessons.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)
    return [Lesson(**lesson_doc) for lesson_doc in lessons]


@api_router.post("/lessons/bookmark")
async def bookmark_lesson(lesson_id: str, x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)
    await db.lesson_bookmarks.update_one(
        {"device_id": device_id, "lesson_id": lesson_id},
        {"$set": {"id": new_id(), "device_id": device_id, "lesson_id": lesson_id, "created_at": now_utc()}},
        upsert=True,
    )
    return {"ok": True}


@api_router.get("/lessons/bookmarks")
async def list_lesson_bookmarks(x_agrit_device_id: Optional[str] = Header(default=None)):
    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)
    bms = await db.lesson_bookmarks.find({"device_id": device_id}, {"_id": 0}).to_list(500)
    ids = [b["lesson_id"] for b in bms]
    lessons = await db.lessons.find({"id": {"$in": ids}}, {"_id": 0}).to_list(500)
    return {"bookmarks": bms, "lessons": lessons}


@api_router.get("/news", response_model=List[NewsItem])
async def list_news():
    items = await db.news.find({}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return [NewsItem(**n) for n in items]


# ----------------------------
# Export
# ----------------------------


@api_router.get("/export/csv")
async def export_csv(scope: str, x_agrit_device_id: Optional[str] = Header(default=None)):
    import csv
    import io

    device_id = get_device_id(x_agrit_device_id)
    await ensure_demo_seed(db, device_id)

    buf = io.StringIO()
    writer = csv.writer(buf)

    if scope == "farms":
        writer.writerow(["id", "name", "region"])
        rows = await db.farms.find({"device_id": device_id}, {"_id": 0}).to_list(200)
        for r in rows:
            writer.writerow([r.get("id"), r.get("name"), r.get("region")])
    elif scope == "assets":
        writer.writerow(["id", "farm_id", "type", "status", "risk"])
        rows = await db.assets.find({"device_id": device_id}, {"_id": 0}).to_list(2000)
        for r in rows:
            risk = (r.get("computed") or {}).get("agro_risk_index")
            writer.writerow([r.get("id"), r.get("farm_id"), r.get("type"), r.get("status"), risk])
    elif scope == "tasks":
        writer.writerow(["id", "farm_id", "asset_id", "title", "due_date", "status", "source"])
        rows = await db.tasks.find({"device_id": device_id}, {"_id": 0}).to_list(2000)
        for r in rows:
            writer.writerow(
                [
                    r.get("id"),
                    r.get("farm_id"),
                    r.get("asset_id"),
                    r.get("title"),
                    r.get("due_date"),
                    r.get("status"),
                    r.get("source"),
                ]
            )
    elif scope == "market":
        writer.writerow(["id", "category", "name", "price_uzs", "status", "region"])
        rows = await db.market_listings.find({"device_id": device_id}, {"_id": 0}).to_list(2000)
        for r in rows:
            writer.writerow([r.get("id"), r.get("category"), r.get("name"), r.get("price_uzs"), r.get("status"), r.get("region")])
    elif scope == "rentals":
        writer.writerow(["id", "type", "ownership", "price_uzs", "status", "region"])
        rows = await db.rental_listings.find({"device_id": device_id}, {"_id": 0}).to_list(2000)
        for r in rows:
            writer.writerow([r.get("id"), r.get("type"), r.get("ownership"), r.get("price_uzs"), r.get("status"), r.get("region")])
    else:
        raise HTTPException(status_code=400, detail="Noto‘g‘ri scope")

    return {
        "filename": f"agrit-{scope}.csv",
        "csv": buf.getvalue(),
    }


# ----------------------------
# Middleware / App setup
# ----------------------------


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
