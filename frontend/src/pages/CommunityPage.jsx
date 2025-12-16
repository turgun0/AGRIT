import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ChevronLeft,
  Search,
  Send,
  Image as ImageIcon,
  Video,
  Smile,
  Users,
  User,
  Bookmark,
  Heart,
  MessageSquarePlus,
} from "lucide-react";

import TopBar from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

import {
  bookmarkMessage,
  bootstrap,
  communityChats,
  communityMessages,
  communityUsers,
  createGroupChat,
  createPrivateChat,
  deleteMessage,
  getRoleValue,
  likeMessage,
  postCommunityMessage,
} from "@/lib/agritApi";
import { fileToBase64 } from "@/lib/offline";

function ChatRow({ chat, active, onClick }) {
  return (
    <button
      data-testid={`community-chat-row-${chat.id}`}
      onClick={onClick}
      className={
        [
          "w-full text-left rounded-2xl px-3 py-3",
          "transition-colors",
          active ? "bg-secondary/15" : "hover:bg-secondary/10",
        ].join(" ")
      }
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div data-testid={`community-chat-row-title-${chat.id}`} className="truncate text-sm font-semibold">
            {chat.type === "group" ? chat.name || "Guruh" : "Shaxsiy chat"}
          </div>
          <div className="text-xs text-muted-foreground">
            {chat.type === "group" ? `${chat.member_ids.length} a’zo` : "1-to-1"}
          </div>
        </div>
        <Badge data-testid={`community-chat-row-type-${chat.id}`} variant="secondary" className="rounded-full">
          {chat.type === "group" ? "Guruh" : "Shaxsiy"}
        </Badge>
      </div>
    </button>
  );
}

function MessageBubble({ msg, isMine, onLike, onBookmark, onDelete, canModerate }) {
  return (
    <div data-testid={`community-message-${msg.id}`} className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
      <div className={isMine ? "max-w-[88%]" : "max-w-[88%]"}>
        <div
          className={
            isMine
              ? "rounded-[12px] bg-primary px-4 py-3 text-sm text-primary-foreground"
              : "rounded-[12px] bg-secondary/15 px-4 py-3 text-sm text-foreground"
          }
        >
          <div className="text-[10px] opacity-80">{new Date(msg.created_at).toLocaleString()}</div>
          {msg.type === "text" ? (
            <div data-testid={`community-message-text-${msg.id}`} className="mt-1 whitespace-pre-wrap">
              {msg.text}
            </div>
          ) : msg.media_base64 ? (
            msg.type === "video" ? (
              <video
                data-testid={`community-message-video-${msg.id}`}
                className="mt-2 w-full rounded-xl"
                controls
                src={`data:video/mp4;base64,${msg.media_base64}`}
              />
            ) : (
              <img
                data-testid={`community-message-media-${msg.id}`}
                src={`data:image/jpeg;base64,${msg.media_base64}`}
                alt="media"
                className="mt-2 max-h-60 w-full rounded-xl object-cover"
              />
            )
          ) : (
            <div data-testid={`community-message-empty-${msg.id}`} className="mt-1">
              [Media]
            </div>
          )}

          <div className="mt-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                data-testid={`community-like-${msg.id}`}
                onClick={onLike}
                className="inline-flex items-center gap-1 rounded-full bg-background/10 px-2 py-1 text-[11px] transition-colors hover:bg-background/20"
              >
                <Heart className="h-3.5 w-3.5" />
                <span>{(msg.likes || []).length}</span>
              </button>
              <button
                data-testid={`community-bookmark-${msg.id}`}
                onClick={onBookmark}
                className="inline-flex items-center gap-1 rounded-full bg-background/10 px-2 py-1 text-[11px] transition-colors hover:bg-background/20"
              >
                <Bookmark className="h-3.5 w-3.5" />
                <span>{(msg.bookmarks || []).length}</span>
              </button>
            </div>

            {canModerate ? (
              <button
                data-testid={`community-delete-${msg.id}`}
                onClick={onDelete}
                className="rounded-full bg-background/10 px-2 py-1 text-[11px] transition-colors hover:bg-background/20"
              >
                O‘chirish
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CommunityPage() {
  const nav = useNavigate();

  const [boot, setBoot] = useState(null);
  const [mode, setMode] = useState("private");
  const [search, setSearch] = useState("");
  const [chats, setChats] = useState([]);
  const [activeChat, setActiveChat] = useState(null);
  const [messages, setMessages] = useState([]);

  const [text, setText] = useState("");
  const [contactOpen, setContactOpen] = useState(false);
  const [groupOpen, setGroupOpen] = useState(false);

  const [contacts, setContacts] = useState([]);
  const [groupName, setGroupName] = useState("Yangi guruh");
  const [selected, setSelected] = useState({});

  const role = getRoleValue();
  const canModerate = role === "admin";

  const reloadMessages = useCallback(async (chatId) => {
    if (!chatId) return;
    const msgs = await communityMessages(chatId);
    setMessages(msgs);
  }, []);

  const selectChat = useCallback(
    async (chat) => {
      setActiveChat(chat);
      await reloadMessages(chat?.id);
    },
    [reloadMessages],
  );

  const reloadChats = useCallback(async () => {
    const list = await communityChats();
    setChats(list);

    if (!activeChat && list?.[0]) {
      await selectChat(list[0]);
    }
  }, [activeChat, selectChat]);

  useEffect(() => {
    (async () => {
      const b = await bootstrap();
      setBoot(b);
      await reloadChats();
    })();
  }, [reloadChats]);

  const filteredChats = useMemo(() => {
    const list = chats.filter((c) => c.type === mode);
    if (!search.trim()) return list;
    const s = search.trim().toLowerCase();
    return list.filter((c) => (c.name || "").toLowerCase().includes(s) || c.id.toLowerCase().includes(s));
  }, [chats, mode, search]);

  const suggestions = useMemo(() => {
    const region = boot?.profile?.region;
    if (!region) return [];
    return (contacts || []).filter((c) => c.region === region).slice(0, 3);
  }, [boot?.profile?.region, contacts]);

  async function openContacts() {
    const us = await communityUsers({ q: search || undefined });
    setContacts(us);
    setContactOpen(true);
  }

  async function onContactClick(u) {
    const chat = await createPrivateChat(u.id);
    setContactOpen(false);
    setMode("private");
    await reloadChats();
    await selectChat(chat);
  }

  async function onSend() {
    if (!activeChat?.id) return;
    const t = text.trim();
    if (!t) return;
    await postCommunityMessage({ chat_id: activeChat.id, type: "text", text: t });
    setText("");
    await reloadMessages(activeChat.id);
  }

  async function onAttach(file, type) {
    if (!activeChat?.id) return;
    const b64 = await fileToBase64(file);
    await postCommunityMessage({ chat_id: activeChat.id, type, media_base64: b64 });
    await reloadMessages(activeChat.id);
  }

  async function onLike(id) {
    await likeMessage(id);
    await reloadMessages(activeChat?.id);
  }

  async function onBookmark(id) {
    await bookmarkMessage(id);
    await reloadMessages(activeChat?.id);
  }

  async function onDelete(id) {
    if (!canModerate) return;
    await deleteMessage(id);
    await reloadMessages(activeChat?.id);
  }

  async function openGroupCreation() {
    const us = await communityUsers({});
    setContacts(us);
    setSelected({});
    setGroupOpen(true);
  }

  async function createGroup() {
    const memberIds = Object.keys(selected).filter((k) => selected[k]);
    if (!memberIds.length) return;
    const chat = await createGroupChat({ name: groupName, member_ids: memberIds, photo_base64: null });
    setGroupOpen(false);
    setMode("group");
    await reloadChats();
    await selectChat(chat);
  }

  return (
    <div data-testid="page-community" className="mx-auto max-w-3xl">
      <TopBar
        title="Fermerlar Hamjamiyati"
        subtitle={boot?.profile?.region || ""}
        weather={boot?.weather}
        right={
          <Button
            data-testid="community-back-button"
            variant="secondary"
            className="rounded-full"
            onClick={() => nav(-1)}
          >
            <ChevronLeft className="mr-2 h-4 w-4" />
            Orqaga
          </Button>
        }
      />

      <div className="px-4 pb-6">
        <Card data-testid="community-shell" className="rounded-[12px] shadow-[var(--agrit-shadow)]">
          <CardContent className="p-0">
            <div className="border-b border-border p-3">
              <div className="flex items-center justify-between gap-2">
                <Tabs value={mode} onValueChange={setMode}>
                  <TabsList data-testid="community-mode-toggle" className="rounded-2xl bg-secondary/15">
                    <TabsTrigger data-testid="community-mode-private" className="rounded-2xl" value="private">
                      Shaxsiy Chat
                    </TabsTrigger>
                    <TabsTrigger data-testid="community-mode-group" className="rounded-2xl" value="group">
                      Guruh Chat
                    </TabsTrigger>
                  </TabsList>
                </Tabs>

                <Button
                  data-testid="community-group-create-button"
                  variant="secondary"
                  className="rounded-2xl"
                  onClick={openGroupCreation}
                >
                  <MessageSquarePlus className="mr-2 h-4 w-4" />
                  Guruh Ochish
                </Button>
              </div>

              <div className="mt-3 flex items-center gap-2">
                <Search className="h-4 w-4 text-muted-foreground" />
                <Input
                  data-testid="community-search-input"
                  className="rounded-2xl"
                  placeholder="Ism yoki guruh qidirish..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <div data-testid="community-chats-title" className="text-xs font-semibold text-muted-foreground">
                    Chatlar
                  </div>
                  <div className="mt-2 space-y-2">
                    {filteredChats.length ? (
                      filteredChats.slice(0, 6).map((c) => (
                        <ChatRow
                          key={c.id}
                          chat={c}
                          active={activeChat?.id === c.id}
                          onClick={() => selectChat(c)}
                        />
                      ))
                    ) : (
                      <div data-testid="community-chats-empty" className="rounded-2xl bg-secondary/10 p-3 text-sm text-muted-foreground">
                        Hozircha chat yo‘q. AGRIT Kontakt orqali boshlang.
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <div data-testid="community-active-title" className="text-xs font-semibold text-muted-foreground">
                    Xabarlar
                  </div>
                  <div className="mt-2 rounded-2xl border border-border">
                    <ScrollArea data-testid="community-messages-scroll" className="h-[360px]">
                      <div className="space-y-3 p-3">
                        {messages.length ? (
                          messages.map((m) => (
                            <MessageBubble
                              key={m.id}
                              msg={m}
                              isMine={m.sender_id === boot?.profile?.id}
                              canModerate={canModerate}
                              onLike={() => onLike(m.id)}
                              onBookmark={() => onBookmark(m.id)}
                              onDelete={() => onDelete(m.id)}
                            />
                          ))
                        ) : (
                          <div data-testid="community-messages-empty" className="p-3 text-sm text-muted-foreground">
                            Hozircha xabar yo‘q
                          </div>
                        )}
                      </div>
                    </ScrollArea>

                    <div className="border-t border-border p-2">
                      <div className="flex items-center gap-2">
                        <label className="cursor-pointer">
                          <input
                            data-testid="community-attach-image-input"
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => e.target.files?.[0] && onAttach(e.target.files[0], "image")}
                          />
                          <Button data-testid="community-attach-image-button" variant="secondary" className="rounded-2xl">
                            <ImageIcon className="h-4 w-4" />
                          </Button>
                        </label>

                        <label className="cursor-pointer">
                          <input
                            data-testid="community-attach-video-input"
                            type="file"
                            accept="video/*"
                            className="hidden"
                            onChange={(e) => e.target.files?.[0] && onAttach(e.target.files[0], "video")}
                          />
                          <Button data-testid="community-attach-video-button" variant="secondary" className="rounded-2xl">
                            <Video className="h-4 w-4" />
                          </Button>
                        </label>

                        <Button
                          data-testid="community-emoji-button"
                          variant="secondary"
                          className="rounded-2xl"
                          onClick={() => setText((t) => t + " 🙂")}
                        >
                          <Smile className="h-4 w-4" />
                        </Button>

                        <Input
                          data-testid="community-text-input"
                          className="rounded-2xl"
                          placeholder="Xabar yozing..."
                          value={text}
                          onChange={(e) => setText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") onSend();
                          }}
                        />
                        <Button
                          data-testid="community-send-button"
                          className="rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90"
                          onClick={onSend}
                          disabled={!activeChat}
                        >
                          <Send className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Floating contact button */}
        <button
          data-testid="community-contact-fab"
          onClick={openContacts}
          className="fixed bottom-[92px] right-4 z-40 rounded-full bg-accent px-4 py-3 text-sm font-semibold text-accent-foreground shadow-lg transition-colors hover:bg-accent/90"
        >
          <span className="inline-flex items-center gap-2">
            <Users className="h-4 w-4" />
            AGRIT Kontakt
          </span>
        </button>

        <Dialog open={contactOpen} onOpenChange={setContactOpen}>
          <DialogContent data-testid="community-contacts-dialog" className="max-w-lg rounded-3xl">
            <DialogHeader>
              <DialogTitle data-testid="community-contacts-title">Kontaktlar</DialogTitle>
            </DialogHeader>
            <div className="space-y-2">
              {contacts.map((u) => (
                <button
                  key={u.id}
                  data-testid={`community-contact-${u.id}`}
                  onClick={() => onContactClick(u)}
                  className="w-full rounded-2xl bg-secondary/10 px-3 py-3 text-left transition-colors hover:bg-secondary/15"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="rounded-2xl bg-background p-2">
                        <User className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold">{u.name}</div>
                        <div className="text-xs text-muted-foreground">{u.region}</div>
                      </div>
                    </div>
                    <Badge data-testid={`community-contact-region-${u.id}`} variant="secondary" className="rounded-full">
                      {u.region}
                    </Badge>
                  </div>
                </button>
              ))}

              {suggestions.length ? (
                <div data-testid="community-suggestions" className="mt-2 text-xs text-muted-foreground">
                  Tavsiya (hududingiz): {suggestions.map((x) => x.name).join(", ")}
                </div>
              ) : null}
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={groupOpen} onOpenChange={setGroupOpen}>
          <DialogContent data-testid="community-group-dialog" className="max-w-lg rounded-3xl">
            <DialogHeader>
              <DialogTitle data-testid="community-group-title">Guruh Ochish</DialogTitle>
            </DialogHeader>

            <div className="space-y-3">
              <div className="grid gap-2">
                <Label>Guruh nomi</Label>
                <Input
                  data-testid="community-group-name-input"
                  className="rounded-2xl"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                />
              </div>

              <div className="rounded-2xl border border-border p-3">
                <div className="text-xs font-semibold text-muted-foreground">A’zolar</div>
                <div className="mt-2 space-y-2">
                  {contacts.map((u) => (
                    <div
                      key={u.id}
                      data-testid={`community-group-member-${u.id}`}
                      className="flex items-center justify-between rounded-2xl bg-secondary/10 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold">{u.name}</div>
                        <div className="text-xs text-muted-foreground">{u.region}</div>
                      </div>
                      <Checkbox
                        data-testid={`community-group-checkbox-${u.id}`}
                        checked={!!selected[u.id]}
                        onCheckedChange={(v) => setSelected((s) => ({ ...s, [u.id]: !!v }))}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <Button
                data-testid="community-group-create-submit"
                className="w-full rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90"
                onClick={createGroup}
              >
                Guruh yaratish
              </Button>

              <div data-testid="community-group-suggest" className="text-xs text-muted-foreground">
                Taklif: bir hududdagi fermerlar bilan guruh oching (statik).
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
