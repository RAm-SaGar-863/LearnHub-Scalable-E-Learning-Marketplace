import {apiRequest} from "../../core/api/api.client.js";

export const lmsService = {
    // home
    getCourses: () => apiRequest("/courses"),

    // course details
    getCourseById: (id) => apiRequest(`/courses/${id}`),

    // search
    searchForCourse: ({
        q = "",
        page = 1,
        limit = 10,
        minPrice = "",
        maxPrice = "",
        categoryId = "",
        rating = "",
        sort = ""
    }) => {

        const params = new URLSearchParams({
            q,
            page,
            limit,
            minPrice,
            maxPrice,
            categoryId,
            rating,
            sort
        });

        return apiRequest(`/search?${params.toString()}`);
    },

    //module
    getModuleByCourseId: (courseId) => apiRequest(`/modules/course/${courseId}`),

    // lesson
    getLessonsByModule: (moduleId) => apiRequest(`/lessons/module/${moduleId}`),

    // get lesson
    getLessonFile: (lessonId) => apiRequest(`/files/lesson/${lessonId}/file`), 

    // fetch lesson data
    getLessonData: (lessonId) => apiRequest(`/lessons/lesson/${lessonId}`),

    streamLessonFile: (url) => apiRequest(`/files${url}`,{
                responseType: "blob"
            }),


    // enrollment
    enrollCourse: (courseId) => apiRequest(`/courses/${courseId}/enroll`, {
                                        method: "POST"
    }),

    // user enrolled courses
    getEnrolledCourses: () => apiRequest("/users/enrollments")


}