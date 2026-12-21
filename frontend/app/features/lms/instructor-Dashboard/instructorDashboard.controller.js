import { instructorDashboardService } from "./instructorDashboard.service.js";
import { instructorDashboardView } from "./instructorDashboard.view.js";

let courses = [];

async function init() {
    try {
        await loadDashboard();

        bindEvents();

    } catch (error) {
        console.error(
            "Instructor Dashboard Initialization Error:",
            error
        );

        instructorDashboardView.showError(
            "Failed to load dashboard."
        );
    }
}

async function loadDashboard() {
    try {
        const [courseResponse, profileResponse] =
            await Promise.all([
                instructorDashboardService.getInstructorCourses(),
                instructorDashboardService.fetchInstructorProfile()
            ]);

        console.log("Courses:", courseResponse);
        console.log("Profile:", profileResponse);

        /*
         Check what your API returns
        */

        if (Array.isArray(courseResponse)) {
            courses = courseResponse;
        } else if (courseResponse.data) {
            courses = courseResponse.data;
        } else {
            courses = [];
        }

        if (profileResponse.success && profileResponse.data){
            instructorDashboardView.renderInstructor(
                profileResponse.data
            );
        }

        renderDashboard();

    } catch (error) {
        console.error(
            "Load Dashboard Error:",
            error
        );

        instructorDashboardView.showError(
            "Unable to load dashboard."
        );
    }
}

function renderDashboard() {

    const stats = {
        total: courses.length,

        pendingReview: courses.filter(
            course => course.status === "pending_review"
        ).length,

        published: courses.filter(
            course => course.status === "published"
        ).length,

        rejected: courses.filter(
            course => course.status === "rejected"
        ).length
    };

    instructorDashboardView.renderStats(stats);

    instructorDashboardView.renderCourses(courses);
}

function bindEvents() {

    /*
     Create Course
    */

    const createCourseBtn =
        document.getElementById("createCourseBtn");

    if (createCourseBtn) {
        createCourseBtn.addEventListener(
            "click",
            () => {
                window.location.href =
                    "/app/features/lms/courseCreateEditSubmit/courseCreateEditSubmit.html";
            }
        );
    }


    /*
     Search
    */

    const searchInput =
        document.getElementById("courseSearchInput");

    if (searchInput) {

        searchInput.addEventListener(
            "input",
            event => {

                const keyword =
                    event.target.value
                        .trim()
                        .toLowerCase();

                const filteredCourses =
                    courses.filter(course =>
                        course.title
                            ?.toLowerCase()
                            .includes(keyword)
                    );

                instructorDashboardView.renderCourses(
                    filteredCourses
                );
            }
        );
    }


    /*
     Table Actions
    */

    document.addEventListener(
        "click",
        event => {

            const button =
                event.target.closest("[data-action]");

            if (!button) return;

            handleCourseAction(
                button.dataset.action,
                button.dataset.courseId
            );
        }
    );
}

function handleCourseAction(action, courseId) {

    switch (action) {

        case "edit":
        case "continue":
        case "fix":

            window.location.href =
                `/app/features/lms/courseCreateEditSubmit/courseCreateEditSubmit.html?id=${courseId}`;

            break;

        case "view":

            console.log(
                "Pending review:",
                courseId
            );

            break;

        default:

            console.warn(
                "Unknown action:",
                action
            );
    }
}

async function refreshDashboard() {
    await loadDashboard();
}

document.addEventListener(
    "DOMContentLoaded",
    init
);

export {
    init,
    refreshDashboard
};