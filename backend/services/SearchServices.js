'use strict';


const db = require("../config/db");


function buildKeywordSearch({
    keywords,
    titleColumn,
    descriptionColumn = null
}) {

    let searchCondition = [];
    let rankParts =[];
    const values = [];

    keywords.forEach((word, index) => {

        const param = index + 1;

        //  FILTER CONDITION (OR logic handled outside)
        let condition = `(
            ${titleColumn} ILIKE '%' || $${param} || '%'
            OR similarity(${titleColumn}, $${param}) > 0.2
            OR search_vector @@ websearch_to_tsquery('english', $${param})
        )`;

        if (descriptionColumn){
            condition += `
                OR ${descriptionColumn} ILIKE '%' || $${param} || '%'
                OR similarity(${descriptionColumn}, $${param}) > 0.2
            `;
        }

        // condition += `)`;

        searchCondition.push(condition);

        // RANKING (weighted scoring)
        const rank = `
        (
            CASE 
                WHEN LOWER(${titleColumn}) = LOWER($${param}) THEN 50
                WHEN ${titleColumn} ILIKE $${param} || '%' THEN 20
                WHEN ${titleColumn} ILIKE '%' || $${param} || '%' THEN 5
                ELSE 0
            END
            +
            (3 * similarity(${titleColumn}, $${param}))
            +
            ${descriptionColumn ? `
            (1 * similarity(${descriptionColumn}, $${param}))
            ` : "0"}
            +
            (7 * ts_rank_cd(
                search_vector,
                websearch_to_tsquery('english', $${param})
            ))
        )
        `;

        rankParts.push(rank);
        values.push(word);

    });

    return {
        searchCondition: searchCondition.join(" OR "),
        rankScoreQuery: rankParts.join(" + "),
        values
    };
};


function applyFilters(values, filters, alias = "c") {
    let where = "";
    let having = "";

    // PRICE FILTER
    if (filters.minPrice != null) {
        values.push(filters.minPrice);
        where += ` AND ${alias}.price >= $${values.length}`;
    }

    if (filters.maxPrice != null) {
        values.push(filters.maxPrice);
        where += ` AND ${alias}.price <= $${values.length}`;
    }

    // CATEGORY FILTER
    if (filters.categoryId != null) {
        values.push(filters.categoryId);
        where += ` AND ${alias}.category_id = $${values.length}`;
    }

    // RATING FILTER (SAFE + NULL HANDLED)
    if (filters.rating != null) {
        values.push(filters.rating);
        having = ` HAVING COALESCE(AVG(r.rating), 0) >= $${values.length}`;
    }

    return { where, having, values };
}

exports.searchAll = async ({ keywords, page, limit, filters = {}, sort = null}) => {
    console.log("INPUT:", { keywords, filters, sort });

    // q = q.trim();

    if (!keywords.length) {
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
                    orderBy = "c.updated_at DESC";
                    break;
                case "price_low":
                    orderBy = "c.price ASC";
                    break;
                case "price_high":
                    orderBy = "c.price DESC";
                    break;
                case "rating_high":
                    orderBy = "avg_rating DESC NULLS LAST";
                    break;
                case "rating_low":
                    orderBy = "avg_rating ASC NULLS LAST";
                    break;
                case "oldest":
                    orderBy = "c.updated_at ASC";
                    break;
            }
        }

        const offset = (page - 1) * limit;
    
        // Balanced distribution (total ≈ limit)
        const COURSE_LIMIT = Math.floor(limit * 0.5);   // 50%
        const MODULE_LIMIT = Math.floor(limit * 0.3);   // 30%
        const LESSON_LIMIT = limit - COURSE_LIMIT - MODULE_LIMIT;    


        
        const courseSearch = buildKeywordSearch({
            keywords,
            titleColumn: "c.title",
            descriptionColumn: "c.description"
        });
        
        const searchValues = [...courseSearch.values, COURSE_LIMIT, offset];
        const limitParam = searchValues.length - 1;
        const offsetParam = searchValues.length;

        const courseFilters = applyFilters(searchValues, filters, "c");

        let filterQuery = courseFilters.where;
        let havingQuery = courseFilters.having;
    


        let countValues = [...courseSearch.values]

        const countFilters = applyFilters(countValues, filters, "c");

        let countFilterQuery = countFilters.where;
        let countHavingQuery = countFilters.having;
        
        const countCourses = await db.query(
            `
            SELECT COUNT(*)::INTEGER AS total
            FROM (
                SELECT c.id
                
                FROM lms.courses c

                LEFT JOIN lms.reviews r
                ON r.course_id = c.id

                WHERE c.is_published = TRUE
                AND (
                    ${courseSearch.searchCondition}
                    )
                ${countFilterQuery}

                GROUP BY c.id

                ${countHavingQuery}

            ) t;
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

                COALESCE(ROUND(AVG(r.rating)::numeric,1),0) AS avg_rating,
                COUNT(r.id) AS total_reviews,
    
                (${courseSearch.rankScoreQuery}) AS rank_score
    
            FROM lms.courses c

            LEFT JOIN lms.reviews r
            ON r.course_id = c.id

            WHERE c.is_published = TRUE
            AND (
                ${courseSearch.searchCondition}
            ) ${filterQuery}

            GROUP BY c.id, c.title, c.description, c.updated_at, c.price
            ${havingQuery}

            ORDER BY ${orderBy}
            LIMIT $${limitParam} OFFSET $${offsetParam};
            `,
            searchValues
        );

        // MODULES (medium priority)

        const moduleSearch = buildKeywordSearch({
            keywords,
            titleColumn: "m.title"
        });

        const moduleValues = [...moduleSearch.values, MODULE_LIMIT, offset];
        const moduleLimitParam = moduleValues.length - 1;
        const moduleOffsetParam = moduleValues.length;

    
        const modulesQuery = await db.query(
            `
            SELECT 
                m.id,
                m.title,
                m.course_id,
                
                (${moduleSearch.rankScoreQuery}) AS rank_score
    
            FROM lms.modules m

            JOIN lms.courses c 
            ON c.id = m.course_id

            WHERE c.is_published = TRUE
            AND (
                ${moduleSearch.searchCondition}
            )
    
            ORDER BY rank_score DESC
            LIMIT $${moduleLimitParam} OFFSET $${moduleOffsetParam};
            `,
            
            moduleValues
        );

        // LESSONS (lowest priority)

        const lessonSearch = buildKeywordSearch({
            keywords,
            titleColumn: "l.title"
        });

        const lessonValues = [...lessonSearch.values, LESSON_LIMIT, offset];
        const lessonLimitParam = lessonValues.length - 1;
        const lessonOffsetParam = lessonValues.length;

        const lessonsQuery = await db.query(
            `
            SELECT 
                l.id,
                l.title,
                l.module_id,
                
                (${lessonSearch.rankScoreQuery}) AS rank_score
    
            FROM lms.lessons l
            JOIN lms.modules m ON m.id = l.module_id
            JOIN lms.courses c ON c.id = m.course_id

            WHERE c.is_published = TRUE
            AND (
                ${lessonSearch.searchCondition}
            )
    
            ORDER BY rank_score DESC
            LIMIT $${lessonLimitParam} OFFSET $${lessonOffsetParam};
            `,

            lessonValues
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

