import type { Stage } from './order'

export const stageText = {
  received: {
    step: 'Принята',
    badge: 'Принята',
    message: 'Дальше запросим цены у поставщиков. Пока от вас ничего не требуется.',
    description: 'Заявка получена, цен и счёта ещё нет.',
  },
  matching: {
    step: 'Подбор товаров',
    badge: 'В обработке',
    message: 'Пока от вас ничего не требуется.',
    description: '9 товаров подобраны, 1 в подборе. Счёт доступен.',
  },
  review: {
    step: 'Согласование',
    badge: 'На согласовании',
    message: '',
    description: 'Один товар недоступен. Нужно согласовать остальные.',
  },
  approved: {
    step: 'Согласована',
    badge: 'Согласована',
    message: 'Отгрузка после оплаты. В демо платить не нужно.',
    description: 'Состав подтверждён, счёт ещё не оплачен.',
  },
} satisfies Record<Stage, Record<string, string>>
