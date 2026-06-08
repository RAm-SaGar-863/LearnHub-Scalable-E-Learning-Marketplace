
import { apiRequest } from "../../../core/api/api.client.js";
import { lmsService}
from "../lms.service.js";



const params =
    new URLSearchParams(
        window.location.search
    );

const lessonId =
    params.get("lessonId");

const courseId =
    params.get("courseId");

const pdfjsLib =
    window.pdfjsLib;

pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

let currentLesson = null;
let lessons = [];

init();

async function init() {

    await loadLessonInfo();

    await loadSidebarLessons();

    await loadSecurePDF();

    initFullscreen();

    initNavigation();
}


// const modules = await lmsService.getModuleByCourseId(courseId);

// const modulesWithLessons = await Promise.all(
//                             modules.map(
//                                 async module => {

//                                     const lessons = await lmsService.getLessonsByModule(module.id);
//                                     return {
//                                         ...module,
//                                         lessons
//                                     }
//                                 }
//                             )
// );





async function loadLessonInfo() {

    try {

        currentLesson =
            await lmsService.getLessonData(
                lessonId
            );

        document
            .getElementById(
                "lessonTitle"
            )
            .textContent =
            currentLesson.title;

        document
            .getElementById(
                "lessonMeta"
            )
            .textContent =
            "PDF Lesson";

    } catch (err) {

        console.error(err);
    }
}


async function loadSidebarLessons() {

    try {

        const modules =
            await lmsService
                .getModuleByCourseId(
                    courseId
                );

        const modulesWithLessons =
            await Promise.all(

                modules.map(
                    async module => {

                        const lessons =
                            await lmsService
                                .getLessonsByModule(
                                    module.id
                                );

                        return {
                            ...module,
                            lessons
                        };
                    }
                )
            );

        const lessonList =
            document.getElementById(
                "lessonList"
            );

        lessonList.innerHTML = "";

        lessons = [];

        modulesWithLessons.forEach(
            module => {

                const moduleContainer = document.createElement("div");
                moduleContainer.classList.add("module");

                const header = document.createElement("div");
                header.classList.add("module-header");

                header.innerHTML = 
                `
                    <span class="toggle-icon">
                        ▼
                    </span>

                    <span class="module-title">
                        ${module.title}
                    </span>

                    <span class="lesson-count">
                        (${module.lessons.length})
                    </span>
                `;

                const lessonsContainer = document.createElement("div");
                lessonsContainer.classList.add("module-lessons");

                header.addEventListener("click", () => {
        
                    lessonsContainer.classList.toggle("collapsed");
                    const icon = header.querySelector(".toggle-icon");
        
                    icon.textContent = lessonsContainer.classList.contains("collapsed") ? "▶" : "▼";
                            
                    }
                );  

                module.lessons.forEach(
                    lesson => {
                        lessons.push(lesson);
        
                        const item = document.createElement("div");
                        item.classList.add("lesson-item");
        
                        if (String(lesson.id) === String(lessonId)){
                            item.classList.add("active");
                        }
        
                        item.innerHTML = `📄 ${lesson.title}`;
        
                        item.addEventListener("click", () => {
                            window.location.href = 
                            `lessonViewer.html?courseId=${courseId}&lessonId=${lesson.id}`;
                            }
                        );
        
                        lessonsContainer.appendChild(item);
        
                    }
                );
        
                moduleContainer.appendChild(header);
        
                moduleContainer.appendChild(lessonsContainer);
        
                lessonList.appendChild(moduleContainer);

            }
        );
    


    } catch (err) {

        console.error(err);
    }
}


function initFullscreen() {

    const fullscreenBtn =
        document.getElementById(
            "fullscreenBtn"
        );

    const viewerMain =
        document.querySelector(
            ".viewer-main"
        );

    fullscreenBtn.addEventListener(
        "click",
        async () => {

            try {

                if (
                    !document.fullscreenElement
                ) {

                    await viewerMain
                        .requestFullscreen();

                } else {

                    await document
                        .exitFullscreen();
                }

            } catch (err) {

                console.error(err);
            }
        }
    );

    document.addEventListener(
        "fullscreenchange",
        () => {

            const sidebar =
                document.querySelector(
                    ".sidebar"
                );

            if (
                document.fullscreenElement
            ) {

                sidebar.style.display =
                    "none";

                fullscreenBtn.textContent =
                    "Exit Fullscreen";

            } else {

                sidebar.style.display =
                    "block";

                fullscreenBtn.textContent =
                    "Fullscreen";
            }
        }
    );
}


function initNavigation() {

    const prevBtn =
        document.getElementById(
            "prevLessonBtn"
        );

    const nextBtn =
        document.getElementById(
            "nextLessonBtn"
        );

    const currentIndex =
        lessons.findIndex(
            lesson =>
                String(lesson.id) ===
                String(lessonId)
        );
    
    if (currentIndex === -1) {

        console.error(
            "Current lesson not found"
        );

        return;
    }

    if (currentIndex === 0) {

        prevBtn.disabled = true;
    }

    if (
        currentIndex ===
        lessons.length - 1
    ) {

        nextBtn.disabled = true;
    }

    prevBtn.addEventListener(
        "click",
        () => {

            if (currentIndex > 0) {

                const prevLesson =
                    lessons[
                        currentIndex - 1
                    ];

                window.location.href =
                    `lessonViewer.html?courseId=${courseId}&lessonId=${prevLesson.id}`;
            }
        }
    );

    nextBtn.addEventListener(
        "click",
        () => {

            if (currentIndex < lessons.length - 1) {

                const nextLesson =
                    lessons[
                        currentIndex + 1
                    ];

                window.location.href =
                    `lessonViewer.html?courseId=${courseId}&lessonId=${nextLesson.id}`;
            }
        }
    );
}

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
