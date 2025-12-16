import os
import base64
import io

from PIL import Image


import uuid
from datetime import datetime, timezone
from typing import Optional, Tuple

from fastapi import Header


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def new_id() -> str:
    return str(uuid.uuid4())


def get_role(x_agrit_role: Optional[str]) -> str:
    role = (x_agrit_role or "farmer").strip().lower()
    return "admin" if role == "admin" else "farmer"


async def require_admin(x_agrit_role: Optional[str]) -> None:
    if get_role(x_agrit_role) != "admin":
        raise PermissionError("Admin talab qilinadi")


def get_device_id(x_agrit_device_id: Optional[str]) -> str:
    if not x_agrit_device_id:
        return "anonymous"
    return x_agrit_device_id.strip()[:200]


def env(name: str, default: Optional[str] = None) -> str:
    v = os.environ.get(name)
    if v is None or v == "":
        if default is None:
            raise RuntimeError(f"Missing env var: {name}")
        return default
    return v


UZ_REGIONS_LATLON = {
    "Toshkent": (41.2995, 69.2401),
    "Samarqand": (39.6542, 66.9597),
    "Buxoro": (39.7747, 64.4286),
    "Andijon": (40.7821, 72.3442),
    "Farg‘ona": (40.3734, 71.7978),
    "Namangan": (40.9983, 71.6726),
    "Qashqadaryo": (38.8419, 65.7891),
    "Surxondaryo": (37.9409, 67.5709),
    "Xorazm": (41.3565, 60.8567),
    "Navoiy": (40.0844, 65.3792),
    "Jizzax": (40.1158, 67.8422),
    "Sirdaryo": (40.5010, 68.7760),
    "Qoraqalpog‘iston": (42.4600, 59.6166),
}


def region_to_latlon(region: str) -> Tuple[float, float]:
    region = (region or "Toshkent").strip()
    return UZ_REGIONS_LATLON.get(region, UZ_REGIONS_LATLON["Toshkent"])


WEATHER_CODE_TO_ICON = {
    # Open-Meteo weather codes simplified
    0: "sun",
    1: "sun-cloud",
    2: "cloud",
    3: "cloud",
    45: "fog",
    48: "fog",
    51: "drizzle",
    53: "drizzle",
    55: "drizzle",
    61: "rain",
    63: "rain",
    65: "rain",
    71: "snow",
    73: "snow",
    75: "snow",
    95: "storm",
}


def weather_icon(code: Optional[int]) -> str:
    if code is None:
        return "cloud"
    return WEATHER_CODE_TO_ICON.get(int(code), "cloud")



def normalize_image_base64_to_png(image_base64: str) -> str:
    """Accepts raw base64 OR dataURL base64; returns PNG base64 (no dataURL prefix)."""
    if not image_base64:
        raise ValueError("image_base64 bo‘sh")

    b64 = image_base64.strip()
    if b64.startswith("data:") and "," in b64:
        b64 = b64.split(",", 1)[1]

    try:
        raw = base64.b64decode(b64)
    except Exception as e:
        raise ValueError("Base64 o‘qilmadi") from e

    try:
        img = Image.open(io.BytesIO(raw))
        img = img.convert("RGBA")
        out = io.BytesIO()
        img.save(out, format="PNG")
        return base64.b64encode(out.getvalue()).decode("utf-8")
    except Exception as e:
        raise ValueError("Rasm formati noto‘g‘ri") from e
