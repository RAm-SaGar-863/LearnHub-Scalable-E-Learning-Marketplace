function renderStats(stats) {
    document.getElementById("totalCourses").textContent =
        stats.total ?? 0;

    document.getElementById("reviewCourses").textContent =
        stats.pendingReview ?? 0;

    document.getElementById("publishedCourses").textContent =
        stats.published ?? 0;

    document.getElementById("rejectedCourses").textContent =
        stats.rejected ?? 0;
}

function renderCourses(courses) {
    const tableBody =
        document.getElementById("courseTableBody");

    if (!tableBody) return;

    if (!courses || courses.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="7" class="empty-state">
                    No courses found.
                </td>
            </tr>
        `;

        return;
    }

    tableBody.innerHTML = courses.map(course => {

        const status = course.status || "draft";

        let actionLabel = "Edit";
        let actionType = "edit";

        switch (status) {
            case "draft":
                actionLabel = "Continue";
                actionType = "continue";
                break;

            case "pending_review":
                actionLabel = "View";
                actionType = "view";
                break;

            case "published":
                actionLabel = "Edit";
                actionType = "edit";
                break;

            case "rejected":
                actionLabel = "Fix";
                actionType = "fix";
                break;
        }

        return `
            <tr>
                <td>${course.title || "Untitled Course"}</td>

                <td>
                    <span class="status-badge ${status}">
                        ${formatStatus(status)}
                    </span>
                </td>

                <td>
                    ₹${course.price ?? 0}
                </td>

                <td>
                    ${course.students_count ?? "-"}
                </td>

                <td>
                    ${course.rating ?? "-"}
                </td>

                <td>
                    ${formatDate(course.updated_at)}
                </td>

                <td>
                    <button
                        class="table-action-btn"
                        data-action="${actionType}"
                        data-course-id="${course.id}"
                    >
                        ${actionLabel}
                    </button>
                </td>
            </tr>
        `;
    }).join("");
}

function showError(message) {
    const tableBody =
        document.getElementById("courseTableBody");

    if (!tableBody) return;

    tableBody.innerHTML = `
        <tr>
            <td colspan="7" class="error-state">
                ${message}
            </td>
        </tr>
    `;
}

function formatStatus(status) {
    switch (status) {
        case "draft":
            return "Draft";

        case "pending_review":
            return "In Review";

        case "published":
            return "Published";

        case "rejected":
            return "Rejected";

        default:
            return status;
    }
}

function formatDate(date) {
    if (!date) return "-";

    return new Date(date).toLocaleDateString(
        "en-IN",
        {
            day: "2-digit",
            month: "short",
            year: "numeric"
        }
    );
}




function renderInstructor(user) {

    document.getElementById("instructorName").textContent =
        user.name || user.username || "Instructor";

    document.getElementById("welcomeInstructorName").textContent =
        user.name || user.username || "Instructor";

    document.getElementById("instructorRole").textContent =
        user.role || "Instructor";


    if (
        user.profile_pic &&
        document.getElementById("instructorAvatar")
    ) {
        document.getElementById("instructorAvatar").src =
            user.profile_pic;
    }
}


export const instructorDashboardView = {
    renderStats,
    renderCourses,
    showError,
    renderInstructor
};