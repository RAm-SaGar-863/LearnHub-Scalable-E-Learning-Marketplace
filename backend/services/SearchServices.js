'use strict';


const db = require("../config/db");


exports.searchAll = async ({ q, page, limit, filters = {}, sort = null}) => {
    console.log("INPUT:", { q, filters, sort });

    q = q.trim();

    if (!q) {
        return {
            courses: [],
            totalCourses: 0,
            modules: [],
            lessons: [],
            page,
            limit
        };
    }
    
    try{

        let orderBy = "rank_score DESC, c.updated_at DESC" // default

        if (sort){
            switch (sort) {
                case "newest":
                    orderBy = "rank_score DESC, c.updated_at DESC";
                    break;
                case "price_low":
                    orderBy = "rank_score DESC, c.price ASC";
                    break;
                case "price_high":
                    orderBy = "rank_score DESC, c.price DESC";
                    break;
                case "rating_high":
                    orderBy = "rank_score DESC, c.rating DESC";
                    break;
                case "rating_low":
                    orderBy = "rank_score DESC, c.rating ASC";
                    break;
                case "oldest":
                    orderBy = "rank_score DESC, c.updated_at ASC";
                    break;
            }
        }

        const offset = (page - 1) * limit;
    
        // Balanced distribution (total ≈ limit)
        const COURSE_LIMIT = Math.floor(limit * 0.5);   // 50%
        const MODULE_LIMIT = Math.floor(limit * 0.3);   // 30%
        const LESSON_LIMIT = limit - COURSE_LIMIT - MODULE_LIMIT;    
    
        const searchValues = [q, COURSE_LIMIT, offset];
        const countValues = [q];
        let filterQuery = "";
        let countFilterQuery = "";
    
        //price filter
        if (filters.minPrice != null){
            searchValues.push(filters.minPrice);
            filterQuery += ` AND c.price >= $${searchValues.length}`;
            
            countValues.push(filters.minPrice);
            countFilterQuery += ` AND c.price >= $${countValues.length}`;

        }
    
        if (filters.maxPrice != null){
            searchValues.push(filters.maxPrice);
            filterQuery += ` AND c.price <= $${searchValues.length}`;
            
            countValues.push(filters.maxPrice);
            countFilterQuery += ` AND c.price <= $${countValues.length}`;

        }
    
        // Category
        if (filters.categoryId != null){
            searchValues.push(filters.categoryId);
            filterQuery += ` AND c.category_id = $${searchValues.length}`;
            
            countValues.push(filters.categoryId);
            countFilterQuery += ` AND c.category_id = $${countValues.length}`;

        }
    
        // Rating
        if(filters.rating != null){
            searchValues.push(filters.rating);
            filterQuery += ` AND c.rating >= $${searchValues.length}`;
            
            countValues.push(filters.rating);
            countFilterQuery += ` AND c.rating >= $${countValues.length}`;

        }

        // const countValues = [values[0]].concat(values.slice(3,));

        const countCourses = await db.query(
            `
            SELECT COUNT(*) AS total
            FROM lms.courses c
            WHERE c.is_published = TRUE
            AND (
                c.title ILIKE '%' || $1 || '%'
                OR c.description ILIKE '%' || $1 || '%'
            ) ${countFilterQuery}
            `,
             countValues
        );
    
        // COURSES (highest priority)
        const coursesQuery = await db.query(
            `
            SELECT
                c.id,
                c.title,
                c.description,
                c.updated_at,
                c.price,
    
                CASE 
                    WHEN c.title ILIKE '%' || $1 || '%' THEN 2
                    WHEN c.description ILIKE '%' || $1 || '%' THEN 1
                    ELSE 0
                END AS rank_score
    
            FROM lms.courses c
            WHERE c.is_published = TRUE
            AND (
                c.title ILIKE '%' || $1 || '%'
                OR c.description ILIKE '%' || $1 || '%'
            ) ${filterQuery}
            
    
            ORDER BY ${orderBy}
            LIMIT $2 OFFSET $3;
            `,
            searchValues
        );
    
        // MODULES (medium priority)
        const modulesQuery = await db.query(
            `
            SELECT 
                m.id,
                m.title,
                m.course_id,
    
                CASE 
                    WHEN m.title ILIKE '%' || $1 || '%' THEN 2
                    ELSE 1
                END AS rank_score
    
            FROM lms.modules m
            JOIN lms.courses c ON c.id = m.course_id
            WHERE c.is_published = TRUE
            AND m.title ILIKE '%' || $1 || '%'
    
            ORDER BY rank_score DESC
            LIMIT $2 OFFSET $3;
            `,
            [q, MODULE_LIMIT, offset]
        );
    
        // LESSONS (lowest priority)
        const lessonsQuery = await db.query(
            `
            SELECT 
                l.id,
                l.title,
                l.module_id,
    
                CASE 
                    WHEN l.title ILIKE '%' || $1 || '%' THEN 2
                    ELSE 1
                END AS rank_score
    
            FROM lms.lessons l
            JOIN lms.modules m ON m.id = l.module_id
            JOIN lms.courses c ON c.id = m.course_id
            WHERE c.is_published = TRUE
            AND l.title ILIKE '%' || $1 || '%'
    
            ORDER BY rank_score DESC
            LIMIT $2 OFFSET $3;
            `,
            [q, LESSON_LIMIT, offset]
        );
    
        return {
            courses: coursesQuery.rows,
            totalCourses: Number(countCourses.rows[0].total),
            modules: modulesQuery.rows,
            lessons: lessonsQuery.rows,
            
            page,
            limit
        };
    } catch (err){
        console.error("Searching error: ",err);
        throw new Error(err.message);
    }
};

