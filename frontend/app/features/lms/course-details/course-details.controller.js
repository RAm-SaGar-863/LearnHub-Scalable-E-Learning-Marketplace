import { lmsService }
from "../lms.service.js";

export async function initCourseDetailsPage() {

    try {

        const params = new URLSearchParams(
            window.location.search
        );

        const courseId = params.get("id");

        if (!courseId) {
            alert("Course ID missing");
            return;
        }
        // console.log("Hi iam inside....!");

        const course = await lmsService
            .getCourseById(courseId);

        const modules = await lmsService.getModuleByCourseId(courseId);

        console.log(modules);

        // FETCH LESSONS FOR EACH MODULE
        const modulesWithLessons =
            await Promise.all(

                modules.map(async (module) => {

                    console.log(module.id);
                    const lessons =
                        await lmsService
                            .getLessonsByModule(module.id);

                    return {
                        ...module,
                        lessons
                    };
                })
            );

        // ATTACH MODULES
        course.modules =
            modulesWithLessons;

        
        console.log(course);

        renderCourse(course);

    } catch (err) {
        console.error(err);

        document.body.innerHTML = `
            <div style="
                display:flex;
                justify-content:center;
                align-items:center;
                height:100vh;
                color:white;
                font-size:24px;
            ">
                Failed to load course
            </div>
        `;
    }
}

function renderCourse(course) {

    document.querySelector(".course-title")
        .textContent = course.title;

    document.querySelector(".course-description")
        .textContent = course.description;

    document.querySelector(".course-rating")
        .textContent = course.avg_rating || 0;

    document.querySelector(".rating-count")
        .textContent =
            `${course.total_reviews || 0} reviews`;

    document.querySelector(".instructor-name")
        .textContent =
            course.instructor_name || "Instructor";

    document.querySelector(".course-price")
        .textContent =
            `₹${course.price || 0}`;


    // MODULE COUNT
    document.querySelector(".module-count")
        .textContent =
            `${course.modules?.length || 0} Modules`;


    // MODULES
    const modulesContainer =
        document.querySelector(".modules-container");


modulesContainer.innerHTML =
    (course.modules || [])
        .map(module => {

            return `
                <div class="module">

                    <div class="module-header">

                        <div class="module-title">
                            ${module.title}
                        </div>

                        <div class="module-toggle">
                            +
                        </div>

                    </div>

                    <div class="lesson-list">

                        ${
                            module.lessons?.map(lesson => {

                                return `
                                    <div 
                                        class="lesson-item"
                                        data-lesson-id="${lesson.id}"
                                    >

                                        <div class="lesson-left">
                                            📄 ${lesson.title}
                                        </div>

                                        <div class="lesson-right">
                                            View
                                        </div>

                                    </div>
                                `;

                            }).join("")
                        }

                    </div>

                </div>
            `;

        }).join("");


    initAccordion();
    initLessonNavigation(course.id);

}


function initAccordion() {

    const moduleHeaders =
        document.querySelectorAll(".module-header");


    moduleHeaders.forEach(header => {

        header.addEventListener("click", () => {

            const lessonList =
                header.nextElementSibling;

            const toggle =
                header.querySelector(".module-toggle");

            lessonList.classList.toggle("active");

            toggle.textContent =
                lessonList.classList.contains("active")
                    ? "▼"
                    : "▶";
        });
    });
}


function initLessonNavigation(courseId) {

    const lessons =
        document.querySelectorAll(".lesson-item");


    lessons.forEach(lesson => {

        lesson.addEventListener("click", () => {

            const lessonId =
                lesson.dataset.lessonId;

            window.location.href =
                `../lesson-view/lessonViewer.html?courseId=${courseId}&lessonId=${lessonId}`;
        });
    });
}