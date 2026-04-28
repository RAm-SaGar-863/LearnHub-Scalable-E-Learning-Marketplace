'use strict';

import { fetchWithAuth, protectRoute } from "./auth.js";

const body = document.getElementById("body");

async function loadDashboard() {
    const res = await fetchWithAuth("/auth/dashboard");

    if (!res.ok) {
        throw new Error("Failed to load dashboard");
    }

    const data = await res.json();
    console.log(data);
}

// ✅ Single flow (clean)
(async () => {
    if (!body) return;

    await protectRoute();          // check auth
    body.style.display = "block";  // show UI

    await loadDashboard();         // load data
})();