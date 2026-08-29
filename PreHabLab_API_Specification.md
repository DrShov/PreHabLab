# API Specification — «ПреабЛаб»

REST API для мобильного приложения здорового образа жизни до операции и навсегда.

**Base URL:** `https://api.prehablab.ru/v1`  
**Аутентификация:** короткоживущий Bearer access JWT + ротируемый refresh-токен
**Серверный контур:** Yandex API Gateway + Yandex Serverless Containers; PostgreSQL и Object Storage размещены в Yandex Cloud.

## 1. Общие правила

- Все даты прогресса передаются как `YYYY-MM-DD` в часовом поясе профиля пользователя.
- Любая изменяющая данные операция содержит `client_operation_id` UUID. Сервер сохраняет хеш полезной нагрузки и возвращает прежний результат при повторной отправке той же операции; повторный UUID с другой полезной нагрузкой отклоняется кодом `409 IDEMPOTENCY_KEY_REUSED`.
- Операция, изменяющая версионную сущность, содержит `base_version`: `0` при создании и последнюю версию объекта при редактировании/удалении. Сервер увеличивает версию только в той же транзакции, что и изменение; несовпадение даёт `409 VERSION_CONFLICT` и актуальный объект.
- Офлайн-записи отправляются через `/sync/batch`; локальное чтение шагомера API не требует.
- Режим `PREHAB`, `SURGERY_DAY` или `LIFESTYLE` клиент вычисляет локально из необязательной `surgery_date` и `timezone`; при отсутствии даты используется `LIFESTYLE` без обратного отсчёта. Сервер не принимает и не хранит фазу как изменяемое поле.
- Показатели часов передаются только как дневные агрегаты ВСР и ЧСС в покое. Сырые значения пульса и интервалы между ударами API не принимает.
- Все входные данные проходят схему, лимиты длины и размера. HTTP-ответы содержат `Cache-Control: no-store` для аутентификации, профиля, здоровья, оплаты и подписанных URL; сообщения об ошибках не содержат стеков, токенов или персональных данных.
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

Создаёт незавершённый профиль, серверную подписку в статусе `TRIAL` с `trial_ends_at` ровно через 72 часа и отправляет письмо подтверждения адреса. Регистрация идемпотентна по `client_operation_id`; email сравнивается без учёта регистра. Профильные и чувствительные поля анкеты не принимаются этим endpoint-ом.

```json
{
  "email": "user@example.com",
  "password": "SecurePass123!",
  "timezone": "Europe/Moscow",
  "privacy_policy_version": "2026-08-29",
  "privacy_consent": true,
  "medical_disclaimer_accepted": true,
  "device": {
    "id": "de26c72e-33da-441a-8987-03fa10b55f55",
    "platform": "IOS",
    "name": "iPhone пользователя"
  },
  "client_operation_id": "3bc2d273-7646-4fc4-9ac6-b444857a7b85"
}
```

Пароль валидируется по серверной политике длины и устойчивости; его значение никогда не возвращается и не записывается в журналы.

### POST /auth/login

Принимает зарегистрированный `device_id` и его метаданные, затем возвращает профиль, короткоживущий access JWT, refresh-токен, привязанный к этому устройству, и актуальный статус подписки. Сервер принимает `device_id` только при принадлежности аутентифицированному пользователю и если устройство не отозвано. До подтверждения email доступны только завершение анкеты, подтверждение email, выход и управление данными; ИИ и оплата недоступны.

### POST /auth/refresh

Принимает refresh-токен и `device_id`, атомарно отзывает его и возвращает новую пару токенов. Повторное использование уже отозванного refresh-токена отзывает все сессии устройства и требует повторного входа.

### POST /auth/password-recovery/request и POST /auth/password-recovery/confirm

Первый endpoint всегда отвечает `202`, не раскрывая наличие адреса. При существующем подтверждённом адресе отправляется одноразовый токен с ограниченным сроком, хранимый сервером только как хеш. Подтверждение устанавливает новый пароль, отзывает все refresh-сессии пользователя и помечает токен использованным.

### POST /auth/email-verification/confirm

Подтверждает одноразовый хешированный токен из письма. Повторная отправка ссылки безопасна и не раскрывает данные пользователя.

### GET /users/me

```json
{
  "id": "uuid",
  "email": "user@example.com",
  "name": "Иван Петров",
  "timezone": "Europe/Moscow",
  "surgery_date": "2026-11-15",
  "profile_completed_at": "2026-08-29T10:05:00Z",
  "version": 3,
  "created_at": "2026-08-29T10:00:00Z"
}
```

### PUT /users/me

Обновляет завершённую анкету: имя, возраст, пол, рост, вес, необязательную дату операции и часовой пояс. Требует `base_version` и `client_operation_id`. Смена часового пояса применяется только к будущим дням; исторические `progress_date` не пересчитываются автоматически.

### GET /users/me/goals и PUT /users/me/goals

Цели имеют период действия. В `PUT` требуются `effective_from`, положительные значения трёх целей, `base_version` и `client_operation_id`; сервер атомарно закрывает прошлый интервал и не допускает пересечения периодов.

```json
{
  "steps_goal": 7500,
  "protein_goal_g": 120,
  "motivation_events_goal": 3,
  "effective_from": "2026-08-30",
  "base_version": 2,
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

Добавляет только ручную корректировку шагов. Системный шагомер передаётся через `/sync/batch` как снимок. `steps` — неотрицательная величина корректировки; сервер ограничивает допустимое значение на операцию и возвращает итог после пересчёта HP.

```json
{
  "steps": 300,
  "date": "2026-08-29",
  "client_operation_id": "e1ec9ef5-f5fa-49b9-97e6-0d2dbaf5d0ee"
}
```

### POST /tracking/protein

Создаёт ручную запись белка с `base_version: 0`. Для обновления или удаления ранее созданной записи используются `PUT /tracking/protein/{id}` или `DELETE /tracking/protein/{id}` с `base_version` и `client_operation_id`; удаление создаёт tombstone для синхронизации.

```json
{
  "protein_g": 35.0,
  "description": "Куриная грудка 150 г",
  "date": "2026-08-29",
  "base_version": 0,
  "client_operation_id": "bce4f213-ec7d-4e2e-b7f8-40c774df1da6"
}
```

### POST /tracking/protein/photo

Принимает `media_asset_id`, `date`, `client_operation_id` после завершённой загрузки через раздел «Медиафайлы». Операция требует сети и возвращает `202` с `analysis_id`; она **не** создаёт запись белка и не влияет на HP. Worker проверяет файл, очищает EXIF-метаданные, помещает его в непубличный карантин и передаёт безопасный объект в ИИ. Результат получают через `GET /tracking/protein/photo-analyses/{analysis_id}`.

После `SUCCEEDED` клиент показывает предложенные граммы и уверенность только как подсказку. `POST /tracking/protein/photo-analyses/{analysis_id}/confirm` требует явно введённые или подтверждённые пользователем `protein_g`, `description`, `date`, `base_version: 0` и `client_operation_id`; только этот endpoint создаёт `AI_PHOTO`-запись и пересчитывает HP. Фото можно отбросить через `POST /tracking/protein/photo-analyses/{analysis_id}/discard`.

### POST /tracking/motivation

Добавляет текстовое или фото-событие. Для каждого варианта обязательны `date`, `client_operation_id` и `base_version: 0`; фото предварительно проходит тот же непубличный поток `media_assets`. Редактирование/удаление требует текущей версии и создаёт синхронизируемый tombstone.

## 4. Медиафайлы

### POST /media/upload-sessions

Создаёт короткоживущую одноразовую сессию прямой загрузки в закрытый quarantine-префикс Object Storage. Клиент передаёт предполагаемые `purpose`, `content_type`, `size_bytes`, SHA-256 и `client_operation_id`; API применяет лимиты и возвращает `media_asset_id`, обязательные условия загрузки и подписанный URL. URL действует только для одного объекта и не даёт доступа к чтению или списку объектов.

### POST /media/upload-sessions/{media_asset_id}/complete

Подтверждает завершение загрузки. Сервер повторно проверяет размер и хеш, создаёт задачу worker-у и возвращает статус `QUARANTINED`. Объект не используется в записи и не доступен по URL до статуса `READY`.

### GET /media/{media_asset_id}

Возвращает состояние принадлежащего пользователю файла. Подписанный URL для просмотра выдаётся только владельцу, только для `READY`, с коротким сроком и `Cache-Control: no-store`.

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

## 5. Пакетная offline-синхронизация

### POST /sync/batch

Отправляется при появлении сети, при ручной синхронизации или в фоне. Клиент сначала сохраняет все операции в локальную очередь; отправка не является источником данных для UI. `device_id` обязан принадлежать пользователю из access JWT и не быть отозванным.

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
        "source": "HEALTH_CONNECT",
        "steps": 8200,
        "observed_at": "2026-08-29T17:30:00+03:00"
      }
    },
    {
      "client_operation_id": "bce4f213-ec7d-4e2e-b7f8-40c774df1da6",
      "type": "PROTEIN_ENTRY_UPSERT",
      "base_version": 0,
      "payload": {
        "id": "18ce02ee-a7c2-4bfe-a26f-972d2d3720cb",
        "date": "2026-08-29",
        "protein_g": 35.0,
        "description": "Куриная грудка 150 г"
      }
    },
    {
      "client_operation_id": "34a63c77-9a58-4525-b457-9d12eb62d08d",
      "type": "WEARABLE_CONNECTION_UPSERT",
      "payload": {
        "source": "HEALTH_CONNECT",
        "source_key": "opaque-health-connect-source-id",
        "steps_permission_granted": true,
        "hrv_permission_granted": true,
        "resting_heart_rate_permission_granted": true,
        "last_read_at": "2026-08-29T07:15:00+03:00"
      }
    },
    {
      "client_operation_id": "6b951622-70e3-42e8-b11f-961c73767b70",
      "type": "DAILY_RECOVERY_METRICS_UPSERT",
      "payload": {
        "date": "2026-08-29",
        "source": "HEALTH_CONNECT",
        "source_key": "opaque-health-connect-source-id",
        "hrv_metric_type": "RMSSD",
        "hrv_ms": 42.8,
        "resting_heart_rate_bpm": 57,
        "measured_at": "2026-08-29T07:12:00+03:00"
      }
    }
  ]
}
```

```json
{
  "acknowledged_operation_ids": [
    "5e5f6885-6383-43f8-a941-22dc3df9e9f0",
    "bce4f213-ec7d-4e2e-b7f8-40c774df1da6",
    "34a63c77-9a58-4525-b457-9d12eb62d08d",
    "6b951622-70e3-42e8-b11f-961c73767b70"
  ],
  "changes": [
    {
      "cursor": 43,
      "entity_type": "daily_recovery_metrics",
      "operation": "UPSERT",
      "payload": {"date": "2026-08-29", "status": "LOW", "recovery_score": 31}
    }
  ],
  "next_cursor": 43
}
```

### Правила разрешения конфликтов

- Повтор одного `client_operation_id` не меняет данные повторно.
- Одинаковый `client_operation_id` с другой полезной нагрузкой отклоняется как `409 IDEMPOTENCY_KEY_REUSED`.
- Пользователь, цели, записи белка и мотивации, привычки, срывы и оценки физической подготовки идентифицируются UUID и изменяются только с `base_version`. Сервер отклоняет устаревшую версию кодом `409 VERSION_CONFLICT` с актуальным объектом; не применяет неявное правило «последняя запись победила».
- Снимок шагомера заменяет предыдущий снимок того же устройства/дня/источника только более поздним `observed_at`.
- Сумма шагов разных устройств не складывается: сервер использует максимум системного значения и отдельно ручную корректировку.
- `WEARABLE_CONNECTION_UPSERT` создаёт или обновляет состояние разрешений для пары `device_id` + `source` + `source_key`; повторная доставка не меняет его повторно.
- `DAILY_RECOVERY_METRICS_UPSERT` заменяет дневной агрегат только для той же пары `device_id` + `source` + `source_key` + `hrv_metric_type` и более позднего `measured_at`. Сервер не объединяет SDNN и RMSSD и не вычисляет медицинский диагноз.

## 6. Устройства, часы и термометр стресса

Приложение получает данные локально, без сетевого вызова:

- iOS — Apple Health / HealthKit для разрешённых шагов, ВСР SDNN и ЧСС в покое; `CMPedometer` / Core Motion используется как резервный источник шагов;
- Android — Health Connect для разрешённых шагов, ВСР RMSSD и ЧСС в покое; `SensorManager` и `TYPE_STEP_COUNTER` используется как резервный источник шагов.

API не содержит прямых подключений Bluetooth или облачных интеграций производителей часов. Разрешение на данные здоровья и возможные ограничения фоновой работы объясняются пользователю в клиенте.

### GET /wearables

Возвращает синхронизированное состояние подключений. Текущее системное разрешение на устройстве остаётся источником правды на клиенте и передаётся обратно через `WEARABLE_CONNECTION_UPSERT`.

```json
{
  "connections": [
    {
      "source": "APPLE_HEALTH",
      "source_key": "opaque-healthkit-source-id",
      "steps_permission_granted": true,
      "hrv_permission_granted": true,
      "resting_heart_rate_permission_granted": true,
      "last_read_at": "2026-08-29T07:15:00+03:00"
    }
  ]
}
```

### GET /recovery/today

Возвращает серверную копию последних агрегатов и оценку, которую клиент может сверить с локальным расчётом. Оценка информационная, не является диагнозом и не заменяет расчёт офлайн.

```json
{
  "date": "2026-08-29",
  "status": "LOW",
  "recovery_score": 31,
  "source": "HEALTH_CONNECT",
  "measured_at": "2026-08-29T07:12:00+03:00",
  "recommendation": "Сегодня снизьте интенсивность физической нагрузки и уделите время отдыху.",
  "medical_disclaimer": "Индикатор носит информационный характер и не заменяет консультацию врача."
}
```

Статусы: `GOOD`, `MODERATE`, `LOW`, `INSUFFICIENT_DATA`. Для `INSUFFICIENT_DATA` поля `recovery_score`, `source` и `measured_at` могут отсутствовать, а `reason` принимает одно из значений: `MISSING_CURRENT_METRICS`, `INSUFFICIENT_BASELINE`, `STALE_METRICS`, `SOURCE_CHANGED`.

## 7. ИИ-функции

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

ИИ принимает только ограниченный размер сообщения и не получает пароли, токены, точные идентификаторы или непрерывные показатели здоровья. В ответе отображается дисклеймер; сообщения с признаками неотложного состояния получают безопасный сценарий с рекомендацией обратиться в экстренные службы, а не диагноз. Ответ модели валидируется до сохранения и не может задавать системные инструкции приложению.

## 8. Подписки, сайт prehablab.ru и ЮKassa

### Правило доступа

С даты создания аккаунта действует пробный период **72 часа (3 дня)**. Его границы определяются исключительно серверным `trial_started_at` и `trial_ends_at`. По окончании периода нужен активный подтверждённый платёж через ЮKassa, оформленный на сайте `prehablab.ru`.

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

### POST /subscriptions/portal-sessions

Создаёт одноразовую короткоживущую сессию портала. Сумма, валюта и период показываются на `prehablab.ru` и берутся из серверной тарифной конфигурации, а не из клиента. В URL не передаётся JWT или иной токен авторизации пользователя.

```json
{
  "return_url": "prehablab://subscription-return"
}
```

```json
{
  "portal_url": "https://prehablab.ru/subscribe/session/opaque-one-time-token",
  "expires_at": "2026-08-29T10:15:00Z"
}
```

Клиент открывает `portal_url` во внешнем браузере или защищённом веб-представлении. Сайт погашает сессию, создаёт платёж в ЮKassa и принимает возврат пользователя. Клиент по возврату из браузера только обновляет `GET /subscriptions/me`; он **не** выдаёт доступ сам.

### POST /subscriptions/cancel

Устанавливает `cancel_at_period_end`; доступ сохраняется до `current_period_end`, если она существует.

### POST /webhooks/yookassa

Внутренний endpoint для уведомлений ЮKassa. Он принимает только HTTPS-запросы с разрешённых IP ЮKassa, немедленно подтверждает получение и не доверяет телу уведомления как единственному источнику истины: сервер получает платёж по `payment_id` через API ЮKassa, сверяет статус, сумму, валюту, пользователя и ожидаемый тариф. Только подтверждённый платёж обновляет подписку до `ACTIVE`, сохраняет идентификаторы ЮKassa и задаёт период доступа. Событие сохраняется идемпотентно по паре `payment_id + payment_status` в одной транзакции с подпиской.

> Ограничение распространения: внешняя оплата цифровой подписки на `prehablab.ru` через ЮKassa в нативном iOS-приложении может не соответствовать правилам App Store. До публикации в App Store необходимо отдельное продуктово-юридическое решение.

## 9. Остальные ресурсы

- `POST /fitness/assessment/dasi`, `POST /fitness/assessment/six-minute-walk`, `GET /fitness/assessment/latest`. DASI возвращает отдельно `vo2_peak_ml_kg_min` и `mets = vo2_peak / 3.5`. 6MW принимает подтверждение самопроверки противопоказаний; при его отсутствии сервер отклоняет запрос. Если актуальны оба результата, API возвращает меньшую автоматически предложенную цель и источник рекомендации.
- `GET /habits`, `POST /habits`, `PUT /habits/{id}`, `POST /habits/{id}/relapse`, `DELETE /habits/{id}`. Все изменяющие операции требуют `base_version` и `client_operation_id`; удаление — tombstone, а не немедленная физическая очистка.
- `GET /devices`, `DELETE /devices/{id}` — список доверенных устройств и отзыв его refresh-сессий. Устройство, с которого выполняется запрос, нельзя отозвать без повторного входа.
- `POST /users/me/data-export`, `GET /users/me/data-exports/{id}`, `POST /users/me/deletion-request`, `POST /users/me/deletion-request/{id}/confirm` — экспорт в ограниченный по времени непубличный файл и двухшаговое удаление аккаунта с повторным вводом пароля. После подтверждения удаление ставит пользователя в режим без доступа, отзывает сессии и выполняется worker-ом.
- `GET /quotes/daily?date=YYYY-MM-DD` — возвращает три разные цитаты для локального дня пользователя. При отсутствии параметра используется текущая дата в часовом поясе профиля. Набор стабилен для пользователя и дня, подходит для локального кеша и содержит слоты `MORNING`, `AFTERNOON`, `EVENING`.
- `GET /quotes/random` — возвращает одну случайную активную цитату для просмотра в интерфейсе, но не используется для расписания уведомлений.
- `GET /dashboard` — профиль, текущий прогресс, суммарные HP, история ежедневных HP, статус синхронизации, подписка и текущая копия оценки восстановления одним запросом. Каноническую фазу клиент вычисляет из профиля; сервер не передаёт её как источник истины.

Пример `GET /quotes/daily`:

```json
{
  "date": "2026-08-29",
  "quotes": [
    {"slot": "MORNING", "id": "uuid-1", "text": "...", "author": "..."},
    {"slot": "AFTERNOON", "id": "uuid-2", "text": "...", "author": "..."},
    {"slot": "EVENING", "id": "uuid-3", "text": "...", "author": "..."}
  ]
}
```

## 10. Коды ошибок

| Код | Значение |
|---:|---|
| 400 | Некорректный запрос |
| 401 | Необходима авторизация |
| 403 | Подписка или разрешение не позволяют выполнить операцию |
| 404 | Ресурс не найден |
| 409 | `VERSION_CONFLICT` с актуальным объектом или `IDEMPOTENCY_KEY_REUSED` |
| 422 | Ошибка валидации |
| 429 | Превышен лимит |
| 500 | Внутренняя ошибка сервера |
