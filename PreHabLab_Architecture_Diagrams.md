# Архитектурные диаграммы — «ПреабЛаб»

## 1. Общая архитектура

```mermaid
graph TB
    subgraph "Мобильное устройство"
        IOS[iOS app]
        AND[Android app]
        LOCAL[(Зашифрованная локальная БД)]
        IOS_HEALTH[Apple Health / HealthKit]
        AND_HEALTH[Health Connect]
        IOS_PED[Core Motion / CMPedometer]
        AND_PED[SensorManager / TYPE_STEP_COUNTER]
        NOTIFY[Локальные уведомления]
        OUTBOX[Очередь offline-операций]
    end

    subgraph "Yandex Cloud"
        GATE[Yandex API Gateway]
        API[Закрытый Serverless Container\nNestJS REST API]
        WORKER[Закрытый Serverless Container\nочередь и фоновые задачи]
        PG[(Managed Service for PostgreSQL)]
        STORAGE[Yandex Object Storage]
        MQ[Yandex Message Queue]
        POSTBOX[Yandex Cloud Postbox]
        LOCKBOX[Yandex Lockbox]
        LOGS[Logging + Monitoring]
        AI[Yandex AI Studio\nYandexGPT и мультимодальная модель]
    end

    PORTAL[prehablab.ru\nпортал подписки]
    YOOKASSA[ЮKassa]

    IOS --> LOCAL
    AND --> LOCAL
    IOS_HEALTH --> LOCAL
    AND_HEALTH --> LOCAL
    IOS_PED --> LOCAL
    AND_PED --> LOCAL
    LOCAL --> NOTIFY
    LOCAL --> OUTBOX
    OUTBOX -->|HTTPS при наличии сети| GATE
    GATE --> API
    API -->|приватная сеть| PG
    API --> STORAGE
    API --> MQ
    MQ --> WORKER
    WORKER -->|приватная сеть| PG
    WORKER --> STORAGE
    WORKER --> POSTBOX
    API --> LOCKBOX
    WORKER --> LOCKBOX
    API --> LOGS
    WORKER --> LOGS
    API --> AI
    WORKER --> AI
    PORTAL -->|погашает одноразовую сессию и создаёт платёж| API
    PORTAL --> YOOKASSA
    YOOKASSA -->|webhook платежа| GATE
```

## 2. Локальная модульная архитектура

```mermaid
graph TB
    UI[Экран] --> VM[ViewModel]
    VM --> UC[Use Cases]
    UC --> REPO[Repository interface]

    REPO -.implements.-> REPO_IMPL[Repository implementation]
    REPO_IMPL --> LOCAL[Local data source\nзашифрованная БД]
    REPO_IMPL --> HEALTH[Health data source\nHealthKit / Health Connect]
    REPO_IMPL --> PED[Fallback pedometer source]
    REPO_IMPL --> NOTIFY[Local notification scheduler]
    REPO_IMPL --> REMOTE[Remote data source\nAPI client]
    LOCAL --> OUTBOX[Sync outbox]
    OUTBOX --> SYNC[Sync worker]
    SYNC --> REMOTE
```

## 3. Дашборд

```mermaid
graph TB
    DASH[Главная]
    PHASE[Фаза: до операции /\nдень операции / образ жизни]
    RINGS[Три концентрических кольца\nшаги / белок / события]
    BANK[Сердце-копилка\nобщие HP]
    RECOVERY[Термометр стресса\nВСР + ЧСС в покое]
    DAY[Сегодня: 0–4,5 HP\nтри вклада]
    CHART[health-graph\nежедневные HP 0–4,5]
    SYNC[Статус синхронизации]

    DASH --> PHASE
    DASH --> RINGS
    RINGS --> BANK
    DASH --> RECOVERY
    DASH --> DAY
    DASH --> CHART
    DASH --> SYNC
```

## 4. Расчёт HP

```mermaid
flowchart LR
    STEP[Шаги] --> S{< / = / > цели}
    PROTEIN[Белок] --> P{< / = / > цели}
    MOTIV[События] --> M{< / = / > цели}
    S -->|меньше| S0[0 HP]
    S -->|ровно| S1[1 HP]
    S -->|больше| S15[1,5 HP]
    P -->|меньше| P0[0 HP]
    P -->|ровно| P1[1 HP]
    P -->|больше| P15[1,5 HP]
    M -->|меньше| M0[0 HP]
    M -->|ровно| M1[1 HP]
    M -->|больше| M15[1,5 HP]
    S0 --> TOTAL[Сумма 0–4,5 HP]
    S1 --> TOTAL
    S15 --> TOTAL
    P0 --> TOTAL
    P1 --> TOTAL
    P15 --> TOTAL
    M0 --> TOTAL
    M1 --> TOTAL
    M15 --> TOTAL
```

## 5. Offline-first синхронизация

```mermaid
sequenceDiagram
    participant User as Пользователь
    participant App as Приложение
    participant Health as Часы / системное здоровье
    participant DB as Локальная БД
    participant Queue as Outbox
    participant API as API в Yandex Cloud
    participant PG as PostgreSQL

    User->>App: Открывает дашборд
    App->>Health: Читает шаги, ВСР и ЧСС в покое
    Health-->>App: Дневные агрегаты
    App->>DB: Сохраняет прогресс, показатели и журнал уведомлений
    App->>Queue: Добавляет операции с UUID
    App-->>User: Обновляет кольца, HP и термометр локально
    Note over App,Queue: Нет сети: данные остаются на устройстве
    App->>API: POST /sync/batch при появлении сети
    API->>PG: Идемпотентно сохраняет операции и проверяет base_version
    PG-->>API: Подтверждения и изменения
    API-->>App: acknowledged IDs, changes, next cursor
    App->>DB: Применяет изменения и курсор
    App->>Queue: Удаляет подтверждённые операции
```

## 6. ИИ и фото еды

```mermaid
sequenceDiagram
    participant App
    participant API as API в Yandex Cloud
    participant Store as Object Storage (quarantine)
    participant Queue as Message Queue
    participant Worker as Закрытый worker
    participant AI as Yandex AI Studio
    participant DB as PostgreSQL

    App->>API: POST /media/upload-sessions
    API-->>App: media_asset_id + одноразовый URL
    App->>Store: Загружает фото только в свой quarantine-объект
    App->>API: POST /media/upload-sessions/{id}/complete
    API->>Queue: Задача проверки и анализа
    Queue->>Worker: Обработка
    Worker->>Store: Проверяет, очищает EXIF и помещает в READY/REJECTED
    Worker->>AI: Мультимодальный запрос + JSON-схема
    AI-->>Worker: Предложение белка, confidence, описание
    Worker->>DB: Сохраняет только результат анализа
    App->>API: GET photo-analysis
    API-->>App: Результат для ручной проверки
    App->>API: POST photo-analysis/{id}/confirm
    API->>DB: Создаёт запись и пересчитывает HP
```

## 7. Подписка и ЮKassa

```mermaid
sequenceDiagram
    participant User
    participant App
    participant API as API в Yandex Cloud
    participant Portal as prehablab.ru
    participant YK as ЮKassa
    participant DB as PostgreSQL
    participant Verify as API ЮKassa

    App->>API: Регистрация
    API->>DB: Создаёт TRIAL на 72 часа
    User->>App: Оформляет подписку после trial
    App->>API: POST /subscriptions/portal-sessions
    API->>DB: Сохраняет хеш одноразовой сессии
    API-->>App: portal_url на prehablab.ru
    User->>Portal: Открывает портал и выбирает тариф
    Portal->>YK: Создаёт платёж
    User->>YK: Подтверждает оплату
    YK->>API: POST /webhooks/yookassa (разрешённый IP)
    API->>Verify: Получает актуальный платёж по payment_id
    Verify-->>API: Статус, сумма, валюта, metadata
    API->>DB: Идемпотентно проверяет и активирует подписку
    App->>API: GET /subscriptions/me
    API-->>App: ACTIVE
```
