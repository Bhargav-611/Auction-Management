"use client";

import { io, Socket } from "socket.io-client";
import { API_ORIGIN, getStoredAccessToken } from "@/lib/api";

export function createAuctionSocket(): Socket {
  const token = getStoredAccessToken();
  return io(API_ORIGIN, {
    auth: token ? { token } : undefined,
    withCredentials: true,
    transports: ["websocket", "polling"],
    autoConnect: true,
  });
}
