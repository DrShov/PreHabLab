# API Specification — «ПреабЛаб»

REST API для мобильного приложения предоперационной подготовки.

**Base URL:** `https://api.prehablab.ru/v1`  
**Аутентификация:** Bearer JWT  
**Серверный контур:** Yandex API Gateway + Yandex Serverless Containers; PostgreSQL и Object Storage размещены в Yandex Cloud.

## 1. Общие правила

- Все даты прогресса передаются как `YYYY-MM-DD` в часовом поясе профиля пользователя.
- Любая изменяющая данные операция, созданная на устройстве, содержит `client_operation_id` UUID. Сервер возвращает прежний результат при повторной отправке такой операции.
- Офлайн-записи отправляются через `/sync/batch`; локальное чтение шагомера API не требует.
- Ошибки имеют формат:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Описание ошибки",
    "details": {"field": "steps_goal"}
  }
}
```

## 2. Аутентификация и профиль

### POST /auth/register

Регистрирует пользователя, создаёт серверную подписку в статусе `TRIAL` и устанавливает `trial_ends_at` ровно через 72 часа.

```json
{
  "email": "user@example.com",
  "password": "SecurePass123!",
  "name": "Иван Петров",
  "timezone": "Europe/Moscow"
}
```

### POST /auth/login

Возвращает профиль, токены и актуальный статус подписки.

### POST /auth/refresh

Принимает `refreshToken` и возвращает новую пару токенов согласно политике безопасности.

### GET /users/me

```json
{
  "id": "uuid",
  "email": "user@example.com",
  "name": "Иван Петров",
  "timezone": "Europe/Moscow",
  "surgery_date": "2026-11-15",
  "created_at": "2026-08-29T10:00:00Z"
}
```

### PUT /users/me

Обновляет профиль, в том числе `timezone`. Смена часового пояса применяется только к будущим дням; исторические `progress_date` не пересчитываются автоматически.

### GET /users/me/goals и PUT /users/me/goals

Цели имеют период действия. В `PUT` требуется `effective_from` и положительные значения трёх целей.

```json
{
  "steps_goal": 7500,
  "protein_goal_g": 120,
  "motivation_events_goal": 3,
  "effective_from": "2026-08-30",
  "client_operation_id": "68705fa8-8781-4569-891d-c2116cfec1e2"
}
```

## 3. Прогресс и Hit Points

### GET /tracking/progress

Параметры: `date_from`, `date_to` (по умолчанию последние 30 дней).

```json
{
  "progress": [
    {
      "date": "2026-08-29",
      "total_steps": 8200,
      "total_protein_g": 120.0,
      "motivation_events_count": 4,
      "hit_points": 4.0,
      "hit_point_breakdown": {
        "steps": 1.5,
        "protein": 1.0,
        "motivation": 1.5
      }
    }
  ],
  "summary": {
    "total_hit_points": 32.5,
    "average_daily_hit_points": 2.2,
    "days_tracked": 15
  }
}
```

### GET /tracking/progress/today

```json
{
  "date": "2026-08-29",
  "total_steps": 8200,
  "manual_steps": 0,
  "pedometer_steps": 8200,
  "total_protein_g": 120.0,
  "motivation_events_count": 4,
  "hit_points": 4.0,
  "hit_point_breakdown": {
    "steps": 1.5,
    "protein": 1.0,
    "motivation": 1.5
  },
  "goals": {
    "steps_goal": 7500,
    "protein_goal_g": 120,
    "motivation_events_goal": 3
  },
  "progress_percentages": {
    "steps": 109.3,
    "protein": 100.0,
    "motivation": 133.3
  }
}
```

### POST /tracking/steps

Добавляет только ручную корректировку шагов. Системный шагомер передаётся через `/sync/batch` как снимок.

```json
{
  "steps": 300,
  "date": "2026-08-29",
  "client_operation_id": "e1ec9ef5-f5fa-49b9-97e6-0d2dbaf5d0ee"
}
```

### POST /tracking/protein

```json
{
  "protein_g": 35.0,
  "description": "Куриная грудка 150 г",
  "date": "2026-08-29",
  "client_operation_id": "bce4f213-ec7d-4e2e-b7f8-40c774df1da6"
}
```

### POST /tracking/protein/photo

Принимает `multipart/form-data`: `photo`, `date`, `client_operation_id`. Фото попадает в Yandex Object Storage, а сервер запрашивает мультимодальную модель Yandex AI Studio. Операция требует сети.

### POST /tracking/motivation

Добавляет текстовое или фото-событие. Для каждого варианта обязателен `date` и `client_operation_id`.

### GET /tracking/hit-points/history

Параметр: `period` — `7`, `30` или `90`.

```json
{
  "history": [
    {"date": "2026-08-29", "hit_points": 4.0},
    {"date": "2026-08-28", "hit_points": 2.5}
  ],
  "total_hit_points": 32.5,
  "average": 2.2,
  "daily_maximum": 4.5
}
```

## 4. Пакетная offline-синхронизация

### POST /sync/batch

Отправляется при появлении сети, при ручной синхронизации или в фоне. Клиент сначала сохраняет все операции в локальную очередь; отправка не является источником данных для UI.

```json
{
  "device_id": "de26c72e-33da-441a-8987-03fa10b55f55",
  "cursor": 42,
  "operations": [
    {
      "client_operation_id": "5e5f6885-6383-43f8-a941-22dc3df9e9f0",
      "type": "PEDOMETER_SNAPSHOT",
      "payload": {
        "date": "2026-08-29",
        "source": "ANDROID_STEP_COUNTER",
        "steps": 8200,
        "observed_at": "2026-08-29T17:30:00+03:00"
      }
    },
    {
      "client_operation_id": "bce4f213-ec7d-4e2e-b7f8-40c774df1da6",
      "type": "PROTEIN_ENTRY_UPSERT",
      "payload": {
        "id": "18ce02ee-a7c2-4bfe-a26f-972d2d3720cb",
        "date": "2026-08-29",
        "protein_g": 35.0,
        "description": "Куриная грудка 150 г"
      }
    }
  ]
}
```

```json
{
  "acknowledged_operation_ids": [
    "5e5f6885-6383-43f8-a941-22dc3df9e9f0",
    "bce4f213-ec7d-4e2e-b7f8-40c774df1da6"
  ],
  "changes": [
    {
      "cursor": 43,
      "entity_type": "daily_progress",
      "operation": "UPSERT",
      "payload": {"date": "2026-08-29", "hit_points": 4.0}
    }
  ],
  "next_cursor": 43
}
```

### Правила разрешения конфликтов

- Повтор одного `client_operation_id` не меняет данные повторно.
- Текстовые записи и фото идентифицируются UUID записи и объединяются по версии; сервер отклоняет конфликт устаревшей версии кодом `409` с актуальным объектом.
- Снимок шагомера заменяет предыдущий снимок того же устройства/дня/источника только более поздним `observed_at`.
- Сумма шагов разных устройств не складывается: сервер использует максимум системного значения и отдельно ручную корректировку.

## 5. Шагомер устройства

Приложение получает шаги локально, без сетевого вызова:

- iOS — `CMPedometer` / Core Motion;
- Android — `SensorManager` и `TYPE_STEP_COUNTER`.

API не содержит `/sync/googlefit` и не требует внешних фитнес-платформ. Разрешение на датчик и возможные ограничения фоновой работы объясняются пользователю в клиенте.

## 6. ИИ-функции

### POST /ai/chat

Сервер формирует медицински ограниченный контекст и обращается к **YandexGPT в Yandex AI Studio**. Требует сеть.

```json
{
  "message": "Как увеличить количество белка в рационе?"
}
```

Ответ содержит `id`, `role: "AI"`, `content` и `created_at`. Модель не ставит диагнозов и напоминает обратиться к врачу при вопросах, требующих медицинского решения.

### GET /ai/chat/history и DELETE /ai/chat/history

Возвращают и очищают серверную историю сообщений. Клиент может хранить ранее загруженную историю локально для чтения офлайн.

## 7. Подписки и ЮKassa

### Правило доступа

С даты создания аккаунта действует пробный период **72 часа (3 дня)**. Его границы определяются исключительно серверным `trial_started_at` и `trial_ends_at`. По окончании периода нужен активный подтверждённый платёж через ЮKassa.

Статусы: `TRIAL`, `ACTIVE`, `PAST_DUE`, `CANCELLED`, `EXPIRED`.

### GET /subscriptions/me

```json
{
  "plan": "PREMIUM",
  "status": "TRIAL",
  "trial_ends_at": "2026-09-01T10:00:00Z",
  "current_period_end": null,
  "cancel_at_period_end": false,
  "features": ["ai_assistant", "ai_photo_recognition", "advanced_analytics"]
}
```

### POST /subscriptions/checkout

Создаёт платёж ЮKassa. Сумма, валюта и период берутся из серверной тарифной конфигурации, а не из клиента.

```json
{
  "return_url": "prehablab://payment-return"
}
```

```json
{
  "payment_id": "yookassa-payment-id",
  "confirmation_url": "https://yookassa.ru/checkout/...",
  "status": "pending"
}
```

Клиент открывает подтверждение оплаты, но **не** выдаёт доступ по возврату из браузера.

### POST /subscriptions/cancel

Устанавливает `cancel_at_period_end`; доступ сохраняется до `current_period_end`, если она существует.

### POST /webhooks/yookassa

Внутренний endpoint для уведомлений ЮKassa. Подпись/источник уведомления проверяются сервером. Только событие подтверждённого платежа обновляет подписку до `ACTIVE`, сохраняет идентификаторы ЮKassa и задаёт период доступа. Endpoint идемпотентен по `payment_id`.

> Ограничение распространения: внешняя оплата цифровой подписки ЮKassa в нативном iOS-приложении может не соответствовать правилам App Store. До публикации в App Store необходимо отдельное продуктово-юридическое решение. Схема ЮKassa применима для Android, PWA и прямой корпоративной установки.

## 8. Остальные ресурсы

- `POST /fitness/assessment/dasi`, `POST /fitness/assessment/six-minute-walk`, `GET /fitness/assessment/latest`.
- `GET /habits`, `POST /habits`, `POST /habits/{id}/relapse`, `DELETE /habits/{id}`.
- `GET /quotes/random`.
- `GET /dashboard` — профиль, текущий прогресс, суммарные HP, история ежедневных HP, статус синхронизации и подписка одним запросом.

## 9. Коды ошибок

| Код | Значение |
|---:|---|
| 400 | Некорректный запрос |
| 401 | Необходима авторизация |
| 403 | Подписка или разрешение не позволяют выполнить операцию |
| 404 | Ресурс не найден |
| 409 | Конфликт версии данных; в ответе есть актуальный объект |
| 422 | Ошибка валидации |
| 429 | Превышен лимит |
| 500 | Внутренняя ошибка сервера |
