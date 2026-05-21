const params =
    new URLSearchParams(
        window.location.search
    );

const lessonId =
    params.get("lessonId");

pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/pdf.worker.min.js";

async function loadSecurePDF() {

    try {

        const response =
            await fetch(
                `/api/v1/lessons/${lessonId}/stream`,
                {
                    headers: {
                        Authorization:
                            `Bearer ${localStorage.getItem(
                                "accessToken"
                            )}`
                    }
                }
            );

        if (!response.ok) {

            throw new Error(
                "Unauthorized access"
            );
        }

        // SECURE BLOB

        const blob =
            await response.blob();

        const blobUrl =
            URL.createObjectURL(blob);

        renderPDF(blobUrl);

    } catch (err) {

        console.error(err);

        alert(
            "Unable to load lesson"
        );
    }
}

async function renderPDF(url) {

    const pdf =
        await pdfjsLib
        .getDocument(url)
        .promise;

    for (
        let pageNum = 1;
        pageNum <= pdf.numPages;
        pageNum++
    ) {

        const page =
            await pdf.getPage(pageNum);

        const viewport =
            page.getViewport({
                scale: 1.5
            });

        const canvas =
            document.createElement(
                "canvas"
            );

        canvas.classList.add(
            "pdf-page"
        );

        const context =
            canvas.getContext("2d");

        canvas.width =
            viewport.width;

        canvas.height =
            viewport.height;

        document
            .getElementById(
                "pdfContainer"
            )
            .appendChild(canvas);

        await page.render({
            canvasContext: context,
            viewport
        }).promise;
    }
}

loadSecurePDF();