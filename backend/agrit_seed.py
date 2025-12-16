from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

from motor.motor_asyncio import AsyncIOMotorDatabase

from agrit_utils import new_id, now_utc, region_to_latlon


def _demo_price_history(price: int) -> List[Dict[str, Any]]:
    base = price
    out = []
    for i in range(7):
        out.append(
            {
                "day": (datetime.now(timezone.utc) - timedelta(days=6 - i)).date().isoformat(),
                "price_uzs": int(base * (0.92 + 0.04 * i)),
            }
        )
    return out


async def ensure_demo_seed(db: AsyncIOMotorDatabase, device_id: str) -> Dict[str, Any]:
    """Idempotent demo seed per device_id."""

    prof = await db.profiles.find_one({"device_id": device_id}, {"_id": 0})
    if prof:
        return {"profile_id": prof["id"], "already_seeded": True}

    profile_id = new_id()
    region = "Toshkent"
    lat, lon = region_to_latlon(region)

    profile = {
        "id": profile_id,
        "device_id": device_id,
        "name": "Demo Fermer",
        "region": region,
        "role": "farmer",
        "language": "uz",
        "email": None,
        "phone": None,
        "created_at": now_utc(),
    }

    # Users directory (shared) — ensure a few demo users exist
    demo_users = [
        {
            "id": profile_id,
            "name": profile["name"],
            "region": profile["region"],
            "profile_photo_base64": None,
            "farm_type": "Dehqonchilik",
            "crop_type": "Bug‘doy",
        },
        {
            "id": "u-demo-1",
            "name": "Rustam (Andijon)",
            "region": "Andijon",
            "profile_photo_base64": None,
            "farm_type": "Bog‘",
            "crop_type": "Olma",
        },
        {
            "id": "u-demo-2",
            "name": "Dilnoza (Samarqand)",
            "region": "Samarqand",
            "profile_photo_base64": None,
            "farm_type": "Issiqxona",
            "crop_type": "Pomidor",
        },
    ]

    # Farm
    farm_id = new_id()
    farm = {
        "id": farm_id,
        "device_id": device_id,
        "name": "Demo Xo‘jalik",
        "region": region,
        "lat": lat,
        "lon": lon,
        "created_at": now_utc(),
    }

    # Assets
    planting = (datetime.now(timezone.utc) - timedelta(days=20)).date().isoformat()
    field_id = new_id()
    greenhouse_id = new_id()
    livestock_id = new_id()
    equipment_id = new_id()

    assets = [
        {
            "id": field_id,
            "device_id": device_id,
            "farm_id": farm_id,
            "type": "field",
            "data": {
                "name": "1-dala",
                "size_ha": 2.5,
                "crop_type": "Pomidor",
                "soil_type": "Qumloq",
                "planting_date": planting,
                "irrigation_type": "Tomchilatib",
            },
            "computed": {
                "yield_prediction_ton": 95,
                "water_needs_m3_week": 240,
                "pest_risk": "o‘rtacha",
                "agro_risk_index": 42,
            },
            "status": "yellow",
            "next_task": "Sug‘orish",
            "risk_indicator": "Zararkunanda riski",
            "created_at": now_utc(),
            "updated_at": now_utc(),
        },
        {
            "id": greenhouse_id,
            "device_id": device_id,
            "farm_id": farm_id,
            "type": "greenhouse",
            "data": {
                "area_m2": 180,
                "crop": "Bodring",
                "temperature_c": 29,
                "humidity_pct": 78,
                "ventilation_status": "closed",
            },
            "computed": {
                "ideal_temp_c": [22, 28],
                "ideal_humidity_pct": [60, 75],
                "alerts": ["Harorat yuqori", "Ventilyatsiya yopiq"],
                "suggestions": ["Derazani oching", "Tomchilatib sug‘orishni tekshiring"],
                "agro_risk_index": 55,
            },
            "status": "yellow",
            "next_task": "Ventilyatsiya",
            "risk_indicator": "Mikroiqlim",
            "created_at": now_utc(),
            "updated_at": now_utc(),
        },
        {
            "id": livestock_id,
            "device_id": device_id,
            "farm_id": farm_id,
            "type": "livestock",
            "data": {
                "animal_type": "Sigir",
                "quantity": 6,
                "feed_type": "Aralash yem",
                "vaccination_dates": [
                    (datetime.now(timezone.utc) - timedelta(days=60)).date().isoformat(),
                    (datetime.now(timezone.utc) + timedelta(days=20)).date().isoformat(),
                ],
            },
            "computed": {
                "health_status": "yaxshi",
                "alerts": ["Keyingi emlash 20 kunda"],
                "feeding_tip": "Protein va mineral qo‘shimcha tavsiya etiladi",
                "agro_risk_index": 25,
            },
            "status": "green",
            "next_task": "Emlash rejasini tekshirish",
            "risk_indicator": "Sog‘liq",
            "created_at": now_utc(),
            "updated_at": now_utc(),
        },
        {
            "id": equipment_id,
            "device_id": device_id,
            "farm_id": farm_id,
            "type": "equipment",
            "data": {
                "name": "Traktor",
                "kind": "MTZ",
                "last_service_date": (datetime.now(timezone.utc) - timedelta(days=40)).date().isoformat(),
                "next_service_hours": 120,
            },
            "computed": {
                "service_tip": "Yog‘ va filtrlarni tekshirish",
                "agro_risk_index": 18,
            },
            "status": "green",
            "next_task": "Texnik ko‘rik",
            "risk_indicator": "Texnika",
            "created_at": now_utc(),
            "updated_at": now_utc(),
        },
    ]

    tasks = [
        {
            "id": new_id(),
            "device_id": device_id,
            "farm_id": farm_id,
            "asset_id": field_id,
            "title": "Sug‘orish (dala)",
            "due_date": (datetime.now(timezone.utc) + timedelta(days=1)).date().isoformat(),
            "status": "open",
            "source": "auto",
            "created_at": now_utc(),
            "completed_at": None,
        },
        {
            "id": new_id(),
            "device_id": device_id,
            "farm_id": farm_id,
            "asset_id": greenhouse_id,
            "title": "Ventilyatsiyani ochish", 
            "due_date": datetime.now(timezone.utc).date().isoformat(),
            "status": "open",
            "source": "auto",
            "created_at": now_utc(),
            "completed_at": None,
        },
    ]

    market_listing = {
        "id": new_id(),
        "device_id": "seed-global",
        "seller_user_id": "u-demo-2",
        "status": "approved",
        "category": "crops",
        "name": "Pomidor (1-nav)",
        "price_uzs": 8500,
        "location": "Samarqand bozori",
        "region": "Samarqand",
        "image_base64": None,
        "image_url": "https://images.unsplash.com/photo-1534940519139-f860fb3c6e38?auto=format&fit=crop&w=1200&q=80",
        "availability": "available",
        "price_history": _demo_price_history(8500),
        "created_at": now_utc(),
    }

    rental_listing = {
        "id": new_id(),
        "device_id": "seed-global",
        "owner_user_id": "u-demo-1",
        "status": "approved",
        "type": "machine",
        "ownership": "private",
        "description": "Traktor (haydovchi bilan) — 1 kun",
        "price_uzs": 650000,
        "availability": "Bugun bo‘sh",
        "region": "Andijon",
        "media_base64": None,
        "media_url": "https://images.unsplash.com/photo-1684566982052-94d4c47d259e?auto=format&fit=crop&w=1200&q=80",
        "created_at": now_utc(),
    }

    lessons = [
        {
            "id": "lesson-1",
            "category": "Dalalar",
            "title": "Tomchilatib sug‘orish asoslari",
            "kind": "video",
            "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            "thumbnail_url": "https://images.unsplash.com/photo-1688320243376-69b68a8f656f?auto=format&fit=crop&w=1200&q=80",
            "description": "Suvni tejash va hosilni oshirish uchun amaliy tavsiyalar",
            "created_at": now_utc(),
        },
        {
            "id": "lesson-2",
            "category": "Issiqxona",
            "title": "Issiqxonada mikroiqlim nazorati (PDF)",
            "kind": "pdf",
            "url": "/sample.pdf",
            "thumbnail_url": "https://images.unsplash.com/photo-1627907228703-0e7b215c327e?auto=format&fit=crop&w=1200&q=80",
            "description": "Harorat/namlik me’yorlari va nazorat ro‘yxati",
            "created_at": now_utc(),
        },
    ]

    news = [
        {
            "id": "news-1",
            "title": "Haftalik agro-yangiliklar",
            "body": "Bozorda sabzavot narxlari o‘zgarishi kutilmoqda. Sug‘orish rejasini ob-havoga moslang.",
            "category": "Bozor",
            "image_url": "https://images.unsplash.com/photo-1676069096057-b95d34cb27d8?auto=format&fit=crop&w=1200&q=80",
            "created_at": now_utc(),
        },
        {
            "id": "news-2",
            "title": "Ob-havo ogohlantirishi",
            "body": "Ba’zi hududlarda kuchli shamol ehtimoli bor. Issiqxona konstruksiyasini tekshirib chiqing.",
            "category": "Ob-havo",
            "image_url": "https://images.unsplash.com/photo-1702373749921-3ed85367c2ad?auto=format&fit=crop&w=1200&q=80",
            "created_at": now_utc(),
        },
    ]

    await db.profiles.insert_one(profile)
    await db.users_directory.delete_many({"id": {"$in": [u["id"] for u in demo_users]}})
    await db.users_directory.insert_many(demo_users)
    await db.farms.insert_one(farm)
    await db.assets.insert_many(assets)
    await db.tasks.insert_many(tasks)

    # global seed content: upsert by id
    await db.market_listings.update_one({"id": market_listing["id"]}, {"$set": market_listing}, upsert=True)
    await db.rental_listings.update_one({"id": rental_listing["id"]}, {"$set": rental_listing}, upsert=True)
    for lesson_doc in lessons:
        await db.lessons.update_one({"id": lesson_doc["id"]}, {"$set": lesson_doc}, upsert=True)
    for n in news:
        await db.news.update_one({"id": n["id"]}, {"$set": n}, upsert=True)

    return {"profile_id": profile_id, "already_seeded": False}


async def reset_demo(db: AsyncIOMotorDatabase, device_id: str) -> None:
    prof = await db.profiles.find_one({"device_id": device_id}, {"_id": 0})
    profile_id = prof["id"] if prof else None

    await db.profiles.delete_many({"device_id": device_id})
    await db.farms.delete_many({"device_id": device_id})
    await db.assets.delete_many({"device_id": device_id})
    await db.tasks.delete_many({"device_id": device_id})
    await db.market_listings.delete_many({"device_id": device_id})
    await db.rental_listings.delete_many({"device_id": device_id})
    await db.ai_sessions.delete_many({"device_id": device_id})

    if profile_id:
        # keep directory entries for other demo users
        await db.users_directory.delete_many({"id": profile_id})
        await db.chats.delete_many({"member_ids": profile_id})
        await db.messages.delete_many({"sender_id": profile_id})
