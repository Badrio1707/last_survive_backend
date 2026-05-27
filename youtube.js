import { google } from "googleapis";
import dotenv from "dotenv";

dotenv.config();

const youtube = google.youtube({
  version: "v3",
  auth: process.env.YOUTUBE_API_KEY,
});

// =========================
// GET LIVE CHAT ID
// =========================
export async function getLiveChatId(videoId) {
  try {
    const response = await youtube.videos.list({
      part: "liveStreamingDetails",
      id: videoId,
    });

    const item = response.data.items?.[0];

    return item?.liveStreamingDetails?.activeLiveChatId;
  } catch (err) {
    console.log("GET CHAT ID ERROR:", err.message);

    return null;
  }
}

// =========================
// READ LIVE CHAT
// =========================
export async function readLiveChat(chatId, io) {
  let nextPageToken = "";

  // ANTI DUPLICATE MESSAGE
  const processedMessages = new Set();

  // USER COOLDOWN
  const userCooldowns = {};

  // GLOBAL EVENT COOLDOWN
  let chaosCooldown = false;

  let jumpCooldown = false;

  // =========================
  // USER COMMAND COOLDOWN
  // =========================
  function canUseCommand(name, cooldown = 5000) {
    const now = Date.now();

    if (userCooldowns[name] && now - userCooldowns[name] < cooldown) {
      return false;
    }

    userCooldowns[name] = now;

    return true;
  }

  // =========================
  // HANDLE MESSAGE
  // =========================
  function handleMessage(msg) {
    const text = msg.snippet?.displayMessage?.trim()?.toLowerCase() || "";

    const name = msg.authorDetails?.displayName || "Unknown";

    const photo =
      msg.authorDetails?.profileImageUrl || "https://i.pravatar.cc/300";

    // FILTER INVALID
    if (!text) return;

    if (name.length > 25) return;

    if (text.length > 50) return;

    console.log(`[YOUTUBE] ${name}: ${text}`);

    // =========================
    // JOIN
    // =========================
    if (text === "!join") {
      if (!canUseCommand(name, 5000)) return;

      io.emit("spawn_player", {
        name,
        photo,
      });

      console.log(`${name} JOINED`);
    }

    // =========================
    // CHAOS MODE
    // =========================
    if (text === "!chaos") {
      if (chaosCooldown) return;

      chaosCooldown = true;

      io.emit("chaos_mode");

      console.log("CHAOS MODE");

      setTimeout(() => {
        chaosCooldown = false;
      }, 15000);
    }

    // =========================
    // JUMP ALL
    // =========================
    if (text === "!jump") {
      if (jumpCooldown) return;

      jumpCooldown = true;

      io.emit("jump_all");

      console.log("JUMP ALL");

      setTimeout(() => {
        jumpCooldown = false;
      }, 8000);
    }
  }

  // =========================
  // POLLING LOOP
  // =========================
  async function pollLiveChat() {
    try {
      const response = await youtube.liveChatMessages.list({
        liveChatId: chatId,
        part: "snippet,authorDetails",
        pageToken: nextPageToken,
      });

      nextPageToken = response.data.nextPageToken || "";

      const pollingInterval = response.data.pollingIntervalMillis || 5000;

      const messages = response.data.items || [];

      // =========================
      // PROCESS MESSAGES
      // =========================
      messages.forEach((msg) => {
        // SKIP DUPLICATE
        if (processedMessages.has(msg.id)) {
          return;
        }

        processedMessages.add(msg.id);

        handleMessage(msg);
      });

      console.log(messages);

      // MEMORY CLEANUP
      if (processedMessages.size > 5000) {
        processedMessages.clear();
      }

      // NEXT POLL
      setTimeout(pollLiveChat, pollingInterval);
    } catch (err) {
      console.log("LIVE CHAT ERROR:", err.message);

      // RETRY DELAY
      setTimeout(pollLiveChat, 5000);
    }
  }

  // START LOOP
  pollLiveChat();
}
