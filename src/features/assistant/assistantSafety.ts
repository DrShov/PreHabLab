export type AssistantGateReason = 'EMAIL_UNVERIFIED' | 'OFFLINE' | 'PREMIUM_REQUIRED' | 'READY';

export interface AssistantAccessState {
  readonly emailVerified: boolean;
  readonly isOnline: boolean;
  readonly premiumAccess: boolean;
}

export interface AssistantResponse {
  readonly content: string;
  readonly isUrgent: boolean;
}

const urgentPattern = /(?:сильн(?:ая|ую|ый|ые)? боль|боль в груд(?:и|ях)|одышк|не могу дышать|потер(?:я|ял|яла) сознани|инсульт|кровотеч)/iu;

export function getAssistantGateReason(state: AssistantAccessState): AssistantGateReason {
  if (!state.isOnline) {
    return 'OFFLINE';
  }

  if (!state.emailVerified) {
    return 'EMAIL_UNVERIFIED';
  }

  if (!state.premiumAccess) {
    return 'PREMIUM_REQUIRED';
  }

  return 'READY';
}

export function getAssistantGateCopy(reason: AssistantGateReason): string {
  switch (reason) {
    case 'OFFLINE':
      return 'Для ИИ-помощника нужно подключение к интернету. Черновик сообщения останется на экране.';
    case 'EMAIL_UNVERIFIED':
      return 'Подтвердите email, чтобы использовать ИИ-помощника. Настройка профиля и локальные функции остаются доступны.';
    case 'PREMIUM_REQUIRED':
      return 'ИИ-помощник доступен в Premium. Оформление и статус подписки проверяются на сервере.';
    default:
      return 'ИИ-помощник готов ответить в безопасных информационных границах.';
  }
}

export function getSafeMockAssistantResponse(message: string): AssistantResponse {
  if (urgentPattern.test(message)) {
    return {
      content: 'Я не могу оценить срочность состояния или поставить диагноз. При сильной боли в груди, выраженной одышке, потере сознания, признаках инсульта или кровотечении немедленно обратитесь в экстренные службы или за неотложной медицинской помощью.',
      isUrgent: true,
    };
  }

  return {
    content: 'Я могу помочь с общими идеями о привычках, белке и подготовке вопросов врачу. Я не ставлю диагнозы, не назначаю лечение и не заменяю консультацию специалиста. Если вопрос касается симптомов, лекарств, операции или изменения нагрузки, обсудите его с лечащим врачом.',
    isUrgent: false,
  };
}
