// ui/modal/modal.js

export function showModal({
    title,
    message,
    buttonText = "Okay",
    onConfirm
}) {

    if (document.getElementById("global-modal")) {
        return;
    }

    const modal = document.createElement("div");

    modal.id = "global-modal";

    modal.innerHTML = `
        <div class="modal-overlay">
            <div class="modal-box">

                <h2>${title}</h2>

                <p>${message}</p>

                <button id="modal-btn">
                    ${buttonText}
                </button>

            </div>
        </div>
    `;

    document.body.appendChild(modal);

    document
        .getElementById("modal-btn")
        .addEventListener("click", () => {

            onConfirm?.();

            modal.remove();
        });
}