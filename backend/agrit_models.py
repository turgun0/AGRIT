from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field, ConfigDict


class ApiBase(BaseModel):
    model_config = ConfigDict(extra="ignore")


class Profile(ApiBase):
    id: str
    device_id: str
    name: str
    region: str
    role: Literal["farmer", "admin"] = "farmer"
    language: str = "uz"
    email: Optional[str] = None
    phone: Optional[str] = None
    created_at: datetime


class ProfileUpdate(ApiBase):
    name: Optional[str] = None
    region: Optional[str] = None
    language: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None


class Farm(ApiBase):
    id: str
    device_id: str
    name: str
    region: str
    lat: float
    lon: float
    created_at: datetime


class FarmCreate(ApiBase):
    name: str
    region: str
    lat: Optional[float] = None
    lon: Optional[float] = None


AssetType = Literal["field", "greenhouse", "livestock", "equipment"]


class Asset(ApiBase):
    id: str
    device_id: str
    farm_id: str
    type: AssetType
    data: Dict[str, Any]
    computed: Dict[str, Any]
    status: Literal["green", "yellow", "red"]
    next_task: Optional[str] = None
    risk_indicator: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class FieldCreate(ApiBase):
    farm_id: str
    name: str
    size_ha: float
    crop_type: str
    soil_type: str
    planting_date: str
    irrigation_type: str


class GreenhouseCreate(ApiBase):
    farm_id: str
    area_m2: float
    crop: str
    temperature_c: float
    humidity_pct: float
    ventilation_status: Literal["open", "closed"]


class LivestockCreate(ApiBase):
    farm_id: str
    animal_type: str
    quantity: int
    feed_type: str
    vaccination_dates: List[str] = Field(default_factory=list)


class EquipmentCreate(ApiBase):
    farm_id: str
    name: str
    kind: str
    last_service_date: str
    next_service_hours: int


TaskStatus = Literal["open", "done"]


class Task(ApiBase):
    id: str
    device_id: str
    farm_id: str
    asset_id: Optional[str] = None
    title: str
    due_date: str
    status: TaskStatus
    source: Literal["auto", "manual"]
    created_at: datetime
    completed_at: Optional[datetime] = None


class TaskCreate(ApiBase):
    farm_id: str
    asset_id: Optional[str] = None
    title: str
    due_date: str


ListingStatus = Literal["pending", "approved", "rejected"]
Availability = Literal["available", "limited", "expired"]


class MarketListing(ApiBase):
    id: str
    device_id: str
    seller_user_id: str
    status: ListingStatus
    category: Literal["crops", "livestock", "equipment"]
    name: str
    price_uzs: int
    location: str
    region: str
    image_base64: Optional[str] = None
    image_url: Optional[str] = None
    availability: Availability = "available"
    price_history: List[Dict[str, Any]] = Field(default_factory=list)
    created_at: datetime


class MarketListingCreate(ApiBase):
    category: Literal["crops", "livestock", "equipment"]
    name: str
    price_uzs: int
    location: str
    region: str
    image_base64: Optional[str] = None
    image_url: Optional[str] = None
    availability: Availability = "available"


class RentalListing(ApiBase):
    id: str
    device_id: str
    owner_user_id: str
    status: ListingStatus
    type: Literal["machine", "land", "building"]
    ownership: Literal["private", "state"]
    description: str
    price_uzs: int
    availability: str
    region: str
    media_base64: Optional[str] = None
    media_url: Optional[str] = None
    created_at: datetime


class RentalListingCreate(ApiBase):
    type: Literal["machine", "land", "building"]
    ownership: Literal["private", "state"]
    description: str
    price_uzs: int
    availability: str
    region: str
    media_base64: Optional[str] = None
    media_url: Optional[str] = None


class WeatherCurrent(ApiBase):
    region: str
    temp_c: float
    icon: str
    fetched_at: datetime
    is_cached: bool = False


class AiChatRequest(ApiBase):
    session_id: str
    text: str


class AiPhotoRequest(ApiBase):
    session_id: str
    image_base64: str
    context: Optional[Dict[str, Any]] = None


class AiChatResponse(ApiBase):
    session_id: str
    answer_text: str


class AiPhotoResponse(ApiBase):
    session_id: str
    result: Dict[str, Any]
    raw_text: Optional[str] = None


class PhotoHistoryItem(ApiBase):
    id: str
    device_id: str
    session_id: str
    image_base64: str
    result: Dict[str, Any]
    created_at: datetime


class CommunityUser(ApiBase):
    id: str
    name: str
    region: str
    profile_photo_base64: Optional[str] = None
    farm_type: Optional[str] = None
    crop_type: Optional[str] = None


ChatType = Literal["private", "group"]


class Chat(ApiBase):
    id: str
    type: ChatType
    member_ids: List[str]
    name: Optional[str] = None
    photo_base64: Optional[str] = None
    created_at: datetime


class CreatePrivateChat(ApiBase):
    contact_id: str


class CreateGroupChat(ApiBase):
    name: str
    member_ids: List[str]
    photo_base64: Optional[str] = None


MessageType = Literal["text", "image", "video"]


class Message(ApiBase):
    id: str
    chat_id: str
    sender_id: str
    type: MessageType
    text: Optional[str] = None
    media_base64: Optional[str] = None
    created_at: datetime
    likes: List[str] = Field(default_factory=list)
    bookmarks: List[str] = Field(default_factory=list)


class PostMessage(ApiBase):
    chat_id: str
    type: MessageType
    text: Optional[str] = None
    media_base64: Optional[str] = None


class Lesson(ApiBase):
    id: str
    category: str
    title: str
    kind: Literal["video", "pdf"]
    url: str
    thumbnail_url: Optional[str] = None
    description: Optional[str] = None
    created_at: datetime


class NewsItem(ApiBase):
    id: str
    title: str
    body: str
    category: str
    image_url: Optional[str] = None
    created_at: datetime
