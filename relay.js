import express from "express";
import { WebSocketServer } from "ws";

const app = express();
const PORT = process.env.PORT || 3000;

const server = app.listen(PORT, () => {
  console.log("Relay läuft auf Port", PORT);
});

const wss = new WebSocketServer({ server });

let clients = new Set();

function broadcast(data, except = null) {
  const msg = JSON.stringify(data);
  for (const client of clients) {
    if (client !== except && client.readyState === 1) {
      client.send(msg);
    }
  }
}

wss.on("connection", (ws) => {
  ws.name = "Unbekannt";
  clients.add(ws);

  ws.on("message", (msg) => {
    let data;
    try {
      data = JSON.parse(msg);
    } catch {
      return;
    }

    if (data.type === "join") {
      ws.name = data.name;
      broadcast({
        type: "lobby_players",
        players: [...clients].map(c => c.name)
      });
    }

    if (data.type === "lobby_chat") {
      broadcast({
        type: "lobby_chat",
        name: ws.name,
        message: data.message
      });
    }

    if (data.type === "match_request") {
      broadcast({
        type: "match_request",
        from: ws.name
      }, ws);
    }

    if (data.type === "match_accept") {
      broadcast({
        type: "match_start",
        players: [ws.name, data.opponent]
      });
    }

    if (data.type === "move") {
      broadcast({
        type: "move",
        from: ws.name,
        move: data.move
      }, ws);
    }
  });

  ws.on("close", () => {
    clients.delete(ws);
    broadcast({
      type: "lobby_players",
      players: [...clients].map(c => c.name)
    });
  });
});
