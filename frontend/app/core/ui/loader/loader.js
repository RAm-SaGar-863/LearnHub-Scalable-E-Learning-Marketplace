createLoader();

function createLoader() {

    if (document.getElementById("global-loader")) {
        return;
    }

    const loader = document.createElement("div");

    loader.id = "global-loader";

    loader.className = "loader hidden";

    loader.innerHTML = `
        <div class="spinner"></div>
    `;

    document.body.appendChild(loader);
}

export function showLoader() {

    const loader =
        document.getElementById("global-loader");

    if (!loader) return;

    loader.classList.remove("hidden");
}


export function hideLoader() {

    const loader =
        document.getElementById("global-loader");

    if (!loader) return;

    loader.classList.add("hidden");
}