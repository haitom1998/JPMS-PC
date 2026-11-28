CREATE TABLE IF NOT EXISTS xkt_tenants (
  id VARCHAR(64) PRIMARY KEY,
  owner_openid VARCHAR(128) NOT NULL,
  snapshot LONGTEXT NOT NULL,
  revision BIGINT UNSIGNED NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  KEY idx_xkt_tenants_owner (owner_openid)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS xkt_memberships (
  id VARCHAR(64) PRIMARY KEY,
  openid VARCHAR(128) NOT NULL,
  tenant_id VARCHAR(64) NOT NULL,
  role_key VARCHAR(20) NOT NULL,
  student_id VARCHAR(64) NOT NULL DEFAULT '',
  name VARCHAR(100) NOT NULL DEFAULT '',
  phone VARCHAR(32) NOT NULL DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT '正常',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_xkt_membership (openid, tenant_id),
  KEY idx_xkt_membership_lookup (openid, status),
  KEY idx_xkt_membership_tenant_role (tenant_id, role_key, status),
  CONSTRAINT fk_xkt_membership_tenant FOREIGN KEY (tenant_id) REFERENCES xkt_tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS xkt_invites (
  id VARCHAR(64) PRIMARY KEY,
  code VARCHAR(64) NOT NULL,
  tenant_id VARCHAR(64) NOT NULL,
  role_key VARCHAR(20) NOT NULL,
  student_id VARCHAR(64) NOT NULL DEFAULT '',
  name VARCHAR(100) NOT NULL DEFAULT '',
  phone VARCHAR(32) NOT NULL DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT '待加入',
  expires_at DATETIME(3) NOT NULL,
  joined_openid VARCHAR(128) NOT NULL DEFAULT '',
  joined_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_xkt_invite_code (code),
  KEY idx_xkt_invite_lookup (code, status),
  CONSTRAINT fk_xkt_invite_tenant FOREIGN KEY (tenant_id) REFERENCES xkt_tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Normalized business tables (2026-11-07)
CREATE TABLE IF NOT EXISTS xkt_business_state (tenant_id VARCHAR(64) PRIMARY KEY, metadata JSON NOT NULL, collections JSON NOT NULL, schema_version INT NOT NULL DEFAULT 1, updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS xkt_snapshot_backups (tenant_id VARCHAR(64) PRIMARY KEY, revision BIGINT UNSIGNED NOT NULL, snapshot LONGTEXT NOT NULL, sha256 CHAR(64) NOT NULL, created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS xkt_students (
      tenant_id VARCHAR(64) NOT NULL,
      record_key VARCHAR(191) NOT NULL,
      sort_order INT UNSIGNED NOT NULL,
      data JSON NOT NULL,
      student_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.studentId'))) STORED,
      course_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.courseId'))) STORED,
      class_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.classId'))) STORED,
      record_date VARCHAR(32) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.date'))) STORED,
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (tenant_id, record_key), KEY idx_order (tenant_id, sort_order),
      KEY idx_student (tenant_id, student_id), KEY idx_course (tenant_id, course_id),
      KEY idx_class (tenant_id, class_id), KEY idx_date (tenant_id, record_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS xkt_courses (
      tenant_id VARCHAR(64) NOT NULL,
      record_key VARCHAR(191) NOT NULL,
      sort_order INT UNSIGNED NOT NULL,
      data JSON NOT NULL,
      student_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.studentId'))) STORED,
      course_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.courseId'))) STORED,
      class_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.classId'))) STORED,
      record_date VARCHAR(32) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.date'))) STORED,
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (tenant_id, record_key), KEY idx_order (tenant_id, sort_order),
      KEY idx_student (tenant_id, student_id), KEY idx_course (tenant_id, course_id),
      KEY idx_class (tenant_id, class_id), KEY idx_date (tenant_id, record_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS xkt_classes (
      tenant_id VARCHAR(64) NOT NULL,
      record_key VARCHAR(191) NOT NULL,
      sort_order INT UNSIGNED NOT NULL,
      data JSON NOT NULL,
      student_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.studentId'))) STORED,
      course_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.courseId'))) STORED,
      class_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.classId'))) STORED,
      record_date VARCHAR(32) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.date'))) STORED,
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (tenant_id, record_key), KEY idx_order (tenant_id, sort_order),
      KEY idx_student (tenant_id, student_id), KEY idx_course (tenant_id, course_id),
      KEY idx_class (tenant_id, class_id), KEY idx_date (tenant_id, record_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS xkt_classrooms (
      tenant_id VARCHAR(64) NOT NULL,
      record_key VARCHAR(191) NOT NULL,
      sort_order INT UNSIGNED NOT NULL,
      data JSON NOT NULL,
      student_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.studentId'))) STORED,
      course_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.courseId'))) STORED,
      class_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.classId'))) STORED,
      record_date VARCHAR(32) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.date'))) STORED,
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (tenant_id, record_key), KEY idx_order (tenant_id, sort_order),
      KEY idx_student (tenant_id, student_id), KEY idx_course (tenant_id, course_id),
      KEY idx_class (tenant_id, class_id), KEY idx_date (tenant_id, record_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS xkt_sessions (
      tenant_id VARCHAR(64) NOT NULL,
      record_key VARCHAR(191) NOT NULL,
      sort_order INT UNSIGNED NOT NULL,
      data JSON NOT NULL,
      student_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.studentId'))) STORED,
      course_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.courseId'))) STORED,
      class_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.classId'))) STORED,
      record_date VARCHAR(32) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.date'))) STORED,
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (tenant_id, record_key), KEY idx_order (tenant_id, sort_order),
      KEY idx_student (tenant_id, student_id), KEY idx_course (tenant_id, course_id),
      KEY idx_class (tenant_id, class_id), KEY idx_date (tenant_id, record_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS xkt_registrations (
      tenant_id VARCHAR(64) NOT NULL,
      record_key VARCHAR(191) NOT NULL,
      sort_order INT UNSIGNED NOT NULL,
      data JSON NOT NULL,
      student_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.studentId'))) STORED,
      course_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.courseId'))) STORED,
      class_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.classId'))) STORED,
      record_date VARCHAR(32) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.date'))) STORED,
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (tenant_id, record_key), KEY idx_order (tenant_id, sort_order),
      KEY idx_student (tenant_id, student_id), KEY idx_course (tenant_id, course_id),
      KEY idx_class (tenant_id, class_id), KEY idx_date (tenant_id, record_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS xkt_parents (
      tenant_id VARCHAR(64) NOT NULL,
      record_key VARCHAR(191) NOT NULL,
      sort_order INT UNSIGNED NOT NULL,
      data JSON NOT NULL,
      student_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.studentId'))) STORED,
      course_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.courseId'))) STORED,
      class_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.classId'))) STORED,
      record_date VARCHAR(32) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.date'))) STORED,
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (tenant_id, record_key), KEY idx_order (tenant_id, sort_order),
      KEY idx_student (tenant_id, student_id), KEY idx_course (tenant_id, course_id),
      KEY idx_class (tenant_id, class_id), KEY idx_date (tenant_id, record_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS xkt_staff (
      tenant_id VARCHAR(64) NOT NULL,
      record_key VARCHAR(191) NOT NULL,
      sort_order INT UNSIGNED NOT NULL,
      data JSON NOT NULL,
      student_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.studentId'))) STORED,
      course_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.courseId'))) STORED,
      class_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.classId'))) STORED,
      record_date VARCHAR(32) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.date'))) STORED,
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (tenant_id, record_key), KEY idx_order (tenant_id, sort_order),
      KEY idx_student (tenant_id, student_id), KEY idx_course (tenant_id, course_id),
      KEY idx_class (tenant_id, class_id), KEY idx_date (tenant_id, record_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS xkt_messages (
      tenant_id VARCHAR(64) NOT NULL,
      record_key VARCHAR(191) NOT NULL,
      sort_order INT UNSIGNED NOT NULL,
      data JSON NOT NULL,
      student_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.studentId'))) STORED,
      course_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.courseId'))) STORED,
      class_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.classId'))) STORED,
      record_date VARCHAR(32) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.date'))) STORED,
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (tenant_id, record_key), KEY idx_order (tenant_id, sort_order),
      KEY idx_student (tenant_id, student_id), KEY idx_course (tenant_id, course_id),
      KEY idx_class (tenant_id, class_id), KEY idx_date (tenant_id, record_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS xkt_import_tasks (
      tenant_id VARCHAR(64) NOT NULL,
      record_key VARCHAR(191) NOT NULL,
      sort_order INT UNSIGNED NOT NULL,
      data JSON NOT NULL,
      student_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.studentId'))) STORED,
      course_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.courseId'))) STORED,
      class_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.classId'))) STORED,
      record_date VARCHAR(32) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.date'))) STORED,
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (tenant_id, record_key), KEY idx_order (tenant_id, sort_order),
      KEY idx_student (tenant_id, student_id), KEY idx_course (tenant_id, course_id),
      KEY idx_class (tenant_id, class_id), KEY idx_date (tenant_id, record_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS xkt_works (
      tenant_id VARCHAR(64) NOT NULL,
      record_key VARCHAR(191) NOT NULL,
      sort_order INT UNSIGNED NOT NULL,
      data JSON NOT NULL,
      student_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.studentId'))) STORED,
      course_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.courseId'))) STORED,
      class_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.classId'))) STORED,
      record_date VARCHAR(32) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.date'))) STORED,
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (tenant_id, record_key), KEY idx_order (tenant_id, sort_order),
      KEY idx_student (tenant_id, student_id), KEY idx_course (tenant_id, course_id),
      KEY idx_class (tenant_id, class_id), KEY idx_date (tenant_id, record_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS xkt_operation_logs (
      tenant_id VARCHAR(64) NOT NULL,
      record_key VARCHAR(191) NOT NULL,
      sort_order INT UNSIGNED NOT NULL,
      data JSON NOT NULL,
      student_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.studentId'))) STORED,
      course_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.courseId'))) STORED,
      class_id VARCHAR(191) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.classId'))) STORED,
      record_date VARCHAR(32) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(data, '$.date'))) STORED,
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (tenant_id, record_key), KEY idx_order (tenant_id, sort_order),
      KEY idx_student (tenant_id, student_id), KEY idx_course (tenant_id, course_id),
      KEY idx_class (tenant_id, class_id), KEY idx_date (tenant_id, record_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
