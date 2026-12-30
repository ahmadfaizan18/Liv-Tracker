const socket = io();
let userName = '';
let lastLocation = null;

const statusBox = document.getElementById("status");

function showStatus(message) {
    statusBox.textContent = message;
    statusBox.hidden = !message;
}

function locationErrorMessage(error) {
    if (!window.isSecureContext) {
        return `Location is blocked because the browser doesn't treat ${window.location.origin} as secure (HTTPS).`;
    }
    if (error.code === error.PERMISSION_DENIED) {
        return "Location permission is off. Allow location for this site and for your browser app, then reload.";
    }
    if (error.code === error.TIMEOUT) {
        return "Still looking for your location. Check that location is turned on, or move near a window.";
    }
    return "Your location isn't available. Turn on location on this device, then reload.";
}

if (navigator.geolocation) {
    userName = prompt("Enter your name:");
    showStatus("Waiting for your location. Tap Allow if your browser asks.");

    navigator.geolocation.watchPosition((position) => {
        const { latitude, longitude } = position.coords;
        lastLocation = { name: userName, latitude, longitude };
        showStatus("");
        socket.emit("send-location", lastLocation);
    }, (error) => {
        console.error(error);
        // A late update isn't worth reporting once a marker is already showing.
        if (lastLocation && error.code === error.TIMEOUT) return;
        showStatus(locationErrorMessage(error));
    }, {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 0,
    });
} else {
    showStatus("This browser can't share your location.");
}

const map = L.map("map").setView([0, 0], 16);

L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "OpenStreetMap"
}).addTo(map);

const markers = {};

// Built as text, not HTML, so a name can't run code in other people's browsers.
function nameLabel(name) {
    const label = document.createElement("span");
    label.textContent = name;
    return label;
}

function removeMarker(id) {
    if (markers[id]) {
        map.removeLayer(markers[id]);
        delete markers[id];
    }
}

// The server resends everyone's position on each connection, so drop old markers first.
socket.on("connect", () => {
    Object.keys(markers).forEach(removeMarker);
    if (lastLocation) socket.emit("send-location", lastLocation);
});

socket.on("receive-location", (data) => {
    const { id, name, latitude, longitude } = data;
    map.setView([latitude, longitude]);
    if (markers[id]) {
        markers[id].setLatLng([latitude, longitude]);
        markers[id].bindPopup(nameLabel(name)).openPopup();
    } else {
        markers[id] = L.marker([latitude, longitude]).addTo(map)
            .bindPopup(nameLabel(name)).openPopup();
    }
});

socket.on("user-disconnect", removeMarker);
