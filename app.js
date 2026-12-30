const express = require("express");
const app = express();
const http = require("http");
const path = require("path");
const socketio = require("socket.io");

const server = http.createServer(app);
const io = socketio(server);
const PORT = process.env.PORT || 3000;

// Last known position of each connected user, so new visitors see them right away.
const locations = new Map();

function parseLocation(data) {
    const { name, latitude, longitude } = data || {};
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
    const cleanName = typeof name === "string" ? name.trim().slice(0, 40) : "";
    return { name: cleanName || "Guest", latitude, longitude };
}

app.set("view engine", "ejs");
app.use(express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => {
    res.render("index");
});

io.on("connection", (socket) => {
    console.log("New WebSocket connection");
    locations.forEach((location) => socket.emit("receive-location", location));

    socket.on("send-location", (data) => {
        const location = parseLocation(data);
        if (!location) return;
        locations.set(socket.id, { id: socket.id, ...location });
        io.emit("receive-location", locations.get(socket.id));
    });

    socket.on("disconnect", () => {
        locations.delete(socket.id);
        io.emit("user-disconnect", socket.id);
    });
});

server.listen(PORT, () => {
    console.log(`Server is listening on port ${PORT}`);
});
