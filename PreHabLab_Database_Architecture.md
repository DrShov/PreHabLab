# Архитектура базы данных — «ПреабЛаб»

## 1. Размещение и принципы

- Серверная БД: **Yandex Managed Service for PostgreSQL**.
- Фотографии: **Yandex Object Storage**; в БД хранятся только объектный ключ и метаданные.
- Приложение использует offline-first: на устройстве находится зашифрованная локальная БД с рабочими данными и очередью операций; серверная БД — источник межустройственной синхронизации и статуса подписки.
- Временная зона пользователя хранится в формате IANA. Дата `progress_date` вычисляется в ней, поэтому HP не переходит в другой день из-за UTC.
- Все пользовательские изменения несут `client_operation_id` UUID. Повторная доставка одной операции безопасна.
- Послеоперационный режим не хранится отдельным полем: клиент вычисляет его из `surgery_date` и текущего дня в `timezone` пользователя.
- Показатели часов синхронизируются только как дневные агрегаты ВСР и ЧСС в покое. Непрерывные показания пульса и сырые интервалы не сохраняются на сервере.

## 2. Серверная схема PostgreSQL

```sql
CREATE TYPE subscription_status AS ENUM (
    'TRIAL', 'ACTIVE', 'PAST_DUE', 'CANCELLED', 'EXPIRED'
);

CREATE TYPE health_data_source AS ENUM ('APPLE_HEALTH', 'HEALTH_CONNECT');
CREATE TYPE hrv_metric_type AS ENUM ('SDNN', 'RMSSD');

CREATE TABLE users (
    id UUID PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(100) NOT NULL,
    age INTEGER NOT NULL CHECK (age BETWEEN 18 AND 120),
    gender VARCHAR(10),
    height_cm INTEGER NOT NULL CHECK (height_cm BETWEEN 100 AND 250),
    weight_kg DECIMAL(5,2) NOT NULL CHECK (weight_kg BETWEEN 30 AND 300),
    surgery_date DATE NOT NULL,
    timezone VARCHAR(64) NOT NULL DEFAULT 'Europe/Moscow',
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
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (effective_to IS NULL OR effective_to >= effective_from)
);

CREATE TABLE daily_progress (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    progress_date DATE NOT NULL,
    total_steps INTEGER NOT NULL DEFAULT 0 CHECK (total_steps >= 0),
    manual_steps INTEGER NOT NULL DEFAULT 0 CHECK (manual_steps >= 0),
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
    source health_data_source NOT NULL,
    source_key VARCHAR(255) NOT NULL,
    steps_permission_granted BOOLEAN NOT NULL DEFAULT FALSE,
    hrv_permission_granted BOOLEAN NOT NULL DEFAULT FALSE,
    resting_heart_rate_permission_granted BOOLEAN NOT NULL DEFAULT FALSE,
    last_read_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, source, source_key)
);

CREATE TABLE daily_recovery_metrics (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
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
    UNIQUE (user_id, progress_date, source, source_key, hrv_metric_type)
);

CREATE TABLE protein_entries (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    progress_date DATE NOT NULL,
    protein_g DECIMAL(6,2) NOT NULL CHECK (protein_g >= 0),
    entry_type VARCHAR(20) NOT NULL CHECK (entry_type IN ('MANUAL', 'AI_PHOTO')),
    object_key TEXT,
    description TEXT,
    ai_confidence DECIMAL(3,2),
    client_operation_id UUID NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE motivation_events (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    progress_date DATE NOT NULL,
    event_type VARCHAR(10) NOT NULL CHECK (event_type IN ('TEXT', 'PHOTO')),
    text_content TEXT,
    object_key TEXT,
    client_operation_id UUID NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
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
    recommended_daily_steps INTEGER
);

CREATE TABLE habit_trackers (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    habit_type VARCHAR(20) NOT NULL CHECK (habit_type IN ('SMOKING', 'ALCOHOL')),
    quit_date TIMESTAMPTZ NOT NULL,
    cigarettes_per_day_before INTEGER CHECK (cigarettes_per_day_before >= 0),
    current_streak_days INTEGER NOT NULL DEFAULT 0,
    longest_streak_days INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE relapse_entries (
    id UUID PRIMARY KEY,
    habit_tracker_id UUID NOT NULL REFERENCES habit_trackers(id),
    relapse_date TIMESTAMPTZ NOT NULL,
    note TEXT,
    client_operation_id UUID UNIQUE
);

CREATE TABLE chat_messages (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    role VARCHAR(10) NOT NULL CHECK (role IN ('USER', 'AI')),
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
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

Расчёт выполняется серверной функцией/триггером при изменении `daily_progress`, записей белка, событий, ручных шагов или снимка шагомера. Цель берётся по `effective_from`/`effective_to` на дату прогресса.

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

## 5. Локальная БД устройства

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

## 6. Индексы и резервное копирование

```sql
CREATE INDEX idx_daily_progress_user_date
    ON daily_progress (user_id, progress_date DESC);
CREATE INDEX idx_pedometer_snapshots_user_date
    ON pedometer_snapshots (user_id, progress_date DESC);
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
```

Для Yandex Managed Service for PostgreSQL включаются резервное копирование и point-in-time recovery согласно выбранной политике хранения. Доступ к БД ограничивается приватной сетью; секреты подключения хранятся в Yandex Lockbox.
