# Архитектура базы данных — «ПреабЛаб»

**Версия:** 2.0

## 1. Размещение и принципы

- Серверная БД: **Yandex Managed Service for PostgreSQL**.
- Фотографии: **Yandex Object Storage**; в БД хранятся только объектный ключ и метаданные.
- Приложение использует offline-first: на устройстве находится зашифрованная локальная БД с рабочими данными и очередью операций; серверная БД — источник межустройственной синхронизации и статуса подписки.
- Временная зона пользователя хранится в формате IANA. Дата `progress_date` вычисляется в ней, поэтому HP не переходит в другой день из-за UTC.
- Все пользовательские изменения несут `client_operation_id` UUID. Повторная доставка одной операции безопасна.
- Профиль создаётся в два этапа: регистрация хранит только данные доступа и согласия, а медицински чувствительные поля анкеты сохраняются после явного завершения `profile-questionnaire`. До этого вычисления целей и оценки не выполняются.
- Для редактируемых сущностей хранится `version`. Операция пользователя с `base_version` атомарно применима только к текущей версии; конфликт не перезаписывается правилом «последняя запись победила».
- Послеоперационный режим не хранится отдельным полем: клиент вычисляет его из `surgery_date` и текущего дня в `timezone` пользователя.
- Показатели часов синхронизируются только как дневные агрегаты ВСР и ЧСС в покое. Непрерывные показания пульса и сырые интервалы не сохраняются на сервере.
- Удаление синхронизируемых записей выполняется через tombstone (`deleted_at`), который попадает в `sync_changes`; физическая очистка выполняется только после истечения окна синхронизации.

## 2. Серверная схема PostgreSQL

```sql
CREATE TYPE subscription_status AS ENUM (
    'TRIAL', 'ACTIVE', 'PAST_DUE', 'CANCELLED', 'EXPIRED'
);

CREATE TYPE health_data_source AS ENUM ('APPLE_HEALTH', 'HEALTH_CONNECT');
CREATE TYPE hrv_metric_type AS ENUM ('SDNN', 'RMSSD');
CREATE TYPE media_asset_purpose AS ENUM ('PROTEIN_PHOTO', 'MOTIVATION_PHOTO');
CREATE TYPE media_asset_status AS ENUM ('QUARANTINED', 'READY', 'REJECTED', 'DELETED');
CREATE TYPE photo_analysis_status AS ENUM ('PENDING', 'SUCCEEDED', 'FAILED', 'DISCARDED');
CREATE TYPE data_request_status AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'CANCELLED', 'FAILED');

CREATE TABLE users (
    id UUID PRIMARY KEY,
    email VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(100),
    age INTEGER CHECK (age BETWEEN 18 AND 120),
    gender VARCHAR(10),
    height_cm INTEGER CHECK (height_cm BETWEEN 100 AND 250),
    weight_kg DECIMAL(5,2) CHECK (weight_kg BETWEEN 30 AND 300),
    surgery_date DATE,
    timezone VARCHAR(64) NOT NULL DEFAULT 'Europe/Moscow',
    email_verified_at TIMESTAMPTZ,
    privacy_policy_version VARCHAR(32) NOT NULL,
    privacy_consent_at TIMESTAMPTZ NOT NULL,
    medical_disclaimer_accepted_at TIMESTAMPTZ NOT NULL,
    profile_completed_at TIMESTAMPTZ,
    deleted_at TIMESTAMPTZ,
    version BIGINT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE daily_goals (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    steps_goal INTEGER NOT NULL CHECK (steps_goal > 0),
    protein_goal_g DECIMAL(6,2) NOT NULL CHECK (protein_goal_g > 0),
    motivation_events_goal INTEGER NOT NULL CHECK (motivation_events_goal > 0),
    effective_from DATE NOT NULL,
    effective_to DATE,
    version BIGINT NOT NULL DEFAULT 1,
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (effective_to IS NULL OR effective_to >= effective_from)
);

CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE UNIQUE INDEX uq_users_email_active
    ON users (lower(email)) WHERE deleted_at IS NULL;
ALTER TABLE daily_goals ADD CONSTRAINT no_overlapping_daily_goals
    EXCLUDE USING gist (
        user_id WITH =,
        daterange(effective_from, COALESCE(effective_to + 1, 'infinity'::date), '[)') WITH &&
    ) WHERE (deleted_at IS NULL);

CREATE TABLE daily_progress (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    progress_date DATE NOT NULL,
    pedometer_steps INTEGER NOT NULL DEFAULT 0 CHECK (pedometer_steps >= 0),
    manual_steps INTEGER NOT NULL DEFAULT 0 CHECK (manual_steps >= 0),
    total_steps INTEGER GENERATED ALWAYS AS (pedometer_steps + manual_steps) STORED,
    total_protein_g DECIMAL(6,2) NOT NULL DEFAULT 0 CHECK (total_protein_g >= 0),
    motivation_events_count INTEGER NOT NULL DEFAULT 0 CHECK (motivation_events_count >= 0),
    steps_hp NUMERIC(2,1) NOT NULL DEFAULT 0 CHECK (steps_hp IN (0, 1, 1.5)),
    protein_hp NUMERIC(2,1) NOT NULL DEFAULT 0 CHECK (protein_hp IN (0, 1, 1.5)),
    motivation_hp NUMERIC(2,1) NOT NULL DEFAULT 0 CHECK (motivation_hp IN (0, 1, 1.5)),
    daily_hit_points NUMERIC(2,1) NOT NULL DEFAULT 0 CHECK (daily_hit_points BETWEEN 0 AND 4.5),
    version BIGINT NOT NULL DEFAULT 1,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, progress_date),
    CHECK (daily_hit_points = steps_hp + protein_hp + motivation_hp)
);

CREATE TABLE devices (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    platform VARCHAR(10) NOT NULL CHECK (platform IN ('IOS', 'ANDROID')),
    device_name VARCHAR(255),
    installed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_seen_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ
);

CREATE TABLE auth_sessions (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    device_id UUID NOT NULL REFERENCES devices(id),
    refresh_token_hash VARCHAR(255) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    rotated_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_used_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (expires_at > created_at)
);

CREATE TABLE pedometer_snapshots (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    device_id UUID NOT NULL REFERENCES devices(id),
    progress_date DATE NOT NULL,
    source VARCHAR(32) NOT NULL CHECK (source IN (
        'IOS_CMPEDOMETER', 'ANDROID_STEP_COUNTER', 'APPLE_HEALTH', 'HEALTH_CONNECT'
    )),
    steps INTEGER NOT NULL CHECK (steps >= 0),
    observed_at TIMESTAMPTZ NOT NULL,
    client_operation_id UUID NOT NULL UNIQUE,
    server_received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (device_id, progress_date, source)
);

CREATE TABLE wearable_connections (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    device_id UUID NOT NULL REFERENCES devices(id),
    source health_data_source NOT NULL,
    source_key VARCHAR(255) NOT NULL,
    steps_permission_granted BOOLEAN NOT NULL DEFAULT FALSE,
    hrv_permission_granted BOOLEAN NOT NULL DEFAULT FALSE,
    resting_heart_rate_permission_granted BOOLEAN NOT NULL DEFAULT FALSE,
    last_read_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, device_id, source, source_key)
);

CREATE TABLE daily_recovery_metrics (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    device_id UUID NOT NULL REFERENCES devices(id),
    progress_date DATE NOT NULL,
    source health_data_source NOT NULL,
    source_key VARCHAR(255) NOT NULL,
    hrv_metric_type hrv_metric_type NOT NULL,
    hrv_ms DECIMAL(8,2) NOT NULL CHECK (hrv_ms > 0),
    resting_heart_rate_bpm DECIMAL(5,2) NOT NULL CHECK (resting_heart_rate_bpm > 0),
    measured_at TIMESTAMPTZ NOT NULL,
    client_operation_id UUID NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, device_id, progress_date, source, source_key, hrv_metric_type)
);

CREATE TABLE protein_entries (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    progress_date DATE NOT NULL,
    protein_g DECIMAL(6,2) NOT NULL CHECK (protein_g >= 0),
    entry_type VARCHAR(20) NOT NULL CHECK (entry_type IN ('MANUAL', 'AI_PHOTO')),
    media_asset_id UUID,
    description TEXT,
    ai_confidence DECIMAL(3,2),
    version BIGINT NOT NULL DEFAULT 1,
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE motivation_events (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    progress_date DATE NOT NULL,
    event_type VARCHAR(10) NOT NULL CHECK (event_type IN ('TEXT', 'PHOTO')),
    text_content TEXT,
    media_asset_id UUID,
    version BIGINT NOT NULL DEFAULT 1,
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE media_assets (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    purpose media_asset_purpose NOT NULL,
    status media_asset_status NOT NULL DEFAULT 'QUARANTINED',
    object_key TEXT NOT NULL UNIQUE,
    content_type VARCHAR(100) NOT NULL,
    size_bytes BIGINT NOT NULL CHECK (size_bytes > 0),
    expected_sha256 CHAR(64) NOT NULL,
    verified_sha256 CHAR(64),
    upload_expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    ready_at TIMESTAMPTZ,
    rejected_at TIMESTAMPTZ,
    deleted_at TIMESTAMPTZ
);

ALTER TABLE protein_entries
    ADD CONSTRAINT fk_protein_entries_media_asset
    FOREIGN KEY (media_asset_id) REFERENCES media_assets(id);
ALTER TABLE motivation_events
    ADD CONSTRAINT fk_motivation_events_media_asset
    FOREIGN KEY (media_asset_id) REFERENCES media_assets(id);

CREATE TABLE protein_photo_analyses (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    media_asset_id UUID NOT NULL UNIQUE REFERENCES media_assets(id),
    status photo_analysis_status NOT NULL DEFAULT 'PENDING',
    proposed_protein_g DECIMAL(6,2) CHECK (proposed_protein_g >= 0),
    confidence DECIMAL(3,2) CHECK (confidence BETWEEN 0 AND 1),
    model_id VARCHAR(255),
    failure_reason VARCHAR(64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at TIMESTAMPTZ
);

CREATE TABLE fitness_assessments (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    assessment_type VARCHAR(20) NOT NULL CHECK (assessment_type IN ('DASI', 'SIX_MINUTE_WALK')),
    assessment_date TIMESTAMPTZ NOT NULL,
    dasi_score DECIMAL(5,2),
    dasi_answers JSONB,
    walk_distance_m INTEGER CHECK (walk_distance_m BETWEEN 0 AND 1000),
    step_count INTEGER CHECK (step_count >= 0),
    fitness_level VARCHAR(10) CHECK (fitness_level IN ('LOW', 'MEDIUM', 'HIGH')),
    recommended_daily_steps INTEGER,
    safety_check_confirmed_at TIMESTAMPTZ,
    version BIGINT NOT NULL DEFAULT 1,
    deleted_at TIMESTAMPTZ,
    CHECK (
        (assessment_type = 'DASI' AND dasi_score IS NOT NULL AND walk_distance_m IS NULL)
        OR
        (assessment_type = 'SIX_MINUTE_WALK' AND walk_distance_m IS NOT NULL AND safety_check_confirmed_at IS NOT NULL)
    )
);

CREATE TABLE habit_trackers (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    habit_type VARCHAR(20) NOT NULL CHECK (habit_type IN ('SMOKING', 'ALCOHOL')),
    quit_date TIMESTAMPTZ NOT NULL,
    cigarettes_per_day_before INTEGER CHECK (cigarettes_per_day_before >= 0),
    current_streak_days INTEGER NOT NULL DEFAULT 0,
    longest_streak_days INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    version BIGINT NOT NULL DEFAULT 1,
    deleted_at TIMESTAMPTZ
);

CREATE TABLE relapse_entries (
    id UUID PRIMARY KEY,
    habit_tracker_id UUID NOT NULL REFERENCES habit_trackers(id),
    relapse_date TIMESTAMPTZ NOT NULL,
    note TEXT,
    version BIGINT NOT NULL DEFAULT 1,
    deleted_at TIMESTAMPTZ
);

CREATE TABLE chat_messages (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    role VARCHAR(10) NOT NULL CHECK (role IN ('USER', 'AI')),
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);

CREATE TABLE subscriptions (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL UNIQUE REFERENCES users(id),
    plan VARCHAR(20) NOT NULL DEFAULT 'PREMIUM',
    status subscription_status NOT NULL DEFAULT 'TRIAL',
    trial_started_at TIMESTAMPTZ NOT NULL,
    trial_ends_at TIMESTAMPTZ NOT NULL,
    current_period_start TIMESTAMPTZ,
    current_period_end TIMESTAMPTZ,
    yookassa_customer_id VARCHAR(255),
    yookassa_payment_id VARCHAR(255),
    yookassa_payment_method_id VARCHAR(255),
    cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (trial_ends_at = trial_started_at + INTERVAL '72 hours')
);

CREATE TABLE payment_events (
    id UUID PRIMARY KEY,
    payment_id VARCHAR(255) NOT NULL,
    payment_status VARCHAR(32) NOT NULL,
    subscription_id UUID NOT NULL REFERENCES subscriptions(id),
    verified_at TIMESTAMPTZ NOT NULL,
    received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (payment_id, payment_status)
);

CREATE TABLE subscription_portal_sessions (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    token_hash VARCHAR(255) NOT NULL UNIQUE,
    return_url TEXT,
    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (expires_at > created_at)
);

CREATE TABLE email_verification_tokens (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    token_hash VARCHAR(255) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (expires_at > created_at)
);

CREATE TABLE password_reset_tokens (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    token_hash VARCHAR(255) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (expires_at > created_at)
);

CREATE TABLE user_data_requests (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    request_type VARCHAR(16) NOT NULL CHECK (request_type IN ('EXPORT', 'ERASURE')),
    status data_request_status NOT NULL DEFAULT 'PENDING',
    export_object_key TEXT,
    expires_at TIMESTAMPTZ,
    requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at TIMESTAMPTZ,
    confirmed_at TIMESTAMPTZ,
    CHECK (
        (request_type = 'EXPORT' AND (export_object_key IS NULL OR expires_at IS NOT NULL))
        OR request_type = 'ERASURE'
    )
);

CREATE TABLE motivational_quotes (
    id UUID PRIMARY KEY,
    text TEXT NOT NULL,
    author VARCHAR(255),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE daily_quote_sets (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    quote_date DATE NOT NULL,
    quote_morning_id UUID NOT NULL REFERENCES motivational_quotes(id),
    quote_afternoon_id UUID NOT NULL REFERENCES motivational_quotes(id),
    quote_evening_id UUID NOT NULL REFERENCES motivational_quotes(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, quote_date),
    CHECK (
        quote_morning_id <> quote_afternoon_id
        AND quote_morning_id <> quote_evening_id
        AND quote_afternoon_id <> quote_evening_id
    )
);

CREATE TABLE processed_operations (
    client_operation_id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    device_id UUID REFERENCES devices(id),
    operation_type VARCHAR(64) NOT NULL,
    request_hash CHAR(64) NOT NULL,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    response JSONB NOT NULL
);

CREATE TABLE sync_changes (
    cursor BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    entity_type VARCHAR(64) NOT NULL,
    entity_id UUID NOT NULL,
    operation VARCHAR(10) NOT NULL CHECK (operation IN ('UPSERT', 'DELETE')),
    version BIGINT NOT NULL,
    payload JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

## 3. Расчёт Hit Points

Расчёт выполняется серверной функцией/триггером при изменении `daily_progress`, активных записей белка/событий, ручных шагов или снимка шагомера. Цель берётся по `effective_from`/`effective_to` на дату прогресса. При создании или изменении цели транзакция сначала закрывает предыдущий интервал, затем создаёт новый: ограничение `no_overlapping_daily_goals` не допускает две цели на один день.

```sql
metric_hp = CASE
    WHEN actual < goal THEN 0.0
    WHEN actual = goal THEN 1.0
    ELSE 1.5
END;

daily_hit_points = steps_hp + protein_hp + motivation_hp;
-- 0.0 <= daily_hit_points <= 4.5
```

Значение строго меньше цели не получает частичных HP. Перевыполнение означает только `actual > goal`, а не дополнительное начисление за каждую следующую единицу.

## 4. Правила шагов и часов

- Основной источник шагов часов — Apple Health / HealthKit на iOS и Health Connect на Android; `CMPedometer` на iOS и `TYPE_STEP_COUNTER` на Android используются как резервный системный источник телефона.
- `pedometer_snapshots` хранит один актуальный снимок на устройство, дату и источник. Повторная синхронизация обновляет снимок, не прибавляет его второй раз.
- Итоговые системные шаги за день рассчитываются как максимум подтверждённых снимков устройств, а не сумма показаний разных устройств. Ручные шаги хранятся отдельно в `manual_steps` и добавляются к итогу только как явная корректировка.
- Это предотвращает двойной учёт шагов при наличии двух телефонов или повторной отправке офлайн-очереди.
- ВСР и ЧСС в покое хранятся в `daily_recovery_metrics` как один агрегат на день, источник и тип ВСР. Базовая линия и индикатор восстановления не объединяют записи `SDNN` и `RMSSD`.
- Пара `source + source_key` локальна для конкретного устройства: `wearable_connections` и `daily_recovery_metrics` дополнительно связаны с `device_id`. Это исключает ложное объединение непрозрачных идентификаторов iOS/Android между устройствами.

## 5. Фото, ИИ и долговременные операции

1. API ограничивает MIME-типы, размер и количество загрузок, создаёт `media_assets` в статусе `QUARANTINED` и выдаёт короткоживущую одноразовую сессию прямой записи строго в его закрытый объект Object Storage.
2. После завершения загрузки worker сверяет размер, заявленный тип, сигнатуру и SHA-256, очищает EXIF-метаданные, проверяет файл и переводит asset в `READY` либо `REJECTED`; публичного чтения Object Storage нет.
3. Для блюда worker создаёт `protein_photo_analyses` со статусом `PENDING`, передаёт в ИИ только обработанное изображение и сохраняет исключительно валидированный структурированный результат.
4. Предложение ИИ не создаёт `protein_entries` и не меняет HP. Пользователь вручную подтверждает или исправляет граммы, и только тогда создаётся обычная запись `AI_PHOTO` со ссылкой на готовый asset.
5. Экспорт и удаление аккаунта выполняются worker-ом как `user_data_requests`; перед физическим удалением создаётся tombstone, отзываются сессии, отменяются задачи и удаляются все пользовательские объекты хранилища. Резервные копии удаляются по утверждённой политике хранения.

## 6. Локальная БД устройства

Локальная зашифрованная БД повторяет рабочие сущности `users`, `daily_goals`, `daily_progress`, `protein_entries`, `motivation_events`, `habit_trackers`, `chat_messages`, `wearable_connections`, `daily_recovery_metrics`, `motivational_quotes`, `daily_quote_sets` и хранит дополнительно:

```sql
CREATE TABLE sync_outbox (
    client_operation_id TEXT PRIMARY KEY,
    operation_type TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    retry_count INTEGER NOT NULL DEFAULT 0,
    last_error TEXT
);

CREATE TABLE sync_state (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

CREATE TABLE notification_log (
    notification_key TEXT PRIMARY KEY,
    notification_date TEXT NOT NULL,
    notification_kind TEXT NOT NULL CHECK (notification_kind IN (
        'GOAL_REACHED', 'GOAL_EXCEEDED', 'MOTIVATIONAL_QUOTE'
    )),
    metric TEXT CHECK (metric IN ('STEPS', 'PROTEIN', 'MOTIVATION')),
    quote_slot TEXT CHECK (quote_slot IN ('MORNING', 'AFTERNOON', 'EVENING')),
    scheduled_at TEXT NOT NULL,
    delivered_at TEXT,
    CHECK (
        (notification_kind IN ('GOAL_REACHED', 'GOAL_EXCEEDED')
            AND metric IS NOT NULL AND quote_slot IS NULL)
        OR
        (notification_kind = 'MOTIVATIONAL_QUOTE'
            AND metric IS NULL AND quote_slot IS NOT NULL)
    )
);
```

Операция сначала фиксируется локально в одной транзакции с записью `sync_outbox`, затем UI обновляется оптимистично. После подтверждения сервера она удаляется из очереди, а курсор изменений сохраняется в `sync_state`. `notification_key` формируется как `date:kind:metric` для цели или `date:kind:slot` для цитаты. `notification_log` обеспечивает, что достижение и первое перевыполнение каждой цели за день не отправляются повторно, а три ежедневные цитаты имеют отдельные слоты.

## 7. Индексы, хранение и резервное копирование

```sql
CREATE INDEX idx_daily_progress_user_date
    ON daily_progress (user_id, progress_date DESC);
CREATE INDEX idx_pedometer_snapshots_user_date
    ON pedometer_snapshots (user_id, progress_date DESC);
CREATE INDEX idx_auth_sessions_user_active
    ON auth_sessions (user_id, expires_at)
    WHERE revoked_at IS NULL;
CREATE INDEX idx_daily_recovery_metrics_baseline
    ON daily_recovery_metrics (user_id, source, source_key, hrv_metric_type, progress_date DESC);
CREATE INDEX idx_wearable_connections_user
    ON wearable_connections (user_id, source, revoked_at);
CREATE INDEX idx_protein_entries_user_date
    ON protein_entries (user_id, progress_date DESC);
CREATE INDEX idx_motivation_events_user_date
    ON motivation_events (user_id, progress_date DESC);
CREATE INDEX idx_sync_changes_user_cursor
    ON sync_changes (user_id, cursor);
CREATE INDEX idx_chat_messages_user_created
    ON chat_messages (user_id, created_at DESC);
CREATE INDEX idx_subscription_portal_sessions_active
    ON subscription_portal_sessions (token_hash, expires_at)
    WHERE consumed_at IS NULL;
CREATE INDEX idx_media_assets_user_active
    ON media_assets (user_id, created_at DESC)
    WHERE deleted_at IS NULL;
CREATE INDEX idx_user_data_requests_pending
    ON user_data_requests (status, requested_at)
    WHERE status IN ('PENDING', 'PROCESSING');
```

Для Yandex Managed Service for PostgreSQL включаются резервное копирование и point-in-time recovery согласно утверждённой политике хранения. Не реже одного раза в квартал выполняется изолированная проверка восстановления и фиксируется её результат. Доступ к БД ограничивается приватной сетью; секреты подключения хранятся в Yandex Lockbox. `sync_changes`, `processed_operations`, отозванные сессии и использованные токены имеют отдельные сроки хранения: они очищаются worker-ом только после истечения максимального окна синхронизации, безопасности и юридического хранения.
