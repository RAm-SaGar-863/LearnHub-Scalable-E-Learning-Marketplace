import {apiRequest} from "../../core/api/api.client.js";

export const lmsService = {
    getCourses: () => apiRequest("/courses"),

    getCourseById: (id) => apiRequest(`/courses/${id}`),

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
    }
}