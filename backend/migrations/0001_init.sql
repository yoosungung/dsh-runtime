-- dsh-runtime initial schema (agents-runtime compatible subset)
CREATE TABLE IF NOT EXISTS source_meta (
    id                 BIGSERIAL PRIMARY KEY,
    kind               VARCHAR(16)  NOT NULL DEFAULT 'agent',
    name               VARCHAR(128) NOT NULL,
    version            VARCHAR(64)  NOT NULL,
    runtime_pool       VARCHAR(128) NOT NULL DEFAULT 'agent:dsh',
    bundle_uri         VARCHAR(512) NOT NULL,
    checksum           VARCHAR(128) NOT NULL,
    config             JSONB        NOT NULL DEFAULT '{}',
    user_meta_template JSONB        NOT NULL DEFAULT '{}',
    retired            BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT uq_source_meta_nv UNIQUE (kind, name, version)
);

CREATE TABLE IF NOT EXISTS user_meta (
    id             BIGSERIAL PRIMARY KEY,
    source_meta_id BIGINT       NOT NULL REFERENCES source_meta(id) ON DELETE CASCADE,
    principal_id   VARCHAR(128) NOT NULL,
    config         JSONB        NOT NULL DEFAULT '{}',
    secrets_ref    VARCHAR(512),
    updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT uq_user_meta_source_principal UNIQUE (source_meta_id, principal_id)
);
