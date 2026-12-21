// import { apiRequest } from "../../core/api/api.client.js";

import {apiRequest} from "../../../core/api/api.client.js";

export const instructorDashboardService = {

    /* =========================
       Dashboard
    ========================== */

    getInstructorCourses: () =>
        apiRequest("/courses/myCourses"),

    fetchInstructorProfile: () =>
        apiRequest("/profile/me/profile"),


    /* =========================
       Course
    ========================== */

    createCourse: (courseData) =>
        apiRequest("/courses", {
            method: "POST",
            body: JSON.stringify(courseData)
        }),

    getCourseById: (courseId) =>
        apiRequest(`/courses/${courseId}`),

    getFullCourse: (courseId) => 
        apiRequest(`/courses/${courseId}/full`),

    updateCourse: (courseId, updateData) =>
        apiRequest(`/courses/${courseId}`, {
            method: "PATCH",
            body: JSON.stringify(updateData)
        }),


    /* =========================
       Module
    ========================== */

    createModule: (moduleData) =>
        apiRequest("/modules", {
            method: "POST",
            body: JSON.stringify(moduleData)
        }),

    updateModule: (moduleId, updateData) =>
        apiRequest(`/modules/${moduleId}`, {
            method: "PATCH",
            body: JSON.stringify(updateData)
        }),

    deleteModule: (moduleId) =>
        apiRequest(`/modules/${moduleId}`, {
            method: "DELETE"
        }),

    reorderModule: (moduleId, orderIndex) =>
        apiRequest(`/modules/${moduleId}/reorder`, {
            method: "PATCH",
            body: JSON.stringify({
                order_index: orderIndex
            })
        }),

    bulkReorderModules: (courseId, reorderList) =>
        apiRequest("/modules/reorder/bulk", {
            method: "PATCH",
            body: JSON.stringify({
                courseId,
                reorderList
            })
        }),


    /* =========================
       Lesson
    ========================== */

    createLesson: (formData) =>
        apiRequest("/lessons", {
            method: "POST",
            body: formData
        }),

    updateLessonMetadata: (lessonId, updateData) =>
        apiRequest(`/lessons/${lessonId}`, {
            method: "PATCH",
            body: JSON.stringify(updateData)
        }),

    updateLessonFile: (lessonId, formData) =>
        apiRequest(`/lessons/${lessonId}/file`, {
            method: "PATCH",
            body: formData
        }),

    deleteLesson: (lessonId) =>
        apiRequest(`/lessons/${lessonId}`, {
            method: "DELETE"
        }),

    reorderLesson: (lessonId, orderIndex) =>
        apiRequest(`/lessons/${lessonId}/reorder`, {
            method: "PATCH",
            body: JSON.stringify({
                order_index: orderIndex
            })
        }),

    bulkReorderLessons: (moduleId, reorderList) =>
        apiRequest("/lessons/reorder/bulk", {
            method: "PATCH",
            body: JSON.stringify({
                moduleId,
                reorderList
            })
        }),

        //module
    getModuleByCourseId: (courseId) => apiRequest(`/modules/course/${courseId}`),
    
        // lesson
    getLessonsByModule: (moduleId) => apiRequest(`/lessons/module/${moduleId}`)
};