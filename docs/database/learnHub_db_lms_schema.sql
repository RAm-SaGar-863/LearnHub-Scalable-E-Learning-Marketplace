CREATE SCHEMA lms;

CREATE TABLE lms.categories (
    id SERIAL PRIMARY KEY,
    name TEXT UNIQUE NOT NULL
);


CREATE TABLE lms.courses (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT,
	category_id INT REFERENCES lms.categories(id),
    price DECIMAL(10,2) DEFAULT 0,

    instructor_id UUID UNIQUE NOT NULL, -- from auth.users

    is_published BOOLEAN DEFAULT FALSE,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


CREATE TABLE lms.modules (
    id SERIAL PRIMARY KEY,
    course_id INTEGER REFERENCES lms.courses(id) ON DELETE CASCADE,

    title VARCHAR(255) NOT NULL,
    order_index INTEGER NOT NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    UNIQUE(course_id, order_index)
);


CREATE TABLE lms.lessons (
    id SERIAL PRIMARY KEY,
    module_id INTEGER REFERENCES lms.modules(id) ON DELETE CASCADE,

    title VARCHAR(255) NOT NULL,
    order_index INTEGER NOT NULL,

    is_preview BOOLEAN DEFAULT FALSE,

    content_url TEXT NOT NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    UNIQUE(module_id, order_index)
);

CREATE TABLE lms.enrollments (
    id SERIAL PRIMARY KEY,
    user_id UUID UNIQUE NOT NULL, -- from auth schema
    course_id INTEGER REFERENCES lms.courses(id) ON DELETE CASCADE,

    enrolled_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    UNIQUE(user_id, course_id)
);

CREATE TABLE lms.lesson_progress (
    id SERIAL PRIMARY KEY,

    user_id UUID NOT NULL,           -- from auth.users
    lesson_id INTEGER NOT NULL REFERENCES lms.lessons(id) ON DELETE CASCADE,

    is_completed BOOLEAN DEFAULT FALSE,

    completed_at TIMESTAMP,          -- when user completed lesson

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    UNIQUE(user_id, lesson_id)
);


CREATE TABLE lms.reviews (
    id SERIAL PRIMARY KEY,

    user_id UUID NOT NULL,
    course_id INTEGER NOT NULL REFERENCES lms.courses(id) ON DELETE CASCADE,

    rating INTEGER CHECK (rating >= 1 AND rating <= 5),
    review TEXT,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    UNIQUE(user_id, course_id)
);

-- Trigger functions for updated_at column/feature

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
   NEW.updated_at = CURRENT_TIMESTAMP;
   RETURN NEW;
END;
$$ LANGUAGE plpgsql;


CREATE TRIGGER update_courses_updated_at
BEFORE UPDATE ON lms.courses
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();


CREATE TRIGGER update_modules_updated_at
BEFORE UPDATE ON lms.modules
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();


CREATE TRIGGER update_lessons_updated_at
BEFORE UPDATE ON lms.lessons
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_lesson_progress_updated_at
BEFORE UPDATE ON lms.lesson_progress
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_reviews_updated_at
BEFORE UPDATE ON lms.lesson_pro
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

lms.lesson_progress
lms.reviews