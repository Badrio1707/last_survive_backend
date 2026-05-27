import express from "express";
import http from "http";
import { Server } from "socket.io";
import dotenv from "dotenv";

dotenv.config();

import { getLiveChatId, readLiveChat } from "./youtube.js";

const app = express();

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*",
  },
});

const VIDEO_ID = process.env.LIVE_VIDEO_ID;

async function start() {
  const chatId = await getLiveChatId(VIDEO_ID);

  if (!chatId) {
    console.log("NO LIVE CHAT FOUND");
    return;
  }

  console.log("CHAT ID:", chatId);

  await readLiveChat(chatId, io);
}

start();

server.listen(3000, () => {
  console.log("SERVER RUNNING");
});
