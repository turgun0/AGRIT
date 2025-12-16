/* eslint-disable react/no-unescaped-entities */
import React, { useEffect, useState } from "react";
import { Download, ShieldCheck, ShieldOff, UserCircle } from "lucide-react";

import TopBar from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";


import { demoReset, exportCsv, getProfile, getRoleValue, setRole, updateProfile } from "@/lib/agritApi";

const REGIONS = [
  "Toshkent",
  "Samarqand",
  "Buxoro",
  "Andijon",
  "Farg'ona",
  "Namangan",
  "Qashqadaryo",
  "Surxondaryo",
  "Xorazm",
  "Navoiy",
  "Jizzax",
  "Sirdaryo",
  "Qoraqalpog'iston",
];

export default function SettingsPage() {
  const [profile, setProfileState] = useState(null);
  const [saving, setSaving] = useState(false);
  const [adminMode, setAdminMode] = useState(getRoleValue() === "admin");

  const [exportScope, setExportScope] = useState("assets");
  const [demoMode, setDemoMode] = useState(true);
  const [offlineMode, setOfflineMode] = useState(true);
  const [pushNotifications, setPushNotifications] = useState(false);

  const [llmProviderMode, setLlmProviderMode] = useState("emergent");
  const [llmKey, setLlmKey] = useState(localStorage.getItem("agrit_llm_key") || "");

  useEffect(() => {
    setLlmKey(localStorage.getItem("agrit_llm_key") || "");
  }, []);


  const [exportResult, setExportResult] = useState(null);

  useEffect(() => {
    (async () => {
      const p = await getProfile();
      setProfileState(p);
    })();
  }, []);

  async function onResetDemo() {
    await demoReset();
    window.location.reload();
  }

  function onSaveLlmKey() {
    const k = (llmKey || "").trim();
    if (k) {
      localStorage.setItem("agrit_llm_key", k);
    } else {
      localStorage.removeItem("agrit_llm_key");
    }
    window.location.reload();
  }


  async function onSave() {
    setSaving(true);
    try {
      const p = await updateProfile({
        name: profile.name,
        region: profile.region,
        language: profile.language || "uz",
      });
      setProfileState(p);
    } finally {
      setSaving(false);
    }
  }

  async function onExport() {
    const res = await exportCsv(exportScope);
    setExportResult(res);
    // download
    const blob = new Blob([res.csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = res.filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div data-testid="page-settings" className="mx-auto max-w-3xl">
      <TopBar title="Sozlamalar" subtitle={profile?.region || ""} weather={null} />

      <div className="px-4 pb-6">
        <Card data-testid="settings-profile-card" className="rounded-3xl">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-secondary p-3">
                <UserCircle className="h-6 w-6" />
              </div>
              <div>
                <div className="text-base font-semibold">Profil</div>
                <div className="text-sm text-muted-foreground">Ism, hudud, til</div>
              </div>
            </div>

            {profile ? (
              <div className="mt-4 grid gap-3">
                <div className="grid gap-2">
                  <Label>Ism</Label>
                  <Input
                    data-testid="settings-name-input"
                    className="rounded-2xl"
                    value={profile.name}
                    onChange={(e) => setProfileState((s) => ({ ...s, name: e.target.value }))}
                  />
                </div>

                <div className="grid gap-2">
                  <Label>Hudud</Label>
                  <Select value={profile.region} onValueChange={(v) => setProfileState((s) => ({ ...s, region: v }))}>
                    <SelectTrigger data-testid="settings-region-select" className="rounded-2xl">
                      <SelectValue placeholder="Tanlang" />
                    </SelectTrigger>
                    <SelectContent>
                      {REGIONS.map((r) => (
                        <SelectItem data-testid={`settings-region-${r}`} key={r} value={r}>
                          {r}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid gap-2">
                  <Label>Til</Label>
                  <Select value={profile.language || "uz"} onValueChange={(v) => setProfileState((s) => ({ ...s, language: v }))}>
                    <SelectTrigger data-testid="settings-language-select" className="rounded-2xl">
                      <SelectValue placeholder="Tanlang" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem data-testid="settings-language-uz" value="uz">
                        Uzbek
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <Button
                  data-testid="settings-save-button"
                  className="rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90"
                  onClick={onSave}
                  disabled={saving}
                >
                  {saving ? "Saqlanmoqda..." : "Saqlash"}
                </Button>
              </div>
            ) : (
              <div data-testid="settings-loading" className="mt-4 text-sm text-muted-foreground">
                Yuklanmoqda...
              </div>
            )}
          </CardContent>
        </Card>

        <Card data-testid="settings-notifications-card" className="mt-4 rounded-3xl">
          <CardContent className="p-4">
            <div className="text-base font-semibold">Bildirishnomalar</div>
            <div className="mt-1 text-sm text-muted-foreground">Push ogohlantirish (demo)</div>

            <div className="mt-4 flex items-center justify-between rounded-2xl bg-secondary/15 px-3 py-3">
              <div>
                <div className="text-sm font-semibold">Push notifications</div>
                <div className="text-xs text-muted-foreground">Muhim alertlar uchun</div>
              </div>
              <Switch
                data-testid="settings-push-toggle"
                checked={pushNotifications}
                onCheckedChange={(v) => setPushNotifications(!!v)}
              />
            </div>
          </CardContent>
        </Card>

        <Card data-testid="settings-modes-card" className="mt-4 rounded-3xl">
          <CardContent className="p-4">
            <div className="text-base font-semibold">Rejimlar</div>
            <div className="mt-1 text-sm text-muted-foreground">Demo / Offline (o'qish)</div>

            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between rounded-2xl bg-secondary/15 px-3 py-3">
                <div>
                  <div className="text-sm font-semibold">Demo mode</div>
                  <div className="text-xs text-muted-foreground">Avtomatik demo ma'lumotlar</div>
                </div>
                <Switch
                  data-testid="settings-demo-toggle"
                  checked={demoMode}
                  onCheckedChange={(v) => setDemoMode(!!v)}
                />
              </div>

              <div className="flex items-center justify-between rounded-2xl bg-secondary/15 px-3 py-3">
                <div>
                  <div className="text-sm font-semibold">Offline mode</div>
                  <div className="text-xs text-muted-foreground">Keshdan o'qish</div>
                </div>
                <Switch
                  data-testid="settings-offline-toggle"
                  checked={offlineMode}
                  onCheckedChange={(v) => setOfflineMode(!!v)}
                />
              </div>

              <Button
                data-testid="settings-demo-reset-button"
                variant="secondary"
                className="w-full rounded-2xl"
                onClick={onResetDemo}
              >
                Demo ma'lumotlarni reset
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card data-testid="settings-llm-card" className="mt-4 rounded-3xl">
          <CardContent className="p-4">
            <div className="text-base font-semibold">API Key</div>
            <div className="mt-1 text-sm text-muted-foreground">Emergent universal key yoki OpenAI key (ixtiyoriy)</div>

            <div className="mt-4 space-y-3">
              <div className="grid gap-2">
                <Label>Rejim</Label>
                <Select value={llmProviderMode} onValueChange={setLlmProviderMode}>
                  <SelectTrigger data-testid="settings-llm-mode" className="rounded-2xl">
                    <SelectValue placeholder="Tanlang" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem data-testid="settings-llm-mode-emergent" value="emergent">
                      Emergent universal key
                    </SelectItem>
                    <SelectItem data-testid="settings-llm-mode-openai" value="openai">
                      OpenAI API key
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-2">
                <Label>Key</Label>
                <Textarea
                  data-testid="settings-llm-key-input"
                  className="rounded-2xl"
                  value={llmKey}
                  placeholder="sk-..."
                  onChange={(e) => setLlmKey(e.target.value)}
                />
                <div data-testid="settings-llm-hint" className="text-xs text-muted-foreground">
                  Agar bo'sh qoldirsangiz, default Emergent key ishlaydi.
                </div>
              </div>

              <Button
                data-testid="settings-llm-save-button"
                className="w-full rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90"
                onClick={onSaveLlmKey}
              >
                Keyni saqlash
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card data-testid="settings-admin-card" className="mt-4 rounded-3xl">
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-base font-semibold">Admin rejim</div>
                <div className="text-sm text-muted-foreground">Moderatsiya va analytics (demo)</div>
              </div>
              <div className="flex items-center gap-2">
                {adminMode ? (
                  <ShieldCheck className="h-5 w-5 text-foreground" />
                ) : (
                  <ShieldOff className="h-5 w-5 text-muted-foreground" />
                )}
                <Switch
                  data-testid="settings-admin-toggle"
                  checked={adminMode}
                  onCheckedChange={(v) => {
                    setAdminMode(!!v);
                    setRole(v ? "admin" : "farmer");
                    window.location.reload();
                  }}
                />
              </div>
            </div>

            <Separator className="my-4" />

            <div className="text-sm text-muted-foreground">
              Admin bo'lsa: pending e'lonlar ko'rinadi, tasdiqlash/o'chirish ishlaydi.
            </div>
          </CardContent>
        </Card>

        <Card data-testid="settings-export-card" className="mt-4 rounded-3xl">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-secondary p-3">
                <Download className="h-6 w-6" />
              </div>
              <div>
                <div className="text-base font-semibold">Export CSV</div>
                <div className="text-sm text-muted-foreground">Faylga chiqarish</div>
              </div>
            </div>

            <div className="mt-4 grid gap-3">
              <Select value={exportScope} onValueChange={setExportScope}>
                <SelectTrigger data-testid="settings-export-scope" className="rounded-2xl">
                  <SelectValue placeholder="Tanlang" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem data-testid="settings-export-farms" value="farms">Farms</SelectItem>
                  <SelectItem data-testid="settings-export-assets" value="assets">Assets</SelectItem>
                  <SelectItem data-testid="settings-export-tasks" value="tasks">Tasks</SelectItem>
                  <SelectItem data-testid="settings-export-market" value="market">Market</SelectItem>
                  <SelectItem data-testid="settings-export-rentals" value="rentals">Rentals</SelectItem>
                </SelectContent>
              </Select>

              <Button
                data-testid="settings-export-button"
                className="rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90"
                onClick={onExport}
              >
                <Download className="mr-2 h-4 w-4" />
                Yuklab olish
              </Button>

              {exportResult ? (
                <div data-testid="settings-export-result" className="text-xs text-muted-foreground">
                  Tayyor: {exportResult.filename}
                </div>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <div data-testid="settings-offline-note" className="mt-4 rounded-2xl border border-border bg-secondary/60 p-4 text-sm text-muted-foreground">
          Offline mode: oldin ko'rilgan sahifa va ma'lumotlar keshdan ochiladi.
        </div>
      </div>
    </div>
  );
}