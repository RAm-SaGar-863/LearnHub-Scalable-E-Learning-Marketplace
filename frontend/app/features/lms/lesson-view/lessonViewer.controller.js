
import { apiRequest } from "../../../core/api/api.client.js";
import { lmsService}
from "../lms.service.js";

const params =
    new URLSearchParams(
        window.location.search
    );

const lessonId =
    params.get("id");

const pdfjsLib = window.pdfjsLib;

pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

async function loadSecurePDF() {

     try {

        const fileData = await lmsService.getLessonFile(lessonId);

        const blob = await lmsService.streamLessonFile(fileData.url);

        const blobUrl =
            URL.createObjectURL(blob);

        await renderPDF(blobUrl);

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

    const container =
        document.getElementById(
            "pdfContainer"
        );

    container.innerHTML = "";

    for (
        let pageNum = 1;
        pageNum <= pdf.numPages;
        pageNum++
    ) {

        const page =
            await pdf.getPage(pageNum);

        const viewport =
            page.getViewport({
                scale: 1.4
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

        container.appendChild(
            canvas
        );

        await page.render({
            canvasContext:
                context,

            viewport
        }).promise;
    }

    URL.revokeObjectURL(url);
}

loadSecurePDF();