export function isOnline() {
  return typeof navigator !== "undefined" ? navigator.onLine : true;
}

export function subscribeOnlineStatus(onChange) {
  const handler = () => onChange(isOnline());
  window.addEventListener("online", handler);
  window.addEventListener("offline", handler);
  return () => {
    window.removeEventListener("online", handler);
    window.removeEventListener("offline", handler);
  };
}

export async function fileToBase64(file) {
  const bytes = await file.arrayBuffer();
  const arr = new Uint8Array(bytes);
  let bin = "";
  for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
  return btoa(bin);
}
