import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API_BASE = `${BACKEND_URL}/api`;

function getDeviceId() {
  const key = "agrit_device_id";
  let v = localStorage.getItem(key);
  if (!v) {
    v = `dev-${crypto.randomUUID()}`;
    localStorage.setItem(key, v);
  }
  return v;
}

function getRole() {
  return localStorage.getItem("agrit_role") || "farmer";
}

export function setRole(role) {
  localStorage.setItem("agrit_role", role);
}

export function getRoleValue() {
  return getRole();
}

export function getApiClient() {
  const deviceId = getDeviceId();
  const role = getRole();

  const llmKey = localStorage.getItem("agrit_llm_key") || "";

  const client = axios.create({
    baseURL: API_BASE,
    timeout: 25000,
    headers: {
      "X-AGRIT-DEVICE-ID": deviceId,
      "X-AGRIT-ROLE": role,
      ...(llmKey ? { "X-AGRIT-LLM-KEY": llmKey } : {}),
    },
  });

  return client;
}

export async function seedDemo() {
  const api = getApiClient();
  const { data } = await api.post("/demo/seed");
  return data;
}

export async function bootstrap() {
  const api = getApiClient();
  const { data } = await api.get("/bootstrap");
  return data;
}

export async function getProfile() {
  const api = getApiClient();
  const { data } = await api.get("/profile");
  return data;
}

export async function updateProfile(payload) {
  const api = getApiClient();
  const { data } = await api.put("/profile", payload);
  return data;
}

export async function listFarms() {
  const api = getApiClient();
  const { data } = await api.get("/farms");
  return data;
}

export async function createFarm(payload) {
  const api = getApiClient();
  const { data } = await api.post("/farms", payload);
  return data;
}

export async function listAssets(params) {
  const api = getApiClient();
  const { data } = await api.get("/assets", { params });
  return data;
}

export async function getAsset(assetId) {
  const api = getApiClient();
  // We don't have a dedicated endpoint; fetch from list and pick.
  const { data } = await api.get("/assets", { params: {} });
  return (data || []).find((x) => x.id === assetId);
}

export async function createAsset(type, payload) {
  const api = getApiClient();
  const { data } = await api.post(`/assets/${type}`, payload);
  return data;
}

export async function listTasks(params) {
  const api = getApiClient();
  const { data } = await api.get("/tasks", { params });
  return data;
}

export async function createTask(payload) {
  const api = getApiClient();
  const { data } = await api.post("/tasks", payload);
  return data;
}

export async function completeTask(taskId) {
  const api = getApiClient();
  const { data } = await api.post(`/tasks/${taskId}/complete`);
  return data;
}

export async function getRisks(farmId) {
  const api = getApiClient();
  const { data } = await api.get("/risks", { params: { farm_id: farmId } });
  return data;
}

export async function listMarketListings(params) {
  const api = getApiClient();
  const { data } = await api.get("/market/listings", { params });
  return data;
}

export async function createMarketListing(payload) {
  const api = getApiClient();
  const { data } = await api.post("/market/listings", payload);
  return data;
}

export async function approveMarketListing(id) {
  const api = getApiClient();
  const { data } = await api.post(`/market/listings/${id}/approve`);
  return data;
}

export async function rejectMarketListing(id) {
  const api = getApiClient();
  const { data } = await api.post(`/market/listings/${id}/reject`);
  return data;
}

export async function getMarketInsights(region, category) {
  const api = getApiClient();
  const { data } = await api.get("/market/insights", { params: { region, category } });
  return data;
}

export async function listRentals(params) {
  const api = getApiClient();
  const { data } = await api.get("/rentals/listings", { params });
  return data;
}

export async function createRental(payload) {
  const api = getApiClient();
  const { data } = await api.post("/rentals/listings", payload);
  return data;
}

export async function approveRental(id) {
  const api = getApiClient();
  const { data } = await api.post(`/rentals/listings/${id}/approve`);
  return data;
}

export async function rejectRental(id) {
  const api = getApiClient();
  const { data } = await api.post(`/rentals/listings/${id}/reject`);
  return data;
}

export async function aiChat(sessionId, text) {
  const api = getApiClient();
  const { data } = await api.post("/ai/chat", { session_id: sessionId, text });
  return data;
}

export async function aiPhoto(sessionId, imageBase64, context) {
  const api = getApiClient();
  const { data } = await api.post("/ai/photo", {
    session_id: sessionId,
    image_base64: imageBase64,
    context: context || null,
  });
  return data;
}

export async function communityUsers(params) {
  const api = getApiClient();
  const { data } = await api.get("/community/users", { params });
  return data;
}

export async function communityChats() {
  const api = getApiClient();
  const { data } = await api.get("/community/chats");
  return data;
}

export async function createPrivateChat(contactId) {
  const api = getApiClient();
  const { data } = await api.post("/community/chats/private", { contact_id: contactId });
  return data;
}

export async function createGroupChat(payload) {
  const api = getApiClient();
  const { data } = await api.post("/community/chats/group", payload);
  return data;
}

export async function communityMessages(chatId) {
  const api = getApiClient();
  const { data } = await api.get("/community/messages", { params: { chat_id: chatId } });
  return data;
}

export async function postCommunityMessage(payload) {
  const api = getApiClient();
  const { data } = await api.post("/community/messages", payload);
  return data;
}

export async function likeMessage(id) {
  const api = getApiClient();
  const { data } = await api.post(`/community/messages/${id}/like`);
  return data;
}

export async function bookmarkMessage(id) {
  const api = getApiClient();
  const { data } = await api.post(`/community/messages/${id}/bookmark`);
  return data;
}

export async function deleteMessage(id) {
  const api = getApiClient();
  const { data } = await api.delete(`/community/messages/${id}`);
  return data;
}

export async function listLessons(params) {
  const api = getApiClient();
  const { data } = await api.get("/lessons", { params });
  return data;
}

export async function bookmarkLesson(lessonId) {
  const api = getApiClient();
  const { data } = await api.post("/lessons/bookmark", null, { params: { lesson_id: lessonId } });
  return data;
}

export async function getLessonBookmarks() {
  const api = getApiClient();
  const { data } = await api.get("/lessons/bookmarks");
  return data;
}

export async function listNews() {
  const api = getApiClient();
  const { data } = await api.get("/news");
  return data;
}

export async function exportCsv(scope) {
  const api = getApiClient();
  const { data } = await api.get("/export/csv", { params: { scope } });
  return data;
}

export async function demoReset() {
  const api = getApiClient();
  const { data } = await api.post("/demo/reset");
  return data;
}

export async function aiPhotoHistory(limit = 50) {
  const api = getApiClient();
  const { data } = await api.get("/ai/history/photos", { params: { limit } });
  return data;
}

export async function updateAsset(assetId, payload) {
  const api = getApiClient();
  const { data } = await api.put(`/assets/${assetId}`, payload);
  return data;
}
