
CREATE SCHEMA auth;

CREATE TABLE auth.users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(100) NOT NULL,
    userid VARCHAR(150) UNIQUE NOT NULL,
    -- email VARCHAR(150) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(50) DEFAULT 'student',
    is_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);


CREATE TABLE auth.user_login (
    id SERIAL PRIMARY KEY,
    userid VARCHAR(150) REFERENCES users(userid),
    token_hash VARCHAR(255) NOT NULL UNIQUE,
    family_id UUID NOT NULL,
    revoked BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL,
    expires_at TIMESTAMP NOT NULL
);

CREATE TABLE auth.password_resets (
    id SERIAL PRIMARY KEY,
    userid VARCHAR(50) REFERENCES users(userid),
    token_hash VARCHAR(255) NOT NULL UNIQUE,
    used BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW(),
    expires_at TIMESTAMP NOT NULL
);


CREATE TABLE auth.email_verifications (
    id SERIAL PRIMARY KEY,
    userid VARCHAR(50) REFERENCES users(userid),
    token_hash VARCHAR(255) NOT NULL UNIQUE,
    used BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW(),
    expires_at TIMESTAMP NOT NULL
);

CREATE TABLE auth.rate_limits (
    id SERIAL PRIMARY KEY,
    key VARCHAR(255) NOT NULL UNIQUE, -- IP or userid
    count INT DEFAULT 1,
    window_start TIMESTAMP DEFAULT NOW()
);